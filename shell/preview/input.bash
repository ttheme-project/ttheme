__tt_pv_ready() { read -r -t 0; }

__tt_pv_getch() {
  local -i t at quick=0 step
  local wait
  [[ -z $TTHEME_TYPED ]] || pvrest+=$TTHEME_TYPED TTHEME_TYPED=''
  if [[ -n $pvrest ]]; then
    REPLY=${pvrest:0:1} pvrest=${pvrest:1}
    return 0
  fi
  if (( $# )); then
    if [[ $1 == 0 ]]; then
      __tt_pv_ready && IFS= read -r -N 1 REPLY
    else
      __tt_char "$1"
    fi
    return $?
  fi
  while :; do
    ! __tt_pv_behind_tick || return 1
    t=200
    (( ! vspin )) || t=80
    [[ -z $pvjob ]] || t=80
    ! __tt_pv_bg_busy || t=50
    (( ! gstep )) || ! __tt_pv_hints || t=60
    (( ! pvmoving )) || t=16
    step=$(( (t + 5) / 10 ))
    printf -v wait '0.%03d' "$t"
    at=${EPOCHREALTIME/[.,]}
    ! __tt_char "$wait" || return 0
    if (( ${EPOCHREALTIME/[.,]} - at < t * 250 )); then
      (( ++quick < 5 )) || { pvgone=1; return 1; }
    else
      quick=0
    fi
    [[ -t 0 ]] || return 1
    ! __tt_pv_size || return 1
    ! __tt_pv_bg_poll || return 1
    if (( osdt > 0 )); then
      (( osdt -= step ))
      (( osdt > 0 )) || return 1
    fi
    if (( msgt > 0 )); then
      (( msgt -= step ))
      (( msgt > 0 )) || return 1
    fi
    (( ! vchk )) || ! __tt_pv_standing || return 1
    (( ! vspin )) || __tt_pv_spin
    (( ! pvmoving )) || return 1
    __tt_pv_hints || continue
    (( ! gstep )) || { gstep=$(( gstep - 1 )); tick=1; return 1; }
    (( SECONDS < exnext )) || { __tt_pv_roll; gstep=8; tick=1; return 1; }
  done
}

__tt_pv_read() {
  local seq='' lead REPLY
  local -i late=0
  key=''
  if (( $# )); then
    __tt_pv_getch 0 || return 1
  else
    __tt_pv_getch || return 1
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark input.bytes
  fi
  key=$REPLY
  [[ -n $flt || $key != ç ]] || key=altc
  [[ -n $flt || $key != © ]] || key=altg
  [[ $key != $'\n' ]] || key=$'\r'
  [[ $key != $'\v' ]] || key=up
  [[ $key == $'\e' ]] || return 0
  if ! __tt_pv_getch 0; then
    late=1
    if ! __tt_pv_getch 0.05; then
      key=esc
      return 0
    fi
  fi
  if (( late )) && [[ $REPLY == [][OP_^X] ]]; then
    lead=$REPLY
    ! __tt_pv_getch 0 || pvrest=$REPLY$pvrest late=0
    REPLY=$lead
  fi
  if [[ $REPLY == $'\e' ]] || (( late )); then
    pvrest=$REPLY$pvrest key=esc
    return 0
  fi
  if [[ $REPLY != '[' && $REPLY != O ]]; then
    key=nop
    case $REPLY in
      c) key=altc ;;
      g) key=altg ;;
      u) key=altu ;;
      ']' | P | _ | ^ | X) __tt_pv_string ;;
    esac
    return 0
  fi
  while __tt_pv_getch 0.05; do
    seq+=$REPLY
    [[ $REPLY != [A-Za-z~] ]] || break
  done
  case $seq in
    A) key=up ;;
    B) key=down ;;
    C) key=right ;;
    D) key=left ;;
    H | 1~ | 7~) key=home ;;
    F | 4~ | 8~) key=end ;;
    5~) key=pgup ;;
    6~) key=pgdn ;;
    '1;2C') key=sright ;;
    '1;2D') key=sleft ;;
    '27;2;13~' | '13;2u') key=senter ;;
    Z) key=stab ;;
    M) __tt_pv_x10 ;;
    200~) __tt_pv_paste ;;
    *)
      key=nop
      [[ ! $seq =~ ^\<([0-9]+)\;([0-9]+)\;([0-9]+)[Mm]$ ]] || __tt_pv_sgr "$seq" ;;
  esac
}

