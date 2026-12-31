__tt_put() {
  local file=$1
  shift
  [[ ! -L $file ]] || file=$(readlink -f -- "$file")
  [[ -z ${TTHEME_WRITES-} ]] || printf '%s\n' "$file.$$" "$file" >> "$TTHEME_WRITES"
  printf '%s\n' "$@" >| "$file.$$" && command mv -f -- "$file.$$" "$file" && return 0
  command rm -f -- "$file.$$" 2> /dev/null
  return 1
}

__tt_startup_spec() { REPLY=${TTHEME_PALETTE[${TTHEME_STARTUP:--}]-}; }

__tt_heard_as() {
  __tt_startup_spec
  REPLY=${TTHEME_STARTUP:--}${TTHEME_STARTUP:+:${REPLY%% *}}
}

__tt_editing() { [[ -o emacs || -o vi ]]; }

__tt_recall() {
  local file=$TTHEME_STATE_DIR/colors.$TTHEME_ADAPTER line
  REPLY=''
  __tt_editing && [[ -r $file && -z ${TTHEME_PAINTED-} && ( $TTHEME_TAB_PALETTE == off || -z $TTHEME_STARTUP ) ]] && (( ! TTHEME_TMUX )) && __tt_active || return 1
  __tt_read "$file"
  line=$REPLY
  __tt_heard_as
  [[ $line == "$REPLY "?* ]] || { REPLY=''; return 1; }
  REPLY=${line#* }
}

__tt_remember() {
  local REPLY file=$TTHEME_STATE_DIR/colors.$TTHEME_ADAPTER line
  [[ -n $1 && -z ${TTHEME_PAINTED-} ]] && (( ! TTHEME_TMUX )) || return 0
  __tt_heard_as
  line="$REPLY $1"
  __tt_read "$file" && [[ $REPLY == "$line" ]] && return 0
  [[ -d $TTHEME_STATE_DIR ]] || mkdir -p "$TTHEME_STATE_DIR" 2> /dev/null
  __tt_put "$file" "$line" 2> /dev/null
}

__tt_listen() {
  local REPLY
  if __tt_recall; then
    TTHEME_RECHECK=1
  else
    __tt_hear || { [[ -z $TTHEME_OWED ]] || TTHEME_RECHECK=1; return 1; }
    __tt_remember "$REPLY"
  fi
  TTHEME_HEARD=$REPLY
  __tt_heard "$REPLY"
}

__tt_wearing() {
  local spec bg=$1
  [[ -n $bg ]] || return 1
  __tt_startup_spec
  [[ -z $TTHEME_STARTUP || ${REPLY%% *} != "$bg" ]] || return 0
  for spec in "${TTHEME_PALETTE[@]}"; do
    [[ $spec != "$bg "* ]] || { REPLY=$spec; return 0; }
  done
  REPLY=''
  (( TTHEME_MODE_SYSTEM )) && __tt_reports_appearance && __tt_stale "$bg"
}

__tt_stale() {
  local name other=$TTHEME_STARTUP_OTHER
  [[ -n $1 ]] || return 1
  [[ -z $TTHEME_STARTUP ]] || (( ! TTHEME_PALETTES_IN )) || other=${TTHEME_PALETTE_OTHER[$TTHEME_STARTUP]-}
  if [[ -n $TTHEME_STARTUP && ${other%% *} == "$1" && -n ${TTHEME_PALETTE[$TTHEME_STARTUP]-} ]]; then
    REPLY=${TTHEME_PALETTE[$TTHEME_STARTUP]}
    return 0
  fi
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  for name in "${!TTHEME_PALETTE_OTHER[@]}"; do
    [[ ${TTHEME_PALETTE_OTHER[$name]} == "$1 "* && -n ${TTHEME_PALETTE[$name]-} ]] || continue
    REPLY=${TTHEME_PALETTE[$name]}
    return 0
  done
  return 1
}

__tt_recheck() {
  local REPLY heard=$TTHEME_HEARD was='' now
  TTHEME_RECHECK=0
  [[ -z ${TTHEME_PAINTED-} ]] && __tt_hear || return 0
  [[ $REPLY != "$heard" ]] || return 0
  now=$REPLY
  __tt_remember "$now"
  TTHEME_HEARD=$now
  __tt_heard "$now"
  [[ $TTHEME_TAB_PALETTE == off && -n $TTHEME_STARTUP ]] || return 0
  ! __tt_wearing "${heard%% *}" || was=$REPLY
  __tt_wearing "${now%% *}" || REPLY=''
  if [[ -n $TTHEME_PIN ]]; then
    [[ $TTHEME_BASE_SPEC != "$was" ]] || TTHEME_BASE_SPEC=$REPLY
  elif [[ $TTHEME_SPEC == "$was" ]]; then
    TTHEME_SPEC=$REPLY
    __tt_sync
  fi
}

__tt_mend() {
  local REPLY ask=$'\e]11;?\e\\\e]12;?\e\\' i
  local -a p=(${TTHEME_SPEC,,})
  local -A got=()
  TTHEME_RAN=0
  (( ! TTHEME_TMUX && ${#p[@]} >= 20 )) && [[ -n ${TTHEME_PAINTED-} ]] && __tt_reverts || return 0
  for i in {0..15}; do ask+=$'\e]4;'$i$';?\e\\'; done
  __tt_ask "$ask" || return 0
  __tt_colors "$REPLY"
  if [[ ${p[0]} != - && ${got[11]:-${p[0]}} != "${p[0]}" || ${got[12]:-${p[2]}} != "${p[2]}" ]]; then
    __tt_apply "$TTHEME_SPEC"
    return $?
  fi
  for i in {0..15}; do
    [[ ${got["4;$i"]:-${p[i + 4]}} == "${p[i + 4]}" ]] || { __tt_apply "$TTHEME_SPEC"; return $?; }
  done
}
