__tt_empty() {
  print -u2 'ttheme: no palettes installed yet, run `ttheme` in a terminal to pick some, or `ttheme add <palette>`'
  return 1
}

__tt_name_of() { REPLY=${${(k)TTHEME_PALETTE[(re)$1]}:-${${${(k)TTHEME_LOOK[(re)$1]}%:*}:-custom}} }

__tt_look_of() { REPLY=${${(k)TTHEME_LOOK[(re)$1]}:-${${(k)TTHEME_PALETTE[(re)$1]}:-custom}} }

__tt_spec_of() { REPLY=${TTHEME_LOOK[$1]:-${TTHEME_PALETTE[${1%:*}]}} }

__tt_known() { [[ -n $1 && -n ${TTHEME_LOOK[$1]}${TTHEME_PALETTE[$1]} ]] }

__tt_color() { [[ -t 1 && -z $NO_COLOR && $TERM != dumb ]] }

__tt_announce() {
  (( TTHEME_ANNOUNCE )) && [[ -t 1 ]] || return 0
  local -a p=(${=TTHEME_SPEC})
  (( ${#p} >= 20 )) || return 0
  local REPLY
  __tt_name_of "$TTHEME_SPEC"
  [[ -n ${TTHEME_PALETTE[$REPLY]} ]] || return 0
  local full=$REPLY name
  __tt_label $full
  name=$REPLY
  __tt_shelf $full
  local grp=$REPLY
  if ! __tt_color; then
    print -r -- "$name  $grp"
    return 0
  fi
  local fg=${p[2]#\#} cur=${p[3]#\#} sel=${p[4]#\#}
  printf "\033[48;2;%d;%d;%d;38;2;%d;%d;%dm %s ${TTHEME_SGR[reset]}\n${TTHEME_SGR[reverse]}${TTHEME_SGR[bold]}\033[38;2;%d;%d;%dm %s ${TTHEME_SGR[reset]}\n" \
    $((16#${sel:0:2})) $((16#${sel:2:2})) $((16#${sel:4:2})) $((16#${fg:0:2})) $((16#${fg:2:2})) $((16#${fg:4:2})) "$grp" \
    $((16#${cur:0:2})) $((16#${cur:2:2})) $((16#${cur:4:2})) "$name"
}

__tt_dir_rule() {
  local k base best="" bestlen=-1 p=${1:A}
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == /* && -n ${TTHEME_PALETTE[${TTHEME_PINS[$k]%:*}]} ]] || continue
    base=${${k%/\*\*}:A}
    if [[ $k == *"/**" ]]; then
      [[ $p == "$base" || $p == "${base%/}"/* ]] || continue
    else
      [[ $p == "$base" ]] || continue
    fi
    (( ${#base} > bestlen )) || [[ ${#base} == $bestlen && $k != *"/**" ]] || continue
    best=$k bestlen=${#base}
  done
  [[ -n $best ]] || return 1
  REPLY=$best
}

__tt_dir_sync() {
  local REPLY="" spec="" bare="" worn=$TTHEME_PIN_SPEC
  [[ -n $TTHEME_STARTUP ]] || return 0
  __tt_dir_rule "$PWD" || REPLY=""
  if [[ -n $REPLY ]]; then
    local rule=$REPLY
    __tt_spec_of "$TTHEME_PINS[$rule]"
    spec=$REPLY
    [[ $rule == "$TTHEME_PIN" && $spec == "$worn" ]] && return 0
    [[ -n $TTHEME_PIN ]] || __tt_look_keep TTHEME_BASE_SPEC TTHEME_BASE_BARE
    TTHEME_PIN=$rule TTHEME_PIN_SPEC=$spec
    [[ -n $spec && $spec != "$TTHEME_SPEC" ]] && __tt_wear "$spec"
    return 0
  fi
  [[ -n $TTHEME_PIN ]] || return 0
  spec=$TTHEME_BASE_SPEC bare=$TTHEME_BASE_BARE
  __tt_pin_forget
  [[ $TTHEME_SPEC == "$worn" ]] || return 0
  [[ -z $bare && $spec == "$TTHEME_SPEC" ]] || __tt_look_back "$spec" "$bare"
  return 0
}

__tt_bare() { [[ -z $TTHEME_PAINTED && -n $TTHEME_SPEC && $TTHEME_SPEC == "${TTHEME_PALETTE[$TTHEME_STARTUP]}" ]] }

__tt_look_keep() {
  typeset -g $1=$TTHEME_SPEC $2=""
  __tt_bare && typeset -g $2=1
  return 0
}

__tt_look_back() {
  if [[ -n $2 ]]; then
    __tt_unwear "$1"
  elif [[ -n $1 ]]; then
    __tt_wear "$1"
  else
    __tt_osc_reset
    TTHEME_SPEC=
  fi
}

__tt_unwear() {
  __tt_osc_reset
  TTHEME_SPEC=$1
  [[ $1 == "${TTHEME_PALETTE[$TTHEME_STARTUP]}" ]] || ! __tt_takes_default || TTHEME_SPEC=${TTHEME_PALETTE[$TTHEME_STARTUP]}
  __tt_sync
  return 0
}

__tt_resume() {
  local REPLY="" name=$TTHEME_STARTUP spec=${TTHEME_PALETTE[$TTHEME_STARTUP]}
  __tt_pin_forget
  __tt_pins_load
  if __tt_dir_rule "$PWD"; then
    TTHEME_PIN=$REPLY name=$TTHEME_PINS[$REPLY]
    __tt_spec_of "$name"
    name=${${TTHEME_LOOK[$name]:+$name}:-${name%:*}}
    spec=$REPLY TTHEME_PIN_SPEC=$REPLY TTHEME_BASE_SPEC=${TTHEME_PALETTE[$TTHEME_STARTUP]}
  fi
  __tt_wear "$spec" "$name" force || { __tt_reload; __tt_reloaded }
}
