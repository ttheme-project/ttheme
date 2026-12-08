__tt_keepable() { (( ${TTHEME_TERMINALS[(Ie)windows-terminal]} )) }

__tt_reloaded() {
  [[ -n $TTHEME_PAINTED ]] || return 0
  [[ $1 == behind ]] || __tt_await_reset 20
  __tt_repaint
}

__tt_holds() { return 1 }

