__tt_kept TTHEME_ORCA_THEME
__tt_kept -i TTHEME_ORCA_MOVED=0

__tt_orca_wired() { __tt_in orca "${TTHEME_TERMINALS[@]}"; }

__tt_keepable() { __tt_orca_wired; }

__tt_takes_default() { __tt_orca_wired; }

__tt_orca_moved() {
  local REPLY
  __tt_read "$TTHEME_DATA/terminals/orca/themes/ttheme.json"
  [[ $REPLY != "$TTHEME_ORCA_THEME" ]] || return 0
  TTHEME_ORCA_THEME=$REPLY
  __tt_table_at
  REPLY=${REPLY##* }
  [[ $REPLY != +([0-9]) ]] || TTHEME_ORCA_MOVED=$REPLY
}

__tt_reloaded() {
  __tt_orca_moved
  [[ -n ${TTHEME_PAINTED-} && -n $TTHEME_SPEC ]] && __tt_orca_wired || return 0
  if [[ ${1-} != behind ]] && (( ${EPOCHREALTIME/[.,]} / 1000 - TTHEME_ORCA_MOVED < 2000 )); then
    TTHEME_ORCA_MOVED=0
    __tt_await_reset 30
  fi
  __tt_repaint
}

__tt_trap() {
  if [[ "${TTHEME_TRAPPED[*]}" != *__orca_osc133_preexec* ]]; then
    __tt_trap_add
  elif [[ ${__orca_user_debug_trap-} != *'__tt_debug '* ]]; then
    declare -g __orca_user_debug_trap=${__orca_user_debug_trap:+$__orca_user_debug_trap$'\n'}'__tt_debug 0 "$_"'
  fi
}

[[ -n $TTHEME_ORCA_THEME ]] || __tt_orca_moved
