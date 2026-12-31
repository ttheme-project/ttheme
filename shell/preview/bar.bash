__tt_pv_bg_pickkey() {
  REPLY=${tpick#*:}
  [[ $tpick == *:* ]] || REPLY=${bgact[$tune]-}
}

__tt_pv_bg_credit() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local ref=${bgfrom[$tpick]-} url=${bgurl[$tpick]-} page pu lab sgr='' gap='' ansi
  local -a lead=() mo=() mc=() text=() link=()
  __tt_pv_bg_pickkey
  page=${bgpage[$tune:$REPLY]-}
  pu=${page%% *} lab=${page#* }
  [[ $url == http?(s)://* ]] || url=''
  [[ $pu == http?(s)://* ]] || pu=''
  if [[ -n $lab ]]; then
    lead+=("$gap") mo+=("$ac") mc+=("${ac:+${TTHEME_SGR[/accent]}}") text+=("$lab") link+=("$pu") gap='  '
  fi
  if [[ -n $ref ]]; then
    ansi=${ref%% *}
    ansi=${TTHEME_SITE_ANSI[${ansi:--}]-}
    (( ! color )) || [[ -z $ansi ]] || sgr=${TTHEME_SGR[fg$ansi]-}
    lead+=("$gap") mo+=("$sgr") mc+=("${sgr:+${TTHEME_SGR[/fg]}}") text+=("$ref") link+=("$url")
  fi
  __tt_pv_te_linked "$1" 7
}

__tt_pv_bg_profiles() {
  local entry gap name
  local -a lead=() mo=() mc=() text=() link=() e ents=() names=() reply
  local -i i
  __tt_pv_bg_pickkey
  [[ -z ${bgprof[$tune:$REPLY]-} ]] || mapfile -t ents <<< "${bgprof[$tune:$REPLY]}"
  if [[ -n ${bgby[$tpick]-} ]]; then
    __tt_split ', ' "${bgby[$tpick]}"
    names=("${reply[@]}")
  fi
  for entry in "${ents[@]}"; do
    e=($entry)
    __tt_in "${e[0]-}" "${names[@]}" || names+=("${e[0]-}")
  done
  for name in "${names[@]}"; do
    gap=''
    (( ! ${#text[@]} )) || gap='  '
    lead+=("$gap") mo+=('') mc+=('') text+=("$name") link+=('') gap=' '
    for entry in "${ents[@]}"; do
      e=($entry)
      [[ ${e[0]-} == "$name" ]] || continue
      for (( i = 1; i < ${#e[@]} - 1; i += 2 )); do
        lead+=("$gap") mo+=("$ac") mc+=("${ac:+${TTHEME_SGR[/accent]}}") text+=("${e[i]}") link+=("${e[i + 1]}") gap=' '
      done
    done
  done
  __tt_pv_te_linked "$1" 8
}

__tt_pv_te_linked() {
  local step piece t hl=${TTHEME_SGR[chip]} hx=${TTHEME_SGR[/chip]} shown=''
  local -i room=$1 row=$2 i n=0 at on plain=0 wide gap
  local -a urls=()
  lz=()
  for (( i = 0; i < ${#text[@]}; i++ )); do
    t=${text[i]} on=0
    [[ -n ${link[i]} ]] && (( tfocus == 1 && tf == row && tl == n + 1 )) && on=1
    if [[ -z ${link[i]} ]]; then
      step=${lead[i]}$t
    elif (( on && ! color )); then
      step="${lead[i]}${TTHEME_MARKS[link]} [$t]"
    else
      step="${lead[i]}${TTHEME_MARKS[link]} $t"
    fi
    __tt_width "$step"
    wide=$REPLY
    (( plain + wide <= room )) || break
    if [[ -z ${link[i]} ]]; then
      piece=${lead[i]}$t
    else
      (( ++n ))
      urls+=("${link[i]}")
      gap=${#lead[i]} at=$(( plain + ${#lead[i]} ))
      lz+=("$at $(( at + wide - gap - 1 )) $n")
      ! __tt_links || t=$'\e]8;;'${link[i]}$'\e\\'$t$'\e]8;;\e\\'
      if (( on && color )); then
        t=$pl$t${TTHEME_SGR[/pill]}
      elif (( on )); then
        t="[$t]"
      elif (( color )) && [[ $mhov == "telink $row $n" ]]; then
        t=$hl$t$hx
      fi
      piece="${lead[i]}${mo[i]}${TTHEME_MARKS[link]}${mc[i]} $t"
    fi
    plain+=$wide shown+=$piece
  done
  if (( row == 7 )); then
    tel7=("${urls[@]}")
  else
    tel8=("${urls[@]}")
  fi
  REPLY=$shown
  return 0
}

__tt_pv_visit() {
  [[ $1 == http?(s)://* ]] || return 0
  if [[ -n ${SSH_CONNECTION-} ]]; then
    msg=$1 msgt=300
  else
    ( xdg-open "$1" < /dev/null > /dev/null 2>&1 & )
  fi
  return 0
}

__tt_pv_copy() {
  if [[ -n ${WAYLAND_DISPLAY-} ]] && type -P wl-copy; then
    printf '%s' "$1" | wl-copy
  elif [[ -n ${DISPLAY-} ]] && type -P xclip; then
    printf '%s' "$1" | xclip -selection clipboard
  else
    return 1
  fi
} > /dev/null 2>&1

__tt_pv_bg_copy() {
  local text REPLY
  __tt_pv_bg_pickkey
  text=${bgcred[$tune:$REPLY]-}
  if [[ -z $text ]]; then
    msg='This picture names no artist and no page' msgt=300
    return 0
  fi
  if [[ -z ${SSH_CONNECTION-}${SSH_TTY-} ]] && __tt_pv_copy "$text"; then
    msg="Copied  $text" msgt=200
    return 0
  fi
  __tt_b64s "$text"
  __tt_out $'\e]52;c;'$REPLY$'\a'
  if (( TTHEME_TMUX )) && { printf '%s' "$text" | tmux load-buffer -w -; } > /dev/null 2>&1; then
    msg="Copied the artist credit to tmux's buffer (prefix ] pastes it)" msgt=300
  else
    msg="Sent the artist credit to your terminal's clipboard (if it does not paste, let your terminal write to the clipboard)" msgt=300
  fi
}

__tt_pv_tip() {
  __tt_cap "$1"
  if (( color )); then
    REPLY=${TTHEME_SGR[pill]}$REPLY${TTHEME_SGR[/pill]}
  else
    REPLY="[$REPLY]"
  fi
}

__tt_pv_span() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  __tt_pv_span_of "$1" "${TTHEME_HUB_TITLES[@]}"
}

__tt_pv_span_of() {
  local REPLY
  local -i i x=0 at=$1
  shift
  for (( i = 1; i < at; i++ )); do
    __tt_width "${!i}"
    (( x += REPLY + 2 ))
  done
  __tt_width "${!at}"
  reply=("$x" "$(( REPLY + 2 ))")
}

__tt_pv_chase() {
  local -i gap=$(( $2 - $1 )) step
  step=$(( ((gap < 0 ? -gap : gap) * 2 + 2) / 5 ))
  (( step >= 1 )) || step=1
  (( gap )) || step=0
  REPLY=$(( $1 + (gap < 0 ? -step : step) ))
}

__tt_pv_thumb() {
  local name=$1 REPLY
  local -i tx=$2 tw=$3 x=$2 w=$3
  reply=("$tx" "$tw")
  [[ -v pvgframe ]] || return 0
  if [[ -n ${pvgx[$name]-} ]] && (( ${pvgseen[$name]:-0} >= pvgframe - 1 )); then
    x=${pvgx[$name]} w=${pvgw[$name]}
  fi
  __tt_pv_chase "$x" "$tx"
  x=$REPLY
  __tt_pv_chase "$w" "$tw"
  w=$REPLY
  pvgx[$name]=$x pvgw[$name]=$w pvgseen[$name]=$pvgframe
  (( x == tx && w == tw )) || pvmoving=1
  reply=("$x" "$w")
}

__tt_pv_bar() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=${TTHEME_SGR[reset]} line=' ' mk up mo
  local -a ink reply
  local -i i at n=${#TTHEME_HUB_TITLES[@]} trackhov=0 trackpress=$mhp zc=2
  __tt_index preview "${TTHEME_HUB_TABS[@]}"
  at=$REPLY
  (( color )) || z=''
  if (( color )); then
    __tt_name_of "$applied"
    ink=(${TTHEME_MARK_INKS[$REPLY]-})
    if (( ${#ink[@]} == 3 )); then
      mo=${ink[0]#\#} up=${ink[2]#\#}
      printf -v mk '\e[38;2;%d;%d;%dm>\e[38;2;%d;%d;%dmω' $((16#${up:0:2})) $((16#${up:2:2})) $((16#${up:4:2})) $((16#${mo:0:2})) $((16#${mo:2:2})) $((16#${mo:4:2}))
      mk=${TTHEME_SGR[bold]}$mk${TTHEME_SGR[/fg]}${TTHEME_SGR[/bold]}
    else
      mk="${TTHEME_SGR[bold]}>${ac}ω${TTHEME_SGR[/accent]}${TTHEME_SGR[/bold]}"
    fi
    line+="$mk  " zc+=4
  fi
  for (( i = 1; i <= n; i++ )); do
    __tt_width "${TTHEME_HUB_TITLES[i - 1]}"
    pvz+=("1 $zc $(( zc + REPLY + 1 )) hub $i")
    (( zc += REPLY + 2 + ! color ))
  done
  [[ $mhov != 'hub '+([0-9]) ]] || trackhov=${mhov#hub }
  __tt_pv_span "$at"
  __tt_pv_thumb hub "${reply[@]}"
  __tt_track "$at" "${reply[@]}" "${TTHEME_HUB_TITLES[@]}"
  line+=$REPLY
  if (( ${tips:-0} )); then
    __tt_pv_tip tab
    line+="  $REPLY"
  fi
  REPLY=$line$z
}

__tt_pv_title() {
  __tt_width "$1"
  (( REPLY > $2 )) || { REPLY=$1; return 0; }
  __tt_pv_cut "$1" "$(( $2 - 1 ))"
  REPLY+=…
}

__tt_pv_head() {
  local b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} z=${TTHEME_SGR[reset]} title=$4 sub=${5-} right=${6-} REPLY
  local -i room=$(( $3 - $2 + 1 )) used wide
  (( color )) || b='' d='' z=''
  __tt_pv_title "$title" "$room"
  title=$REPLY
  __tt_width "$title"
  used=$REPLY
  __tt_width "$sub"
  (( used + 2 + REPLY <= room )) || sub=''
  [[ -z $sub ]] || (( used += 2 + REPLY ))
  __tt_width "$right"
  wide=$REPLY
  (( used + 2 + wide <= room )) || right='' wide=0
  out+=$'\e['$1';'$2'H'$b$gc$title$z
  [[ -z $sub ]] || out+="  $d$sub$z"
  [[ -z $right ]] || out+=$'\e['$(( $3 - wide + 1 ))'G'$d$right$z
  return 0
}

__tt_pv_standing() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a reply
  local standing=unknown latest='' was=$vline REPLY
  local -i now
  vchk=0 vwarn=0 vnew=0 vgood=0
  __tt_release_seen "$TTHEME_STATE_DIR/release.json"
  if [[ $TTHEME_AUTO_UPDATE != off && ${CI:-false} == false ]]; then
    now=$(( EPOCHSECONDS * 1000 ))
    latest=${reply[1]-}
    if (( ${reply[3]:-0} && now - ${reply[3]:-0} < 30000 )); then
      standing=checking vchk=1
    elif (( ${reply[4]:-0} )); then
      standing=failed vwarn=1
    elif [[ -n $latest ]]; then
      standing=current vgood=1
      ! __tt_newer "$latest" "$TTHEME_VERSION" || standing=newer vwarn=1 vnew=1 vgood=0
    fi
  fi
  vline=${TTHEME_STANDING[$standing]//'%1$s'/"$TTHEME_VERSION"}
  vline=${vline//'%2$s'/"$latest"}
  [[ $vline != "$was" ]]
}

__tt_pv_notes() { __tt_pv_visit "$TTHEME_RELEASES/tag/v$TTHEME_VERSION"; }

__tt_pv_spinner() { REPLY=${TTHEME_SPINNER[${EPOCHREALTIME/[.,]} / 80000 % ${#TTHEME_SPINNER[@]}]}; }

__tt_pv_keyed() { kk+=("$1") kl+=("$2"); }

__tt_pv_foot() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local b=${TTHEME_SGR[bold]} d=${TTHEME_SGR[dim]} z=${TTHEME_SGR[reset]} al=${TTHEME_SGR[alert]} on=$pl badge='' pre='' lead='' note='' right='' rk='' ver='' tb=EDIT area=PREVIEW ke ku label hl=${TTHEME_SGR[chip]} hx=${TTHEME_SGR[/chip]} REPLY
  local -a kk=() kl=() picks=() reply
  local -i end=$1 bw=$(( $1 - 1 )) i trackhov=0 trackpress=$mhp off=0
  __tt_cap esc
  ke=$REPLY
  __tt_cap alt+u
  ku=$REPLY
  vspin=0
  (( color )) || b='' d='' z='' al='' on=''
  (( ! mhp )) || hl=$pl hx=${TTHEME_SGR[/pill]}
  [[ $screen != @(edit|sample) ]] || area=$tb
  ! __tt_pv_tint || al=${TTHEME_SGR[reverse]}${TTHEME_SGR[bold]}$REPLY
  [[ -z $tpick ]] || off=${bgoff[$tpick]:-0}
  if (( help )); then
    badge="$area (HELP)" rk=esc right="$b$ke$z$d close$z"
  elif (( tips )); then
    badge="$area (HELP)" lead='Press a key to use it' kk=('?') kl=('all keys')
    rk=esc right="$b$ke$z$d close$z"
  elif [[ -n $pick ]]; then
    __tt_label "$pick"
    badge="$area (APPLY)" pre="$REPLY → "
    for label in "${plabel[@]}"; do
      label=${label# }
      picks+=("${label% }")
    done
    [[ $mhov != 'pick '+([0-9]) ]] || trackhov=${mhov#pick }
    __tt_pv_span_of "$pk" "${picks[@]}"
    __tt_pv_thumb pick "${reply[@]}"
    __tt_track "$pk" "${reply[@]}" "${picks[@]}"
    lead=$REPLY
    if [[ $mode == pin ]]; then
      badge="$area (PIN)"
      __tt_pin_where "${pkeys[pk]}"
      note=$REPLY
    elif (( pk == 2 )); then
      note='Until this tab closes'
    else
      note='New tabs, the default palette'
    fi
    kk=(←→ enter) kl=(choose confirm)
    rk=esc right="$b$ke$z$d back$z"
  elif [[ $screen == edit ]]; then
    badge=$tb
    rk=esc right="$b$ke$z$d cancel$z"
    if (( tfocus == 0 )); then
      kk=(enter ↑↓ s shift+enter '?') kl=('edit palette' move save apply keys)
      (( ! tbtn )) || kl[0]='reset palette'
      ! __tt_in "$tename" "${TTHEME_TUNED[@]}" || kk[1]=↑↓←→
    elif (( tfocus == 3 || tfocus == 4 )); then
      kk=(enter ↑↓ s '?') kl=(apply move save keys)
    elif (( tfocus == 2 )); then
      kk=(enter ↑↓ s shift+enter '?') kl=('preview palette' move save apply keys)
    else
      kk=(↑↓ ←→ s) kl=(move change save)
      if (( tf == 9 )); then
        kk=(enter ↑↓ s shift+enter) kl=(find move save apply)
      elif (( tf >= 7 )); then
        kk=(enter ←→ ↑↓ s shift+enter) kl=(open link move save apply)
      elif [[ -n $tune ]] && (( tf == 6 )); then
        __tt_pv_bg_images "$tune"
        kl[1]="picture ×$REPLY"
        (( REPLY > 1 )) || kk=(↑↓ s) kl=(move save)
        ! __tt_pv_bg_findable "$tune" || __tt_pv_keyed f find
        __tt_pv_keyed D remove
      elif [[ -n $tune ]]; then
        ! __tt_pv_bg_findable "$tune" || __tt_pv_keyed f find
        (( tf != 2 )) || { kl[1]=move; __tt_pv_keyed 1-9 place; }
        (( tf != 4 || off )) || __tt_pv_keyed c colors
        (( tf >= 4 )) || ! __tt_pv_bg_tuned "$tpick" "$tf" || __tt_pv_keyed = reset
        (( tf != 5 || off )) || ! __tt_bg_edge_picked "$tpick" || __tt_pv_keyed = reset
        ! __tt_pv_bg_tuned "$tpick" 0 || __tt_pv_keyed + 'reset all'
        (( ! off )) || __tt_pv_keyed space show
        __tt_pv_bg_images "$tune"
        (( REPLY <= 1 )) || { __tt_pv_keyed ', .' "picture ×$REPLY"; __tt_pv_keyed D remove; }
      else
        kk=(enter ↑↓ s shift+enter) kl=(find move save apply)
      fi
      (( tf >= 7 )) || [[ -z $tune ]] || __tt_pv_keyed shift+enter apply
      __tt_pv_keyed '?' keys
    fi
  elif [[ $screen == sample ]]; then
    badge="$tb (SAMPLE)" kk=(←→ shift+enter '?') kl=(sample apply keys)
    rk=esc right="$b$ke$z$d back$z"
  elif [[ $screen == group ]]; then
    badge="$area (GROUP)" kk=(↑↓ space) kl=(move pick)
    rk=esc right="$b$ke$z$d close$z"
  else
    badge=$area
    [[ -z $flt ]] || badge="$area (FILTER)"
    if (( ! ${#rval[@]} )); then
      kk=(bksp) kl=(edit)
      (( hub )) && [[ -n $flt ]] && __tt_in browse "${TTHEME_HUB_TABS[@]}" && kk=(enter bksp) kl=(search edit)
    elif [[ ${rtype[cur]} == @(hdr|cat) ]]; then
      if [[ -z $flt && -n ${exp[${rval[cur]}]-} ]]; then
        kk=(enter) kl=(close)
      elif [[ -z $flt ]]; then
        kk=(enter) kl=(open)
      fi
    else
      kk=(enter shift+enter) kl=(edit apply)
      [[ -z $flt ]] || __tt_pv_keyed bksp edit
    fi
    if (( hub )); then
      __tt_index config "${TTHEME_HUB_TABS[@]}" && __tt_pv_alt && __tt_pv_keyed alt+c "${TTHEME_HUB_TITLES[REPLY - 1]}"
      __tt_pv_keyed tab switch
    fi
    __tt_pv_keyed '?' keys
    if (( ! hub )) && [[ -n $flt ]]; then
      rk=esc right="$b$ke$z$d clear$z"
    elif (( ! hub )); then
      rk=esc right="$b$ke$z$d cancel$z"
      [[ -z $cdot ]] || right+=" $ac$cdot$z $cn"
    fi
    if (( hub )); then
      ver=$vline
      if (( vchk )); then
        __tt_pv_spinner
        ver="$REPLY $vline"
        vspin=1
      fi
      if (( ! color )); then
        :
      elif (( vnew )); then
        ver="$al $ver $z"
      elif (( vwarn )); then
        ver="${TTHEME_SGR[danger]} $ver $z"
      elif (( vgood )) && [[ $mhov == notes ]]; then
        ver="${TTHEME_SGR[under]}${TTHEME_SGR[good]} $ver $z"
      elif (( vgood )); then
        ver="${TTHEME_SGR[good]} $ver $z"
      else
        ver="${TTHEME_SGR[chip]} $ver $z"
      fi
      (( ! vnew )) || ver="$b$ku$z$d update$z   $ver"
    fi
  fi
  if (( color )) && [[ -n $rk && $mhov == "key $rk" ]]; then
    __tt_plain "$right"
    right=$hl$REPLY$hx
  fi
  __tt_pv_barline
}

__tt_pv_tint() {
  local hex
  local -a p=($applied)
  REPLY=''
  (( color )) && [[ -n $applied && $applied != "$painted" ]] || return 1
  hex=${p[7]#\#}
  printf -v REPLY '\e[38;2;%d;%d;%dm' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
}

__tt_pv_note() {
  (( msgt > 0 && ! help )) && [[ -n $msg && -z $pick ]] || return 0
  [[ $msg == "$pvjobnote" ]] && __tt_pv_spins "$bgstrip" && return 0
  local y=${TTHEME_SGR[warn]} z=${TTHEME_SGR[reset]} text=$msg one REPLY
  local -i row=$(( ph - 1 ))
  local -a kept=()
  (( color )) || y='' z=''
  ! __tt_pv_tint || y=$REPLY
  __tt_pv_title "$text" "$(( $1 - 1 ))"
  text=$REPLY
  for one in "${pvz[@]}"; do [[ $one == "$row "* ]] || kept+=("$one"); done
  pvz=("${kept[@]}")
  out+=$'\e['$row$';1H\e[K '$y$text$z
}

__tt_pv_spin() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local d=${TTHEME_SGR[chip]} z=${TTHEME_SGR[/chip]} REPLY
  __tt_pv_spinner
  (( color )) || d='' z=''
  printf '\e[?2026h\e[%d;%dH%s\e[%d;%dH\e[?2026l' "$ph" "$vspin" "$d$REPLY$z" "$pvsr" "$pvsc"
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.tick spin
}

__tt_pv_barfit() {
  local i seg
  line=''
  [[ -z $lead ]] || line=$pre$lead
  [[ -z $note ]] || line+=${line:+   }$d$note$z
  for i in "${held[@]}"; do line+=${line:+   }${hints[i]}; done
  if [[ -n $badge ]]; then
    if (( color )); then
      line="$on $badge $z  $line"
    else
      line="[$badge] $line"
    fi
  fi
  __tt_plain "$line"
  __tt_width "$REPLY"
  lwid=$REPLY
  __tt_plain "$right"
  __tt_width "$REPLY"
  rwid=$REPLY
  __tt_plain "$ver"
  __tt_width "$REPLY"
  vwid=$REPLY
  (( lwid + (rwid ? 3 + rwid : 0) + (vwid ? 3 + vwid : 0) <= bw ))
}

__tt_pv_barline() {
  local line short=$pre one REPLY
  local -a all=("${kk[@]}") names=("${kl[@]}") hints=() held=() was=()
  local -i i at lwid rwid vwid rend zc zw fits=1
  for (( i = 0; i < ${#all[@]}; i++ )); do
    __tt_cap "${all[i]}"
    if (( color )) && [[ $mhov == "key ${all[i]}" ]]; then
      hints+=("$hl$REPLY ${names[i]}$hx")
    else
      hints+=("$b$REPLY$z$d ${names[i]}$z")
    fi
    held+=("$i")
  done
  until __tt_pv_barfit; do
    at=0
    for (( i = ${#held[@]} - 1; i > 0; i-- )); do
      [[ ${all[held[i]]} != @('?'|enter) ]] || continue
      at=$i
      break
    done
    if [[ -n $ver ]] && (( ! vnew )); then
      ver=''
    elif [[ -n $note ]]; then
      note=''
    elif (( at )); then
      held=("${held[@]:0:at}" "${held[@]:at + 1}")
    elif [[ -n $pre ]]; then
      pre=''
    elif [[ -n $right ]]; then
      right=''
    elif [[ -n $ver ]]; then
      ver=''
    elif [[ -n $short ]] && (( ${#held[@]} > 1 )) && [[ ${all[held[0]]} != @('?'|enter) ]]; then
      held=("${held[@]:1}")
    else
      fits=0
      break
    fi
  done
  if (( fits && ${#held[@]} < ${#all[@]} )); then
    for (( at = 0; at < ${#all[@]}; at++ )); do
      ! __tt_in "$at" "${held[@]}" || continue
      was=("${held[@]}") held=()
      for (( i = 0; i < ${#all[@]}; i++ )); do
        (( i != at )) && ! __tt_in "$i" "${was[@]}" || held+=("$i")
      done
      __tt_pv_barfit || held=("${was[@]}")
    done
    __tt_pv_barfit
  fi
  kk=() kl=()
  for i in "${held[@]}"; do __tt_pv_keyed "${all[i]}" "${names[i]}"; done
  if (( lwid > bw )); then
    __tt_clip "$line" "$bw"
    line=$REPLY
  fi
  out+=" $line"$'\e[K'
  rend=$end
  if [[ -n $ver ]]; then
    out+=$'\e['$(( end - vwid + 1 ))'G'$ver$z
    rend=$(( end - vwid - 3 ))
    (( ! vspin )) || vspin=$(( end - vwid + 1 + color ))
  else
    vspin=0
  fi
  [[ -z $right ]] || out+=$'\e['$(( rend - rwid + 1 ))'G'$right
  zc=2
  [[ -z $badge ]] || (( zc += ${#badge} + (color ? 4 : 3) ))
  if [[ -n $lead ]]; then
    if [[ -n $pick ]]; then
      __tt_width "$pre"
      zw=$(( zc + REPLY - 1 ))
      for (( i = 1; i <= ${#plabel[@]}; i++ )); do
        __tt_width "${plabel[i]}"
        pvz+=("$ph $(( zw + 1 )) $(( zw + REPLY )) pick $i")
        (( zw += REPLY + ! color ))
      done
    fi
    __tt_plain "$pre$lead"
    __tt_width "$REPLY"
    (( zc += REPLY + 3 ))
  fi
  __tt_width "$note"
  [[ -z $note ]] || (( zc += REPLY + 3 ))
  for (( i = 0; i < ${#kk[@]}; i++ )); do
    __tt_cap "${kk[i]}"
    one="$REPLY ${kl[i]}"
    __tt_width "$one"
    zw=$REPLY
    pvz+=("$ph $zc $(( zc + zw - 1 )) key ${kk[i]}")
    (( zc += zw + 3 ))
  done
  [[ -z $right ]] || pvz+=("$ph $(( rend - rwid + 1 )) $rend key $rk")
  if [[ -n $ver ]] && (( vnew )); then
    pvz+=("$ph $(( end - vwid + 1 )) $end key alt+u")
  elif [[ -n $ver ]] && (( ! vchk )); then
    pvz+=("$ph $(( end - vwid + 1 )) $end notes")
  fi
  return 0
}

__tt_pv_wrap() {
  local line='' gap='' rest=$1 word joined REPLY
  local -i w=$2 i
  reply=()
  rest=${rest#"${rest%%[![:space:]]*}"}
  while [[ -n $rest ]]; do
    word=${rest%%[[:space:]]*} joined=$line$gap$word rest=${rest:${#word}}
    __tt_width "$joined"
    if [[ -n $line ]] && (( REPLY > w )); then
      reply+=("$line")
      line=$word
    else
      line=$joined
    fi
    gap=${rest%%[![:space:]]*} rest=${rest:${#gap}}
  done
  [[ -z $line ]] || reply+=("$line")
  (( ${#reply[@]} )) || reply=('')
  for (( i = 0; i < ${#reply[@]}; i++ )); do
    __tt_width "${reply[i]}"
    (( REPLY <= w )) || { __tt_clip "${reply[i]}" "$w"; reply[i]=$REPLY; }
  done
  return 0
}
