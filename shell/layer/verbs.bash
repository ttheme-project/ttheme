__tt_startup_look() { REPLY="$TTHEME_STARTUP ${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}"; }

__tt_keep() {
  local REPLY note was line
  __tt_startup_look
  was=$REPLY
  note=$(__tt_cli default "$1") || return 1
  [[ -r $TTHEME_HOME/shell/start.zsh ]] && __tt_palettes_load && __tt_reloaded
  __tt_hold "$was"
  __tt_follow "$was" && [[ -n ${TTHEME_PAINTED-} ]] && __tt_reloaded
  __tt_worn_shown "${2-}"
  __tt_reload
  if __tt_color; then
    while IFS= read -r line; do printf '%s\n' "${TTHEME_SGR[dim]}$line${TTHEME_SGR[reset]}"; done <<< "$note"
  else
    printf '%s\n' "$note"
  fi
}

__tt_order() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if [[ $TTHEME_SORT == cast ]]; then
    reply=("${TTHEME_ORDER[@]}")
  else
    reply=("${TTHEME_ABC[@]}")
  fi
}

__tt_work_of() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local work=${TTHEME_SUBJECT[${1:--}]-}
  work=${work%%/*}
  REPLY=''
  [[ -z $work ]] || REPLY=${TTHEME_WORK_NAME[$work]:-$work}
}

__tt_shelf() {
  if (( ! TTHEME_PALETTES_IN )) && [[ -n $1 && $1 == "$TTHEME_STARTUP" ]]; then
    REPLY=$TTHEME_STARTUP_SHELF
    return 0
  fi
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  REPLY=${TTHEME_SHELF[${1:--}]:-${1%%/*}}
}

__tt_label() {
  if (( ! TTHEME_PALETTES_IN )) && [[ -n $1 && $1 == "$TTHEME_STARTUP" ]]; then
    REPLY=$TTHEME_STARTUP_LABEL
    return 0
  fi
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name=${1%:*} look=${1##*:}
  REPLY=${TTHEME_LABEL[${name:--}]:-$name}
  [[ $1 != *:* ]] || REPLY+=" (${look/_/ })"
  return 0
}

__tt_menu() {
  local name REPLY
  local -a reply
  __tt_order
  for name in "${reply[@]}"; do
    __tt_shelf "$name"
    printf '%s\t%s\n' "$name" "$REPLY"
  done
}

__tt_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local text=$TTHEME_HELP
  [[ ${1-} != all ]] || text=$TTHEME_HELP_ALL
  ! __tt_color || text=$TTHEME_HELP_HEAD$'\n'${text#*$'\n'}
  printf '%s\n' "$text"
}

__tt_usage() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local use="$1 ${TTHEME_VERB_ARGS[$1]-}"
  printf '%s\n' "Usage: ttheme ${use% }" '' "${TTHEME_VERB_ABOUT[$1]-}"
}

__tt_verb_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if [[ -z ${1-} || $1 == @(all|help) ]]; then
    __tt_help "${1-}"
  elif __tt_in "$1" "${TTHEME_SHELL_VERBS[@]}"; then
    __tt_usage "$1"
  elif [[ -n ${TTHEME_VERB_ABOUT[$1]-} ]]; then
    __tt_cli "$1" --help
  else
    __tt_unknown "$1"
  fi
}

__tt_unknown() {
  local kind=command
  [[ $1 != -* ]] || kind=option
  if [[ $1 == @(init|uninstall) ]]; then
    printf '%s\n' "ttheme: $1 runs through npx: \`npx ttheme@${TTHEME_CHANNEL:-latest} $1\`" >&2
  else
    printf '%s\n' "ttheme: unknown $kind '$1', see \`ttheme help\`" >&2
  fi
  return 3
}

__tt_misuse() {
  printf '%s\n' "ttheme $1: $2" '' >&2
  __tt_usage "$1" >&2
  return 3
}

__tt_arity() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local verb=$1 one
  shift
  local -a want=(${TTHEME_VERB_ARGS[$verb]-})
  local -i least=0 most=${#want[@]}
  for one in "${want[@]}"; do
    [[ $one != \<* ]] || least+=1
    [[ $one != *...* ]] || most=$#
  done
  (( $# >= least )) || { __tt_misuse "$verb" "missing ${want[$#]}"; return $?; }
  (( $# <= most )) || { __tt_misuse "$verb" "too many arguments: ${*:most + 1}"; return $?; }
}

__tt_cli() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name
  local -a pass=()
  [[ -z ${TTHEME_ASKED-} ]] || pass+=("TTHEME_ADAPTER=$TTHEME_ASKED")
  [[ -z ${HTTPS_PROXY-}${HTTP_PROXY-}${https_proxy-}${http_proxy-} ]] || pass+=(NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1)
  for name in "${TTHEME_SETTINGS[@]}"; do
    [[ ! -v $name ]] || pass+=("$name=${!name}")
  done
  __tt_cli_env "$@"
  [[ -n ${TTHEME_TRACE-} ]] || { env "${pass[@]}" node "$TTHEME_HOME/current/ttheme.js" "$@"; return $?; }
  local -i status=0
  __tt_mark cli.start "$1"
  env "${pass[@]}" node "$TTHEME_HOME/current/ttheme.js" "$@" || status=$?
  __tt_mark cli.end "$1 $status"
  return $status
}

__tt_installs() {
  local REPLY was hand='' name=''
  local -i status
  __tt_startup_look
  was=$REPLY
  [[ $1 != @(edit|new) ]] || hand=$TTHEME_STATE_DIR/apply.$$
  TTHEME_APPLY=$hand __tt_cli "$@"
  status=$?
  if [[ -n $hand && -r $hand ]]; then
    __tt_read "$hand"
    name=$REPLY
    rm -f -- "$hand"
  fi
  (( ! status )) || return $status
  [[ $1 != share ]] || return 0
  __tt_installs_done "$was"
  [[ -n $name && $name != *[[:cntrl:]]* && -n ${TTHEME_PALETTE[$name]-} && -t 1 ]] && __tt_paints || return 0
  __tt_wear "${TTHEME_PALETTE[$name]}" "$name" force
  __tt_announce
}

__tt_installs_done() {
  local REPLY was=$TTHEME_PALETTES_AT
  local -a reply
  [[ -r $TTHEME_HOME/shell/start.zsh ]] || return 0
  __tt_specs_named
  if __tt_palettes_load && [[ $TTHEME_PALETTES_AT != "$was" ]]; then
    __tt_respec "${reply[@]}"
    __tt_reloaded
  fi
  __tt_startup_look
  [[ $REPLY != "$1" ]] || return 0
  __tt_hold "$1"
  __tt_follow "$1" && [[ -n ${TTHEME_PAINTED-} ]] && __tt_reloaded
  __tt_worn_shown
  __tt_reload
  return 0
}

__tt_switch() {
  __tt_cli "$@" || return $?
  [[ $1 != off ]] || __tt_unpictured
  [[ -r $TTHEME_HOME/shell/start.zsh ]] && __tt_palettes_load && __tt_reloaded
  if ! __tt_active; then
    __tt_reload
    return 0
  fi
  if [[ $1 == off ]]; then
    __tt_off_here force
  elif [[ -n $TTHEME_STARTUP ]]; then
    __tt_resume
  fi
}

__tt_config_held() {
  local line held=''
  while IFS= read -r line || [[ -n $line ]]; do
    [[ $line != ": \${$1:="* ]] || held+=" $line"
  done < "$TTHEME_CONFIG"
  REPLY=$held
}

__tt_config() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY name template=$TTHEME_CONFIG_TEMPLATE
  local -A was=() moved=()
  [[ $TTHEME_CONFIG == "$TTHEME_CONFIG_BASE" ]] || template=$TTHEME_PRESET_TEMPLATE
  if [[ ! -e $TTHEME_CONFIG ]]; then
    mkdir -p "${TTHEME_CONFIG%/*}" || return 1
    __tt_put "$TTHEME_CONFIG" "$template"
  fi
  for name in TTHEME_BG_BLUR TTHEME_BG_STICKER TTHEME_TAB_PALETTE TTHEME_TAB_COLOR TTHEME_MODE TTHEME_BG; do
    __tt_config_held "$name"
    was[$name]=$REPLY
  done
  ${VISUAL:-${EDITOR:-vi}} "$TTHEME_CONFIG" || return $?
  for name in "${!was[@]}"; do
    __tt_config_held "$name"
    [[ $REPLY == "${was[$name]}" ]] || moved[$name]=1
  done
  [[ -z ${moved[TTHEME_BG_BLUR]-}${moved[TTHEME_BG_STICKER]-} ]] || __tt_redraw
  if [[ -n ${moved[TTHEME_BG]-} ]]; then
    __tt_cli sync && __tt_reload && __tt_defined __tt_bg_refresh && __tt_bg_refresh "${TTHEME_ORDER[@]}"
  elif [[ -n ${moved[TTHEME_TAB_PALETTE]-}${moved[TTHEME_TAB_COLOR]-} ]]; then
    __tt_cli sync && __tt_reload
  fi
  if [[ -n ${moved[TTHEME_MODE]-} ]]; then
    __tt_resync here
    printf '%s\n' 'Open tabs take the new mode, and every tab the other settings at its next prompt'
    return 0
  fi
  printf '%s\n' 'Every tab takes the settings at its next prompt'
}

__tt_mode() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local REPLY want=$1 line set='' settings=''
  if ! __tt_in "$want" "${TTHEME_MODE_SETTINGS[@]}"; then
    printf -v settings ', %s' "${TTHEME_MODE_SETTINGS[@]}"
    printf '%s\n' "ttheme: $want needs a wired terminal that reports the system's appearance, or on Linux the desktop portal (here: ${settings#, })" >&2
    return 1
  fi
  if [[ -r $TTHEME_CONFIG ]]; then
    while IFS= read -r line || [[ -n $line ]]; do
      [[ $line != ": \${TTHEME_MODE:=$want}" ]] || set=same
      [[ $line != ': ${TTHEME_MODE:='* ]] || set=${set:-other}
    done < "$TTHEME_CONFIG"
  fi
  if [[ $set == same || ( $want == dark && -z $set ) ]]; then
    printf '%s\n' "Every palette already shows in its $want mode"
    return 0
  fi
  __tt_config_write TTHEME_MODE "$want" || { printf '%s\n' "ttheme: could not write $TTHEME_CONFIG" >&2; return 1; }
  TTHEME_MODE=$want
  __tt_resync here || return 1
  printf '%s\n' "Open tabs take the $want mode, and so do new ones"
}

__tt_preset() {
  local was=$TTHEME_STARTUP
  if (( ! $# )); then
    if [[ -t 0 && -t 1 ]]; then
      __tt_paints || { __tt_unpainted && __tt_paints; } || return 1
      __tt_preview hub '' config
    else
      __tt_cli preset
    fi
    return $?
  fi
  __tt_cli preset "$@" || return $?
  __tt_preset_done "$was"
}

__tt_preset_done() {
  __tt_reload
  __tt_fresh here
  [[ -z ${1-} && -n $TTHEME_STARTUP ]] && __tt_active && __tt_resume
  ! __tt_defined __tt_bg_refresh || __tt_bg_refresh "${TTHEME_ORDER[@]}"
  return 0
}

__tt_resync() {
  local store=$TTHEME_DATA/backgrounds/images.json before='' mark moved=''
  [[ ! -e $store ]] || before=1
  exec {mark}<<< ''
  __tt_cli sync || { exec {mark}<&-; return 1; }
  [[ -e $store && ( -z $before || $store -nt /dev/fd/$mark ) || ( ! -e $store && -n $before ) ]] && moved=1
  exec {mark}<&-
  __tt_reload
  [[ ${1-} != here ]] || __tt_fresh here
  [[ -z $moved ]] || ! __tt_defined __tt_bg_refresh || __tt_bg_refresh "${TTHEME_ORDER[@]}"
  return 0
}

__tt_redraw() {
  local out
  out=$(__tt_cli redraw 2>&1) || { [[ -z $out ]] || printf '%s\n' "$out" >&2; return 1; }
  [[ -n $out ]] || return 0
  printf '%s\n' "$out"
  __tt_reload
  ! __tt_defined __tt_bg_refresh || __tt_bg_refresh "${TTHEME_ORDER[@]}"
  return 0
}

__tt_config_line() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  REPLY=": \${$1:=$2}"
  [[ $'\n'$TTHEME_CONFIG_TEMPLATE$'\n' != *$'\n'"# $REPLY"$'\n'* ]] || REPLY="# $REPLY"
}

__tt_config_write() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a base=() own=()
  while (( $# )); do
    if [[ $TTHEME_CONFIG != "$TTHEME_CONFIG_BASE" ]] && __tt_in "$1" "${TTHEME_SETTINGS_PRESET[@]}"; then
      own+=("$1" "$2")
    else
      base+=("$1" "$2")
    fi
    shift 2
  done
  (( ! ${#base[@]} )) || __tt_config_put "$TTHEME_CONFIG_BASE" "$TTHEME_CONFIG_TEMPLATE" "${base[@]}" || return 1
  (( ! ${#own[@]} )) || __tt_config_put "$TTHEME_CONFIG" "$TTHEME_PRESET_TEMPLATE" "${own[@]}"
}

__tt_config_put() {
  local REPLY file=$1 template=$2 line name doc
  shift 2
  local -a out=() names=() lines
  local -A want=()
  while (( $# )); do
    names+=("$1") want[$1]=$2
    shift 2
  done
  if [[ ! -e $file ]]; then
    mkdir -p "${file%/*}" 2> /dev/null || return 1
    __tt_put "$file" "$template" 2> /dev/null || return 1
  fi
  [[ -r $file && -w $file ]] || return 1
  __tt_read "$file"
  mapfile -t lines <<< "$REPLY"
  for line in "${lines[@]}"; do
    for name in "${!want[@]}"; do
      [[ $line == ?(\#)?( )": \${$name"[:=}]* ]] || continue
      __tt_config_line "$name" "${want[$name]}"
      line=$REPLY
      unset "want[$name]"
      break
    done
    out+=("$line")
  done
  mapfile -t lines <<< "$template"
  for name in "${names[@]}"; do
    [[ -n ${want[$name]+set} ]] || continue
    doc=''
    for line in "${lines[@]}"; do
      [[ $line != ?(\# )": \${$name:="* ]] || break
      doc=$line
    done
    __tt_config_line "$name" "${want[$name]}"
    out+=('' "$doc" "$REPLY")
  done
  __tt_put "$file" "${out[@]}" 2> /dev/null
}

__tt_resolve() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name=$1 one list=''
  local -a named=(${TTHEME_SHORT[${name:--}]-}) reply=()
  if [[ -n ${TTHEME_PALETTE[${name:--}]-} ]]; then
    REPLY=$name
    return 0
  elif (( ${#named[@]} == 1 )) && [[ -n ${TTHEME_PALETTE[${named[0]}]-} ]]; then
    REPLY=${named[0]}
    return 0
  elif (( ${#named[@]} > 1 )); then
    printf -v list ', %s' "${named[@]}"
    printf '%s\n' "ttheme: $name is ${list#, } (name the one you mean)" >&2
    return 1
  fi
  for one in "${!TTHEME_PALETTE[@]}"; do
    [[ $one != *"$name"* ]] || reply+=("$one")
  done
  if (( ${#reply[@]} )); then
    __tt_sorted
    printf -v list ', %s' "${reply[@]:0:3}"
    printf '%s\n' "ttheme: unknown palette '$name', did you mean: ${list#, }?" >&2
  else
    printf '%s\n' "ttheme: unknown palette '$name', run \`ttheme\` to list palettes" >&2
  fi
  return 1
}

__tt_next() {
  local file=$TTHEME_STATE_DIR/.rotation
  [[ -d $TTHEME_STATE_DIR ]] || mkdir -p "$TTHEME_STATE_DIR" 2> /dev/null
  __tt_read "$file"
  [[ $REPLY == +([0-9]) ]] || REPLY=0
  REPLY=$(( 10#$REPLY % ${#TTHEME_ORDER[@]} ))
  printf '%s\n' "$(( REPLY + 1 ))" 2> /dev/null >| "$file"
  REPLY=${TTHEME_PALETTE[${TTHEME_ORDER[REPLY]}]-}
}
