__tt_chpwd() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  __tt_pins_load
  __tt_dir_sync
}

__tt_worn_shown() {
  local REPLY
  [[ -n $TTHEME_SPEC ]] || { __tt_unworn $1; return }
  __tt_look_of "$TTHEME_SPEC"
  [[ -n ${TTHEME_LOOK[$REPLY]}${TTHEME_PALETTE[$REPLY]} ]] || return 1
  __tt_shown "$REPLY" $1
}

__tt_sync() { ! __tt_worn_shown || __tt_reload }

__tt_precmd() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  __tt_sync
}

__tt_focus_on() { printf '\e[?1004h' }

__tt_preexec() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  if (( TTHEME_APPEARANCE_ON )); then
    TTHEME_APPEARANCE_ON=0
    printf '\e[?1004l\e[?2031l'
  else
    printf '\e[?1004l'
  fi
}

__tt_appearance_on() {
  TTHEME_APPEARANCE_ON=1
  printf '\e[?2031h\e[?996n'
}

__tt_appearance_heard() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY seen=light
  [[ $KEYS == *1n ]] && seen=dark
  if (( TTHEME_MODE_SYSTEM )) && __tt_appearance_of $seen; then
    __tt_appearance $REPLY
  elif (( ! TTHEME_MODE_SYSTEM || TTHEME_APPEARANCE_RESETS )); then
    __tt_appearance_put_back $seen
  fi
  __tt_wake_due
  return 0
}

__tt_appearance_put_back() {
  [[ $1 != "$TTHEME_APPEARANCE_SEEN" ]] || return 0
  [[ -n $TTHEME_APPEARANCE_SEEN ]] && __tt_active && __tt_repaint
  TTHEME_APPEARANCE_SEEN=$1
}

__tt_appearance() {
  local f=$TTHEME_STATE_DIR/appearance
  local -a at=()
  (( TTHEME_MODE_SYSTEM )) && __tt_active || return 0
  [[ $1 == (dark|light) ]] || return 0
  if [[ ! -r $f || "$(<$f)" != $1 ]]; then
    __tt_put $f $1 2>/dev/null
    zstat -F %s.%N -A at +mtime -- $f 2>/dev/null && TTHEME_APPEARANCE_AT=$at[1]
  fi
  [[ $1 == $TTHEME_MODE_WORN ]] && return 0
  __tt_modes
  at=()
  zstat -F %s.%N -A at +mtime -- $TTHEME_STATE_DIR/remode.failed 2>/dev/null && (( EPOCHREALTIME - at[1] < 3600 )) && return 0
  __tt_remode </dev/null >/dev/null 2>&1 &!
}

__tt_appeared() {
  local f=$TTHEME_STATE_DIR/appearance
  local -a at=("")
  zstat -F %s.%N -A at +mtime -- $f 2>/dev/null
  [[ $at[1] == "$TTHEME_APPEARANCE_AT" ]] && return 0
  TTHEME_APPEARANCE_AT=$at[1]
  [[ -n $at[1] ]] && __tt_appearance "$(<$f)"
  return 0
}

__tt_os_appeared() {
  local f=$TTHEME_STATE_DIR/os-appearance
  local -a at=("")
  zstat -F %s.%N -A at +mtime -- $f 2>/dev/null
  [[ $at[1] == "$TTHEME_OS_AT" ]] && return 0
  TTHEME_OS_AT=$at[1]
  [[ -n $at[1] ]] && __tt_os_switched "$(<$f)"
  return 0
}

__tt_os_switched() {
  local was=$TTHEME_APPEARANCE_SEEN
  [[ $1 == (dark|light) && $1 != "$was" ]] || return 0
  TTHEME_APPEARANCE_SEEN=$1
  [[ -n $was ]] && __tt_appearance_resets && __tt_active || return 0
  if [[ -n $TTHEME_PAINTED ]]; then
    __tt_apply "$TTHEME_SPEC"
  elif [[ -z $TTHEME_STARTUP ]]; then
    __tt_osc_reset
  fi
  return 0
}