__tt_pv_string() {
  local prev='' REPLY
  while __tt_pv_getch 0.05; do
    [[ $REPLY != $'\a' && $prev$REPLY != $'\e\\' ]] || return 0
    prev=$REPLY
  done
}

__tt_pv_gulp() {
  IFS= read -r -d '~' -n 4096 -t 0.5 REPLY && { (( ${#REPLY} == 4096 )) || REPLY+=\~; return 0; }
  [[ -n $REPLY ]]
}

__tt_pv_paste() {
  local text='' seam='' end=$'\e[201~' REPLY=''
  key=nop
  while [[ $seam != *"$end"* ]] && __tt_pv_gulp; do
    seam+=$REPLY
    [[ $seam != *"$end"* ]] || break
    (( ${#seam} < 1024 )) && continue
    (( ${#text} >= 1024 )) || text+=${seam:0:${#seam} - 5}
    seam=${seam: -5}
  done
  [[ $seam != *"$end"* ]] || pvrest=${seam#*"$end"} seam=${seam%%"$end"*}
  text+=$seam
  text=${text:0:1024}
  text=${text//+([$'\r\n\t'])/ }
  __tt_pv_plain "$text"
  pasted=$REPLY
  [[ -z $pasted ]] || key=paste
  return 0
}

__tt_pv_plain() {
  REPLY=${1//[[:cntrl:]]/}
  REPLY=${REPLY//[$'\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069']/}
}

__tt_pv_sgr() {
  local seq=${1#<}
  local -a p
  local -i b now
  seq=${seq%[Mm]}
  p=(${seq//;/ })
  b=${p[0]}
  key=mouse mrow=${p[2]} mcol=${p[1]} mwheel=0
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
      (( ! (b & 3) )) || key=nop
    fi
  elif [[ $1 == *m ]] || (( (b & 3) == 3 )); then
    mact=release
  elif (( b & 3 )); then
    key=nop
  else
    mact=press now=${EPOCHREALTIME/[.,]}
    if (( mrow == mlrow && mcol - mlcol <= 1 && mlcol - mcol <= 1 && now - mlast <= 500000 )); then
      (( ++mclick ))
    else
      mclick=1
    fi
    mlast=$now mlrow=$mrow mlcol=$mcol
  fi
  return 0
}

__tt_pv_x10() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_pv_x10; return $?; }
  local REPLY
  local -i i
  local -a b=()
  key=nop
  for i in 0 1 2; do
    __tt_pv_getch 0.05 || return 0
    pvrest=${REPLY:1}$pvrest
    printf -v b[i] %d "'$REPLY"
  done
  (( b[0] < 128 && b[1] > 32 && b[1] < 128 && b[2] > 32 && b[2] < 128 )) || return 0
  __tt_pv_sgr "<$(( b[0] - 32 ));$(( b[1] - 32 ));$(( b[2] - 32 ))M"
}

__tt_pv_spot() {
  local -a f
  local -i i
  for (( i = ${#pvz[@]} - 1; i >= 0; i-- )); do
    [[ ${pvz[i]} == "$1 "* ]] || continue
    f=(${pvz[i]})
    (( $2 >= f[1] && $2 <= f[2] )) || continue
    REPLY=${pvz[i]}
    return 0
  done
  REPLY=''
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
    '?' | '#' | [a-zA-Z] | = | +) REPLY=$1 ;;
    *) REPLY='' ;;
  esac
  [[ -n $REPLY ]]
}

__tt_pv_shape() {
  local -i want=$(( ${#mhov} > 0 ))
  (( want != mhand )) || return 0
  mhand=$want
  if (( want )); then
    printf '\e]22;pointer\e\\'
  else
    printf '\e]22;default\e\\'
  fi
  return 0
}

__tt_pv_unhover() {
  mhrow=0 mhcol=0 mhov='' mhi=0 mhp=0
  __tt_pv_shape
}

__tt_pv_hovered() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY now=''
  local -a f
  local -i held=0
  if (( mhrow )) && __tt_pv_spot "$mhrow" "$mhcol"; then
    f=($REPLY)
    now=${f[*]:3}
    if [[ -n $mzone ]]; then
      if [[ $REPLY == "$mzone" ]]; then
        held=1
      else
        now=''
      fi
    elif (( help || ! mhlive )); then
      now=''
    elif [[ $screen == group && ${f[3]} != @(gpick|group) ]]; then
      now=''
    else
      case ${f[3]} in
        gbox) now='' ;;
        row | fold | more | tosearch | group | scene) __tt_pv_free || now='' ;;
        tefind | tesearch) __tt_pv_bg_findable || now='' ;;
        hub) __tt_pv_free && [[ ${TTHEME_HUB_TABS[f[4] - 1]} != preview ]] || now='' ;;
        key) __tt_pv_word "${f[4]}" || now='' ;;
      esac
      [[ ${f[3]} != row || ${rtype[f[4]]} != rule ]] || now=''
    fi
  fi
  if [[ $now != "$mhov" ]] || (( held != mhp )); then
    mhov=$now mhp=$held mhi=0 pvquiet=0
    [[ ${now%% *} != @(row|fold) ]] || mhi=${now##* }
  fi
  __tt_pv_shape
  return 0
}

__tt_pv_mouse() {
  local REPLY
  local -a z
  if [[ $mact == wheel ]]; then
    __tt_pv_wheel
    return $?
  fi
  if [[ $mact == press ]]; then
    if (( help )); then
      help=0 mzone=''
      return 0
    fi
    __tt_pv_spot "$mrow" "$mcol"
    mzone=$REPLY
    z=($mzone)
    if [[ $screen == group && ${z[3]-} != @(gpick|gbox|group) ]]; then
      screen=list mzone=''
      return 0
    fi
  fi
  z=($mzone)
  (( ${#z[@]} )) || return 0
  [[ $mact != release ]] || mzone=''
  case $mact in
    press) __tt_pv_press "${z[@]}" ;;
    drag)
      [[ ${z[3]} != track ]] || __tt_pv_bg_track "${z[4]}" "$(( mcol - z[1] ))" "$(( z[2] - z[1] ))"
      return 0
      ;;
    release)
      (( mrow == z[0] && mcol >= z[1] && mcol <= z[2] )) || return 0
      __tt_pv_release "${z[@]}"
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

__tt_pv_asks() { [[ -n $pick ]] || (( tearm )); }

__tt_pv_unasked() {
  pvask=0
  while __tt_pv_read drain; do
    [[ $key != mouse || $mact != release ]] || mzone=''
  done
  return 0
}

__tt_pv_hints() { [[ $screen != @(edit|sample) ]]; }

__tt_pv_free() {
  local REPLY
  __tt_pv_layer
  [[ $REPLY == @(list|sample|group) ]]
}

__tt_pv_press() {
  [[ $4 == tereset ]] || tearm=0
  if [[ $screen != edit && $4 == @(te*|track|place|colors|edge) ]]; then
    __tt_pv_free && [[ ${rtype[cur]-} == thm ]] || return 0
    __tt_te_open "${rval[cur]}"
  fi
  case $4 in
    row | fold) __tt_pv_free && [[ ${rtype[$5]} != rule ]] && cur=$5 ;;
    pick) pk=$5 ;;
    gpick) gm=$5 ;;
    teimg) (( tfocus == 1 )) || __tt_te_to_image ;;
    tepal) tfocus=3 ;;
    teedit) tfocus=0 tbtn=0 ;;
    tereset) tfocus=0 tbtn=1 ;;
    tesample) tfocus=2 ;;
    teapply) tfocus=4 ;;
    tesearch) tfocus=1 tf=9 ;;
    tepic) tfocus=1 tf=6 tl=1; __tt_pv_bg_take "$5" ;;
    telink) tfocus=1 tf=$5 tl=$6 ;;
    tefield | track | place | colors | edge)
      (( tfocus == 1 )) || __tt_te_to_image
      case $4 in
        place) tf=2 ;;
        colors) tf=4 ;;
        edge) tf=5 ;;
        *) tf=$5 ;;
      esac
      [[ $4 != track ]] || __tt_pv_bg_track "$5" "$(( mcol - $2 ))" "$(( $3 - $2 ))"
      ;;
  esac
  return 0
}

