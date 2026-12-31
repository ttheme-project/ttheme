source "$TTHEME_CODE/adapters/_bg.bash"

declare -g TTHEME_WARP_NAME=warp TTHEME_WARP_DIR=warp-terminal
case ${TERM_PROGRAM_VERSION-} in
  *.preview_[0-9]*) TTHEME_WARP_NAME=warp-preview TTHEME_WARP_DIR=warp-terminal-preview ;;
  *.dev_[0-9]*) TTHEME_WARP_NAME=warp-dev TTHEME_WARP_DIR=warp-terminal-dev ;;
esac
declare -g TTHEME_WARP_SETTINGS=${XDG_CONFIG_HOME:-$HOME/.config}/$TTHEME_WARP_DIR/settings.toml TTHEME_WARP_THEMES=${XDG_DATA_HOME:-$HOME/.local/share}/$TTHEME_WARP_DIR/themes TTHEME_WARP_WORN=''
declare -g TTHEME_WARP_TABS=$TTHEME_STATE_DIR/$TTHEME_WARP_NAME TTHEME_WARP_DB='' TTHEME_WARP_ID='' TTHEME_WARP_LAST='' TTHEME_WARP_SEEN=''
declare -g TTHEME_WARP_HELD='' TTHEME_WARP_PAIR='{ light = "light", dark = "dark" }' TTHEME_WARP_SHOWING='' TTHEME_WARP_VIEW=''
declare -gi TTHEME_WARP_OS=0 TTHEME_WARP_VIEWS=0 TTHEME_WARP_FOLLOWS=-1 TTHEME_WARP_UP=0 TTHEME_WARP_LIVED=0 TTHEME_WARP_NEXT=0 TTHEME_WARP_HOLD=0
declare -ga TTHEME_WARP_LAID=() TTHEME_WARP_MADE=()
declare -gA TTHEME_WARP_KNOWN=() TTHEME_WARP_WAITED=()
declare -g TTHEME_WARP_SQL='with t as (select id, window_id, row_number() over (partition by window_id order by id) - 1 as ix from tabs) select lower(hex(p.uuid)) from app a join windows w on w.id = a.active_window_id join t on t.window_id = w.id and t.ix = w.active_tab_index join pane_nodes n on n.tab_id = t.id and n.is_leaf join pane_leaves l on l.pane_node_id = n.id and l.is_focused join terminal_panes p on p.id = n.id'

__tt_paints() { __tt_warp_wired; }

__tt_warp_wired() { __tt_in warp "${TTHEME_TERMINALS[@]}" && [[ -r $TTHEME_WARP_SETTINGS ]]; }

__tt_unpainted() {
  if [[ -t 0 && -t 1 && -r $TTHEME_WARP_SETTINGS ]] && ! __tt_in warp "${TTHEME_TERMINALS[@]}" && __tt_cli wire warp; then
    __tt_palettes_load && __tt_hook
    return 0
  fi
  printf '%s\n' "ttheme: Warp takes a palette only through the settings.toml init wires, wire it with \`npx ttheme@${TTHEME_CHANNEL:-latest} init\`" >&2
  return 1
}

__tt_keepable() { return 0; }

__tt_follows_prompt() { return 0; }

__tt_prompted() {
  __tt_warp_publish
  __tt_warp_follow
  __tt_warp_follows || __tt_sync
}

__tt_poked() {
  local -i TTHEME_WARP_HOLD=1
  __tt_fresh woke
  __tt_warp_publish
}

__tt_trap() {
  if ! declare -p preexec_functions > /dev/null 2>&1; then
    __tt_trap_add
  elif ! __tt_in __tt_warp_preexec "${preexec_functions[@]}"; then
    preexec_functions+=(__tt_warp_preexec)
  fi
}

__tt_warp_preexec() { __tt_calm __tt_ssh_worn "$1" whole; }

__tt_cli_env() {
  local REPLY
  [[ ${1-} != off ]] || return 0
  __tt_warp_tab
  [[ -z $REPLY ]] || ! __tt_warp_here || pass+=("TTHEME_WARP_WEARS=$REPLY")
}

__tt_hear() {
  local name=''
  if [[ -n ${TTHEME_PAINTED-} ]] && __tt_warp_wearing; then name=${REPLY%:*}; fi
  [[ -n $name && -n ${TTHEME_PALETTE[$name]-} ]] || name=$TTHEME_STARTUP
  REPLY=${TTHEME_PALETTE[${name:--}]-}
  REPLY=${REPLY%% *}
  [[ -n $REPLY ]]
}

