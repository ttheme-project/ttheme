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
    __tt_tilde "$TTHEME_CONFIG"
    msg="Saved  $REPLY" msgt=200
  else
    typeset -g "$var=$was"
    __tt_pv_regroup
    __tt_tilde "$TTHEME_CONFIG"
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
  local text key
  local -i room=$2 at end=$lw gap
  text="Group $TTHEME_GROUP / Sort ${gshow[$TTHEME_SORT]:-$TTHEME_SORT}"
  (( ${(m)#text} + 2 > room )) && text="$TTHEME_GROUP / ${gshow[$TTHEME_SORT]:-$TTHEME_SORT}"
  REPLY=""
  (( ${(m)#text} + 2 <= room )) || return 0
  __tt_cap alt+g
  key=$REPLY
  at=$(( lw - ${(m)#text} - 1 ))
  gap=$(( (split ? sc - 1 : se) - lw - ${(m)#key} - 2 ))
  if (( ! color )); then
    REPLY=$'\e['$at'G'"[$text]"
  elif [[ $screen == group || ( $mhov == group && $mhp == 1 ) ]]; then
    REPLY=$'\e['$at'G'$pl" $text "$TTHEME_SGR[/pill]
  elif [[ $mhov == group ]]; then
    REPLY=$'\e['$at'G'$TTHEME_SGR[hot]" $text "$TTHEME_SGR[/hot]
  else
    REPLY=$'\e['$at'G'$TTHEME_SGR[chip]" $text "$TTHEME_SGR[/chip]
  fi
  if (( gap >= 2 )) && __tt_pv_alt; then
    (( color )) && REPLY+="  "$TTHEME_SGR[dim]$key$TTHEME_SGR[/dim] || REPLY+="  $key"
    end=$(( lw + 2 + ${(m)#key} ))
  fi
  pvz+=("$1 $at $end group")
}

__tt_pv_gdraw() {
  local z=$TTHEME_SGR[reset] fr=$ac mark text
  local -i x=$(( lw - 16 )) y=$(( hub + 2 )) i r
  (( color )) || z= fr=
  for (( r = y; r < y + ${#gitems} + 3; r++ )); do
    out+=$'\e['$r';'$(( x - 1 ))'H '
  done
  out+=$'\e['$y';'$x'H'$fr"╭─ Group ${(l:7::─:)}╮"$z
  pvz+=("$y $x $(( x + 16 )) gbox")
  r=$y
  for (( i = 1; i <= ${#gitems}; i++ )); do
    if (( i == 3 )); then
      out+=$'\e['$(( ++r ))';'$x'H'$fr"├─ Sort ${(l:8::─:)}┤"$z
      pvz+=("$r $x $(( x + 16 )) gbox")
    fi
    (( ++r ))
    mark=$TTHEME_MARKS[off]
    [[ ${gitems[i]#*:} == "${(P)${gitems[i]%%:*}}" ]] && mark=$TTHEME_MARKS[on]
    text=${gitems[i]#*:}
    text=${(r:11:)${gshow[$text]:-$text}}
    out+=$'\e['$r';'$x'H'$fr"│"$z
    if (( i == gm && ! color )); then
      out+=$TTHEME_MARKS[focus]$mark" "$text" "
    elif (( i == gm )); then
      out+=$pl" $mark $text "$TTHEME_SGR[/pill]
    elif (( color )) && [[ $mhov == "gpick $i" ]]; then
      out+=$TTHEME_SGR[chip]" $mark $text "$TTHEME_SGR[/chip]
    elif [[ $mark == $TTHEME_MARKS[on] ]] && (( color )); then
      out+=" "$ac$mark$TTHEME_SGR[/accent]" $text "
    else
      out+=" $mark $text "
    fi
    out+=$fr"│"$z
    pvz+=("$r $x $(( x + 16 )) gpick $i")
  done
  out+=$'\e['$(( ++r ))';'$x'H'$fr"╰${(l:15::─:)}╯"$z
  pvz+=("$r $x $(( x + 16 )) gbox")
}

__tt_pv_conf() {
  local REPLY
  __tt_pv_act settings
  case $REPLY in
    quit) return 1 ;;
    move)
      if [[ $key == (up|k) ]]; then
        cf=$(( cf > 1 ? cf - 1 : ${#cvars} ))
      else
        cf=$(( cf < ${#cvars} ? cf + 1 : 1 ))
      fi
      ;;
    previous) __tt_pv_conf_step -1 ;;
    next) __tt_pv_conf_step 1 ;;
    save) __tt_pv_conf_save ;;
    close) __tt_pv_unconf ;;
    help) help=1 ;;
  esac
  return 0
}

__tt_pv_conf_step() {
  local var=${cvars[cf]}
  local -a ch=(${=cchoice[cf]})
  local -i i=${ch[(Ie)${(P)var}]}
  (( i += $1 ))
  (( i >= 1 && i <= ${#ch} )) || return 0
  __tt_pv_conf_put $var ${ch[i]}
}

__tt_pv_conf_put() {
  [[ ${(P)1} == "$2" ]] && return 0
  typeset -g "$1=$2"
  case $1 in
    TTHEME_FX) [[ -n $flt ]] || { __tt_pv_roll; gstep=8 } ;;
    TTHEME_TAB_PALETTE) __tt_pv_canpick ;;
    TTHEME_MOUSE) __tt_pv_pointer ;;
  esac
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

__tt_pv_unconf() {
  local -i i
  for (( i = 1; i <= ${#cvars}; i++ )); do
    __tt_pv_conf_put ${cvars[i]} "${csnap[i]}"
  done
  screen=list
}

__tt_pv_conf_job() {
  local -i rc=0
  (( $1 )) && { __tt_cli sync > /dev/null 2>&1 || rc=$? }
  case $2 in
    remode) __tt_cli sync > /dev/null 2>&1 || rc=$? ;;
    redraw) __tt_cli redraw 2>&1 || rc=$? ;;
  esac
  return $rc
}

__tt_pv_conf_saved() {
  local out=$2 tab=$pvjobkeep[1] kind=$pvjobkeep[2] saved=$pvjobkeep[3]
  local -i rc=$3
  pvjobkeep=()
  if [[ -z $kind ]]; then
    (( rc )) || __tt_reload
    return 0
  fi
  if [[ $kind == remode ]]; then
    (( rc )) || __tt_pv_remoded
    out=$saved
  else
    __tt_reload
  fi
  bgsrc=() resized=1 bgdim=()
  (( $+functions[__tt_bg_refresh] )) && __tt_bg_refresh $TTHEME_ORDER
  msg=${out:-"Saved, with no pictures to draw"} msgt=300
  return 0
}

__tt_pv_conf_save() {
  __tt_pv_behind_wait
  local var kind="" note name REPLY
  local -a pairs=()
  local -i i tab
  for (( i = 1; i <= ${#cvars}; i++ )); do
    var=${cvars[i]}
    [[ ${(P)var} == "${csnap[i]}" ]] || pairs+=($var "${(P)var}")
  done
  if (( ! ${#pairs} )); then
    screen=list
    return 0
  fi
  if __tt_config_write "${pairs[@]}"; then
    __tt_tilde "$TTHEME_CONFIG"
    screen=list msg="Saved  $REPLY" msgt=200
    tab=${pairs[(Ie)TTHEME_TAB_PALETTE]}
    if (( ${pairs[(Ie)TTHEME_MODE]} )); then
      kind=remode
    elif (( ${pairs[(Ie)TTHEME_BG_BLUR]} || ${pairs[(Ie)TTHEME_BG_STICKER]} )); then
      kind=redraw
    fi
    (( tab )) || [[ -n $kind ]] || return 0
    note=$msg
    if [[ -n $kind ]]; then
      note="Drawing the background pictures again"
      if (( $+functions[__tt_bg_write] )); then
        for name in ${(k)bgedit}; do
          __tt_bg_write $name
        done
      fi
      bgedit=()
    fi
    pvjobkeep=($tab "$kind" "$msg")
    __tt_pv_behind '*' "" __tt_pv_conf_saved "$note" __tt_pv_conf_job $tab "$kind"
  else
    __tt_pv_unconf
    __tt_tilde "$TTHEME_CONFIG"
    msg="Could not write $REPLY" msgt=200
  fi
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

__tt_pv_conf_panel() {
  local z=$TTHEME_SGR[reset] b=$TTHEME_SGR[bold] d=$TTHEME_SGR[dim] c=$ac on=$pl var v note
  local -a ch sh reply
  local -i r0=$1 col=$2 end=$3 k i j r fit=1
  (( color )) || z= b= d= c= on=
  for (( k = 1; k <= ${#cvars}; k++ )); do
    sh=(${=cshow[k]})
    (( 13 + ${#${(j: :)sh}} + 2 * ${#sh} > end - col + 1 )) && fit=0
  done
  for (( k = 1; k <= ${#cvars}; k++ )); do
    var=${cvars[k]} ch=(${=cchoice[k]}) sh=(${=cshow[k]})
    i=${ch[(Ie)${(P)var}]}
    out+=$'\e['$(( r0 + k - 1 ))';'$col'H'
    pvz+=("$(( r0 + k - 1 )) $col $end conf $k")
    if (( k == cf )); then
      out+=$c$TTHEME_MARKS[focus]$z" "$b
    elif (( color )) && [[ $mhov == (conf|confv|confs)" $k"(| *) ]]; then
      out+=$d$TTHEME_MARKS[focus]$z" "
    else
      out+="  "$d
    fi
    out+=${(r:11:)clabel[k]}$z
    if (( ! fit )); then
      v=${(P)var}
      (( i )) && v=${sh[i]}
      if (( k == cf )); then
        [[ $mhov == "confs $k -1" ]] && out+=$b
        out+=$c"‹ "$z$b$v$z
        [[ $mhov == "confs $k 1" ]] && out+=$b
        out+=$c" ›"$z
        pvz+=("$(( r0 + k - 1 )) $(( col + 13 )) $(( col + 14 )) confs $k -1")
        pvz+=("$(( r0 + k - 1 )) $(( col + 15 + ${(m)#v} )) $(( col + 17 + ${(m)#v} )) confs $k 1")
      else
        out+="  "$v
      fi
      continue
    fi
    local -i zc=$(( col + 13 ))
    for (( j = 1; j <= ${#sh}; j++ )); do
      (( j > 1 )) && (( ++zc ))
      pvz+=("$(( r0 + k - 1 )) $zc $(( zc + ${(m)#sh[j]} + 1 )) confv $k $j")
      (( zc += ${(m)#sh[j]} + 2 ))
      (( j > 1 )) && out+=" "
      if (( j != i )) && (( color )) && [[ $mhov == "confv $k $j" ]]; then
        out+=$TTHEME_SGR[chip]" ${sh[j]} "$TTHEME_SGR[/chip]
      elif (( j != i )); then
        out+=$d" ${sh[j]} "$z
      elif (( ! color )); then
        out+="[${sh[j]}]"
      elif (( k == cf )); then
        out+=$on" ${sh[j]} "$z
      else
        out+=" ${sh[j]} "
      fi
    done
  done
  var=${cvars[cf]}
  note=${cnote[$var:${(P)var}]}
  r=$(( r0 + ${#cvars} + 1 ))
  cend=$(( r + 2 ))
  [[ -n $note ]] && (( r < ph )) || return 0
  __tt_pv_wrap "$note" $(( end - col + 1 ))
  if (( ${#reply} > ph - r )); then
    v=${(j: :)reply[ph-r,-1]}
    while (( ${(m)#v} > end - col )); do v=${v[1,-2]}; done
    reply[ph-r,-1]=("${v% }$TTHEME_MARKS[cut]")
  fi
  for v in $reply; do
    out+=$'\e['$(( r++ ))';'$col'H'$d$v$z
  done
  (( r > cend )) && cend=$r
  return 0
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
