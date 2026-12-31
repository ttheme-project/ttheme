__tt_pv_reach() {
  local key=${pkeys[pk]} base k one lab d=${TTHEME_SGR[dim]} z=${TTHEME_SGR[reset]} REPLY pick=${bgview[$pick]:-$pick}
  local -a reply was=() wide=()
  local -A held=()
  local -i room=$2 spare i
  for k in "${!TTHEME_PINS[@]}"; do held[$k]=${TTHEME_PINS[$k]}; done
  local -A TTHEME_PINS=()
  (( color )) || d='' z=''
  (( room >= 3 )) || room=3
  if [[ $key == ssh:* ]]; then
    base=$key
  else
    __tt_pin_base "$key"
    base=$REPLY
  fi
  for k in "${!held[@]}"; do
    one=''
    if [[ $key == ssh:* ]]; then
      [[ $k != "$key" ]] || one=$k
    elif [[ $k == /* ]]; then
      __tt_pin_base "$k"
      [[ $REPLY != "$base" ]] || one=$k
    fi
    [[ -n $one ]] || { TTHEME_PINS[$k]=${held[$k]}; continue; }
    [[ $k != "$key" || ${held[$k]} != "$pick" ]] || continue
    __tt_label "${held[$k]}"
    lab=$REPLY
    __tt_pin_scope "$k"
    was+=("$lab") wide+=("$REPLY")
  done
  TTHEME_PINS[$key]=$pick
  __tt_map_whole "$1" "$room" "$base"
  spare=$(( room - ${#reply[@]} ))
  reach=("${reply[@]}")
  [[ $key != /* && ${#was[@]} -eq 0 ]] || reach+=('')
  __tt_pin_where "$key"
  base=$REPLY
  for (( i = 0; i < ${#was[@]}; i++ )); do
    if ! __tt_clip "${d}Replaces ${was[i]} on $base  ${wide[i]}$z" "$1" && (( spare > 0 )); then
      __tt_clip "${d}Replaces ${was[i]}$z" "$1"
      reach+=("$REPLY")
      __tt_clip "$d  on $base  ${wide[i]}$z" "$1"
      (( spare-- ))
    fi
    reach+=("$REPLY")
  done
  __tt_label "$pick"
  __tt_width "$REPLY"
  i=$REPLY
  __tt_pin_scope "$key"
  __tt_clip "→ $base  $REPLY" "$(( $1 - i - 2 ))"
  rsub=$REPLY
  [[ $key == /* ]] || return 0
  __tt_here_fit 'Then here' "$1"
  reach+=("${reply[@]}")
}

__tt_pv_inks() {
  local acx sbx six
  local -a ap=($applied)
  dd=${TTHEME_SGR[dim]} zz=${TTHEME_SGR[reset]} ac=${TTHEME_SGR[accent]} pl=${TTHEME_SGR[pill]} hm=${TTHEME_SGR[match]}
  [[ -n $applied ]] || return 0
  acx=${ap[2]#\#} sbx=${ap[3]#\#} six=${ap[10]#\#}
  printf -v gc '\e[38;2;%d;%d;%dm' $((16#${acx:0:2})) $((16#${acx:2:2})) $((16#${acx:4:2}))
  printf -v sb '\e[48;2;%d;%d;%dm' $((16#${sbx:0:2})) $((16#${sbx:2:2})) $((16#${sbx:4:2}))
  [[ $applied != "$painted" && -n $six ]] || return 0
  printf -v ac '\e[38;2;%d;%d;%dm' $((16#${six:0:2})) $((16#${six:2:2})) $((16#${six:4:2}))
  pl+=$ac hm+=$ac
}

__tt_pv_example() {
  local gpool='▓▒░#*+=<>?/-_' gstill=' ' gout='' char
  local -i room=$1 gkeep gi
  ex="$expal | $extop"
  (( ${#ex} <= room )) || ex=${ex:0:room - 1}…
  (( gstep > 0 )) || return 0
  gkeep=$(( ${#ex} * (8 - gstep) / 8 ))
  if [[ $TTHEME_FX != @(decode|glitch) ]]; then
    ex=${ex:0:gkeep}▏
    return 0
  fi
  [[ $TTHEME_FX != decode ]] || gpool=abcdefghijklmnopqrstuvwxyz gstill='[^[:alnum:]]'
  for (( gi = 1; gi <= ${#ex}; gi++ )); do
    char=${ex:gi - 1:1}
    if (( gi + (gi * 7 + gseed) % 3 <= gkeep )) || [[ $char == $gstill ]]; then
      gout+=$char
    else
      gout+=${gpool:RANDOM % ${#gpool}:1}
    fi
  done
  ex=$gout
}

__tt_pv_draw() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local hint=${1-} out line cnt ex ag='' ac='' gc='' pl='' hm='' sb='' dd='' zz='' nflt='' rsub='' find typed=$flt bd='' edge rowtip REPLY
  local -i lw sw split sc sbot=$ph teend se=$(( pw - 1 )) h k i N=${#rval[@]} mt=${#TTHEME_ORDER[@]} wiped=0 tall=$(( ph >= 22 )) hd rowtw
  local -a reply small paint
  local -A mm=()
  [[ $screen != group ]] || hint=''
  bgstrip='' bgframe=''
  if [[ -n $flt ]]; then
    __tt_pv_norm "$flt"
    nflt=$REPLY
  fi
  __tt_pv_lw
  lw=${reply[0]} sw=${reply[1]}
  split=$(( sw > 0 )) sc=$(( pw - sw ))
  hd=$(( tall ? hub + 4 : 2 )) pvhd=$hd
  h=$(( ph - hd - 4 ))
  reach=()
  if [[ -n $pick && $mode == pin ]]; then
    if (( split )); then
      __tt_pv_reach "$(( sw - 4 ))" "$(( ph - 7 ))"
    else
      __tt_pv_reach "$se" "$(( ph - hd - 12 ))"
      h=$(( ph - hd - 5 - ${#reach[@]} ))
    fi
  fi
  (( h >= 1 )) || h=1
  (( cur >= top )) || top=$cur
  (( cur < top + h )) || top=$(( cur - h + 1 ))
  (( top >= 1 )) || top=1
  (( N <= h || top <= N - h + 1 )) || top=$(( N - h + 1 ))
  (( N > h )) || top=1
  if (( color )); then
    __tt_pv_inks
    [[ ${rtype[cur]-} != thm ]] || ag=${rtop[cur]}
  fi
  if [[ -n $flt ]]; then
    for (( i = 1; i <= N; i++ )); do
      [[ ${rtype[i]} != thm ]] || mm[${rval[i]}]=1
    done
    mt=${#mm[@]}
  fi
  cnt=$mt/${#TTHEME_ORDER[@]}
  out=$'\e[H'
  if (( resized )); then
    out+=$'\e[K\e[2H\e[J\e[H'
    (( ! bgcw )) || { __tt_bg_wipe; out+=$REPLY; __tt_pv_bg_lost; }
    resized=0 wiped=1
  fi
  [[ $hint == hint ]] && (( ! wiped )) || pvz=()
  if (( pw < 40 || ph < 12 )); then
    __tt_capped 'esc cancel'
    small=(ttheme "Needs 40×12, now ${pw}×${ph}" "$REPLY") paint=('' '' '')
    (( ! color )) || paint=("${TTHEME_SGR[bold]}$ac" '' "${TTHEME_SGR[dim]}")
    for (( k = 0; k < 3 && k < ph; k++ )); do
      __tt_pv_cut "${small[k]}" "$pw"
      (( ! k )) || out+=$'\n'
      out+=${paint[k]}$REPLY${paint[k]:+${TTHEME_SGR[reset]}}$'\e[K'
    done
    out+=$'\e[J'
    __tt_pv_flush
    return 0
  fi
  if [[ $screen == sample ]]; then
    __tt_pv_whole
    return 0
  fi
  if [[ $screen == edit ]] && (( ! split )); then
    __tt_pv_te_draw
    return 0
  fi
  __tt_fill "$(( lw - 3 ))" ─
  edge=$REPLY
  (( ! color )) || bd=${TTHEME_SGR[bold]}
  __tt_pv_cut "$typed" "$(( lw - 12 ))"
  typed=$REPLY
  if [[ -n $flt ]]; then
    find=${typed}_
  else
    __tt_pv_example "$(( tall ? lw - 21 : lw - 19 - ${#cnt} ))"
    find="${dd}Search… e.g. $ex$zz"
  fi
  __tt_width "$typed"
  if (( tall )); then
    pvsr=$(( hub + 3 )) pvsc=$(( 6 + REPLY ))
    line=$'\e['$lw"X $dd│$zz $dd${TTHEME_MARKS[search]}$zz $find"$'\e['$lw"G$dd│$zz"
  else
    pvsr=$(( hub + 1 )) pvsc=$(( 4 + REPLY ))
    line=$'\e['$lw"X $dd${TTHEME_MARKS[search]}$zz $find"$'\e['$(( lw - ${#cnt} ))"G$dd$cnt$zz"
  fi
  if [[ $hint == hint ]] && (( ! wiped )); then
    printf '%s' $'\e['"$pvsr"'H'"${TTHEME_SGR[reset]}$line"
    printf '\e[%d;%dH\e[?2026l' "$pvsr" "$pvsc"
    return 0
  fi
  if (( hub )); then
    __tt_pv_bar
    out+=$REPLY$'\e[K\n'
  fi
  if (( tall )); then
    __tt_pv_chip "$(( hub + 1 ))" "$(( lw - 12 - ${#cnt} ))"
    out+=" ${bd}Preview$zz $dd($cnt)$zz"$'\e[K'$REPLY$'\n'
    if (( tips )); then
      __tt_pv_tip type
      out+=" $dd╭─$zz$REPLY"
      __tt_cap type
      (( color )) || REPLY="[$REPLY]"
      __tt_width "$REPLY"
      __tt_fill "$(( lw - 4 - REPLY ))" ─
      out+=$dd$REPLY╮$zz$'\e[K\n'
    else
      out+=" $dd╭$edge╮$zz"$'\e[K\n'
    fi
    out+=$line$'\e[K\n'" $dd╰$edge╯$zz"$'\e[K\n'
  else
    out+=$line$'\e[K\n'
    (( hub )) || out+=$'\e[K\n'
  fi
  if (( N > h && top > 1 )); then
    if [[ $mhov == 'more -1' ]]; then
      out+="   ${TTHEME_MARKS[above]} $(( top - 1 )) more"
    else
      out+="   $dd${TTHEME_MARKS[above]} $(( top - 1 )) more$zz"
    fi
    pvz+=("$(( hd + 1 )) 1 $lw more -1")
  fi
  out+=$'\e[K\n'
  if (( mhi && mhrow >= hd + 2 && mhrow < hd + 2 + h )); then
    i=$(( top + mhrow - hd - 2 ))
    if (( i != mhi && i <= N )) && [[ ${rtype[i]} != rule ]]; then
      mhi=$i mhov="row $i"
    fi
  fi
  for (( k = 0; k < ph - hd - 2; k++ )); do
    i=$(( top + k ))
    line='' rowtip=''
    if (( k < h )); then
      if (( ! N )); then
        (( k )) || { __tt_clip "   ${dd}No palettes match '$flt'$zz" "$lw"; line=$REPLY; }
        if (( k == 2 && hub )) && [[ -n $flt ]] && __tt_in browse "${TTHEME_HUB_TABS[@]}"; then
          if (( color )); then
            line="  $ac${TTHEME_MARKS[gutter]}$zz $pl ${TTHEME_MARKS[search]} Search marketplace for '$flt' $zz"
          else
            line="  ${TTHEME_MARKS[gutter]} [${TTHEME_MARKS[search]} Search marketplace for '$flt']"
          fi
          __tt_clip "$line" "$lw"
          line=$REPLY
          pvz+=("$(( hd + 2 + k )) 1 $lw tosearch")
        fi
      elif (( i <= N )); then
        __tt_pv_row "$i"
        line=$REPLY
        if (( tips && i == cur )) && [[ ${rtype[i]} != rule ]]; then
          __tt_cap enter
          __tt_width "$REPLY"
          rowtw=$(( REPLY + 2 * ! color ))
          if (( lw + 2 + rowtw <= (split ? sc - 1 : pw) )); then
            __tt_pv_tip enter
            rowtip=$'\e['$(( lw + 2 ))'G'$REPLY
          fi
        fi
        pvz+=("$(( hd + 2 + k )) 1 $lw row $i")
        case ${rtype[i]} in
          hdr) pvz+=("$(( hd + 2 + k )) 3 5 fold $i") ;;
          cat) pvz+=("$(( hd + 2 + k )) 5 7 fold $i") ;;
        esac
      fi
    elif (( k == h && N > h && top + h <= N )); then
      line="   $dd${TTHEME_MARKS[below]} $(( N - top - h + 1 )) more$zz"
      [[ $mhov != 'more 1' ]] || line="   ${TTHEME_MARKS[below]} $(( N - top - h + 1 )) more"
      pvz+=("$(( hd + 2 + k )) 1 $lw more 1")
    fi
    out+=$line$'\e[K'$rowtip$'\n'
  done
  __tt_pv_foot "$se"
  if [[ $screen == group ]] || (( ${pvgx[group]:-0} > 0 && ${pvgseen[group]:-0} >= pvgframe - 1 )); then
    __tt_pv_gdraw
  fi
  if (( split )); then
    if (( help && sw >= 48 )); then
      __tt_pv_help
    elif (( ${#reach[@]} )); then
      __tt_label "$pick"
      __tt_pv_box 1 "$(( ${#reach[@]} + 3 < ph - 2 ? ${#reach[@]} + 3 : ph - 2 ))" "$REPLY" "$rsub"
      for (( k = 1; k <= ${#reach[@]} && k + 2 < ph - 2; k++ )); do
        out+=$'\e['$(( k + 2 ))';'$(( sc + 2 ))'H'${reach[k - 1]}
      done
    elif [[ $screen == edit ]]; then
      __tt_pv_te_head "$sc" "$se"
      __tt_pv_te_panel "$sc" "$se" 3 "$(( ph - 2 ))"
      __tt_pv_keys panel "$teend"
    elif [[ ${rtype[cur]-} == thm ]]; then
      __tt_pv_te_glance "${rval[cur]}" "$sc" "$se" "$(( ph - 2 ))"
      __tt_pv_keys list "$teend"
    else
      __tt_pv_keys list
      __tt_clip "${dd}Move onto a palette to see it here$zz" "$(( se - sc + 1 ))"
      out+=$'\e[1;'$sc'H'$REPLY
    fi
    (( ! help || sw >= 48 )) || __tt_pv_help
  else
    if (( ${#reach[@]} )); then
      __tt_label "$pick"
      __tt_pv_head "$(( ph - 2 - ${#reach[@]} ))" 1 "$se" "$REPLY" "$rsub"
      for (( k = 1; k <= ${#reach[@]}; k++ )); do
        out+=$'\e['$(( ph - 2 - ${#reach[@]} + k ))';1H'${reach[k - 1]}
      done
    fi
    (( ! help )) || __tt_pv_help
  fi
  __tt_pv_note "$se"
  (( osdt <= 0 )) || __tt_pv_osd
  __tt_pv_flush
}

__tt_pv_markets() {
  [[ ${LC_ALL-} == C ]] || { __tt_bytewise __tt_pv_markets "$@"; return $?; }
  local one own=''
  local -a rest=()
  for one; do
    if [[ $one == "$TTHEME_OFFICIAL" ]]; then own=$one; else rest+=("$one"); fi
  done
  reply=("${rest[@]}")
  __tt_sorted
  reply=(${own:+"$own"} "${reply[@]}")
}

__tt_pv_tops() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local k s w p
  local -a by=() order reply
  tops=() tmembers=()
  __tt_order
  order=("${reply[@]}")
  if [[ $TTHEME_GROUP == marketplace ]]; then
    for k in "${order[@]}"; do
      p=${k%%/*} s=${TTHEME_SUBJECT[$k]-}
      [[ -n ${tmembers[$p]-} ]] || by+=("$p")
      tmembers[$p]+=" $k"
      if [[ -z $s ]]; then
        tmembers[$p/]+=" $k"
        continue
      fi
      for w in "${s%%/*}" ${TTHEME_ALSO[$k]-}; do
        tmembers[$p/$w]+=" $k"
      done
    done
    __tt_pv_markets "${by[@]}"
    tops=("${reply[@]}")
    return 0
  fi
  for k in "${order[@]}"; do
    s=${TTHEME_SUBJECT[$k]-}
    if [[ -z $s ]]; then
      w=${k%%/*}
      [[ -n ${tmembers[$w]-} ]] || by+=("$w")
      tmembers[$w]+=" $k"
      continue
    fi
    for w in "${s%%/*}" ${TTHEME_ALSO[$k]-}; do
      tmembers[$w]+=" $k"
    done
  done
  for w in "${TTHEME_WORKS[@]}"; do
    [[ -z ${tmembers[$w]-} ]] || tops+=("$w")
  done
  tops+=("${by[@]}")
}

__tt_pv_canpick() {
  canpick=0
  if [[ $mode == pin ]]; then
    canpick=1
  elif __tt_keepable && [[ $TTHEME_TAB_PALETTE == off ]]; then
    canpick=1
  fi
}

__tt_pv_init() {
  local REPLY
  __tt_pv_tops
  [[ -z $orig ]] || { __tt_name_of "$orig"; cn=$REPLY; }
  [[ -n ${TTHEME_PALETTE[${cn:--}]-} ]] || return 0
  cdot=${TTHEME_MARKS[current]}
  [[ $mode == pin ]] || return 0
  __tt_look_of "$orig"
  [[ $REPLY != *:* ]] || bgview[$cn]=$REPLY
  return 0
}

__tt_pv_roll() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a pool=("${TTHEME_WORKS[@]}")
  gseed=$RANDOM exnext=$(( SECONDS + 3 ))
  (( ${#TTHEME_ORDER[@]} )) || return 0
  (( ${#pool[@]} )) || pool=("${TTHEME_ORDER[@]%%/*}")
  expal=${TTHEME_ORDER[RANDOM % ${#TTHEME_ORDER[@]}]}
  expal=${expal##*/}
  extop=${pool[RANDOM % ${#pool[@]}]}
  extop=${TTHEME_WORK_NAME[$extop]:-$extop}
}

__tt_pv_size() {
  local sz
  sz=$(stty size 2> /dev/null)
  pvsized=${EPOCHREALTIME/[.,]}
  [[ $sz == [1-9]*([0-9])' '[1-9]*([0-9]) && $sz != "$ph $pw" ]] || return 1
  ph=${sz%% *} pw=${sz##* } resized=1
  return 0
}

__tt_pv_behind() {
  local job=$1 pick=$2 done=$3 note=$4
  shift 4
  exec {pvjobfd}< <(text=$(__tt_pv_settled "$@" < /dev/null 2>&1); printf '%s\x1e%d' "$text" "$?")
  pvjob=$job pvjobpick=$pick pvjobdone=$done pvjobnote=$note pvjobat=${EPOCHREALTIME/[.,]} pvjobtick=0
  msg=$note msgt=300
}

__tt_pv_held() { [[ -n $pvjob && ( $pvjob == '*' || $tune == "$pvjob" ) ]]; }

__tt_pv_spins() {
  local at=${1-$bgframe}
  [[ -n $pvjob && -n $at && ( $pvjob == '*' || ${at##* } == "$pvjobpick" ) ]]
}

__tt_pv_settled() {
  local -i end=$(( ${EPOCHREALTIME/[.,]} + 3000000 ))
  while (( TTHEME_BG_JOB )) && kill -0 "$TTHEME_BG_JOB" 2> /dev/null && (( ${EPOCHREALTIME/[.,]} < end )); do
    __tt_nap 0.01
  done
  "$@"
}

__tt_pv_behind_ended() {
  local job=$pvjob done=$pvjobdone text=''
  local -i rc=1
  if [[ ${1-} != drop ]]; then
    IFS= read -r -d '' -u "$pvjobfd" text
    [[ $text != *$'\x1e'* ]] || rc=${text##*$'\x1e'}
    text=${text%$'\x1e'*}
  fi
  exec {pvjobfd}<&-
  pvjob='' pvjobpick='' pvjobwant='' pvjobdone='' pvjobnote='' pvjobfd=0
  [[ ${1-} != drop ]] || return 0
  text=${text//$'\n'/ }
  "$done" "$job" "${text##+( )}" "$rc"
  return 0
}

__tt_pv_behind_tick() {
  [[ -n $pvjob ]] || return 1
  local -i tick
  if read -r -t 0 -u "$pvjobfd"; then
    __tt_pv_behind_ended
    return 0
  fi
  [[ $msg != "$pvjobnote" ]] || msgt=300
  tick=$(( (${EPOCHREALTIME/[.,]} - pvjobat) / 80000 ))
  (( tick != pvjobtick )) || return 1
  pvjobtick=$tick
  if __tt_pv_spins; then
    printf '\e[?2026h'
    __tt_pv_bg_orbit "$tick"
    printf '\e[%d;%dH\e[?2026l' "$pvsr" "$pvsc"
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.tick orbit
  fi
  return 1
}

__tt_pv_behind_wait() {
  local REPLY
  until [[ -z $pvjob ]] || __tt_pv_behind_tick; do
    __tt_char 0.08 || continue
    [[ $REPLY != $'\x03' ]] || { __tt_pv_behind_ended drop; return 0; }
    pvrest+=$REPLY
  done
  return 0
}
