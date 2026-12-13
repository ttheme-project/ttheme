__tt_takes_default() { __tt_keepable && __tt_osc_reset }

__tt_reset_codes() { REPLY="" }

__tt_reset_landed() { : }

__tt_osc_reset() {
  local REPLY spec=${TTHEME_STARTUP:+${TTHEME_PALETTE[$TTHEME_STARTUP]}}
  if __tt_keepable && [[ -n $spec ]]; then
    __tt_apply "$spec"
  else
    __tt_worn ""
    __tt_reset_codes
    local codes=$REPLY
    __tt_more_resets
    __tt_out $'\e]104\e\\\e]110\e\\\e]111\e\\\e]112\e\\\e]117\e\\'$codes$REPLY
    __tt_reset_landed
  fi
  unset TTHEME_PAINTED
  (( TTHEME_TMUX )) && tmux set -qu @ttheme_bg 2>/dev/null
  return 0
}

__tt_heard() {
  local spec=${TTHEME_STARTUP:+${TTHEME_PALETTE[$TTHEME_STARTUP]}} bg=${1%% *}
  [[ -n $bg && -n $spec && -z $TTHEME_PAINTED && $bg != "${spec%% *}" ]] && __tt_keepable && (( ! TTHEME_TMUX )) || return 0
  __tt_osc_reset
  TTHEME_HEARD=$spec
  return 0
}
