source "$TTHEME_CODE/adapters/_startup.bash"

__tt_kept TTHEME_FOOT_SELECTED

__tt_foot_wired() { [[ -n ${TTHEME_FOOT_WIRED-} ]] && __tt_in foot "${TTHEME_TERMINALS[@]}"; }

__tt_keepable() { __tt_foot_wired; }

__tt_foot_ours() {
  local spec
  for spec in "${TTHEME_PALETTE[@]}" "${TTHEME_PALETTE_OTHER[@]}"; do
    [[ $spec != "$1 "* ]] || return 0
  done
  return 1
}

__tt_apply() {
  if [[ -n ${TTHEME_FOOT_SELECTED-} ]]; then
    __tt_out $'\e]119\e\\'
    TTHEME_FOOT_SELECTED=''
  fi
  __tt_osc_apply "$@"
}

__tt_reset_codes() {
  REPLY=$'\e]119\e\\'
  TTHEME_FOOT_SELECTED=''
}

__tt_reset_landed() {
  local REPLY out bg i
  local -a p
  [[ -z $TTHEME_STARTUP ]] && __tt_foot_wired && (( ! TTHEME_TMUX )) || return 0
  __tt_query_bg || return 0
  bg=${REPLY,,}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  __tt_foot_ours "$bg" || return 0
  if [[ ${TTHEME_APPEARANCE_SEEN:-${TTHEME_FOOT_OWN_FIRST-}} == light ]]; then
    p=(${TTHEME_FOOT_OWN_LIGHT-})
  else
    p=(${TTHEME_FOOT_OWN_DARK-})
  fi
  (( ${#p[@]} >= 20 )) || return 0
  out=$'\e]11;'${p[0]}$'\e\\\e]10;'${p[1]}$'\e\\'
  [[ ${p[2]} == - ]] || out+=$'\e]12;'${p[2]}$'\e\\'
  if [[ ${p[3]} == - ]]; then
    out+=$'\e]17;'${p[1]}$'\e\\\e]19;'${p[0]}$'\e\\'
    TTHEME_FOOT_SELECTED=1
  else
    out+=$'\e]17;'${p[3]}$'\e\\'
  fi
  for i in {0..15}; do out+=$'\e]4;'$i';'${p[i + 4]}$'\e\\'; done
  __tt_out "$out"
}
