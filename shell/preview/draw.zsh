__tt_pv_reach() {
  local key=${pkeys[pk]} base k lab t=$'\t' d=$TTHEME_SGR[dim] z=$TTHEME_SGR[reset] REPLY pick=${bgview[$pick]:-$pick}
  local -a reply was=()
  local -A TTHEME_PINS=("${(@kv)TTHEME_PINS}")
  local -i room=$2 spare
  (( color )) || d= z=
  (( room < 3 )) && room=3
  if [[ $key == ssh:* ]]; then
    if [[ -n ${TTHEME_PINS[$key]} && $TTHEME_PINS[$key] != "$pick" ]]; then
      __tt_label "${TTHEME_PINS[$key]}"
      lab=$REPLY
      __tt_pin_scope "$key"
      was+=("$lab$t$REPLY")
    fi
    TTHEME_PINS[$key]=$pick
    base=$key
  else
    __tt_pin_base "$key"
    base=$REPLY
    for k in ${(k)TTHEME_PINS}; do
      [[ $k == /* ]] || continue
      __tt_pin_base "$k"
      [[ $REPLY == "$base" ]] || continue
      if [[ $k != "$key" || $TTHEME_PINS[$k] != "$pick" ]]; then
        __tt_label "${TTHEME_PINS[$k]}"
        lab=$REPLY
        __tt_pin_scope "$k"
        was+=("$lab$t$REPLY")
      fi
      unset "TTHEME_PINS[$k]"
    done
    TTHEME_PINS[$key]=$pick
  fi
  __tt_map_whole $1 $room "$base"
  spare=$(( room - ${#reply} ))
  reach=("${reply[@]}")
  [[ $key == /* || ${#was} -gt 0 ]] && reach+=("")
  __tt_pin_where "$key"
  base=$REPLY
  for k in $was; do
    if ! __tt_clip "${d}Replaces ${k%$t*} on $base  ${k##*$t}$z" $1 && (( spare > 0 )); then
      __tt_clip "${d}Replaces ${k%$t*}$z" $1
      reach+=("$REPLY")
      __tt_clip "${d}  on $base  ${k##*$t}$z" $1
      (( spare-- ))
    fi
    reach+=("$REPLY")
  done
  __tt_label "$pick"
  lab=$REPLY
  __tt_pin_scope "$key"
  __tt_clip "→ $base  $REPLY" $(( $1 - ${(m)#lab} - 2 ))
  rsub=$REPLY
  [[ $key == /* ]] || return 0
  __tt_here_fit "Then here" $1
  reach+=("${reply[@]}")
}

__tt_pv_draw() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local out line cnt ex ag="" ac="" gc="" pl="" hm="" sb="" dd="" zz="" state=on nflt="" rsub="" REPLY
  local -i lw sw split sc sbot=$ph teend se=$(( pw - 1 )) h k i N=${#rval} mt=${#TTHEME_ORDER} wiped=0 tall=$(( ph >= 22 )) hd
  local -a held
  [[ $screen == group ]] && set --
  bgstrip="" bgframe=""
  if [[ -n $flt ]]; then
    __tt_pv_norm "$flt"
    nflt=$REPLY
  fi
  __tt_pv_lw
  lw=$reply[1] sw=$reply[2]
  split=$(( sw > 0 )) sc=$(( pw - sw ))
  hd=$(( tall ? hub + 4 : 2 )) pvhd=$hd
  h=$(( ph - hd - 4 ))
  reach=()
  if [[ -n $pick && $mode == pin ]]; then
    if (( split )); then
      __tt_pv_reach $(( sw - 4 )) $(( ph - 7 ))
    else
      __tt_pv_reach $se $(( ph - hd - 12 ))
      h=$(( ph - hd - 5 - ${#reach} ))
    fi
  fi
  (( h < 1 )) && h=1
  (( cur < top )) && top=$cur
  (( cur >= top + h )) && top=$(( cur - h + 1 ))
  (( top < 1 )) && top=1
  (( N > h && top > N - h + 1 )) && top=$(( N - h + 1 ))
  (( N <= h )) && top=1
  if (( color )); then
    dd=$TTHEME_SGR[dim] zz=$TTHEME_SGR[reset] ac=$TTHEME_SGR[accent] pl=$TTHEME_SGR[pill] hm=$TTHEME_SGR[match]
    if [[ -n $applied ]]; then
      local -a ap=(${=applied})
      local acx=${ap[3]#\#} sbx=${ap[4]#\#} six=${ap[11]#\#}
      printf -v gc '\e[38;2;%d;%d;%dm' $((16#${acx:0:2})) $((16#${acx:2:2})) $((16#${acx:4:2}))
      printf -v sb '\e[48;2;%d;%d;%dm' $((16#${sbx:0:2})) $((16#${sbx:2:2})) $((16#${sbx:4:2}))
      if [[ $applied != "$painted" && -n $six ]]; then
        printf -v ac '\e[38;2;%d;%d;%dm' $((16#${six:0:2})) $((16#${six:2:2})) $((16#${six:4:2}))
        pl+=$ac hm+=$ac
      fi
    fi
    [[ ${rtype[cur]} == thm ]] && ag=${rtop[cur]}
  fi
  if [[ -n $flt ]]; then
    local -a mm=()
    for (( i = 1; i <= N; i++ )); do
      [[ ${rtype[i]} == thm ]] && mm+=(${rval[i]})
    done
    mm=(${(u)mm})
    mt=${#mm}
  fi
  cnt="$mt/${#TTHEME_ORDER}"
  out=$'\e[H'
  if (( resized )); then
    out+=$'\e[K\e[2H\e[J\e[H'
    (( bgcw )) && { __tt_bg_wipe; out+=$REPLY; __tt_pv_bg_lost }
    resized=0 wiped=1
  fi
  [[ $1 == hint ]] && (( ! wiped )) || pvz=()
  if (( pw < 40 || ph < 12 )); then
    __tt_capped "esc cancel"
    local -a small=(ttheme "Needs 40×12, now ${pw}×${ph}" "$REPLY") paint=("" "" "")
    (( color )) && paint=($TTHEME_SGR[bold]$ac "" $TTHEME_SGR[dim])
    for (( k = 1; k <= 3 && k <= ph; k++ )); do
      line=${small[k]}
      while (( ${(m)#line} > pw )); do line=${line[1,-2]}; done
      (( k > 1 )) && out+=$'\n'
      out+=${paint[k]}$line${paint[k]:+$TTHEME_SGR[reset]}$'\e[K'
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
  local find typed=$flt bd="" edge=${(l:$(( lw - 3 ))::─:)}
  (( color )) && bd=$TTHEME_SGR[bold]
  while [[ -n $typed ]] && (( ${(m)#typed} > lw - 12 )); do typed=${typed[1,-2]}; done
  if [[ -n $flt ]]; then
    find=$typed"_"
  else
    ex="$expal | $extop"
    local -i room=$(( tall ? lw - 21 : lw - 19 - ${#cnt} ))
    (( ${#ex} > room )) && ex="${ex[1,room-1]}…"
    if (( gstep > 0 )); then
      local gkeep=$(( ${#ex} * (8 - gstep) / 8 ))
      if [[ $TTHEME_FX == (decode|glitch) ]]; then
        local gpool='▓▒░#*+=<>?/-_' gstill=' ' gout="" gi
        [[ $TTHEME_FX == decode ]] && gpool='abcdefghijklmnopqrstuvwxyz' gstill='[^[:alnum:]]'
        for (( gi = 1; gi <= ${#ex}; gi++ )); do
          if (( gi + (gi * 7 + gseed) % 3 <= gkeep )) || [[ ${ex[gi]} == $~gstill ]]; then
            gout+=${ex[gi]}
          else
            gout+=${gpool[RANDOM % ${#gpool} + 1]}
          fi
        done
        ex=$gout
      else
        ex="${ex[1,gkeep]}▏"
      fi
    fi
    find=$dd"Search… e.g. $ex"$zz
  fi
  if (( tall )); then
    pvsr=$(( hub + 3 )) pvsc=$(( 6 + ${(m)#typed} ))
    line=$'\e['$lw'X '$dd"│"$zz" "$dd$TTHEME_MARKS[search]$zz" "$find$'\e['$lw'G'$dd"│"$zz
  else
    pvsr=$(( hub + 1 )) pvsc=$(( 4 + ${(m)#typed} ))
    line=$'\e['$lw'X '$dd$TTHEME_MARKS[search]$zz" "$find$'\e['$(( lw - ${#cnt} ))'G'$dd$cnt$zz
  fi
  if [[ $1 == hint ]] && (( ! wiped )); then
    print -rn -- $'\e['$pvsr'H'$TTHEME_SGR[reset]$line
    printf '\e[%d;%dH\e[?2026l' $pvsr $pvsc
    return 0
  fi
  if (( hub )); then
    __tt_pv_bar
    out+=$REPLY$'\e[K\n'
  fi
  if (( tall )); then
    __tt_pv_chip $(( hub + 1 )) $(( lw - 12 - ${#cnt} ))
    out+=" "$bd"Preview"$zz" "$dd"($cnt)"$zz$'\e[K'$REPLY$'\n'
    if (( tips )); then
      __tt_pv_tip type
      out+=" "$dd"╭─"$zz$REPLY
      __tt_cap type
      (( color )) || REPLY="[$REPLY]"
      out+=$dd${(l:lw - 4 - ${(m)#REPLY}::─:)}"╮"$zz$'\e[K\n'
    else
      out+=" "$dd"╭"$edge"╮"$zz$'\e[K\n'
    fi
    out+=$line$'\e[K\n'" "$dd"╰"$edge"╯"$zz$'\e[K\n'
  else
    out+=$line$'\e[K\n'
    (( hub )) || out+=$'\e[K\n'
  fi
  if (( N > h && top > 1 )); then
    if [[ $mhov == "more -1" ]]; then
      out+="   "$TTHEME_MARKS[above]" $(( top - 1 )) more"
    else
      out+="   "$dd$TTHEME_MARKS[above]" $(( top - 1 )) more"$zz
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
  local rowtip
  local -i rowtw
  for (( k = 0; k < ph - hd - 2; k++ )); do
    i=$(( top + k ))
    line="" rowtip=""
    if (( k < h )); then
      if (( ! N )); then
        (( k == 0 )) && { __tt_clip "   ${dd}No palettes match '$flt'$zz" $lw; line=$REPLY }
        if (( k == 2 && hub && ${TTHEME_HUB_TABS[(Ie)browse]} )) && [[ -n $flt ]]; then
          if (( color )); then
            line="  "$ac$TTHEME_MARKS[gutter]$zz" "$pl" $TTHEME_MARKS[search] Search marketplace for '$flt' "$zz
          else
            line="  $TTHEME_MARKS[gutter] [$TTHEME_MARKS[search] Search marketplace for '$flt']"
          fi
          __tt_clip "$line" $lw
          line=$REPLY
          pvz+=("$(( hd + 2 + k )) 1 $lw tosearch")
        fi
      elif (( i <= N )); then
        __tt_pv_row $i
        line=$REPLY
        if (( tips && i == cur )) && [[ ${rtype[i]} != rule ]]; then
          __tt_cap enter
          rowtw=$(( ${(m)#REPLY} + 2 * ! color ))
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
      line="   "$dd$TTHEME_MARKS[below]" $(( N - top - h + 1 )) more"$zz
      [[ $mhov == "more 1" ]] && line="   "$TTHEME_MARKS[below]" $(( N - top - h + 1 )) more"
      pvz+=("$(( hd + 2 + k )) 1 $lw more 1")
    fi
    out+=$line$'\e[K'$rowtip$'\n'
  done
  __tt_pv_foot $se
  if [[ $screen == group ]] || (( ${pvgx[group]:-0} > 0 && ${pvgseen[group]:-0} >= pvgframe - 1 )); then
    __tt_pv_gdraw
  fi
  if (( split )); then
    if (( help && sw >= 48 )); then
      __tt_pv_help
    elif (( ${#reach} )); then
      __tt_label "$pick"
      __tt_pv_box 1 $(( ${#reach} + 3 < ph - 2 ? ${#reach} + 3 : ph - 2 )) "$REPLY" "$rsub"
      for (( k = 1; k <= ${#reach} && k + 2 < ph - 2; k++ )); do
        out+=$'\e['$(( k + 2 ))';'$(( sc + 2 ))'H'${reach[k]}
      done
    elif [[ $screen == edit ]]; then
      __tt_pv_te_head $sc $se
      __tt_pv_te_panel $sc $se 3 $(( ph - 2 ))
      __tt_pv_keys panel $teend
    elif [[ ${rtype[cur]} == thm ]]; then
      __tt_pv_te_glance ${rval[cur]} $sc $se $(( ph - 2 ))
      __tt_pv_keys list $teend
    else
      __tt_pv_keys list
      __tt_clip "${dd}Move onto a palette to see it here$zz" $(( se - sc + 1 ))
      out+=$'\e[1;'$sc'H'$REPLY
    fi
    (( help && sw < 48 )) && __tt_pv_help
  else
    if (( ${#reach} )); then
      __tt_label "$pick"
      __tt_pv_head $(( ph - 2 - ${#reach} )) 1 $se "$REPLY" "$rsub"
      for (( k = 1; k <= ${#reach}; k++ )); do
        out+=$'\e['$(( ph - 2 - ${#reach} + k ))';1H'${reach[k]}
      done
    fi
    (( help )) && __tt_pv_help
  fi
  __tt_pv_note $se
  (( osdt > 0 )) && __tt_pv_osd
  __tt_pv_flush
}

__tt_pv_markets() {
  local LC_ALL=C
  local -a rest=(${@:#$TTHEME_OFFICIAL})
  reply=(${(M)@:#$TTHEME_OFFICIAL} ${(o)rest})
}

__tt_pv_tops() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local k s w p
  local -a by=()
  tops=() tmembers=()
  __tt_order
  if [[ $TTHEME_GROUP == marketplace ]]; then
    for k in $reply; do
      p=${k%%/*} s=${TTHEME_SUBJECT[$k]}
      [[ -n ${tmembers[$p]} ]] || by+=($p)
      tmembers[$p]+=" $k"
      if [[ -z $s ]]; then
        tmembers[$p/]+=" $k"
        continue
      fi
      for w in ${s%%/*} ${=TTHEME_ALSO[$k]}; do
        tmembers[$p/$w]+=" $k"
      done
    done
    __tt_pv_markets $by
    tops=($reply)
    return 0
  fi
  for k in $reply; do
    s=${TTHEME_SUBJECT[$k]}
    if [[ -z $s ]]; then
      w=${k%%/*}
      [[ -n ${tmembers[$w]} ]] || by+=($w)
      tmembers[$w]+=" $k"
      continue
    fi
    for w in ${s%%/*} ${=TTHEME_ALSO[$k]}; do
      tmembers[$w]+=" $k"
    done
  done
  for w in $TTHEME_WORKS; do
    [[ -n ${tmembers[$w]} ]] && tops+=($w)
  done
  tops+=($by)
}

__tt_pv_canpick() {
  canpick=0
  if [[ $mode == pin ]]; then
    canpick=1
  elif __tt_keepable && [[ $TTHEME_TAB_PALETTE == off ]]; then
    canpick=1
  fi
}

__tt_pv_strip() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local hex cell=""
  local -a sw=(${=TTHEME_SWATCH[$1]})
  local -i j
  for (( j = 1; j <= 6; j++ )); do
    hex=${sw[j]#\#}
    (( j > 1 )) && cell+=" "
    if [[ -n $hex ]]; then
      cell+=$'\e[38;2;'$((16#${hex:0:2}))';'$((16#${hex:2:2}))';'$((16#${hex:4:2}))'m■'
    else
      cell+=" "
    fi
  done
  tstrip[$1]=$cell$TTHEME_SGR[/fg]
}

__tt_pv_init() {
  __tt_pv_tops
  [[ -n $orig ]] && __tt_name_of "$orig" && cn=$REPLY
  [[ -n ${TTHEME_PALETTE[$cn]} ]] || return 0
  cdot=$TTHEME_MARKS[current]
  [[ $mode == pin ]] && __tt_look_of "$orig" && [[ $REPLY == *:* ]] && bgview[$cn]=$REPLY
  return 0
}

__tt_pv_roll() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  gseed=$RANDOM exnext=$(( SECONDS + 3 ))
  (( ${#TTHEME_ORDER} )) || return 0
  local -a pool=($TTHEME_WORKS)
  (( ${#pool} )) || pool=(${(u)TTHEME_ORDER%%/*})
  expal=${${TTHEME_ORDER[RANDOM % ${#TTHEME_ORDER} + 1]}##*/}
  extop=${pool[RANDOM % ${#pool} + 1]}
  extop=${TTHEME_WORK_NAME[$extop]:-$extop}
}

__tt_pv_size() {
  local sz=$(stty size 2>/dev/null)
  pvsized=$EPOCHREALTIME
  [[ $sz == <1->" "<1-> ]] || return 1
  [[ $sz == "$ph $pw" ]] && return 1
  ph=${sz%% *} pw=${sz##* } resized=1
  return 0
}

__tt_pv_behind() {
  local job=$1 pick=$2 done=$3 note=$4
  shift 4
  exec {pvjobfd}< <({ __tt_pv_settled "$@" </dev/null 2>&1; print -rn -- $'\x1e'$? })
  pvjob=$job pvjobpick=$pick pvjobdone=$done pvjobnote=$note pvjobbuf="" pvjobat=$EPOCHREALTIME pvjobtick=0
  msg=$note msgt=300
}

__tt_pv_held() { [[ -n $pvjob && ( $pvjob == '*' || $tune == "$pvjob" ) ]] }

__tt_pv_spins() {
  local at=${1-$bgframe}
  [[ -n $pvjob && -n $at && ( $pvjob == '*' || ${at##* } == "$pvjobpick" ) ]]
}

__tt_pv_settled() {
  local -F end=$(( EPOCHREALTIME + 3 ))
  while (( TTHEME_BG_JOB )) && kill -0 $TTHEME_BG_JOB 2>/dev/null && (( EPOCHREALTIME < end )); do
    zselect -t 1 || :
  done
  "$@"
}

__tt_pv_behind_ended() {
  local job=$pvjob done=$pvjobdone text=${pvjobbuf%$'\x1e'*}
  local -i rc=1
  exec {pvjobfd}<&-
  [[ $pvjobbuf == *$'\x1e'* ]] && rc=${pvjobbuf##*$'\x1e'}
  pvjob="" pvjobpick="" pvjobwant="" pvjobdone="" pvjobnote="" pvjobbuf="" pvjobfd=0
  [[ $1 == drop ]] && return 0
  text=${${text//$'\n'/ }## #}
  $done "$job" "$text" $rc
  if [[ -n $hway && $job == "$tename" ]]; then
    (( rc )) && hway="" || __tt_te_reach
  fi
  __tt_te_track
  return 0
}

__tt_pv_behind_tick() {
  [[ -n $pvjob ]] || return 1
  local chunk
  local -a ready
  local -i tick
  while zselect -a ready -t 0 -r $pvjobfd; do
    if ! sysread -i $pvjobfd chunk; then
      __tt_pv_behind_ended
      return 0
    fi
    pvjobbuf+=$chunk
  done
  [[ $msg == "$pvjobnote" ]] && msgt=300
  tick=$(( (EPOCHREALTIME - pvjobat) / 0.08 ))
  (( tick != pvjobtick )) || return 1
  pvjobtick=$tick
  if __tt_pv_spins; then
    print -rn -- $'\e[?2026h'
    __tt_pv_bg_orbit $tick
    printf '\e[%d;%dH\e[?2026l' $pvsr $pvsc
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.tick orbit
  fi
  return 1
}

__tt_pv_behind_wait() {
  [[ -n $pvjob ]] || return 0
  local -a ready
  local -i keyed=$pvkeyed
  __tt_pv_keyboard off
  while [[ -n $pvjob ]]; do
    __tt_pv_behind_tick && continue
    (( pvint )) && { __tt_pv_behind_ended drop; break }
    zselect -a ready -t 8 -r $pvjobfd || :
  done
  (( keyed )) && __tt_pv_keyboard on
  return 0
}