__tt_pv_release() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY
  local -i at
  local -a urls
  case $4 in
    notes) __tt_pv_notes ;;
    key)
      __tt_pv_word "$5" || return 0
      key=$REPLY
      __tt_pv_handle
      return $?
      ;;
    row | pick)
      (( mclick == 2 )) || return 0
      if [[ $4 == row ]]; then
        __tt_pv_free || return 0
      else
        [[ -n $pick ]] || return 0
      fi
      key=$'\r'
      __tt_pv_handle
      return $?
      ;;
    fold) __tt_pv_free && [[ ${rtype[cur]} == @(hdr|cat) ]] && __tt_pv_toggle ;;
    tosearch)
      __tt_pv_free || return 0
      __tt_pv_to_search || return 1
      ;;
    more)
      __tt_pv_free || return 0
      key=pgdn
      (( $5 >= 0 )) || key=pgup
      __tt_pv_handle
      return $?
      ;;
    hub)
      __tt_index preview "${TTHEME_HUB_TABS[@]}"
      at=$REPLY
      __tt_pv_free && (( $5 != at )) || return 0
      __tt_pv_screen "$(( $5 - at ))" || return 1
      ;;
    gpick) __tt_pv_gpick "$5" ;;
    group)
      if [[ $screen == group ]]; then
        screen=list
      elif __tt_pv_free; then
        __tt_pv_gopen
      fi
      ;;
    scene) ! __tt_pv_free || scene=$(( $5 - 1 )) ;;
    tefind | tesearch) __tt_te_find ;;
    teedit) __tt_te_edit || return 1 ;;
    tereset) __tt_te_resetting ;;
    tesample) screen=sample ;;
    teapply) __tt_te_apply || return 1 ;;
    telink)
      urls=("${tel7[@]}")
      (( $5 != 8 )) || urls=("${tel8[@]}")
      __tt_pv_visit "${urls[$6 - 1]-}"
      ;;
    place) __tt_pv_bg_adjust at "$5" ;;
    colors)
      __tt_bg_coloring "$tpick"
      [[ $5 == "$REPLY" ]] || __tt_pv_bg_recolor
      ;;
    edge) (( ${bgoff[$tpick]:-0} )) || __tt_pv_bg_reedge "$5" ;;
  esac
  return 0
}

