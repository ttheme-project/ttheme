__tt_te_unsaved() {
  local img
  for img in ${(k)tsnaps}; do
    [[ "${bgsize[$img]} ${bgpos[$img]} ${bgop[$img]} ${bgoff[$img]}" == "${tsnaps[$img]}" ]] || return 0
  done
  [[ -n $tune && $tpick != "${bgview[$tune]:-$tune}" ]] && return 0
  return 1
}

__tt_te_save_image() {
  __tt_te_unsaved || return 0
  local REPLY
  __tt_pv_tune_keep
  if ! __tt_pv_bg_save > /dev/null 2>&1; then
    __tt_label $tename
    msg="Could not save the background of $REPLY" msgt=300
  fi
  bgedit=() bgswap=()
  [[ $mode == pin ]] || bgview=()
  __tt_pv_bg_reset $tename
  bgload[$tename]=""
  __tt_pv_tune_open $tename
}

__tt_te_edge() {
  local text
  local -i w=$1 col i c
  local -a line=("${(@s::)${(l:w::─:)}}")
  line[1]=${2[1]} line[w]=${2[2]}
  shift 2
  while (( $# >= 2 )); do
    col=$1 text=$2
    shift 2
    for (( i = 1; i <= ${#text}; i++ )); do
      c=$(( col + i ))
      (( c > 1 && c < w )) && line[c]=${text[i]}
    done
  done
  REPLY=${(j::)line}
}

__tt_te_boxed() {
  setopt localoptions extendedglob
  local text=$1 plain=${1//$'\e'\[[0-9;]##m/}
  local -i room=$(( $2 - 2 )) pad
  if (( ${(m)#plain} > room )); then
    __tt_clip "$text" $room
    text=$REPLY plain=${REPLY//$'\e'\[[0-9;]##m/}
  fi
  pad=$(( room - ${(m)#plain} ))
  REPLY=$d"│"$dx$text${(l:pad:: :)}$d"│"$dx
}

__tt_te_rows() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local d=$TTHEME_SGR[dim] dx=$TTHEME_SGR[/dim] b=$TTHEME_SGR[bold] bx=$TTHEME_SGR[/bold] y=$TTHEME_SGR[warn] yx=$TTHEME_SGR[/warn] fx=$TTHEME_SGR[/fg] cell hex mark note REPLY
  local -a f=("${(@s:|:)TTHEME_TONE[$1]}") hx=(${=TTHEME_PALETTE[$1]}) names=($TTHEME_TONE_NAMES) cells=()
  local -i W=$2 i at
  (( color )) || d= dx= b= bx= y= yx= fx=
  for (( i = 1; i <= 20; i++ )); do
    cell=${f[i + 2]} mark=" "
    [[ ${cell[-2]} == t ]] && mark=$y$TTHEME_MARKS[on]$yx
    if [[ ${cell[-1]} == x ]]; then
      mark+=$b$TTHEME_MARKS[miss]$bx
    else
      mark+=" "
    fi
    cell=${cell%??} hex=${hx[i]#\#}
    if (( color )) && [[ ${#hex} == 6 ]]; then
      cells+=(" "$'\e[38;2;'$((16#${hex:0:2}))';'$((16#${hex:2:2}))';'$((16#${hex:4:2}))'m'$TTHEME_MARKS[swatch]$fx" $cell $mark")
    else
      cells+=("   $cell $mark")
    fi
  done
  for note in "$f[1]" "$f[2]"; do
    [[ -n $note ]] || continue
    at=$(( W - 4 - ${(m)#note} ))
    (( at > 11 )) && break
    note=""
  done
  reply=()
  __tt_te_edge $W ╭╮ 2 " Palette " ${note:+$at} ${note:+" $note "}
  reply+=("$d$REPLY$dx")
  for (( i = 1; i <= 4; i++ )); do
    __tt_te_boxed " ${(r:10:)names[i]}${cells[i]}" $W
    reply+=("$REPLY")
  done
  __tt_te_edge $W ├┤ "${TTHEME_TONE_RULE[@]}"
  reply+=("$d$REPLY$dx")
  for (( i = 5; i <= 12; i++ )); do
    __tt_te_boxed " ${(r:10:)names[i]}${cells[i]}${cells[i + 8]}" $W
    reply+=("$REPLY")
  done
  __tt_te_edge $W ╰╯
  reply+=("$d$REPLY$dx")
}

__tt_te_open() {
  local name=$1 REPLY
  tename=$name tfocus=3 tetop=0 msgt=0 screen=edit tbtn=0 tearm=0
  (( bgcw )) && __tt_pv_bg_state $name && __tt_pv_tune_open $name
  [[ -n $tune ]] && __tt_te_to_image 1
  __tt_te_forget
  __tt_te_track
  resized=1
  return 0
}

__tt_te_close() {
  [[ -n $tune ]] && __tt_pv_untune
  __tt_te_forget
  screen=list tfocus=0 tename="" tetop=0 tbtn=0 tearm=0 help=0 pick="" resized=1
  return 0
}

__tt_te_saved() {
  local name=$1 REPLY
  local -a names=(${=2})
  (( ${#names} )) && __tt_bg_saved $names
  [[ $mode == pin ]] || bgview=()
  __tt_pv_bg_reset $name
  bgload[$name]=""
  if (( $3 )); then
    __tt_label $name
    msg="Could not save the background of $REPLY" msgt=300
  fi
  if [[ $tename == "$name" && -n $tune ]]; then
    __tt_pv_bg_reopen $name "$tpick" $tf
  fi
  return 0
}

__tt_te_save() {
  msg="Saved" msgt=200
  __tt_te_unsaved || return 0
  local name=$tename
  local -i row=$tf
  __tt_pv_tune_keep
  __tt_pv_behind $name "" __tt_te_saved "Saved" __tt_pv_bg_save_behind
  bgedit=() bgswap=()
  __tt_pv_tune_open $name
  tf=$row
  return 0
}

__tt_te_apply() {
  if __tt_te_unsaved; then
    __tt_te_save_image
    msg="Saved" msgt=200
  fi
  if (( canpick )); then
    pick=$tename pk=$pkdef
    return 0
  fi
  sel=$tename
  return 1
}

__tt_te_image() {
  [[ -n $tune ]] || __tt_pv_bg_findable $tename
}

__tt_te_rows_of() {
  local -a search=()
  __tt_pv_bg_findable && search=(9)
  reply=($search)
  [[ -n $tune ]] || { (( ${#reply} )) || reply=(6); return 0 }
  reply=(6 $search 4 5 1 2 3)
  (( ${#tel8} )) && reply=(8 $reply)
  (( ${#tel7} )) && reply=(7 $reply)
  return 0
}

__tt_te_to_image() {
  local -a reply
  __tt_te_rows_of
  tfocus=1 tf=${reply[(r)6]:-$reply[1]} tl=1
  [[ $1 == last ]] && tf=$reply[-1]
  [[ $1 == first ]] && tf=$reply[1]
  return 0
}

__tt_te_to_palette() {
  tfocus=3
}

__tt_te_colors() {
  local REPLY
  __tt_pv_act edit_colors
  case $REPLY in
    select) __tt_te_apply; return ;;
    save) __tt_te_save ;;
    close) __tt_te_close ;;
    previous)
      if __tt_te_image; then
        __tt_te_to_image last
      else
        __tt_te_to_apply
      fi
      ;;
    next) tfocus=0 tbtn=0 ;;
    last) __tt_te_to_apply ;;
    first) __tt_te_to_top ;;
  esac
  return 0
}

__tt_te_to_sample() {
  tfocus=2
}

__tt_te_to_apply() {
  tfocus=4
}

__tt_te_to_top() {
  if __tt_te_image; then
    __tt_te_to_image first
  else
    __tt_te_to_palette
  fi
}

__tt_te_find() {
  local name=$tename
  __tt_pv_bg_findable $name || return 0
  __tt_pv_behind_wait
  __tt_te_save_image
  __tt_pv_untune
  __tt_pv_bg_find $name
  __tt_pv_bg_state $name && __tt_pv_tune_open $name
  __tt_te_to_image
  return 0
}

__tt_pv_unpaint() {
  if (( pvbare )) && [[ $painted != "$orig" || $applied != "$orig" || -n $TTHEME_PAINTED ]]; then
    __tt_osc_reset
  elif [[ $painted != "$orig" ]]; then
    if [[ -z $orig ]]; then
      __tt_osc_reset
    else
      __tt_apply "$orig"
    fi
  elif [[ $applied != "$orig" ]]; then
    __tt_pv_paint "${TTHEME_PAINTED:+$orig}"
  fi
}

__tt_te_edit() {
  local name=$tename err back=$applied REPLY
  local -i rc
  __tt_te_save_image
  __tt_te_forget
  __tt_pv_untune
  __tt_pv_leave
  __tt_bg_hide $name
  err=$(__tt_cli tone $name edit 2>&1 >/dev/tty)
  rc=$?
  err=${${err//$'\n'/ }## #}
  if (( rc == 0 )); then
    __tt_pv_reread
    __tt_reload
    back=${TTHEME_PALETTE[$name]:-$back}
  fi
  applied=$back
  __tt_pv_back
  if (( rc == 0 )); then
    __tt_pv_bg_reset $name
    bgload[$name]=""
    msg=${err:-"Saved"} msgt=200
  elif (( rc == 1 )); then
    __tt_label $name
    msg=${err:-"Could not tune the colors of $REPLY"} msgt=300
  fi
  __tt_pv_bg_state $name && __tt_pv_tune_open $name
  (( rc == 0 )) || return 0
  __tt_te_apply
}

__tt_te_reset_job() { __tt_cli tone $1 reset 2>&1 >/dev/null }

__tt_te_reset() {
  [[ $pvjob == "$tename" ]] && return 0
  __tt_pv_behind_wait
  local name=$tename
  __tt_te_save_image
  __tt_te_forget
  tbtn=0 tearm=0
  __tt_pv_behind $name "$tpick" __tt_te_was_reset "Putting the original colors back" __tt_te_reset_job $name
}

__tt_te_was_reset() {
  local name=$1 err=$2 shown REPLY
  local -i rc=$3
  resized=1 bgdim=()
  if (( rc == 0 )); then
    __tt_name_of "$applied"
    shown=$REPLY
    __tt_pv_reread
    __tt_reload
    if [[ $shown == "$name" && -n ${TTHEME_PALETTE[$name]} ]]; then
      __tt_pv_paint "${TTHEME_PALETTE[$name]}" && applied=${TTHEME_PALETTE[$name]}
    fi
    __tt_pv_bg_reset $name
    bgload[$name]=""
    msg=${err:-"Back to the original colors"} msgt=200
  elif (( rc == 1 )); then
    __tt_label $name
    msg=${err:-"Could not reset the colors of $REPLY"} msgt=300
  fi
  if [[ $tename == "$name" ]] && __tt_pv_bg_state $name; then
    __tt_pv_bg_reopen $name "$tpick" $tf
  fi
  return 0
}

__tt_te_resetting() {
  if (( tearm )); then
    __tt_te_reset
  else
    tearm=1
  fi
}

__tt_te_palette() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i armed=$tearm
  tearm=0
  (( ${TTHEME_TUNED[(Ie)$tename]} )) || tbtn=0
  local REPLY
  __tt_pv_act edit_palette
  case $REPLY in
    select)
      if (( tbtn )); then
        tearm=$armed
        __tt_te_resetting
      else
        __tt_te_edit || return 1
      fi
      ;;
    switch) (( ${TTHEME_TUNED[(Ie)$tename]} )) && tbtn=$(( ! tbtn )) ;;
    save) __tt_te_save ;;
    close) (( armed )) || __tt_te_close ;;
    previous) __tt_te_to_palette ;;
    next) __tt_te_to_sample ;;
    last) __tt_te_to_apply ;;
    first) __tt_te_to_top ;;
  esac
  return 0
}

__tt_pv_te_image() {
  local -a order reply
  local -a urls
  local -i i
  local REPLY
  __tt_te_rows_of
  order=($reply)
  i=${order[(Ie)$tf]}
  (( i )) || { tf=${order[(r)6]:-$order[1]}; i=${order[(Ie)$tf]} }
  (( tf == 7 )) && urls=("${tel7[@]}")
  (( tf == 8 )) && urls=("${tel8[@]}")
  case $key in
    h) key=left ;;
    l) key=right ;;
  esac
  __tt_pv_act edit_picture
  case $REPLY in
    save) __tt_te_save ;;
    close) __tt_te_close ;;
    previous)
      if (( i > 1 )); then
        tf=${order[i-1]} tl=1
      else
        __tt_te_to_apply
      fi
      ;;
    next)
      if (( i < ${#order} )); then
        tf=${order[i+1]} tl=1
      else
        __tt_te_to_palette
      fi
      ;;
    first) tf=${order[1]} tl=1 ;;
    last) __tt_te_to_apply ;;
    select)
      if (( tf == 9 )) || [[ -z $tune ]] && __tt_pv_bg_findable; then
        __tt_te_find
      elif (( tf >= 7 )); then
        __tt_pv_visit "${urls[tl]}"
      else
        __tt_te_apply
        return
      fi
      ;;
    find) __tt_te_find ;;
    adjust)
      if (( tf == 9 )); then
        :
      elif (( tf >= 7 )); then
        [[ $key == *left ]] && (( tl > 1 )) && (( tl-- ))
        [[ $key == *right ]] && (( tl < ${#urls} )) && (( ++tl ))
      elif (( tf == 6 )); then
        if [[ -z $tune ]]; then
          :
        elif [[ $key == *left ]]; then
          __tt_pv_bg_pick -1
        else
          __tt_pv_bg_pick 1
        fi
      elif [[ -n $tune ]]; then
        __tt_pv_tune
      fi
      ;;
    default) [[ -n $tune ]] && (( tf < 6 )) && __tt_pv_tune ;;
    tune) [[ -n $tune ]] && __tt_pv_tune ;;
  esac
  [[ -n $tune ]] || { __tt_te_rows_of; tf=$reply[1] }
  return 0
}

__tt_te_button() {
  local REPLY
  __tt_pv_act edit_sample
  case $REPLY in
    select) screen=sample ;;
    save) __tt_te_save ;;
    close) __tt_te_close ;;
    previous) tfocus=0 tbtn=0 ;;
    next) __tt_te_to_apply ;;
    first) __tt_te_to_top ;;
  esac
  return 0
}

__tt_te_applying() {
  local REPLY
  __tt_pv_act edit_apply
  case $REPLY in
    select) __tt_te_apply; return ;;
    save) __tt_te_save ;;
    close) __tt_te_close ;;
    previous) __tt_te_to_sample ;;
    next) __tt_te_to_top ;;
  esac
  return 0
}

__tt_pv_te() {
  [[ $key == $'\r' ]] || tearm=0
  local REPLY
  __tt_pv_act edit
  case $REPLY in
    quit) return 1 ;;
    apply) __tt_te_apply; return $? ;;
    help) help=1; return 0 ;;
    undo|redo) __tt_te_travel $REPLY; return 0 ;;
  esac
  case $tfocus in
    0) __tt_te_palette ;;
    1) __tt_pv_te_image ;;
    2) __tt_te_button ;;
    3) __tt_te_colors ;;
    *) __tt_te_applying ;;
  esac
  return $?
}

