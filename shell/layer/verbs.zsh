__tt_keep() {
  local note was="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" followed=""
  note=$(__tt_cli default "$1") || return 1
  [[ -r $TTHEME_HOME/shell/start.zsh ]] && __tt_palettes_load && __tt_reloaded
  __tt_hold "$was"
  __tt_follow "$was" && followed=1 && [[ -n $TTHEME_PAINTED ]] && __tt_reloaded
  __tt_worn_shown $2
  __tt_reload
  [[ -z $followed ]] || __tt_followed
  if __tt_color; then
    printf "${TTHEME_SGR[dim]}%s${TTHEME_SGR[reset]}\n" "${(@f)note}"
  else
    print -r -- "$note"
  fi
}

__tt_order() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if [[ $TTHEME_SORT == cast ]]; then
    reply=($TTHEME_ORDER)
  else
    reply=($TTHEME_ABC)
  fi
}

__tt_work_of() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local w=${TTHEME_SUBJECT[$1]%%/*}
  REPLY=${w:+${TTHEME_WORK_NAME[$w]:-$w}}
}

__tt_shelf() {
  if (( ! TTHEME_PALETTES_IN )) && [[ -n $1 && $1 == "$TTHEME_STARTUP" ]]; then
    REPLY=$TTHEME_STARTUP_SHELF
    return 0
  fi
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  REPLY=${TTHEME_SHELF[$1]:-${1%%/*}}
}

__tt_label() {
  if (( ! TTHEME_PALETTES_IN )) && [[ -n $1 && $1 == "$TTHEME_STARTUP" ]]; then
    REPLY=$TTHEME_STARTUP_LABEL
    return 0
  fi
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  REPLY=${TTHEME_LABEL[${1%:*}]:-${1%:*}}
  [[ $1 == *:* ]] && REPLY+=" (${${1##*:}/_/ })"
  return 0
}

__tt_menu() {
  local k REPLY
  local -a reply
  __tt_order
  for k in $reply; do
    __tt_shelf $k
    printf '%s\t%s\n' "$k" "$REPLY"
  done
}

__tt_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local text=$TTHEME_HELP
  [[ $1 == all ]] && text=$TTHEME_HELP_ALL
  __tt_color && text=$TTHEME_HELP_HEAD$'\n'${text#*$'\n'}
  print -r -- $text
}

__tt_usage() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  print -r -- "Usage: ttheme ${${:-$1 $TTHEME_VERB_ARGS[$1]}% }"$'\n\n'"$TTHEME_VERB_ABOUT[$1]"
}

__tt_verb_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if [[ -z $1 || $1 == (all|help) ]]; then
    __tt_help $1
  elif (( ${TTHEME_SHELL_VERBS[(Ie)$1]} )); then
    __tt_usage $1
  elif [[ -n ${TTHEME_VERB_ABOUT[$1]} ]]; then
    __tt_cli $1 --help
  else
    __tt_unknown $1
  fi
}

__tt_unknown() {
  if [[ $1 == (init|uninstall) ]]; then
    print -u2 -r -- "ttheme: $1 runs through npx: \`npx ttheme@${TTHEME_CHANNEL:-latest} $1\`"
  else
    print -u2 -r -- "ttheme: unknown ${${1:#-*}:+command}${${(M)1:#-*}:+option} '$1', see \`ttheme help\`"
  fi
  return 3
}

__tt_misuse() {
  print -u2 -r -- "ttheme $1: $2"$'\n'
  __tt_usage $1 >&2
  return 3
}

__tt_arity() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local verb=$1
  shift
  local -a want=(${=TTHEME_VERB_ARGS[$verb]})
  local least=${#${(M)want:#\<*}} most=${#want}
  (( ${#${(M)want:#*...*}} )) && most=$#
  (( $# >= least )) || { __tt_misuse $verb "missing $want[$# + 1]"; return }
  (( $# <= most )) || { __tt_misuse $verb "too many arguments: ${argv[most + 1, -1]}"; return }
}

__tt_cli() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local k
  local -a pass=(${TTHEME_ASKED:+TTHEME_ADAPTER=$TTHEME_ASKED})
  [[ -n $HTTPS_PROXY$HTTP_PROXY$https_proxy$http_proxy ]] && pass+=(NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1)
  for k in $TTHEME_SETTINGS; do
    (( $+parameters[$k] )) && pass+=("$k=${(P)k}")
  done
  __tt_cli_env "$@"
  [[ -n ${TTHEME_TRACE-} ]] || { env $pass node $TTHEME_HOME/current/ttheme.js "$@"; return }
  local -i rc=0
  __tt_mark cli.start "$1"
  env $pass node $TTHEME_HOME/current/ttheme.js "$@" || rc=$?
  __tt_mark cli.end "$1 $rc"
  return $rc
}

__tt_installs() {
  local was="$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" hand="" name=""
  local -i rc
  [[ $1 == (edit|new) ]] && hand=$TTHEME_STATE_DIR/apply.$$
  TTHEME_APPLY=$hand __tt_cli "$@"
  rc=$?
  if [[ -n $hand && -r $hand ]]; then
    name=$(<$hand)
    rm -f -- $hand
  fi
  (( rc )) && return rc
  [[ $1 == share ]] && return 0
  __tt_installs_done "$was"
  [[ -n $name && $name != *[[:cntrl:]]* && -n ${TTHEME_PALETTE[$name]} && -t 1 ]] && __tt_paints || return 0
  __tt_wear "${TTHEME_PALETTE[$name]}" "$name" force
  __tt_announce
}

__tt_installs_done() {
  [[ -r $TTHEME_HOME/shell/start.zsh ]] || return 0
  local was=$TTHEME_PALETTES_AT followed=""
  local -a reply
  __tt_specs_named
  if __tt_palettes_load && [[ $TTHEME_PALETTES_AT != "$was" ]]; then
    __tt_respec $reply
    __tt_reloaded
  fi
  [[ "$TTHEME_STARTUP ${TTHEME_PALETTE[$TTHEME_STARTUP]}" == "$1" ]] && return 0
  __tt_hold "$1"
  __tt_follow "$1" && followed=1 && [[ -n $TTHEME_PAINTED ]] && __tt_reloaded
  __tt_worn_shown
  __tt_reload
  [[ -z $followed ]] || __tt_followed
  return 0
}

__tt_switch() {
  __tt_cli "$@" || return
  [[ $1 == off ]] && __tt_unpictured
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

__tt_config() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local blur sticker tab tint mode pics template=$TTHEME_CONFIG_TEMPLATE
  [[ $TTHEME_CONFIG == "$TTHEME_CONFIG_BASE" ]] || template=$TTHEME_PRESET_TEMPLATE
  if [[ ! -e $TTHEME_CONFIG ]]; then
    mkdir -p ${TTHEME_CONFIG:h} || return 1
    __tt_put $TTHEME_CONFIG "$template"
  fi
  blur=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG_BLUR:='*}
  sticker=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG_STICKER:='*}
  tab=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_TAB_PALETTE:='*}
  tint=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_TAB_COLOR:='*}
  mode=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_MODE:='*}
  pics=${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG:='*}
  ${=${VISUAL:-${EDITOR:-vi}}} $TTHEME_CONFIG || return
  [[ ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG_BLUR:='*} == "$blur" && ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG_STICKER:='*} == "$sticker" ]] || __tt_redraw
  if [[ ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_BG:='*} != "$pics" ]]; then
    __tt_cli sync && __tt_reload && (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER
  elif [[ ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_TAB_PALETTE:='*} != "$tab" || ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_TAB_COLOR:='*} != "$tint" ]]; then
    __tt_cli sync && __tt_reload
  fi
  if [[ ${(M)${(@f)"$(<$TTHEME_CONFIG)"}:#': ${TTHEME_MODE:='*} != "$mode" ]]; then
    __tt_resync here
    print -r -- "Open tabs take the new mode, and every tab the other settings at its next prompt ($TTHEME_CONFIG)"
    return 0
  fi
  print -r -- "Every tab takes the settings at its next prompt ($TTHEME_CONFIG)"
}

__tt_mode() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local want=$1
  local -a lines=()
  if (( ! ${TTHEME_MODE_SETTINGS[(Ie)$want]} )); then
    print -u2 -r -- "ttheme: $want needs a wired terminal that reports the system's appearance, or on Linux the desktop portal (here: ${(j:, :)TTHEME_MODE_SETTINGS})"
    return 1
  fi
  [[ -r $TTHEME_CONFIG ]] && lines=("${(@f)$(<$TTHEME_CONFIG)}")
  if [[ -n ${(M)lines:#": \${TTHEME_MODE:=$want}"} ]] || [[ $want == dark && -z ${(M)lines:#': ${TTHEME_MODE:='*} ]]; then
    print -r -- "Every palette already shows in its $want mode"
    return 0
  fi
  __tt_config_write TTHEME_MODE $want || { print -u2 -r -- "ttheme: could not write $TTHEME_CONFIG"; return 1 }
  TTHEME_MODE=$want
  __tt_resync here || return 1
  print -r -- "Open tabs take the $want mode, and so do new ones ($TTHEME_CONFIG)"
}

__tt_preset() {
  local was=$TTHEME_STARTUP
  if (( ! $# )); then
    if [[ -t 0 && -t 1 ]]; then
      __tt_paints || { __tt_unpainted && __tt_paints } || return 1
      __tt_preview hub "" config
    else
      __tt_cli preset
    fi
    return
  fi
  __tt_cli preset "$@" || return
  __tt_preset_done "$was"
}

__tt_preset_done() {
  __tt_reload
  __tt_fresh here
  [[ -z $1 && -n $TTHEME_STARTUP ]] && __tt_active && __tt_resume
  (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER
  return 0
}

__tt_resync() {
  local store=$TTHEME_DATA/backgrounds/images.json
  local -a was=("") now=("")
  zstat -F %s.%N -A was +mtime -- $store 2>/dev/null
  __tt_cli sync || return 1
  __tt_reload
  [[ $1 == here ]] && __tt_fresh here
  zstat -F %s.%N -A now +mtime -- $store 2>/dev/null
  [[ $now[1] == "$was[1]" ]] || { (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER }
  return 0
}

__tt_redraw() {
  local out
  out=$(__tt_cli redraw 2>&1) || { [[ -n $out ]] && print -ru2 -- "$out"; return 1 }
  [[ -n $out ]] || return 0
  print -r -- "$out"
  __tt_reload
  (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER
  return 0
}

__tt_config_line() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  REPLY=": \${$1:=$2}"
  [[ -n ${(M)${(@f)TTHEME_CONFIG_TEMPLATE}:#"# $REPLY"} ]] && REPLY="# $REPLY"
}

__tt_config_write() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name value
  local -a base=() own=()
  for name value in "$@"; do
    if [[ $TTHEME_CONFIG != "$TTHEME_CONFIG_BASE" ]] && (( ${TTHEME_SETTINGS_PRESET[(Ie)$name]} )); then
      own+=("$name" "$value")
    else
      base+=("$name" "$value")
    fi
  done
  (( ! ${#base} )) || __tt_config_put $TTHEME_CONFIG_BASE "$TTHEME_CONFIG_TEMPLATE" "${base[@]}" || return 1
  (( ! ${#own} )) || __tt_config_put $TTHEME_CONFIG "$TTHEME_PRESET_TEMPLATE" "${own[@]}"
}

__tt_config_put() {
  local file=$1 template=$2 line name doc
  shift 2
  local -a out=()
  local -A want=("$@")
  local -i i
  if [[ ! -e $file ]]; then
    mkdir -p ${file:h} 2>/dev/null || return 1
    __tt_put $file "$template" 2>/dev/null || return 1
  fi
  [[ -r $file && -w $file ]] || return 1
  for line in "${(@f)$(<$file)}"; do
    for name in ${(k)want}; do
      [[ $line == (|\#)(| )': ${'${name}[:=}]* ]] || continue
      __tt_config_line $name ${want[$name]}
      line=$REPLY
      unset "want[$name]"
      break
    done
    out+=("$line")
  done
  for (( i = 1; i < $#; i += 2 )); do
    name=${@[i]}
    (( ${+want[$name]} )) || continue
    doc=""
    for line in "${(@f)template}"; do
      [[ $line == (|'# ')": \${$name:="* ]] && break
      doc=$line
    done
    __tt_config_line $name ${want[$name]}
    out+=("" "$doc" "$REPLY")
  done
  __tt_put $file "${out[@]}" 2>/dev/null
}

__tt_resolve() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local name=$1
  local -a m=(${=TTHEME_SHORT[$name]})
  if [[ -n ${TTHEME_PALETTE[$name]} ]]; then
    REPLY=$name
    return 0
  elif (( ${#m} == 1 )) && [[ -n ${TTHEME_PALETTE[$m[1]]} ]]; then
    REPLY=$m[1]
    return 0
  elif (( ${#m} > 1 )); then
    print -u2 -r -- "ttheme: $name is ${(j:, :)m} (name the one you mean)"
  elif m=(${(o)${(M)${(k)TTHEME_PALETTE}:#*$name*}}) && (( ${#m} )); then
    print -u2 -r -- "ttheme: unknown palette '$name', did you mean: ${(j:, :)m[1,3]}?"
  else
    print -u2 -r -- "ttheme: unknown palette '$name', run \`ttheme\` to list palettes"
  fi
  return 1
}

__tt_next() {
  local f=$TTHEME_STATE_DIR/.rotation idx=0
  [[ -d $TTHEME_STATE_DIR ]] || mkdir -p $TTHEME_STATE_DIR 2>/dev/null
  [[ -r $f ]] && idx=$(<$f)
  [[ $idx == <-> ]] || idx=0
  (( idx = idx % ${#TTHEME_ORDER} + 1 ))
  print -r -- $idx > $f 2>/dev/null
  REPLY=${TTHEME_PALETTE[$TTHEME_ORDER[idx]]}
}
