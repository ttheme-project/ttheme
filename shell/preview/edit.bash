__tt_te_unsaved() {
  local img
  for img in "${!tsnaps[@]}"; do
    [[ "${bgsize[$img]-} ${bgpos[$img]-} ${bgop[$img]-} ${bgoff[$img]-}" == "${tsnaps[$img]}" ]] || return 0
  done
  [[ -n $tune && $tpick != "${bgview[$tune]:-$tune}" ]]
}

__tt_te_save_image() {
  __tt_te_unsaved || return 0
  local REPLY
  __tt_pv_tune_keep
  if ! __tt_pv_bg_save > /dev/null 2>&1; then
    __tt_label "$tename"
    msg="Could not save the background of $REPLY" msgt=300
  fi
  bgedit=() bgswap=()
  [[ $mode == pin ]] || bgview=()
  __tt_pv_bg_reset "$tename"
  bgload[$tename]=''
  __tt_pv_tune_open "$tename"
}

__tt_te_edge() {
  local left=${2:0:1} right=${2:1:1} line
  local -i w=$1 col n
  __tt_fill "$(( w - 2 ))" ─
  line=$REPLY
  shift 2
  while (( $# >= 2 )); do
    col=$(( $1 - 1 )) n=${#2}
    (( n <= w - 2 - col )) || n=$(( w - 2 - col ))
    (( n <= 0 )) || line=${line:0:col}${2:0:n}${line:col + n}
    shift 2
  done
  REPLY=$left$line$right
}

__tt_te_boxed() {
  local text=$1
  local -i room=$(( $2 - 2 )) pad
  __tt_plain "$text"
  __tt_width "$REPLY"
  if (( REPLY > room )); then
    __tt_clip "$text" "$room"
    text=$REPLY
    __tt_plain "$text"
    __tt_width "$REPLY"
  fi
  pad=$(( room - REPLY ))
  __tt_fill "$pad" ' '
  REPLY="$d│$dx$text$REPLY$d│$dx"
}

__tt_te_rows() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local d=${TTHEME_SGR[dim]} dx=${TTHEME_SGR[/dim]} b=${TTHEME_SGR[bold]} bx=${TTHEME_SGR[/bold]} y=${TTHEME_SGR[warn]} yx=${TTHEME_SGR[/warn]} fx=${TTHEME_SGR[/fg]} cell hex mark note one REPLY
  local -a hx=(${TTHEME_PALETTE[$1]-}) f cells=()
  local -i W=$2 i at
  (( color )) || d='' dx='' b='' bx='' y='' yx='' fx=''
  __tt_split '|' "${TTHEME_TONE[$1]-}"
  f=("${reply[@]}")
  for (( i = 0; i < 20; i++ )); do
    cell=${f[i + 2]-} mark=' '
    [[ $cell != *t? ]] || mark=$y${TTHEME_MARKS[on]}$yx
    if [[ $cell == *x ]]; then
      mark+=$b${TTHEME_MARKS[miss]}$bx
    else
      mark+=' '
    fi
    cell=${cell%??} hex=${hx[i]-}
    hex=${hex#\#}
    if (( color )) && [[ ${#hex} == 6 ]]; then
      printf -v one ' \e[38;2;%d;%d;%dm%s' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2})) "${TTHEME_MARKS[swatch]}$fx $cell $mark"
      cells+=("$one")
    else
      cells+=("   $cell $mark")
    fi
  done
  for note in "${f[0]-}" "${f[1]-}"; do
    [[ -n $note ]] || continue
    __tt_width "$note"
    at=$(( W - 4 - REPLY ))
    (( at <= 11 )) || break
    note=''
  done
  reply=()
  __tt_te_edge "$W" ╭╮ 2 ' Palette ' ${note:+"$at" " $note "}
  reply+=("$d$REPLY$dx")
  for (( i = 0; i < 4; i++ )); do
    __tt_pad "${TTHEME_TONE_NAMES[i]}" 10
    __tt_te_boxed " $REPLY${cells[i]}" "$W"
    reply+=("$REPLY")
  done
  __tt_te_edge "$W" ├┤ "${TTHEME_TONE_RULE[@]}"
  reply+=("$d$REPLY$dx")
  for (( i = 4; i < 12; i++ )); do
    __tt_pad "${TTHEME_TONE_NAMES[i]}" 10
    __tt_te_boxed " $REPLY${cells[i]}${cells[i + 8]}" "$W"
    reply+=("$REPLY")
  done
  __tt_te_edge "$W" ╰╯
  reply+=("$d$REPLY$dx")
}

__tt_te_open() {
  local name=$1 REPLY
  tename=$name tfocus=3 tetop=0 msgt=0 screen=edit tbtn=0 tearm=0
  (( ! bgcw )) || ! __tt_pv_bg_state "$name" || __tt_pv_tune_open "$name"
  [[ -z $tune ]] || __tt_te_to_image 1
  resized=1
  return 0
}

__tt_te_close() {
  [[ -z $tune ]] || __tt_pv_untune
  screen=list tfocus=0 tename='' tetop=0 tbtn=0 tearm=0 help=0 pick='' resized=1
  return 0
}

__tt_te_saved() {
  local name=$1 REPLY
  local -a names=($2)
  (( ! ${#names[@]} )) || __tt_bg_saved "${names[@]}"
  [[ $mode == pin ]] || bgview=()
  __tt_pv_bg_reset "$name"
  bgload[$name]=''
  if (( $3 )); then
    __tt_label "$name"
    msg="Could not save the background of $REPLY" msgt=300
  fi
  if [[ $tename == "$name" && -n $tune ]]; then
    __tt_pv_bg_reopen "$name" "$tpick" "$tf"
  fi
  return 0
}

__tt_te_save() {
  msg=Saved msgt=200
  __tt_te_unsaved || return 0
  local name=$tename
  local -i row=$tf
  __tt_pv_tune_keep
  __tt_pv_behind "$name" '' __tt_te_saved Saved __tt_pv_bg_save_behind
  bgedit=() bgswap=()
  __tt_pv_tune_open "$name"
  tf=$row
  return 0
}

__tt_te_apply() {
  if __tt_te_unsaved; then
    __tt_te_save_image
    msg=Saved msgt=200
  fi
  if (( canpick )); then
    pick=$tename pk=$pkdef
    return 0
  fi
  sel=$tename
  return 1
}

__tt_te_image() {
  [[ -n $tune ]] || __tt_pv_bg_findable "$tename"
}

__tt_te_rows_of() {
  local -a search=()
  ! __tt_pv_bg_findable || search=(9)
  if [[ -z $tune ]]; then
    reply=("${search[@]:-6}")
    return 0
  fi
  reply=(6 "${search[@]}" 4 5 1 2 3)
  (( ! ${#tel8[@]} )) || reply=(8 "${reply[@]}")
  (( ! ${#tel7[@]} )) || reply=(7 "${reply[@]}")
  return 0
}

__tt_te_to_image() {
  local -a reply
  __tt_te_rows_of
  tfocus=1 tf=${reply[0]} tl=1
  ! __tt_in 6 "${reply[@]}" || tf=6
  [[ ${1-} != last ]] || tf=${reply[-1]}
  [[ ${1-} != first ]] || tf=${reply[0]}
  return 0
}

__tt_te_to_palette() {
  tfocus=3
}

__tt_te_colors() {
  local REPLY
  __tt_pv_act edit_colors
  case $REPLY in
    select) __tt_te_apply; return $? ;;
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
  __tt_pv_bg_findable "$name" || return 0
  __tt_te_save_image
  __tt_pv_untune
  __tt_pv_bg_find "$name"
  ! __tt_pv_bg_state "$name" || __tt_pv_tune_open "$name"
  __tt_te_to_image
  return 0
}

__tt_pv_unpaint() {
  if (( pvbare )) && [[ $painted != "$orig" || $applied != "$orig" || -n ${TTHEME_PAINTED-} ]]; then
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
  __tt_pv_untune
  __tt_pv_leave
  __tt_bg_hide "$name"
  err=$(__tt_cli tone "$name" edit 2>&1 > /dev/tty)
  rc=$?
  err=${err//$'\n'/ }
  err=${err##+( )}
  if (( rc == 0 )); then
    __tt_pv_reread
    __tt_reload
    back=${TTHEME_PALETTE[$name]:-$back}
  fi
  applied=$back
  __tt_pv_back
  if (( rc == 0 )); then
    __tt_pv_bg_reset "$name"
    bgload[$name]=''
    msg=${err:-Saved} msgt=200
  elif (( rc == 1 )); then
    __tt_label "$name"
    msg=${err:-"Could not tune the colors of $REPLY"} msgt=300
  fi
  ! __tt_pv_bg_state "$name" || __tt_pv_tune_open "$name"
  (( rc == 0 )) || return 0
  __tt_te_apply
}

__tt_te_reset_job() { __tt_cli tone "$1" reset 2>&1 > /dev/null; }

__tt_te_reset() {
  [[ $pvjob != "$tename" ]] || return 0
  __tt_pv_behind_wait
  local name=$tename
  __tt_te_save_image
  tbtn=0 tearm=0
  __tt_pv_behind "$name" "$tpick" __tt_te_was_reset 'Putting the original colors back' __tt_te_reset_job "$name"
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
    if [[ $shown == "$name" && -n ${TTHEME_PALETTE[$name]-} ]]; then
      __tt_pv_paint "${TTHEME_PALETTE[$name]}" && applied=${TTHEME_PALETTE[$name]}
    fi
    __tt_pv_bg_reset "$name"
    bgload[$name]=''
    msg=${err:-'Back to the original colors'} msgt=200
  elif (( rc == 1 )); then
    __tt_label "$name"
    msg=${err:-"Could not reset the colors of $REPLY"} msgt=300
  fi
  if [[ $tename == "$name" ]] && __tt_pv_bg_state "$name"; then
    __tt_pv_bg_reopen "$name" "$tpick" "$tf"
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
  local REPLY
  local -i armed=$tearm tuned=0
  tearm=0
  ! __tt_in "$tename" "${TTHEME_TUNED[@]}" || tuned=1
  (( tuned )) || tbtn=0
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
    switch) (( ! tuned )) || tbtn=$(( ! tbtn )) ;;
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
  local -a reply urls=()
  local -i i
  local REPLY
  __tt_te_rows_of
  __tt_index "$tf" "${reply[@]}" || {
    tf=${reply[0]}
    ! __tt_in 6 "${reply[@]}" || tf=6
    __tt_index "$tf" "${reply[@]}"
  }
  i=$REPLY
  (( tf != 7 )) || urls=("${tel7[@]}")
  (( tf != 8 )) || urls=("${tel8[@]}")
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
        tf=${reply[i - 2]} tl=1
      else
        __tt_te_to_apply
      fi
      ;;
    next)
      if (( i < ${#reply[@]} )); then
        tf=${reply[i]} tl=1
      else
        __tt_te_to_palette
      fi
      ;;
    first) tf=${reply[0]} tl=1 ;;
    last) __tt_te_to_apply ;;
    select)
      if (( tf == 9 )) || { [[ -z $tune ]] && __tt_pv_bg_findable; }; then
        __tt_te_find
      elif (( tf >= 7 )); then
        __tt_pv_visit "${urls[tl - 1]-}"
      else
        __tt_te_apply
        return $?
      fi
      ;;
    find) __tt_te_find ;;
    adjust)
      if (( tf == 9 )); then
        :
      elif (( tf >= 7 )); then
        [[ $key != *left ]] || (( tl <= 1 )) || (( tl-- ))
        [[ $key != *right ]] || (( tl >= ${#urls[@]} )) || (( ++tl ))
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
    default) [[ -z $tune ]] || (( tf >= 6 )) || __tt_pv_tune ;;
    tune) [[ -z $tune ]] || __tt_pv_tune ;;
  esac
  [[ -n $tune ]] || { __tt_te_rows_of; tf=${reply[0]}; }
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
    select) __tt_te_apply; return $? ;;
    save) __tt_te_save ;;
    close) __tt_te_close ;;
    previous) __tt_te_to_sample ;;
    next) __tt_te_to_top ;;
  esac
  return 0
}

__tt_pv_te() {
  local REPLY
  [[ $key == $'\r' ]] || tearm=0
  __tt_pv_act edit
  case $REPLY in
    quit) return 1 ;;
    apply) __tt_te_apply; return $? ;;
    help) help=1; return 0 ;;
  esac
  case $tfocus in
    0) __tt_te_palette ;;
    1) __tt_pv_te_image ;;
    2) __tt_te_button ;;
    3) __tt_te_colors ;;
    *) __tt_te_applying ;;
  esac
}

