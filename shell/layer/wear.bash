__tt_empty() {
  printf '%s\n' 'ttheme: no palettes installed yet, run `ttheme` in a terminal to pick some, or `ttheme add <palette>`' >&2
  return 1
}

__tt_named() {
  local name
  local -n table=$1
  for name in "${!table[@]}"; do
    [[ ${table[$name]} != "$2" ]] || { REPLY=$name; return 0; }
  done
  return 1
}

__tt_name_of() {
  __tt_named TTHEME_PALETTE "$1" && return 0
  if __tt_named TTHEME_LOOK "$1"; then REPLY=${REPLY%:*}; else REPLY=custom; fi
}

__tt_look_of() {
  if [[ -n $1 && $1 == "${TTHEME_LOOKED_SPEC-}" ]]; then
    REPLY=$TTHEME_LOOKED
    return 0
  fi
  __tt_named TTHEME_LOOK "$1" || __tt_named TTHEME_PALETTE "$1" || REPLY=custom
  declare -g TTHEME_LOOKED_SPEC=$1 TTHEME_LOOKED=$REPLY
}

__tt_spec_of() {
  local name=${1:--}
  REPLY=${TTHEME_LOOK[$name]-}
  [[ -n $REPLY ]] || { name=${name%:*}; REPLY=${TTHEME_PALETTE[${name:--}]-}; }
}

__tt_known() { [[ -n $1 && -n ${TTHEME_LOOK[$1]-}${TTHEME_PALETTE[$1]-} ]]; }

__tt_color() { [[ -t 1 && -z ${NO_COLOR-} && $TERM != dumb ]]; }

__tt_announce() {
  (( TTHEME_ANNOUNCE )) && [[ -t 1 ]] || return 0
  local -a p=($TTHEME_SPEC)
  (( ${#p[@]} >= 20 )) || return 0
  local REPLY full name shelf fg cur sel
  __tt_name_of "$TTHEME_SPEC"
  [[ -n ${TTHEME_PALETTE[$REPLY]-} ]] || return 0
  full=$REPLY
  __tt_label "$full"
  name=$REPLY
  __tt_shelf "$full"
  shelf=$REPLY
  if ! __tt_color; then
    printf '%s\n' "$name  $shelf"
    return 0
  fi
  fg=${p[1]#\#} cur=${p[2]#\#} sel=${p[3]#\#}
  printf "\033[48;2;%d;%d;%d;38;2;%d;%d;%dm %s ${TTHEME_SGR[reset]}\n${TTHEME_SGR[reverse]}${TTHEME_SGR[bold]}\033[38;2;%d;%d;%dm %s ${TTHEME_SGR[reset]}\n" \
    $((16#${sel:0:2})) $((16#${sel:2:2})) $((16#${sel:4:2})) $((16#${fg:0:2})) $((16#${fg:2:2})) $((16#${fg:4:2})) "$shelf" \
    $((16#${cur:0:2})) $((16#${cur:2:2})) $((16#${cur:4:2})) "$name"
}

__tt_dir_rule() {
  local key base name up=$1 best=''
  local -a near=()
  for key in "${!TTHEME_PINS[@]}"; do
    name=${TTHEME_PINS[$key]%:*}
    [[ $key != /* || -z ${TTHEME_PALETTE[${name:--}]-} ]] || near+=("$key")
  done
  (( ${#near[@]} )) || return 1
  while [[ $up == /* && ! -d $up ]]; do up=${up%/*}; done
  up=${up:-/}
  if [[ $up == "$1" ]]; then
    for key in "${near[@]}"; do
      [[ $key == *'/**' || ! $key -ef $up ]] || { REPLY=$key; return 0; }
    done
  fi
  while :; do
    for key in "${near[@]}"; do
      [[ $key == *'/**' ]] || continue
      base=${key%'/**'}
      [[ ! ${base:-/} -ef $up ]] || { REPLY=$key; return 0; }
    done
    [[ ! $up -ef / ]] || return 1
    up+=/..
  done
}

__tt_dir_sync() {
  local REPLY='' spec='' bare='' worn=$TTHEME_PIN_SPEC rule
  [[ -n $TTHEME_STARTUP ]] || return 0
  if __tt_dir_rule "$PWD"; then
    rule=$REPLY
    __tt_spec_of "${TTHEME_PINS[$rule]}"
    spec=$REPLY
    [[ $rule != "$TTHEME_PIN" || $spec != "$worn" ]] || return 0
    [[ -n $TTHEME_PIN ]] || __tt_look_keep TTHEME_BASE_SPEC TTHEME_BASE_BARE
    TTHEME_PIN=$rule TTHEME_PIN_SPEC=$spec
    [[ -z $spec || $spec == "$TTHEME_SPEC" ]] || __tt_wear "$spec"
    return 0
  fi
  [[ -n $TTHEME_PIN ]] || return 0
  spec=$TTHEME_BASE_SPEC bare=$TTHEME_BASE_BARE
  __tt_pin_forget
  [[ $TTHEME_SPEC == "$worn" ]] || return 0
  [[ -z $bare && $spec == "$TTHEME_SPEC" ]] || __tt_look_back "$spec" "$bare"
  return 0
}

__tt_bare() { [[ -z ${TTHEME_PAINTED-} && -n $TTHEME_SPEC && $TTHEME_SPEC == "${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}" ]]; }

__tt_look_keep() {
  declare -g "$1=$TTHEME_SPEC" "$2="
  ! __tt_bare || declare -g "$2=1"
  return 0
}

__tt_look_back() {
  if [[ -n $2 ]]; then
    __tt_unwear "$1"
  elif [[ -n $1 ]]; then
    __tt_wear "$1"
  else
    __tt_osc_reset
    TTHEME_SPEC=
  fi
}

__tt_unwear() {
  local startup=${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}
  __tt_osc_reset
  TTHEME_SPEC=$1
  [[ $1 == "$startup" ]] || ! __tt_takes_default || TTHEME_SPEC=$startup
  __tt_sync
  return 0
}

__tt_resume() {
  local REPLY='' name=$TTHEME_STARTUP spec=${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}
  __tt_pin_forget
  __tt_pins_load
  if __tt_dir_rule "$PWD"; then
    TTHEME_PIN=$REPLY name=${TTHEME_PINS[$REPLY]}
    __tt_spec_of "$name"
    [[ -n ${TTHEME_LOOK[$name]-} ]] || name=${name%:*}
    TTHEME_BASE_SPEC=$spec
    spec=$REPLY TTHEME_PIN_SPEC=$REPLY
  fi
  __tt_wear "$spec" "$name" force || { __tt_reload; __tt_reloaded; }
}
