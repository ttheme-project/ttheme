__tt_ours() {
  local line
  [[ -n $TTHEME_LAYER ]] || return 0
  {
    while IFS= read -r line; do
      [[ $line == 'typeset -g TTHEME_VERSION='* ]] && { [[ ${line#*=} == $TTHEME_LAYER ]]; return }
    done
  } < $TTHEME_HOME/shell/start.zsh 2>/dev/null
  return 1
}

__tt_current() {
  REPLY=${(M)${${:-$TTHEME_HOME/current}:A:t}:#<->.<->.<->(|-canary.<->)}
}

__tt_behind() {
  [[ -n $TTHEME_LAYER ]] || return 1
  __tt_current
  [[ -n $REPLY && $REPLY != $TTHEME_LAYER ]]
}

__tt_at_least() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local part
  local -a have want=(${(s:.:)2})
  local -i at
  for part in "${(@s:.:)${1//-/.}}"; do
    [[ $part == <-> ]] || break
    have+=($part)
  done
  (( $#have )) || return 1
  for (( at = 1; at <= $#want; at++ )); do
    (( ${have[at]:-0} == want[at] )) && continue
    (( ${have[at]:-0} > want[at] ))
    return
  done
}

__tt_kept() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local flag="" n
  [[ $1 == -* ]] && { flag=$1; shift }
  for n; do
    (( ${+parameters[${n%%=*}]} )) || typeset -g $flag ${n%%=*}=${${(M)n:#*=*}:+${n#*=}}
    TTHEME_KEPT+=(${n%%=*})
  done
}

__tt_unload() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  unsetopt localtraps
  local k w n line
  local -a words widgets=(${(M)${(f)"$(zle -la 2>/dev/null)"}:#__tt_*}) kept=($TTHEME_PRIOR $TTHEME_KEPT)
  for k in ${(f)"$(bindkey -l)"}; do
    for line in ${(f)"$(bindkey -M $k)"}; do
      words=(${(z)line})
      (( ${widgets[(Ie)$words[-1]]} )) && bindkey -M $k -r ${(Q)words[1]}
    done
  done
  for w in $widgets; do
    if (( $+functions[add-zle-hook-widget] )); then
      for n in isearch-exit isearch-update line-pre-redraw line-init line-finish history-line-set keymap-select; do
        add-zle-hook-widget -d $n $w 2>/dev/null
      done
    fi
    zle -D $w
  done
  for n in $TTHEME_SETTINGS; do
    [[ -n ${(P)n-} ]] || continue
    [[ ${+TTHEME_CONFIG_SET[$n]} == 1 && ${(P)n} == "${TTHEME_CONFIG_SET[$n]}" ]] || kept+=($n)
  done
  [[ ${functions[TRAPURG]-} == *__tt_urged* ]] && unfunction TRAPURG
  (( $+functions[ttheme] )) && unfunction ttheme
  for n in ${(k)parameters[(I)(TTHEME_*|__tt_*)]}; do
    [[ $n == TTHEME_PRIOR || ${parameters[$n]} == *(export|local|readonly)* ]] && continue
    (( ${kept[(Ie)$n]} )) && continue
    unset $n
  done
  unfunction -m '__tt_*'
}

__tt_swap() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  unsetopt localtraps
  local REPLY ver file h old=$TTHEME_CODE to=$TTHEME_HOME/current/ttheme.zsh start="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" was=$TTHEME_STARTUP
  local -a reply named hooks=($TTHEME_HOOKS)
  [[ -o interactive ]] && (( ! ZSH_SUBSHELL && ! ${+WIDGET} )) || return 2
  __tt_current
  ver=$REPLY
  [[ -n $ver && $ver != "$TTHEME_LAYER" && $ver != "${TTHEME_SWAP_REFUSED-}" && -r $to ]] || return 1
  __tt_specs_named
  named=($reply)
  for file in $to $old/ttheme.zsh; do
    (( $+functions[__tt_unload] )) && __tt_unload
    [[ -r $file ]] || break
    typeset -g TTHEME_SWAPPING=1 TTHEME_SWAP_START=$start TTHEME_SWAP_WAS=$was
    typeset -ga TTHEME_SWAP_NAMED=($named) TTHEME_SWAP_HOOKS=($hooks)
    if source $file; then
      unset TTHEME_SWAPPING TTHEME_SWAP_START TTHEME_SWAP_WAS TTHEME_SWAP_NAMED TTHEME_SWAP_HOOKS
      [[ $file == $to ]] && return 0
      typeset -g TTHEME_SWAP_REFUSED=$ver
      return 1
    fi
  done
  unset TTHEME_SWAPPING TTHEME_SWAP_START TTHEME_SWAP_WAS TTHEME_SWAP_NAMED TTHEME_SWAP_HOOKS
  for h in chpwd precmd preexec periodic zshaddhistory zshexit zsh_directory_name; do
    set -A ${h}_functions ${${(P)${:-${h}_functions}}:#__tt_*}
  done
  return 1
}

__tt_sweep() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local h f
  for f; do
    (( ${TTHEME_HOOKS[(Ie)$f]} )) || add-zsh-hook -d ${f%%:*} ${f#*:}
  done
  for h in chpwd precmd preexec periodic zshaddhistory zshexit zsh_directory_name; do
    for f in ${(M)${(P)${:-${h}_functions}}:#__tt_*}; do
      (( $+functions[$f] )) || add-zsh-hook -d $h $f
    done
  done
}

__tt_preset_paths() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local base=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme dir
  dir=$base
  [[ ${TTHEME_PRESET:-default} == default || ! -d $base/presets/$TTHEME_PRESET ]] || dir+=/presets/$TTHEME_PRESET
  [[ "$dir/config.zsh $base/config.zsh $dir/pins" != "${TTHEME_CONFIG-} ${TTHEME_CONFIG_BASE-} ${TTHEME_PINS_FILE-}" ]] || return 1
  typeset -g TTHEME_CONFIG=$dir/config.zsh TTHEME_CONFIG_BASE=$base/config.zsh TTHEME_PINS_FILE=$dir/pins TTHEME_CONFIG_AT=- TTHEME_PINS_AT=-
}

__tt_preset_here() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local line
  local -a at=("")
  zstat -F %s.%N -A at +mtime -- $TTHEME_HOME/shell/start.zsh 2>/dev/null
  if [[ $at[1] != "$TTHEME_PALETTES_AT" ]]; then
    {
      while IFS= read -r line; do
        [[ $line == 'typeset -g TTHEME_PRESET='* ]] && typeset -g TTHEME_PRESET=${(Q)line#*=}
      done
    } < $TTHEME_HOME/shell/start.zsh 2>/dev/null
  fi
  [[ ${TTHEME_PRESET:-default} == default && $TTHEME_CONFIG == "$TTHEME_CONFIG_BASE" ]] || __tt_preset_paths
  return 0
}

__tt_config_at() {
  local -a base=("") own=("")
  zstat -F %s.%N -A base +mtime -- $TTHEME_CONFIG_BASE 2>/dev/null
  zstat -F %s.%N -A own +mtime -- $TTHEME_CONFIG 2>/dev/null
  REPLY="$base[1] $own[1]"
}

__tt_config_source() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name
  local -a common
  local -A was=()
  [[ -r $TTHEME_CONFIG_BASE ]] && source $TTHEME_CONFIG_BASE
  [[ $TTHEME_CONFIG != "$TTHEME_CONFIG_BASE" ]] || return 0
  common=(${TTHEME_SETTINGS:|TTHEME_SETTINGS_PRESET})
  for name in $common; do
    (( ${+parameters[$name]} )) && was[$name]=${(P)name}
  done
  for name in ${TTHEME_SETTINGS_PRESET:|argv}; do
    unset $name
  done
  [[ -r $TTHEME_CONFIG ]] && source $TTHEME_CONFIG
  for name in $common; do
    if (( ! ${+was[$name]} )); then
      unset $name
    elif [[ ${(P)name-} != "${was[$name]}" ]]; then
      typeset -g $name=${was[$name]}
    fi
  done
  return 0
}

__tt_palettes_load() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local -a at=("")
  local preset=${TTHEME_PRESET-}
  zstat -F %s.%N -A at +mtime -- $TTHEME_HOME/shell/start.zsh 2>/dev/null
  if [[ $1 != any ]] && ! __tt_ours; then
    TTHEME_PALETTES_AT=$at[1] TTHEME_BEHIND=1
    return 1
  fi
  unset TTHEME_PALETTE TTHEME_SUBJECT TTHEME_ALSO TTHEME_SHORT
  (( ! TTHEME_PALETTES_IN )) || source $TTHEME_HOME/shell/palettes.zsh || TTHEME_PALETTES_IN=0
  source $TTHEME_HOME/shell/start.zsh || return 1
  TTHEME_PALETTES_AT=$at[1]
  [[ ${TTHEME_PRESET-} == "$preset" || -z ${TTHEME_CONFIG-} ]] || __tt_preset_paths
  return 0
}

__tt_palettes() {
  local -a at=("")
  zstat -F %s.%N -A at +mtime -- $TTHEME_HOME/shell/start.zsh 2>/dev/null
  if [[ $at[1] != "$TTHEME_PALETTES_AT" ]]; then
    if (( ZSH_SUBSHELL )); then
      __tt_palettes_load
    else
      __tt_fresh
    fi
  fi
  (( TTHEME_PALETTES_IN )) && return 0
  source $TTHEME_HOME/shell/palettes.zsh || return 1
  TTHEME_PALETTES_IN=1
}

__tt_specs_named() {
  local v REPLY
  reply=()
  for v in TTHEME_SPEC TTHEME_PIN_SPEC TTHEME_BASE_SPEC TTHEME_SSH_SPEC TTHEME_SSH_BACK; do
    [[ -n ${(P)v} ]] || continue
    __tt_look_of "${(P)v}"
    [[ -n ${TTHEME_LOOK[$REPLY]}${TTHEME_PALETTE[$REPLY]} ]] && reply+=($v $REPLY)
  done
}

__tt_respec() {
  local spec=$TTHEME_SPEC v n worn REPLY
  for v n in "$@"; do
    [[ -n ${TTHEME_PALETTE[${n%:*}]} ]] || continue
    __tt_spec_of $n
    typeset -g $v=$REPLY
    [[ $v == TTHEME_SPEC ]] && worn=${${TTHEME_LOOK[$n]:+$n}:-${n%:*}}
  done
  [[ -n $worn && -n $TTHEME_PAINTED && $TTHEME_SPEC != "$spec" ]] && __tt_active && __tt_wear "$TTHEME_SPEC" $worn
  return 0
}

__tt_fresh() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local -a at reply named
  local was=$TTHEME_STARTUP start="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" held=$TTHEME_PAINTED
  if ! zstat -F %s.%N -A at +mtime -- $TTHEME_HOME/shell/start.zsh 2>/dev/null; then
    [[ -e $TTHEME_HOME ]] || __tt_gone
    return 0
  fi
  if [[ $at[1] != "$TTHEME_PALETTES_AT" ]]; then
    __tt_specs_named
    named=($reply)
    __tt_palettes_load && { __tt_reconfig; __tt_respec $named; __tt_follow "$start" && { __tt_sync; __tt_followed }; __tt_reloaded ${${1:-behind}:#woke}; [[ -z $held ]] || __tt_hold "$start" }
    [[ -n $was && -z $TTHEME_STARTUP && -n $TTHEME_SPEC ]] && __tt_active && __tt_off_here
    TTHEME_APPEARANCE_AT=
  fi
  (( TTHEME_MODE_SYSTEM )) && __tt_appeared
  (( ! TTHEME_MODE_SYSTEM && ${TTHEME_OS_APPEARS[(Ie)$TTHEME_ADAPTER]:-0} )) && __tt_os_appeared
  (( TTHEME_LOOKS_SEEN )) || { TTHEME_LOOKS_SEEN=1; __tt_looks_sync && __tt_active && __tt_dir_sync }
  [[ ${TTHEME_PRESET:-default} == default ]] || __tt_preset_paths
  __tt_reconfig
  at=("")
  zstat -F %s.%N -A at +mtime -- $TTHEME_PINS_FILE 2>/dev/null
  [[ $at[1] == "$TTHEME_PINS_AT" ]] && return 0
  __tt_pins_load
  __tt_looks_sync
  __tt_active && __tt_dir_sync
}

__tt_held() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name
  reply=()
  for name in ${TTHEME_SETTINGS:|TTHEME_SETTINGS_SHARED}; do
    [[ -n ${(P)name-} ]] || continue
    [[ ${parameters[$name]} != *export* && ${+TTHEME_CONFIG_SET[$name]} == 1 && ${(P)name} == "${TTHEME_CONFIG_SET[$name]}" ]] && continue
    reply+=($name)
  done
}

__tt_reconfig() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name REPLY
  local -a held exported
  local -A was=()
  __tt_config_at
  [[ $REPLY == "$TTHEME_CONFIG_AT" ]] && return 1
  TTHEME_CONFIG_AT=$REPLY
  __tt_held
  held=($reply)
  for name in ${TTHEME_SETTINGS:|held}; do
    [[ ${parameters[$name]-} == *export* ]] && exported+=($name)
    was[$name]=${(P)name-}
    unset $name
  done
  __tt_config_source $held
  source $TTHEME_CODE/layer/defaults.zsh
  for name in $exported; do
    (( ${+parameters[$name]} )) && export $name
  done
  reply=()
  for name in ${(k)was}; do
    TTHEME_CONFIG_SET[$name]=${(P)name-}
    [[ ${(P)name-} == "${was[$name]}" ]] || reply+=($name)
  done
  return 0
}

__tt_prompt() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark prompt
  (( TTHEME_FRONT < 0 || ! TTHEME_RAN )) || TTHEME_FRONT=0
  [[ -n $TTHEME_SSH_SPEC ]] && __tt_ssh_back
  TTHEME_WAKE_OWED=0
  __tt_fresh
  if [[ -n $TTHEME_BEHIND ]] && __tt_swap; then
    __tt_prompt
    return 0
  fi
  __tt_portal_follow
  __tt_os_follow
  __tt_release
}

__tt_follow() {
  local -i took=0
  [[ -n $TTHEME_STARTUP && "$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" != "$1" && -z $TTHEME_PAINTED ]] || return 1
  __tt_active || return 1
  __tt_takes_default && { TTHEME_SPEC=${TTHEME_PALETTE[$TTHEME_STARTUP]} took=1 }
  __tt_pin_forget
  __tt_pins_load
  __tt_dir_sync
  (( took ))
}

__tt_hold() {
  [[ -n $TTHEME_STARTUP && -n $TTHEME_PAINTED && $TTHEME_SPEC == "${1#* }" && "$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" != "$1" ]] && (( ! TTHEME_TMUX )) && __tt_active && __tt_reverts && __tt_holds || return 0
  __tt_apply "$TTHEME_SPEC"
}

__tt_gone() {
  local bg=${TTHEME_SPEC%% *} hook
  TTHEME_SPEC=
  __tt_reload
  __tt_reset_reloaded $bg
  __tt_bye
  for hook in $TTHEME_HOOKS; do
    add-zsh-hook -d ${hook%%:*} ${hook#*:}
  done
  TTHEME_HOOKS=()
  (( $+functions[add-zle-hook-widget] )) && add-zle-hook-widget -d line-init __tt_line_init
  unfunction ttheme
}

__tt_off_here() {
  local bg=${TTHEME_SPEC%% *}
  TTHEME_SPEC=
  if __tt_shown "" $1 || [[ $1 == force ]]; then
    __tt_reload
  fi
  __tt_unshown force
  __tt_reset_reloaded $bg
}
