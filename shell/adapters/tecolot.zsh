__tt_kept TTHEME_TECOLOT_OWNED

__tt_tecolot_wired() { (( ${TTHEME_TERMINALS[(Ie)tecolot]} )) }

__tt_keepable() { __tt_tecolot_wired }

__tt_os_followable() { [[ -n $TECOLOT_RESOURCES_DIR ]] }

__tt_takes_default() {
  local REPLY ask=$'\e]11;?\e\\'
  local -a p=(${(L)=TTHEME_PALETTE[$TTHEME_STARTUP]})
  local -A got
  local -i i
  (( ${#p} >= 20 && ! TTHEME_TMUX )) || return 1
  if [[ -n $TTHEME_TECOLOT_OWNED ]]; then
    __tt_out $'\e]104\e\\\e]110\e\\\e]111\e\\\e]112\e\\'
    unset TTHEME_TECOLOT_OWNED
  fi
  for i in {0..15}; do ask+=$'\e]4;'$i$';?\e\\'; done
  __tt_ask $ask || return 1
  __tt_colors "$REPLY"
  for i in {0..15}; do
    [[ ${got[4;$i]} == $p[i+5] ]] && continue
    [[ -z $TTHEME_SPEC ]] || return 1
    (( TTHEME_PALETTES_IN )) || __tt_palettes
    __tt_wearing "$got[11]" && TTHEME_SPEC=$REPLY
    return 1
  done
}

__tt_reset_landed() {
  local REPLY bg mode=${TTHEME_APPEARANCE_SEEN:-dark} f=$TTHEME_STATE_DIR/os-appearance
  local -a p
  unset TTHEME_TECOLOT_OWNED
  [[ -z $TTHEME_STARTUP ]] && __tt_tecolot_wired && (( ! TTHEME_TMUX )) || return 0
  [[ -r $f ]] && mode=$(<$f)
  if [[ $mode == light ]]; then
    p=(${=TTHEME_TECOLOT_OWN_LIGHT})
  else
    p=(${=TTHEME_TECOLOT_OWN_DARK})
  fi
  (( ${#p} >= 20 )) || return 0
  __tt_query_bg || return 0
  bg=${(L)REPLY}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  [[ -n ${TTHEME_PALETTE[(r)${(b)bg} *]}${TTHEME_PALETTE_OTHER[(r)${(b)bg} *]} ]] || return 0
  __tt_osc_colors "${(j: :)p}"
  __tt_out "$REPLY"
  typeset -g TTHEME_TECOLOT_OWNED=1
}

__tt_os_put_back() {
  local REPLY bg
  integer i
  zmodload -F zsh/zselect b:zselect 2>/dev/null || return 0
  if [[ -n $TTHEME_PAINTED ]]; then
    (( TTHEME_MODE_SYSTEM )) && return 0
    __tt_await_reset 30
    __tt_apply "$TTHEME_SPEC"
  elif [[ -z $TTHEME_STARTUP && -n $TTHEME_TECOLOT_OWNED ]]; then
    (( TTHEME_PALETTES_IN )) || __tt_palettes
    for (( i = 0; i < 30; i++ )); do
      __tt_query_bg || return 0
      bg=${(L)REPLY}
      [[ -n ${TTHEME_PALETTE[(r)${(b)bg} *]}${TTHEME_PALETTE_OTHER[(r)${(b)bg} *]} ]] && break
      zselect -t 5
    done
    __tt_osc_reset
  fi
}
