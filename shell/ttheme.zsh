(( ${+TTHEME_PRIOR} )) || typeset -ga TTHEME_PRIOR=(${(k)parameters[(I)TTHEME_*]})
typeset -ga TTHEME_KEPT=()
typeset -g TTHEME_CODE=${${(%):-%x}:A:h}
typeset -g TTHEME_HOME=${TTHEME_CODE:h:h} TTHEME_LAYER=${(M)${TTHEME_CODE:t}:#<->.<->.<->(|-canary.<->)} TTHEME_PALETTES_AT="" TTHEME_APPEARANCE_AT="" TTHEME_OS_AT=""
typeset -gi TTHEME_PALETTES_IN=0

__tt_mark() {
  emulate -L zsh
  (( $+EPOCHREALTIME )) || zmodload -F zsh/datetime p:EPOCHREALTIME
  (( $+sysparams )) || zmodload -F zsh/system p:sysparams
  [[ $TTHEME_TRACE == /* ]] || TTHEME_TRACE=${TTHEME_TRACE:a}
  local t=$'\t' n=$'\n' r=$'\r' at=zsh
  local -i deep=${#${(M)zsh_eval_context:#cmdsubst}}
  (( deep )) && at+=/$deep
  print -r -- "$EPOCHREALTIME$t$sysparams[pid]$t$sysparams[ppid]$t$at$t$1$t${${2-}//[$t$n$r]/ }" >> $TTHEME_TRACE
  return 0
} 2>/dev/null

[[ -z ${TTHEME_TRACE-} ]] || __tt_mark shell.start

zmodload -F zsh/stat b:zstat 2>/dev/null

typeset -gA TTHEME_SGR=(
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

typeset -gA TTHEME_MARKS=(
  gutter ▌ current ◆ focus ▶
  closed ▸ opened ▾ on ● off ○
  ok ✓ miss ✗ above ↑ below ↓
  update ⇡ auto ↻ remove × undo ↶
  star ★ link ⧉ search ⌕ linked ⇠
  contrast ◐ swatch ■ pictures ▣ queued ◌ spot . none – cut …
  needed !
)

typeset -gA TTHEME_KEYCAPS=(
  bksp ⌫ backspace ⌫
)
typeset -ga TTHEME_KEYMODS=(ctrl ⌃ alt ⌥ shift ⇧ cmd ⌘)

source "$TTHEME_CODE/layer/state.zsh" || return 1

if [[ -r $TTHEME_HOME/shell/start.zsh ]]; then
  __tt_palettes_load || {
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark cli.start sync
    node $TTHEME_HOME/current/ttheme.js sync </dev/null >/dev/null 2>&1
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark cli.end sync
    __tt_palettes_load any
  }
else
  print -u2 "ttheme: start.zsh not found, run \`npx ttheme@${TTHEME_CHANNEL:-latest} init\`"
  return 1
fi

typeset -g TTHEME_CONFIG TTHEME_CONFIG_BASE TTHEME_PINS_FILE TTHEME_DATA=${TTHEME_DATA:-${XDG_DATA_HOME:-$HOME/.local/share}/ttheme}
__tt_preset_paths

typeset -gA TTHEME_CONFIG_SET

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name
  for name in $TTHEME_SETTINGS; do
    if [[ -z ${(P)name-} ]]; then
      TTHEME_CONFIG_SET[$name]=""
    elif [[ ${+TTHEME_CONFIG_SET[$name]} == 1 && ${(P)name} != "${TTHEME_CONFIG_SET[$name]}" ]]; then
      unset "TTHEME_CONFIG_SET[$name]"
    fi
  done
}

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name
  local -a held=()
  for name in $TTHEME_SETTINGS; do
    [[ -n ${(P)name-} ]] && held+=($name)
  done
  __tt_config_source $held
}

typeset -g TTHEME_CONFIG_AT=""

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY
  __tt_config_at
  TTHEME_CONFIG_AT=$REPLY
}

typeset -g TTHEME_PINS_RAW="" TTHEME_PINS_AT=""
typeset -gA TTHEME_PINS=()
__tt_kept TTHEME_SPEC TTHEME_PIN TTHEME_PIN_SPEC TTHEME_BASE_SPEC TTHEME_BASE_BARE
typeset -g TTHEME_SSH_SPEC="" TTHEME_SSH_BACK="" TTHEME_SSH_BARE=""
typeset -g TTHEME_LOOKS_TRIED=""
typeset -gi TTHEME_LOOKS_SEEN=0

source "$TTHEME_CODE/layer/looks.zsh" || return 1

__tt_pins_load

source "$TTHEME_CODE/layer/defaults.zsh" || return 1

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local name
  for name in ${(k)TTHEME_CONFIG_SET}; do
    TTHEME_CONFIG_SET[$name]=${(P)name-}
  done
}

typeset -g TTHEME_STATE_DIR=${XDG_STATE_HOME:-$HOME/.local/state}/ttheme

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  (( $+functions[__tt_detect] )) || { typeset -g TTHEME_ADAPTER=unknown; return 0 }
  __tt_detect
  [[ $TTHEME_ADAPTER == unknown && -n $TMUX && $TERM_PROGRAM == tmux ]] || return 0
  local outer
  outer=$(tmux show-environment -g TERM_PROGRAM 2>/dev/null) && [[ $outer == TERM_PROGRAM=* ]] || outer=TERM_PROGRAM=
  TERM_PROGRAM=${outer#TERM_PROGRAM=} __tt_detect
  [[ $TTHEME_ADAPTER == unknown ]] || return 0
  outer=$(tmux display -p '#{client_termname}' 2>/dev/null) && [[ -n $outer ]] || return 0
  TTHEME_OUTER_TERM=$outer TERM_PROGRAM= __tt_detect
}

__tt_kept -i TTHEME_TMUX=0 TTHEME_MUXED=0

__tt_tmux() {
  [[ $(tmux if -t "$TMUX_PANE" -F '#{==:#{allow-passthrough},off}' 'set -p allow-passthrough on' \; set -sq focus-events on \; display -p '#{client_control_mode}' 2>/dev/null) == 1 ]] && return 0
  TTHEME_TMUX=1 TTHEME_SPEC=
}

__tt_active() {
  [[ -o interactive ]] || return 1
  (( ${#TTHEME_PALETTE} )) || return 1
  [[ -n $TTHEME_FORCE ]] || { [[ $TTHEME_ADAPTER != unknown ]] && __tt_paints }
}

__tt_kept TTHEME_HEARD TTHEME_APPEARANCE_SEEN
__tt_kept -i TTHEME_FRONT=-1
typeset -ga TTHEME_HOOKS=()
typeset -gi TTHEME_RECHECK=0 TTHEME_FOCUS=0 TTHEME_RAN=0 TTHEME_APPEARANCE=0 TTHEME_APPEARANCE_RESETS=0 TTHEME_APPEARANCE_ON=0 TTHEME_WAKE_OWED=0 TTHEME_OS_FOLLOWED=0

source "$TTHEME_CODE/layer/paint.zsh" || return 1

source "$TTHEME_CODE/adapters/_osc.zsh"

__tt_engine() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY row e=$'\e'
  (( $+functions[__tt_ambiguous] )) && [[ -z $TMUX$STY && -o interactive && -t 0 && -t 1 ]] || return 0
  __tt_ambiguous && __tt_ask $'\e[>0q\e[c' || return 0
  if [[ $REPLY == *${e}P\>\|* ]]; then
    REPLY=${${REPLY#*${e}P\>\|}%%[-\( +:${e}]*}
    row=${TTHEME_ENGINES[$REPLY]-}
    [[ -n $row ]] && __tt_clues $row || return 0
  elif [[ $REPLY == *${e}\[\?*c* ]] && __tt_mute; then
    row=$REPLY
  else
    return 0
  fi
  typeset -g TTHEME_ADAPTER=$row TTHEME_ASKED=$row
  return 0
}

__tt_engine
source "$TTHEME_CODE/adapters/_wired.zsh"
[[ -r $TTHEME_CODE/adapters/$TTHEME_ADAPTER.zsh ]] &&
  source "$TTHEME_CODE/adapters/$TTHEME_ADAPTER.zsh"

source "$TTHEME_CODE/layer/wear.zsh" || return 1

typeset -g TTHEME_RELEASE_AT=-
typeset -gi TTHEME_RELEASE_NEXT=0

source "$TTHEME_CODE/layer/release.zsh" || return 1

source "$TTHEME_CODE/layer/hooks.zsh" || return 1

source "$TTHEME_CODE/layer/ssh.zsh" || return 1

source "$TTHEME_CODE/layer/pins.zsh" || return 1

source "$TTHEME_CODE/layer/caps.zsh" || return 1

source "$TTHEME_CODE/layer/map.zsh" || return 1

source "$TTHEME_CODE/layer/verbs.zsh" || return 1

source "$TTHEME_CODE/preview.zsh" || return 1

__tt_enlist() {
  local dir=$TTHEME_STATE_DIR/shells
  zmodload -F zsh/files b:zf_mkdir b:zf_rm 2>/dev/null
  [[ -d $dir ]] || zf_mkdir -p $dir 2>/dev/null || return 0
  print -r -- $TTHEME_ADAPTER >| $dir/$$ 2>/dev/null
  __tt_arm zshexit __tt_bye
}

__tt_unread() {
  local -a reply
  zmodload -F zsh/zselect b:zselect 2>/dev/null || return 1
  zselect -t 0 -r 0 2>/dev/null
}

__tt_urged() {
  if (( $1 == 1 )) && ! __tt_unread; then
    __tt_woken
  else
    TTHEME_WAKE_OWED=1
  fi
}

if (( ! ${+functions[TRAPURG]} )); then
  TRAPURG() {
    emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
    __tt_urged ${#zsh_eval_context}
    return 0
  }
fi

__tt_woken() {
  local -a TTHEME_NOTES=()
  (( TTHEME_TMUX && TTHEME_FRONT != 1 )) && return 0
  __tt_poked
  (( ${#TTHEME_NOTES} )) || return 0
  zle && zle -I
  print -u2 -rl -- $TTHEME_NOTES
}

__tt_wake_due() {
  (( TTHEME_WAKE_OWED )) || return 0
  TTHEME_WAKE_OWED=0
  __tt_woken
}

__tt_bye() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  zf_rm -f -- $TTHEME_STATE_DIR/shells/$$ 2>/dev/null
  [[ -t 1 ]] && (( TTHEME_FOCUS || TTHEME_APPEARANCE_ON )) && __tt_preexec
  return 0
}

__tt_arm() {
  add-zsh-hook $1 $2
  TTHEME_HOOKS+=($1:$2)
}

__tt_stamp() {
  local -a at=("") pins=("")
  zstat -F %s.%N -A at +mtime -- $TTHEME_HOME/shell/start.zsh 2>/dev/null
  zstat -F %s.%N -A pins +mtime -- $TTHEME_PINS_FILE 2>/dev/null
  REPLY="$at[1] $pins[1]"
}

__tt_wake() {
  local f
  zmodload -F zsh/files b:zf_rm 2>/dev/null
  for f in $TTHEME_STATE_DIR/shells/<->(N); do
    (( ${f:t} == $$ )) && continue
    kill -URG ${f:t} 2>/dev/null || zf_rm -f -- $f 2>/dev/null
  done
  return 0
}

__tt_hook() {
  autoload -Uz add-zsh-hook add-zle-hook-widget
  __tt_enlist
  zle -N __tt_line_init
  add-zle-hook-widget line-init __tt_line_init
  __tt_arm chpwd __tt_chpwd
  __tt_arm precmd __tt_prompt
  if (( ! TTHEME_TMUX )); then
    __tt_arm preexec __tt_ran
    __tt_arm precmd __tt_unmux
  fi
  if __tt_follows_focus || (( TTHEME_TMUX )); then
    __tt_arm precmd __tt_precmd
    __tt_arm preexec __tt_preexec
    __tt_bind_focus
  else
    __tt_sync
  fi
  if __tt_reports_appearance; then
    __tt_bind_appearance
    __tt_arm preexec __tt_preexec
  fi
  __tt_follows_prompt && __tt_arm precmd __tt_prompted
  return 0
}

ttheme() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY was
  integer ret
  if __tt_behind; then
    __tt_swap
    case $? in
      0) ttheme "$@"; return ;;
      2) print -ru2 -- "ttheme: $REPLY is installed and this tab moves to it at its next prompt: run ttheme again then"; return 1 ;;
    esac
    print -ru2 -- "ttheme: $REPLY is installed. Open a new terminal to start using ttheme!"
    return 1
  fi
  __tt_stamp
  was=$REPLY
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark verb.start "$1"
  __tt_verb "$@"
  ret=$?
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark verb.end "$1 $ret"
  __tt_stamp
  [[ $REPLY == "$was" ]] || __tt_wake
  return $ret
}

__tt_verb() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  if (( $# > 1 && ${argv[2,-1][(I)(-h|--help)]} )); then
    __tt_verb_help $1
    return
  fi
  case $1 in
    -h|--help) __tt_help; return 0 ;;
    -v|--version) __tt_cli --version; return ;;
    help) __tt_verb_help $2; return ;;
    -*) __tt_unknown $1; return ;;
  esac
  if (( $# )) && [[ -z ${TTHEME_VERB_ABOUT[$1]} ]]; then
    __tt_unknown $1
    return
  fi
  __tt_fresh
  (( $+functions[ttheme] )) || { print -u2 "ttheme: uninstalled, \`npx ttheme@${TTHEME_CHANNEL:-latest} init\` sets it up again"; return 1 }
  if ! __tt_paints && (( ! $# || ${TTHEME_TAB_VERBS[(Ie)$1]} )); then
    __tt_unpainted && __tt_paints || return 1
  fi
  if (( ! $# )); then
    if [[ -t 0 && -t 1 ]]; then
      if (( ${#TTHEME_PALETTE} )); then
        __tt_preview hub
        __tt_release_notes
      else
        __tt_installs browse
      fi
    else
      (( ${#TTHEME_PALETTE} )) || { __tt_empty; return }
      __tt_menu
    fi
    return 0
  fi

  case $1 in
    add|update|marketplace|new|palette) __tt_installs "$@"; return ;;
    edit|check|share)
      local REPLY worn cell=""
      __tt_name_of "$TTHEME_SPEC"
      worn=${TTHEME_PALETTE[$REPLY]:+$REPLY}
      [[ $1 == share && -t 1 ]] && __tt_cell && cell=$REPLY
      TTHEME_WORN=$worn TTHEME_CELL=$cell __tt_installs "$@"
      return ;;
    on|off) __tt_switch "$@"; return ;;
    info) TTHEME_ZSH=$ZSH_VERSION __tt_cli "$@"; return ;;
  esac
  __tt_arity "$@" || return
  [[ $1 == config ]] && { __tt_config; return }
  [[ $1 == (system|light|dark) ]] && { __tt_mode $1; return }
  (( ${#TTHEME_PALETTE} )) || { __tt_empty; return }
  [[ $1 == preset ]] && { __tt_preset "${@:2}"; return }

  local REPLY
  case $1 in
    use)
      __tt_resolve "$2" || return 1
      [[ -t 1 ]] || { print -u2 "ttheme use: needs a terminal"; return 1 }
      __tt_wear "${TTHEME_PALETTE[$REPLY]}" "$REPLY" force
      __tt_announce ;;
    default)
      __tt_resolve "$2" || return 1
      __tt_keep "$REPLY" ;;
    pin)
      if [[ $2 == ssh:* ]]; then
        REPLY=ssh:${(L)2#ssh:}
        [[ $REPLY != ssh: ]] || { __tt_misuse pin "missing the host after ssh:"; return }
        [[ $REPLY != *@* ]] || { print -u2 -r -- "ttheme pin: an ssh pin names the host alone: ssh:${REPLY##*@}"; return 3 }
        __tt_ssh_ok $REPLY || { print -u2 -r -- "ttheme pin: not a host: ${2#ssh:} (letters, digits, . - : and the wildcards * ?)"; return 3 }
      elif [[ -n $2 ]]; then
        REPLY=$2
        [[ $REPLY == \~ || $REPLY == \~/* ]] && REPLY=$HOME${REPLY#\~}
        [[ -d $REPLY ]] || { print -u2 -r -- "ttheme pin: no such directory: $2"; return 1 }
        REPLY=${REPLY:a}
      fi
      [[ ${REPLY:-$PWD} != *[[:cntrl:]]* ]] || { print -u2 -r -- "ttheme pin: a directory with a control character in its name cannot be pinned"; return 3 }
      __tt_preview pin ${REPLY:+$REPLY} ;;
    unpin) __tt_unpin "${@:2}" ;;
    pins) __tt_pins_map ;;
  esac
}

if (( ${+functions[compdef]} )); then
  __tt_complete_names() {
    (( TTHEME_PALETTES_IN )) || __tt_palettes
    local n
    reply=()
    if [[ $PREFIX == *[/@]* ]]; then
      reply=($TTHEME_ORDER)
      return 0
    fi
    for n in $TTHEME_ORDER; do
      if [[ ${TTHEME_SHORT[${n##*/}]} == *' '* ]]; then
        reply+=($n)
      else
        reply+=(${n##*/})
      fi
    done
  }

  __tt_complete() {
    emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
    (( TTHEME_PALETTES_IN )) || __tt_palettes
    local -a reply
    if (( CURRENT == 2 )); then
      compadd -- $TTHEME_VERBS help
    elif [[ $words[2] == help && $CURRENT == 3 ]]; then
      compadd -- all $TTHEME_VERBS
    elif [[ $words[2] == (use|default|edit) && $CURRENT == 3 ]]; then
      __tt_complete_names
      compadd -- $reply
    elif [[ $words[2] == preset && $CURRENT == 3 ]]; then
      setopt localoptions extendedglob
      reply=(${XDG_CONFIG_HOME:-$HOME/.config}/ttheme/presets/[a-z0-9][a-z0-9_-](#c0,31)(N/:t))
      compadd -- default ${reply:#default}
    elif [[ $words[2] == share && $words[CURRENT-1] == --tone ]]; then
      compadd -- tuned original
    elif [[ $words[2] == (check|share) ]]; then
      local flag=--fix word prev=
      local -i named=0 flagged=0
      [[ $words[2] == share ]] && flag=--tone
      for word in $words[3,CURRENT-1]; do
        [[ $word == $flag(|=*) ]] && flagged=1
        [[ $word != -* && $prev != --tone ]] && named=1
        prev=$word
      done
      (( named )) || { __tt_complete_names; compadd -- $reply }
      (( flagged )) || compadd -- $flag
    elif [[ $words[2] == add && $words[CURRENT-1] == --in ]]; then
      _files -/
    elif [[ $words[2] == add ]]; then
      _files -g '*.toml'
      compadd -- --in
    elif [[ $words[2] == new && $words[CURRENT-1] == --from ]]; then
      __tt_complete_names
      compadd -- $reply
    elif [[ $words[2] == new && $words[CURRENT-1] == --in ]]; then
      _files -/
    elif [[ $words[2] == new ]]; then
      compadd -- --from --in
    elif [[ $words[2] == marketplace && $CURRENT == 3 ]]; then
      compadd -- add remove update init check
    elif [[ $words[2] == marketplace && $words[3] == init && $CURRENT -ge 4 ]]; then
      [[ $words[CURRENT-1] == --owner ]] || compadd -- --owner
      (( CURRENT == 4 )) && _files -/
    elif [[ $words[2] == palette && $CURRENT == 3 ]]; then
      compadd -- measure consensus make
    elif [[ $words[2] == palette && $words[CURRENT-1] == (--anchors|--in) ]]; then
      _files
    elif [[ $words[2] == palette ]]; then
      [[ $words[3] == measure && $CURRENT == 4 ]] && _files -g '*.(png|jpg|jpeg|webp)'
      compadd -- --json --preview --crop --quant --anchors --work --work-name --work-native --in --dry-run
    elif [[ $words[2] == marketplace && $words[3] == (add|init|check) && $CURRENT == 4 ]]; then
      _files -/
    elif [[ $words[2] == marketplace && $words[3] == remove && $CURRENT == 4 ]]; then
      compadd -- $TTHEME_MARKETPLACES
    elif [[ $words[2] == marketplace && $words[3] == update && $CURRENT -ge 4 ]]; then
      reply=($TTHEME_MARKETPLACES)
      compadd -- ${reply:|words}
    elif [[ $words[2] == (pin|unpin) && $CURRENT == 3 ]]; then
      reply=(${${(M)${(k)TTHEME_PINS}:#ssh:*}#ssh:})
      if compset -P 'ssh:'; then
        if [[ $words[2] == unpin ]]; then
          compadd -- $reply
        elif (( $+functions[_ssh_hosts] )); then
          _ssh_hosts
        fi
      else
        _files -/
        [[ $words[2] == pin || ${#reply} -gt 0 ]] && compadd -S '' -- ssh:
      fi
    fi
  }
  compdef __tt_complete ttheme
fi

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  if (( TTHEME_SWAPPING )); then
    if __tt_active; then
      local held=$TTHEME_PAINTED
      __tt_respec $TTHEME_SWAP_NAMED
      __tt_follow "$TTHEME_SWAP_START" && { __tt_sync; __tt_followed }
      __tt_reloaded behind
      [[ -z $held ]] || __tt_hold "$TTHEME_SWAP_START"
      [[ -n $TTHEME_SWAP_WAS && -z $TTHEME_STARTUP && -n $TTHEME_SPEC ]] && __tt_off_here
      [[ -n $TTHEME_OWED ]] && { TTHEME_OWED=""; __tt_owed }
      __tt_dir_sync
      __tt_hook
    fi
    __tt_sweep $TTHEME_SWAP_HOOKS
    return 0
  fi
  __tt_active || return 0
  [[ -n $TMUX ]] && __tt_tmux
  () {
    local REPLY
    if [[ -n $TTHEME_SPEC ]]; then
      :
    elif [[ $TTHEME_TAB_PALETTE == off || -z $TTHEME_STARTUP ]]; then
      [[ -n $TTHEME_HEARD ]] || __tt_listen
      if [[ -n $TTHEME_STARTUP ]] && __tt_start_bg; then
        if __tt_wearing $REPLY; then
          TTHEME_SPEC=$REPLY
        elif __tt_stale $REPLY; then
          TTHEME_SPEC=$REPLY
          __tt_apply "$TTHEME_SPEC"
        fi
      fi
    else
      __tt_next
      TTHEME_SPEC=$REPLY
      __tt_apply "$TTHEME_SPEC"
    fi
    __tt_dir_sync
  }
  __tt_hook
  __tt_announce
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark shell.ready
}