__tt_pv_te_head() {
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] b=$TTHEME_SGR[bold] y=$TTHEME_SGR[warn] line REPLY
  local -i col=$1 end=$2 room=$(( $2 - $1 + 1 ))
  (( color )) || z= d= b= y=
  __tt_te_unsaved && (( room -= 11 ))
  __tt_label $tename
  line=$b$ac$TTHEME_MARKS[current]$z" "$b$REPLY$z
  __tt_work_of $tename
  [[ -n $REPLY ]] && line+="  "$d$REPLY$z
  __tt_clip "$line" $room
  out+=$'\e[1;'$col'H'$REPLY$z
  __tt_te_unsaved && out+=$'\e[1;'$(( end - 8 ))'H'$y$TTHEME_MARKS[on]$z" "$d"unsaved"$z
  return 0
}

__tt_pv_te_tile() {
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] b=$TTHEME_SGR[bold] sty top side bot
  local -i y=$1 col=$2 r tc=10 over=0
  (( color )) || z= d= b=
  (( color )) && [[ $mhov == tefind ]] && over=1
  if (( over && mhp )); then
    sty=$b$ac top="┏${(l:tc::━:)}┓" side="┃" bot="┗${(l:tc::━:)}┛"
  elif (( over )); then
    sty=$b$ac top="╭${(l:tc::─:)}╮" side="│" bot="╰${(l:tc::─:)}╯"
  else
    sty=$d top="╭${(l:tc::─:)}╮" side="│" bot="╰${(l:tc::─:)}╯"
  fi
  out+=$'\e['$y';'$col'H'$sty$top$z
  for (( r = 1; r <= 3; r++ )); do
    out+=$'\e['$(( y + r ))';'$col'H'$sty$side${(l:tc::░:)}$side$z
  done
  out+=$'\e['$(( y + 4 ))';'$col'H'$sty$bot$z
  return 0
}

