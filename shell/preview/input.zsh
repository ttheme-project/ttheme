__tt_pv_getch() {
  [[ -z $TTHEME_TYPED ]] || pvrest+=$TTHEME_TYPED TTHEME_TYPED=""
  if [[ -n $pvrest ]]; then
    REPLY=$pvrest[1] pvrest=$pvrest[2,-1]
    return 0
  fi
  if (( $# )); then
    read -sk 1 -t $1 2>/dev/null
    return
  fi
  local -F t at
  local -i quick=0 step
  while :; do
    __tt_pv_behind_tick && return 1
    t=0.2
    (( vspin )) && t=0.08
    [[ -n $pvjob ]] && t=0.08
    __tt_pv_bg_busy && t=0.05
    (( gstep )) && __tt_pv_hints && t=0.06
    (( pvmoving )) && t=0.016
    step=$(( t * 100 + 0.5 ))
    at=$EPOCHREALTIME
    read -sk 1 -t $t 2>/dev/null && return 0
    if (( EPOCHREALTIME - at < t / 4 )); then
      (( ++quick >= 5 )) && { pvgone=1; return 1 }
    else
      quick=0
    fi
    [[ -t 0 ]] || return 1
    __tt_pv_size && return 1
    __tt_pv_bg_poll && return 1
    if (( osdt > 0 )); then
      (( osdt -= step ))
      (( osdt > 0 )) || return 1
    fi
    if (( msgt > 0 )); then
      (( msgt -= step ))
      (( msgt > 0 )) || return 1
    fi
    (( vchk )) && __tt_pv_standing && return 1
    (( vspin )) && __tt_pv_spin
    (( pvmoving )) && return 1
    __tt_pv_hints || continue
    (( gstep )) && { gstep=$(( gstep - 1 )); tick=1; return 1 }
    (( SECONDS >= exnext )) && { __tt_pv_roll; gstep=8; tick=1; return 1 }
  done
}

__tt_pv_read() {
  key=""
  if (( $# )); then
    __tt_pv_getch 0 || return 1
  else
    __tt_pv_getch || return 1
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark input.bytes
  fi
  key=$REPLY
  [[ -z $flt && $key == ç ]] && key=altc
  [[ -z $flt && $key == © ]] && key=altg
  __tt_pv_control
  [[ $key == $'\e' ]] || return 0
  local seq="" lead
  local -i late=0
  if ! __tt_pv_getch 0; then
    late=1
    if ! __tt_pv_getch 0.05; then
      key=esc
      return 0
    fi
  fi
  if (( late )) && [[ $REPLY == [\[O\]P_^X] ]]; then
    lead=$REPLY
    __tt_pv_getch 0 && pvrest=$REPLY$pvrest late=0
    REPLY=$lead
  fi
  if [[ $REPLY == $'\e' ]] || (( late )); then
    pvrest=$REPLY$pvrest key=esc
    return 0
  fi
  if [[ $REPLY != '[' && $REPLY != O ]]; then
    key=nop
    [[ $REPLY == c ]] && key=altc
    [[ $REPLY == g ]] && key=altg
    [[ $REPLY == u ]] && key=altu
    [[ $REPLY == [\]P_^X] ]] && __tt_pv_string
    return 0
  fi
  while __tt_pv_getch 0.05; do
    seq+=$REPLY
    [[ $REPLY == [A-Za-z~] ]] && break
  done
  if [[ $seq == <->\;<65->[A-HZ~] ]]; then
    local -i held=$(( ((${${seq#*;}%?} - 1) & 63) + 1 ))
    if (( held > 1 )); then
      seq="${seq%%;*};$held$seq[-1]"
    else
      seq=${${seq%%;*}:#1}$seq[-1]
    fi
  fi
  case $seq in
    A) key=up ;;
    B) key=down ;;
    C) key=right ;;
    D) key=left ;;
    H|"1~"|"7~") key=home ;;
    F|"4~"|"8~") key=end ;;
    "5~") key=pgup ;;
    "6~") key=pgdn ;;
    "1;2C") key=sright ;;
    "1;2D") key=sleft ;;
    "27;2;13~"|"13;2u") key=senter ;;
    Z) key=stab ;;
    '<'<->';'<->';'<->[Mm]) __tt_pv_sgr $seq ;;
    M) __tt_pv_x10 ;;
    "200~") __tt_pv_paste ;;
    '?'<->u) key=nop; __tt_pv_keyboard on ;;
    *u) __tt_pv_coded ${seq%u} ;;
    *) key=nop ;;
  esac
}