__tt_portal_follow() {
  local fd lock=$TTHEME_STATE_DIR/portal.lock
  (( TTHEME_MODE_SYSTEM && $+commands[gdbus] )) && [[ $OSTYPE != darwin* && ( -n $DBUS_SESSION_BUS_ADDRESS || -S ${XDG_RUNTIME_DIR:-/nonexistent}/bus ) && -o interactive && -n $TTY && -d $TTHEME_STATE_DIR ]] || return 0
  [[ -e $lock ]] || : >>| $lock 2>/dev/null || return 0
  zsystem flock -t 0 -f fd $lock 2>/dev/null || return 0
  zsystem flock -u $fd
  zsh -fc 'source $1; __tt_portal_follower' zsh $TTHEME_HOME/ttheme.zsh </dev/null >/dev/null 2>&1 &!
}

__tt_portal_heard() {
  local f=$TTHEME_STATE_DIR/appearance mode=light
  [[ $1 == 1 ]] && mode=dark
  [[ -r $f && "$(<$f)" == $mode ]] && return 0
  __tt_put $f $mode 2>/dev/null
  __tt_wake
}

__tt_portal_read() {
  local method out
  for method in ReadOne Read; do
    out=$(gdbus call --session --timeout 2 --dest org.freedesktop.portal.Desktop --object-path /org/freedesktop/portal/desktop \
      --method org.freedesktop.portal.Settings.$method org.freedesktop.appearance color-scheme 2>/dev/null) || continue
    [[ $out == *'uint32 '[0-9]* ]] && __tt_portal_heard ${${out##*uint32 }[1]}
    return 0
  done
}

__tt_portal_follower() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local fd line start=$TTHEME_HOME/shell/start.zsh
  integer in watcher
  cd /
  zmodload -F zsh/zselect b:zselect 2>/dev/null
  zsystem flock -t 1 -f fd $TTHEME_STATE_DIR/portal.lock 2>/dev/null || return 0
  trap '' HUP
  coproc gdbus monitor --session --dest org.freedesktop.portal.Desktop --object-path /org/freedesktop/portal/desktop 2>/dev/null
  watcher=$!
  exec {in}<&p
  __tt_portal_read
  while [[ -r $start && "$(<$start)" == *'TTHEME_MODE_SYSTEM=1'* ]]; do
    zselect -t 6000 -r $in || continue
    read -r -u $in line || break
    [[ $line == *"'org.freedesktop.appearance', 'color-scheme', <uint32 "[0-9]'>'* ]] && __tt_portal_heard ${${line##*<uint32 }[1]}
  done
  kill $watcher 2>/dev/null
  return 0
}

__tt_os_follow() {
  local fd lock=$TTHEME_STATE_DIR/appearance.lock
  (( ! TTHEME_OS_FOLLOWED && ! TTHEME_TMUX && ${TTHEME_OS_APPEARS[(Ie)$TTHEME_ADAPTER]:-0} && $+commands[osascript] )) && [[ -o interactive && -n $TTY && -d $TTHEME_STATE_DIR ]] || return 0
  TTHEME_OS_FOLLOWED=1
  [[ -e $lock ]] || : >>| $lock 2>/dev/null || return 0
  zsystem flock -t 0 -f fd $lock 2>/dev/null || return 0
  zsystem flock -u $fd
  zsh -fc 'source $1; shift; __tt_os_follower $@' zsh $TTHEME_HOME/ttheme.zsh $TTHEME_OS_APPEARS </dev/null >/dev/null 2>&1 &!
}

__tt_os_shells() {
  local f
  for f in $TTHEME_STATE_DIR/shells/<->(N); do
    (( ${@[(Ie)$(<$f)]} )) && kill -0 ${f:t} 2>/dev/null && return 0
  done
  return 1
}

__tt_os_follower() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local fd line start=$TTHEME_HOME/shell/start.zsh
  local js='ObjC.import("Foundation");ObjC.import("unistd");ObjC.import("stdlib");function run(){var u=$.getppid(),o=$.NSFileHandle.fileHandleWithStandardOutput,T=$.NSTimer,last="";function say(){$.CFPreferencesAppSynchronize($.kCFPreferencesAnyApplication);var r=$.CFPreferencesCopyAppValue($("AppleInterfaceStyle"),$.kCFPreferencesAnyApplication),s=r?ObjC.castRefToObject(r):null,m=s&&!s.isNil()&&s.js==="Dark"?"dark":"light";if(m!==last){last=m;o.writeData($(m+"\n").dataUsingEncoding(4))}}$.NSDistributedNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock("AppleInterfaceThemeChangedNotification",undefined,undefined,function(){say();T.scheduledTimerWithTimeIntervalRepeatsBlock(0.5,false,function(){say()})});T.scheduledTimerWithTimeIntervalRepeatsBlock(1,true,function(){if($.getppid()!==u)$.exit(0)});say();$.NSRunLoop.currentRunLoop.run}'
  integer in watcher
  cd /
  zmodload -F zsh/zselect b:zselect 2>/dev/null
  zsystem flock -t 1 -f fd $TTHEME_STATE_DIR/appearance.lock 2>/dev/null || return 0
  trap '' HUP
  coproc osascript -l JavaScript -e $js 2>/dev/null
  watcher=$!
  exec {in}<&p
  while [[ -r $start ]] && __tt_os_shells $@; do
    zselect -t 6000 -r $in || continue
    read -r -u $in line || break
    [[ $line == (dark|light) ]] && __tt_os_told $line
  done
  kill $watcher 2>/dev/null
  return 0
}

__tt_os_told() {
  local f
  integer moved=0
  for f in $TTHEME_STATE_DIR/os-appearance $TTHEME_STATE_DIR/appearance; do
    [[ -r $f && "$(<$f)" == $1 ]] || { __tt_put $f $1 2>/dev/null; moved=1 }
  done
  (( moved )) && __tt_wake
  return 0
}

__tt_modes() {
  zmodload -F zsh/files b:zf_mkdir b:zf_rm 2>/dev/null
  zmodload -F zsh/system b:zsystem p:sysparams 2>/dev/null
  zmodload -F zsh/datetime p:EPOCHSECONDS p:EPOCHREALTIME 2>/dev/null
  [[ -e $TTHEME_STATE_DIR/mode.lock ]] && return 0
  zf_mkdir -p $TTHEME_STATE_DIR 2>/dev/null
  { : >>| $TTHEME_STATE_DIR/mode.lock } 2>/dev/null
}

__tt_remoding() {
  local pid
  [[ -r $TTHEME_STATE_DIR/remode ]] || return 1
  pid=$(<$TTHEME_STATE_DIR/remode)
  [[ $pid == <1-> ]] && kill -0 $pid 2>/dev/null
}

__tt_remode() {
  local f=$TTHEME_STATE_DIR/appearance mark=$TTHEME_STATE_DIR/remode want worn
  integer n
  zsystem flock -t 120 $TTHEME_STATE_DIR/mode.lock 2>/dev/null || return 0
  __tt_put $mark $sysparams[pid]
  for (( n = 0; n < 3; n++ )); do
    want=$(<$f)
    [[ -r $TTHEME_HOME/shell/start.zsh ]] && worn=${(M)${(f)"$(<$TTHEME_HOME/shell/start.zsh)"}:#typeset -g TTHEME_MODE_WORN=*} && [[ ${${worn#typeset -g TTHEME_MODE_WORN=}%% *} == $want ]] && break
    if ! __tt_resync; then
      : >| $TTHEME_STATE_DIR/remode.failed
      break
    fi
    zf_rm -f -- $TTHEME_STATE_DIR/remode.failed 2>/dev/null
    __tt_wake
    kill -URG $$ 2>/dev/null
    [[ "$(<$f)" == $want ]] && break
  done
  zf_rm -f -- $mark 2>/dev/null
}

__tt_rewear() {
  __tt_repaint
  if [[ -n $TTHEME_SPEC ]]; then
    __tt_worn_shown $1 && __tt_reload
  else
    __tt_unshown $1
  fi
  return 0
}

__tt_focus() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local -a TTHEME_NOTES=()
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.in
  TTHEME_FRONT=1
  __tt_fresh
  if (( TTHEME_TMUX )); then
    __tt_rewear
  else
    __tt_sync
  fi
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.done
  __tt_wake_due
  (( ${#TTHEME_NOTES} )) || return 0
  zle && zle -I
  print -u2 -rl -- $TTHEME_NOTES
}