__tt_pv_te_head() {
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} b=${TTHEME_SGR[bold]} y=${TTHEME_SGR[warn]} line REPLY
  local -i col=$1 end=$2 room=$(( $2 - $1 + 1 )) unsaved=0
  (( color )) || z='' d='' b='' y=''
  ! __tt_te_unsaved || unsaved=1
  (( ! unsaved )) || (( room -= 11 ))
  __tt_label "$tename"
  line="$b$ac${TTHEME_MARKS[current]}$z $b$REPLY$z"
  __tt_work_of "$tename"
  [[ -z $REPLY ]] || line+="  $d$REPLY$z"
  __tt_clip "$line" "$room"
  out+=$'\e[1;'$col'H'$REPLY$z
  (( ! unsaved )) || out+=$'\e[1;'$(( end - 8 ))"H$y${TTHEME_MARKS[on]}$z ${d}unsaved$z"
  return 0
}

__tt_pv_te_tile() {
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} b=${TTHEME_SGR[bold]} sty bar side=│ corners=╭╮╰╯ rule=─ REPLY
  local -i y=$1 col=$2 r tc=10
  (( color )) || z='' d='' b=''
  sty=$d
  if (( color )) && [[ $mhov == tefind ]]; then
    sty=$b$ac
    (( ! mhp )) || side=┃ corners=┏┓┗┛ rule=━
  fi
  __tt_fill "$tc" "$rule"
  bar=$REPLY
  __tt_fill "$tc" ░
  out+=$'\e['$y';'$col'H'$sty${corners:0:1}$bar${corners:1:1}$z
  for (( r = 1; r <= 3; r++ )); do
    out+=$'\e['$(( y + r ))';'$col'H'$sty$side$REPLY$side$z
  done
  out+=$'\e['$(( y + 4 ))';'$col'H'$sty${corners:2:1}$bar${corners:3:1}$z
  return 0
}

