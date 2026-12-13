__tt_map_tip() {
  local -a p=(${=TTHEME_PALETTE[${1%:*}]})
  local c=${p[3]#\#}
  REPLY=""
  (( color && ${#p} >= 20 )) || return 0
  printf -v REPLY '\e[38;2;%d;%d;%dm' $((16#${c:0:2})) $((16#${c:2:2})) $((16#${c:4:2}))
}

__tt_map_chip() {
  local -a p=(${=TTHEME_PALETTE[${1%:*}]})
  local bg=${p[1]#\#} fg=${p[2]#\#} name
  __tt_label "$1"
  name=$REPLY
  (( ${#name} > $2 )) && name=${name[1,$2-1]}…
  if (( ! color )); then
    printf -v REPLY '%-*s' $2 "$name"
  elif (( ${#p} >= 20 )); then
    printf -v REPLY "\e[48;2;%d;%d;%d;38;2;%d;%d;%dm %-*s ${TTHEME_SGR[/ink]}" $((16#${bg:0:2})) $((16#${bg:2:2})) $((16#${bg:4:2})) \
      $((16#${fg:0:2})) $((16#${fg:2:2})) $((16#${fg:4:2})) $2 "$name"
  else
    printf -v REPLY "${TTHEME_SGR[dim]} %-*s ${TTHEME_SGR[reset]}" $2 "$name"
  fi
}

__tt_here_line() {
  local rule name where
  if ! __tt_dir_rule "$PWD"; then
    reply=("$1  no pin" "the tab's own palette")
    REPLY="$1  no pin, the tab's own palette"
    return 0
  fi
  rule=$REPLY name=$TTHEME_PINS[$REPLY]
  __tt_pin_base "$rule"
  if [[ ${REPLY:A} == "${PWD:A}" ]]; then
    where="this directory"
  else
    __tt_dir_label "$REPLY"
    where=$REPLY
  fi
  [[ $rule == *"/**" ]] && where+=" and below"
  __tt_label "$name"
  __tt_map_chip "$name" ${#REPLY}
  reply=("$1  $REPLY" "pinned to $where")
  REPLY="$1  $REPLY pinned to $where"
}

__tt_here_fit() {
  __tt_here_line "$1"
  __tt_clip "$REPLY" $2 && { reply=("$REPLY"); return 0 }
  __tt_clip "${reply[1]}" $2
  reply[1]=$REPLY
  __tt_clip "  ${reply[2]}" $2
  reply[2]=$REPLY
}

__tt_map_under() {
  local b name
  local -i len=-1
  REPLY=""
  for b in ${(k)below}; do
    name=${below[$b]}
    [[ -n ${TTHEME_PALETTE[${name%:*}]} && ( $1 == "$b" || $1 == "${b%/}"/* ) ]] || continue
    (( ${#b} > len )) && { REPLY=$name len=${#b} }
  done
}

__tt_map_link() {
  local at=$1 root=/
  if [[ -n $top ]]; then
    root=$top
  elif [[ $at == "$home" || $at == "$home"/* ]]; then
    root=$home
  fi
  (( ${roots[(Ie)$root]} )) || roots+=("$root")
  while [[ $at != "$root" && -z ${parent[$at]} ]]; do
    parent[$at]=${at:h}
    at=${at:h}
  done
}

__tt_map_chain() {
  local at=$1 lbl=$2
  local -a ks
  while [[ -z ${own[$at]}${below[$at]} && $at != "$here" ]]; do
    ks=(${(k)parent[(Re)$at]})
    (( ${#ks} == 1 )) || break
    at=$ks[1] lbl+=/${at:t}
  done
  reply=("$at" "${lbl:-/}")
}

__tt_map_line() {
  local at=$1 name=${own[$1]:-${below[$1]}} note="" flag="" REPLY
  if [[ -n $name ]]; then
    if [[ -n ${own[$at]} ]]; then
      note="this directory"
      [[ -n ${below[$at]} ]] && __tt_label "${below[$at]}" && note+=", $REPLY below"
    else
      note="and below"
    fi
    [[ -n ${TTHEME_PALETTE[${name%:*}]} ]] || flag="not installed"
    [[ -d $at ]] || flag+="${flag:+, }no such directory"
  fi
  lp+=("$2") lpw+=($3) ll+=("${4//[[:cntrl:]]/}") lat+=("$at") lpal+=("$name") lnote+=("$note") lflag+=("$flag")
}

__tt_map_walk() {
  local at=$1 pre=$2 tip z=$TTHEME_SGR[reset] REPLY
  local -i i
  local -a ks=(${(oi)${(k)parent[(Re)$1]}}) reply
  (( color )) || z=
  __tt_map_under "$at"
  __tt_map_tip "$REPLY"
  tip=$REPLY
  (( color )) && [[ -z $tip ]] && tip=$TTHEME_SGR[dim]
  for (( i = 1; i <= ${#ks}; i++ )); do
    __tt_map_chain "$ks[i]" "${ks[i]:t}"
    if (( i < ${#ks} )); then
      __tt_map_line "$reply[1]" "$pre$tip├── $z" $(( $3 + 4 )) "$reply[2]/"
      __tt_map_walk "$reply[1]" "$pre$tip│   $z" $(( $3 + 4 ))
    else
      __tt_map_line "$reply[1]" "$pre$tip└── $z" $(( $3 + 4 )) "$reply[2]/"
      __tt_map_walk "$reply[1]" "$pre    " $(( $3 + 4 ))
    fi
  done
}

__tt_map_build() {
  local top=$1 k base root REPLY
  local -a order=()
  own=() below=() parent=() roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=() htip=""
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == /* ]] || continue
    __tt_pin_base "$k"
    base=$REPLY
    if [[ $k == *"/**" ]]; then
      below[$base]=$TTHEME_PINS[$k]
    else
      own[$base]=$TTHEME_PINS[$k]
    fi
    [[ -z $top || $base == "$top" || $base == "${top%/}"/* ]] && __tt_map_link "$base"
  done
  [[ -z $top || $here == "$top" || $here == "${top%/}"/* ]] && __tt_map_link "$here"
  __tt_dir_rule "$PWD" && __tt_map_tip "$TTHEME_PINS[$REPLY]" && htip=$REPLY
  if [[ -n $top ]]; then
    order=("$top")
  else
    (( ${roots[(Ie)$home]} )) && order+=("$home")
    [[ $home != / ]] && (( ${roots[(Ie)/]} )) && order+=(/)
  fi
  for root in $order; do
    if [[ $root == / ]]; then
      __tt_map_chain / ""
    else
      __tt_dir_label "$root"
      __tt_map_chain "$root" "$REPLY"
    fi
    __tt_map_line "$reply[1]" "" 0 "$reply[2]"
    __tt_map_walk "$reply[1]" "" 0
  done
}

__tt_map_fit() {
  local b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] y=$TTHEME_SGR[warn] r=$TTHEME_SGR[error] z=$TTHEME_SGR[reset] lab line tag tip note REPLY
  local -i width=$1 i lvl maxw namew need wr cap short
  local -a lw=() rw=() cut=()
  (( color )) || b= d= y= r= z=
  reply=()
  for (( i = 1; i <= ${#ll}; i++ )); do
    lw+=($(( lpw[i] + ${(m)#ll[i]} )))
    [[ ${lat[i]} == "$here" ]] && (( lw[i] += 7 ))
    __tt_label "$lpal[i]"
    (( ${#REPLY} > namew )) && namew=${#REPLY}
  done
  for (( lvl = 0; lvl < 4; lvl++ )); do
    rw=() maxw=0 need=0
    for (( i = 1; i <= ${#ll}; i++ )); do
      wr=0
      if [[ -n $lpal[i] ]]; then
        wr=$(( 2 + namew + 2 * color ))
        (( lvl == 0 && color )) && (( wr += 13 ))
        note=${lnote[i]}
        (( lvl == 2 )) && note=${${note//this directory/only}//and below/below}
        (( lvl < 3 )) && (( wr += 2 + ${(m)#note} ))
        [[ -n $lflag[i] ]] && (( wr += 2 + ${(m)#lflag[i]} ))
        tag=${mark[$lat[i]]}
        [[ $tag == new ]] && (( wr += 5 ))
        [[ $tag == drop ]] && (( wr += 9 ))
        (( lw[i] > maxw )) && maxw=$lw[i]
      fi
      rw+=($wr)
    done
    for (( i = 1; i <= ${#ll}; i++ )); do
      if (( rw[i] )); then
        (( maxw + rw[i] > need )) && need=$(( maxw + rw[i] ))
      else
        (( lw[i] > need )) && need=$lw[i]
      fi
    done
    (( need <= width )) && break
  done
  (( lvl > 3 )) && lvl=3
  cut=()
  if (( need > width )); then
    cap=0 short=0
    for (( i = 1; i <= ${#ll}; i++ )); do
      (( rw[i] > cap )) && cap=$rw[i]
      (( rw[i] && lw[i] - ${(m)#ll[i]} + 1 > short )) && short=$(( lw[i] - ${(m)#ll[i]} + 1 ))
    done
    cap=$(( width - cap ))
    if (( short > cap )); then
      short=$(( short - cap > namew - 4 ? namew - 4 : short - cap ))
      (( short > 0 )) && (( namew -= short, cap += short ))
    fi
    maxw=0
    for (( i = 1; i <= ${#ll}; i++ )); do
      wr=$(( rw[i] ? cap : width ))
      lab=${ll[i]}
      if (( lw[i] > wr )); then
        while [[ -n $lab ]] && (( lw[i] - ${(m)#ll[i]} + ${(m)#lab} + 1 > wr )); do
          lab=${lab[2,-1]}
        done
        lab=…$lab
        lw[i]=$(( lw[i] - ${(m)#ll[i]} + ${(m)#lab} ))
      fi
      cut+=("$lab")
      (( rw[i] && lw[i] > maxw )) && maxw=$lw[i]
    done
  else
    cut=("${ll[@]}")
  fi
  for (( i = 1; i <= ${#ll}; i++ )); do
    if [[ -n $lpal[i] ]]; then
      line=${lp[i]}$b${cut[i]}$z
    else
      line=${lp[i]}$d${cut[i]}$z
    fi
    [[ ${lat[i]} == "$here" ]] && line+=" "$htip$b"← here"$z
    if [[ -n $lpal[i] ]]; then
      __tt_map_chip "$lpal[i]" $namew
      line+=${(l:maxw - lw[i] + 2:: :)}$REPLY
      if (( lvl == 0 && color )); then
        if [[ -n ${TTHEME_PALETTE[${lpal[i]%:*}]} ]]; then
          [[ -n ${tstrip[${lpal[i]%:*}]} ]] || __tt_pv_strip "${lpal[i]%:*}"
          line+="  "${tstrip[${lpal[i]%:*}]}
        else
          line+=${(l:13:: :)}
        fi
      fi
      note=${lnote[i]}
      (( lvl == 2 )) && note=${${note//this directory/only}//and below/below}
      (( lvl < 3 )) && line+="  "$d$note$z
      [[ -n $lflag[i] ]] && line+=$y"  "$lflag[i]$z
      tag=${mark[$lat[i]]}
      if [[ $tag == new ]]; then
        __tt_map_tip "$lpal[i]"
        line+="  "$b$REPLY"new"$z
      elif [[ $tag == drop ]]; then
        line+="  "$r$TTHEME_MARKS[remove]" unpin"$z
      fi
    fi
    while [[ $line == *' ' ]]; do line=${line% }; done
    if (( need > width )); then
      __tt_clip "$line" $width
      line=$REPLY
    fi
    reply+=("$line")
  done
}

__tt_map_ssh() {
  local k name flag tip=$TTHEME_SGR[dim] z=$TTHEME_SGR[reset]
  local -a ks=(${(oi)${(M)${(k)TTHEME_PINS}:#ssh:*}})
  local -i i
  (( ${#ks} )) || return 0
  (( color )) || tip= z=
  lp+=("") lpw+=(0) ll+=(ssh) lat+=(ssh:) lpal+=("") lnote+=("") lflag+=("")
  for (( i = 1; i <= ${#ks}; i++ )); do
    k=$ks[i] name=$TTHEME_PINS[$ks[i]] flag=""
    [[ -n ${TTHEME_PALETTE[${name%:*}]} ]] || flag="not installed"
    if (( i < ${#ks} )); then
      lp+=("$tip├── $z")
    else
      lp+=("$tip└── $z")
    fi
    lpw+=(4) ll+=("${k#ssh:}") lat+=("$k") lpal+=("$name") lnote+=("while connected") lflag+=("$flag")
  done
}

__tt_map_room() {
  local -i room=$1 n=${#reply} at=0
  (( n > room )) || return 0
  [[ -n $2 ]] && at=${lat[(Ie)$2]}
  if (( at < room )); then
    reply=("${(@)reply[1,room-1]}" "    …")
  elif (( at == n )); then
    reply=("    …" "${(@)reply[at-room+2,at]}")
  else
    reply=("    …" "${(@)reply[at-room+3,at]}" "    …")
  fi
}

__tt_map_whole() {
  local home=${HOME:a} here=${PWD:a} htip="" REPLY
  local -A own=() below=() parent=() mark=() tstrip=()
  local -a roots=() lp=() lpw=() ll=() lat=() lpal=() lnote=() lflag=()
  [[ -n $3 ]] && mark[$3]=new
  __tt_map_build ""
  __tt_map_ssh
  __tt_map_fit $1
  if (( $2 )); then
    __tt_map_room $2 "$3"
  fi
}

__tt_map_tree() {
  local REPLY
  local -a reply
  local -i width=$(( COLUMNS > 0 ? COLUMNS : 80 ))
  __tt_map_whole $width 0
  print -rl -- "${reply[@]}"
  print
  __tt_here_line Here
  __tt_clip "$REPLY" $width
  print -r -- "$REPLY"
  __tt_tilde "$TTHEME_PINS_FILE"
  if (( color )); then
    __tt_clip $TTHEME_SGR[dim]"ttheme pin picks one here, ttheme unpin drops one, pins live in $REPLY"$TTHEME_SGR[reset] $width
  else
    __tt_clip "ttheme pin picks one here, ttheme unpin drops one, pins live in $REPLY" $width
  fi
  print -r -- "$REPLY"
}

__tt_pins_map() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local k REPLY
  local -i color=0
  __tt_pins_load
  if [[ ! -t 1 ]]; then
    for k in ${(oi)${(k)TTHEME_PINS}}; do
      __tt_tilde "$k"
      print -r -- "$REPLY"$'\t'"$TTHEME_PINS[$k]"
    done
    return 0
  fi
  if (( ! ${#TTHEME_PINS} )); then
    print -r -- 'No pins yet, `ttheme pin` picks a palette for this directory'
    return 0
  fi
  __tt_color && color=1
  __tt_map_tree
}