__tt_pv_control() {
  case $key in
    $'\n') key=down ;;
    $'\v') key=up ;;
    $'\x19') key=redo ;;
    $'\x1a') key=undo ;;
  esac
}

__tt_pv_keyboard() {
  if [[ $1 == on ]]; then
    (( pvkeyed )) || printf '\e[>5u'
    pvkeyed=1
  elif (( pvkeyed )); then
    printf '\e[<u'
    pvkeyed=0
  fi
}

__tt_pv_coded() {
  key=nop
  [[ $1 == <->* && $1 != *[^0-9:\;]* ]] || return 0
  local -a parts=("${(@s:;:)1}") codes
  codes=("${(@s.:.)parts[1]}")
  local -i code=$codes[1] mods=$(( ${${parts[2]:-1}%%:*} - 1 )) shift ch
  (( mods &= ~192, shift = mods & 1 ))
  (( code > 127 && ${codes[3]:-0} > 32 && ${codes[3]:-0} < 127 )) && code=$codes[3]
  (( code == 12619 )) && code=122
  (( code == 12635 )) && code=121
  local moves=(left right up down pgup pgdn home end)
  if (( code == 57414 )); then
    code=13
  elif (( code >= 57417 && code <= 57424 )); then
    (( mods )) || key=$moves[code-57416]
    (( shift && code <= 57418 )) && key=s$moves[code-57416]
    return 0
  fi
  case $(( mods & ~1 )) in
    0)
      case $code in
        27) key=esc ;;
        13) (( shift )) && key=senter || key=$'\r' ;;
        9) (( shift )) && key=stab || key=$'\t' ;;
        127) key=$'\x7f' ;;
        *)
          (( shift && ${codes[2]:-0} )) && code=$codes[2]
          (( code >= 32 && code < 57344 )) && key=${(#)code}
          ;;
      esac
      ;;
    2) (( code == 99 || code == 103 || code == 117 )) && key=alt${(#)code} ;;
    4)
      if (( code == 122 && shift )); then
        key=redo
      elif (( code >= 97 && code <= 122 )); then
        ch=$(( code - 96 ))
        key=${(#)ch}
        __tt_pv_control
      elif (( code == 91 )); then
        key=esc
      fi
      ;;
    8)
      if (( code == 122 )); then
        (( shift )) && key=redo || key=undo
      elif (( code == 121 )); then
        key=redo
      fi
      ;;
  esac
  return 0
}

__tt_pv_string() {
  local prev=""
  while __tt_pv_getch 0.05; do
    [[ $REPLY == $'\a' || ( $prev == $'\e' && $REPLY == \\ ) ]] && return 0
    prev=$REPLY
  done
}

__tt_pv_gulp() { sysread -t 0.5 -s 4096 REPLY 2>/dev/null }

__tt_pv_paste() {
  setopt localoptions extendedglob
  local text="" seam="" end=$'\e[201~'
  key=nop
  while __tt_pv_gulp; do
    seam+=$REPLY
    if [[ $seam == *$end* ]]; then
      pvrest=${seam#*$end} seam=${seam%%$end*}
      break
    fi
    (( ${#text} < 1024 )) && text+=${seam[1,-6]}
    seam=${seam[-5,-1]}
  done
  text+=$seam
  text=${${text[1,1024]}//[$'\r\n\t']##/ }
  __tt_pv_plain "$text"
  pasted=$REPLY
  [[ -n $pasted ]] && key=paste
  return 0
}

__tt_pv_plain() {
  REPLY=${${1//[[:cntrl:]]/}//($'\u061c'|$'\u200e'|$'\u200f'|$'\u202a'|$'\u202b'|$'\u202c'|$'\u202d'|$'\u202e'|$'\u2066'|$'\u2067'|$'\u2068'|$'\u2069')/}
}

__tt_pv_sgr() {
  local -a p=(${(s:;:)${${1#<}%[Mm]}})
  local -i b=$p[1]
  key=mouse mrow=$p[3] mcol=$p[2] mwheel=0
  if (( b & 128 || mrow < 1 || mcol < 1 )); then
    key=nop
  elif (( b & 64 )); then
    mact=wheel mwheel=$(( b & 1 ? 1 : -1 ))
    (( b & 2 || mwheel == mlwheel )) && key=nop
    mlwheel=$mwheel
  elif (( b & 32 )); then
    if (( (b & 3) == 3 )); then
      mact=move
    else
      mact=drag
      (( b & 3 )) && key=nop
    fi
  elif [[ $1 == *m ]] || (( (b & 3) == 3 )); then
    mact=release
  elif (( b & 3 )); then
    key=nop
  else
    mact=press
    if (( mrow == mlrow && mcol - mlcol <= 1 && mlcol - mcol <= 1 && EPOCHREALTIME - mlast <= 0.5 )); then
      (( ++mclick ))
    else
      mclick=1
    fi
    mlast=$EPOCHREALTIME mlrow=$mrow mlcol=$mcol
  fi
  return 0
}

__tt_pv_x10() {
  local a b c
  key=nop
  __tt_pv_getch 0.05 && a=$REPLY || return 0
  __tt_pv_getch 0.05 && b=$REPLY || return 0
  __tt_pv_getch 0.05 && c=$REPLY || return 0
  (( #a < 128 && #b > 32 && #b < 128 && #c > 32 && #c < 128 )) || return 0
  __tt_pv_sgr "<$(( #a - 32 ));$(( #b - 32 ));$(( #c - 32 ))M"
}

__tt_pv_spot() {
  local z
  local -a f
  for z in "${(@Oa)pvz}"; do
    f=(${=z})
    (( f[1] == $1 && $2 >= f[2] && $2 <= f[3] )) || continue
    REPLY=$z
    return 0
  done
  REPLY=""
  return 1
}

__tt_pv_word() {
  case $1 in
    enter) REPLY=$'\r' ;;
    esc) REPLY=esc ;;
    tab) REPLY=$'\t' ;;
    bksp) REPLY=$'\x7f' ;;
    space) REPLY=' ' ;;
    shift+enter) REPLY=senter ;;
    shift+tab) REPLY=stab ;;
    alt+u) REPLY=altu ;;
    alt+g) REPLY=altg ;;
    alt+c) REPLY=altc ;;
    ←) REPLY=left ;;
    →) REPLY=right ;;
    '?'|'#'|[a-zA-Z]|'='|'+') REPLY=$1 ;;
    *) REPLY="" ;;
  esac
  [[ -n $REPLY ]]
}

__tt_pv_shape() {
  local -i want=$(( ${#mhov} > 0 ))
  (( want == mhand )) && return 0
  mhand=$want
  if (( want )); then
    [[ $TERM_PROGRAM == iTerm.app ]] && printf '\e]22;hand2\e\\' || printf '\e]22;pointer\e\\'
  else
    printf '\e]22;default\e\\'
  fi
  return 0
}

__tt_pv_unhover() {
  mhrow=0 mhcol=0 mhov="" mhi=0 mhp=0
  __tt_pv_shape
}

__tt_pv_hovered() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY now=""
  local -a f
  local -i held=0
  if (( mhrow )) && __tt_pv_spot $mhrow $mhcol; then
    f=(${=REPLY})
    now=${f[4,-1]}
    if [[ -n $mzone ]]; then
      if [[ $REPLY == "$mzone" ]]; then
        held=1
      else
        now=""
      fi
    elif (( help || ! mhlive )); then
      now=""
    elif [[ $screen == group && $f[4] != (gpick|group) ]]; then
      now=""
    else
      case $f[4] in
        gbox) now="" ;;
        row|fold|more|tosearch|group|scene) __tt_pv_free || now="" ;;
        tefind|tesearch) __tt_pv_bg_findable || now="" ;;
        hub) __tt_pv_free && (( f[5] != ${TTHEME_HUB_TABS[(Ie)preview]} )) || now="" ;;
        key) __tt_pv_word "$f[5]" || now="" ;;
      esac
      [[ $f[4] == row && ${rtype[$f[5]]} == rule ]] && now=""
    fi
  fi
  if [[ $now != "$mhov" ]] || (( held != mhp )); then
    mhov=$now mhp=$held mhi=0 pvquiet=0
    [[ ${now%% *} == (row|fold) ]] && mhi=${now##* }
  fi
  __tt_pv_shape
  return 0
}