__tt_pv_bg_track() {
  local -i x=$2 w=$3
  (( x >= 0 )) || x=0
  (( x <= w )) || x=$w
  (( w > 0 )) || return 0
  if (( $1 == 3 )); then
    __tt_pv_bg_adjust opto "$(( (x * 100 + w / 2) / w ))"
  else
    __tt_pv_bg_adjust sizeat "$(( x * 1000 / w ))"
  fi
}

__tt_pv_wheel() {
  local REPLY
  local -i i
  __tt_pv_layer
  case $REPLY in
    group) __tt_pv_gstep "$mwheel" edge ;;
    edit)
      key=down
      (( mwheel >= 0 )) || key=up
      __tt_pv_te
      return $?
      ;;
    sample)
      key=right
      (( mwheel >= 0 )) || key=left
      __tt_pv_sampling
      return $?
      ;;
    list)
      (( ${#rval[@]} )) || return 0
      i=$(( cur + mwheel ))
      [[ ${rtype[i]-} != rule ]] || (( i += mwheel ))
      (( i < 1 || i > ${#rval[@]} )) || cur=$i
      ;;
  esac
  return 0
}

__tt_pv_pick() {
  local REPLY
  local -i n=${#plabel[@]}
  __tt_pv_act pick
  case $REPLY in
    quit) return 1 ;;
    cancel) pick='' ;;
    previous) pk=$(( (pk + n - 2) % n + 1 )) ;;
    next) pk=$(( pk % n + 1 )) ;;
    select)
      sel=$pick picked=$pk
      return 1
      ;;
  esac
  return 0
}

__tt_pv_leave() {
  __tt_pv_behind_wait
  __tt_pv_unhover
  printf '\e[?2026h'
  __tt_pv_bg_close
  __tt_pv_unpaint
  printf '\e[?2026l'
}

__tt_pv_lost() {
  painted='?' resized=1 bgdim=()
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
    painted=''
  fi
  __tt_pv_size
}

__tt_pv_screen() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local err q=${2-} REPLY
  local -a held reply=()
  local -i at n=${#TTHEME_HUB_TABS[@]} rc from to owed
  __tt_index preview "${TTHEME_HUB_TABS[@]}"
  at=$REPLY
  to=$(( (at - 1 + $1 + n) % n + 1 )) from=$at
  __tt_held
  held=("${reply[@]}")
  __tt_pv_leave
  owed=$pvacks pvacks=0
  while (( to != at )); do
    hubwas="$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}"
    __tt_name_of "$orig"
    err=$(TTHEME_KEYACK_OWED=$owed TTHEME_HUB_HELD="${held[*]}" TTHEME_HUB_SEARCH=$q TTHEME_HUB=${TTHEME_HUB_TABS[to - 1]} TTHEME_HUB_FROM=${TTHEME_HUB_TABS[from - 1]} TTHEME_HUB_LOOK=${TTHEME_PAINTED:+$orig} TTHEME_HUB_MARK=${TTHEME_PAINTED:+${TTHEME_MARK_INKS[$REPLY]-}} __tt_cli "${TTHEME_HUB_TABS[to - 1]}" 2>&1 > /dev/tty)
    rc=$? q='' owed=0
    if (( rc == TTHEME_HUB_PRESET )); then
      hubleft=1 pvpreset=1
      __tt_pv_lost
      return 1
    fi
    ! __tt_reconfig || __tt_pv_reconfigured "${reply[@]}"
    if (( rc == TTHEME_HUB_CLOSED || rc == TTHEME_HUB_UPDATE )); then
      hubleft=1
      (( rc != TTHEME_HUB_UPDATE )) || pvupdate=1
      __tt_pv_lost
      return 1
    elif (( rc > TTHEME_HUB_SWITCH && rc <= TTHEME_HUB_SWITCH + n )); then
      from=$to to=$(( rc - TTHEME_HUB_SWITCH ))
    else
      err=${err//$'\n'/ }
      err=${err##+( )}
      msg=${err:-"${TTHEME_HUB_TITLES[to - 1]} failed"} msgt=300
      from=$at to=$at
    fi
  done
  if (( from != at )); then
    __tt_pv_span "$from"
    pvgx[hub]=${reply[0]} pvgw[hub]=${reply[1]} pvgseen[hub]=$pvgframe
  fi
  __tt_pv_back
  [[ -z ${TTHEME_KEYACK-} ]] || pvon=1
  return 0
}

__tt_pv_tab() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY
  local -i at
  __tt_index preview "${TTHEME_HUB_TABS[@]}"
  at=$REPLY
  __tt_index "$1" "${TTHEME_HUB_TABS[@]}" || return 0
  __tt_pv_screen "$(( REPLY - at ))"
}

__tt_pv_to_search() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY
  local -i at
  (( hub && ! ${#rval[@]} )) && [[ -n $flt ]] || return 0
  __tt_index preview "${TTHEME_HUB_TABS[@]}"
  at=$REPLY
  __tt_index browse "${TTHEME_HUB_TABS[@]}" || return 0
  __tt_pv_screen "$(( REPLY - at ))" "$flt"
}
