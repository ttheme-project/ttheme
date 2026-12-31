__tt_pin_forget() { TTHEME_PIN='' TTHEME_PIN_SPEC='' TTHEME_BASE_SPEC='' TTHEME_BASE_BARE=''; }

__tt_tilde() {
  REPLY=$1
  [[ $REPLY != "$HOME"/* ]] || REPLY=\~${REPLY#"$HOME"}
}

__tt_note() {
  [[ -v TTHEME_NOTING ]] || { printf '%s\n' "$1" >&2; return 0; }
  TTHEME_NOTES+=("$1")
}

__tt_notes() {
  (( ! ${#TTHEME_NOTES[@]} )) || printf '%s\n' "${TTHEME_NOTES[@]}" >&2
  TTHEME_NOTES=()
}

__tt_ssh_ok() { [[ $1 == ssh:+([[:alnum:]._*?:-]) ]]; }

__tt_sorted() {
  local one key
  local -i i j
  local -a keys=("${reply[@]}")
  [[ ${1-} != fold ]] || keys=("${reply[@],,}")
  for (( i = 1; i < ${#reply[@]}; i++ )); do
    one=${reply[i]} key=${keys[i]}
    for (( j = i; j > 0; j-- )); do
      [[ ${keys[j - 1]} > $key ]] || break
      reply[j]=${reply[j - 1]} keys[j]=${keys[j - 1]}
    done
    reply[j]=$one keys[j]=$key
  done
}

__tt_pins_load() {
  local REPLY line key name
  local -a lines
  __tt_read "$TTHEME_PINS_FILE"
  TTHEME_PINS_AT=''
  [[ $REPLY != "$TTHEME_PINS_RAW" ]] || return 0
  TTHEME_PINS_RAW=$REPLY
  TTHEME_PINS=()
  mapfile -t lines <<< "$REPLY"
  for line in "${lines[@]}"; do
    line=${line%"${line##*[![:space:]]}"}
    [[ $line == @([~/]|ssh:)*[[:space:]]* ]] || continue
    name=${line##*[[:space:]]} key=${line%[[:space:]]*}
    key=${key%"${key##*[![:space:]]}"}
    if [[ $key == ssh:* ]]; then
      key=${key,,}
      __tt_ssh_ok "$key" || continue
      TTHEME_PINS[$key]=$name
    elif [[ $key == @(\~|\~/*) ]]; then
      TTHEME_PINS[$HOME${key#\~}]=$name
    else
      TTHEME_PINS[$key]=$name
    fi
    [[ -n ${TTHEME_PALETTE[${name%:*}]-} ]] || __tt_note "ttheme: unknown palette '${name%:*}' pinned to $key"
  done
}

__tt_looks_sync() {
  local REPLY name was="$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}"
  local -a reply=()
  local -A seen=()
  for name in $TTHEME_LOOKS_ASKED; do seen[$name]=1; done
  for name in "${TTHEME_PINS[@]}"; do
    [[ $name == ?*:?* && -z ${seen[$name]-} ]] || continue
    seen[$name]=1
    reply+=("$name")
  done
  (( ${#reply[@]} )) || return 1
  __tt_sorted
  [[ "${reply[*]}" != "$TTHEME_LOOKS_TRIED" ]] || return 1
  __tt_cli sync < /dev/null > /dev/null 2>&1 || return 1
  TTHEME_LOOKS_TRIED="${reply[*]}"
  __tt_installs_done "$was"
}
