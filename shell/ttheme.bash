declare -p TTHEME_PRIOR > /dev/null 2>&1 || declare -ga TTHEME_PRIOR=("${!TTHEME_@}")
declare -ga TTHEME_KEPT=()
declare -g TTHEME_CODE=${BASH_SOURCE[0]%/*}

source "$TTHEME_CODE/layer/state.bash" || return 1

__tt_mark() {
  local IFS=$' \t\n' at=bash parent=$PPID detail=${2-}
  [[ $TTHEME_TRACE == /* ]] || TTHEME_TRACE=$PWD/$TTHEME_TRACE
  (( ! BASH_SUBSHELL )) || { at+=/$BASH_SUBSHELL; parent=$$; }
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$EPOCHREALTIME" "$BASHPID" "$parent" "$at" "$1" "${detail//[$'\t\n\r']/ }" >> "$TTHEME_TRACE"
  return 0
} 2> /dev/null

[[ -z ${TTHEME_TRACE-} ]] || __tt_mark shell.start

declare -gA TTHEME_SGR=(
  reset $'\e[0m' /fg $'\e[39m' /bg $'\e[49m' /ink $'\e[39;49m'
  dim $'\e[2m' /dim $'\e[22m'
  bold $'\e[1m' /bold $'\e[22m'
  under $'\e[4m' /under $'\e[24m'
  reverse $'\e[7m' /reverse $'\e[27m'
  strike $'\e[9m' /strike $'\e[29m'
  accent $'\e[36m' /accent $'\e[39m'
  pill $'\e[7;1;36m' /pill $'\e[22;27;39m'
  chip $'\e[100;1m' /chip $'\e[22;49m'
  track $'\e[100;2m' /track $'\e[22;49m'
  hot $'\e[100;1;4m' /hot $'\e[22;24;49m'
  danger $'\e[7;1;31m' /danger $'\e[22;27;39m'
  alert $'\e[7;1;33m' /alert $'\e[22;27;39m'
  good $'\e[7;1;32m' /good $'\e[22;27;39m'
  match $'\e[1;4;36m' /match $'\e[22;24;39m'
  ok $'\e[32m' /ok $'\e[39m'
  warn $'\e[33m' /warn $'\e[39m'
  error $'\e[31m' /error $'\e[39m'
  fg0 $'\e[30m' fg1 $'\e[31m' fg2 $'\e[32m' fg3 $'\e[33m' fg4 $'\e[34m' fg5 $'\e[35m' fg6 $'\e[36m' fg7 $'\e[37m'
)

declare -gA TTHEME_MARKS=(
  gutter ▌ current ◆ focus ▶
  closed ▸ opened ▾ on ● off ○
  ok ✓ miss ✗ above ↑ below ↓
  update ⇡ auto ↻ remove × undo ↶
  star ★ link ⧉ search ⌕ linked ⇠
  contrast ◐ swatch ■ pictures ▣ queued ◌ spot . none – cut …
  needed !
)

declare -gA TTHEME_KEYCAPS=(
  bksp ⌫ backspace ⌫
)
declare -ga TTHEME_KEYMODS=(ctrl ⌃ alt ⌥ shift ⇧ cmd ⌘)

__tt_place() {
  local dir
  for dir in "${TTHEME_CODE%/*}"/versions/*; do
    [[ ! $dir -ef $TTHEME_CODE ]] || TTHEME_CODE=$dir
  done
  declare -g TTHEME_HOME=${TTHEME_CODE%/*} TTHEME_LAYER='' TTHEME_PALETTES_AT='' TTHEME_APPEARANCE_AT=''
  declare -gi TTHEME_PALETTES_IN=0
  TTHEME_HOME=${TTHEME_HOME%/*}
  ! __tt_versioned "${TTHEME_CODE##*/}" || TTHEME_LAYER=${TTHEME_CODE##*/}
  declare -g TTHEME_DATA=${TTHEME_DATA:-${XDG_DATA_HOME:-$HOME/.local/share}/ttheme} TTHEME_STATE_DIR=${XDG_STATE_HOME:-$HOME/.local/state}/ttheme
}

