__tt_chpwd() {
  TTHEME_PWD=$PWD
  __tt_pins_load
  __tt_dir_sync
}

__tt_worn_shown() {
  local REPLY
  [[ -n $TTHEME_SPEC ]] || { __tt_unworn "${1-}"; return $?; }
  __tt_look_of "$TTHEME_SPEC"
  [[ -n ${TTHEME_LOOK[$REPLY]-}${TTHEME_PALETTE[$REPLY]-} ]] || return 1
  __tt_shown "$REPLY" "${1-}"
}

__tt_sync() { ! __tt_worn_shown || __tt_reload; }

__tt_carries() { __tt_editing && shopt -q promptvars && [[ -z ${STY-} || -n ${TMUX-} ]]; }

__tt_carry() {
  TTHEME_LINE=$'\001'$1$'\e^\002\n\001\e\\\002'
  unset TTHEME_DRAWN
  [[ ${PS1-} == "$TTHEME_PS1"* ]] || PS1=$TTHEME_PS1${PS1//"$TTHEME_PS1"}
}

__tt_line_opens() {
  local text
  if [[ -v TTHEME_DRAWN ]]; then
    [[ $TTHEME_LINE != *$'\e[?1004h'* ]] || TTHEME_REPORTING=1
    TTHEME_LINE='' TTHEME_OPENING=''
  fi
  (( ! $1 )) || TTHEME_REPORTING=0
  __tt_carries || return 0
  text=$TTHEME_OPENING
  (( ! TTHEME_FOCUS || TTHEME_REPORTING )) || [[ -n $TTHEME_TYPED ]] || __tt_pending || { text+=$'\e[?1004h'; __tt_bind_front; }
  [[ -z $text ]] || __tt_carry "$text"
}

__tt_preexec() { printf '%s' "$TTHEME_HUSH"; }

__tt_hush() {
  TTHEME_HUSH=''
  (( ! TTHEME_FOCUS && ! TTHEME_APPEARANCE )) || TTHEME_HUSH=$'\e[?1004l'
  (( ! TTHEME_APPEARANCE_ON )) || TTHEME_HUSH+=$'\e[?2031l'
  TTHEME_APPEARANCE_ON=0
}

__tt_appearance_on() {
  TTHEME_APPEARANCE_ON=1 ask+=$'\e[?2031h\e[?996n'
}

__tt_appearance_heard() {
  local REPLY
  if (( TTHEME_MODE_SYSTEM )) && __tt_appearance_of "$1"; then
    __tt_appearance "$REPLY"
  elif (( ! TTHEME_MODE_SYSTEM || TTHEME_APPEARANCE_RESETS )); then
    __tt_appearance_put_back "$1"
  fi
  return 0
}

__tt_appearance_put_back() {
  [[ $1 != "$TTHEME_APPEARANCE_SEEN" ]] || return 0
  [[ -n $TTHEME_APPEARANCE_SEEN ]] && __tt_active && __tt_repaint
  TTHEME_APPEARANCE_SEEN=$1
}

__tt_appearance() {
  local REPLY file=$TTHEME_STATE_DIR/appearance
  (( TTHEME_MODE_SYSTEM )) && __tt_active || return 0
  [[ $1 == @(dark|light) ]] || return 0
  if ! __tt_read "$file" || [[ $REPLY != "$1" ]]; then
    { printf '%s\n' "${1/dark/$'dark\n'}" 1<> "$file"; } 2> /dev/null && TTHEME_APPEARANCE_AT=$1
  fi
  [[ $1 != "$TTHEME_MODE_WORN" ]] || return 0
  __tt_modes
  ! __tt_remode_failed || return 0
  ( __tt_remode < /dev/null > /dev/null 2>&1 )
  __tt_fresh
}

__tt_appeared() {
  local REPLY
  __tt_read "$TTHEME_STATE_DIR/appearance"
  [[ $REPLY != "$TTHEME_APPEARANCE_AT" ]] || return 0
  TTHEME_APPEARANCE_AT=$REPLY
  [[ -z $REPLY ]] || __tt_appearance "$REPLY"
  return 0
}

__tt_lock() {
  local -a wait=(-w "$2")
  [[ $2 != 0 ]] || wait=(-n)
  flock --fcntl "${wait[@]}" "$1" 2> /dev/null && return 0
  (( $? == 64 )) && flock "${wait[@]}" "$1" 2> /dev/null
}

__tt_portal_alive() {
  local REPLY
  local -a line=()
  __tt_read "$TTHEME_STATE_DIR/portal.pid" || return 1
  [[ $REPLY == +([0-9]) && -r /proc/$REPLY/cmdline ]] || return 1
  mapfile -t -d '' line 2> /dev/null < "/proc/$REPLY/cmdline"
  [[ "${line[*]}" == *__tt_portal_follower* ]]
}

__tt_portal_follow() {
  (( TTHEME_MODE_SYSTEM && SECONDS >= TTHEME_PORTAL_NEXT )) || return 0
  [[ ( -n ${DBUS_SESSION_BUS_ADDRESS-} || -S ${XDG_RUNTIME_DIR:-/nonexistent}/bus ) && $- == *i* && -t 0 && -d $TTHEME_STATE_DIR ]] || return 0
  ! __tt_portal_alive || return 0
  TTHEME_PORTAL_NEXT=$(( SECONDS + 600 ))
  type -P gdbus > /dev/null || return 0
  ( "$BASH" --norc --noprofile -c 'source "$1"; __tt_calm __tt_portal_follower' bash "$TTHEME_CODE/ttheme.bash" < /dev/null > /dev/null 2>&1 & )
}

__tt_portal_heard() {
  local REPLY file=$TTHEME_STATE_DIR/appearance mode=light
  [[ $1 != 1 ]] || mode=dark
  __tt_read "$file" && [[ $REPLY == "$mode" ]] && return 0
  __tt_put "$file" "$mode" 2> /dev/null
  __tt_modes
  __tt_remode_failed || ( __tt_remode )
}

__tt_portal_read() {
  local method out
  for method in ReadOne Read; do
    out=$(gdbus call --session --timeout 2 --dest org.freedesktop.portal.Desktop --object-path /org/freedesktop/portal/desktop \
      --method "org.freedesktop.portal.Settings.$method" org.freedesktop.appearance color-scheme 2> /dev/null) || continue
    [[ $out != *'uint32 '[0-9]* ]] || { out=${out##*uint32 }; __tt_portal_heard "${out:0:1}"; }
    return 0
  done
}

__tt_portal_follower() {
  local REPLY lock in watcher line='' part start=$TTHEME_HOME/shell/start.zsh pid=$TTHEME_STATE_DIR/portal.pid
  cd /
  exec {lock}>> "$TTHEME_STATE_DIR/portal.lock"
  __tt_lock "$lock" 1 || return 0
  printf '%s\n' "$$" >| "$pid"
  trap '' HUP
  exec {in}< <(exec gdbus monitor --session --dest org.freedesktop.portal.Desktop --object-path /org/freedesktop/portal/desktop 2> /dev/null)
  watcher=$!
  __tt_portal_read
  while __tt_read "$start" && [[ $REPLY == *TTHEME_MODE_SYSTEM=1* ]]; do
    IFS= read -r -t 60 -u "$in" part || { (( $? > 128 )) || break; line+=$part; continue; }
    line+=$part
    [[ $line != *"'org.freedesktop.appearance', 'color-scheme', <uint32 "[0-9]'>'* ]] || { line=${line##*<uint32 }; __tt_portal_heard "${line:0:1}"; }
    line=''
  done
  kill "$watcher" 2> /dev/null
  rm -f -- "$pid"
  return 0
}

__tt_modes() {
  [[ ! -e $TTHEME_STATE_DIR/mode.lock ]] || return 0
  mkdir -p "$TTHEME_STATE_DIR" 2> /dev/null
  { : >> "$TTHEME_STATE_DIR/mode.lock"; } 2> /dev/null
}

__tt_remode_failed() {
  local REPLY
  __tt_read "$TTHEME_STATE_DIR/remode.failed" || return 1
  [[ $REPLY == +([0-9]) ]] || REPLY=${TTHEME_REMODE_SEEN:=$EPOCHSECONDS}
  (( EPOCHSECONDS - REPLY < 3600 ))
}

__tt_mode_on_disk() {
  local line
  REPLY=''
  while IFS= read -r line; do
    [[ $line != 'typeset -g TTHEME_MODE_WORN='* ]] || { line=${line#*=}; REPLY=${line%% *}; return 0; }
  done 2> /dev/null < "$TTHEME_HOME/shell/start.zsh"
}

__tt_remode() {
  local REPLY lock want i mark=$TTHEME_STATE_DIR/remode
  exec {lock}>> "$TTHEME_STATE_DIR/mode.lock" || return 0
  __tt_lock "$lock" 120 || return 0
  __tt_put "$mark" "$BASHPID"
  for i in 1 2 3; do
    __tt_read "$TTHEME_STATE_DIR/appearance"
    want=$REPLY
    __tt_mode_on_disk
    [[ $REPLY != "$want" ]] || break
    if ! __tt_resync; then
      printf '%s\n' "$EPOCHSECONDS" >| "$TTHEME_STATE_DIR/remode.failed"
      break
    fi
    rm -f -- "$TTHEME_STATE_DIR/remode.failed" 2> /dev/null
    __tt_wake
    __tt_read "$TTHEME_STATE_DIR/appearance"
    [[ $REPLY != "$want" ]] || break
  done
  rm -f -- "$mark" 2> /dev/null
}

__tt_rewear() {
  __tt_repaint
  if [[ -n $TTHEME_SPEC ]]; then
    ! __tt_worn_shown "${1-}" || __tt_reload
  else
    __tt_unshown "${1-}"
  fi
  return 0
}

__tt_focus() {
  local TTHEME_NOTING=1
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.in
  TTHEME_FRONT=1
  __tt_bind_text '\e[I' ''
  __tt_fresh
  __tt_defined ttheme || return 0
  if (( TTHEME_TMUX )); then
    __tt_rewear
  else
    __tt_sync
  fi
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.done
  __tt_notes
}

__tt_unmux() {
  if (( TTHEME_RAN )) && [[ -v BASH_CMDS[tmux] ]]; then
    hash -d tmux
  elif (( ! TTHEME_MUXED )); then
    return 0
  fi
  TTHEME_MUXED=0
  __tt_pv_forget
  __tt_rewear force
}

__tt_blur() {
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.out
  TTHEME_FRONT=0
  __tt_bind_front
  __tt_blurred
}

__tt_line_init() {
  local REPLY ask=''
  local -i ran=$TTHEME_RAN
  (( ! TTHEME_RECHECK )) || __tt_recheck
  (( ! ran )) || __tt_mend
  __tt_line_opens "$ran"
  if (( ran )) || [[ -z $TTHEME_HUSH ]]; then
    (( ! TTHEME_APPEARANCE || (! TTHEME_MODE_SYSTEM && ! TTHEME_APPEARANCE_RESETS) )) || __tt_appearance_on
    __tt_hush
    if [[ -n $ask ]] && __tt_ask "$ask"; then __tt_told "$REPLY"; fi
  fi
  __tt_wake_due
  __tt_notes
  [[ -z $TTHEME_TYPED ]] || (( TTHEME_HANDED )) || __tt_typed
  __tt_greeted
}

__tt_told() {
  case $1 in
    *$'\e[?997;1n'*) __tt_appearance_heard dark ;;
    *$'\e[?997;2n'*) __tt_appearance_heard light ;;
  esac
}

__tt_bind() {
  local map REPLY
  __tt_aside "__tt_calm $2 \"\$_\"" +
  for map in emacs-standard vi-insert vi-command; do
    bind -m "$map" -x "\"$1\": $REPLY" 2> /dev/null
  done
  __tt_in "$1" "${TTHEME_BOUND[@]}" || TTHEME_BOUND+=("$1")
}

__tt_bind_text() {
  local map
  for map in emacs-standard vi-insert vi-command; do
    bind -m "$map" "\"$1\": \"$2\"" 2> /dev/null
  done
  __tt_in "$1" "${TTHEME_BOUND[@]}" || TTHEME_BOUND+=("$1")
}

__tt_unbind() {
  local map key
  for key in "${TTHEME_BOUND[@]}"; do
    for map in emacs-standard vi-insert vi-command; do
      bind -m "$map" -r "$key" 2> /dev/null
    done
  done
  TTHEME_BOUND=()
}

__tt_bind_appearance() {
  __tt_modes
  TTHEME_APPEARANCE=1
  ! __tt_appearance_resets || TTHEME_APPEARANCE_RESETS=1
  __tt_bind '\e[?997;1n' '__tt_event __tt_appearance_heard dark'
  __tt_bind '\e[?997;2n' '__tt_event __tt_appearance_heard light'
}

__tt_bind_front() { __tt_bind '\e[I' '__tt_event __tt_focus'; }

__tt_bind_focus() {
  TTHEME_FOCUS=1
  __tt_bind_front
  __tt_bind '\e[O' '__tt_event __tt_blur'
}