__tt_pv_mouse() {
  local REPLY
  local -a z
  if [[ $mact == wheel ]]; then
    __tt_pv_wheel
    return
  fi
  if [[ $mact == press ]]; then
    if (( help )); then
      help=0 mzone=""
      return 0
    fi
    __tt_pv_spot $mrow $mcol
    mzone=$REPLY
    if [[ $screen == group && ${${=mzone}[4]} != (gpick|gbox|group) ]]; then
      screen=list mzone=""
      return 0
    fi
  fi
  z=(${=mzone})
  (( ${#z} )) || return 0
  [[ $mact == release ]] && mzone=""
  case $mact in
    press) __tt_pv_press $z ;;
    drag)
      [[ $z[4] == track ]] && __tt_pv_bg_track $z[5] $(( mcol - z[2] )) $(( z[3] - z[2] ))
      return 0
      ;;
    release)
      (( mrow == z[1] && mcol >= z[2] && mcol <= z[3] )) || return 0
      __tt_pv_release $z
      ;;
  esac
}

__tt_pv_layer() {
  if (( help )); then
    REPLY=help
  elif (( tips )); then
    REPLY=tips
  elif [[ -n $pick ]]; then
    REPLY=pick
  else
    REPLY=$screen
  fi
}

__tt_pv_mode() {
  __tt_pv_layer
  REPLY+=:$tearm
}