__tt_pv_te_ghost() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim]
  local -a labs=($TTHEME_PANEL_LABELS) at=($TTHEME_PANEL_ROWS)
  local -a reply
  local -i r0=$1 col=$2 T v=$(( $2 + TTHEME_PANEL[value] )) i
  (( color )) || z= d=
  __tt_pv_te_room $2 $3
  T=$reply[1]
  out+=$'\e['$(( r0 + at[4] ))';'$col'H  '$d$labs[4]$'\e['$(( r0 + at[4] ))';'$v'H'" $TTHEME_PANEL_COLORINGS[2]  $TTHEME_PANEL_COLORINGS[4] "$z
  out+=$'\e['$(( r0 + at[5] ))';'$col'H  '$d$labs[5]$'\e['$(( r0 + at[5] ))';'$v'H'" $TTHEME_PANEL_EDGES[2]  $TTHEME_PANEL_EDGES[4]  $TTHEME_PANEL_EDGES[6] "$z
  out+=$'\e['$(( r0 + at[1] ))';'$col'H  '$d$labs[1]$'\e['$(( r0 + at[1] ))';'$v'H'${(l:T::─:)}$z
  for (( i = 1; i <= 9; i++ )); do
    out+=$'\e['$(( r0 + at[2] - 1 + (i - 1) / 3 ))';'$(( v + (i - 1) % 3 * 3 ))'H'$d$TTHEME_MARKS[spot]$z
  done
  out+=$'\e['$(( r0 + at[2] ))';'$col'H  '$d$labs[2]$z
  out+=$'\e['$(( r0 + at[3] ))';'$col'H  '$d$labs[3]$'\e['$(( r0 + at[3] ))';'$v'H'${(l:T::─:)}$z
  return 0
}