__tt_pv_te_ghost() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} rule REPLY
  local -i r0=$1 col=$2 T v i y
  T=$(( $3 - $2 - TTHEME_PANEL[spare] )) v=$(( $2 + TTHEME_PANEL[value] ))
  (( color )) || z='' d=''
  (( T >= TTHEME_PANEL[least] )) || T=${TTHEME_PANEL[least]}
  __tt_fill "$T" ─
  rule=$REPLY
  y=$(( r0 + TTHEME_PANEL_ROWS[3] ))
  out+=$'\e['$y';'$col"H  $d${TTHEME_PANEL_LABELS[3]}"$'\e['$y';'$v"H ${TTHEME_PANEL_COLORINGS[1]}  ${TTHEME_PANEL_COLORINGS[3]} $z"
  y=$(( r0 + TTHEME_PANEL_ROWS[4] ))
  out+=$'\e['$y';'$col"H  $d${TTHEME_PANEL_LABELS[4]}"$'\e['$y';'$v"H ${TTHEME_PANEL_EDGES[1]}  ${TTHEME_PANEL_EDGES[3]}  ${TTHEME_PANEL_EDGES[5]} $z"
  y=$(( r0 + TTHEME_PANEL_ROWS[0] ))
  out+=$'\e['$y';'$col"H  $d${TTHEME_PANEL_LABELS[0]}"$'\e['$y';'$v"H$rule$z"
  for (( i = 0; i < 9; i++ )); do
    out+=$'\e['$(( r0 + TTHEME_PANEL_ROWS[1] - 1 + i / 3 ))';'$(( v + i % 3 * 3 ))'H'$d${TTHEME_MARKS[spot]}$z
  done
  y=$(( r0 + TTHEME_PANEL_ROWS[1] ))
  out+=$'\e['$y';'$col"H  $d${TTHEME_PANEL_LABELS[1]}$z"
  y=$(( r0 + TTHEME_PANEL_ROWS[2] ))
  out+=$'\e['$y';'$col"H  $d${TTHEME_PANEL_LABELS[2]}"$'\e['$y';'$v"H$rule$z"
  return 0
}

