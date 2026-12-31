__tt_absolute() {
  local path=$1 part
  local -a parts=()
  [[ $path == /* ]] || path=$PWD/$path
  while [[ -n $path ]]; do
    part=${path%%/*}
    [[ $path == */* ]] && path=${path#*/} || path=''
    case $part in
      '' | .) ;;
      ..) (( ! ${#parts[@]} )) || unset 'parts[-1]' ;;
      *) parts+=("$part") ;;
    esac
  done
  REPLY=''
  for part in "${parts[@]}"; do REPLY+=/$part; done
  REPLY=${REPLY:-/}
}

__tt_head() {
  REPLY=${1%/*}
  REPLY=${REPLY:-/}
}

__tt_pin_keys() {
  local -A held=()
  local key
  for key; do held[$key]=1; done
  reply=()
  for key in "${!TTHEME_PINS[@]}"; do
    [[ -n ${held[$key]-} ]] || reply+=("$key")
  done
}

__tt_pins_without() {
  local key
  local -A left=()
  local -a reply
  __tt_pin_keys "$@"
  for key in "${reply[@]}"; do left[$key]=${TTHEME_PINS[$key]}; done
  TTHEME_PINS=()
  for key in "${!left[@]}"; do TTHEME_PINS[$key]=${left[$key]}; done
}

__tt_pins_write() {
  local key REPLY
  local -i width=0
  local -a reply=("${!TTHEME_PINS[@]}") keys lines=()
  __tt_sorted
  keys=("${reply[@]}")
  for key in "${keys[@]}"; do
    __tt_tilde "$key"
    (( ${#REPLY} <= width )) || width=${#REPLY}
  done
  for key in "${keys[@]}"; do
    __tt_tilde "$key"
    __tt_pad "$REPLY" "$width"
    lines+=("$REPLY  ${TTHEME_PINS[$key]}")
  done
  if (( ! ${#lines[@]} )); then
    rm -f -- "$TTHEME_PINS_FILE" || return 1
    TTHEME_PINS_RAW='' TTHEME_PINS_AT=''
    return 0
  fi
  mkdir -p "${TTHEME_PINS_FILE%/*}" || return 1
  __tt_put "$TTHEME_PINS_FILE" "${lines[@]}" || return 1
  __tt_read "$TTHEME_PINS_FILE"
  TTHEME_PINS_RAW=$REPLY TTHEME_PINS_AT=''
}

__tt_pin_base() {
  local base=${1%'/**'}
  __tt_absolute "${base:-/}"
}

__tt_dir_label() {
  local home
  __tt_absolute "$HOME"
  home=$REPLY
  if [[ $1 == "$home" ]]; then
    REPLY=\~
  else
    __tt_tilde "$1"
    REPLY=${REPLY//[[:cntrl:]]/}
  fi
}

__tt_pin_scope() {
  if [[ $1 == ssh:* ]]; then
    REPLY='while connected'
  elif [[ $1 == *'/**' ]]; then
    REPLY='and below'
  else
    REPLY='this directory'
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
  local at home
  __tt_absolute "$HOME"
  home=$REPLY
  __tt_absolute "$1"
  at=$REPLY
  while [[ $at != / ]]; do
    [[ ! -e $at/.git ]] || break
    __tt_head "$at"
    at=$REPLY
  done
  [[ $at != / && $at != "$home" ]] || return 1
  REPLY=$at
}

__tt_pin_cover() {
  local key base name best=''
  local -i size=-1
  for key in "${!TTHEME_PINS[@]}"; do
    name=${TTHEME_PINS[$key]%:*}
    [[ $key == /* && $key == *'/**' && -n ${TTHEME_PALETTE[${name:--}]-} ]] || continue
    __tt_pin_base "$key"
    base=$REPLY
    [[ $1 == "$base" || $1 == "${base%/}"/* ]] || continue
    (( ${#base} <= size )) || { best=$key; size=${#base}; }
  done
  [[ -n $best ]] || return 1
  REPLY=$best
}

__tt_pin_scopes() {
  local dir key
  if [[ $1 == ssh:* ]]; then
    plabel=([1]=' This host ') pkeys=([1]="$1") pkdef=1
    [[ $1 != *[*?]* ]] || plabel=([1]=' Every match ')
    return 0
  fi
  __tt_absolute "$1"
  dir=$REPLY
  plabel=([1]=' This directory ' ' And below ') pkeys=([1]="$dir" "${dir%/}/**") pkdef=2
  if __tt_repo "$dir" && [[ $REPLY != "$dir" ]]; then
    plabel+=(' Repository ') pkeys+=("$REPLY/**")
  fi
  for key in "${!TTHEME_PINS[@]}"; do
    [[ $key == /* ]] || continue
    __tt_pin_base "$key"
    [[ $REPLY != "$dir" || $key == *'/**' ]] || pkdef=1
  done
}

__tt_pin_save() {
  local name=$1 key=$2 base spec=$3 one shown REPLY bare=${4-} startup=${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}
  local -a gone=()
  [[ -n $bare ]] || bare=$(( ! ${#TTHEME_PAINTED} ))
  __tt_preset_here
  __tt_pins_load
  if [[ $key == /* ]]; then
    __tt_pin_base "$key"
    base=$REPLY
    for one in "${!TTHEME_PINS[@]}"; do
      [[ $one == /* ]] || continue
      __tt_pin_base "$one"
      [[ $REPLY != "$base" ]] || gone+=("$one")
    done
    __tt_pins_without "${gone[@]}"
  fi
  TTHEME_PINS[$key]=$name
  if ! __tt_pins_write; then
    printf '%s\n' "ttheme pin: could not write $TTHEME_PINS_FILE" >&2
    return 1
  fi
  __tt_looks_sync
  if [[ $key == /* ]]; then
    if [[ -z $TTHEME_PIN ]]; then
      TTHEME_BASE_SPEC=$3 TTHEME_BASE_BARE=''
      (( bare )) && [[ -n $3 && $3 == "$startup" ]] && TTHEME_BASE_BARE=1
    fi
    if __tt_dir_rule "$PWD"; then
      TTHEME_PIN=$REPLY
      __tt_spec_of "${TTHEME_PINS[$REPLY]}"
      spec=$REPLY TTHEME_PIN_SPEC=$REPLY
    else
      spec=$TTHEME_BASE_SPEC
      __tt_pin_forget
    fi
  fi
  if [[ $spec != "$TTHEME_SPEC" ]]; then
    one=''
    (( bare )) && [[ -z $TTHEME_PIN && -n $spec && $spec == "$3" && $spec == "$startup" ]] && one=1
    __tt_look_back "$spec" "$one"
  fi
  __tt_label "$name"
  name=$REPLY
  __tt_pin_where "$key"
  shown=$REPLY
  __tt_pin_scope "$key"
  if __tt_color; then
    printf '%s\n' "${TTHEME_SGR[dim]}Pinned  $name → $shown  $REPLY${TTHEME_SGR[reset]}"
  else
    printf '%s\n' "Pinned  $name → $shown  $REPLY"
  fi
  if [[ $key == /* && $TTHEME_PIN != "$key" ]]; then
    __tt_here_line Here
    printf '%s\n' "$REPLY"
  fi
}

__tt_unpin_drop() {
  local key REPLY where name
  local -a gone=() held=()
  local -i dirs=0
  __tt_preset_here
  __tt_pins_load
  for key; do
    [[ -n ${TTHEME_PINS[$key]-} ]] || continue
    [[ $key != /* ]] || dirs=1
    __tt_label "${TTHEME_PINS[$key]}"
    name=$REPLY
    __tt_pin_where "$key"
    where=$REPLY
    __tt_pin_scope "$key"
    gone+=("Unpinned  $name on $where  $REPLY")
    held+=("$key")
  done
  __tt_pins_without "${held[@]}"
  if ! __tt_pins_write; then
    printf '%s\n' "ttheme unpin: could not write $TTHEME_PINS_FILE" >&2
    return 1
  fi
  __tt_dir_sync
  for key in "${gone[@]}"; do
    if __tt_color; then
      printf '%s\n' "${TTHEME_SGR[dim]}$key${TTHEME_SGR[reset]}"
    else
      printf '%s\n' "$key"
    fi
  done
  (( dirs )) || return 0
  __tt_here_line Here
  printf '%s\n' "$REPLY"
}

__tt_unpin_then() {
  local width=$1 key
  local -A held=()
  shift
  for key in "${!TTHEME_PINS[@]}"; do held[$key]=${TTHEME_PINS[$key]}; done
  local -A TTHEME_PINS=()
  for key in "${!held[@]}"; do
    __tt_in "$key" "$@" || TTHEME_PINS[$key]=${held[$key]}
  done
  __tt_here_fit 'Then here' "$width"
}

__tt_key() {
  local char seq=''
  REPLY=''
  IFS= read -r -s -N 1 char || return 1
  case $char in
    $'\e')
      if ! __tt_char 0.05; then
        REPLY=esc
      elif [[ $REPLY == [\[O] ]]; then
        while __tt_char 0.05; do
          seq+=$REPLY
          [[ $REPLY != [A-Za-z~] ]] || break
        done
        case $seq in
          C) REPLY=right ;;
          D) REPLY=left ;;
          Z) REPLY=stab ;;
          '200~')
            seq=''
            while __tt_char 0.5; do
              seq+=$REPLY
              [[ $REPLY != \~ || $seq != *$'\e[201~' ]] || break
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
    $'\r' | $'\n') REPLY=enter ;;
    $'\x03') REPLY=esc ;;
    *) REPLY=$char ;;
  esac
}

__tt_unpin_block() {
  local b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} z=${TTHEME_SGR[reset]} bar label name hints='' key home here top htip='' REPLY
  local -A own=() below=() parent=() mark=() tstrip=()
  local -a roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=() reply gone names=()
  local -i i tx=0 width room
  [[ -n ${COLUMNS-} ]] || (:)
  width=$(( (COLUMNS > 0 ? COLUMNS : 80) - 1 )) room=$(( (LINES > 0 ? LINES : 24) - 3 ))
  __tt_absolute "$HOME"
  home=$REPLY
  __tt_absolute "$PWD"
  here=$REPLY
  mapfile -t gone <<< "${drops[$1]}"
  (( color )) || b='' d='' z=''
  if (( color )); then
    bar="${TTHEME_SGR[pill]} UNPIN ${TTHEME_SGR[reset]} "
  else
    bar='[UNPIN]'
  fi
  for (( i = 1; i <= ${#lab[@]}; i++ )); do
    label=${lab[i]# }
    names+=("${label% }")
    __tt_width "${label% }"
    (( i >= $1 )) || tx+=$(( REPLY + 2 ))
  done
  __tt_width "${names[$1 - 1]}"
  __tt_track "$1" "$tx" "$(( REPLY + 2 ))" "${names[@]}"
  bar+=" $REPLY"
  for key in '←→ choose' 'enter unpin' 'esc keep'; do
    __tt_cap "${key% *}"
    hints+="   $b$REPLY$z $d${key##* }$z"
  done
  ! __tt_clip "$bar$hints" "$width" || bar+=$hints
  __tt_clip "$bar" "$width"
  bar=$REPLY
  for key in "${gone[@]}"; do
    __tt_pin_base "$key"
    mark[$REPLY]=drop
  done
  top=$here
  [[ -z $cover ]] || { __tt_pin_base "$cover"; top=$REPLY; }
  __tt_map_build "$top"
  __tt_map_fit "$width"
  __tt_map_room "$room"
  block=("$bar" "${reply[@]}")
  __tt_unpin_then "$width" "${gone[@]}"
  block+=("${reply[@]}")
}

__tt_unpin_paint() {
  local out=$'\r' i
  (( $1 <= 1 )) || out+=$'\e['$(( $1 - 1 ))A
  for (( i = 0; i < ${#block[@]}; i++ )); do
    (( ! i )) || out+=$'\e[K\n'
    out+=${block[i]}
  done
  printf '%s\e[K\e[J' "$out"
}

__tt_unpin_choose() {
  local tty REPLY
  local -i n=0 at=1
  local -a block=()
  chosen=0
  tty=$(stty -g 2> /dev/null && stty -echo -icanon -icrnl -ixon min 1 time 0 intr undef quit undef susp undef 2> /dev/null)
  printf '\e[?25l\e[?2004h'
  while :; do
    __tt_unpin_block "$at"
    __tt_unpin_paint "$n"
    n=${#block[@]}
    __tt_key || break
    case $REPLY in
      left | stab) at=$(( (at + ${#lab[@]} - 2) % ${#lab[@]} + 1 )) ;;
      right | tab) at=$(( at % ${#lab[@]} + 1 )) ;;
      enter) chosen=$at; break ;;
      esc) break ;;
    esac
  done
  REPLY=$'\r'
  (( n <= 1 )) || REPLY+=$'\e['$(( n - 1 ))A
  printf '%s\e[J\e[?2004l\e[?25h' "$REPLY"
  [[ -z $tty ]] || stty "$tty" 2> /dev/null
  (( chosen ))
}

__tt_unpin_options() {
  local dir key REPLY IFS=$'\n'
  mine=() under=() lab=() drops=() cover=''
  __tt_absolute "$PWD"
  dir=$REPLY
  for key in "${!TTHEME_PINS[@]}"; do
    [[ $key == /* ]] || continue
    __tt_pin_base "$key"
    if [[ $REPLY == "$dir" ]]; then
      mine+=("$key")
    elif [[ $REPLY == "${dir%/}"/* ]]; then
      under+=("$key")
    fi
  done
  if [[ $dir != / ]]; then
    __tt_head "$dir"
    ! __tt_pin_cover "$REPLY" || cover=$REPLY
  fi
  if (( ${#mine[@]} )); then
    lab[${#lab[@]} + 1]=' This directory '
    drops[${#lab[@]}]="${mine[*]}"
  fi
  if (( ${#under[@]} )); then
    lab[${#lab[@]} + 1]=' And below '
    key="${mine[*]}"
    drops[${#lab[@]}]="$key${key:+$'\n'}${under[*]}"
  fi
  if [[ -n $cover ]]; then
    __tt_pin_base "$cover"
    __tt_dir_label "$REPLY"
    lab[${#lab[@]} + 1]=" $REPLY "
    drops[${#lab[@]}]=$cover
  fi
  return 0
}

__tt_unpin() {
  local dir key cover='' REPLY
  local -a mine=() under=() lab=() drops=()
  local -i chosen=0 color=0
  ! __tt_color || color=1
  __tt_pins_load
  if [[ ${1-} == ssh:* ]]; then
    key=${1,,}
    if [[ -z ${TTHEME_PINS[$key]-} ]]; then
      printf '%s\n' "ttheme unpin: nothing pinned to ssh ${key#ssh:}" >&2
      return 1
    fi
    __tt_unpin_drop "$key"
    return $?
  fi
  if (( $# )); then
    dir=$1
    [[ $dir != @(\~|\~/*) ]] || dir=$HOME${dir#\~}
    __tt_absolute "$dir"
    dir=$REPLY
    for key in "${!TTHEME_PINS[@]}"; do
      [[ $key == /* ]] || continue
      __tt_pin_base "$key"
      [[ $REPLY != "$dir" ]] || mine+=("$key")
    done
    if (( ${#mine[@]} )); then
      __tt_unpin_drop "${mine[@]}"
      return $?
    fi
    __tt_dir_label "$dir"
    key=$REPLY
    if __tt_pin_cover "$dir"; then
      __tt_pin_base "$REPLY"
      __tt_dir_label "$REPLY"
      printf '%s\n' "ttheme unpin: nothing pinned to $key, the pin on $REPLY and below covers it" >&2
    else
      printf '%s\n' "ttheme unpin: nothing pinned to $key" >&2
    fi
    return 1
  fi
  __tt_unpin_options
  if (( ! ${#lab[@]} )); then
    printf '%s\n' 'ttheme unpin: nothing pinned here' >&2
    return 1
  fi
  if (( ${#lab[@]} == 1 && ${#mine[@]} )); then
    __tt_unpin_drop "${mine[@]}"
    return $?
  fi
  if [[ ! -t 0 || ! -t 1 ]]; then
    if (( ${#mine[@]} )); then
      __tt_unpin_drop "${mine[@]}"
      return $?
    fi
    if [[ -n $cover ]]; then
      __tt_pin_base "$cover"
      __tt_dir_label "$REPLY"
      printf '%s\n' "ttheme unpin: nothing pinned here, the pin on $REPLY and below covers it: ttheme unpin $REPLY" >&2
    elif (( ${#under[@]} == 1 )); then
      printf '%s\n' 'ttheme unpin: nothing pinned here, 1 pin below it: ttheme pins maps it' >&2
    else
      printf '%s\n' "ttheme unpin: nothing pinned here, ${#under[@]} pins below it: ttheme pins maps them" >&2
    fi
    return 1
  fi
  __tt_unpin_choose || return 1
  mapfile -t mine <<< "${drops[chosen]}"
  __tt_unpin_drop "${mine[@]}"
}
