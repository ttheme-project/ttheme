__tt_te_look() {
  REPLY=""
  [[ -n $tune && -n $tpick ]] || return 0
  local key color edge=follow
  __tt_pv_bg_pickkey
  key=$REPLY
  __tt_bg_coloring $tpick
  color=$REPLY
  if __tt_bg_edge_picked $tpick; then
    __tt_bg_edge $tpick
    edge=$REPLY
  fi
  REPLY="${key:--} $color $edge ${bgsize[$tpick]} ${bgpos[$tpick]} ${bgop[$tpick]} ${bgoff[$tpick]:-0}"
}

__tt_te_moved() {
  local -a one=(${=1}) two=(${=2}) names=(key color edge size pos op off)
  local -i i
  reply=()
  if [[ $one[1] != "$two[1]" ]]; then
    reply=(key)
    return 0
  fi
  for (( i = 2; i <= 7; i++ )); do
    if (( i == 6 )); then
      (( one[6] - two[6] < 0.0005 && two[6] - one[6] < 0.0005 )) || reply+=($names[i])
    elif [[ $one[i] != "$two[i]" ]]; then
      reply+=($names[i])
    fi
  done
}

__tt_te_forget() {
  hnow="" hwant="" hway="" hrun="" hpast=() hnext=()
}

__tt_te_track() {
  [[ -n $tename && -z $hway ]] && ! __tt_pv_held || return 0
  local run="" REPLY
  local -a reply
  if [[ $1 == mouse ]]; then
    [[ $mact == drag ]] || hrun=""
    [[ $mact == (press|drag) ]] && run=drag
  elif [[ $1 == (left|right|sleft|sright|h|l|,|.) ]]; then
    run=key
  else
    hrun=""
  fi
  __tt_te_look
  if [[ -z $REPLY ]]; then
    __tt_te_forget
    return 0
  fi
  local look=$REPLY
  if [[ -z $hnow ]]; then
    hnow=$look
    return 0
  fi
  __tt_te_moved "$hnow" "$look"
  (( ${#reply} )) || return 0
  if [[ -n $run ]] && (( ${#reply} == 1 )) && [[ $reply[1] == (key|size|pos|op) ]]; then
    run+=:$reply[1]
  else
    run=""
  fi
  [[ $run == key:* ]] && (( EPOCHREALTIME - hat > 2 )) && hrun=""
  if [[ -n $run && $run == "$hrun" ]]; then
    __tt_te_moved "$hpast[-1]" "$look"
    (( ${#reply} )) || hpast[-1]=() run=""
  else
    hpast+=("$hnow")
  fi
  hnow=$look hnext=() hrun=$run hat=$EPOCHREALTIME
  return 0
}

__tt_te_travel() {
  __tt_pv_held && return 0
  if [[ $1 == undo ]]; then
    (( ${#hpast} )) || { msg="Nothing to undo" msgt=200; return 0 }
    hwant=$hpast[-1]
  else
    (( ${#hnext} )) || { msg="Nothing to redo" msgt=200; return 0 }
    hwant=$hnext[-1]
  fi
  hway=$1 hjobs=0
  __tt_te_reach
}

__tt_te_reach() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a want=(${=hwant}) now reply
  local -A rows=(key 6 color 4 edge 5 size 1 pos 2 op 3) labs=(key Picture color Colors edge Edge size Size pos Position op Opacity off Picture)
  local did=Undid REPLY
  __tt_te_look
  now=(${=REPLY})
  if [[ $want[1] != "$now[1]" ]]; then
    if (( ! ${${=bgpics[$tune]}[(Ie)$want[1]]} )); then
      msg="Nothing to $hway" msgt=200
      __tt_te_forget
      return 0
    fi
    __tt_pv_bg_take $want[1]
    __tt_te_look
    now=(${=REPLY})
  fi
  if [[ "$want[2] $want[3]" != "$now[2] $now[3]" ]]; then
    if (( ++hjobs <= 2 )); then
      if [[ $want[2] != "$now[2]" ]]; then
        __tt_pv_bg_recolor
      else
        __tt_pv_bg_reedge $want[3]
      fi
    fi
    [[ -n $pvjob ]] || hway=""
    return 0
  fi
  bgsize[$tpick]=$want[4] bgpos[$tpick]=$want[5] bgop[$tpick]=$want[6] bgoff[$tpick]=$want[7] bgname=""
  __tt_te_moved "$hnow" "$hwant"
  tfocus=1 tl=1
  (( ${#reply} == 1 )) && [[ -n $rows[$reply[1]] ]] && tf=$rows[$reply[1]]
  if [[ $hway == undo ]]; then
    hnext+=("$hnow") hpast[-1]=()
  else
    did=Redid hpast+=("$hnow") hnext[-1]=()
  fi
  hnow=$hwant hway="" hrun=""
  if (( ${#reply} == 1 )); then
    msg="$did $labs[$reply[1]]" msgt=200
  else
    msg="$did the last change" msgt=200
  fi
  return 0
}