__tt_pv_te_edge() {
  local left=$4 right=$5 sty=$6 hs=${7-} head=${8-} tail=${9-} z=${TTHEME_SGR[reset]} line REPLY
  local -i y=$1 col=$2 w=$3 n
  (( color )) || z=''
  n=$(( w - 3 ))
  if [[ -n $head ]]; then
    __tt_width "$head"
    (( n -= REPLY + 2 ))
  fi
  if [[ -n $tail ]]; then
    __tt_width "$tail"
    (( n -= REPLY + 3 ))
  fi
  __tt_fill "$n" ─
  line=$sty$left─$z
  [[ -z $head ]] || line+="$hs $head $z"
  line+=$sty$REPLY
  [[ -z $tail ]] || line+=" $tail ─"
  out+=$'\e['$y';'$col'H'$line$right$z
}

__tt_pv_te_sides() {
  local sty=$5 z=${TTHEME_SGR[reset]}
  local -i y r1=$2 col=$3 w=$4
  (( color )) || z=''
  for (( y = $1; y <= r1; y++ )); do
    out+=$'\e['$y';'$col'H'$sty│$z$'\e['$y';'$(( col + w - 1 ))'H'$sty│$z
  done
}

__tt_pv_box() {
  local d=${TTHEME_SGR[dim]} title=$3 tail=${4-} REPLY
  local -i wide
  __tt_width "$title"
  wide=$REPLY
  __tt_width "$tail"
  (( wide + REPLY + 8 <= sw )) || tail=''
  __tt_pv_title "$title" "$(( sw - 5 ))"
  __tt_pv_te_edge "$1" "$sc" "$sw" ╭ ╮ "$d" "${TTHEME_SGR[bold]}$gc" "$REPLY" "$tail"
  __tt_pv_te_sides "$(( $1 + 1 ))" "$(( $2 - 1 ))" "$sc" "$sw" "$d"
  __tt_pv_te_edge "$2" "$sc" "$sw" ╰ ╯ "$d"
}

