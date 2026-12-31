source "$TTHEME_CODE/adapters/_bg.bash"

__tt_kept TTHEME_KITTY_SHOWN

__tt_keepable() { __tt_in kitty "${TTHEME_TERMINALS[@]}"; }

__tt_kitty_var() {
  local REPLY
  __tt_b64s "$2"
  __tt_out $'\e]1337;SetUserVar='"$1=$REPLY"$'\a'
}

__tt_shown() {
  [[ ${2-} == force || $TTHEME_KITTY_SHOWN != "$1" ]] || return 1
  TTHEME_KITTY_SHOWN=$1
  __tt_kitty_var ttheme_shown "$1"
  return 1
}

__tt_unshown() {
  TTHEME_KITTY_SHOWN=''
  __tt_kitty_var ttheme_shown ''
}

__tt_worn() {
  local REPLY=''
  [[ -z $1 ]] || __tt_name_of "$1"
  [[ -n ${TTHEME_PALETTE[${REPLY:--}]-} ]] || REPLY=''
  __tt_kitty_var ttheme_worn "$REPLY"
}

__tt_reloaded() { [[ -z $TTHEME_STARTUP ]] || __tt_kitty_var ttheme_startup "$TTHEME_STARTUP"; }

__tt_bg_shown() { REPLY=$TTHEME_KITTY_SHOWN; }

__tt_bg_refresh() { __tt_in "${TTHEME_KITTY_SHOWN%:*}" "$@" && __tt_kitty_var ttheme_shown "$TTHEME_KITTY_SHOWN"; }

__tt_bg_cells() {
  local REPLY
  __tt_ask $'\e[16t' || return 0
  [[ $REPLY =~ \[6\;0*([1-9][0-9]*)\;0*([1-9][0-9]*)t$ ]] || return 0
  bgch=${BASH_REMATCH[1]} bgcw=${BASH_REMATCH[2]}
}

__tt_bg_crop() {
  __tt_bg_send "$1"
  REPLY="$REPLY $4"
}
