__tt_pv_topics() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -i i
  local w
  hg=() hk=() hd=() kw=0 dw=0
  for (( i = 1; i + 3 <= ${#TTHEME_PREVIEW_KEYS}; i += 4 )); do
    w=$TTHEME_PREVIEW_KEYS[i]
    [[ $2 == box && $w == *:bar ]] && continue
    case ${w%:bar} in
      $1) ;;
      hub) (( hub )) && [[ $1 == list ]] || continue ;;
      help) (( help )) || continue ;;
      *) continue ;;
    esac
    __tt_capped "$TTHEME_PREVIEW_KEYS[i+2]"
    hg+=("$TTHEME_PREVIEW_KEYS[i+1]") hk+=("$REPLY") hd+=("$TTHEME_PREVIEW_KEYS[i+3]")
    (( ${(m)#REPLY} > kw )) && kw=${(m)#REPLY}
    (( ${(m)#hd[-1]} > dw )) && dw=${(m)#hd[-1]}
  done
  return 0
}

__tt_pv_keys() {
  (( ph >= 22 )) && [[ $TTHEME_HELP_BOX != off ]] || return 0
  local z=$TTHEME_SGR[reset] b=$TTHEME_SGR[bold]
  local -a hg=() hk=() hd=()
  local -i i r top x=$(( sc + 2 )) kw=0 dw=0 tw
  __tt_pv_topics $1 box
  [[ $1 == panel && -z $tune ]] && hk=("$hk[1]") hd=("$hd[1]")
  (( sw - kw - 6 >= 16 )) || return 0
  top=$(( ph - ${#hk} - 3 ))
  (( top >= ${2:-0} )) || return 0
  sbot=$(( top - 1 ))
  if [[ $screen == group ]]; then
    __tt_pv_topics group box
  elif [[ -n $pick ]]; then
    __tt_pv_topics pick box
  elif [[ $screen == edit ]] && (( tfocus != 1 )); then
    hk=("$hk[1]") hd=("$hd[1]")
  fi
  tw=$(( se - x - kw - 3 ))
  __tt_pv_box $top $(( ph - 2 )) Help
  r=$(( top + 1 ))
  for (( i = 1; i <= ${#hk}; i++, r++ )); do
    REPLY=${hd[i]}
    (( ${(m)#REPLY} > tw )) && __tt_clip "$REPLY" $tw
    out+=$'\e['$r';'$x'H'$b${hk[i]}$z$'\e['$r';'$(( x + kw + 2 ))'H'$REPLY
  done
  return 0
}

__tt_pv_help() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] blank where=$screen
  [[ $screen == edit ]] && where=panel
  local -a hg=() hk=() hd=() hl=() hn=() wn=() reply=()
  local -i i j k r x y w hh floor tw kw=0 dw=0 rows used n c0 r0
  __tt_pv_topics $where
  (( color )) || z= b= d=
  if (( split && sw >= 48 )); then
    c0=$(( sc + 2 )) r0=2 tw=$(( sw - kw - 8 )) rows=$(( ph - 3 ))
  else
    w=$(( kw + dw + 10 ))
    (( w > pw - 2 )) && w=$(( pw - 2 ))
    tw=$(( w - 10 - kw )) rows=$(( ph - 5 ))
  fi
  (( tw < 8 )) && tw=8
  for (( i = 1; i <= ${#hk}; i++ )); do
    __tt_pv_wrap "${hd[i]}" $tw
    hl+=("${reply[@]}") wn+=(${#reply}) hn+=(${#reply})
    [[ ${hg[i]} != "${hg[i-1]}" ]] && (( ++hn[i] ))
    (( used += hn[i] ))
  done
  n=${#hk}
  if (( used > rows )); then
    used=1
    for (( n = 0; n < ${#hk} && used + hn[n + 1] <= rows; n++ )); do
      (( used += hn[n + 1] ))
    done
  fi
  if (( ! split || sw < 48 )); then
    hh=$(( used + 4 ))
    x=$(( (pw - w) / 2 + 1 )) y=$(( (ph - hh) / 2 ))
    floor=$(( pvhd + 2 ))
    [[ $screen == edit ]] && (( ! split )) && floor=4
    (( y < floor )) && y=$floor
    (( y > ph - hh )) && y=$(( ph - hh ))
    (( y < 1 )) && y=1
    blank=${(l:w:: :)}
    out+=$'\e['$y';'$x'H'"╭─ Help ${(l:$(( w - 9 ))::─:)}╮"
    for (( r = y + 1; r < y + hh - 1; r++ )); do
      out+=$'\e['$r';'$x'H'$blank$'\e['$r';'$x'H│'$'\e['$r';'$(( x + w - 1 ))'H│'
    done
    out+=$'\e['$(( y + hh - 1 ))';'$x'H'"╰${(l:$(( w - 2 ))::─:)}╯"
    c0=$(( x + 3 )) r0=$(( y + 2 ))
  fi
  r=$r0
  for (( i = 1; i <= n; i++ )); do
    [[ ${hg[i]} != "${hg[i-1]}" ]] && out+=$'\e['$(( r++ ))';'$c0'H'$b${hg[i]}$z
    for (( j = 1; j <= wn[i]; j++, r++ )); do
      (( ++k ))
      (( j == 1 )) && out+=$'\e['$r';'$(( c0 + 2 ))'H'$b${hk[i]}$z
      out+=$'\e['$r';'$(( c0 + 4 + kw ))'H'${hl[k]}
    done
  done
  (( n < ${#hk} )) && out+=$'\e['$r';'$c0'H'$d$TTHEME_MARKS[below]" $(( ${#hk} - n )) more"$z
  (( split && sw >= 48 )) && __tt_pv_box 1 $(( r + (n < ${#hk}) )) Help
  return 0
}

__tt_pv_tabs() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a names=($TTHEME_SCENES)
  [[ $mode == pin ]] && names=(Pins $names)
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] b=$TTHEME_SGR[bold] hl=$TTHEME_SGR[chip] hx=$TTHEME_SGR[/chip]
  local -i k at n=${#names} zc=$sc
  (( n )) || return 1
  (( mhp )) && hl=$pl hx=$TTHEME_SGR[/pill]
  at=$(( (scene % n + n) % n + 1 ))
  shown=$names[at] tabs=""
  if (( ${#${(j:  :)names}} <= sw )); then
    for (( k = 1; k <= n; k++ )); do
      if (( k > 1 )); then
        tabs+="  "
        (( zc += 2 ))
      fi
      if (( k == at )); then
        tabs+=$b$ac$names[k]$z
      else
        tabz+=("2 $zc $(( zc + ${#names[k]} - 1 )) scene $k")
        if (( color )) && [[ $mhov == "scene $k" ]]; then
          tabs+=$hl$names[k]$hx
        else
          tabs+=$d$names[k]$z
        fi
      fi
      (( zc += ${#names[k]} ))
    done
  else
    tabs=$b$ac$names[at]$z"  "$d"$at/$n"$z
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
  local key="pins|$sbot|$sw|$sc|$ph" built="" line REPLY
  local -a reply lines
  local -i r=4
  pvz+=("${tabz[@]}")
  out+=$'\e[2;'$sc'H'$tabs
  if [[ $key == "$pvscene" ]]; then
    out+=$pvscenes
    sfit=$pvsfit
    return 0
  fi
  if (( ${#TTHEME_PINS} )); then
    __tt_map_whole $sw $(( sbot - 7 > 2 ? sbot - 7 : 2 ))
    lines=("${reply[@]}" "")
    __tt_here_fit Here $sw
    lines+=("${reply[@]}")
  else
    __tt_clip "$TTHEME_SGR[dim]No pins yet, enter picks one here$TTHEME_SGR[reset]" $sw
    lines=("$REPLY")
  fi
  sfit=$(( 4 + ${#lines} < sbot ? 4 + ${#lines} : sbot )) pvsfit=$sfit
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
  local -a sp=(${=applied}) lines parts
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] cell hex fore line text piece role built="" key="$applied|$painted|$scene|$sbot|$sw|$sc|$ph"
  local -A rs=(p "" d $TTHEME_SGR[dim] b $TTHEME_SGR[bold])
  local -i i r=6 cw=4 k at=${TTHEME_SCENES[(Ie)$shown]} room
  lines=("${(@P)${:-TTHEME_SCENE_$at}}")
  if (( sw < 44 )); then
    lines=("${(@)lines:#«w»*}")
  else
    lines=("${(@)lines:#«n»*}")
  fi
  sfit=$(( 6 + ${#lines} < sbot ? 6 + ${#lines} : sbot ))
  (( ${#sp} >= 20 )) || return 0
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
    fore=${sp[5]#\#}
    for (( i = 0; i < 16; i++ )); do
      hex=${sp[i+5]#\#}
      printf -v cell '\e[38;2;%d;%d;%dm' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      rs[$i]=$cell
      printf -v cell '\e[38;2;%d;%d;%d;48;2;%d;%d;%dm' $((16#${fore:0:2})) $((16#${fore:2:2})) $((16#${fore:4:2})) \
        $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      rs[K$i]=$cell
      hex=${sp[(i < 8 ? i + 13 : i + 5)]#\#}
      printf -v cell '\e[1;38;2;%d;%d;%dm' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
      rs[B$i]=$cell
    done
  fi
  printf -v cell '\e[48;2;%d;%d;%dm' $((16#${sp[4]:1:2})) $((16#${sp[4]:3:2})) $((16#${sp[4]:5:2}))
  rs[s]=$cell
  printf -v cell '\e[48;2;%d;%d;%dm' $((16#${sp[3]:1:2})) $((16#${sp[3]:3:2})) $((16#${sp[3]:5:2}))
  rs[c]=$cell
  (( sw < 44 )) && cw=3
  (( sw >= 56 )) && cw=$(( (sw + 1) / 8 - 1 ))
  (( cw > 7 )) && cw=7
  line=""
  for (( i = 0; i < 8; i++ )); do
    fore=${sp[i+5]#\#} hex=${sp[i+13]#\#}
    printf -v cell "\e[38;2;%d;%d;%d;48;2;%d;%d;%dm%s${TTHEME_SGR[/ink]} " \
      $((16#${fore:0:2})) $((16#${fore:2:2})) $((16#${fore:4:2})) \
      $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2})) "${(l:cw::▀:)}"
    line+=$cell
  done
  built+=$'\e[4;'$sc'H'$line
  for line in "${lines[@]}"; do
    (( r < sbot )) || break
    parts=("${(@s:«:)line}")
    text=$parts[1] room=$sw
    while (( ${(m)#text} > room )); do text=${text[1,-2]}; done
    (( room -= ${(m)#text} ))
    for piece in "${(@)parts[2,-1]}"; do
      (( room > 0 )) || break
      role=${piece%%»*}
      [[ $role == [wn] ]] && role=p
      piece=${piece#*»}
      while (( ${(m)#piece} > room )); do piece=${piece[1,-2]}; done
      text+=$z${rs[${role:-p}]}$piece
      (( room -= ${(m)#piece} ))
    done
    built+=$'\e['$r';'$sc'H'$text$z
    (( ++r ))
  done
  pvscene=$key pvscenes=$built
  out+=$built
}
