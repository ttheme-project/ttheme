__tt_orca_wired() { (( ${TTHEME_TERMINALS[(Ie)orca]} )) }

__tt_keepable() { __tt_orca_wired }

__tt_takes_default() { __tt_orca_wired }

__tt_reloaded() {
  local -a at
  [[ -n $TTHEME_PAINTED && -n $TTHEME_SPEC ]] && __tt_orca_wired || return 0
  if [[ $1 != behind ]] && zmodload -F zsh/stat b:zstat 2>/dev/null && zmodload zsh/datetime 2>/dev/null &&
    zstat -F %s.%N -A at +mtime -- $TTHEME_DATA/terminals/orca/themes/ttheme.json 2>/dev/null && (( EPOCHREALTIME - at[1] < 2 )); then
    __tt_await_reset 30
  fi
  __tt_repaint
}