__tt_pv_asks() { [[ -n $pick ]] || (( tearm )) }

__tt_pv_unasked() {
  pvask=0
  while __tt_pv_read drain; do
    [[ $key == mouse && $mact == release ]] && mzone=""
  done
  return 0
}

__tt_pv_hints() { [[ $screen != (edit|sample) ]] }

__tt_pv_free() {
  local REPLY
  __tt_pv_layer
  [[ $REPLY == (list|sample|group) ]]
}

__tt_pv_press() {
  [[ $4 == tereset ]] || tearm=0
  if [[ $screen != edit && $4 == (te*|track|place|colors|edge) ]]; then
    __tt_pv_free && [[ ${rtype[cur]} == thm ]] || return 0
    __tt_te_open ${rval[cur]}
  fi
  case $4 in
    row|fold) __tt_pv_free && [[ ${rtype[$5]} != rule ]] && cur=$5 ;;
    pick) pk=$5 ;;
    gpick) gm=$5 ;;
    teimg) (( tfocus == 1 )) || __tt_te_to_image ;;
    tepal) tfocus=3 ;;
    teedit) tfocus=0 tbtn=0 ;;
    tereset) tfocus=0 tbtn=1 ;;
    tesample) tfocus=2 ;;
    teapply) tfocus=4 ;;
    tesearch) tfocus=1 tf=9 ;;
    tepic) tfocus=1 tf=6 tl=1; __tt_pv_bg_take $5 ;;
    telink) tfocus=1 tf=$5 tl=$6 ;;
    tefield|tedefault|track|place|colors|edge)
      (( tfocus == 1 )) || __tt_te_to_image
      case $4 in
        place) tf=2 ;;
        colors) tf=4 ;;
        edge) tf=5 ;;
        *) tf=$5 ;;
      esac
      [[ $4 == track ]] && __tt_pv_bg_track $5 $(( mcol - $2 )) $(( $3 - $2 ))
      ;;
  esac
  return 0
}

