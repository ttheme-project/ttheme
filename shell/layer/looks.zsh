__tt_pin_forget() { TTHEME_PIN="" TTHEME_PIN_SPEC="" TTHEME_BASE_SPEC="" TTHEME_BASE_BARE="" }

__tt_tilde() { REPLY=${1/#$HOME\//\~/} }

__tt_note() {
  (( ${+TTHEME_NOTES} )) || { print -u2 -r -- "$1"; return 0 }
  TTHEME_NOTES+=("$1")
}

__tt_ssh_ok() {
  setopt localoptions extendedglob
  [[ $1 == ssh:[[:alnum:]._*?:-]## ]]
}

__tt_pins_load() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  setopt localoptions extendedglob
  local raw="" line key name
  local -a at=("")
  zstat -F %s.%N -A at +mtime -- $TTHEME_PINS_FILE 2>/dev/null
  TTHEME_PINS_AT=$at[1]
  [[ -r $TTHEME_PINS_FILE ]] && raw="$(<$TTHEME_PINS_FILE)"
  [[ $raw == "$TTHEME_PINS_RAW" ]] && return 0
  TTHEME_PINS_RAW=$raw
  TTHEME_PINS=()
  for line in "${(@f)raw}"; do
    line=${line%%[[:space:]]##}
    [[ $line == ([~/]|ssh:)*[[:space:]]* ]] || continue
    name=${line##*[[:space:]]} key=${${line%[[:space:]]*}%%[[:space:]]##}
    if [[ $key == ssh:* ]]; then
      key=ssh:${(L)key#ssh:}
      __tt_ssh_ok $key || continue
      TTHEME_PINS[$key]=$name
    else
      [[ $key == \~ ]] && key=$HOME
      TTHEME_PINS[${key/#\~\//$HOME/}]=$name
    fi
    [[ -n ${TTHEME_PALETTE[${name%:*}]} ]] || __tt_note "ttheme: unknown palette '${name%:*}' pinned to $key"
  done
}

__tt_looks_sync() {
  local -a want=(${(u)${(M)${(v)TTHEME_PINS}:#?*:?*}}) asked=(${=TTHEME_LOOKS_ASKED})
  local was="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}"
  want=(${want:|asked})
  (( ${#want} )) && [[ ${(j: :)${(o)want}} != "$TTHEME_LOOKS_TRIED" ]] || return 1
  __tt_cli sync </dev/null >/dev/null 2>&1 || return 1
  TTHEME_LOOKS_TRIED=${(j: :)${(o)want}}
  __tt_installs_done "$was"
}
