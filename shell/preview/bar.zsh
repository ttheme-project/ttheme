__tt_pv_bg_pickkey() {
  REPLY=${tpick#*:}
  [[ $tpick == *:* ]] || REPLY=${bgact[$tune]}
}

__tt_pv_bg_credit() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local ref=${bgfrom[$tpick]} url=${bgurl[$tpick]} page pu lab sgr="" gap=""
  local -a lead=() mo=() mc=() text=() link=()
  __tt_pv_bg_pickkey
  page=${bgpage[$tune:$REPLY]}
  pu=${page%% *} lab=${page#* }
  [[ $url == http(s|)://* ]] || url=""
  [[ $pu == http(s|)://* ]] || pu=""
  if [[ -n $lab ]]; then
    lead+=("$gap") mo+=("$ac") mc+=("${ac:+$TTHEME_SGR[/accent]}") text+=("$lab") link+=("$pu") gap="  "
  fi
  if [[ -n $ref ]]; then
    (( color )) && [[ -n ${TTHEME_SITE_ANSI[${ref%% *}]} ]] && sgr=$TTHEME_SGR[fg${TTHEME_SITE_ANSI[${ref%% *}]}]
    lead+=("$gap") mo+=("$sgr") mc+=("${sgr:+$TTHEME_SGR[/fg]}") text+=("$ref") link+=("$url")
  fi
  __tt_pv_te_linked $1 7
}

__tt_pv_bg_profiles() {
  local k entry gap name
  local -a lead=() mo=() mc=() text=() link=() e ents names
  local -i i
  __tt_pv_bg_pickkey
  k=$REPLY
  ents=(${(f)bgprof[$tune:$k]})
  names=(${(s:, :)bgby[$tpick]})
  for entry in $ents; do
    e=(${=entry})
    (( ${names[(Ie)$e[1]]} )) || names+=("$e[1]")
  done
  for name in $names; do
    gap=""
    (( ${#text} )) && gap="  "
    lead+=("$gap") mo+=("") mc+=("") text+=("$name") link+=("") gap=" "
    for entry in $ents; do
      e=(${=entry})
      [[ $e[1] == "$name" ]] || continue
      for (( i = 2; i < ${#e}; i += 2 )); do
        lead+=("$gap") mo+=("$ac") mc+=("${ac:+$TTHEME_SGR[/accent]}") text+=("$e[i]") link+=("$e[i+1]") gap=" "
      done
    done
  done
  __tt_pv_te_linked $1 8
}

__tt_pv_te_linked() {
  local plain="" step piece t hl hx
  local -i room=$1 row=$2 i n=0 at on
  local -a urls=()
  REPLY="" lz=()
  hl=$TTHEME_SGR[chip] hx=$TTHEME_SGR[/chip]
  for (( i = 1; i <= ${#text}; i++ )); do
    t=$text[i] on=0
    [[ -n $link[i] ]] && (( tfocus == 1 && tf == row && tl == n + 1 )) && on=1
    if [[ -z $link[i] ]]; then
      step=$lead[i]$t
    elif (( on && ! color )); then
      step=$lead[i]$TTHEME_MARKS[link]" [$t]"
    else
      step=$lead[i]$TTHEME_MARKS[link]" "$t
    fi
    (( ${(m)#plain} + ${(m)#step} > room )) && break
    if [[ -z $link[i] ]]; then
      piece=$lead[i]$t
    else
      (( ++n ))
      urls+=("$link[i]")
      at=$(( ${(m)#plain} + ${(m)#lead[i]} ))
      lz+=("$at $(( at + ${(m)#step} - ${(m)#lead[i]} - 1 )) $n")
      __tt_links && t=$'\e]8;;'$link[i]$'\e\\'$t$'\e]8;;\e\\'
      if (( on && color )); then
        t=$pl$t$TTHEME_SGR[/pill]
      elif (( on )); then
        t="[$t]"
      elif (( color )) && [[ $mhov == "telink $row $n" ]]; then
        t=$hl$t$hx
      fi
      piece=$lead[i]$mo[i]$TTHEME_MARKS[link]$mc[i]" "$t
    fi
    plain+=$step REPLY+=$piece
  done
  if (( row == 7 )); then
    tel7=("${urls[@]}")
  else
    tel8=("${urls[@]}")
  fi
  return 0
}

__tt_pv_visit() {
  [[ $1 == http(s|)://* ]] || return 0
  if [[ -n $SSH_CONNECTION ]]; then
    msg=$1 msgt=300
  elif [[ $OSTYPE == darwin* ]]; then
    open $1 </dev/null >/dev/null 2>&1 &!
  else
    xdg-open $1 </dev/null >/dev/null 2>&1 &!
  fi
  return 0
}

__tt_pv_copy() {
  if (( $+commands[pbcopy] )); then
    print -rn -- $1 | LC_CTYPE=UTF-8 pbcopy
  elif [[ -n $WAYLAND_DISPLAY ]] && (( $+commands[wl-copy] )); then
    print -rn -- $1 | wl-copy
  elif [[ -n $DISPLAY ]] && (( $+commands[xclip] )); then
    print -rn -- $1 | xclip -selection clipboard
  else
    return 1
  fi
} >/dev/null 2>&1

__tt_pv_bg_copy() {
  local text
  __tt_pv_bg_pickkey
  text=${bgcred[$tune:$REPLY]}
  if [[ -z $text ]]; then
    msg="This picture names no artist and no page" msgt=300
    return 0
  fi
  if [[ -z $SSH_CONNECTION$SSH_TTY ]] && __tt_pv_copy $text; then
    msg="Copied  $text" msgt=200
    return 0
  fi
  __tt_b64s $text
  __tt_out $'\e]52;c;'$REPLY$'\a'
  if (( TTHEME_TMUX )) && { print -rn -- $text | tmux load-buffer -w - } >/dev/null 2>&1; then
    msg="Copied the artist credit to tmux's buffer (prefix ] pastes it)" msgt=300
  else
    msg="Sent the artist credit to your terminal's clipboard (if it does not paste, let your terminal write to the clipboard)" msgt=300
  fi
}

__tt_pv_tip() {
  __tt_cap $1
  if (( color )); then
    REPLY=$TTHEME_SGR[pill]$REPLY$TTHEME_SGR[/pill]
  else
    REPLY="[$REPLY]"
  fi
}

__tt_pv_span() {
  local -i i x=0
  for (( i = 1; i < $1; i++ )); do
    (( x += ${(m)#TTHEME_HUB_TITLES[i]} + 2 ))
  done
  reply=($x $(( ${(m)#TTHEME_HUB_TITLES[$1]} + 2 )))
}

__tt_pv_chase() {
  local -i gap=$(( $2 - $1 )) step
  step=$(( ((gap < 0 ? -gap : gap) * 2 + 2) / 5 ))
  (( step < 1 )) && step=1
  (( gap )) || step=0
  REPLY=$(( $1 + (gap < 0 ? -step : step) ))
}

__tt_pv_slide() {
  local -a reply
  __tt_pv_span ${TTHEME_HUB_TABS[(Ie)preview]}
  __tt_pv_chase $pvslx $reply[1]
  pvslx=$REPLY
  __tt_pv_chase $pvslw $reply[2]
  pvslw=$REPLY
  (( pvslx == reply[1] && pvslw == reply[2] )) && pvslx=-1
  return 0
}

__tt_pv_bar() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local z=$TTHEME_SGR[reset] d=$TTHEME_SGR[dim] on=$pl tr=$TTHEME_SGR[track] trx=$TTHEME_SGR[/track] line=" " title label mk up mo tip seg
  local -a ink reply
  local -i i j at=${TTHEME_HUB_TABS[(Ie)preview]} n=${#TTHEME_HUB_TITLES} x=0 tx tw inside was
  (( color )) || z= d= on= tr= trx=
  local -i zc=2
  if (( color )); then
    __tt_name_of "$applied"
    ink=(${=TTHEME_MARK_INKS[$REPLY]})
    if (( ${#ink} == 3 )); then
      mo=${ink[1]#\#} up=${ink[3]#\#}
      printf -v mk '\e[38;2;%d;%d;%dm>\e[38;2;%d;%d;%dmω' $((16#${up:0:2})) $((16#${up:2:2})) $((16#${up:4:2})) $((16#${mo:0:2})) $((16#${mo:2:2})) $((16#${mo:4:2}))
      mk=$TTHEME_SGR[bold]$mk$TTHEME_SGR[/fg]$TTHEME_SGR[/bold]
    else
      mk=$TTHEME_SGR[bold]">"$ac"ω"$TTHEME_SGR[/accent]$TTHEME_SGR[/bold]
    fi
    line+=$mk"  " zc+=4
  fi
  __tt_pv_span $at
  tx=$reply[1] tw=$reply[2]
  (( ${pvslx:--1} >= 0 && ! ${tips:-0} )) && tx=$pvslx tw=$pvslw
  for (( i = 1; i <= n; i++ )); do
    title=${TTHEME_HUB_TITLES[i]} tip=""
    if (( ${tips:-0} && i != at )); then
      if (( i == at % n + 1 )); then __tt_cap tab; else __tt_cap shift+tab; fi
      tip=$REPLY
    fi
    if (( ! color )); then
      (( i > 1 )) && { line+=" "; (( ++zc )) }
      label=$title
      [[ -n $tip ]] && label="[$tip] $title"
      pvz+=("1 $zc $(( zc + ${(m)#label} + 1 )) hub $i")
      (( zc += ${(m)#label} + 2 ))
      if (( i == at )); then line+="[$label]"; else line+=" $label "; fi
      continue
    fi
    label=" $title "
    [[ -n $tip ]] && label=" $tip $title "
    pvz+=("1 $zc $(( zc + ${(m)#label} - 1 )) hub $i")
    (( zc += ${(m)#label} ))
    if [[ -n $tip ]]; then
      line+=$tr" "$trx$on$tip$TTHEME_SGR[/pill]$tr" $title "$trx
    elif (( i != at )) && [[ $mhov == "hub $i" ]]; then
      (( mhp )) && line+=$on$label$TTHEME_SGR[/pill] || line+=$TTHEME_SGR[chip]$label$TTHEME_SGR[/chip]
    elif (( ${tips:-0} )); then
      line+=$on$label$TTHEME_SGR[/pill]
    else
      seg="" was=-1
      for (( j = 1; j <= ${#label}; j++ )); do
        (( inside = x + j - 1 >= tx && x + j - 1 < tx + tw ))
        if (( inside != was )); then
          (( was == 1 )) && seg+=$TTHEME_SGR[/pill]
          (( was == 0 )) && seg+=$trx
          (( inside )) && seg+=$on || seg+=$tr
          was=$inside
        fi
        seg+=${label[j]}
      done
      (( was == 1 )) && seg+=$TTHEME_SGR[/pill] || seg+=$trx
      line+=$seg
    fi
    (( x += ${#label} ))
  done
  REPLY=$line$z
}

__tt_pv_head() {
  local b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] z=$TTHEME_SGR[reset] title=$4 sub=$5 right=$6
  local -i room=$(( $3 - $2 + 1 )) used
  (( color )) || b= d= z=
  if (( ${(m)#title} > room )); then
    while [[ -n $title ]] && (( ${(m)#title} > room - 1 )); do title=${title[1,-2]}; done
    title+=…
  fi
  used=${(m)#title}
  (( used + 2 + ${(m)#sub} <= room )) || sub=""
  [[ -n $sub ]] && (( used += 2 + ${(m)#sub} ))
  (( used + 2 + ${(m)#right} <= room )) || right=""
  out+=$'\e['$1';'$2'H'$b$gc$title$z
  [[ -n $sub ]] && out+="  "$d$sub$z
  [[ -n $right ]] && out+=$'\e['$(( $3 - ${(m)#right} + 1 ))'G'$d$right$z
  return 0
}

__tt_pv_standing() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local -a reply
  local standing=unknown latest="" was=$vline
  integer now
  vchk=0 vwarn=0 vnew=0 vgood=0
  __tt_release_seen $TTHEME_STATE_DIR/release.json
  if [[ $TTHEME_AUTO_UPDATE != off && ${CI:-false} == false ]]; then
    (( $+EPOCHSECONDS )) || zmodload -F zsh/datetime p:EPOCHSECONDS 2>/dev/null
    now=$(( EPOCHSECONDS * 1000 ))
    latest=$reply[2]
    if (( reply[4] && now - reply[4] < 30000 )); then
      standing=checking vchk=1
    elif (( reply[5] )); then
      standing=failed vwarn=1
    elif [[ -n $latest ]]; then
      standing=current vgood=1
      __tt_newer $latest $TTHEME_VERSION && standing=newer vwarn=1 vnew=1 vgood=0
    fi
  fi
  if [[ $standing == newer ]]; then
    printf -v vline $TTHEME_STANDING[$standing] $TTHEME_VERSION $latest
  else
    printf -v vline $TTHEME_STANDING[$standing] $TTHEME_VERSION
  fi
  [[ $vline != "$was" ]]
}

__tt_pv_notes() { __tt_pv_visit $TTHEME_RELEASES/tag/v$TTHEME_VERSION }

__tt_pv_foot() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  setopt localoptions extendedglob
  local b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] z=$TTHEME_SGR[reset] al=$TTHEME_SGR[alert] on=$pl badge="" pre="" lead="" note="" right="" rk="" ver="" tb=EDIT area=PREVIEW ke ku REPLY
  local -a kk=() kl=()
  __tt_cap esc; ke=$REPLY
  __tt_cap alt+u; ku=$REPLY
  local -i end=$1 bw=$(( $1 - 1 )) i vf
  vspin=0
  (( color )) || b= d= z= al= on=
  local hl=$TTHEME_SGR[chip] hx=$TTHEME_SGR[/chip]
  (( mhp )) && hl=$pl hx=$TTHEME_SGR[/pill]
  [[ $screen == (edit|sample) ]] && area=$tb
  __tt_pv_tint && al=$TTHEME_SGR[reverse]$TTHEME_SGR[bold]$REPLY
  if (( help )); then
    badge="$area (HELP)" rk='?' right=$b"? / $ke"$z$d" close"$z
  elif (( tips )); then
    badge="$area (HELP)" lead="Press a key to use it" kk=('?') kl=("all keys")
    rk=esc right=$b$ke$z$d" close"$z
  elif [[ -n $pick ]]; then
    __tt_label "$pick"
    badge="$area (APPLY)" pre="$REPLY → "
    for (( i = 1; i <= ${#plabel}; i++ )); do
      (( i > 1 )) && lead+=" "
      if (( i != pk )) && (( color )) && [[ $mhov == "pick $i" ]]; then
        lead+=$hl${plabel[i]}$hx
      elif (( i != pk )); then
        lead+=$d${plabel[i]}$z
      elif (( color )); then
        lead+=$on${plabel[i]}$z
      else
        lead+="[${${plabel[i]# }% }]"
      fi
    done
    if [[ $mode == pin ]]; then
      badge="$area (PIN)"
      __tt_pin_where "${pkeys[pk]}"
      note=$REPLY
    elif (( pk == 2 )); then
      note="Until this tab closes"
    else
      note="New tabs, the default palette"
    fi
    kk=(←→ enter) kl=(choose confirm)
    rk=esc right=$b$ke$z$d" back"$z
  elif [[ $screen == edit ]] && (( tfocus == 0 )); then
    badge=$tb kk=(enter ↑↓ s shift+enter '?') kl=("edit palette" move save apply keys)
    (( tbtn )) && kl[1]="reset palette"
    (( ${TTHEME_TUNED[(Ie)$tename]} )) && kk[2]=↑↓←→
    rk=esc right=$b$ke$z$d" cancel"$z
  elif [[ $screen == edit ]] && (( tfocus == 3 || tfocus == 4 )); then
    badge=$tb kk=(enter ↑↓ s '?') kl=(apply move save keys)
    rk=esc right=$b$ke$z$d" cancel"$z
  elif [[ $screen == edit ]] && (( tfocus == 2 )); then
    badge=$tb kk=(enter ↑↓ s shift+enter '?') kl=("preview palette" move save apply keys)
    rk=esc right=$b$ke$z$d" cancel"$z
  elif [[ $screen == edit ]]; then
    badge=$tb
    kk=(↑↓ ←→ s) kl=(move change save)
    if (( tf == 9 )); then
      kk=(enter ↑↓ s shift+enter) kl=(find move save apply)
    elif (( tf >= 7 )); then
      kk=(enter ←→ ↑↓ s shift+enter) kl=(open link move save apply)
    elif [[ -n $tune ]] && (( tf == 6 )); then
      __tt_pv_bg_images $tune
      kl[2]="picture ×$REPLY"
      (( REPLY > 1 )) || { kk[2]=() kl[2]=() }
      __tt_pv_bg_findable $tune && { kk+=(f); kl+=(find) }
      kk+=(D) kl+=(remove)
    elif [[ -n $tune ]]; then
      __tt_pv_bg_findable $tune && { kk+=(f); kl+=(find) }
      (( tf == 2 )) && { kl[2]=move; kk+=(1-9); kl+=(place) }
      (( tf == 4 && ! bgoff[$tpick] )) && { kk+=(c); kl+=(colors) }
      (( tf < 4 )) && __tt_pv_bg_tuned $tpick $tf && { kk+=('='); kl+=(reset) }
      (( tf == 5 && ! bgoff[$tpick] )) && __tt_bg_edge_picked $tpick && { kk+=('='); kl+=(reset) }
      __tt_pv_bg_tuned $tpick 0 && { kk+=(+); kl+=("reset all") }
      (( bgoff[$tpick] )) && { kk+=(space); kl+=(show) }
      __tt_pv_bg_images $tune
      (( REPLY > 1 )) && { kk+=(', .' D); kl+=("picture ×$REPLY" remove) }
    else
      kk=(enter ↑↓ s shift+enter) kl=(find move save apply)
    fi
    (( tf < 7 )) && [[ -n $tune ]] && { kk+=(shift+enter); kl+=(apply) }
    kk+=('?') kl+=(keys)
    rk=esc right=$b$ke$z$d" cancel"$z
  elif [[ $screen == sample ]]; then
    badge="$tb (SAMPLE)" kk=(←→ shift+enter '?') kl=(sample apply keys)
    rk=esc right=$b$ke$z$d" back"$z
  elif [[ $screen == group ]]; then
    badge="$area (GROUP)" kk=(↑↓ space) kl=(move pick)
    rk=esc right=$b$ke$z$d" close"$z
  else
    badge=$area
    [[ -n $flt ]] && badge="$area (FILTER)"
    if (( ! ${#rval} )); then
      kk=(bksp) kl=(edit)
      (( hub && ${TTHEME_HUB_TABS[(Ie)browse]} )) && [[ -n $flt ]] && kk=(enter bksp) kl=(search edit)
    elif [[ ${rtype[cur]} == (hdr|cat) ]]; then
      if [[ -z $flt && -n ${exp[${rval[cur]}]} ]]; then
        kk=(enter) kl=(close)
      elif [[ -z $flt ]]; then
        kk=(enter) kl=(open)
      fi
    else
      kk=(enter shift+enter) kl=(edit apply)
      [[ -n $flt ]] && { kk+=(bksp); kl+=(edit) }
    fi
    (( hub && ${TTHEME_HUB_TABS[(Ie)config]} )) && __tt_pv_alt && { kk+=(alt+c); kl+=(${TTHEME_HUB_TITLES[${TTHEME_HUB_TABS[(Ie)config]}]}) }
    (( hub )) && { kk+=(tab); kl+=(switch) }
    kk+=('?') kl+=(keys)
    if (( ! hub )) && [[ -n $flt ]]; then
      rk=esc right=$b$ke$z$d" clear"$z
    elif (( ! hub )); then
      rk=esc right=$b$ke$z$d" cancel"$z
      [[ -n $cdot ]] && right+=" $ac$cdot$z $cn"
    fi
    if (( hub )); then
      ver=$vline
      if (( vchk )); then
        vf=$(( EPOCHREALTIME / 0.08 ))
        ver=${TTHEME_SPINNER[vf % ${#TTHEME_SPINNER} + 1]}" "$vline
        vspin=1
      fi
      if (( ! color )); then
        :
      elif (( vnew )); then
        ver=$al" $ver "$z
      elif (( vwarn )); then
        ver=$TTHEME_SGR[danger]" $ver "$z
      elif (( vgood )) && [[ $mhov == notes ]]; then
        ver=$TTHEME_SGR[under]$TTHEME_SGR[good]" $ver "$z
      elif (( vgood )); then
        ver=$TTHEME_SGR[good]" $ver "$z
      else
        ver=$TTHEME_SGR[chip]" $ver "$z
      fi
      (( vnew )) && ver=$b$ku$z$d" update"$z"   "$ver
    fi
  fi
  if (( color )) && [[ -n $rk && $mhov == "key $rk" ]]; then
    right=$hl${right//$'\e'\[[0-9;]##m/}$hx
  fi
  __tt_pv_barline
}

__tt_pv_tint() {
  local hex
  REPLY=""
  (( color )) && [[ -n $applied && $applied != "$painted" ]] || return 1
  hex=${${=applied}[8]#\#}
  printf -v REPLY '\e[38;2;%d;%d;%dm' $((16#${hex:0:2})) $((16#${hex:2:2})) $((16#${hex:4:2}))
}

__tt_pv_note() {
  (( msgt > 0 && ! help )) && [[ -n $msg && -z $pick ]] || return 0
  [[ $msg == "$pvjobnote" ]] && __tt_pv_spins "$bgstrip" && return 0
  local y=$TTHEME_SGR[warn] z=$TTHEME_SGR[reset] text=$msg REPLY
  local -i row=$(( ph - 1 )) room=$(( $1 - 1 ))
  (( color )) || y= z=
  __tt_pv_tint && y=$REPLY
  if (( ${(m)#text} > room )); then
    while [[ -n $text ]] && (( ${(m)#text} > room - 1 )); do text=${text[1,-2]}; done
    text+=…
  fi
  pvz=(${pvz:#$row *})
  out+=$'\e['$row$';1H\e[K '$y$text$z
}

__tt_pv_spin() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local d=$TTHEME_SGR[chip] z=$TTHEME_SGR[/chip]
  local -i vf=$(( EPOCHREALTIME / 0.08 ))
  (( color )) || d= z=
  printf '\e[?2026h\e[%d;%dH%s\e[%d;%dH\e[?2026l' $ph $vspin $d${TTHEME_SPINNER[vf % ${#TTHEME_SPINNER} + 1]}$z $pvsr $pvsc
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.tick spin
}

__tt_pv_barfit() {
  local -i i
  seg=()
  [[ -n $lead ]] && seg+=("$pre$lead")
  [[ -n $note ]] && seg+=("$d$note$z")
  for i in $held; do
    seg+=("${hints[i]}")
  done
  line=${(j:   :)seg}
  if [[ -n $badge ]]; then
    if (( color )); then
      line=$on" $badge "$z"  "$line
    else
      line="[$badge] $line"
    fi
  fi
  plain=${line//$'\e'\[[0-9;]##m/}
  lwid=${(m)#plain}
  plain=${right//$'\e'\[[0-9;]##m/}
  rwid=${(m)#plain}
  plain=${ver//$'\e'\[[0-9;]##m/}
  vwid=${(m)#plain}
  (( lwid + (rwid ? 3 + rwid : 0) + (vwid ? 3 + vwid : 0) <= bw ))
}

__tt_pv_barline() {
  setopt localoptions extendedglob
  local line plain short=$pre REPLY
  local -a seg=() all=("${kk[@]}") names=("${kl[@]}") hints=() held=() was=() kept=('?' enter)
  local -i i at lwid rwid vwid rend zc zw fits=1
  for (( i = 1; i <= ${#all}; i++ )); do
    __tt_cap "${all[i]}"
    if (( color )) && [[ $mhov == "key ${all[i]}" ]]; then
      hints+=("$hl$REPLY ${names[i]}$hx")
    else
      hints+=("$b$REPLY$z$d ${names[i]}$z")
    fi
    held+=($i)
  done
  until __tt_pv_barfit; do
    at=0
    for (( i = ${#held}; i > 1; i-- )); do
      (( ${kept[(Ie)${all[held[i]]}]} )) && continue
      at=$i
      break
    done
    if [[ -n $ver ]] && (( ! vnew )); then
      ver=""
    elif [[ -n $note ]]; then
      note=""
    elif (( at )); then
      held[at]=()
    elif [[ -n $pre ]]; then
      pre=""
    elif [[ -n $right ]]; then
      right=""
    elif [[ -n $ver ]]; then
      ver=""
    elif [[ -n $short ]] && (( ${#held} > 1 && ! ${kept[(Ie)${all[held[1]]}]} )); then
      held[1]=()
    else
      fits=0
      break
    fi
  done
  if (( fits && ${#held} < ${#all} )); then
    for (( at = 1; at <= ${#all}; at++ )); do
      (( ${held[(Ie)$at]} )) && continue
      was=($held)
      held+=($at)
      held=(${(on)held})
      __tt_pv_barfit || held=($was)
    done
    __tt_pv_barfit
  fi
  kk=() kl=()
  for i in $held; do
    kk+=("${all[i]}") kl+=("${names[i]}")
  done
  if (( lwid > bw )); then
    __tt_clip "$line" $bw
    line=$REPLY
  fi
  out+=" "$line$'\e[K'
  rend=$end
  if [[ -n $ver ]]; then
    out+=$'\e['$(( end - vwid + 1 ))'G'$ver$z
    rend=$(( end - vwid - 3 ))
    (( vspin )) && vspin=$(( end - vwid + 1 + color ))
  else
    vspin=0
  fi
  [[ -n $right ]] && out+=$'\e['$(( rend - rwid + 1 ))'G'$right
  zc=2
  [[ -n $badge ]] && (( zc += ${(m)#badge} + (color ? 4 : 3) ))
  if [[ -n $lead ]]; then
    if [[ -n $pick ]]; then
      zw=$(( zc + ${(m)#pre} - 1 ))
      for (( i = 1; i <= ${#plabel}; i++ )); do
        pvz+=("$ph $(( zw + 1 )) $(( zw + ${(m)#plabel[i]} )) pick $i")
        (( zw += ${(m)#plabel[i]} + 1 ))
      done
    fi
    plain=$pre${lead//$'\e'\[[0-9;]##m/}
    (( zc += ${(m)#plain} + 3 ))
  fi
  [[ -n $note ]] && (( zc += ${(m)#note} + 3 ))
  for (( i = 1; i <= ${#kk}; i++ )); do
    __tt_cap "${kk[i]}"
    zw=$(( ${(m)#REPLY} + 1 + ${(m)#kl[i]} ))
    pvz+=("$ph $zc $(( zc + zw - 1 )) key ${kk[i]}")
    (( zc += zw + 3 ))
  done
  if [[ -n $right ]]; then
    pvz+=("$ph $(( rend - rwid + 1 )) $rend key $rk")
  fi
  if [[ -n $ver ]] && (( vnew )); then
    pvz+=("$ph $(( end - vwid + 1 )) $end key alt+u")
  elif [[ -n $ver ]] && (( ! vchk )); then
    pvz+=("$ph $(( end - vwid + 1 )) $end notes")
  fi
  return 0
}

__tt_pv_wrap() {
  setopt localoptions extendedglob
  local line="" rest=${1##[[:space:]]#} joined REPLY
  local -a match mbegin mend
  local -i w=$2 i
  reply=()
  while [[ $rest == (#b)([^[:space:]]##)([[:space:]]#)(*) ]]; do
    rest=$match[3] joined=$line$match[1]
    if [[ -n ${line//[[:space:]]} ]] && (( ${(m)#joined} > w )); then
      reply+=("${line%%[[:space:]]#}")
      line=""
    fi
    line+=$match[1]$match[2]
  done
  line=${line%%[[:space:]]#}
  [[ -n $line ]] && reply+=("$line")
  (( ${#reply} )) || reply=("")
  for (( i = 1; i <= ${#reply}; i++ )); do
    (( ${(m)#reply[i]} > w )) && { __tt_clip "${reply[i]}" $w; reply[i]=$REPLY }
  done
  return 0
}