__tt_pv_release() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  case $4 in
    notes) __tt_pv_notes ;;
    key)
      __tt_pv_word $5 || return 0
      key=$REPLY
      __tt_pv_handle
      return
      ;;
    row|pick)
      (( mclick == 2 )) || return 0
      if [[ $4 == row ]]; then
        __tt_pv_free || return 0
      else
        [[ -n $pick ]] || return 0
      fi
      key=$'\r'
      __tt_pv_handle
      return
      ;;
    fold) __tt_pv_free && [[ ${rtype[cur]} == (hdr|cat) ]] && __tt_pv_toggle ;;
    tosearch)
      __tt_pv_free || return 0
      __tt_pv_to_search || return 1
      ;;
    more)
      __tt_pv_free || return 0
      key=pgdn
      (( $5 < 0 )) && key=pgup
      __tt_pv_handle
      return
      ;;
    hub)
      local -i at=${TTHEME_HUB_TABS[(Ie)preview]}
      __tt_pv_free && (( $5 != at )) || return 0
      __tt_pv_screen $(( $5 - at )) || return 1
      ;;
    gpick) __tt_pv_gpick $5 ;;
    group)
      if [[ $screen == group ]]; then
        screen=list
      elif __tt_pv_free; then
        __tt_pv_gopen
      fi
      ;;
    scene) __tt_pv_free && scene=$(( $5 - 1 )) ;;
    tefind|tesearch) __tt_te_find ;;
    teedit) __tt_te_edit || return 1 ;;
    tereset) __tt_te_resetting ;;
    tesample) screen=sample ;;
    teapply) __tt_te_apply || return 1 ;;
    telink)
      local -a urls=("${tel7[@]}")
      (( $5 == 8 )) && urls=("${tel8[@]}")
      __tt_pv_visit "${urls[$6]}"
      ;;
    place) __tt_pv_bg_adjust at $5 ;;
    tedefault)
      if (( $5 == 5 )); then
        __tt_pv_bg_reedge follow
      else
        __tt_pv_bg_adjust def $5
      fi
      ;;
    colors)
      __tt_bg_coloring $tpick
      [[ $5 == "$REPLY" ]] || __tt_pv_bg_recolor
      ;;
    edge) (( bgoff[$tpick] )) || __tt_pv_bg_reedge $5 ;;
  esac
  return 0
}

__tt_pv_bg_track() {
  local -i x=$2 w=$3
  (( x < 0 )) && x=0
  (( x > w )) && x=$w
  (( w > 0 )) || return 0
  if (( $1 == 3 )); then
    __tt_pv_bg_adjust opto $(( (x * 100 + w / 2) / w ))
  else
    __tt_pv_bg_adjust sizeat $(( x * 1000 / w ))
  fi
}

