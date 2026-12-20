__tt_tecolot_wired() { (( ${TTHEME_TERMINALS[(Ie)tecolot]} )) }

__tt_keepable() { __tt_tecolot_wired }

__tt_takes_default() {
  local REPLY ask=""
  local -a p=(${(L)=TTHEME_PALETTE[$TTHEME_STARTUP]})
  local -A got
  local -i i
  (( ${#p} >= 20 && ! TTHEME_TMUX )) || return 1
  for i in {0..15}; do ask+=$'\e]4;'$i$';?\e\\'; done
  __tt_ask $ask || return 1
  __tt_colors "$REPLY"
  for i in {0..15}; do
    [[ ${got[4;$i]} == $p[i+5] ]] || return 1
  done
}
