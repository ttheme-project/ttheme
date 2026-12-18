__tt_pv_tune() {
  local -a fields=(size pos op)
  local -i n=1
  local name REPLY
  __tt_pv_act tune
  case $REPLY in
    quit) return 1 ;;
    up) tf=$(( tf > 1 ? tf - 1 : 5 )) ;;
    down) tf=$(( tf < 5 ? tf + 1 : 1 )) ;;
    recolor) (( bgoff[$tpick] )) || __tt_pv_bg_recolor ;;
    adjust)
      [[ $key == *left ]] && n=-1
      if (( tf == 4 )); then
        (( bgoff[$tpick] )) || __tt_pv_bg_recolor
      elif (( tf == 5 )); then
        (( bgoff[$tpick] )) || __tt_pv_bg_edge_step $n
      else
        [[ $key == s* ]] && (( tf != 2 )) && n=$(( n * 10 ))
        __tt_pv_bg_adjust ${fields[tf]} $n
      fi
      ;;
    place)
      tf=2
      __tt_pv_bg_adjust at $key
      ;;
    toggle) __tt_pv_bg_adjust on ;;
    default)
      if (( tf == 5 )); then
        (( bgoff[$tpick] )) || __tt_pv_bg_reedge follow
      elif (( tf < 4 )); then
        __tt_pv_bg_adjust def $tf
      fi
      ;;
    reset) __tt_pv_bg_adjust def ;;
    previous) __tt_pv_bg_pick -1 ;;
    next) __tt_pv_bg_pick 1 ;;
    drop) __tt_pv_bg_drop ;;
    copy) __tt_pv_bg_copy ;;
  esac
  return 0
}

