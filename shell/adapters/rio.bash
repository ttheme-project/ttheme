__tt_keepable() { __tt_in rio "${TTHEME_TERMINALS[@]}"; }

__tt_rio_settle() {
  local REPLY
  local -i late
  __tt_table_at
  REPLY=${REPLY##* }
  [[ $REPLY == +([0-9]) ]] || return 0
  late=$(( REPLY + 350 - ${EPOCHREALTIME/[.,]} / 1000 ))
  (( late > 0 && late < 1000 )) || return 0
  printf -v REPLY '0.%03d' "$late"
  __tt_nap "$REPLY"
  return 0
}

__tt_apply() {
  __tt_rio_settle
  __tt_osc_apply "$@"
}

__tt_reloaded() {
  [[ -n ${TTHEME_PAINTED-} && -n $TTHEME_SPEC ]] || return 0
  __tt_apply "$TTHEME_SPEC"
}
