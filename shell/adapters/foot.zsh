__tt_foot_wired() { [[ -n $TTHEME_FOOT_WIRED ]] && (( ${TTHEME_TERMINALS[(Ie)foot]} )) }

__tt_keepable() { __tt_foot_wired }

__tt_follows_focus() { return 0 }

__tt_reports_appearance() { (( ! TTHEME_TMUX )) }

__tt_appearance_resets() { return 0 }

__tt_appearance_of() { return 1 }

__tt_takes_default() { __tt_foot_wired && __tt_osc_reset }

__tt_apply() {
  if [[ -n $TTHEME_FOOT_SELECTED ]]; then
    __tt_out $'\e]119\e\\'
    unset TTHEME_FOOT_SELECTED
  fi
  __tt_osc_apply "$@"
}

__tt_osc_reset() {
  local spec=${TTHEME_STARTUP:+${TTHEME_PALETTE[$TTHEME_STARTUP]}}
  if __tt_foot_wired && [[ -n $spec ]]; then
    __tt_apply "$spec"
  else
    __tt_worn ""
    __tt_out $'\e]104\e\\\e]110\e\\\e]111\e\\\e]112\e\\\e]117\e\\\e]119\e\\'
    unset TTHEME_FOOT_SELECTED
  fi
  unset TTHEME_PAINTED
  (( TTHEME_TMUX )) && tmux set -qu @ttheme_bg 2>/dev/null
  return 0
}

__tt_reset_reloaded() {
  local REPLY out bg
  local -a p
  integer i
  __tt_osc_reset
  [[ -n $1 && -z $TTHEME_STARTUP ]] && __tt_foot_wired && (( ! TTHEME_TMUX )) || return 0
  __tt_query_bg || return 0
  bg=${(L)REPLY}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  [[ -n ${TTHEME_PALETTE[(r)${(b)bg} *]}${TTHEME_PALETTE_OTHER[(r)${(b)bg} *]} ]] || return 0
  if [[ ${TTHEME_APPEARANCE_SEEN:-$TTHEME_FOOT_OWN_FIRST} == light ]]; then
    p=(${=TTHEME_FOOT_OWN_LIGHT})
  else
    p=(${=TTHEME_FOOT_OWN_DARK})
  fi
  (( ${#p} >= 20 )) || return 0
  out=$'\e]11;'$p[1]$'\e\\\e]10;'$p[2]$'\e\\'
  [[ $p[3] == - ]] || out+=$'\e]12;'$p[3]$'\e\\'
  if [[ $p[4] == - ]]; then
    out+=$'\e]17;'$p[2]$'\e\\\e]19;'$p[1]$'\e\\'
    typeset -g TTHEME_FOOT_SELECTED=1
  else
    out+=$'\e]17;'$p[4]$'\e\\'
  fi
  for i in {0..15}; do out+=$'\e]4;'$i';'$p[i+5]$'\e\\'; done
  __tt_out "$out"
}

__tt_heard() {
  local spec=${TTHEME_STARTUP:+${TTHEME_PALETTE[$TTHEME_STARTUP]}} bg=${1%% *}
  [[ -n $bg && -n $spec && -z $TTHEME_PAINTED && $bg != "${spec%% *}" ]] && __tt_foot_wired && (( ! TTHEME_TMUX )) || return 0
  __tt_osc_reset
  TTHEME_HEARD=$spec
  return 0
}
