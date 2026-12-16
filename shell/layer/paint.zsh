__tt_put() {
  local f=${1:A}
  shift
  [[ -n $TTHEME_WRITES ]] && print -rl -- $f.$$ $f >> $TTHEME_WRITES
  if zmodload -F zsh/files b:zf_mv 2>/dev/null; then
    print -rl -- "$@" >| $f.$$ && zf_mv -f -- $f.$$ $f && return 0
  else
    print -rl -- "$@" >| $f.$$ && command mv -f -- $f.$$ $f && return 0
  fi
  command rm -f -- $f.$$ 2>/dev/null
  return 1
}

__tt_heard_as() { REPLY=${TTHEME_STARTUP:--}${TTHEME_STARTUP:+:${TTHEME_PALETTE[$TTHEME_STARTUP]%% *}} }

__tt_recall() {
  local f=$TTHEME_STATE_DIR/colors.$TTHEME_ADAPTER line
  REPLY=""
  [[ -o zle && -r $f && -z $TTHEME_PAINTED && ( $TTHEME_TAB_PALETTE == off || -z $TTHEME_STARTUP ) ]] && (( ! TTHEME_TMUX )) && __tt_active || return 1
  line=$(<$f)
  __tt_heard_as
  [[ $line == "$REPLY "?* ]] || { REPLY=""; return 1 }
  REPLY=${line#* }
}

__tt_remember() {
  local REPLY
  __tt_heard_as
  local f=$TTHEME_STATE_DIR/colors.$TTHEME_ADAPTER line="$REPLY $1"
  [[ -n $1 && -z $TTHEME_PAINTED ]] && (( ! TTHEME_TMUX )) || return 0
  [[ -r $f && "$(<$f)" == "$line" ]] && return 0
  [[ -d $TTHEME_STATE_DIR ]] || mkdir -p $TTHEME_STATE_DIR 2>/dev/null
  __tt_put $f "$line" 2>/dev/null
}

__tt_listen() {
  local REPLY
  if __tt_recall; then
    TTHEME_RECHECK=1
  else
    __tt_hear || { [[ -n $TTHEME_OWED ]] && TTHEME_RECHECK=1; return 1 }
    __tt_remember "$REPLY"
  fi
  TTHEME_HEARD=$REPLY
  __tt_heard "$REPLY"
}

__tt_wearing() {
  local spec
  [[ -n $1 ]] || return 1
  [[ -n $TTHEME_STARTUP && ${TTHEME_PALETTE[$TTHEME_STARTUP]%% *} == "$1" ]] && { REPLY=$TTHEME_PALETTE[$TTHEME_STARTUP]; return 0 }
  spec=${TTHEME_PALETTE[(r)${(b)1} *]}
  [[ -n $spec ]] && { REPLY=$spec; return 0 }
  (( TTHEME_MODE_SYSTEM )) && __tt_reports_appearance && __tt_stale $1
}

__tt_stale() {
  local k other=$TTHEME_STARTUP_OTHER
  [[ -n $1 ]] || return 1
  [[ -n $TTHEME_STARTUP ]] && (( TTHEME_PALETTES_IN )) && other=${TTHEME_PALETTE_OTHER[$TTHEME_STARTUP]}
  [[ -n $TTHEME_STARTUP && ${other%% *} == "$1" && -n ${TTHEME_PALETTE[$TTHEME_STARTUP]} ]] && { REPLY=$TTHEME_PALETTE[$TTHEME_STARTUP]; return 0 }
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  for k in ${(k)TTHEME_PALETTE_OTHER[(R)${(b)1} *]}; do
    [[ -n ${TTHEME_PALETTE[$k]} ]] && { REPLY=$TTHEME_PALETTE[$k]; return 0 }
  done
  return 1
}

__tt_recheck() {
  local REPLY heard=$TTHEME_HEARD was="" now
  TTHEME_RECHECK=0
  [[ -z $TTHEME_PAINTED ]] && __tt_hear || return 0
  [[ $REPLY == "$heard" ]] && return 0
  now=$REPLY
  __tt_remember "$now"
  TTHEME_HEARD=$now
  __tt_heard "$now"
  [[ $TTHEME_TAB_PALETTE == off && -n $TTHEME_STARTUP ]] || return 0
  __tt_wearing "${heard%% *}" && was=$REPLY
  REPLY=""
  __tt_wearing "${now%% *}"
  if [[ -n $TTHEME_PIN ]]; then
    [[ $TTHEME_BASE_SPEC == "$was" ]] && TTHEME_BASE_SPEC=$REPLY
  elif [[ $TTHEME_SPEC == "$was" ]]; then
    TTHEME_SPEC=$REPLY
    __tt_sync
  fi
}

__tt_mend() {
  local REPLY ask=$'\e]11;?\e\\\e]12;?\e\\'
  local -a p=(${(L)=TTHEME_SPEC})
  local -A got
  local -i i
  TTHEME_RAN=0
  [[ -n $TTHEME_PAINTED ]] && (( ${#p} >= 20 )) && __tt_reverts || return 0
  for i in {0..15}; do ask+=$'\e]4;'$i$';?\e\\'; done
  __tt_ask $ask || return 0
  __tt_colors "$REPLY"
  [[ $p[1] == - || ${got[11]:-$p[1]} == $p[1] ]] && [[ ${got[12]:-$p[3]} == $p[3] ]] || { __tt_apply "$TTHEME_SPEC"; return }
  for i in {0..15}; do
    [[ ${got[4;$i]:-$p[i+5]} == $p[i+5] ]] || { __tt_apply "$TTHEME_SPEC"; return }
  done
}
