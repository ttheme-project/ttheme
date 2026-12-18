__tt_pv_rows() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  rtype=() rval=() rcnt=() rtop=()
  local g t w ruled="" nflt="" REPLY
  local -a ts inside
  if [[ -n $flt ]]; then
    (( ${#pvseek} )) || __tt_pv_seek
    __tt_pv_norm "$flt"
    nflt=$REPLY
  fi
  for g in $tops; do
    ts=()
    for t in ${=tmembers[$g]}; do
      [[ -z $flt || ${pvseek[$t]} == *$nflt* ]] && ts+=($t)
    done
    [[ -n $flt ]] && (( ! ${#ts} )) && continue
    if [[ -z $ruled && $TTHEME_GROUP != marketplace ]] && (( ! ${+TTHEME_WORK_NAME[$g]} )); then
      ruled=1
      (( ${#rtype} )) && { rtype+=(rule); rval+=(''); rcnt+=(0); rtop+=('') }
    fi
    rtype+=(hdr); rval+=($g); rcnt+=(${#ts}); rtop+=($g)
    [[ -n $flt || -n ${exp[$g]} ]] || continue
    if [[ $TTHEME_GROUP == marketplace ]]; then
      for w in $TTHEME_WORKS ''; do
        inside=()
        for t in ${=tmembers[$g/$w]}; do
          [[ -z $flt || ${pvseek[$t]} == *$nflt* ]] && inside+=($t)
        done
        (( ${#inside} )) || continue
        if [[ -n $w ]]; then
          rtype+=(cat); rval+=($g/$w); rcnt+=(${#inside}); rtop+=($g)
          [[ -n $flt || -n ${exp[$g/$w]} ]] || continue
        fi
        for t in $inside; do rtype+=(thm); rval+=($t); rcnt+=(0); rtop+=($g${w:+/$w}); done
      done
      continue
    fi
    for t in $ts; do rtype+=(thm); rval+=($t); rcnt+=(0); rtop+=($g); done
  done
}

__tt_pv_at() {
  local i
  for (( i = 1; i <= ${#rval}; i++ )); do
    [[ ${rtype[i]} == (hdr|cat) && ${rval[i]} == "$1" ]] && { cur=$i; return 0 }
  done
  return 0
}

__tt_pv_first() {
  local name=$1 i
  cur=1 top=1
  if [[ -n $name ]]; then
    for (( i = 1; i <= ${#rval}; i++ )); do
      [[ ${rtype[i]} == thm && ${rval[i]} == $name ]] && { cur=$i; return 0 }
    done
  fi
  for (( i = 1; i <= ${#rtype}; i++ )); do
    [[ ${rtype[i]} == thm ]] && { cur=$i; return 0 }
  done
  return 0
}

__tt_pv_home() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local w=${TTHEME_SUBJECT[$1]%%/*}
  case $TTHEME_GROUP in
    marketplace) REPLY=${1%%/*}${w:+/$w} ;;
    *) REPLY=${w:-${1%%/*}} ;;
  esac
}

__tt_pv_goto() {
  local name=$1 home i REPLY
  __tt_pv_home $1
  home=$REPLY
  exp[$home]=1 exp[${home%%/*}]=1
  __tt_pv_rows
  for (( i = 1; i <= ${#rval}; i++ )); do
    [[ ${rtype[i]} == thm && ${rval[i]} == $name && ${rtop[i]} == "$home" ]] && { cur=$i; return 0 }
  done
  cur=1
}

__tt_pv_shows() {
  REPLY=${bgview[$1]:-$1}
  [[ -n $tune && $1 == "$tune" ]] && REPLY=$tpick
  return 0
}

__tt_pv_want() {
  REPLY=""
  if [[ $screen == edit ]]; then
    __tt_pv_shows $tename
  elif [[ -n $an && $TTHEME_BG != off ]]; then
    __tt_pv_shows $an
  fi
  return 0
}

__tt_pv_focus() {
  local spec=""
  if [[ $screen == sample ]]; then
    an=$tename spec=${TTHEME_PALETTE[$tename]}
  elif [[ $screen != edit && ${rtype[cur]} == thm ]]; then
    an=${rval[cur]} spec=${TTHEME_PALETTE[${rval[cur]}]}
  fi
  if (( ! resized )); then
    __tt_pv_want
    [[ -z $REPLY || $REPLY == "$bgname" ]] || __tt_pv_bg_show "$REPLY"
  fi
  [[ -n $spec && $spec != "$applied" ]] || return 0
  __tt_pv_paint "$spec"
  applied=$spec
}

__tt_pv_toggle() {
  [[ -n $flt ]] && return 0
  local g=${rval[cur]}
  if [[ -n ${exp[$g]} ]]; then
    exp[$g]=""
  else
    exp[$g]=1
  fi
  __tt_pv_rows
}

__tt_pv_fold() {
  [[ -n $flt ]] && return 0
  local g=${rval[cur]} up=${rtop[cur]}
  case ${rtype[cur]} in
    hdr|cat)
      if [[ $1 == open ]]; then
        [[ -n ${exp[$g]} ]] || __tt_pv_toggle
      elif [[ -n ${exp[$g]} ]]; then
        __tt_pv_toggle
      elif [[ ${rtype[cur]} == cat ]]; then
        __tt_pv_at $up
      fi
      ;;
    thm)
      [[ $1 == open ]] && return 0
      exp[$up]=""
      __tt_pv_rows
      __tt_pv_at $up
      ;;
  esac
  return 0
}

typeset -gA TTHEME_GLYPHS=(
  0 111101101101111 1 010110010010111 2 111001111100111 3 111001111001111 4 101101111001001
  5 111100111001111 6 111100111101111 7 111001001001001 8 111101111101111 9 111101111001111
  '%' 101001010100101 F 111100110100100 I 111010010010111 L 100100100100111
)

__tt_pv_osd() {
  local text=${(U)osd} bits line oc=$TTHEME_SGR[bold] blank
  local -i s=2 n=${#text} w r c k i top left
  (( n * 16 + 4 <= pw && ph >= 14 )) || s=1
  w=$(( n * 8 * s - 2 * s + 4 ))
  top=$(( (ph - 5 * s) / 2 )) left=$(( (pw - w) / 2 + 1 ))
  (( top < 2 )) && top=2
  (( left < 1 )) && left=1
  if (( color )) && [[ ${rtype[cur]} == thm ]]; then
    local -a fp=(${=TTHEME_PALETTE[${rval[cur]}]})
    local fc=${fp[3]#\#}
    printf -v oc '\e[1;38;2;%d;%d;%dm' $((16#${fc:0:2})) $((16#${fc:2:2})) $((16#${fc:4:2}))
  fi
  blank=${(l:w:: :)}
  out+=$'\e['$(( top - 1 ))';'${left}H$blank
  for (( r = 0; r < 5; r++ )); do
    line="  "
    for (( k = 1; k <= n; k++ )); do
      bits=${TTHEME_GLYPHS[${text[k]}]}
      for (( c = 1; c <= 3; c++ )); do
        if [[ ${bits[r * 3 + c]} == 1 ]]; then
          line+=${(l:2*s::█:)}
        else
          line+=${(l:2*s:: :)}
        fi
      done
      (( k < n )) && line+=${(l:2*s:: :)}
    done
    line+="  "
    for (( i = 0; i < s; i++ )); do
      out+=$'\e['$(( top + r * s + i ))';'${left}H$oc$line$TTHEME_SGR[reset]
    done
  done
  out+=$'\e['$(( top + 5 * s ))';'${left}H$blank
}

__tt_pv_lw() {
  local -i lw=$(( pw - 1 < 48 ? pw - 1 : 48 )) l=$(( pw * 3 / 10 )) sw=$(( pw * 45 / 100 ))
  (( l < 38 )) && l=38
  (( l > 56 )) && l=56
  (( sw > 64 )) && sw=64
  if (( sw < 50 )); then
    sw=50
    (( pw - l - 6 < sw )) && l=$(( pw - sw - 6 ))
    (( l < 30 )) && l=30
  fi
  (( sw > pw - l - 6 )) && sw=$(( pw - l - 6 ))
  (( sw < 50 )) && sw=0
  if (( color && sw )); then
    lw=$l
  else
    sw=0
  fi
  reply=($lw $sw)
}

__tt_pv_hl() {
  local t=$1 lt=${(L)1} pre
  REPLY=$t
  (( color )) && [[ -n $flt && $lt == *$flt* ]] || return 0
  pre=${lt%%$flt*}
  REPLY=${t[1,${#pre}]}$hm${t[${#pre}+1,${#pre}+${#flt}]}$TTHEME_SGR[/match]$2${t[${#pre}+${#flt}+1,-1]}
}

__tt_pv_fit() {
  local extra=$1 cut=""
  REPLY=""
  [[ -n $extra ]] || return 0
  [[ -n $2 ]] && (( ${(m)#extra} + 3 > w )) && cut=$TTHEME_MARKS[cut]
  while [[ -n $extra ]] && (( ${(m)#extra} + ${#cut} + 3 > w )); do
    extra=${extra[1,-2]}
  done
  [[ -n $extra ]] || return 0
  extra+=$cut
  (( w -= ${(m)#extra} + 2 ))
  REPLY="  "$d$extra$r
}

__tt_pv_row() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local t=${rval[$1]} b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] r=$TTHEME_SGR[/match] z=$TTHEME_SGR[reset] on="" gut="  " base="" lead=$TTHEME_SGR[dim] mark=" " name arrow=$TTHEME_MARKS[closed] hl by="" extra part ind
  local -i w
  (( color )) || b= d= r= z= lead=
  if (( $1 == cur )); then
    gut=$gc$TTHEME_MARKS[gutter]$r" "
    (( color )) && on=$sb
  elif (( $1 == mhi && color )); then
    gut=$d$TTHEME_MARKS[gutter]$r" "
    d="" lead=""
  fi
  if [[ ${rtype[$1]} == rule ]]; then
    name='── Originals '
    REPLY="   "$d$name${(l:lw - 4 - ${#name}::─:)}$z
    return 0
  fi
  if [[ ${rtype[$1]} == hdr ]]; then
    [[ -n $flt || -n ${exp[$t]} ]] && arrow=$TTHEME_MARKS[opened]
    name=${TTHEME_WORK_NAME[$t]:-$t}
    (( ${(m)#name} > lw - 10 )) && name="${name[1,lw-11]}…"
    base=$b
    if (( color )) && [[ $t == "$ag" || $ag == "$t"/* ]]; then
      base+=$ac lead=$ac
    elif (( $1 == cur )); then
      lead=""
    fi
    [[ $mhov == "fold $1" ]] && lead=$ac
    __tt_pv_hl "$name" "$base"
    hl=$REPLY
    w=$(( lw - 6 - ${(m)#name} - ${#rcnt[$1]} ))
    __tt_pv_fit "${TTHEME_WORK_NATIVE[$t]}" cut
    extra=$REPLY
    (( w < 1 )) && w=1
    REPLY=$gut$on" "$lead$arrow$r" "$base$hl$r$extra${(l:w:: :)}$d${rcnt[$1]}$r" "$z
    return 0
  fi
  if [[ ${rtype[$1]} == cat ]]; then
    [[ -n $flt || -n ${exp[$t]} ]] && arrow=$TTHEME_MARKS[opened]
    part=${t#*/}
    name=${TTHEME_WORK_NAME[$part]:-$part}
    (( ${(m)#name} > lw - 12 )) && name="${name[1,lw-13]}…"
    base=$b
    if (( color )) && [[ $t == "$ag" ]]; then
      base+=$ac lead=$ac
    elif (( $1 == cur )); then
      lead=""
    fi
    [[ $mhov == "fold $1" ]] && lead=$ac
    __tt_pv_hl "$name" "$base"
    hl=$REPLY
    w=$(( lw - 8 - ${(m)#name} - ${#rcnt[$1]} ))
    __tt_pv_fit "${TTHEME_WORK_NATIVE[$part]}" cut
    extra=$REPLY
    (( w < 1 )) && w=1
    REPLY=$gut$on"   "$lead$arrow$r" "$base$hl$r$extra${(l:w:: :)}$d${rcnt[$1]}$r" "$z
    return 0
  fi
  if (( $1 == cur )); then
    mark=$gc"■"$r base=$b
  elif [[ -n $cdot && $t == "$cn" ]]; then
    mark=$ac$cdot$r
  fi
  name=${t##*/} ind="   "
  [[ ${rtop[$1]} == */* ]] && ind="     "
  [[ ${t%%/*} != $TTHEME_OFFICIAL ]] && (( ${+TTHEME_WORK_NAME[${rtop[$1]}]} )) && by=${t%%/*}
  (( ${TTHEME_TUNED[(Ie)$t]} )) && w=-2
  (( ${(m)#name} > lw - 17 - ${#ind} + w )) && name="${name[1,lw-18-${#ind}+w]}…"
  __tt_pv_hl "$name" "$base"
  hl=$REPLY
  if (( w )); then
    (( color )) && hl+=" "$TTHEME_SGR[warn]$TTHEME_MARKS[on]$TTHEME_SGR[/warn] || hl+=" "$TTHEME_MARKS[on]
  fi
  extra=""
  for part in "${(@s:|:)TTHEME_NATIVE_NAMES[$t]}" "${TTHEME_CHARACTER[$t]}"; do
    __tt_pv_alias "${t##*/}" "$part"
    [[ -n $REPLY ]] && { extra=$REPLY; break }
  done
  if (( color )); then
    [[ -n ${tstrip[$t]} ]] || __tt_pv_strip $t
    w=$(( w + lw - 16 - ${#ind} - ${#name} ))
  else
    w=$(( w + lw - 4 - ${#ind} - ${#name} ))
  fi
  __tt_pv_fit "$by" cut
  by=$REPLY
  __tt_pv_fit "$extra"
  extra=$REPLY
  if (( $1 == mhi && color )); then
    by=${by//"$TTHEME_SGR[dim]"/} extra=${extra//"$TTHEME_SGR[dim]"/}
  fi
  if (( color )); then
    (( w < 1 )) && w=1
    REPLY=$gut$on"$ind$mark $base$hl$r$by$extra${(l:w:: :)}${tstrip[$t]} "$z
  else
    REPLY="$gut$ind$mark $hl$by$extra"
  fi
}
