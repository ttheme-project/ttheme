__tt_keepable() { (( ${TTHEME_TERMINALS[(Ie)windows-terminal]} )) }

__tt_reloaded() {
  [[ -n $TTHEME_PAINTED ]] || return 0
  [[ $1 == behind ]] || __tt_await_reset 20
  __tt_repaint
}

__tt_tab_own() {
  [[ " $TTHEME_WT_OWN_TABS " == *' * '* || ( -n $WT_PROFILE_ID && " ${(L)TTHEME_WT_OWN_TABS} " == *" ${(L)WT_PROFILE_ID} "* ) ]]
}

__tt_tab_color() {
  REPLY=""
  if [[ $TTHEME_TAB_COLOR == off && -n $TTHEME_TAB_TINTED ]]; then
    unset TTHEME_TAB_TINTED
    REPLY=$'\e]104;264\e\\'
    return 0
  fi
  [[ $TTHEME_TAB_COLOR != off && $1 == '#'?????? ]] && ! __tt_tab_own || return 0
  typeset -gx TTHEME_TAB_TINTED=1
  REPLY=$'\e]4;264;'$1$'\e\\'
}

__tt_tab_reset() {
  REPLY=""
  [[ -n $TTHEME_TAB_TINTED$TTHEME_PAINTED ]] || return 0
  unset TTHEME_TAB_TINTED
  REPLY=$'\e]104;264\e\\'
}