__tt_tables() {
  if [[ ! -r $TTHEME_HOME/shell/start.zsh ]]; then
    printf '%s\n' "ttheme: start.zsh not found, run \`npx ttheme@${TTHEME_CHANNEL:-latest} init\`" >&2
    return 1
  fi
  __tt_palettes_load && return 0
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark cli.start sync
  node "$TTHEME_HOME/current/ttheme.js" sync < /dev/null > /dev/null 2>&1
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark cli.end sync
  __tt_palettes_load any
}

__tt_settings() {
  local REPLY name
  local -a held=()
  declare -gA TTHEME_CONFIG_SET
  __tt_preset_paths
  for name in "${TTHEME_SETTINGS[@]}"; do
    if [[ -z ${!name-} ]]; then
      TTHEME_CONFIG_SET[$name]=''
    else
      [[ ! -v TTHEME_CONFIG_SET[$name] || ${!name} == "${TTHEME_CONFIG_SET[$name]}" ]] || unset "TTHEME_CONFIG_SET[$name]"
      held+=("$name")
    fi
  done
  __tt_config_source "${held[@]}"
  __tt_config_at
  TTHEME_CONFIG_AT=$REPLY
}

__tt_locate() {
  local outer
  __tt_detect
  [[ $TTHEME_ADAPTER == unknown && -n ${TMUX-} && ${TERM_PROGRAM-} == tmux ]] || return 0
  outer=$(tmux show-environment -g TERM_PROGRAM 2> /dev/null) && [[ $outer == TERM_PROGRAM=* ]] || outer=TERM_PROGRAM=
  TERM_PROGRAM=${outer#TERM_PROGRAM=} __tt_detect
  [[ $TTHEME_ADAPTER == unknown ]] || return 0
  outer=$(tmux display -p '#{client_termname}' 2> /dev/null) && [[ -n $outer ]] || return 0
  TTHEME_OUTER_TERM=$outer TERM_PROGRAM='' __tt_detect
}

__tt_tmux() {
  [[ $(tmux if -t "$TMUX_PANE" -F '#{==:#{allow-passthrough},off}' 'set -p allow-passthrough on' \; set -sq focus-events on \; display -p '#{client_control_mode}' 2> /dev/null) != 1 ]] || return 0
  TTHEME_TMUX=1 TTHEME_SPEC=''
}

__tt_active() {
  [[ $- == *i* ]] && (( ${#TTHEME_PALETTE[@]} )) || return 1
  [[ -n ${TTHEME_FORCE-} ]] || { [[ $TTHEME_ADAPTER != unknown ]] && __tt_paints; }
}

__tt_engine() {
  local REPLY row
  [[ -z ${TMUX-}${STY-} && $- == *i* && -t 0 && -t 1 ]] || return 0
  __tt_ambiguous && __tt_ask $'\e[>0q\e[c' steady || return 0
  if [[ $REPLY == *$'\eP>|'* ]]; then
    REPLY=${REPLY#*$'\eP>|'}
    REPLY=${REPLY%%[-( +:$'\e']*}
    row=${TTHEME_ENGINES[${REPLY:--}]-}
    [[ -n $row ]] && __tt_clues "$row" || return 0
  elif [[ $REPLY == *$'\e[?'*c* ]] && __tt_mute; then
    row=$REPLY
  else
    return 0
  fi
  declare -g TTHEME_ADAPTER=$row TTHEME_ASKED=$row
}

__tt_stamp() {
  local at
  __tt_table_at
  at=$REPLY
  __tt_read "$TTHEME_PINS_FILE"
  REPLY="$at $REPLY"
}

__tt_enlist() {
  local dir=$TTHEME_STATE_DIR/shells
  [[ -d $dir ]] || mkdir -p "$dir" 2> /dev/null || return 0
  printf '%s\n' "$TTHEME_ADAPTER" 2> /dev/null >| "$dir/$$.winch"
  __tt_arm WINCH __tt_urged
}

__tt_urged() {
  [[ ! -v READLINE_LINE || -z ${TERM-} ]] || TERM=$TERM
  if (( ${#FUNCNAME[@]} == 1 && ! TTHEME_RAN )) && ! read -r -t 0 < /dev/tty; then
    __tt_calm __tt_event __tt_woken
  else
    TTHEME_WAKE_OWED=1
  fi
}

__tt_woken() {
  local TTHEME_NOTING=1
  TTHEME_WAKE_OWED=0
  (( TTHEME_TMUX && TTHEME_FRONT != 1 )) || __tt_poked
}

__tt_wake_due() { (( ! TTHEME_WAKE_OWED )) || __tt_woken; }

__tt_event() {
  "$@"
  __tt_defined ttheme || return 0
  __tt_wake_due
  [[ -z $TTHEME_TYPED && ${#TTHEME_NOTES[@]} == 0 ]] || __tt_typed now
}

__tt_wake() {
  local file pid signal
  for file in "$TTHEME_STATE_DIR"/shells/*; do
    pid=${file##*/} signal=URG
    [[ $pid != *.winch ]] || pid=${pid%.winch} signal=WINCH
    [[ $pid == +([0-9]) && $pid != "$$" ]] || continue
    kill -"$signal" "$pid" 2> /dev/null || rm -f -- "$file" 2> /dev/null
  done
  return 0
}

__tt_precmd() {
  local status=$?
  __tt_calm __tt_prompts
  return $status
}

__tt_prompts() {
  [[ $PWD == "$TTHEME_PWD" ]] || __tt_chpwd
  __tt_prompt
  __tt_defined ttheme || return 0
  __tt_unreplay
  (( TTHEME_TMUX )) || __tt_unmux
  (( ! TTHEME_FOCUS )) || __tt_sync
  ! __tt_follows_prompt || __tt_prompted
  __tt_line_init
  __tt_rehook
  [[ ${#TTHEME_PINS[@]} == 0 && $- == *h* ]] || TTHEME_TRAPPING=1
}

__tt_rehook() {
  local hook
  for hook in "${TTHEME_HOOKS[@]}"; do
    __tt_in "$hook" "${PROMPT_COMMAND[@]}" "${USER_PROMPT_COMMAND[@]}" || PROMPT_COMMAND+=("$hook")
  done
  [[ ${PS0-} == *"$TTHEME_PS0"* ]] || PS0=${PS0-}$TTHEME_PS0
}

__tt_unhook() {
  local hook i
  for hook; do
    for i in "${!PROMPT_COMMAND[@]}"; do
      [[ ${PROMPT_COMMAND[i]} != "$hook" ]] || unset "PROMPT_COMMAND[i]"
    done
  done
  [[ "${PROMPT_COMMAND[*]-}" == *__tt_precmd* ]] || PS0=${PS0//"$TTHEME_PS0"} PS1=${PS1//"$TTHEME_PS1"}
}

__tt_bye() {
  trap '' HUP
  rm -f -- "$TTHEME_STATE_DIR/shells/$$.winch" 2> /dev/null
  [[ -t 1 ]] && __tt_preexec
  return 0
}

__tt_aside() {
  REPLY="for TTHEME_ASIDE in \"\${__bp_inside_preexec+\$((__bp_inside_preexec$2=1))}\"; do $1; done; [[ -z \$TTHEME_ASIDE ]] || (( __bp_inside_preexec-- ))"
}

__tt_arm() {
  local IFS=$'\n' text REPLY
  local -a reply had=()
  __tt_capture trap -p "$1"
  text="${reply[*]}"
  [[ $text != *"$2"* ]] || return 0
  [[ -z $text || $text == 'trap -- - '* ]] || eval "had=(${text#trap -- })"
  __tt_aside "[[ -z \${TTHEME_HOOKS+x} ]] || $2 \"\$_\"" +
  trap -- "${had[0]-}${had[0]:+$'\n'}$REPLY" "$1"
}

__tt_hook() {
  local REPLY hook trapped='trap -p DEBUG >| /dev/fd/9; mapfile -t TTHEME_TRAPPED <&9; __tt_trap; } 9<<< x'
  (( TTHEME_PIPES )) || trapped='mapfile -t TTHEME_TRAPPED < <(trap -p DEBUG); __tt_trap; }'
  TTHEME_HOOKS=()
  for hook in __tt_precmd "[[ -z \${TTHEME_TRAPPING-} ]] || { $trapped"; do
    __tt_aside "$hook" ''
    TTHEME_HOOKS+=("$REPLY")
  done
  TTHEME_PWD=$PWD
  if __tt_follows_focus || (( TTHEME_TMUX )); then
    __tt_bind_focus
  else
    __tt_sync
  fi
  ! __tt_reports_appearance || __tt_bind_appearance
  __tt_rehook
  __tt_enlist
  __tt_arm EXIT __tt_bye
}

ttheme() { __tt_calm __tt_command "$@"; }

__tt_command() {
  local REPLY='' was
  local -i status
  if __tt_behind; then
    __tt_swap
    case $? in
      0) ttheme "$@"; return $? ;;
      2) printf '%s\n' "ttheme: $REPLY is installed and this tab moves to it at its next prompt: run ttheme again then" >&2; return 1 ;;
    esac
    printf '%s\n' "ttheme: $REPLY is installed. Open a new terminal to start using ttheme!" >&2
    return 1
  fi
  __tt_stamp
  was=$REPLY
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark verb.start "${1-}"
  __tt_verb "$@"
  status=$?
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark verb.end "${1-} $status"
  __tt_stamp
  [[ $REPLY == "$was" ]] || __tt_wake
  return $status
}

__tt_verb() {
  local REPLY='' worn
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if (( $# > 1 )) && { __tt_in -h "${@:2}" || __tt_in --help "${@:2}"; }; then
    __tt_verb_help "$1"
    return $?
  fi
  case ${1-} in
    -h | --help) __tt_help; return 0 ;;
    -v | --version) __tt_cli --version; return $? ;;
    help) __tt_verb_help "${2-}"; return $? ;;
    -*) __tt_unknown "$1"; return $? ;;
  esac
  if (( $# )) && [[ -z ${TTHEME_VERB_ABOUT[${1:--}]-} ]]; then
    __tt_unknown "$1"
    return $?
  fi
  __tt_fresh
  __tt_defined ttheme || { printf '%s\n' "ttheme: uninstalled, \`npx ttheme@${TTHEME_CHANNEL:-latest} init\` sets it up again" >&2; return 1; }
  if ! __tt_paints && { (( ! $# )) || __tt_in "$1" "${TTHEME_TAB_VERBS[@]}"; }; then
    __tt_unpainted && __tt_paints || return 1
  fi
  if (( ! $# )); then
    if [[ -t 0 && -t 1 ]]; then
      if (( ${#TTHEME_PALETTE[@]} )); then
        __tt_preview hub
        __tt_release_notes
      else
        __tt_installs browse
      fi
    else
      (( ${#TTHEME_PALETTE[@]} )) || { __tt_empty; return $?; }
      __tt_menu
    fi
    return 0
  fi

  case $1 in
    add | update | marketplace | new | palette) __tt_installs "$@"; return $? ;;
    edit | check | share)
      __tt_name_of "$TTHEME_SPEC"
      worn=${TTHEME_PALETTE[$REPLY]:+$REPLY}
      TTHEME_WORN=$worn __tt_installs "$@"
      return $? ;;
    on | off) __tt_switch "$@"; return $? ;;
    info) TTHEME_BASH=$BASH_VERSION __tt_cli "$@"; return $? ;;
  esac
  __tt_arity "$@" || return $?
  case $1 in
    config) __tt_config; return $? ;;
    system | light | dark) __tt_mode "$1"; return $? ;;
  esac
  (( ${#TTHEME_PALETTE[@]} )) || { __tt_empty; return $?; }
  REPLY=''
  case $1 in
    preset) __tt_preset "${@:2}" ;;
    use)
      __tt_resolve "$2" || return 1
      [[ -t 1 ]] || { printf '%s\n' 'ttheme use: needs a terminal' >&2; return 1; }
      __tt_wear "${TTHEME_PALETTE[$REPLY]}" "$REPLY" force
      __tt_announce ;;
    default)
      __tt_resolve "$2" || return 1
      __tt_keep "$REPLY" ;;
    pin)
      if [[ ${2-} == ssh:* ]]; then
        REPLY=${2,,}
        [[ $REPLY != ssh: ]] || { __tt_misuse pin 'missing the host after ssh:'; return $?; }
        [[ $REPLY != *@* ]] || { printf '%s\n' "ttheme pin: an ssh pin names the host alone: ssh:${REPLY##*@}" >&2; return 3; }
        __tt_ssh_ok "$REPLY" || { printf '%s\n' "ttheme pin: not a host: ${2#ssh:} (letters, digits, . - : and the wildcards * ?)" >&2; return 3; }
      elif [[ -n ${2-} ]]; then
        REPLY=$2
        [[ $REPLY != @(\~|\~/*) ]] || REPLY=$HOME${REPLY#\~}
        [[ -d $REPLY ]] || { printf '%s\n' "ttheme pin: no such directory: $2" >&2; return 1; }
        __tt_absolute "$REPLY"
      fi
      [[ ${REPLY:-$PWD} != *[[:cntrl:]]* ]] || { printf '%s\n' 'ttheme pin: a directory with a control character in its name cannot be pinned' >&2; return 3; }
      __tt_preview pin ${REPLY:+"$REPLY"} ;;
    unpin) __tt_unpin "${@:2}" ;;
    pins) __tt_pins_map ;;
  esac
}

__tt_offer() {
  local one
  for one; do
    [[ $one != "$cur"* ]] || COMPREPLY+=("${one:${#cur} - ${#part}}")
  done
}

__tt_offer_files() {
  local -a found
  mapfile -t found < <(compgen "$@" -- "$part")
  compopt -o filenames 2> /dev/null
  COMPREPLY+=("${found[@]}")
}

__tt_complete_names() {
  local name
  local -a short
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  reply=("${TTHEME_ORDER[@]}")
  [[ $cur != *[/@]* ]] || return 0
  reply=()
  for name in "${TTHEME_ORDER[@]}"; do
    short=(${TTHEME_SHORT[${name##*/}]-})
    if (( ${#short[@]} > 1 )); then reply+=("$name"); else reply+=("${name##*/}"); fi
  done
}

__tt_completed() {
  local line=${COMP_LINE:0:COMP_POINT} part=$2 cur prev word flag before key
  local -i at named=0 flagged=0
  local -a words reply=()
  COMPREPLY=()
  cur=${line##*[[:space:]]}
  set -f
  words=($line)
  set +f
  [[ -n $cur ]] || words+=('')
  at=$(( ${#words[@]} - 1 )) prev=${words[-2]}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if (( at == 1 )); then
    __tt_offer "${TTHEME_VERBS[@]}" help
    return 0
  fi
  case ${words[1]} in
    help) (( at != 2 )) || __tt_offer all "${TTHEME_VERBS[@]}" ;;
    use | default | edit) (( at != 2 )) || { __tt_complete_names; __tt_offer "${reply[@]}"; } ;;
    preset)
      if (( at == 2 )); then
        for word in "${XDG_CONFIG_HOME:-$HOME/.config}"/ttheme/presets/*/; do
          word=${word%/} word=${word##*/}
          [[ ! $word =~ ^[a-z0-9][a-z0-9_-]{0,31}$ || $word == default ]] || reply+=("$word")
        done
        __tt_offer default "${reply[@]}"
      fi ;;
    check | share)
      flag=--fix before=''
      [[ ${words[1]} != share ]] || flag=--tone
      if [[ ${words[1]} == share && $prev == --tone ]]; then
        __tt_offer tuned original
        return 0
      fi
      for word in "${words[@]:2:at - 2}"; do
        [[ $word != @("$flag"|"$flag"=*) ]] || flagged=1
        [[ $word == -* || $before == --tone ]] || named=1
        before=$word
      done
      (( named )) || { __tt_complete_names; __tt_offer "${reply[@]}"; }
      (( flagged )) || __tt_offer "$flag" ;;
    add)
      if [[ $prev == --in ]]; then
        __tt_offer_files -d
      else
        __tt_offer_files -f -X '!*.toml'
        __tt_offer_files -d
        __tt_offer --in
      fi ;;
    new)
      case $prev in
        --from) __tt_complete_names; __tt_offer "${reply[@]}" ;;
        --in) __tt_offer_files -d ;;
        *) __tt_offer --from --in ;;
      esac ;;
    marketplace)
      if (( at == 2 )); then
        __tt_offer add remove update init check
      elif [[ ${words[2]} == init && at -ge 3 ]]; then
        [[ $prev == --owner ]] || __tt_offer --owner
        (( at != 3 )) || __tt_offer_files -d
      elif [[ ${words[2]} == @(add|check) && at -eq 3 ]]; then
        __tt_offer_files -d
      elif [[ ${words[2]} == remove && at -eq 3 ]]; then
        __tt_offer "${TTHEME_MARKETPLACES[@]}"
      elif [[ ${words[2]} == update ]]; then
        for word in "${TTHEME_MARKETPLACES[@]}"; do
          __tt_in "$word" "${words[@]}" || reply+=("$word")
        done
        __tt_offer "${reply[@]}"
      fi ;;
    palette)
      if (( at == 2 )); then
        __tt_offer measure consensus make
      elif [[ $prev == @(--anchors|--in) ]]; then
        __tt_offer_files -f
      else
        [[ ${words[2]} != measure || at -ne 3 ]] || { __tt_offer_files -f -X '!*.@(png|jpg|jpeg|webp)'; __tt_offer_files -d; }
        __tt_offer --json --preview --crop --quant --anchors --work --work-name --work-native --in --dry-run
      fi ;;
    pin | unpin)
      (( at == 2 )) || return 0
      for key in "${!TTHEME_PINS[@]}"; do
        [[ $key != ssh:* ]] || reply+=("$key")
      done
      if [[ $cur == ssh:* ]]; then
        if [[ ${words[1]} == unpin ]]; then
          __tt_offer "${reply[@]}"
        elif __tt_defined _known_hosts_real; then
          _known_hosts_real -- "$part"
        fi
      else
        __tt_offer_files -d
        [[ ${words[1]} != pin && ${#reply[@]} -eq 0 ]] || { compopt -o nospace; __tt_offer ssh:; }
      fi ;;
  esac
  return 0
}

__tt_complete() { __tt_calm __tt_completed "$@"; }

__tt_swapped() {
  local held=${TTHEME_PAINTED-}
  __tt_active || return 0
  __tt_respec "${TTHEME_SWAP_NAMED[@]}"
  __tt_follow "$TTHEME_SWAP_START" && __tt_sync
  __tt_reloaded behind
  [[ -z $held ]] || __tt_hold "$TTHEME_SWAP_START"
  [[ -n $TTHEME_SWAP_WAS && -z $TTHEME_STARTUP && -n $TTHEME_SPEC ]] && __tt_off_here
  [[ -z $TTHEME_OWED ]] || { TTHEME_OWED=''; __tt_owed; }
  __tt_dir_sync
  __tt_hook
}

__tt_started() {
  local REPLY bg
  __tt_active || return 0
  [[ -z ${TMUX-} ]] || __tt_tmux
  if [[ -z $TTHEME_SPEC ]]; then
    if [[ $TTHEME_TAB_PALETTE == off || -z $TTHEME_STARTUP ]]; then
      [[ -n $TTHEME_HEARD ]] || __tt_listen
      if [[ -n $TTHEME_STARTUP ]] && __tt_start_bg; then
        bg=$REPLY
        if __tt_wearing "$bg"; then
          TTHEME_SPEC=$REPLY
        elif __tt_stale "$bg"; then
          TTHEME_SPEC=$REPLY
          __tt_apply "$TTHEME_SPEC"
        fi
      fi
    else
      __tt_next
      TTHEME_SPEC=$REPLY
      __tt_apply "$TTHEME_SPEC"
    fi
  fi
  __tt_dir_sync
  __tt_hook
  __tt_greet
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark shell.ready
}

__tt_load() {
  local name
  __tt_place
  __tt_tables || return 1
  __tt_settings

  declare -g TTHEME_PINS_RAW='' TTHEME_PINS_AT='' TTHEME_SSH_SPEC='' TTHEME_SSH_BACK='' TTHEME_SSH_BARE='' TTHEME_LOOKS_TRIED=''
  declare -g TTHEME_RELEASE_AT=- TTHEME_LOOKED='' TTHEME_LOOKED_SPEC='' TTHEME_HUSH='' TTHEME_PWD='' TTHEME_TRAPPING=''
  declare -g TTHEME_PS0='${TTHEME_PS0:$((TTHEME_RAN=1)):0}${TTHEME_HUSH-}' TTHEME_PS1='${TTHEME_DRAWN-${TTHEME_LINE-}}${TTHEME_DRAWN=}' TTHEME_LINE='' TTHEME_OPENING=''
  declare -gA TTHEME_PINS=()
  declare -ga TTHEME_HOOKS=() TTHEME_BOUND=() TTHEME_TRAPPED=() TTHEME_NOTES=()
  declare -gi TTHEME_LOOKS_SEEN=0 TTHEME_RECHECK=0 TTHEME_FOCUS=0 TTHEME_RAN=0 TTHEME_MUXED=0 TTHEME_APPEARANCE=0 TTHEME_APPEARANCE_RESETS=0 TTHEME_APPEARANCE_ON=0 TTHEME_WAKE_OWED=0
  declare -gi TTHEME_RELEASE_NEXT=0 TTHEME_PORTAL_NEXT=0 TTHEME_REPORTING=0
  __tt_kept TTHEME_SPEC TTHEME_PIN TTHEME_PIN_SPEC TTHEME_BASE_SPEC TTHEME_BASE_BARE TTHEME_HEARD TTHEME_APPEARANCE_SEEN
  __tt_kept -i TTHEME_TMUX=0 TTHEME_FRONT=-1

  source "$TTHEME_CODE/adapters/_wired.bash" || return 1
  source "$TTHEME_CODE/layer/looks.bash" || return 1
  __tt_pins_load
  source "$TTHEME_CODE/layer/defaults.bash" || return 1
  for name in "${!TTHEME_CONFIG_SET[@]}"; do TTHEME_CONFIG_SET[$name]=${!name-}; done
  __tt_locate

  source "$TTHEME_CODE/layer/paint.bash" || return 1
  source "$TTHEME_CODE/adapters/_osc.bash" || return 1
  __tt_engine
  [[ ! -r $TTHEME_CODE/adapters/$TTHEME_ADAPTER.bash ]] || source "$TTHEME_CODE/adapters/$TTHEME_ADAPTER.bash"
  source "$TTHEME_CODE/layer/wear.bash" || return 1
  source "$TTHEME_CODE/layer/release.bash" || return 1
  source "$TTHEME_CODE/layer/hooks.bash" || return 1
  source "$TTHEME_CODE/layer/ssh.bash" || return 1
  source "$TTHEME_CODE/layer/pins.bash" || return 1
  source "$TTHEME_CODE/layer/caps.bash" || return 1
  source "$TTHEME_CODE/layer/map.bash" || return 1
  source "$TTHEME_CODE/layer/verbs.bash" || return 1
  __tt_preview() { unset -f __tt_preview; source "$TTHEME_CODE/preview.bash" && __tt_preview "$@"; }
  [[ $- != *i* ]] || complete -F __tt_complete ttheme

  if (( ${TTHEME_SWAPPING-0} )); then
    __tt_swapped
    __tt_sweep "${TTHEME_SWAP_HOOKS[@]}"
  else
    __tt_started
  fi
  return 0
}

__tt_calm __tt_load
