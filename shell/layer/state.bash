__tt_calm() {
  local - IFS=$' \t\n' options ret option
  set +efuT +o posix
  if [[ " ${FUNCNAME[*]:1} " == *' __tt_calm '* ]]; then
    "$@"
    return $?
  fi
  options=${TTHEME_OPTIONS:-:$BASHOPTS:}
  declare -g TTHEME_OPTIONS=$options
  for option in expand_aliases nocasematch nullglob failglob dotglob nocaseglob patsub_replacement; do
    [[ $options != *":$option:"* ]] || shopt -u "$option"
  done
  [[ $options == *:extglob:* ]] || shopt -s extglob
  "$@"
  ret=$?
  for option in expand_aliases nocasematch nullglob failglob dotglob nocaseglob patsub_replacement; do
    [[ $options != *":$option:"* ]] || shopt -s "$option"
  done
  [[ $options == *:extglob:* ]] || shopt -u extglob
  unset TTHEME_OPTIONS
  return $ret
}

__tt_bytewise() { __tt_in_bytes "$@"; } 2> /dev/null

__tt_in_bytes() {
  local LC_ALL=C
  "$@"
}

__tt_in() {
  local wanted=$1 one
  shift
  for one; do
    [[ $one != "$wanted" ]] || return 0
  done
  return 1
}

__tt_index() {
  local wanted=$1 one
  local -i at=0
  shift
  for one; do
    at+=1
    [[ $one != "$wanted" ]] || { REPLY=$at; return 0; }
  done
  REPLY=0
  return 1
}

__tt_read() {
  REPLY=
  [[ -r $1 ]] || return 1
  IFS= read -r -d '' REPLY 2> /dev/null < "$1"
  while [[ $REPLY == *$'\n' ]]; do REPLY=${REPLY%$'\n'}; done
  return 0
}

{ : >| /dev/fd/9; } 2> /dev/null 9<<< x
declare -gi TTHEME_PIPES=$(( ! $? ))

__tt_capture() {
  if (( ! TTHEME_PIPES )); then
    mapfile -t reply < <("$@")
    return $?
  fi
  {
    "$@" >| /dev/fd/9
    mapfile -t reply <&9
  } 9<<< x
  [[ ${reply[0]-} != x ]] || reply=("${reply[@]:1}")
}

__tt_versioned() { [[ $1 == +([0-9]).+([0-9]).+([0-9])?(-canary.+([0-9])) ]]; }

__tt_table_at() {
  REPLY=
  [[ -r $TTHEME_HOME/shell/start.zsh ]] || return 1
  IFS= read -r REPLY 2> /dev/null < "$TTHEME_HOME/shell/start.zsh"
}

