__tt_clip() {
  local c out=""
  local -i i n=${#1} w=0 cw
  REPLY=$1
  for (( i = 1; i <= n; i++ )); do
    c=${1[i]}
    if [[ $c == $'\e' ]]; then
      while (( i < n )) && [[ ${1[i]} != [A-Za-z] || ${1[i]} == $'\e' ]]; do (( ++i )); done
      continue
    fi
    (( w += ${(m)#c} ))
  done
  (( w <= $2 )) && return 0
  w=0
  for (( i = 1; i <= n; i++ )); do
    c=${1[i]}
    if [[ $c == $'\e' ]]; then
      out+=$c
      while (( i < n )); do
        (( ++i ))
        out+=${1[i]}
        [[ ${1[i]} == [A-Za-z] ]] && break
      done
      continue
    fi
    cw=${(m)#c}
    (( w + cw > $2 - 1 )) && break
    out+=$c
    (( w += cw ))
  done
  REPLY=$out…
  [[ $1 == *$'\e'* ]] && REPLY+=$TTHEME_SGR[reset]
  return 1
}

__tt_caps() {
  [[ ${TTHEME_KEYS:-auto} == mac ]] && return 0
  [[ ${TTHEME_KEYS:-auto} == auto && $OSTYPE == darwin* && -z $SSH_CONNECTION$SSH_CLIENT$SSH_TTY ]]
}

__tt_chord() {
  local t=$1 k m g held=""
  local -a parts
  parts=("${(@s:+:)t}")
  (( ${#parts} >= 2 )) || return 1
  k=$parts[-1]
  parts[-1]=()
  [[ -n $k ]] || return 1
  for m in "${parts[@]}"; do
    (( ${TTHEME_KEYMODS[(Ie)$m]} % 2 )) || return 1
  done
  for m g in $TTHEME_KEYMODS; do
    (( ${parts[(Ie)$m]} )) && held+="$g + "
  done
  if [[ $k != *[^a-z]* && -n ${TTHEME_KEYCAPS[$k]} ]]; then
    k=$TTHEME_KEYCAPS[$k]
  fi
  REPLY=$held$k
}

__tt_cap() {
  local t
  local -a out=()
  REPLY=$1
  __tt_caps || return 0
  for t in "${(@s: :)1}"; do
    if [[ -n $t && $t != *[^a-z]* && -n ${TTHEME_KEYCAPS[$t]} ]]; then
      out+=($TTHEME_KEYCAPS[$t])
    elif __tt_chord $t; then
      out+=($REPLY)
    else
      out+=("$t")
    fi
  done
  REPLY=${(j: :)out}
}

__tt_capped() {
  local rest=$1 out="" gap word shown
  local -i start=1
  REPLY=$1
  __tt_caps || return 0
  while [[ -n $rest ]]; do
    gap=${rest%%[^[:space:]]*}
    if [[ -n $gap ]]; then
      (( ${#gap} >= 2 )) && start=1
      out+=$gap rest=${rest:${#gap}}
      continue
    fi
    word=${rest%%[[:space:]]*}
    rest=${rest:${#word}}
    if (( start )) && [[ $word != *[^a-z]* && -n ${TTHEME_KEYCAPS[$word]} ]]; then
      shown=$TTHEME_KEYCAPS[$word]
    elif __tt_chord $word; then
      shown=$REPLY
    else
      shown=$word
    fi
    out+=$shown
    if [[ $word == — || $word == / || $word == *[,:.?!] ]]; then
      start=1
    else
      start=0
    fi
  done
  REPLY=$out
}
