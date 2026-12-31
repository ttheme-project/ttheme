__tt_out() {
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark osc.write
  if (( TTHEME_TMUX )); then
    local e=$'\e'
    printf '\ePtmux;%s\e\\' "${1//"$e"/"$e$e"}"
  else
    printf '%s' "$1"
  fi
}

__tt_osc_colors() {
  local -a p=($1)
  local i colors
  if [[ ${p[0]} == - ]]; then
    REPLY=$'\e]111\e\\'
  else
    REPLY=$'\e]11;'${p[0]}$'\e\\'
  fi
  REPLY+=$'\e]10;'${p[1]}$'\e\\\e]12;'${p[2]}$'\e\\\e]17;'${p[3]}$'\e\\'
  for i in {0..15}; do REPLY+=$'\e]4;'$i';'${p[i + 4]}$'\e\\'; done
  colors=$REPLY
  __tt_more_colors "${p[0]}" "${p[1]}" "${p[2]}"
  REPLY=$colors$REPLY
}

__tt_more_colors() {
  local more=$'\e]19;'$2$'\e\\'
  if [[ $1 == - ]]; then
    more+=$'\e]21;cursor_text\e\\'
  else
    more+=$'\e]21;cursor_text='$1$'\e\\'
  fi
  __tt_tab_color "$3"
  REPLY=$more$REPLY
}

__tt_more_resets() {
  local more=$'\e]119\e\\\e]21;cursor_text\e\\'
  __tt_tab_reset
  REPLY=$more$REPLY
}

__tt_tab_color() { REPLY=''; }

__tt_tab_reset() { REPLY=''; }