__tt_pv_wheel() {
  local REPLY
  local -i i
  __tt_pv_layer
  case $REPLY in
    group) __tt_pv_gstep $mwheel edge ;;
    edit)
      key=down
      (( mwheel < 0 )) && key=up
      __tt_pv_te
      return
      ;;
    sample)
      key=right
      (( mwheel < 0 )) && key=left
      __tt_pv_sampling
      return
      ;;
    list)
      (( ${#rval} )) || return 0
      i=$(( cur + mwheel ))
      [[ ${rtype[i]} == rule ]] && (( i += mwheel ))
      (( i >= 1 && i <= ${#rval} )) && cur=$i
      ;;
  esac
  return 0
}

__tt_pv_pick() {
  local REPLY
  __tt_pv_act pick
  case $REPLY in
    quit) return 1 ;;
    cancel) pick="" ;;
    previous) pk=$(( (pk + ${#plabel} - 2) % ${#plabel} + 1 )) ;;
    next) pk=$(( pk % ${#plabel} + 1 )) ;;
    select)
      sel=$pick picked=$pk
      return 1
      ;;
  esac
  return 0
}

__tt_pv_leave() {
  __tt_pv_behind_wait
  __tt_pv_keyboard off
  __tt_pv_unhover
  printf '\e[?2026h'
  __tt_pv_bg_close
  __tt_pv_unpaint
  printf '\e[?2026l'
}

__tt_pv_lost() {
  painted=? resized=1 bgdim=()
  __tt_pv_forget
}

__tt_pv_back() {
  printf '\e[?2026h\e[?25l\e[?2004h%s' "$pvmouse"
  __tt_pv_bg_back
  mhand=0
  __tt_pv_unhover
  __tt_pv_lost
  if [[ -n $applied ]]; then
    __tt_pv_paint "$applied"
  else
    __tt_osc_reset
    painted=""
  fi
  printf '\e[?u'
  __tt_pv_size
}

__tt_pv_screen() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local err REPLY q=$2
  local -a held=() reply=()
  local -i at=${TTHEME_HUB_TABS[(Ie)preview]} n=${#TTHEME_HUB_TABS} rc from
  local -i to=$(( (at - 1 + $1 + n) % n + 1 ))
  from=$at
  __tt_held
  held=($reply)
  __tt_pv_leave
  local -i owed=$pvacks
  pvacks=0
  while (( to != at )); do
    hubwas="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}"
    __tt_name_of "$orig"
    err=$(TTHEME_KEYACK_OWED=$owed TTHEME_HUB_HELD=${(j: :)held} TTHEME_HUB_SEARCH=$q TTHEME_HUB=${TTHEME_HUB_TABS[to]} TTHEME_HUB_FROM=${TTHEME_HUB_TABS[from]} TTHEME_HUB_LOOK=${TTHEME_PAINTED:+$orig} TTHEME_HUB_MARK=${TTHEME_PAINTED:+$TTHEME_MARK_INKS[$REPLY]} __tt_cli ${TTHEME_HUB_TABS[to]} 2>&1 >/dev/tty)
    rc=$? q="" owed=0
    if (( rc == TTHEME_HUB_PRESET )); then
      hubleft=1 pvpreset=1
      __tt_pv_lost
      return 1
    fi
    __tt_reconfig && __tt_pv_reconfigured $reply
    if (( rc == TTHEME_HUB_CLOSED || rc == TTHEME_HUB_UPDATE )); then
      hubleft=1
      (( rc == TTHEME_HUB_UPDATE )) && pvupdate=1
      __tt_pv_lost
      return 1
    elif (( rc > TTHEME_HUB_SWITCH && rc <= TTHEME_HUB_SWITCH + n )); then
      from=$to to=$(( rc - TTHEME_HUB_SWITCH ))
    else
      err=${${err//$'\n'/ }## #}
      msg=${err:-"${TTHEME_HUB_TITLES[to]} failed"} msgt=300
      from=$at to=$at
    fi
  done
  if (( from != at )); then
    __tt_pv_span $from
    pvgx[hub]=$reply[1] pvgw[hub]=$reply[2] pvgseen[hub]=$pvgframe
  fi
  __tt_pv_back
  [[ -z ${TTHEME_KEYACK-} ]] || pvon=1
  return 0
}

__tt_pv_tab() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i at=${TTHEME_HUB_TABS[(Ie)preview]} to=${TTHEME_HUB_TABS[(Ie)$1]}
  (( to )) || return 0
  __tt_pv_screen $(( to - at ))
}

__tt_pv_to_search() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i at=${TTHEME_HUB_TABS[(Ie)preview]} to=${TTHEME_HUB_TABS[(Ie)browse]}
  (( hub && to && ! ${#rval} )) && [[ -n $flt ]] || return 0
  __tt_pv_screen $(( to - at )) "$flt"
}