__tt_pv_te_images() {
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} b=${TTHEME_SGR[bold]} st='  ' tt note=0/0 now REPLY
  local -a held
  local -i y=$1 col=$2 end=$3
  (( color )) || z='' d='' b=''
  tt=$d
  if [[ -n $tune ]]; then
    held=(${bgpics[$tune]-})
    now=${tpick#"$tune"}
    __tt_index "${now#:}" "${held[@]}" || __tt_index "${bgact[$tune]-}" "${held[@]}" || REPLY=1
    note=$REPLY/$(( ${#held[@]} ? ${#held[@]} : 1 ))
  fi
  (( tfocus != 1 || tf != 6 )) || st="$ac${TTHEME_MARKS[focus]}$z " tt=$b
  out+=$'\e['$y';'$col"H$st${tt}Pictures$z"$'\e['$y';'$(( end - ${#note} + 1 ))'H'$d$note$z
  pvz+=("$y $col $end teimg")
}

__tt_pv_te_searchrow() {
  __tt_pv_bg_findable || return 0
  local -i y=$1 x=$2
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill "$(( tfocus == 1 && tf == 9 ))" tesearch 'Search picture'
  pvz+=("$y $x $(( x + 17 )) tesearch")
}

__tt_pv_te_pill() {
  local z=${TTHEME_SGR[reset]} face=chip
  (( color )) || z=''
  if (( $1 && color )); then
    out+="$ac${TTHEME_MARKS[focus]}$z $pl $3 $z"
  elif (( $1 )); then
    out+="${TTHEME_MARKS[focus]} [$3]"
  elif (( color )); then
    if [[ $mhov == "$2" ]]; then
      face=hot
      (( mhp != 1 )) || face=pill
    fi
    out+="  ${TTHEME_SGR[$face]} $3 ${TTHEME_SGR[/$face]}"
  else
    out+="   $3 "
  fi
}

__tt_pv_te_editrow() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} note='changes its colors full screen' reset='Reset palette' REPLY
  local -i y=$1 col=$2 end=$3 x=$(( $2 + 2 ))
  (( color )) || z='' d=''
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill "$(( tfocus == 0 && ! tbtn ))" teedit 'Edit palette'
  pvz+=("$y $col $(( x + 15 )) teedit")
  x+=16
  if __tt_in "$tename" "${TTHEME_TUNED[@]}"; then
    out+='  '
    (( ! tearm )) || { __tt_capped 'Reset? enter again'; reset=$REPLY; }
    __tt_pv_te_pill "$(( tfocus == 0 && tbtn ))" tereset "$reset"
    pvz+=("$y $(( x + 2 )) $(( x + ${#reset} + 5 )) tereset")
    x+=$(( ${#reset} + 6 ))
    (( tfocus != 0 || ! tbtn )) || note='back to its own colors'
    (( ! tearm )) || note='drops your tuning'
  fi
  (( ${#note} > end - x - 3 )) || out+="  $d$note$z"
}

__tt_pv_te_linkrow() {
  [[ -n $REPLY ]] || return 0
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} cm='  ' cs=${TTHEME_SGR[dim]} ls=${TTHEME_SGR[dim]} text=$REPLY one REPLY
  local -a f
  local -i y=$1 x=$2 row=$3 v=$(( TTHEME_PANEL[value] - 2 ))
  (( color )) || z='' cs='' ls=''
  if (( tfocus == 1 && tf == row )); then
    cm="$ac${TTHEME_MARKS[focus]}$z " cs='' ls=''
    (( ! color )) || ls=${TTHEME_SGR[bold]}
  elif [[ $mhov == "telink $row "* ]]; then
    cs=''
  fi
  __tt_pad "${4:0:v}" "$v"
  out+=$'\e['$y';'$x'H'$cm$ls$REPLY$z$cs$text$z
  for one in "${lz[@]}"; do
    f=($one)
    pvz+=("$y $(( x + 2 + v + f[0] )) $(( x + 2 + v + f[1] )) telink $row ${f[2]}")
  done
  return 0
}

__tt_pv_te_samplerow() {
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} note='shows it full screen in a sample'
  local -i y=$1 col=$2 end=$3 x=$(( $2 + 2 ))
  (( color )) || z='' d=''
  out+=$'\e['$y';'$x'H'
  __tt_pv_te_pill "$(( tfocus == 2 ))" tesample 'Preview palette'
  pvz+=("$y $col $(( x + 18 )) tesample")
  (( ${#note} > end - x - 22 )) || out+="  $d$note$z"
  return 0
}

__tt_pv_te_panel() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} b=${TTHEME_SGR[bold]} dx=${TTHEME_SGR[/dim]} bx=${TTHEME_SGR[/bold]} ax=${TTHEME_SGR[/accent]} fs hs st note row REPLY
  local -i col=$1 end=$2 r0=$3 r1=$4 ix=$(( $1 + 2 )) ie=$(( $2 - 2 )) R W T P I=3 V i y pics=0 tfs=$tf inner=0 hot=0
  local -a frame reply
  (( color )) || z='' d='' b=''
  tel7=() tel8=()
  [[ $tlpick == "$tpick" ]] || tl=1 tlpick=$tpick
  R=$(( r1 - r0 + 1 )) W=$(( end - col + 1 ))
  __tt_te_rows "$tename" "$W"
  frame=("${reply[@]}")
  T=${#frame[@]} P=$(( T + 3 ))
  ! __tt_te_image || pics=1
  (( ! pics || 20 > R || (tfocus != 1 && 20 + P + 1 > R) )) || I=20
  V=$(( I + P + 1 ))
  teend=$(( r0 + V ))
  if (( V <= R || tfocus == 1 || tfocus < 0 )); then
    tetop=0
  else
    tetop=$(( V - R ))
  fi
  fs=$d hs=$d
  (( tfocus != 1 )) || fs=$ac hs=$b$ac
  if (( tfocus != 1 && color )) && [[ $mhov == teimg ]]; then fs='' hs=$b; fi
  if (( tetop == 0 && I <= R )); then
    y=$r0
    st=''
    if [[ -n $tune ]]; then
      if (( ${bgoff[$tpick]:-0} )); then st=off; else st=on; fi
    fi
    __tt_pv_te_edge "$y" "$col" "$W" ╭ ╮ "$fs" "$hs" Picture "$st"
    __tt_pv_te_sides "$(( y + 1 ))" "$(( y + I - 2 ))" "$col" "$W" "$fs"
    __tt_pv_te_edge "$(( y + I - 1 ))" "$col" "$W" ╰ ╯ "$fs"
    if (( pics )); then
      for (( i = 0; i < I; i++ )); do
        pvz+=("$(( y + i )) $col $end teimg")
      done
    fi
    if (( I == 20 )); then
      if [[ -n $tune ]]; then
        __tt_pv_bg_credit "$(( ie - ix - TTHEME_PANEL[value] + 1 ))"
        __tt_pv_te_linkrow "$(( y + 1 ))" "$ix" 7 Source
        __tt_pv_bg_profiles "$(( ie - ix - TTHEME_PANEL[value] + 1 ))"
        __tt_pv_te_linkrow "$(( y + 2 ))" "$ix" 8 Artist
      fi
      __tt_pv_te_images "$(( y + 3 ))" "$ix" "$ie"
      __tt_pv_te_searchrow "$(( y + 9 ))" "$ix"
      if [[ -n $tune ]]; then
        bgstrip="$(( y + 3 )) $ix $ie $tune $tpick"
        (( tfocus == 1 )) || tf=0
        __tt_pv_bg_panel "$tpick" "$(( y + 11 ))" "$ix" "$ie"
        tf=$tfs
      else
        __tt_pv_te_tile "$(( y + 4 ))" "$ix"
        for (( i = 4; i <= 8; i++ )); do
          pvz+=("$(( y + i )) $ix $(( ix + 11 )) tefind")
        done
        __tt_pv_te_ghost "$(( y + 11 ))" "$ix" "$ie"
      fi
    elif (( pics )); then
      __tt_pv_te_images "$(( y + 1 ))" "$ix" "$ie"
    elif (( bgcw )); then
      out+=$'\e['$(( y + 1 ))';'$ix"H${d}No picture yet$z"
    else
      out+=$'\e['$(( y + 1 ))';'$ix"H${d}This terminal shows no pictures$z"
    fi
  fi
  (( tfocus != 0 && tfocus != 2 && tfocus != 3 )) || inner=1
  (( ! color )) || [[ $mhov != tepal ]] || hot=1
  fs=$d
  (( ! inner )) || fs=$ac
  (( inner || ! hot )) || fs=''
  for (( i = 1; i <= P; i++ )); do
    y=$(( r0 + I + i - 1 - tetop ))
    (( y >= r0 && y <= r1 )) || continue
    if (( i == T )); then
      __tt_pv_te_edge "$y" "$col" "$W" ├ ┤ "$fs"
    elif (( i == T + 1 )); then
      __tt_pv_te_sides "$y" "$y" "$col" "$W" "$fs"
      __tt_pv_te_editrow "$y" "$col" "$end"
    elif (( i == T + 2 )); then
      __tt_pv_te_sides "$y" "$y" "$col" "$W" "$fs"
      __tt_pv_te_samplerow "$y" "$col" "$end"
    else
      row=${frame[(i == P ? T : i) - 1]}
      if (( inner && color )); then
        row=${row//"$d"/"$ac"}
        row=${row//"$dx"/"$bx$ax"}
        (( i != 1 )) || row=${row/ Palette /"$b Palette $bx"}
      elif (( hot )); then
        row=${row//"$d"/}
      fi
      (( i != 1 || tfocus != 3 )) || row=${row/─/"${TTHEME_MARKS[focus]}"}
      out+=$'\e['$y';'$col'H'$row$z
      pvz+=("$y $col $end tepal")
    fi
  done
  y=$(( r0 + I + P - tetop ))
  (( y >= r0 && y <= r1 )) || return 0
  pvz+=("$y $col $end teapply")
  if [[ $mode == pin ]]; then
    note='saves, then asks how far it reaches'
  elif (( canpick )); then
    note='saves, then asks where'
  else
    note='saves and uses it in this tab'
  fi
  out+=$'\e['$y';'$ix'H'
  __tt_pv_te_pill "$(( tfocus == 4 ))" teapply Apply
  (( ${#note} > end - ix - 10 )) || out+="  $d$note$z"
  return 0
}

__tt_pv_te_draw() {
  local REPLY
  local -i i end=$(( pw - 1 < 66 ? pw - 1 : 66 ))
  for (( i = 1; i < ph; i++ )); do
    out+=$'\e['$i$';1H\e[K'
  done
  __tt_pv_te_head 2 "$end"
  __tt_pv_te_panel 2 "$end" 3 "$(( ph - 2 ))"
  reach=()
  if [[ -n $pick && $mode == pin ]]; then
    __tt_pv_reach "$se" "$(( ph - 14 ))"
    if (( ${#reach[@]} )); then
      __tt_label "${bgview[$pick]:-$pick}"
      __tt_pv_head "$(( ph - 2 - ${#reach[@]} ))" 1 "$se" "$REPLY" "$rsub"
      for (( i = 1; i <= ${#reach[@]}; i++ )); do
        out+=$'\e['$(( ph - 2 - ${#reach[@]} + i ))$';1H\e[K'${reach[i - 1]}
      done
    fi
  fi
  (( ! help )) || __tt_pv_help
  out+=$'\e['$ph';1H'
  __tt_pv_foot "$se"
  __tt_pv_note "$se"
  (( osdt <= 0 )) || __tt_pv_osd
  __tt_pv_flush
}

__tt_pv_te_glance() {
  local tename=$1 tune='' tpick='' tlpick='' REPLY
  local -i tfocus=-1 tbtn=0 tearm=0 tetop=0 tf=0 tl=0
  local -a tel7=() tel8=()
  local -A tsnaps=()
  if __tt_pv_bg_state "$1"; then
    __tt_pv_shows "$1"
    tpick=$REPLY tune=$1
    __tt_bg_load "$tpick"
  fi
  __tt_pv_te_head "$2" "$3"
  __tt_pv_te_panel "$2" "$3" 3 "$4"
}