__tt_osc_apply() {
  local -a p=($1)
  (( ${#p[@]} >= 20 )) || return 1
  local REPLY

  __tt_worn "$1"
  __tt_osc_colors "$1"
  __tt_out "$REPLY"
  export TTHEME_PAINTED=1
  (( ! TTHEME_TMUX )) || tmux set -q @ttheme_bg "${p[0]}" 2> /dev/null
  return 0
}

__tt_reset_landed() { :; }

__tt_osc_reset() {
  local REPLY
  __tt_worn ''
  __tt_more_resets
  __tt_out $'\e]104\e\\\e]110\e\\\e]111\e\\\e]112\e\\\e]117\e\\'"$REPLY"
  __tt_reset_landed
  unset TTHEME_PAINTED
  (( ! TTHEME_TMUX )) || tmux set -qu @ttheme_bg 2> /dev/null
  return 0
}

__tt_repaint() {
  if [[ -n $TTHEME_SPEC ]]; then
    __tt_apply "$TTHEME_SPEC"
  else
    __tt_osc_reset
  fi
}

__tt_apply() { __tt_osc_apply "$@"; }

__tt_wear() {
  local REPLY=${2-} name
  [[ -n $REPLY ]] || __tt_look_of "$1"
  name=$REPLY
  TTHEME_SPEC=$1
  __tt_apply "$1"
  __tt_known "$name" && __tt_shown "$name" "${3-}" && __tt_reload
}

__tt_pv_paint() { __tt_apply "$1" && painted=$1; }

__tt_pv_claim() { :; }

__tt_pv_forget() { :; }

__tt_pv_behind_wait() { :; }

__tt_shown() { return 1; }

__tt_unworn() { return 1; }

__tt_unshown() { :; }

__tt_reloaded() { :; }

__tt_nap() {
  local _
  {
    IFS= read -r _ <&9
    IFS= read -r -t "$1" _ <&9
  } 9<<< '' 2> /dev/null 8> /dev/fd/9
  (( $? > 128 )) || sleep "$1"
}

__tt_await_reset() {
  local REPLY i
  for (( i = 0; i < $1; i++ )); do
    __tt_query_bg && [[ ${REPLY,,} == "${TTHEME_SPEC%% *}" ]] || break
    __tt_nap 0.05
  done
}

__tt_poked() { __tt_fresh woke; }

__tt_worn() { :; }

__tt_blurred() { :; }

__tt_keepable() { return 1; }

__tt_paints() { return 0; }

__tt_unpainted() { :; }

__tt_reverts() { ! __tt_in "$TTHEME_ADAPTER" "${TTHEME_PROFILES[@]}"; }

__tt_holds() { ! __tt_in "$TTHEME_ADAPTER" "${TTHEME_UNHELD[@]}"; }

__tt_follows_focus() { __tt_in "$TTHEME_ADAPTER" "${TTHEME_FOCUSES[@]}"; }

__tt_reports_appearance() { (( ! TTHEME_TMUX )) && __tt_in "$TTHEME_ADAPTER" "${TTHEME_LISTENS[@]}"; }

__tt_appearance_resets() { __tt_in "$TTHEME_ADAPTER" "${TTHEME_SWITCH_RESETS[@]}"; }

__tt_appearance_of() {
  ! __tt_in "$TTHEME_ADAPTER" "${TTHEME_LISTENS[@]}" || __tt_in "$TTHEME_ADAPTER" "${TTHEME_APPEARS[@]}" || return 1
  REPLY=$1
}

__tt_takes_default() { return 0; }

__tt_follows_prompt() { return 1; }

__tt_ssh_wrapped() { return 1; }

__tt_greet() { __tt_announce; }

__tt_greeted() { :; }

__tt_trap() { __tt_trap_add; }

__tt_prompted() { :; }

__tt_cli_env() { :; }

__tt_links() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  __tt_in "$TTHEME_ADAPTER" "${TTHEME_LINKS[@]}"
}

__tt_pv_bg_open() { :; }

__tt_pv_bg_back() { :; }

__tt_pv_bg_show() { :; }

__tt_pv_bg_busy() { return 1; }

__tt_pv_bg_poll() { return 1; }

__tt_pv_bg_adjust() { :; }

__tt_pv_bg_state() { REPLY=''; return 1; }

__tt_pv_bg_tuned() { return 1; }

__tt_pv_bg_findable() { return 1; }

__tt_pv_bg_find() { return 1; }

__tt_pv_bg_images() { REPLY=1; }

__tt_pv_tune_open() { :; }

__tt_pv_bg_pick() { :; }

__tt_pv_bg_drop() { :; }

__tt_pv_bg_panel() { :; }

__tt_pv_bg_strip() { :; }

__tt_pv_bg_strip_off() { :; }

__tt_pv_bg_orbit() { :; }

__tt_pv_bg_close() { :; }

__tt_pv_bg_lost() { :; }

__tt_pv_bg_reset() { :; }

__tt_bg_hide() { :; }

__tt_pv_bg_save() { :; }

__tt_kept TTHEME_TYPED TTHEME_OWED
__tt_kept -i TTHEME_HANDED=0
declare -gi TTHEME_RAW=0
declare -g TTHEME_AHEAD=''

__tt_b64() {
  local t=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/ out='' i n
  local -a b=("$@")
  for (( i = 0; i < ${#b[@]}; i += 3 )); do
    n=$(( (b[i] << 16) | (${b[i + 1]:-0} << 8) | ${b[i + 2]:-0} ))
    out+=${t:(n >> 18) & 63:1}${t:(n >> 12) & 63:1}
    if (( i + 1 < ${#b[@]} )); then out+=${t:(n >> 6) & 63:1}; else out+='='; fi
    if (( i + 2 < ${#b[@]} )); then out+=${t:n & 63:1}; else out+='='; fi
  done
  REPLY=$out
}

__tt_b64s() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_b64s "$@"; return $?; }
  local s=$1 i n
  local -a b=()
  for (( i = 0; i < ${#s}; i++ )); do
    printf -v n %d "'${s:i:1}"
    b+=($(( n & 255 )))
  done
  __tt_b64 "${b[@]}"
}

__tt_char() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_char "$@"; return $?; }
  local part wait=$1
  REPLY=''
  while IFS= read -r -s -N 1 -t "$wait" part || [[ -n $part ]]; do
    REPLY+=$part wait=0.05
    [[ $REPLY == @([$'\xc2'-$'\xdf']|[$'\xe0'-$'\xef']?(?)|[$'\xf0'-$'\xf4']?(?)?(?)) ]] || return 0
  done
  [[ -n $REPLY ]]
}

__tt_pending() { (( TTHEME_HANDED )) || { read -r -t 0 < /dev/tty; } 2> /dev/null; }

__tt_waiting() {
  local part='' half=$'\e(\\[[0-?]*[ -/]*|[]P_^X][^\a\e]*\e?)?$'
  IFS= read -r -s -d '' -t 0.001 part
  heard+=$part
  while [[ $heard =~ $half ]]; do
    IFS= read -r -s -d '' -t 0.02 part
    [[ -n $part ]] || break
    heard+=$part
  done
}

__tt_asked() {
  local part='' query=$1$'\e[5n' end=n
  [[ $1 != *$'\e[?996n'* ]] || end=0
  __tt_waiting
  while IFS= read -r -s -d "$end" -t 0.3 -p "$query" part; do
    query='' heard+=$part$end
    [[ $heard != *$'\e[0n'* ]] || return 0
    [[ $heard != *$'\e[0' ]] || end=n
    (( ${#heard} < 16384 )) || return 0
  done
  heard+=$part
  __tt_waiting
}

__tt_ask() {
  local heard='' saved=''
  REPLY=''
  (( ! BASH_SUBSHELL )) || return 1
  { : <> /dev/tty; } 2> /dev/null || return 1
  (( TTHEME_RAW )) || ! __tt_pending || return 1
  if [[ ${2-} == steady ]] && (( ! TTHEME_RAW )); then
    saved=$(stty -g < /dev/tty 2> /dev/null && stty raw -echo < /dev/tty 2> /dev/null)
    [[ -n $saved ]] || return 1
  fi
  __tt_asked "$1" 0<> /dev/tty 2>&0
  [[ -z $saved ]] || stty "$saved" < /dev/tty 2> /dev/null
  [[ $heard == *$'\e[0n'* ]] || __tt_owed
  __tt_sift "$heard"
  REPLY=${REPLY/$'\e[0n'}
}

__tt_sift() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_sift "$@"; return $?; }
  local rest=$1 seq
  local text=$'^([^\e]+)(.*)$' string=$'^(\e[]P_^X][^\a\e]*(\a|\e\\\\))(.*)$'
  local control=$'^(\e\\[[0-?]*[ -/]*[@-~])(.*)$' key=$'^(\e(O.|[^][P_^XO\e]))(.*)$'
  REPLY=''
  while [[ -n $rest ]]; do
    if [[ $rest =~ $text ]]; then
      TTHEME_TYPED+=${BASH_REMATCH[1]} rest=${BASH_REMATCH[2]}
    elif [[ $rest =~ $string ]]; then
      REPLY+=${BASH_REMATCH[1]} rest=${BASH_REMATCH[3]}
    elif [[ $rest =~ $control ]]; then
      seq=${BASH_REMATCH[1]} rest=${BASH_REMATCH[2]}
      if [[ $seq == $'\e[<'*[Mm] ]]; then
        :
      elif [[ $seq == *[nt] || $seq == $'\e['[?\>]*c || $seq == *'$y' || $seq == $'\e['[IO] ]]; then
        REPLY+=$seq
      else
        TTHEME_TYPED+=$seq
      fi
    elif [[ $rest =~ $key ]]; then
      TTHEME_TYPED+=${BASH_REMATCH[1]} rest=${BASH_REMATCH[3]}
    elif [[ $rest == $'\e\e'* ]]; then
      TTHEME_TYPED+=$'\e' rest=${rest:1}
    else
      break
    fi
  done
}

__tt_owed() {
  __tt_editing && [[ -z $TTHEME_OWED ]] || return 0
  TTHEME_OWED=1
  __tt_bind '\e]' __tt_late
  __tt_bind '\e[0n' __tt_quiet
}

__tt_late() {
  local prev='' REPLY
  while __tt_char 0.2 < /dev/tty; do
    [[ $REPLY != $'\a' && $prev$REPLY != $'\e\\' ]] || return 0
    prev=$REPLY
  done
}

__tt_quiet() { :; }

__tt_press() {
  local tty map key _
  local -i ret naps=5000
  { exec {tty}<> /dev/ptmx; } 2> /dev/null || return 1
  for map in emacs-standard vi-insert; do
    for key in '\200' '\e\C-@'; do bind -m "$map" "\"$key\": \"\\e[0;7n\\e[0n\""; done
    bind -m "$map" '"\e[0;7n": accept-line'
  done 2> /dev/null
  printf '\200' >& "$tty"
  until read -r -t 0 -u "$tty" || (( ! naps-- )); do __tt_nap 0.0001; done
  IFS= read -r -e -t 1 -u "$tty" _ 2> /dev/null
  ret=$?
  exec {tty}>&-
  for map in emacs-standard vi-insert; do
    for key in '\200' '\e\C-@' '\e[0;7n'; do bind -m "$map" -r "$key"; done
  done 2> /dev/null
  return $ret
}

__tt_typed() {
  local REPLY lines rest last
  TTHEME_AHEAD=$TTHEME_TYPED TTHEME_TYPED=''
  if [[ $TTHEME_AHEAD == *[[:cntrl:]]* ]]; then
    rest=${TTHEME_AHEAD##*[$'\r\n']}
    lines=${TTHEME_AHEAD%"$rest"}
    last=${lines%?}
    [[ -n $rest || ${last##*[$'\r\n']} == *[[:cntrl:]]* ]] || rest=${lines: -1} lines=$last
    __tt_spelled "$lines"
    lines=${REPLY:+$REPLY'\e[0;6n'}
    __tt_spelled "$rest"
    __tt_bind_text '\e[0n' '\e[0;5n'"$lines$REPLY"
    __tt_bind '\e[0;5n' "__tt_replayed '${lines:+1}'"
    __tt_bind '\e[0;6n' '__tt_event __tt_handed'
  else
    __tt_bind '\e[0n' "__tt_inserted '${1-}'"
  fi
  if [[ ${1-} != now ]]; then
    ! __tt_press || return 0
    ! __tt_carries || { __tt_carry "$TTHEME_OPENING"$'\e[5n'; return 0; }
  fi
  printf '\e[5n'
}

__tt_handed() { TTHEME_HANDED=0; }

__tt_spelled() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_spelled "$@"; return $?; }
  local text=$1 char i
  REPLY=''
  for (( i = 0; i < ${#text}; i++ )); do
    char=${text:i:1}
    case $char in
      [\"\\]) REPLY+=\\$char ;;
      [[:cntrl:]]) printf -v char '\\%03o' "'$char"; REPLY+=$char ;;
      *) REPLY+=$char ;;
    esac
  done
}

__tt_inserted() {
  local -i at=0
  [[ ${1-} != now ]] || at=$READLINE_POINT
  READLINE_LINE=${READLINE_LINE:0:at}$TTHEME_AHEAD${READLINE_LINE:at}
  (( READLINE_POINT += ${#TTHEME_AHEAD} ))
  __tt_replayed
}

__tt_replayed() {
  TTHEME_HANDED=${1:-0} TTHEME_AHEAD=''
  __tt_bind_text '\e[0n' ''
  __tt_notes
}

__tt_unreplay() {
  (( status != 130 || TTHEME_RAN )) || TTHEME_HANDED=0 TTHEME_AHEAD=''
  [[ -n $TTHEME_AHEAD ]] || return 0
  (( TTHEME_RAN )) || TTHEME_AHEAD+=$'\n'
  TTHEME_TYPED=$TTHEME_AHEAD$TTHEME_TYPED TTHEME_AHEAD=''
}

__tt_hear() { __tt_query_bg; }

__tt_heard() { :; }

__tt_start_bg() {
  REPLY=${TTHEME_HEARD%% *}
  [[ -n $REPLY ]]
}

__tt_colors() {
  local rest=$1 part key r g
  while [[ $rest == *$'\e]'* ]]; do
    rest=${rest#*$'\e]'} part=${rest%%$'\e]'*}
    [[ $part == *';rgb:'* ]] || continue
    key=${part%%;rgb:*} part=${part#*rgb:}
    part=${part%%[^0-9A-Fa-f/]*}
    [[ $part == */*/* ]] || continue
    r=${part%%/*} part=${part#*/}
    g=${part%%/*} part=${part#*/}
    part="#${r:0:2}${g:0:2}${part:0:2}"
    got[$key]=${part,,}
  done
}

__tt_query_bg() {
  local -A got=()
  REPLY=''
  if (( TTHEME_TMUX )); then
    REPLY=$(tmux show -qv @ttheme_bg 2> /dev/null)
    [[ $REPLY != \#* ]] || return 0
    REPLY=''
  fi
  __tt_ask $'\e]11;?\e\\' || return 1
  __tt_colors "$REPLY"
  REPLY=${got[11]-}
  [[ -n $REPLY ]]
}