__tt_warp_unpictured() {
  local -a pairs=(${TTHEME_WARP_PLAIN-})
  local -i i
  __tt_bg_file "$1"
  for (( i = 0; i < ${#pairs[@]}; i += 2 )); do
    [[ ${pairs[i]} != "$REPLY" ]] || { REPLY=${pairs[i + 1]-}; return 0; }
  done
  REPLY=''
  return 1
}

__tt_warp_value() {
  local pal=${1%:*} file newest=''
  if [[ $TTHEME_BG == off ]] && __tt_warp_unpictured "$pal" && [[ -r $TTHEME_WARP_THEMES/$REPLY ]]; then
    __tt_warp_ref "$REPLY" "$pal"
    return $?
  fi
  __tt_bg_file "$1"
  for file in "$TTHEME_WARP_THEMES/ttheme-$REPLY.${TTHEME_MODE_WORN:-dark}".*.yaml; do
    [[ $file =~ \.[0-9a-f]{8}\.yaml$ && -e $file ]] || continue
    [[ -n $newest && ! $file -nt $newest ]] || newest=$file
  done
  [[ -n $newest ]] || { REPLY=''; return 1; }
  __tt_warp_ref "${newest##*/}" "$1"
}

__tt_warp_ref() {
  local file=$TTHEME_WARP_THEMES/$1 name=$2 line=''
  [[ ! -r $file ]] || IFS= read -r line < "$file"
  [[ $line != 'name: "'*'"' ]] || { name=${line#name: \"}; name=${name%\"}; }
  REPLY="{ custom = { name = \"$name\", path = \"$1\" } }"
}

__tt_warp_read() {
  local line
  local -i i inside=0
  local -a at=(0 0 0)
  reply=() REPLY='' TTHEME_WARP_WORN='' TTHEME_WARP_HELD='' TTHEME_WARP_OS=0
  [[ -r $TTHEME_WARP_SETTINGS ]] || return 1
  mapfile -t reply < "$TTHEME_WARP_SETTINGS"
  for (( i = 1; i <= ${#reply[@]}; i++ )); do
    line=${reply[i - 1]}
    if (( inside )); then
      [[ $line != *([[:space:]])\[* ]] || break
      if [[ $line == theme*([[:space:]])=* ]]; then
        at[1]=$i
      elif [[ $line == selected_system_themes*([[:space:]])=* ]]; then
        at[2]=$i
      elif [[ $line == system_theme*([[:space:]])=*([[:space:]])true* ]]; then
        TTHEME_WARP_OS=1
      fi
    elif [[ $line == *([[:space:]])'[appearance.themes]'*([[:space:]]) ]]; then
      inside=1 at[0]=$i
    fi
  done
  TTHEME_WARP_LINES=("${at[@]}")
  if (( at[1] )); then
    REPLY=${reply[at[1] - 1]#*=}
    REPLY=${REPLY##+([[:space:]])}
  fi
  if (( at[2] )); then
    TTHEME_WARP_HELD=${reply[at[2] - 1]#*=}
    TTHEME_WARP_HELD=${TTHEME_WARP_HELD##+([[:space:]])}
  fi
  if [[ $REPLY == '{ custom = { name = "'*'", path = "ttheme-'* ]]; then
    line=${REPLY#*name = \"}
    line=${line%%\"*}
    TTHEME_WARP_WORN=${line%%, *}
  fi
  return 0
}

__tt_warp_path() {
  REPLY=${1#*path = \"}
  REPLY=${REPLY%%\"*}
}

__tt_warp_says() {
  [[ $REPLY == "$1" ]] || return 1
  if [[ $1 == *'path = "ttheme-'* ]]; then
    (( ! TTHEME_WARP_OS )) || [[ $TTHEME_WARP_HELD == "{ light = $1, dark = $1 }" ]]
  else
    [[ $TTHEME_WARP_HELD != *'path = "ttheme-'* ]]
  fi
}

__tt_warp_set() {
  local REPLY
  local -a reply TTHEME_WARP_LINES
  __tt_bg_settle
  __tt_warp_read && __tt_warp_says "$1" && return 0
  [[ $1 != *'path = "ttheme-'* ]] || { __tt_warp_path "$1"; __tt_warp_ripe "$TTHEME_WARP_THEMES/$REPLY"; }
  __tt_warp_write "$1"
}

__tt_warp_moved() {
  REPLY=$(stat -L -c %.Y -- "$1" 2> /dev/null)
  [[ $REPLY =~ ^([0-9]+)[.,]([0-9]+)$ ]] || { REPLY=0; return 1; }
  REPLY=${BASH_REMATCH[2]}000000
  REPLY=${BASH_REMATCH[1]}${REPLY:0:6}
}

__tt_warp_ripe() {
  local REPLY
  local -i made was now=${EPOCHREALTIME/[.,]} late
  __tt_warp_moved "$1" || return 1
  made=$REPLY
  (( now - made < 750000 )) || return 0
  __tt_warp_moved "$TTHEME_WARP_SETTINGS"
  was=$REPLY
  late=$(( (made + 260000 > was + 700000 ? made + 260000 : was + 700000) - now ))
  (( late > 0 )) || return 0
  printf -v REPLY '%d.%06d' "$(( late / 1000000 ))" "$(( late % 1000000 ))"
  __tt_nap "$REPLY"
  return 0
}

__tt_warp_write() {
  local REPLY pair='' base=$TTHEME_STATE_DIR/$TTHEME_WARP_NAME.base held=$TTHEME_STATE_DIR/$TTHEME_WARP_NAME.system
  local -a at reply TTHEME_WARP_LINES
  local -i back=0
  [[ -n $1 ]] || return 1
  __tt_warp_read || return 1
  ! __tt_warp_says "$1" || return 0
  if [[ $1 == *'path = "ttheme-'* ]]; then
    [[ $REPLY == *'path = "ttheme-'* ]] || __tt_put "$base" "$REPLY" || return 1
    if (( TTHEME_WARP_OS )); then
      [[ $TTHEME_WARP_HELD == *'path = "ttheme-'* ]] || __tt_put "$held" "$TTHEME_WARP_HELD" || return 1
      pair="{ light = $1, dark = $1 }"
    fi
  elif [[ $TTHEME_WARP_HELD == *'path = "ttheme-'* ]]; then
    __tt_read "$held"
    pair=${REPLY:-$TTHEME_WARP_PAIR} back=1
  fi
  [[ -e $TTHEME_WARP_SETTINGS.ttheme.bak ]] || __tt_put "$TTHEME_WARP_SETTINGS.ttheme.bak" "${reply[@]}"
  at=("${TTHEME_WARP_LINES[@]}")
  if [[ -n $pair ]]; then
    if (( at[2] )); then
      reply[at[2] - 1]="selected_system_themes = $pair"
    else
      reply=("${reply[@]:0:at[0]}" "selected_system_themes = $pair" "${reply[@]:at[0]}")
      (( ! at[1] )) || at[1]=$(( at[1] + 1 ))
    fi
  fi
  if (( at[1] )); then
    reply[at[1] - 1]="theme = $1"
  elif (( at[0] )); then
    reply=("${reply[@]:0:at[0]}" "theme = $1" "${reply[@]:at[0]}")
  else
    reply+=('' '[appearance.themes]' "theme = $1")
  fi
  __tt_put "$TTHEME_WARP_SETTINGS" "${reply[@]}" || return 1
  (( ! back )) || rm -f -- "$held" 2> /dev/null
  __tt_warp_relink
}

__tt_warp_relink() {
  local to
  [[ -L $TTHEME_WARP_SETTINGS && ! -d $TTHEME_WARP_SETTINGS ]] && to=$(readlink -- "$TTHEME_WARP_SETTINGS" 2> /dev/null) || return 0
  rm -f -- "$TTHEME_WARP_SETTINGS.$$" 2> /dev/null
  [[ -z ${TTHEME_WRITES-} ]] || printf '%s\n' "$TTHEME_WARP_SETTINGS.$$" "$TTHEME_WARP_SETTINGS" >> "$TTHEME_WRITES"
  ln -s -- "$to" "$TTHEME_WARP_SETTINGS.$$" 2> /dev/null && command mv -f -- "$TTHEME_WARP_SETTINGS.$$" "$TTHEME_WARP_SETTINGS" 2> /dev/null ||
    rm -f -- "$TTHEME_WARP_SETTINGS.$$" 2> /dev/null
  return 0
}

__tt_warp_wearing() {
  local -a reply TTHEME_WARP_LINES
  __tt_warp_read || return 1
  REPLY=$TTHEME_WARP_WORN
  [[ -n $REPLY ]]
}

__tt_warp_want() {
  local pal=$1 view=${2-} base=$TTHEME_STATE_DIR/$TTHEME_WARP_NAME.base
  if __tt_known "$pal"; then
    if [[ -n $view && -r $TTHEME_WARP_THEMES/$view ]]; then
      __tt_warp_ref "$view" "$pal"
    else
      __tt_warp_value "$pal" || return 1
    fi
  elif [[ -n $TTHEME_STARTUP && -n ${TTHEME_PALETTE[$TTHEME_STARTUP]-} ]]; then
    __tt_warp_value "$TTHEME_STARTUP" || return 1
  elif [[ -e $base ]]; then
    __tt_read "$base"
    REPLY=${REPLY:-'"dark"'}
  else
    __tt_warp_wearing || return 1
    REPLY='"dark"'
  fi
  return 0
}

__tt_warp_wear() {
  local value=$1 REPLY
  [[ -n $value ]] || return 1
  if [[ $value == *'path = "ttheme-'* ]]; then
    __tt_warp_path "$value"
    [[ -e $TTHEME_WARP_THEMES/$REPLY ]] || return 1
  fi
  __tt_warp_set "$value" || return 1
  [[ $value == *'path = "ttheme-'* ]] || rm -f -- "$TTHEME_STATE_DIR/$TTHEME_WARP_NAME.base" 2> /dev/null
  return 0
}

__tt_warp_free() {
  local lock
  { exec {lock}>> "$TTHEME_WARP_TABS/.follow"; } 2> /dev/null || return 0
  if __tt_lock "$lock" 0; then
    exec {lock}>&-
    return 0
  fi
  exec {lock}>&-
  return 1
}

__tt_warp_here() {
  local REPLY
  (( ! TTHEME_WARP_HOLD )) || return 1
  [[ -r $TTHEME_WARP_TABS/.active && -e $TTHEME_WARP_TABS/.follow && -n ${WARP_TERMINAL_SESSION_UUID-} ]] || return 0
  __tt_read "$TTHEME_WARP_TABS/.active"
  [[ $REPLY == "$WARP_TERMINAL_SESSION_UUID" ]] || __tt_warp_free
}

__tt_warp_publish() {
  local REPLY
  __tt_bg_settle
  if (( ! $# )); then
    __tt_warp_tab
    __tt_warp_record "$REPLY"
  else
    __tt_warp_record "$@"
  fi
}

__tt_warp_record() {
  local id=${WARP_TERMINAL_SESSION_UUID-} file line REPLY
  [[ ${#id} == 32 && -e $TTHEME_HOME ]] || return 0
  file=$TTHEME_WARP_TABS/$id line="$$ ${TTHEME_STARTUP:--} ${1:--} ${2:--} - -"
  __tt_read "$file" && [[ $REPLY == "$line" ]] && ! __tt_warp_stale "$file" && return 0
  [[ -d $TTHEME_WARP_TABS ]] || mkdir -p "$TTHEME_WARP_TABS" 2> /dev/null || return 0
  __tt_put "$file" "$line" 2> /dev/null
}

__tt_warp_stale() { [[ $TTHEME_HOME/shell/start.zsh -nt $1 || $TTHEME_PINS_FILE -nt $1 ]]; }

__tt_warp_db() {
  TTHEME_WARP_DB=${XDG_STATE_HOME:-$HOME/.local/state}/$TTHEME_WARP_DIR/warp.sqlite
  [[ -e $TTHEME_WARP_DB ]]
}

__tt_warp_follows() {
  (( TTHEME_WARP_FOLLOWS < 0 )) || return $(( ! TTHEME_WARP_FOLLOWS ))
  TTHEME_WARP_FOLLOWS=0
  [[ $- == *i* && ${WARP_TERMINAL_SESSION_UUID-} =~ ^[0-9a-f]{32}$ ]] && type -P sqlite3 > /dev/null && __tt_warp_db || return 1
  TTHEME_WARP_FOLLOWS=1
}

__tt_warp_follow() {
  local REPLY
  __tt_warp_follows && (( SECONDS >= TTHEME_WARP_NEXT )) || return 0
  ! __tt_read "$TTHEME_WARP_TABS/.pid" || ! kill -0 "$REPLY" 2> /dev/null || return 0
  TTHEME_WARP_NEXT=$(( SECONDS + 5 ))
  [[ -d $TTHEME_WARP_TABS ]] || mkdir -p "$TTHEME_WARP_TABS" 2> /dev/null || return 0
  __tt_warp_free || return 0
  ( "$BASH" --norc --noprofile -c 'source "$1"; __tt_calm __tt_warp_follower' bash "$TTHEME_HOME/current/ttheme.bash" < /dev/null > /dev/null 2>&1 & )
}

__tt_warp_query() {
  local line
  REPLY=''
  if [[ -z ${TTHEME_WARP_PIPE_PID-} ]] || ! kill -0 "$TTHEME_WARP_PIPE_PID" 2> /dev/null; then
    TTHEME_WARP_SEEN=''
    coproc TTHEME_WARP_PIPE { exec sqlite3 -readonly -batch -cmd '.timeout 300' "$TTHEME_WARP_DB" 2> /dev/null; }
  fi 2> /dev/null
  if printf '%s\n' "$1; select 'end';" >&"${TTHEME_WARP_PIPE[1]}"; then
    while IFS= read -r -t 1 -u "${TTHEME_WARP_PIPE[0]}" line; do
      [[ $line != end ]] || return 0
      REPLY=$line
    done
  fi 2> /dev/null
  [[ -z ${TTHEME_WARP_PIPE_PID-} ]] || kill "$TTHEME_WARP_PIPE_PID" 2> /dev/null
  REPLY=''
  return 1
}

__tt_warp_active() { __tt_warp_query "$TTHEME_WARP_SQL" && [[ $REPLY =~ ^[0-9a-f]{32}$ ]]; }

__tt_warp_changed() {
  local REPLY
  __tt_warp_query 'pragma data_version' && [[ -n $REPLY && $REPLY != "$TTHEME_WARP_SEEN" ]] || return 1
  TTHEME_WARP_SEEN=$REPLY
}

__tt_warp_line() {
  local pal=${3#-} view=${4#-}
  [[ $2 == - || -n $TTHEME_STARTUP ]] || pal='' view=''
  __tt_warp_want "$pal" "$view"
}

__tt_warp_poke() {
  local file=$TTHEME_WARP_TABS/$TTHEME_WARP_ID signal=URG pid REPLY i
  [[ -n $TTHEME_WARP_ID ]] && __tt_read "$file" && __tt_warp_stale "$file" || return 0
  pid=${REPLY%% *}
  [[ ! -e $TTHEME_STATE_DIR/shells/$pid.winch ]] || signal=WINCH
  kill -"$signal" "$pid" 2> /dev/null || return 0
  __tt_stamp
  [[ ${TTHEME_WARP_WAITED[$pid]-} != "$REPLY" ]] || return 0
  TTHEME_WARP_WAITED[$pid]=$REPLY
  for (( i = 0; i < 15; i++ )); do
    __tt_nap 0.01
    __tt_warp_stale "$file" || return 0
  done
}

__tt_warp_tick() {
  local line REPLY
  local -a rec=()
  local -i came=0
  if __tt_warp_changed; then
    if __tt_warp_active; then
      (( TTHEME_WARP_UP )) || came=1
      TTHEME_WARP_UP=1
      if [[ $REPLY != "$TTHEME_WARP_ID" ]]; then
        TTHEME_WARP_ID=$REPLY came=1
        __tt_put "$TTHEME_WARP_TABS/.active" "$REPLY" 2> /dev/null
      fi
    else
      TTHEME_WARP_UP=0
    fi
  fi
  __tt_table_at
  [[ $REPLY == "$TTHEME_PALETTES_AT" ]] || __tt_palettes_load
  __tt_reconfig
  (( ! came )) || __tt_warp_poke
  [[ -z $TTHEME_WARP_ID ]] || ! __tt_read "$TTHEME_WARP_TABS/$TTHEME_WARP_ID" || rec=($REPLY)
  line="$TTHEME_WARP_ID ${rec[*]:0:4} $TTHEME_BG $TTHEME_PALETTES_AT"
  [[ $line != "$TTHEME_WARP_LAST" ]] || return 0
  TTHEME_WARP_LAST=$line
  (( ${#rec[@]} )) && __tt_warp_line "${rec[@]:0:4}" && __tt_warp_wear "$REPLY"
  return 0
}

__tt_warp_live() {
  local file pid REPLY
  local -i live=0
  for file in "$TTHEME_WARP_TABS"/*; do
    [[ ${file##*/} =~ ^[0-9a-f]{32}$ ]] || continue
    __tt_read "$file"
    pid=${REPLY%% *}
    if [[ $pid == +([0-9]) ]] && kill -0 "$pid" 2> /dev/null; then
      live=1
    else
      rm -f -- "$file" 2> /dev/null
      unset 'TTHEME_WARP_WAITED[$pid]'
    fi
  done
  (( live ))
}

__tt_warp_follower() {
  local lock REPLY pid=$TTHEME_WARP_TABS/.pid
  cd /
  __tt_warp_db && exec {lock}>> "$TTHEME_WARP_TABS/.follow" && __tt_lock "$lock" 1 || return 0
  trap '' HUP PIPE
  printf '%s\n' "$$" >| "$pid"
  TTHEME_WARP_LIVED=$SECONDS
  while [[ -e $TTHEME_HOME/shell/start.zsh && -e $TTHEME_WARP_DB ]]; do
    __tt_warp_tick
    if (( SECONDS - TTHEME_WARP_LIVED >= 5 )); then
      TTHEME_WARP_LIVED=$SECONDS
      __tt_warp_live || break
      if __tt_behind; then
        [[ -z ${TTHEME_WARP_PIPE_PID-} ]] || kill "$TTHEME_WARP_PIPE_PID" 2> /dev/null
        exec {lock}>&-
        exec "$BASH" --norc --noprofile -c 'source "$1"; __tt_calm __tt_warp_follower' bash "$TTHEME_HOME/current/ttheme.bash"
      fi
    fi
    __tt_nap 0.1
  done
  rm -f -- "$TTHEME_WARP_TABS/.active" "$pid" 2> /dev/null
}

__tt_apply() {
  local REPLY pal
  __tt_look_of "$1"
  pal=$REPLY
  __tt_known "$pal" || return 1
  __tt_bg_settle
  TTHEME_WARP_VIEW=''
  __tt_warp_publish "$pal"
  __tt_warp_here && __tt_warp_want "$pal" && __tt_warp_wear "$REPLY"
  export TTHEME_PAINTED=1
  return 0
}

__tt_osc_reset() {
  local REPLY
  __tt_bg_settle
  TTHEME_WARP_VIEW=''
  __tt_warp_publish ''
  __tt_warp_here && __tt_warp_want '' && __tt_warp_wear "$REPLY"
  unset TTHEME_PAINTED
  return 0
}

__tt_warp_tab() {
  REPLY=''
  [[ -n ${TTHEME_PAINTED-} && -n $TTHEME_SPEC ]] || return 0
  __tt_look_of "$TTHEME_SPEC"
  __tt_known "$REPLY" || REPLY=''
}

__tt_shown() {
  local REPLY pal
  __tt_warp_tab
  pal=$REPLY
  __tt_warp_publish "$pal"
  if [[ ${2-} == force ]] || ! __tt_warp_follows; then
    __tt_warp_here && __tt_warp_want "$pal" && __tt_warp_wear "$REPLY"
  fi
  return 1
}

__tt_reloaded() {
  ! __tt_paints || __tt_shown '' force
  return 0
}

__tt_bg_shown() { __tt_warp_wearing; }

__tt_bg_refresh() { __tt_warp_unview; }

__tt_bg_hide() {
  local REPLY
  local -a rec=()
  TTHEME_WARP_VIEW=''
  ! __tt_warp_follows || ! __tt_read "$TTHEME_WARP_TABS/$WARP_TERMINAL_SESSION_UUID" || rec=($REPLY)
  [[ -z ${rec[2]-} || ${rec[2]} == "$1" ]] && __tt_warp_unpictured "$1" && __tt_warp_ref "$REPLY" "$1" && __tt_warp_set "$REPLY"
  return 0
}

__tt_bg_cells() {
  local REPLY
  local -i height width
  __tt_ask $'\e[14t\e[18t' || return 0
  [[ $REPLY =~ \[4\;0*([1-9][0-9]*)\;0*([1-9][0-9]*)t ]] || return 0
  height=${BASH_REMATCH[1]} width=${BASH_REMATCH[2]}
  [[ $REPLY =~ \[8\;0*([1-9][0-9]*)\;0*([1-9][0-9]*)t ]] || return 0
  bgch=$(( 2 * height / BASH_REMATCH[1] )) bgcw=$(( 2 * width / BASH_REMATCH[2] ))
}

__tt_bg_transmit() {
  local text=${2%.png}.b64
  local -a chunks
  local -i n
  if [[ -r $text ]]; then
    mapfile -t chunks < "$text"
  else
    mapfile -t chunks < <(base64 -w 4096 < "$2" 2> /dev/null)
  fi
  n=${#chunks[@]}
  [[ -n ${chunks[0]-} ]] || return 0
  printf '\e_Ga=t,f=100,i=%d,m=%d,q=2;%s\e\\' "$1" "$(( n > 1 ))" "${chunks[0]}"
  (( n <= 2 )) || printf '\e_Gm=1,q=2;%s\e\\' "${chunks[@]:1:n - 2}"
  (( n <= 1 )) || printf '\e_Gm=0,q=2;%s\e\\' "${chunks[-1]}"
  return 0
}

__tt_bg_crop() {
  __tt_bg_send "$1"
  REPLY="$REPLY $4"
}

__tt_warp_tuned() {
  [[ $1 != *:* ]] || return 0
  __tt_bg_load "$1"
  [[ "${bgsize[$1]-} ${bgpos[$1]-} ${bgop[$1]-} ${bgoff[$1]-}" != "${bgload[$1]-}" ]]
}

__tt_warp_saved() {
  local name=$1
  if [[ "${bgsize[$name]} ${bgpos[$name]} ${bgop[$name]}" == "${bgdef[$name]}" ]]; then
    REPLY=${bgbase[$name]}
  elif [[ ${bgsize[$name]} == fill ]]; then
    REPLY=${bgfill[$name]}
  elif [[ "${bgsize[$name]} ${bgpos[$name]}" == "${bgshotkey[$name]}" && -r ${bgshot[$name]} ]]; then
    REPLY=${bgshot[$name]}
  else
    REPLY=${bgsrc[$name]%.png}@${bgsize[$name]}-${TTHEME_BG_POSITIONS[bgpos[$name] - 1]}-${2}x$3.png
  fi
}

__tt_warp_laid() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_warp_laid "$@"; return $?; }
  local spec=${TTHEME_PALETTE[$1]-} text
  local -i h=16#811c9dc5 i n
  spec=${spec%% *}
  text=$2$'\n'${spec,,}
  for (( i = 0; i < ${#text}; i++ )); do
    printf -v n %d "'${text:i:1}"
    (( h = ((h ^ (n & 255)) * 16777619) & 16#ffffffff ))
  done
  __tt_bg_file "$1"
  printf -v REPLY '%s/ttheme-%s.%08x.png' "$TTHEME_WARP_THEMES" "$REPLY" "$h"
}

__tt_warp_view() {
  local name=$1 pal=${1%:*} img='' out='' canvas='' place='' REPLY
  local -a wh fr
  local -i W=$(( pw * bgcw )) H=$(( ph * bgch )) op
  __tt_bg_load "$name"
  __tt_milli "${bgop[$name]:-1}"
  op=$(( (REPLY + 5) / 10 ))
  __tt_warp_unpictured "$pal" && [[ -f $TTHEME_WARP_THEMES/$REPLY ]] || return 1
  if (( ! ${bgoff[$name]:-0} )); then
    __tt_warp_saved "$name" "$W" "$H"
    img=$REPLY
    __tt_warp_laid "$pal" "$img"
    out=$REPLY
    if [[ ! -r $out && ! -r $img ]]; then
      img=${bgsrc[$name]}
      __tt_bg_dim "$img" && (( W && H )) || return 1
      wh=(${bgdim[$img]})
      __tt_bg_frame "${wh[@]}" "$W" "$H" "${bgsize[$name]}" "${bgpos[$name]}" contain "${bgfocus[$name]}"
      fr=($REPLY)
      canvas=${W}x$H
      printf -v place '%dx%d%+d%+d' "${fr[@]}"
    fi
  fi
  __tt_warp_ask view "$pal" "$out" "$op" "$img" "$canvas" "$place"
}

__tt_warp_ask() {
  local view="$2 ${3-} ${4-}" theme REPLY
  if [[ $1 == plain ]]; then
    ! __tt_pv_bg_busy && [[ -z $TTHEME_WARP_SHOWING ]] || __tt_bg_ask '' __tt_warp_plain "$2"
    return 0
  fi
  ! __tt_pv_bg_busy && [[ $view == "$TTHEME_WARP_VIEW" ]] && return 0
  [[ -z ${TTHEME_BG_FAILED[$view]-} ]] || return 1
  theme=${TTHEME_WARP_KNOWN[$view]-}
  if [[ -z $theme || ! -e $TTHEME_WARP_THEMES/$theme ]]; then
    __tt_bg_file "$2"
    theme=ttheme-$REPLY.view-$$-$(( ++TTHEME_WARP_VIEWS )).yaml
    TTHEME_WARP_MADE+=("$theme") TTHEME_WARP_KNOWN[$view]=$theme
  fi
  [[ -z $3 || -r $3 ]] || TTHEME_WARP_LAID+=("$3")
  __tt_bg_ask "$view" __tt_warp_job "$theme" "${@:2}"
}

__tt_warp_job() {
  local theme=$1 pal=$2 out=$3 op=$4 img=$5 canvas=$6 place=$7 line block spec=${TTHEME_PALETTE[$2]-} REPLY
  local -a from lines=()
  if [[ ! -e $TTHEME_WARP_THEMES/$theme ]]; then
    __tt_warp_unpictured "$pal" && [[ -f $TTHEME_WARP_THEMES/$REPLY ]] || return 1
    mapfile -t from < "$TTHEME_WARP_THEMES/$REPLY"
    for line in "${from[@]}"; do
      [[ -z $out || $line != 'name: "'*'"' ]] || line="${line%\"}$TTHEME_WARP_PICTURED\""
      lines+=("$line")
      if [[ -n $out && $line == "$TTHEME_WARP_AFTER:"* ]]; then
        printf -v block "$TTHEME_WARP_PICTURE" "$out" "$op"
        lines+=("$block")
      fi
    done
    __tt_put "$TTHEME_WARP_THEMES/$theme" "${lines[@]}" || return 1
  fi
  if [[ -n $out && ! -r $out ]]; then
    __tt_cli flatten "$img" "$out" "${spec%% *}" 1 ${canvas:+"$canvas"} ${place:+"$place"} > /dev/null 2>&1 || return 1
  fi
  __tt_warp_ripe "$TTHEME_WARP_THEMES/$theme"
  __tt_warp_here || return 0
  __tt_warp_ref "$theme" "$pal"
  __tt_warp_write "$REPLY" || return 1
  __tt_warp_record "$pal" "$theme"
}

__tt_warp_plain() {
  local REPLY want
  local -a reply TTHEME_WARP_LINES
  __tt_warp_here && __tt_warp_want "$1" || return 0
  want=$REPLY
  if ! __tt_warp_read || ! __tt_warp_says "$want"; then
    [[ $want != *'path = "ttheme-'* ]] || { __tt_warp_path "$want"; __tt_warp_ripe "$TTHEME_WARP_THEMES/$REPLY"; }
    __tt_warp_write "$want" || return 1
  fi
  __tt_warp_record "$1"
}

__tt_bg_done() {
  local REPLY theme=${TTHEME_WARP_KNOWN[${1:--}]-}
  local -a reply TTHEME_WARP_LINES
  bgname=''
  if [[ -z $1 ]]; then
    TTHEME_WARP_SHOWING='' TTHEME_WARP_VIEW=''
    return 0
  fi
  if __tt_warp_read && [[ -n $theme && $REPLY == *"path = \"$theme\""* ]]; then
    TTHEME_WARP_SHOWING=$theme TTHEME_WARP_VIEW=$1
  elif __tt_warp_here; then
    TTHEME_BG_FAILED[$1]=1
  fi
}

__tt_warp_unview() {
  __tt_bg_settle
  [[ -n $TTHEME_WARP_SHOWING ]] || return 0
  [[ -z ${1-} ]] || __tt_apply "$1"
  rm -f -- "$TTHEME_WARP_THEMES/$TTHEME_WARP_SHOWING" 2> /dev/null
  TTHEME_WARP_SHOWING='' TTHEME_WARP_VIEW=''
}

__tt_pv_bg_show() {
  (( bgcw )) || return 0
  local spec=${TTHEME_PALETTE[${1%:*}]-} want REPLY
  local -a reply TTHEME_WARP_LINES
  bgname=$1
  if __tt_warp_tuned "$1"; then
    __tt_warp_view "$1" && applied=$spec painted=$spec
  elif [[ $spec == "$applied" ]]; then
    if [[ -n $TTHEME_WARP_SHOWING ]] || __tt_pv_bg_busy; then
      __tt_warp_ask plain "${1%:*}"
    elif __tt_warp_wearing && [[ $REPLY == "${1%:*}" ]]; then
      __tt_warp_value "${1%:*}"
      want=$REPLY
      __tt_warp_read
      __tt_warp_says "$want" || __tt_warp_set "$want"
    fi
  fi
  return 0
}

__tt_pv_bg_close() {
  local cut=$bgcut
  local -a made laid
  __tt_bg_settle
  [[ -n $bgname && ( -n ${bgedit[$bgname]+x} || ${bgview[${bgname%:*}]-} == "$bgname" ) ]] || __tt_warp_unview "$applied"
  (( ! bgcw )) || { printf '\e_Ga=d,d=A,q=2\e\\'; __tt_pv_bg_lost; }
  [[ -z $cut ]] || { ( { sleep 10; rm -rf -- "$cut"; } < /dev/null > /dev/null 2>&1 & ); bgcut=''; }
  __tt_bg_quiet
  (( ${#TTHEME_WARP_LAID[@]} + ${#TTHEME_WARP_MADE[@]} )) || return 0
  made=("${TTHEME_WARP_MADE[@]}") laid=("${TTHEME_WARP_LAID[@]}")
  TTHEME_WARP_MADE=() TTHEME_WARP_LAID=() TTHEME_WARP_KNOWN=()
  ( { sleep 10; __tt_warp_sweep "${made[@]}" -- "${laid[@]}"; } < /dev/null > /dev/null 2>&1 & )
}

__tt_warp_sweep() {
  local file REPLY path=$'\n  path: "([^"]+)"'
  local -a reply TTHEME_WARP_LINES
  local -A used=()
  __tt_warp_read
  while (( $# )) && [[ $1 != -- ]]; do
    [[ $REPLY == *"path = \"$1\""* ]] || rm -f -- "$TTHEME_WARP_THEMES/$1" 2> /dev/null
    shift
  done
  (( ! $# )) || shift
  for file in "$TTHEME_WARP_THEMES"/ttheme-*.yaml; do
    __tt_read "$file" && [[ $REPLY =~ $path ]] && used[${BASH_REMATCH[1]}]=1
  done
  for file; do
    [[ -n ${used[$file]-} ]] || rm -f -- "$file" 2> /dev/null
  done
}
