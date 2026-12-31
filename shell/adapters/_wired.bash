declare -g TTHEME_GHOSTTY_PID=''
declare -gi TTHEME_GHOSTTY_SENT=0

__tt_defined() { declare -F "$1" > /dev/null; }

__tt_shares() {
  local one
  local -n rows=$1
  for one in "${TTHEME_TERMINALS[@]}"; do
    ! __tt_in "$one" "${rows[@]}" || return 0
  done
  return 1
}

__tt_reload() {
  local wired
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark reload
  for wired in "${TTHEME_TERMINALS[@]}"; do
    ! __tt_defined "__tt_reload_$wired" || "__tt_reload_$wired"
  done
  return 0
}

__tt_pictured() {
  local wired
  for wired in "${TTHEME_TERMINALS[@]}"; do
    ! __tt_defined "__tt_pictured_$wired" || "__tt_pictured_$wired" "$@"
  done
  ! __tt_shares TTHEME_PROFILES || __tt_cli image "$1" tuned
  return 0
}

__tt_unpictured() {
  local wired
  for wired in "${TTHEME_TERMINALS[@]}"; do
    ! __tt_defined "__tt_unpictured_$wired" || "__tt_unpictured_$wired"
  done
  return 0
}

__tt_unpictured_ghostty() {
  local REPLY dir=$TTHEME_DATA/backgrounds
  __tt_ghostty_shown && [[ -n $REPLY ]] || return 0
  __tt_put "$dir/shown.conf" 'config-file = ?.conf'
}

__tt_ghostty_owner() {
  local pid=$1 ppid comm
  REPLY=0
  while (( pid > 1 )); do
    read -r ppid comm <<< "$(ps -o ppid=,comm= -p "$pid")"
    if [[ ${comm##*/} == ghostty ]]; then
      REPLY=$pid
      return 0
    fi
    pid=$ppid
  done
  return 1
}

__tt_reload_ghostty() {
  local REPLY owner=$TTHEME_GHOSTTY_PID
  if [[ -n ${TTHEME_GHOSTTY_EMBEDDED-} ]] && (( ! TTHEME_TMUX )); then
    TTHEME_GHOSTTY_SENT=1
    return 0
  fi
  if (( TTHEME_TMUX )); then
    __tt_ghostty_owner "$(tmux display -p '#{client_pid}' 2> /dev/null)"
    owner=$REPLY
  elif [[ -z $owner ]]; then
    __tt_ghostty_owner "$PPID"
    owner=$REPLY TTHEME_GHOSTTY_PID=$REPLY
  fi
  (( owner )) && kill -USR2 "$owner" 2> /dev/null && { TTHEME_GHOSTTY_SENT=1; return 0; }
  pkill -USR2 -x ghostty 2> /dev/null && TTHEME_GHOSTTY_SENT=1
}

__tt_reload_wezterm() {
  [[ -n ${TTHEME_PAINTED-} ]] || ! __tt_defined __tt_wezterm_var || __tt_wezterm_var ttheme_reload 1
  return 0
}

__tt_ghostty_shown() {
  __tt_read "$TTHEME_DATA/backgrounds/shown.conf" || return 1
  REPLY=${REPLY##*\?}
  REPLY=${REPLY%.conf}
  REPLY=${REPLY/--/@}
  REPLY=${REPLY//--//}
}

__tt_pictured_ghostty() {
  local REPLY
  __tt_ghostty_shown && __tt_in "$REPLY" "$@" && __tt_reload_ghostty
  return 0
}

__tt_bg_aligns() { ! __tt_shares TTHEME_BAKED; }

__tt_bg_covers() { __tt_shares TTHEME_COVERED; }