__tt_pv_tune_stage() {
  local img was=${bgview[$tune]:-$tune}
  local -i changed=0
  for img in ${(k)tsnaps}; do
    [[ "${bgsize[$img]} ${bgpos[$img]} ${bgop[$img]} ${bgoff[$img]}" == "${tsnaps[$img]}" ]] && continue
    bgedit[$img]=1 changed=1
  done
  if [[ $tpick != "$was" ]]; then
    changed=1
    if [[ $tpick == "$tune" ]]; then
      unset "bgview[$tune]" "bgswap[$tune]"
    else
      bgview[$tune]=$tpick bgswap[$tune]=${tpick##*:}
    fi
  fi
  (( changed )) && msg="Kept, and saved when preview closes" msgt=200
  tune="" tpick="" tsnaps=() bgname=""
}

__tt_pv_tune_keep() {
  __tt_pv_behind_wait
  __tt_pv_bg_strip_off
  __tt_pv_tune_stage
}

__tt_pv_untune() {
  local img
  local -a s
  for img in ${(k)tsnaps}; do
    s=(${=tsnaps[$img]})
    bgsize[$img]=$s[1] bgpos[$img]=$s[2] bgop[$img]=$s[3] bgoff[$img]=$s[4]
  done
  __tt_pv_bg_strip_off
  tune="" tpick="" tsnaps=() bgname=""
}

__tt_pv_regroup() {
  local ty=${rtype[cur]} v=${rval[cur]} first="" i
  [[ $ty == thm ]] && first=$v
  [[ $ty == (hdr|cat) ]] && first=${${=tmembers[$v]}[1]}
  __tt_pv_tops
  __tt_pv_rows
  for (( i = 1; i <= ${#rval}; i++ )); do
    [[ ${rtype[i]} == "$ty" && ${rval[i]} == "$v" ]] && { cur=$i; return 0 }
  done
  [[ -n $first ]] && { __tt_pv_goto $first; return 0 }
  cur=1
}

__tt_pv_gopen() {
  screen=group
  [[ ${(t)pvgx} == association* ]] && pvgx[group]=0 pvgw[group]=1 pvgseen[group]=$pvgframe
  gm=${gitems[(Ie)TTHEME_GROUP:$TTHEME_GROUP]}
  (( gm )) || gm=1
}

__tt_pv_gstep() {
  local -i n=${#gitems} i=$(( gm + $1 ))
  if [[ $2 == edge ]]; then
    (( i >= 1 && i <= n )) && gm=$i
  else
    gm=$(( (i - 1 + n) % n + 1 ))
  fi
  return 0
}

__tt_pv_gpick() {
  local var=${gitems[$1]%%:*} v=${gitems[$1]#*:} was REPLY
  gm=$1 was=${(P)var}
  [[ $was == "$v" ]] && return 0
  typeset -g "$var=$v"
  __tt_pv_regroup
  if __tt_config_write $var $v; then
    __tt_tilde "$TTHEME_CONFIG_BASE"
    msg="Saved  $REPLY" msgt=200
  else
    typeset -g "$var=$was"
    __tt_pv_regroup
    __tt_tilde "$TTHEME_CONFIG_BASE"
    msg="Could not write $REPLY" msgt=200
  fi
}

__tt_pv_gmenu() {
  local REPLY
  __tt_pv_act group
  case $REPLY in
    quit) return 1 ;;
    move)
      if [[ $key == (up|k) ]]; then
        __tt_pv_gstep -1
      else
        __tt_pv_gstep 1
      fi
      ;;
    pick) __tt_pv_gpick $gm ;;
    close) screen=list ;;
    help) help=1 ;;
  esac
  return 0
}

__tt_pv_alt() { [[ -z $flt ]] || ! __tt_caps }

__tt_pv_chip() {
  local text tip=""
  local -i room=$2 at end=$lw
  text="Group $TTHEME_GROUP / Sort ${gshow[$TTHEME_SORT]:-$TTHEME_SORT}"
  (( ${(m)#text} + 2 > room )) && text="$TTHEME_GROUP / ${gshow[$TTHEME_SORT]:-$TTHEME_SORT}"
  REPLY=""
  (( ${(m)#text} + 2 <= room )) || return 0
  at=$(( lw - ${(m)#text} - 1 ))
  if (( tips )) && __tt_pv_alt; then
    __tt_cap alt+g
    local -i tw=$(( ${(m)#REPLY} + (color ? 0 : 2) ))
    if (( lw + 2 + tw <= (split ? sc - 1 : pw) )); then
      __tt_pv_tip alt+g
      tip=$'\e['$(( lw + 2 ))'G'$REPLY
    fi
  fi
  if (( ! color )); then
    REPLY=$'\e['$at'G'"[$text]"
  elif [[ $screen == group || ( $mhov == group && $mhp == 1 ) ]]; then
    REPLY=$'\e['$at'G'$pl" $text "$TTHEME_SGR[/pill]
  elif [[ $mhov == group ]]; then
    REPLY=$'\e['$at'G'$TTHEME_SGR[hot]" $text "$TTHEME_SGR[/hot]
  else
    REPLY=$'\e['$at'G'$TTHEME_SGR[chip]" $text "$TTHEME_SGR[/chip]
  fi
  REPLY+=$tip
  pvz+=("$1 $at $end group")
}

__tt_pv_gdraw() {
  local z=$TTHEME_SGR[reset] fr=$ac mark text line
  local -a rows=() reply
  local -i x=$(( lw - 16 )) y=$(( hub + 2 )) i r h open=0
  [[ $screen == group ]] && open=1
  (( color )) || z= fr=
  rows+=($fr"╭─ Group ${(l:7::─:)}╮"$z)
  for (( i = 1; i <= ${#gitems}; i++ )); do
    (( i == 3 )) && rows+=($fr"├─ Sort ${(l:8::─:)}┤"$z)
    mark=$TTHEME_MARKS[off]
    [[ ${gitems[i]#*:} == "${(P)${gitems[i]%%:*}}" ]] && mark=$TTHEME_MARKS[on]
    text=${gitems[i]#*:}
    text=${(r:11:)${gshow[$text]:-$text}}
    line=$fr"│"$z
    if (( i == gm && ! color )); then
      line+=$TTHEME_MARKS[focus]$mark" "$text" "
    elif (( i == gm )); then
      line+=$pl" $mark $text "$TTHEME_SGR[/pill]
    elif (( color )) && [[ $mhov == "gpick $i" ]]; then
      line+=$TTHEME_SGR[chip]" $mark $text "$TTHEME_SGR[/chip]
    elif [[ $mark == $TTHEME_MARKS[on] ]] && (( color )); then
      line+=" "$ac$mark$TTHEME_SGR[/accent]" $text "
    else
      line+=" $mark $text "
    fi
    rows+=("$line"$fr"│"$z)
  done
  rows+=($fr"╰${(l:15::─:)}╯"$z)
  __tt_pv_thumb group $(( open ? ${#rows} : 0 )) 1
  h=$reply[1]
  for (( r = 1; r <= h && r <= ${#rows}; r++ )); do
    out+=$'\e['$(( y + r - 1 ))';'$(( x - 1 ))'H '$rows[r]
  done
  (( open )) || return 0
  pvz+=("$y $x $(( x + 16 )) gbox" "$(( y + 3 )) $x $(( x + 16 )) gbox" "$(( y + ${#rows} - 1 )) $x $(( x + 16 )) gbox")
  for (( i = 1; i <= ${#gitems}; i++ )); do
    pvz+=("$(( y + i + (i >= 3) )) $x $(( x + 16 )) gpick $i")
  done
}

__tt_pv_pointer() {
  if [[ $1 == off || $TTHEME_MOUSE == off ]]; then
    if [[ -n $pvmouse ]]; then
      __tt_pv_unhover
      printf '\e]22;default\e\\\e[?1006l\e[?1003l\e[?1002l\e[?1000l'
    fi
    pvmouse="" mzone=""
  else
    pvmouse=$'\e[?1000h\e[?1002h'
    [[ -n $SSH_CONNECTION$SSH_TTY ]] || pvmouse+=$'\e[?1003h'
    pvmouse+=$'\e[?1006h'
    printf %s "$pvmouse"
  fi
}

__tt_pv_reconfigured() {
  local -a changed=("$@") kept
  local img
  local -A staged=()
  local -i mode=${changed[(Ie)TTHEME_MODE]} drawn=$(( ${changed[(Ie)TTHEME_BG_BLUR]} + ${changed[(Ie)TTHEME_BG_STICKER]} )) shown=${changed[(Ie)TTHEME_BG]}
  if (( mode )); then
    __tt_pv_remoded
  elif (( drawn + shown + ${changed[(Ie)TTHEME_TAB_PALETTE]} + ${changed[(Ie)TTHEME_TAB_COLOR]} )); then
    __tt_reload
  fi
  if (( mode + drawn + shown )); then
    (( shown )) && (( $+functions[__tt_pv_bg_inc] )) && __tt_pv_bg_inc
    for img in ${(k)bgedit}; do
      staged[$img]="${bgsize[$img]} ${bgpos[$img]} ${bgop[$img]} ${bgoff[$img]}"
    done
    bgsrc=() resized=1 bgdim=()
    for img in ${(k)staged}; do
      __tt_bg_load ${img%:*}
      __tt_bg_load $img
      kept=(${=staged[$img]})
      bgsize[$img]=$kept[1] bgpos[$img]=$kept[2] bgop[$img]=$kept[3] bgoff[$img]=$kept[4]
    done
    (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER
  fi
  (( ${changed[(Ie)TTHEME_MOUSE]} )) && __tt_pv_pointer
  (( ${changed[(Ie)TTHEME_TAB_PALETTE]} )) && __tt_pv_canpick
  (( ${changed[(Ie)TTHEME_GROUP]} + ${changed[(Ie)TTHEME_SORT]} )) && __tt_pv_regroup
  (( ${changed[(Ie)TTHEME_FX]} )) && [[ -z $flt ]] && { __tt_pv_roll; gstep=8 }
  return 0
}

__tt_pv_reread() {
  local v n o REPLY
  local -a reply held
  __tt_specs_named
  held=($reply)
  __tt_name_of "$orig"
  o=$REPLY
  __tt_palettes_load && __tt_pv_reloaded
  for v n in $held; do
    [[ -n ${TTHEME_PALETTE[$n]} ]] && typeset -g $v=${TTHEME_PALETTE[$n]}
  done
  [[ -n ${TTHEME_PALETTE[$o]} ]] && orig=${TTHEME_PALETTE[$o]}
  return 0
}

__tt_pv_reloaded() {
  local TTHEME_SPEC=$TTHEME_SPEC
  [[ $painted == '?' ]] || TTHEME_SPEC=$painted
  __tt_reloaded
}

__tt_pv_remoded() {
  local a p REPLY
  __tt_name_of "$applied"
  a=$REPLY
  __tt_name_of "$painted"
  p=$REPLY
  __tt_pv_reread
  [[ -n ${TTHEME_PALETTE[$a]} ]] && applied=${TTHEME_PALETTE[$a]}
  __tt_reload
  [[ -n ${TTHEME_PALETTE[$p]} ]] && __tt_pv_paint "${TTHEME_PALETTE[$p]}"
  resized=1
}

__tt_pv_flush() {
  local REPLY
  print -rn -- "$out"
  if (( wiped )); then
    __tt_pv_want
    [[ -n $REPLY ]] && __tt_pv_bg_show "$REPLY"
  fi
  if [[ -n $bgstrip ]]; then
    __tt_pv_bg_strip ${=bgstrip}
    __tt_pv_spins && __tt_pv_bg_orbit $pvjobtick
  elif (( ${#bgthumb} )); then
    __tt_pv_bg_strip_off
  fi
  printf '\e[%d;%dH\e[?2026l' $pvsr $pvsc
}
