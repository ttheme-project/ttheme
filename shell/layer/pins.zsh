__tt_pins_write() {
  local k REPLY w=0
  local -a keys=(${(ok)TTHEME_PINS}) lines=()
  for k in $keys; do
    __tt_tilde "$k"
    (( ${#REPLY} > w )) && w=${#REPLY}
  done
  for k in $keys; do
    __tt_tilde "$k"
    printf -v REPLY '%-*s  %s' $w "$REPLY" "${TTHEME_PINS[$k]}"
    lines+=("$REPLY")
  done
  if (( ! ${#lines} )); then
    rm -f $TTHEME_PINS_FILE || return 1
    TTHEME_PINS_RAW="" TTHEME_PINS_AT=""
    return 0
  fi
  mkdir -p ${TTHEME_PINS_FILE:h} || return 1
  __tt_put $TTHEME_PINS_FILE "${lines[@]}" || return 1
  TTHEME_PINS_RAW="$(<$TTHEME_PINS_FILE)"
  local -a at
  zstat -F %s.%N -A at +mtime -- $TTHEME_PINS_FILE 2>/dev/null && TTHEME_PINS_AT=$at[1]
}

__tt_pin_base() { REPLY=${${${1%/\*\*}:-/}:a} }

__tt_dir_label() {
  if [[ $1 == "${HOME:a}" ]]; then
    REPLY='~'
  else
    __tt_tilde "$1"
    REPLY=${REPLY//[[:cntrl:]]/}
  fi
}

__tt_pin_scope() {
  if [[ $1 == ssh:* ]]; then
    REPLY="while connected"
  elif [[ $1 == *"/**" ]]; then
    REPLY="and below"
  else
    REPLY="this directory"
  fi
}

__tt_pin_where() {
  if [[ $1 == ssh:* ]]; then
    REPLY="ssh ${1#ssh:}"
  else
    __tt_pin_base "$1"
    __tt_dir_label "$REPLY"
  fi
}

__tt_repo() {
  local at=${1:a}
  while [[ $at != / ]]; do
    [[ -e $at/.git ]] && break
    at=${at:h}
  done
  [[ $at != / && $at != "${HOME:a}" ]] || return 1
  REPLY=$at
}

__tt_pin_cover() {
  local k b best=""
  local -i len=-1
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == /* && $k == *"/**" && -n ${TTHEME_PALETTE[${TTHEME_PINS[$k]%:*}]} ]] || continue
    __tt_pin_base "$k"
    b=$REPLY
    [[ $1 == "$b" || $1 == "${b%/}"/* ]] || continue
    (( ${#b} > len )) && { best=$k len=${#b} }
  done
  [[ -n $best ]] || return 1
  REPLY=$best
}

__tt_pin_scopes() {
  local d=${1:a} k
  if [[ $1 == ssh:* ]]; then
    plabel=(" This host ") pkeys=("$1") pkdef=1
    [[ $1 == *[*?]* ]] && plabel=(" Every match ")
    return 0
  fi
  plabel=(" This directory " " And below ") pkeys=("$d" "${d%/}/**") pkdef=2
  if __tt_repo "$d" && [[ $REPLY != "$d" ]]; then
    plabel+=(" Repository ") pkeys+=("$REPLY/**")
  fi
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == /* ]] || continue
    __tt_pin_base "$k"
    [[ $REPLY == "$d" ]] || continue
    if [[ $k == *"/**" ]]; then pkdef=2; else pkdef=1; fi
  done
}

__tt_pin_save() {
  local name=$1 key=$2 k base spec=$3 REPLY bare=${4-$(( ! ${#TTHEME_PAINTED} ))}
  __tt_preset_here
  __tt_pins_load
  if [[ $key == /* ]]; then
    __tt_pin_base "$key"
    base=$REPLY
    for k in ${(k)TTHEME_PINS}; do
      [[ $k == /* ]] || continue
      __tt_pin_base "$k"
      [[ $REPLY == "$base" ]] && unset "TTHEME_PINS[$k]"
    done
  fi
  TTHEME_PINS[$key]=$name
  if ! __tt_pins_write; then
    print -u2 "ttheme pin: could not write $TTHEME_PINS_FILE"
    return 1
  fi
  __tt_looks_sync
  if [[ $key == /* ]]; then
    if [[ -z $TTHEME_PIN ]]; then
      TTHEME_BASE_SPEC=$3 TTHEME_BASE_BARE=""
      (( bare )) && [[ -n $3 && $3 == "${TTHEME_PALETTE[$TTHEME_STARTUP]}" ]] && TTHEME_BASE_BARE=1
    fi
    if __tt_dir_rule "$PWD"; then
      TTHEME_PIN=$REPLY
      __tt_spec_of "$TTHEME_PINS[$REPLY]"
      spec=$REPLY TTHEME_PIN_SPEC=$REPLY
    else
      spec=$TTHEME_BASE_SPEC
      __tt_pin_forget
    fi
  fi
  if [[ $spec != "$TTHEME_SPEC" ]]; then
    k=""
    (( bare )) && [[ -z $TTHEME_PIN && -n $spec && $spec == "$3" && $spec == "${TTHEME_PALETTE[$TTHEME_STARTUP]}" ]] && k=1
    __tt_look_back "$spec" "$k"
  fi
  __tt_label "$name"
  name=$REPLY
  __tt_pin_where "$key"
  k=$REPLY
  __tt_pin_scope "$key"
  if __tt_color; then
    printf "${TTHEME_SGR[dim]}Pinned  %s → %s  %s${TTHEME_SGR[reset]}\n" "$name" "$k" "$REPLY"
  else
    print -r -- "Pinned  $name → $k  $REPLY"
  fi
  if [[ $key == /* && $TTHEME_PIN != "$key" ]]; then
    __tt_here_line Here
    print -r -- "$REPLY"
  fi
}

__tt_unpin_drop() {
  local k REPLY where name
  local -a gone=()
  local -i dirs=0
  __tt_preset_here
  __tt_pins_load
  for k in "$@"; do
    [[ -n ${TTHEME_PINS[$k]} ]] || continue
    [[ $k == /* ]] && dirs=1
    __tt_label "${TTHEME_PINS[$k]}"
    name=$REPLY
    __tt_pin_where "$k"
    where=$REPLY
    __tt_pin_scope "$k"
    gone+=("Unpinned  $name on $where  $REPLY")
    unset "TTHEME_PINS[$k]"
  done
  if ! __tt_pins_write; then
    print -u2 "ttheme unpin: could not write $TTHEME_PINS_FILE"
    return 1
  fi
  __tt_dir_sync
  for k in $gone; do
    if __tt_color; then
      print -r -- $TTHEME_SGR[dim]"$k"$TTHEME_SGR[reset]
    else
      print -r -- "$k"
    fi
  done
  (( dirs )) || return 0
  __tt_here_line Here
  print -r -- "$REPLY"
}

__tt_unpin_then() {
  local k
  local -A TTHEME_PINS=("${(@kv)TTHEME_PINS}")
  for k in "${@:2}"; do
    unset "TTHEME_PINS[$k]"
  done
  __tt_here_fit "Then here" $1
}

__tt_key() {
  local c seq=""
  REPLY=""
  read -sk 1 c || return 1
  case $c in
    $'\e')
      if ! read -sk 1 -t 0.05 c; then
        REPLY=esc
      elif [[ $c == '[' || $c == O ]]; then
        while read -sk 1 -t 0.05 c; do
          seq+=$c
          [[ $c == [A-Za-z~] ]] && break
        done
        case $seq in
          C) REPLY=right ;;
          D) REPLY=left ;;
          Z) REPLY=stab ;;
          "200~")
            seq=""
            while read -sk 1 -t 0.5 c; do
              seq+=$c
              [[ $c == '~' && $seq == *$'\e[201~' ]] && break
            done
            REPLY=nop
            ;;
          *) REPLY=nop ;;
        esac
      else
        REPLY=nop
      fi
      ;;
    $'\t') REPLY=tab ;;
    $'\r') REPLY=enter ;;
    $'\x03') REPLY=esc ;;
    *) REPLY=$c ;;
  esac
}

__tt_unpin_block() {
  local b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] z=$TTHEME_SGR[reset] on=$TTHEME_SGR[pill] bar plain keys top k home=${HOME:a} here=${PWD:a} htip="" REPLY
  local -A own=() below=() parent=() mark=() tstrip=()
  local -a roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=() reply gone=(${(f)drops[$1]})
  local -i i width=$(( (COLUMNS > 0 ? COLUMNS : 80) - 1 )) room=$(( (LINES > 0 ? LINES : 24) - 3 ))
  (( color )) || b= d= z= on=
  if (( color )); then
    bar=$TTHEME_SGR[pill]" UNPIN "$TTHEME_SGR[reset]" " plain="  UNPIN  "
  else
    bar="[UNPIN]" plain=$bar
  fi
  local -a names=()
  local -i tx=0
  for (( i = 1; i <= ${#lab}; i++ )); do
    plain+=" ${lab[i]}"
    names+=("${${lab[i]# }% }")
    (( i < $1 )) && (( tx += ${(m)#names[i]} + 2 ))
  done
  __tt_track $1 $tx $(( ${(m)#names[$1]} + 2 )) $names
  bar+=" "$REPLY
  __tt_capped "←→ choose   enter unpin   esc keep"
  keys=$REPLY
  (( ${(m)#plain} + 3 + ${(m)#keys} <= width )) && bar+="   "$d$keys$z
  __tt_clip "$bar" $width
  bar=$REPLY
  for k in $gone; do
    __tt_pin_base "$k"
    mark[$REPLY]=drop
  done
  top=${PWD:a}
  [[ -n $cover ]] && __tt_pin_base "$cover" && top=$REPLY
  __tt_map_build "$top"
  __tt_map_fit $width
  __tt_map_room $room
  block=("$bar" "${reply[@]}")
  __tt_unpin_then $width $gone
  block+=("${reply[@]}")
}

__tt_unpin_paint() {
  local out=$'\r'
  (( $1 > 1 )) && out+=$'\e['$(( $1 - 1 ))'A'
  out+=${(pj:\e[K\n:)block}$'\e[K\e[J'
  print -rn -- "$out"
}

__tt_unpin_choose() {
  local tty="" REPLY
  local -i n=0 at=1
  local -a block=()
  chosen=0
  {
    tty=$(stty -g 2>/dev/null && stty -echo -icanon -icrnl -ixon min 1 time 0 2>/dev/null)
    print -rn -- $'\e[?25l\e[?2004h'
    while :; do
      __tt_unpin_block $at
      __tt_unpin_paint $n
      n=${#block}
      __tt_key || break
      case $REPLY in
        left|stab) at=$(( (at + ${#lab} - 2) % ${#lab} + 1 )) ;;
        right|tab) at=$(( at % ${#lab} + 1 )) ;;
        enter) chosen=$at; break ;;
        esc) break ;;
      esac
    done
  } always {
    REPLY=$'\r'
    (( n > 1 )) && REPLY+=$'\e['$(( n - 1 ))'A'
    print -rn -- "$REPLY"$'\e[J\e[?2004l\e[?25h'
    [[ -n $tty ]] && stty "$tty" 2>/dev/null
  }
  (( chosen ))
}

__tt_unpin_options() {
  local d=${PWD:a} k REPLY
  local -a both
  mine=() under=() lab=() drops=() cover=""
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == /* ]] || continue
    __tt_pin_base "$k"
    if [[ $REPLY == "$d" ]]; then
      mine+=("$k")
    elif [[ $REPLY == "${d%/}"/* ]]; then
      under+=("$k")
    fi
  done
  [[ $d != / ]] && __tt_pin_cover "${d:h}" && cover=$REPLY
  if (( ${#mine} )); then
    lab+=(" This directory ") drops+=("${(pj:\n:)mine}")
  fi
  if (( ${#under} )); then
    both=($mine $under)
    lab+=(" And below ") drops+=("${(pj:\n:)both}")
  fi
  if [[ -n $cover ]]; then
    __tt_pin_base "$cover"
    __tt_dir_label "$REPLY"
    lab+=(" $REPLY ") drops+=("$cover")
  fi
  return 0
}

__tt_unpin() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local d k cover="" REPLY
  local -a mine=() under=() lab=() drops=()
  local -i chosen=0 color=0
  __tt_color && color=1
  __tt_pins_load
  if [[ $1 == ssh:* ]]; then
    k=ssh:${(L)1#ssh:}
    if [[ -z ${TTHEME_PINS[$k]} ]]; then
      print -u2 -r -- "ttheme unpin: nothing pinned to ssh ${k#ssh:}"
      return 1
    fi
    __tt_unpin_drop $k
    return
  fi
  if (( $# )); then
    d=$1
    [[ $d == \~ || $d == \~/* ]] && d=$HOME${d#\~}
    d=${d:a}
    for k in ${(k)TTHEME_PINS}; do
      [[ $k == /* ]] || continue
      __tt_pin_base "$k"
      [[ $REPLY == "$d" ]] && mine+=("$k")
    done
    if (( ${#mine} )); then
      __tt_unpin_drop $mine
      return
    fi
    __tt_dir_label "$d"
    k=$REPLY
    if __tt_pin_cover "$d"; then
      __tt_pin_base "$REPLY"
      __tt_dir_label "$REPLY"
      print -u2 -r -- "ttheme unpin: nothing pinned to $k, the pin on $REPLY and below covers it"
    else
      print -u2 -r -- "ttheme unpin: nothing pinned to $k"
    fi
    return 1
  fi
  __tt_unpin_options
  if (( ! ${#lab} )); then
    print -u2 "ttheme unpin: nothing pinned here"
    return 1
  fi
  if (( ${#lab} == 1 && ${#mine} )); then
    __tt_unpin_drop $mine
    return
  fi
  if [[ ! -t 0 || ! -t 1 ]]; then
    if (( ${#mine} )); then
      __tt_unpin_drop $mine
      return
    fi
    if [[ -n $cover ]]; then
      __tt_pin_base "$cover"
      __tt_dir_label "$REPLY"
      print -u2 -r -- "ttheme unpin: nothing pinned here, the pin on $REPLY and below covers it: ttheme unpin $REPLY"
    elif (( ${#under} == 1 )); then
      print -u2 -r -- "ttheme unpin: nothing pinned here, 1 pin below it: ttheme pins maps it"
    else
      print -u2 -r -- "ttheme unpin: nothing pinned here, ${#under} pins below it: ttheme pins maps them"
    fi
    return 1
  fi
  __tt_unpin_choose || return 1
  __tt_unpin_drop ${(f)drops[chosen]}
}
