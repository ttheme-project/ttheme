__tt_orca_wired() { (( ${TTHEME_TERMINALS[(Ie)orca]} )) }

__tt_keepable() { __tt_orca_wired }

__tt_follows_focus() { return 0 }

__tt_reports_appearance() { (( ! TTHEME_TMUX )) }

__tt_appearance_resets() { return 0 }

__tt_appearance_of() { return 1 }

__tt_takes_default() { __tt_orca_wired }

__tt_reloaded() {
  local REPLY
  local -a at
  integer i
  [[ -n $TTHEME_PAINTED && -n $TTHEME_SPEC ]] && __tt_orca_wired || return 0
  if [[ $1 != behind ]] && zmodload -F zsh/stat b:zstat 2>/dev/null && zmodload zsh/datetime 2>/dev/null &&
    zmodload -F zsh/zselect b:zselect 2>/dev/null &&
    zstat -F %s.%N -A at +mtime -- $TTHEME_DATA/terminals/orca/themes/ttheme.json 2>/dev/null && (( EPOCHREALTIME - at[1] < 2 )); then
    for (( i = 0; i < 30; i++ )); do
      __tt_query_bg && [[ ${(L)REPLY} == ${(L)${TTHEME_SPEC%% *}} ]] || break
      zselect -t 5
    done
  fi
  __tt_repaint
}
