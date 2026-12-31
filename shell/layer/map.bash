__tt_map_tip() {
  local name=${1%:*} c
  local -a p=(${TTHEME_PALETTE[${name:--}]-})
  REPLY=''
  (( color && ${#p[@]} >= 20 )) || return 0
  c=${p[2]#\#}
  printf -v REPLY '\e[38;2;%d;%d;%dm' $((16#${c:0:2})) $((16#${c:2:2})) $((16#${c:4:2}))
}

__tt_pv_strip() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local hex one cell=''
  local -a sw=(${TTHEME_SWATCH[$1]-})
  local -i j
  for (( j = 0; j < 6; j++ )); do
    hex=${sw[j]-}
    hex=${hex#\#}
    (( ! j )) || cell+=' '
    if [[ -n $hex ]]; then
      printf -v one '\e[38;2;%d;%d;%dm■' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      cell+=$one
    else
      cell+=' '
    fi
  done
  tstrip[$1]=$cell${TTHEME_SGR[/fg]}
}

__tt_map_chip() {
  local name=${1%:*} bg fg
  local -a p=(${TTHEME_PALETTE[${name:--}]-})
  __tt_label "$1"
  name=$REPLY
  (( ${#name} <= $2 )) || name=${name:0:$2 - 1}…
  __tt_pad "$name" "$2"
  (( color )) || return 0
  if (( ${#p[@]} >= 20 )); then
    bg=${p[0]#\#} fg=${p[1]#\#} name=$REPLY
    printf -v REPLY '\e[48;2;%d;%d;%d;38;2;%d;%d;%dm %s %s' $((16#${bg:0:2})) $((16#${bg:2:2})) $((16#${bg:4:2})) \
      $((16#${fg:0:2})) $((16#${fg:2:2})) $((16#${fg:4:2})) "$name" "${TTHEME_SGR[/ink]}"
  else
    REPLY="${TTHEME_SGR[dim]} $REPLY ${TTHEME_SGR[reset]}"
  fi
}

__tt_here_line() {
  local rule name where
  if ! __tt_dir_rule "$PWD"; then
    reply=("$1  no pin" "the tab's own palette")
    REPLY="$1  no pin, the tab's own palette"
    return 0
  fi
  rule=$REPLY name=${TTHEME_PINS[$REPLY]}
  __tt_pin_base "$rule"
  if [[ $REPLY -ef $PWD ]]; then
    where='this directory'
  else
    __tt_dir_label "$REPLY"
    where=$REPLY
  fi
  [[ $rule != *'/**' ]] || where+=' and below'
  __tt_label "$name"
  __tt_map_chip "$name" "${#REPLY}"
  reply=("$1  $REPLY" "pinned to $where")
  REPLY="$1  $REPLY pinned to $where"
}

__tt_here_fit() {
  __tt_here_line "$1"
  ! __tt_clip "$REPLY" "$2" || { reply=("$REPLY"); return 0; }
  __tt_clip "${reply[0]}" "$2"
  reply[0]=$REPLY
  __tt_clip "  ${reply[1]}" "$2"
  reply[1]=$REPLY
}

__tt_map_under() {
  local base name
  local -i size=-1
  REPLY=''
  for base in "${!below[@]}"; do
    name=${below[$base]%:*}
    [[ -n ${TTHEME_PALETTE[${name:--}]-} && ( $1 == "$base" || $1 == "${base%/}"/* ) ]] || continue
    (( ${#base} <= size )) || { REPLY=${below[$base]}; size=${#base}; }
  done
}

__tt_map_link() {
  local at=$1 root=/ REPLY
  if [[ -n $top ]]; then
    root=$top
  elif [[ $at == "$home" || $at == "$home"/* ]]; then
    root=$home
  fi
  __tt_in "$root" "${roots[@]}" || roots+=("$root")
  while [[ $at != "$root" && -z ${parent[$at]-} ]]; do
    __tt_head "$at"
    parent[$at]=$REPLY
    at=$REPLY
  done
}

__tt_map_children() {
  local at
  reply=()
  for at in "${!parent[@]}"; do
    [[ ${parent[$at]} != "$1" ]] || reply+=("$at")
  done
}

__tt_map_chain() {
  local at=$1 shown=$2
  while [[ -z ${own[$at]-}${below[$at]-} && $at != "$here" ]]; do
    __tt_map_children "$at"
    (( ${#reply[@]} == 1 )) || break
    at=${reply[0]} shown+=/${at##*/}
  done
  reply=("$at" "${shown:-/}")
}

__tt_map_line() {
  local at=$1 name=${own[$1]:-${below[$1]-}} note='' flag='' REPLY n=$(( ${#ll[@]} + 1 ))
  if [[ -n $name ]]; then
    if [[ -n ${own[$at]-} ]]; then
      note='this directory'
      [[ -z ${below[$at]-} ]] || { __tt_label "${below[$at]}"; note+=", $REPLY below"; }
    else
      note='and below'
    fi
    [[ -n ${TTHEME_PALETTE[${name%:*}]-} ]] || flag='not installed'
    [[ -d $at ]] || flag+="${flag:+, }no such directory"
  fi
  lp[n]=$2 lpw[n]=$3 ll[n]=${4//[[:cntrl:]]/} lat[n]=$at lpal[n]=$name lnote[n]=$note lflag[n]=$flag
}

__tt_map_walk() {
  local at=$1 pre=$2 tip z=${TTHEME_SGR[reset]} REPLY i
  local -a reply kids
  __tt_map_children "$1"
  __tt_sorted fold
  kids=("${reply[@]}")
  (( color )) || z=''
  __tt_map_under "$at"
  __tt_map_tip "$REPLY"
  tip=$REPLY
  (( color )) && [[ -z $tip ]] && tip=${TTHEME_SGR[dim]}
  for (( i = 0; i < ${#kids[@]}; i++ )); do
    __tt_map_chain "${kids[i]}" "${kids[i]##*/}"
    if (( i < ${#kids[@]} - 1 )); then
      __tt_map_line "${reply[0]}" "$pre$tip├── $z" "$(( $3 + 4 ))" "${reply[1]}/"
      __tt_map_walk "${reply[0]}" "$pre$tip│   $z" "$(( $3 + 4 ))"
    else
      __tt_map_line "${reply[0]}" "$pre$tip└── $z" "$(( $3 + 4 ))" "${reply[1]}/"
      __tt_map_walk "${reply[0]}" "$pre    " "$(( $3 + 4 ))"
    fi
  done
}

__tt_map_build() {
  local top=$1 key base root REPLY
  local -a order=()
  own=() below=() parent=() roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=() htip=''
  for key in "${!TTHEME_PINS[@]}"; do
    [[ $key == /* ]] || continue
    __tt_pin_base "$key"
    base=$REPLY
    if [[ $key == *'/**' ]]; then
      below[$base]=${TTHEME_PINS[$key]}
    else
      own[$base]=${TTHEME_PINS[$key]}
    fi
    [[ -n $top && $base != "$top" && $base != "${top%/}"/* ]] || __tt_map_link "$base"
  done
  [[ -n $top && $here != "$top" && $here != "${top%/}"/* ]] || __tt_map_link "$here"
  ! __tt_dir_rule "$PWD" || { __tt_map_tip "${TTHEME_PINS[$REPLY]}"; htip=$REPLY; }
  if [[ -n $top ]]; then
    order=("$top")
  else
    ! __tt_in "$home" "${roots[@]}" || order+=("$home")
    [[ $home == / ]] || ! __tt_in / "${roots[@]}" || order+=(/)
  fi
  for root in "${order[@]}"; do
    if [[ $root == / ]]; then
      __tt_map_chain / ''
    else
      __tt_dir_label "$root"
      __tt_map_chain "$root" "$REPLY"
    fi
    __tt_map_line "${reply[0]}" '' 0 "${reply[1]}"
    __tt_map_walk "${reply[0]}" '' 0
  done
}

__tt_map_note() {
  REPLY=${lnote[$1]}
  (( lvl == 2 )) || return 0
  REPLY=${REPLY//this directory/only}
  REPLY=${REPLY//and below/below}
}

__tt_map_fit() {
  local b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} y=${TTHEME_SGR[warn]} r=${TTHEME_SGR[error]} z=${TTHEME_SGR[reset]} shown line tag name REPLY
  local -i width=$1 i n=${#ll[@]} lvl maxw namew need wr cap short
  local -a lw=() rw=() cut=() llw=()
  (( color )) || b='' d='' y='' r='' z=''
  reply=()
  for (( i = 1; i <= n; i++ )); do
    __tt_width "${ll[i]}"
    llw[i]=$REPLY lw[i]=$(( lpw[i] + REPLY ))
    [[ ${lat[i]} != "$here" ]] || (( lw[i] += 7 ))
    __tt_label "${lpal[i]}"
    (( ${#REPLY} <= namew )) || namew=${#REPLY}
  done
  for (( lvl = 0; lvl < 4; lvl++ )); do
    rw=() maxw=0 need=0
    for (( i = 1; i <= n; i++ )); do
      wr=0
      if [[ -n ${lpal[i]} ]]; then
        wr=$(( 2 + namew + 2 * color ))
        (( lvl || ! color )) || wr+=13
        if (( lvl < 3 )); then
          __tt_map_note "$i"
          __tt_width "$REPLY"
          wr+=$(( 2 + REPLY ))
        fi
        if [[ -n ${lflag[i]} ]]; then
          __tt_width "${lflag[i]}"
          wr+=$(( 2 + REPLY ))
        fi
        tag=${mark[${lat[i]}]-}
        [[ $tag != new ]] || wr+=5
        [[ $tag != drop ]] || wr+=9
        (( lw[i] <= maxw )) || maxw=${lw[i]}
      fi
      rw[i]=$wr
    done
    for (( i = 1; i <= n; i++ )); do
      if (( rw[i] )); then
        (( maxw + rw[i] <= need )) || need=$(( maxw + rw[i] ))
      else
        (( lw[i] <= need )) || need=${lw[i]}
      fi
    done
    (( need > width )) || break
  done
  (( lvl <= 3 )) || lvl=3
  if (( need > width )); then
    cap=0 short=0
    for (( i = 1; i <= n; i++ )); do
      (( rw[i] <= cap )) || cap=${rw[i]}
      (( rw[i] && lw[i] - llw[i] + 1 > short )) && short=$(( lw[i] - llw[i] + 1 ))
    done
    cap=$(( width - cap ))
    if (( short > cap )); then
      short=$(( short - cap > namew - 4 ? namew - 4 : short - cap ))
      (( short <= 0 )) || (( namew -= short, cap += short ))
    fi
    maxw=0
    for (( i = 1; i <= n; i++ )); do
      wr=$(( rw[i] ? cap : width ))
      shown=${ll[i]}
      if (( lw[i] > wr )); then
        __tt_width "$shown"
        while [[ -n $shown ]] && (( lw[i] - llw[i] + REPLY + 1 > wr )); do
          shown=${shown:1}
          __tt_width "$shown"
        done
        shown=…$shown
        __tt_width "$shown"
        lw[i]=$(( lw[i] - llw[i] + REPLY ))
      fi
      cut[i]=$shown
      (( rw[i] && lw[i] > maxw )) && maxw=${lw[i]}
    done
  else
    for (( i = 1; i <= n; i++ )); do cut[i]=${ll[i]}; done
  fi
  for (( i = 1; i <= n; i++ )); do
    if [[ -n ${lpal[i]} ]]; then
      line=${lp[i]}$b${cut[i]}$z
    else
      line=${lp[i]}$d${cut[i]}$z
    fi
    [[ ${lat[i]} != "$here" ]] || line+=" $htip$b← here$z"
    if [[ -n ${lpal[i]} ]]; then
      name=${lpal[i]%:*}
      printf -v shown '%*s' "$(( maxw - lw[i] + 2 ))" ''
      __tt_map_chip "${lpal[i]}" "$namew"
      line+=$shown$REPLY
      if (( lvl == 0 && color )); then
        if [[ -n ${TTHEME_PALETTE[$name]-} ]]; then
          [[ -n ${tstrip[$name]-} ]] || __tt_pv_strip "$name"
          line+="  ${tstrip[$name]}"
        else
          printf -v shown '%13s' ''
          line+=$shown
        fi
      fi
      __tt_map_note "$i"
      (( lvl >= 3 )) || line+="  $d$REPLY$z"
      [[ -z ${lflag[i]} ]] || line+="$y  ${lflag[i]}$z"
      tag=${mark[${lat[i]}]-}
      if [[ $tag == new ]]; then
        __tt_map_tip "${lpal[i]}"
        line+="  $b${REPLY}new$z"
      elif [[ $tag == drop ]]; then
        line+="  $r${TTHEME_MARKS[remove]} unpin$z"
      fi
    fi
    while [[ $line == *' ' ]]; do line=${line% }; done
    if (( need > width )); then
      __tt_clip "$line" "$width"
      line=$REPLY
    fi
    reply+=("$line")
  done
}

__tt_map_ssh() {
  local key name flag tip=${TTHEME_SGR[dim]} z=${TTHEME_SGR[reset]} i n
  local -a reply=() keys
  for key in "${!TTHEME_PINS[@]}"; do
    [[ $key != ssh:* ]] || reply+=("$key")
  done
  (( ${#reply[@]} )) || return 0
  __tt_sorted fold
  keys=("${reply[@]}")
  (( color )) || tip='' z=''
  n=$(( ${#ll[@]} + 1 ))
  lp[n]='' lpw[n]=0 ll[n]=ssh lat[n]=ssh: lpal[n]='' lnote[n]='' lflag[n]=''
  for (( i = 0; i < ${#keys[@]}; i++ )); do
    key=${keys[i]} name=${TTHEME_PINS[${keys[i]}]} flag=''
    n=$(( ${#ll[@]} + 1 ))
    [[ -n ${TTHEME_PALETTE[${name%:*}]-} ]] || flag='not installed'
    if (( i < ${#keys[@]} - 1 )); then
      lp[n]="$tip├── $z"
    else
      lp[n]="$tip└── $z"
    fi
    lpw[n]=4 ll[n]=${key#ssh:} lat[n]=$key lpal[n]=$name lnote[n]='while connected' lflag[n]=$flag
  done
}

__tt_map_room() {
  local -i room=$1 n=${#reply[@]} at=0 i
  (( n > room )) || return 0
  if [[ -n ${2-} ]]; then
    for (( i = 1; i <= ${#lat[@]}; i++ )); do
      [[ ${lat[i]} != "$2" ]] || { at=$i; break; }
    done
  fi
  if (( at < room )); then
    reply=("${reply[@]:0:room - 1}" '    …')
  elif (( at == n )); then
    reply=('    …' "${reply[@]:at - room + 1:room - 1}")
  else
    reply=('    …' "${reply[@]:at - room + 2:room - 2}" '    …')
  fi
}

__tt_map_whole() {
  local home here htip='' REPLY
  local -A own=() below=() parent=() mark=() tstrip=()
  local -a roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=()
  __tt_absolute "$HOME"
  home=$REPLY
  __tt_absolute "$PWD"
  here=$REPLY
  [[ -z ${3-} ]] || mark[$3]=new
  __tt_map_build ''
  __tt_map_ssh
  __tt_map_fit "$1"
  (( ! $2 )) || __tt_map_room "$2" "${3-}"
}

__tt_map_tree() {
  local REPLY text
  local -a reply
  local -i width
  [[ -n ${COLUMNS-} ]] || (:)
  width=$(( COLUMNS > 0 ? COLUMNS : 80 ))
  __tt_map_whole "$width" 0
  printf '%s\n' "${reply[@]}" ''
  __tt_here_line Here
  __tt_clip "$REPLY" "$width"
  printf '%s\n' "$REPLY"
  __tt_tilde "$TTHEME_PINS_FILE"
  text="ttheme pin picks one here, ttheme unpin drops one, pins live in $REPLY"
  (( ! color )) || text=${TTHEME_SGR[dim]}$text${TTHEME_SGR[reset]}
  __tt_clip "$text" "$width"
  printf '%s\n' "$REPLY"
}

__tt_pins_map() {
  local key REPLY
  local -i color=0
  local -a reply=("${!TTHEME_PINS[@]}")
  __tt_pins_load
  if [[ ! -t 1 ]]; then
    reply=("${!TTHEME_PINS[@]}")
    __tt_sorted fold
    for key in "${reply[@]}"; do
      __tt_tilde "$key"
      printf '%s\t%s\n' "$REPLY" "${TTHEME_PINS[$key]}"
    done
    return 0
  fi
  if (( ! ${#TTHEME_PINS[@]} )); then
    printf '%s\n' 'No pins yet, `ttheme pin` picks a palette for this directory'
    return 0
  fi
  ! __tt_color || color=1
  __tt_map_tree
}
