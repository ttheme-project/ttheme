__tt_pv_topics() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i i
  local w REPLY
  hg=() hk=() hd=() kw=0 dw=0
  for (( i = 0; i + 3 < ${#TTHEME_PREVIEW_KEYS[@]}; i += 4 )); do
    w=${TTHEME_PREVIEW_KEYS[i]}
    [[ ${2-} != box || $w != *:bar ]] || continue
    case ${w%:bar} in
      "$1") ;;
      hub) (( hub )) && [[ $1 == list ]] || continue ;;
      help) (( help )) || continue ;;
      *) continue ;;
    esac
    __tt_capped "${TTHEME_PREVIEW_KEYS[i + 2]/ctrl+j /}"
    hg+=("${TTHEME_PREVIEW_KEYS[i + 1]}") hk+=("$REPLY") hd+=("${TTHEME_PREVIEW_KEYS[i + 3]}")
    __tt_width "$REPLY"
    (( REPLY <= kw )) || kw=$REPLY
    __tt_width "${hd[-1]}"
    (( REPLY <= dw )) || dw=$REPLY
  done
  return 0
}

__tt_pv_keys() {
  (( ph >= 22 )) && [[ $TTHEME_HELP_BOX != off ]] || return 0
  local z=${TTHEME_SGR[reset]} b=${TTHEME_SGR[bold]} REPLY
  local -a hg=() hk=() hd=()
  local -i i r top x=$(( sc + 2 )) kw=0 dw=0 tw
  __tt_pv_topics "$1" box
  [[ $1 != panel || -n $tune ]] || hk=("${hk[0]}") hd=("${hd[0]}")
  (( sw - kw - 6 >= 16 )) || return 0
  top=$(( ph - ${#hk[@]} - 3 ))
  (( top >= ${2:-0} )) || return 0
  sbot=$(( top - 1 ))
  if [[ $screen == group ]]; then
    __tt_pv_topics group box
  elif [[ -n $pick ]]; then
    __tt_pv_topics pick box
  elif [[ $screen == edit ]] && (( tfocus != 1 )); then
    hk=("${hk[0]}") hd=("${hd[0]}")
  fi
  tw=$(( se - x - kw - 3 ))
  __tt_pv_box "$top" "$(( ph - 2 ))" Help
  r=$(( top + 1 ))
  for (( i = 0; i < ${#hk[@]}; i++, r++ )); do
    __tt_clip "${hd[i]}" "$tw"
    out+=$'\e['$r';'$x'H'$b${hk[i]}$z$'\e['$r';'$(( x + kw + 2 ))'H'$REPLY
  done
  return 0
}

__tt_pv_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} blank where=$screen REPLY
  [[ $screen != edit ]] || where=panel
  local -a hg=() hk=() hd=() hl=() hn=() wn=() reply=()
  local -i i j k=0 r x y w hh floor tw kw=0 dw=0 rows used=0 n c0 r0
  __tt_pv_topics "$where"
  (( color )) || z='' b='' d=''
  if (( split && sw >= 48 )); then
    c0=$(( sc + 2 )) r0=2 tw=$(( sw - kw - 8 )) rows=$(( ph - 3 ))
  else
    w=$(( kw + dw + 10 ))
    (( w <= pw - 2 )) || w=$(( pw - 2 ))
    tw=$(( w - 10 - kw )) rows=$(( ph - 5 ))
  fi
  (( tw >= 8 )) || tw=8
  n=${#hk[@]}
  for (( i = 0; i < n; i++ )); do
    __tt_pv_wrap "${hd[i]}" "$tw"
    hl+=("${reply[@]}") wn[i]=${#reply[@]} hn[i]=${#reply[@]}
    (( i )) && [[ ${hg[i]} == "${hg[i - 1]}" ]] || (( ++hn[i] ))
    (( used += hn[i] ))
  done
  if (( used > rows )); then
    used=1
    for (( n = 0; n < ${#hk[@]} && used + hn[n] <= rows; n++ )); do
      (( used += hn[n] ))
    done
  fi
  if (( ! split || sw < 48 )); then
    hh=$(( used + 4 ))
    x=$(( (pw - w) / 2 + 1 )) y=$(( (ph - hh) / 2 ))
    floor=$(( pvhd + 2 ))
    [[ $screen != edit ]] || (( split )) || floor=4
    (( y >= floor )) || y=$floor
    (( y <= ph - hh )) || y=$(( ph - hh ))
    (( y >= 1 )) || y=1
    __tt_fill "$w" ' '
    blank=$REPLY
    __tt_fill "$(( w - 9 ))" ─
    out+=$'\e['$y';'$x'H'"╭─ Help $REPLY╮"
    for (( r = y + 1; r < y + hh - 1; r++ )); do
      out+=$'\e['$r';'$x'H'$blank$'\e['$r';'$x'H│'$'\e['$r';'$(( x + w - 1 ))'H│'
    done
    __tt_fill "$(( w - 2 ))" ─
    out+=$'\e['$(( y + hh - 1 ))';'$x'H'"╰$REPLY╯"
    c0=$(( x + 3 )) r0=$(( y + 2 ))
  fi
  r=$r0
  for (( i = 0; i < n; i++ )); do
    (( i )) && [[ ${hg[i]} == "${hg[i - 1]}" ]] || out+=$'\e['$(( r++ ))';'$c0'H'$b${hg[i]}$z
    for (( j = 0; j < wn[i]; j++, r++, k++ )); do
      (( j )) || out+=$'\e['$r';'$(( c0 + 2 ))'H'$b${hk[i]}$z
      out+=$'\e['$r';'$(( c0 + 4 + kw ))'H'${hl[k]}
    done
  done
  (( n == ${#hk[@]} )) || out+=$'\e['$r';'$c0'H'"$d${TTHEME_MARKS[below]} $(( ${#hk[@]} - n )) more$z"
  (( ! split || sw < 48 )) || __tt_pv_box 1 "$(( r + (n < ${#hk[@]}) ))" Help
  return 0
}

__tt_pv_tabs() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a names=("${TTHEME_SCENES[@]}") reply
  [[ $mode != pin ]] || names=(Pins "${names[@]}")
  local z=${TTHEME_SGR[reset]} d=${TTHEME_SGR[dim]} b=${TTHEME_SGR[bold]} joined REPLY
  local -i k at n=${#names[@]} zc=$sc trackhov=0 trackpress=$mhp
  (( n )) || return 1
  at=$(( (scene % n + n) % n + 1 ))
  shown=${names[at - 1]} tabs=''
  printf -v joined %s "${names[@]}"
  if (( ${#joined} + 2 * n + (color ? 0 : n - 1) <= sw )); then
    for (( k = 1; k <= n; k++ )); do
      (( k == at )) || tabz+=("2 $zc $(( zc + ${#names[k - 1]} + 1 )) scene $k")
      (( zc += ${#names[k - 1]} + 2 + ! color ))
    done
    [[ $mhov != 'scene '+([0-9]) ]] || trackhov=${mhov#scene }
    __tt_pv_span_of "$at" "${names[@]}"
    __tt_pv_thumb scene "${reply[@]}"
    __tt_track "$at" "${reply[@]}" "${names[@]}"
    tabs=$REPLY
  else
    tabs="$b$ac$shown$z  $d$at/$n$z"
  fi
}

__tt_pv_sample() {
  local shown tabs
  local -a tabz=()
  local -i sw=$(( sw - 4 )) sc=$(( sc + 2 ))
  __tt_pv_tabs || return 0
  if [[ $shown == Pins ]]; then
    __tt_pv_pins
  else
    __tt_pv_specimen
  fi
}

__tt_pv_pins() {
  local key="pins|$sbot|$sw|$sc|$ph" built='' line REPLY
  local -a reply lines
  local -i r=4
  pvz+=("${tabz[@]}")
  out+=$'\e[2;'$sc'H'$tabs
  if [[ $key == "$pvscene" ]]; then
    out+=$pvscenes
    sfit=$pvsfit
    return 0
  fi
  if (( ${#TTHEME_PINS[@]} )); then
    __tt_map_whole "$sw" "$(( sbot - 7 > 2 ? sbot - 7 : 2 ))"
    lines=("${reply[@]}" '')
    __tt_here_fit Here "$sw"
    lines+=("${reply[@]}")
  else
    __tt_clip "${TTHEME_SGR[dim]}No pins yet, enter picks one here${TTHEME_SGR[reset]}" "$sw"
    lines=("$REPLY")
  fi
  sfit=$(( 4 + ${#lines[@]} < sbot ? 4 + ${#lines[@]} : sbot )) pvsfit=$sfit
  for line in "${lines[@]}"; do
    (( r < sbot )) || break
    built+=$'\e['$r';'$sc'H'$line
    (( ++r ))
  done
  pvscene=$key pvscenes=$built
  out+=$built
}

__tt_pv_specimen() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a sp=($applied) lines=()
  local z=${TTHEME_SGR[reset]} cell hex fore bold line text piece rest role drop='«n»' built='' key="$applied|$painted|$scene|$sbot|$sw|$sc|$ph" REPLY
  local -A rs=([p]='' [d]=${TTHEME_SGR[dim]} [b]=${TTHEME_SGR[bold]})
  local -i i r=6 cw=4 k room
  __tt_index "$shown" "${TTHEME_SCENES[@]}"
  local -n drawn=TTHEME_SCENE_$REPLY
  (( sw >= 44 )) || drop='«w»'
  for line in "${drawn[@]}"; do [[ $line == "$drop"* ]] || lines+=("$line"); done
  sfit=$(( 6 + ${#lines[@]} < sbot ? 6 + ${#lines[@]} : sbot ))
  (( ${#sp[@]} >= 20 )) || return 0
  pvz+=("${tabz[@]}")
  out+=$'\e[2;'$sc'H'$tabs
  if [[ $key == "$pvscene" ]]; then
    out+=$pvscenes
    return 0
  fi
  if [[ $applied == "$painted" ]]; then
    for (( i = 0; i < 16; i++ )); do
      k=$(( i < 8 ? 30 + i : 82 + i ))
      rs[$i]=$'\e['$k'm' rs[B$i]=$'\e[1;'$k'm' rs[K$i]=$'\e[30;'$(( k + 10 ))'m'
    done
  else
    fore=${sp[4]#\#}
    for (( i = 0; i < 16; i++ )); do
      hex=${sp[i + 4]#\#} bold=${sp[i < 8 ? i + 12 : i + 4]#\#}
      printf -v cell '\e[38;2;%d;%d;%dm' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      rs[$i]=$cell
      printf -v cell '\e[38;2;%d;%d;%d;48;2;%d;%d;%dm' $((16#${fore:0:2})) $((16#${fore:2:2})) $((16#${fore:4:2})) \
        $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      rs[K$i]=$cell
      printf -v cell '\e[1;38;2;%d;%d;%dm' $((16#${bold:0:2})) $((16#${bold:2:2})) $((16#${bold:4:2}))
      rs[B$i]=$cell
    done
  fi
  printf -v cell '\e[48;2;%d;%d;%dm' $((16#${sp[3]:1:2})) $((16#${sp[3]:3:2})) $((16#${sp[3]:5:2}))
  rs[s]=$cell
  printf -v cell '\e[48;2;%d;%d;%dm' $((16#${sp[2]:1:2})) $((16#${sp[2]:3:2})) $((16#${sp[2]:5:2}))
  rs[c]=$cell
  (( sw >= 44 )) || cw=3
  (( sw < 56 )) || cw=$(( (sw + 1) / 8 - 1 ))
  (( cw <= 7 )) || cw=7
  __tt_fill "$cw" ▀
  line=''
  for (( i = 0; i < 8; i++ )); do
    fore=${sp[i + 4]#\#} hex=${sp[i + 12]#\#}
    printf -v cell "\e[38;2;%d;%d;%d;48;2;%d;%d;%dm%s${TTHEME_SGR[/ink]} " \
      $((16#${fore:0:2})) $((16#${fore:2:2})) $((16#${fore:4:2})) \
      $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2})) "$REPLY"
    line+=$cell
  done
  built+=$'\e[4;'$sc'H'$line
  for line in "${lines[@]}"; do
    (( r < sbot )) || break
    room=$sw
    __tt_pv_cut "${line%%«*}" "$room"
    text=$REPLY rest=''
    [[ $line != *«* ]] || rest=${line#*«}
    __tt_width "$text"
    (( room -= REPLY ))
    while [[ -n $rest ]]; do
      piece=${rest%%«*}
      if [[ $rest == *«* ]]; then rest=${rest#*«}; else rest=''; fi
      (( room > 0 )) || break
      role=${piece%%»*}
      [[ $role != [wn] ]] || role=p
      __tt_pv_cut "${piece#*»}" "$room"
      piece=$REPLY
      text+=$z${rs[${role:-p}]-}$piece
      __tt_width "$piece"
      (( room -= REPLY ))
    done
    built+=$'\e['$r';'$sc'H'$text$z
    (( ++r ))
  done
  pvscene=$key pvscenes=$built
  out+=$built
}