__tt_ours() {
  local line
  [[ -n $TTHEME_LAYER ]] || return 0
  {
    while IFS= read -r line; do
      [[ $line != 'typeset -g TTHEME_VERSION='* ]] || { [[ ${line#*=} == "$TTHEME_LAYER" ]]; return $?; }
    done
  } 2> /dev/null < "$TTHEME_HOME/shell/start.zsh"
  return 1
}

__tt_current() {
  local dir
  REPLY=
  for dir in "$TTHEME_HOME"/versions/*; do
    [[ $dir -ef $TTHEME_HOME/current ]] || continue
    __tt_versioned "${dir##*/}" && REPLY=${dir##*/}
    return 0
  done
}

__tt_behind() {
  [[ -n $TTHEME_LAYER ]] || return 1
  __tt_current
  [[ -n $REPLY && $REPLY != "$TTHEME_LAYER" ]]
}

__tt_kept() {
  local flag=-g one name
  [[ $1 != -* ]] || { flag+=${1#-}; shift; }
  for one; do
    name=${one%%=*}
    if [[ ! -v $name ]]; then
      if [[ $one == *=* ]]; then declare $flag "$name=${one#*=}"; else declare $flag "$name="; fi
    fi
    TTHEME_KEPT+=("$name")
  done
}

__tt_exported() {
  local -n checked=$1
  [[ ${checked@a} == *x* ]]
}

__tt_unload() {
  local name
  local -a reply kept=("${TTHEME_PRIOR[@]}" "${TTHEME_KEPT[@]}")
  __tt_unbind
  for name in "${TTHEME_SETTINGS[@]}"; do
    [[ -n ${!name-} ]] || continue
    [[ -v TTHEME_CONFIG_SET[$name] && ${!name} == "${TTHEME_CONFIG_SET[$name]}" ]] || kept+=("$name")
  done
  unset -f ttheme
  for name in "${!TTHEME_@}"; do
    [[ $name != TTHEME_PRIOR ]] && ! __tt_in "$name" "${kept[@]}" || continue
    local -n checked=$name
    [[ ${checked@a} == *[rx]* ]] || { unset -n checked; unset "$name"; continue; }
    unset -n checked
  done
  mapfile -t reply <<< "$(compgen -A function __tt_)"
  for name in "${reply[@]}"; do
    [[ $name == __tt_calm ]] || unset -f "$name"
  done
}

__tt_swap() {
  local REPLY ver file old=$TTHEME_CODE to=$TTHEME_HOME/current/ttheme.bash was=$TTHEME_STARTUP
  local start="$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}"
  local -a reply named hooks=("${TTHEME_HOOKS[@]}")
  [[ $- == *i* && $BASH_SUBSHELL == 0 && ! -v READLINE_LINE ]] || return 2
  __tt_current
  ver=$REPLY
  [[ -n $ver && $ver != "$TTHEME_LAYER" && $ver != "${TTHEME_SWAP_REFUSED-}" && -r $to ]] || return 1
  __tt_specs_named
  named=("${reply[@]}")
  for file in "$to" "$old/ttheme.bash"; do
    ! declare -F __tt_unload > /dev/null || __tt_unload
    [[ -r $file ]] || break
    declare -g TTHEME_SWAPPING=1 TTHEME_SWAP_START=$start TTHEME_SWAP_WAS=$was
    declare -ga TTHEME_SWAP_NAMED=("${named[@]}") TTHEME_SWAP_HOOKS=("${hooks[@]}")
    if source "$file"; then
      unset TTHEME_SWAPPING TTHEME_SWAP_START TTHEME_SWAP_WAS TTHEME_SWAP_NAMED TTHEME_SWAP_HOOKS
      [[ $file != "$to" ]] || return 0
      declare -g TTHEME_SWAP_REFUSED=$ver
      return 1
    fi
  done
  unset TTHEME_SWAPPING TTHEME_SWAP_START TTHEME_SWAP_WAS TTHEME_SWAP_NAMED TTHEME_SWAP_HOOKS
  __tt_unhook "${hooks[@]}"
  return 1
}

__tt_sweep() {
  local hook
  for hook; do
    __tt_in "$hook" "${TTHEME_HOOKS[@]}" || __tt_unhook "$hook"
  done
}

__tt_preset_paths() {
  local base=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme dir
  dir=$base
  [[ ${TTHEME_PRESET:-default} == default || ! -d $base/presets/$TTHEME_PRESET ]] || dir+=/presets/$TTHEME_PRESET
  [[ "$dir/config.zsh $base/config.zsh $dir/pins" != "${TTHEME_CONFIG-} ${TTHEME_CONFIG_BASE-} ${TTHEME_PINS_FILE-}" ]] || return 1
  declare -g TTHEME_CONFIG=$dir/config.zsh TTHEME_CONFIG_BASE=$base/config.zsh TTHEME_PINS_FILE=$dir/pins TTHEME_CONFIG_AT=- TTHEME_PINS_AT=-
}

__tt_preset_here() {
  local line REPLY
  __tt_table_at
  if [[ $REPLY != "$TTHEME_PALETTES_AT" ]]; then
    {
      while IFS= read -r line; do
        [[ $line != 'typeset -g TTHEME_PRESET='* ]] || { declare -g TTHEME_PRESET=${line#*=}; TTHEME_PRESET=${TTHEME_PRESET//[\"\']/}; }
      done
    } 2> /dev/null < "$TTHEME_HOME/shell/start.zsh"
  fi
  [[ ${TTHEME_PRESET:-default} == default && $TTHEME_CONFIG == "$TTHEME_CONFIG_BASE" ]] || __tt_preset_paths
  return 0
}

__tt_config_at() {
  local base
  __tt_read "$TTHEME_CONFIG_BASE"
  base=$REPLY
  if [[ $TTHEME_CONFIG == "$TTHEME_CONFIG_BASE" ]]; then
    REPLY="$base "
  else
    __tt_read "$TTHEME_CONFIG"
    REPLY="$base $REPLY"
  fi
}

__tt_config_source() {
  local name
  local -A was=()
  [[ ! -r $TTHEME_CONFIG_BASE ]] || source "$TTHEME_CONFIG_BASE"
  [[ $TTHEME_CONFIG != "$TTHEME_CONFIG_BASE" ]] || return 0
  for name in "${TTHEME_SETTINGS[@]}"; do
    __tt_in "$name" "${TTHEME_SETTINGS_PRESET[@]}" && continue
    [[ ! -v $name ]] || was[$name]=${!name}
  done
  for name in "${TTHEME_SETTINGS_PRESET[@]}"; do
    __tt_in "$name" "$@" || unset "$name"
  done
  [[ ! -r $TTHEME_CONFIG ]] || source "$TTHEME_CONFIG"
  for name in "${TTHEME_SETTINGS[@]}"; do
    __tt_in "$name" "${TTHEME_SETTINGS_PRESET[@]}" && continue
    if [[ ! -v was[$name] ]]; then
      unset "$name"
    elif [[ ${!name-} != "${was[$name]}" ]]; then
      declare -g "$name=${was[$name]}"
    fi
  done
  return 0
}

__tt_all_tables() {
  [[ -n ${LC_ALL-} ]] || { __tt_bytewise __tt_all_tables; return $?; }
  source "$TTHEME_HOME/shell/palettes.zsh"
}

__tt_palettes_load() {
  local REPLY at preset=${TTHEME_PRESET-}
  __tt_table_at
  at=$REPLY
  if [[ ${1-} != any ]] && ! __tt_ours; then
    TTHEME_PALETTES_AT=$at TTHEME_BEHIND=1
    return 1
  fi
  unset TTHEME_PALETTE TTHEME_SUBJECT TTHEME_ALSO TTHEME_SHORT
  (( ! TTHEME_PALETTES_IN )) || __tt_all_tables || TTHEME_PALETTES_IN=0
  source "$TTHEME_HOME/shell/start.zsh" || return 1
  TTHEME_PALETTES_AT=$at TTHEME_LOOKED_SPEC=''
  [[ ${TTHEME_PRESET-} == "$preset" || -z ${TTHEME_CONFIG-} ]] || __tt_preset_paths
  return 0
}

__tt_palettes() {
  local REPLY
  __tt_table_at
  if [[ $REPLY != "$TTHEME_PALETTES_AT" ]]; then
    if (( BASH_SUBSHELL )); then
      __tt_palettes_load
    else
      __tt_fresh
    fi
  fi
  (( ! TTHEME_PALETTES_IN )) || return 0
  __tt_all_tables || return 1
  TTHEME_PALETTES_IN=1
}

__tt_specs_named() {
  local name REPLY
  reply=()
  for name in TTHEME_SPEC TTHEME_PIN_SPEC TTHEME_BASE_SPEC TTHEME_SSH_SPEC TTHEME_SSH_BACK; do
    [[ -n ${!name-} ]] || continue
    __tt_look_of "${!name}"
    [[ -z ${TTHEME_LOOK[$REPLY]-}${TTHEME_PALETTE[$REPLY]-} ]] || reply+=("$name" "$REPLY")
  done
}

__tt_respec() {
  local spec=$TTHEME_SPEC name look worn='' REPLY
  while (( $# )); do
    name=$1 look=$2
    shift 2
    [[ -n ${TTHEME_PALETTE[${look%:*}]-} ]] || continue
    __tt_spec_of "$look"
    declare -g "$name=$REPLY"
    [[ $name != TTHEME_SPEC ]] || { worn=${TTHEME_LOOK[$look]:+$look}; worn=${worn:-${look%:*}}; }
  done
  [[ -n $worn && -n ${TTHEME_PAINTED-} && $TTHEME_SPEC != "$spec" ]] && __tt_active && __tt_wear "$TTHEME_SPEC" "$worn"
  return 0
}

__tt_fresh() {
  local REPLY was=$TTHEME_STARTUP held=${TTHEME_PAINTED-} start="$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}" woke=${1:-behind}
  local -a reply named
  if ! __tt_table_at; then
    [[ -e $TTHEME_HOME ]] || __tt_gone
    return 0
  fi
  if [[ $REPLY != "$TTHEME_PALETTES_AT" ]]; then
    __tt_specs_named
    named=("${reply[@]}")
    if __tt_palettes_load; then
      __tt_reconfig
      __tt_respec "${named[@]}"
      __tt_follow "$start" && __tt_sync
      __tt_reloaded "${woke#woke}"
      [[ -z $held ]] || __tt_hold "$start"
    fi
    [[ -n $was && -z $TTHEME_STARTUP && -n $TTHEME_SPEC ]] && __tt_active && __tt_off_here
    TTHEME_APPEARANCE_AT=
  fi
  (( ! TTHEME_MODE_SYSTEM )) || __tt_appeared
  (( TTHEME_LOOKS_SEEN )) || { TTHEME_LOOKS_SEEN=1; __tt_looks_sync && __tt_active && __tt_dir_sync; }
  [[ ${TTHEME_PRESET:-default} == default ]] || __tt_preset_paths
  __tt_reconfig
  __tt_read "$TTHEME_PINS_FILE"
  [[ $TTHEME_PINS_AT != - && $REPLY == "$TTHEME_PINS_RAW" ]] && return 0
  __tt_pins_load
  __tt_looks_sync
  __tt_active && __tt_dir_sync
}

__tt_held() {
  local name
  reply=()
  for name in "${TTHEME_SETTINGS[@]}"; do
    [[ -n ${!name-} ]] && ! __tt_in "$name" "${TTHEME_SETTINGS_SHARED[@]}" || continue
    ! __tt_exported "$name" && [[ -v TTHEME_CONFIG_SET[$name] && ${!name} == "${TTHEME_CONFIG_SET[$name]}" ]] && continue
    reply+=("$name")
  done
}

__tt_reconfig() {
  local name REPLY
  local -a held exported=()
  local -A was=()
  __tt_config_at
  [[ $REPLY != "$TTHEME_CONFIG_AT" ]] || return 1
  TTHEME_CONFIG_AT=$REPLY
  __tt_held
  held=("${reply[@]}")
  for name in "${TTHEME_SETTINGS[@]}"; do
    ! __tt_in "$name" "${held[@]}" || continue
    ! __tt_exported "$name" || exported+=("$name")
    was[$name]=${!name-}
    unset "$name"
  done
  __tt_config_source "${held[@]}"
  source "$TTHEME_CODE/layer/defaults.bash"
  for name in "${exported[@]}"; do
    [[ ! -v $name ]] || export "$name"
  done
  reply=()
  for name in "${!was[@]}"; do
    TTHEME_CONFIG_SET[$name]=${!name-}
    [[ ${!name-} == "${was[$name]}" ]] || reply+=("$name")
  done
  return 0
}

__tt_prompt() {
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark prompt
  (( TTHEME_FRONT < 0 || ! TTHEME_RAN || TTHEME_TMUX )) || TTHEME_FRONT=0
  [[ -z $TTHEME_SSH_SPEC ]] || __tt_ssh_back
  TTHEME_WAKE_OWED=0
  __tt_fresh
  if [[ -n ${TTHEME_BEHIND-} ]] && __tt_swap; then
    __tt_prompt
    return 0
  fi
  __tt_defined ttheme || return 0
  __tt_portal_follow
  __tt_release
}

__tt_follow() {
  local -i took=0
  [[ -n $TTHEME_STARTUP && "$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}" != "$1" && -z ${TTHEME_PAINTED-} ]] || return 1
  __tt_active || return 1
  ! __tt_takes_default || { TTHEME_SPEC=${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}; took=1; }
  __tt_pin_forget
  __tt_pins_load
  __tt_dir_sync
  (( took ))
}

__tt_hold() {
  [[ -n $TTHEME_STARTUP && -n ${TTHEME_PAINTED-} && $TTHEME_SPEC == "${1#* }" && "$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}" != "$1" ]] && (( ! TTHEME_TMUX )) && __tt_active && __tt_reverts && __tt_holds || return 0
  __tt_apply "$TTHEME_SPEC"
}

__tt_gone() {
  TTHEME_SPEC=
  __tt_reload
  __tt_osc_reset
  __tt_bye
  __tt_unhook "${TTHEME_HOOKS[@]}"
  __tt_unbind
  TTHEME_HOOKS=()
  unset -f ttheme
}

__tt_off_here() {
  TTHEME_SPEC=
  if __tt_shown "" "${1-}" || [[ ${1-} == force ]]; then
    __tt_reload
  fi
  __tt_unshown force
  __tt_osc_reset
}