__tt_pv_te_edge() {
  local left=$4 right=$5 sty=$6 hs=$7 head=$8 tail=$9 z=$TTHEME_SGR[reset] line
  local -i y=$1 col=$2 w=$3 n
  (( color )) || z=
  n=$(( w - 3 - (${#head} ? ${(m)#head} + 2 : 0) - (${#tail} ? ${(m)#tail} + 3 : 0) ))
  (( n < 0 )) && n=0
  line=$sty$left"─"$z
  [[ -n $head ]] && line+=$hs" $head "$z
  line+=$sty${(l:n::─:)}
  [[ -n $tail ]] && line+=" $tail ─"
  out+=$'\e['$y';'$col'H'$line$right$z
}

__tt_pv_te_sides() {
  local sty=$5 z=$TTHEME_SGR[reset]
  local -i y r1=$2 col=$3 w=$4
  (( color )) || z=
  for (( y = $1; y <= r1; y++ )); do
    out+=$'\e['$y';'$col'H'$sty"│"$z$'\e['$y';'$(( col + w - 1 ))'H'$sty"│"$z
  done
}

__tt_pv_box() {
  local d=$TTHEME_SGR[dim] title=$3 tail=$4
  (( ${(m)#title} + ${(m)#tail} + 8 > sw )) && tail=""
  if (( ${(m)#title} + 5 > sw )); then
    while [[ -n $title ]] && (( ${(m)#title} + 6 > sw )); do title=${title[1,-2]}; done
    title+=…
  fi
  __tt_pv_te_edge $1 $sc $sw ╭ ╮ "$d" "$TTHEME_SGR[bold]$gc" "$title" "$tail"
  __tt_pv_te_sides $(( $1 + 1 )) $(( $2 - 1 )) $sc $sw "$d"
  __tt_pv_te_edge $2 $sc $sw ╰ ╯ "$d"
}

__tt_pv_te_images() {
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] b=$TTHEME_SGR[bold] st="  " tt note="0/0"
  local -a held
  local -i y=$1 col=$2 end=$3 n
  (( color )) || z= d= b=
  tt=$d
  if [[ -n $tune ]]; then
    held=(${=bgpics[$tune]})
    n=${held[(Ie)${${tpick#$tune}#:}]}
    (( n )) || n=${held[(Ie)${bgact[$tune]}]}
    (( n )) || n=1
    note="$n/$(( ${#held} ? ${#held} : 1 ))"
  fi
  (( tfocus == 1 && tf == 6 )) && st=$ac$TTHEME_MARKS[focus]$z" " tt=$b
  out+=$'\e['$y';'$col'H'$st$tt"Pictures"$z$'\e['$y';'$(( end - ${#note} + 1 ))'H'$d$note$z
  pvz+=("$y $col $end teimg")
}

__tt_pv_te_searchrow() {
  __tt_pv_bg_findable || return 0
  local -i y=$1 x=$2
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill $(( tfocus == 1 && tf == 9 )) tesearch "Search picture"
  pvz+=("$y $x $(( x + 17 )) tesearch")
}

__tt_pv_te_room() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i room=$(( $2 - $1 )) bw=0 T
  (( room >= TTHEME_PANEL[roomy] )) && bw=$TTHEME_PANEL[reset]
  T=$(( room - TTHEME_PANEL[spare] - bw ))
  (( T < TTHEME_PANEL[least] )) && T=$TTHEME_PANEL[least]
  reply=($T $bw)
}

__tt_pv_te_default() {
  (( $3 )) || return 0
  local -i y=$1 end=$2 x=$(( $2 - $3 + 1 ))
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_chip "tedefault $4" Reset
  pvz+=("$y $x $end tedefault $4")
}

__tt_pv_te_chip() {
  local face=chip
  if (( ! color )); then
    out+="[$2]"
    return 0
  fi
  [[ $mhov == "$1" ]] && face=hot
  [[ $mhov == "$1" && $mhp == 1 ]] && face=pill
  out+=$TTHEME_SGR[$face]" $2 "$TTHEME_SGR[/$face]
}

__tt_pv_te_pill() {
  local z=$TTHEME_SGR[reset]
  (( color )) || z=
  if (( $1 )); then
    (( color )) && out+=$ac$TTHEME_MARKS[focus]$z" "$pl" $3 "$z || out+="$TTHEME_MARKS[focus] [$3]"
  elif (( color )); then
    out+="  "
    __tt_pv_te_chip "$2" "$3"
  else
    out+="   $3 "
  fi
}

__tt_pv_te_editrow() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] note="changes its colors full screen"
  local -i y=$1 col=$2 end=$3 x=$(( $2 + 2 ))
  local reset="Reset palette"
  (( color )) || z= d=
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill $(( tfocus == 0 && ! tbtn )) teedit "Edit palette"
  pvz+=("$y $col $(( x + 15 )) teedit")
  x+=16
  if (( ${TTHEME_TUNED[(Ie)$tename]} )); then
    out+="  "
    (( tearm )) && { __tt_capped "Reset? enter again"; reset=$REPLY }
    __tt_pv_te_pill $(( tfocus == 0 && tbtn )) tereset "$reset"
    pvz+=("$y $(( x + 2 )) $(( x + ${#reset} + 5 )) tereset")
    x+=$(( ${#reset} + 6 ))
    (( tfocus == 0 && tbtn )) && note="back to its own colors"
    (( tearm )) && note="drops your tuning"
  fi
  (( ${#note} <= end - x - 3 )) && out+="  "$d$note$z
}

__tt_pv_te_linkrow() {
  [[ -n $REPLY ]] || return 0
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] cm="  " cs=$TTHEME_SGR[dim] ls=$TTHEME_SGR[dim] one
  local -a f
  local -i y=$1 x=$2 row=$3 v=$(( TTHEME_PANEL[value] - 2 ))
  (( color )) || z= cs= ls=
  if (( tfocus == 1 && tf == row )); then
    cm=$ac$TTHEME_MARKS[focus]$z" " cs="" ls=$TTHEME_SGR[bold]
    (( color )) || ls=
  elif [[ $mhov == "telink $row "* ]]; then
    cs=""
  fi
  out+=$'\e['$y';'$x'H'$cm$ls${(r:v:)4}$z$cs$REPLY$z
  for one in $lz; do
    f=(${=one})
    pvz+=("$y $(( x + 2 + v + f[1] )) $(( x + 2 + v + f[2] )) telink $row $f[3]")
  done
  return 0
}

__tt_pv_te_samplerow() {
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] note="shows it full screen in a sample"
  local -i y=$1 col=$2 end=$3 x=$(( $2 + 2 ))
  (( color )) || z= d=
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill $(( tfocus == 2 )) tesample "Preview palette"
  pvz+=("$y $col $(( x + 18 )) tesample")
  (( ${#note} <= end - x - 22 )) && out+="  "$d$note$z
  return 0
}

__tt_pv_te_panel() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] b=$TTHEME_SGR[bold] dx=$TTHEME_SGR[/dim] bx=$TTHEME_SGR[/bold] ax=$TTHEME_SGR[/accent] fs hs st note row REPLY
  local -i col=$1 end=$2 r0=$3 r1=$4 ix=$(( $1 + 2 )) ie=$(( $2 - 2 )) R W T P I=3 V i y pics=0 tfs=$tf
  local -a frame
  (( color )) || z= d= b=
  tel7=() tel8=()
  [[ $tlpick == "$tpick" ]] || tl=1 tlpick=$tpick
  R=$(( r1 - r0 + 1 )) W=$(( end - col + 1 ))
  __tt_te_rows $tename $W
  frame=("${reply[@]}")
  T=${#frame} P=$(( T + 3 ))
  __tt_te_image && pics=1
  (( pics && 20 <= R && (tfocus == 1 || 20 + P + 1 <= R) )) && I=20
  V=$(( I + P + 1 ))
  teend=$(( r0 + V ))
  if (( V <= R || tfocus == 1 || tfocus < 0 )); then
    tetop=0
  else
    tetop=$(( V - R ))
  fi
  fs=$d hs=$d
  (( tfocus == 1 )) && fs=$ac hs=$b$ac
  (( tfocus != 1 && color )) && [[ $mhov == teimg ]] && fs="" hs=$b
  if (( tetop == 0 && I <= R )); then
    y=$r0
    st=""
    [[ -n $tune ]] && { (( bgoff[$tpick] )) && st=off || st=on }
    __tt_pv_te_edge $y $col $W ╭ ╮ "$fs" "$hs" Picture "$st"
    __tt_pv_te_sides $(( y + 1 )) $(( y + I - 2 )) $col $W "$fs"
    __tt_pv_te_edge $(( y + I - 1 )) $col $W ╰ ╯ "$fs"
    if (( pics )); then
      for (( i = 0; i < I; i++ )); do
        pvz+=("$(( y + i )) $col $end teimg")
      done
    fi
    if (( I == 20 )); then
      if [[ -n $tune ]]; then
        __tt_pv_bg_credit $(( ie - ix - TTHEME_PANEL[value] + 1 ))
        __tt_pv_te_linkrow $(( y + 1 )) $ix 7 Source
        __tt_pv_bg_profiles $(( ie - ix - TTHEME_PANEL[value] + 1 ))
        __tt_pv_te_linkrow $(( y + 2 )) $ix 8 Artist
      fi
      __tt_pv_te_images $(( y + 3 )) $ix $ie
      __tt_pv_te_searchrow $(( y + 9 )) $ix
      if [[ -n $tune ]]; then
        bgstrip="$(( y + 3 )) $ix $ie $tune $tpick"
        (( tfocus == 1 )) || tf=0
        __tt_pv_bg_panel $tpick $(( y + 11 )) $ix $ie
        tf=$tfs
      else
        __tt_pv_te_tile $(( y + 4 )) $ix
        for (( i = 4; i <= 8; i++ )); do
          pvz+=("$(( y + i )) $ix $(( ix + 11 )) tefind")
        done
        __tt_pv_te_ghost $(( y + 11 )) $ix $ie
      fi
    elif (( pics )); then
      __tt_pv_te_images $(( y + 1 )) $ix $ie
    elif (( bgcw )); then
      out+=$'\e['$(( y + 1 ))';'$ix'H'$d"No picture yet"$z
    else
      out+=$'\e['$(( y + 1 ))';'$ix'H'$d"This terminal shows no pictures"$z
    fi
  fi
  fs=$d
  (( tfocus == 0 || tfocus == 2 || tfocus == 3 )) && fs=$ac
  (( tfocus == 1 || tfocus == 4 || tfocus < 0 )) && (( color )) && [[ $mhov == tepal ]] && fs=""
  for (( i = 1; i <= P; i++ )); do
    y=$(( r0 + I + i - 1 - tetop ))
    (( y >= r0 && y <= r1 )) || continue
    if (( i == T )); then
      __tt_pv_te_edge $y $col $W ├ ┤ "$fs"
    elif (( i == T + 1 )); then
      __tt_pv_te_sides $y $y $col $W "$fs"
      __tt_pv_te_editrow $y $col $end
    elif (( i == T + 2 )); then
      __tt_pv_te_sides $y $y $col $W "$fs"
      __tt_pv_te_samplerow $y $col $end
    else
      row=${frame[i == P ? T : i]}
      if (( (tfocus == 0 || tfocus == 2 || tfocus == 3) && color )); then
        row=${${row//$d/$ac}//$dx/$bx$ax}
        (( i == 1 )) && row=${row/ Palette /$b" Palette "$bx}
      elif (( color )) && [[ $mhov == tepal ]]; then
        row=${row//$d/}
      fi
      (( i == 1 && tfocus == 3 )) && row=${row/"─"/$TTHEME_MARKS[focus]}
      out+=$'\e['$y';'$col'H'$row$z
      pvz+=("$y $col $end tepal")
    fi
  done
  y=$(( r0 + I + P - tetop ))
  (( y >= r0 && y <= r1 )) || return 0
  pvz+=("$y $col $end teapply")
  if [[ $mode == pin ]]; then
    note="saves, then asks how far it reaches"
  elif (( canpick )); then
    note="saves, then asks where"
  else
    note="saves and uses it in this tab"
  fi
  out+=$'\e['$y';'$ix'H'
  __tt_pv_te_pill $(( tfocus == 4 )) teapply Apply
  (( ${#note} <= end - ix - 10 )) && out+="  "$d$note$z
  return 0
}

__tt_pv_te_draw() {
  local -i i end=$(( pw - 1 < 66 ? pw - 1 : 66 ))
  for (( i = 1; i < ph; i++ )); do
    out+=$'\e['$i$';1H\e[K'
  done
  __tt_pv_te_head 2 $end
  __tt_pv_te_panel 2 $end 3 $(( ph - 2 ))
  reach=()
  if [[ -n $pick && $mode == pin ]]; then
    __tt_pv_reach $se $(( ph - 14 ))
    if (( ${#reach} )); then
      __tt_label "${bgview[$pick]:-$pick}"
      __tt_pv_head $(( ph - 2 - ${#reach} )) 1 $se "$REPLY" "$rsub"
      for (( i = 1; i <= ${#reach}; i++ )); do
        out+=$'\e['$(( ph - 2 - ${#reach} + i ))$';1H\e[K'${reach[i]}
      done
    fi
  fi
  (( help )) && __tt_pv_help
  out+=$'\e['$ph';1H'
  __tt_pv_foot $se
  __tt_pv_note $se
  (( osdt > 0 )) && __tt_pv_osd
  __tt_pv_flush
}

__tt_pv_te_glance() {
  local tename=$1 tune="" tpick="" REPLY
  local -i tfocus=-1 tbtn=0 tearm=0 tetop=0 tf=0 tl=0
  local tlpick=""
  local -a tel7 tel8
  local -A tsnaps=()
  if __tt_pv_bg_state $1; then
    __tt_pv_shows $1
    tpick=$REPLY tune=$1
    __tt_bg_load $tpick
  fi
  __tt_pv_te_head $2 $3
  __tt_pv_te_panel $2 $3 3 $4
}
