source "$TTHEME_CODE/preview/actions.zsh" || return 1

source "$TTHEME_CODE/preview/rows.zsh" || return 1

source "$TTHEME_CODE/preview/bar.zsh" || return 1

source "$TTHEME_CODE/preview/help.zsh" || return 1

source "$TTHEME_CODE/preview/settings.zsh" || return 1

source "$TTHEME_CODE/preview/draw.zsh" || return 1

source "$TTHEME_CODE/preview/input.zsh" || return 1

source "$TTHEME_CODE/preview/edit.zsh" || return 1

source "$TTHEME_CODE/preview/undo.zsh" || return 1

__tt_pv_whole() {
  local wk="" title="Terminal colors" REPLY
  local -i i sc=1 sw=$(( pw - 1 )) sbot=$(( ph - 2 )) sfit=$(( ph - 2 )) split=0
  for (( i = 1; i < ph; i++ )); do
    out+=$'\e['$i$';1H\e[K'
  done
  __tt_pv_sample
  if [[ -n $an ]]; then
    __tt_work_of $an
    wk=$REPLY
    __tt_label $an
    title=$REPLY
  fi
  __tt_pv_box 1 $(( ph - 2 )) "$title" "$wk"
  (( help )) && __tt_pv_help
  out+=$'\e['$ph';1H'
  __tt_pv_foot $se
  __tt_pv_note $se
  (( osdt > 0 )) && __tt_pv_osd
  __tt_pv_flush
}

__tt_pv_sampling() {
  local REPLY
  __tt_pv_act sample
  case $REPLY in
    quit) return 1 ;;
    close) screen=edit resized=1 ;;
    apply)
      screen=edit resized=1
      __tt_te_apply
      return
      ;;
    help) help=1 ;;
    previous) scene=$(( scene - 1 )) ;;
    next) scene=$(( scene + 1 )) ;;
  esac
  return 0
}

__tt_pv_handle() {
  local name REPLY
  if [[ $key == mouse && $mact == move ]]; then
    mzone="" mhrow=$mrow mhcol=$mcol mhlive=1
    __tt_pv_hovered
    return 0
  fi
  pvquiet=0
  if [[ $key == mouse ]]; then
    mhrow=$mrow mhcol=$mcol
    tips=0
    __tt_pv_mouse
    return
  fi
  if (( tips )); then
    tips=0
    __tt_pv_act keys
    case $REPLY in
      help) help=1; return 0 ;;
      close) return 0 ;;
    esac
    (( --__tt_pv_keys ))
  fi
  __tt_pv_layer
  case $REPLY in
    help)
      __tt_pv_act help
      case $REPLY in
        quit) return 1 ;;
        close) help=0 ;;
      esac
      return 0
      ;;
    pick)
      __tt_pv_pick
      return
      ;;
    sample)
      __tt_pv_sampling
      return
      ;;
    edit)
      __tt_pv_te
      return
      ;;
    group)
      __tt_pv_gmenu
      return
      ;;
  esac
  __tt_pv_act palettes
  case $REPLY in
    quit) return 1 ;;
    clear)
      if [[ -z $flt ]]; then
        [[ $key == esc ]] && return 1
      else
        name=""
        [[ ${rtype[cur]} == thm ]] && name=${rval[cur]}
        flt=""
        if [[ -n $name ]]; then
          __tt_pv_goto "$name"
        else
          __tt_pv_rows
          (( cur > ${#rval} )) && cur=${#rval}
          (( cur < 1 )) && cur=1
        fi
      fi
      ;;
    select)
      if (( ! ${#rval} )); then
        __tt_pv_to_search || return 1
      elif [[ ${rtype[cur]} == thm && $key == $'\r' ]]; then
        __tt_te_open ${rval[cur]}
      elif [[ ${rtype[cur]} == thm ]]; then
        if (( canpick )); then
          pick=${rval[cur]} pk=$pkdef
        else
          sel=${rval[cur]}
          return 1
        fi
      elif [[ ${rtype[cur]} == (hdr|cat) ]]; then
        __tt_pv_toggle
      fi
      ;;
    move)
      if [[ $key == up ]]; then
        if (( cur > 1 )); then
          cur=$(( cur - 1 ))
          [[ ${rtype[cur]} == rule ]] && cur=$(( cur - 1 ))
        elif (( ${#rval} )); then
          cur=${#rval}
        fi
      elif (( cur < ${#rval} )); then
        cur=$(( cur + 1 ))
        [[ ${rtype[cur]} == rule ]] && cur=$(( cur + 1 ))
      elif (( ${#rval} )); then
        cur=1
      fi
      ;;
    next) (( hub )) && { __tt_pv_screen 1 || return 1 } ;;
    previous) (( hub )) && { __tt_pv_screen -1 || return 1 } ;;
    open) __tt_pv_fold open ;;
    collapse) __tt_pv_fold close ;;
    edge)
      if [[ $key == home ]]; then
        cur=1
      elif (( ${#rval} )); then
        cur=${#rval}
      fi
      ;;
    page)
      if [[ $key == pgdn ]]; then
        if (( cur >= ${#rval} )); then
          cur=1
        else
          cur=$(( cur + ph - pvhd - 3 ))
          (( cur > ${#rval} )) && cur=${#rval}
          [[ ${rtype[cur]} == rule ]] && cur=$(( cur + 1 ))
        fi
      elif (( cur <= 1 )); then
        (( ${#rval} )) && cur=${#rval}
      else
        cur=$(( cur - ph + pvhd + 3 ))
        (( cur < 1 )) && cur=1
        [[ ${rtype[cur]} == rule ]] && cur=$(( cur - 1 ))
      fi
      ;;
    toggle) [[ ${rtype[cur]} == (hdr|cat) ]] && __tt_pv_toggle ;;
    update)
      [[ -z $pick ]] && (( hub && vnew )) && { pvupdate=1; return 1 }
      ;;
    group) __tt_pv_gopen ;;
    settings) (( hub )) && { __tt_pv_tab config || return 1 } ;;
    help) tips=1 ;;
    erase)
      if [[ -n $flt ]]; then
        name=""
        [[ ${rtype[cur]} == thm ]] && name=${rval[cur]}
        flt=${flt%?}
        __tt_pv_rows
        __tt_pv_first "$name"
      fi
      ;;
    type)
      __tt_pv_plain "$key"
      [[ -n $REPLY ]] || return 0
      __tt_pv_lw
      (( ${(m)#flt} + ${(m)#key} > reply[1] - 12 )) && return 0
      name=""
      [[ ${rtype[cur]} == thm ]] && name=${rval[cur]}
      flt+=${(L)key}
      __tt_pv_rows
      __tt_pv_first "$name"
      ;;
    paste)
      __tt_pv_lw
      name=""
      [[ ${rtype[cur]} == thm ]] && name=${rval[cur]}
      flt+=${(L)pasted}
      while [[ -n $flt ]] && (( ${(m)#flt} > reply[1] - 12 )); do flt=${flt[1,-2]}; done
      __tt_pv_rows
      __tt_pv_first "$name"
      ;;
  esac
  return 0
}

__tt_preview() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  zmodload -F zsh/datetime p:EPOCHREALTIME 2>/dev/null
  zmodload -F zsh/zselect b:zselect 2>/dev/null
  [[ $functions[TRAPURG] == *__tt_urged* ]] && trap '' URG
  local mode=$1 pdir=${2:-$PWD} pvstart=${3-} hubwas=""
  local -i hub=0 hubleft=0 vchk=0 vwarn=0 vnew=0 vgood=0 vspin=0 pvupdate=0 pvpreset=0 pvdone=0
  local vline=""
  [[ $mode == hub ]] && hub=1
  local -a __tt_pv_acts_palettes=($__tt_pv_acts_palettes)
  (( hub )) || __tt_pv_acts_palettes=(${__tt_pv_acts_palettes:#settings *})
  if [[ ! -t 0 || ! -t 1 ]]; then
    print -u2 "ttheme $mode: needs a terminal"
    return 1
  fi
  local orig=$TTHEME_SPEC applied=$TTHEME_SPEC painted=$TTHEME_SPEC pvbare=$(( ! ${#TTHEME_PAINTED} )) flt="" sel="" cn="" cdot="" key="" REPLY="" cur=1 top=1 color=0 pw=80 ph=24 resized=1 expal="" extop="" exnext=0 gstep=0 gseed=0 tick=0 pvhd=2 pvsr=1 pvsc=4
  local pick="" pk=1 pkdef=1 picked=0 canpick=0 bgcw=0 bgch=0 bgname="" bgshown="" bginc="" osd="" osdt=0
  local -i tips=0 pvgframe=0 pvmoving=0
  local -A pvgx=() pvgw=() pvgseen=()
  local tune="" tpick="" tf=1 help=0 msg="" msgt=0 an="" bgrel=0 bgmx=0 bgmy=0 bgpad="" bganchor=0 bgcut="" bgnext=0 bgbytes=0 bgstrip="" bgframe="" pvjob="" pvjobpick="" pvjobwant="" pvjobdone="" pvjobnote="" pvjobbuf="" pvscene="" pvscenes="" pvsfit=0
  local -i scene=0 pvjobfd=0 pvjobtick=0
  local -F pvjobat=0
  local -a bgorder=()
  local -A bgfrom=() bgurl=() bgby=() bgsent=() bgcost=() bgdim=() bgsrc=() bgfill=() bgfocus=() bgsize=() bgpos=() bgop=() bgdef=() bgoff=() bgbase=() bgload=() bgshot=() bgshotkey=() bgedit=() bgtunef=() bgofff=() bgimages=()
  local -A bgpic=() bgpics=() bgact=() bgview=() bgswap=() bgthumb=() tsnaps=() pvseek=() bgcolors=() bgedges=() bgcred=() bgpage=() bgprof=()
  local screen=list
  local -i gm=1
  local -a gitems=(TTHEME_GROUP:work TTHEME_GROUP:marketplace TTHEME_SORT:abc TTHEME_SORT:cast)
  local -A gshow=(abc A-Z cast "Cast order")
  local -a plabel=(" Default " " This tab ") pkeys=() reach=()
  local tfocus=0 tetop=0 tbtn=0 tearm=0 tename="" tl=1 tlpick=""
  local hnow="" hwant="" hway="" hrun=""
  local -a hpast=() hnext=()
  local -F hat=0
  local -i hjobs=0 pvkeyed=0
  local -a tel7=() tel8=() lz=()
  local -i pvgone=0 mrow=0 mcol=0 mclick=0 mwheel=0 mlwheel=0 mlrow=0 mlcol=0
  local -F mlast=0 pvsized=0
  local mact="" mzone="" pvmouse="" pasted="" pvrest="" mhov="" pvwas=""
  local -i mhrow=0 mhcol=0 mhi=0 mhp=0 mhand=0 mhlive=0 pvquiet=0 pvagain=0 pvask=0 pvint=0 pvacks=0 pvon=0
  local -a pvz=()
  [[ $mode == pin ]] && __tt_pin_scopes "$pdir"
  __tt_pv_canpick
  __tt_pv_size
  local -a tops=() rtype=() rval=() rcnt=() rtop=() reply=()
  local -A tmembers=() exp=() tstrip=()
  __tt_color && color=1
  __tt_pv_init
  __tt_pv_roll
  __tt_pv_rows
  [[ -n ${TTHEME_PALETTE[$cn]} ]] && __tt_pv_goto "$cn"
  if (( hub )); then
    __tt_release hub
    __tt_pv_standing
  fi
  local tty=""
  local -i TTHEME_RAW=0
  {
    tty=$(stty -g 2>/dev/null) && stty -echo -icanon -icrnl -ixon -iexten susp undef min 1 time 0 2>/dev/null || tty=""
    TTHEME_RAW=$(( ${#tty} > 0 ))
    __tt_pv_bg_open
    printf '\e[?2026h\e[?1049h\e[?7l\e[?25l\e[?2004h\e[?u'
    __tt_pv_pointer
    [[ -z ${TTHEME_KEYACK-} ]] || pvon=1
    [[ -n $pvstart ]] && ! __tt_pv_tab $pvstart && pvdone=1
    while (( ! pvdone )); do
      (( EPOCHREALTIME - pvsized < 0.2 )) || __tt_pv_size
      (( mhrow )) && __tt_pv_hovered
      printf '\e[?2026h'
      if (( tick )) && __tt_pv_hints; then
        __tt_pv_draw hint
        [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.tick
      else
        (( ++pvgframe ))
        pvmoving=0
        __tt_pv_focus
        __tt_pv_draw
        [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.write
        [[ -z ${TTHEME_SNAPSHOT-} ]] || __tt_pv_snap
        (( pvask )) && __tt_pv_unasked
      fi
      tick=0 mlwheel=0 pvquiet=1
      (( mhrow )) && __tt_pv_hovered
      if (( ! pvquiet && ! pvagain )); then
        pvagain=1
        continue
      fi
      pvagain=0 pvquiet=1
      while (( pvquiet )); do
        if (( pvon )); then
          printf '\e]7172;on\a'
          pvon=0
        fi
        if (( pvacks )); then
          printf '\e]7172;stay;%d\a' $pvacks
          pvacks=0
        fi
        if ! __tt_pv_read; then
          (( pvgone )) && break 2
          [[ -t 0 ]] && continue 2
          break 2
        fi
        while :; do
          [[ $key == (mouse|nop) ]] || __tt_pv_unhover
          [[ -z ${TTHEME_TRACE-} || $key == nop || $key == mouse && $mact == move ]] || __tt_mark input.key ${key/#%mouse/mouse.$mact}
          __tt_pv_mode
          pvwas=$REPLY
          [[ -z ${TTHEME_KEYACK-} || $key == (nop|mouse) ]] || (( ++pvacks ))
          __tt_pv_handle || break 3
          [[ -z $tename || $key == nop || $key == mouse && $mact == move ]] || __tt_te_track $key
          __tt_pv_mode
          if [[ $REPLY != "$pvwas" ]]; then
            __tt_pv_asks && pvask=1
            pvquiet=0
            break
          fi
          __tt_pv_read drain || break
        done
      done
    done
  } always {
    trap 'pvint=1' INT
    TTHEME_TYPED=$pvrest$TTHEME_TYPED pvrest=""
    __tt_pv_behind_wait
    __tt_pv_keyboard off
    local spec=${sel:+${TTHEME_PALETTE[$sel]}}
    [[ -n $spec && $mode != pin ]] && (( ! ${#bgedit} && ! ${#bgswap} )) && __tt_pv_claim "$sel"
    printf '\e[?2026h'
    __tt_pv_bg_close
    if [[ -n $spec ]]; then
      if (( pvbare && picked == 1 )) && [[ $mode != pin && $spec == "${TTHEME_PALETTE[$TTHEME_STARTUP]}" ]]; then
        [[ $painted == "$spec" && $applied == "$spec" && -z $TTHEME_PAINTED ]] || __tt_osc_reset
      else
        [[ $spec == "$painted" ]] && { [[ -n $TTHEME_PAINTED || $mode == pin ]] || (( picked == 1 )) } || __tt_apply "$spec"
      fi
    else
      __tt_pv_unpaint
    fi
    __tt_pv_pointer off
    printf '\e[?2004l\e[?7h'
    (( hubleft )) || printf '\e[?1049l'
    printf '\e[?25h\e[?2026l'
    [[ -z ${TTHEME_KEYACK-} ]] || printf '\e]7172;leave;%d\a' $pvacks
    [[ -z ${TTHEME_TRACE-} ]] || __tt_mark frame.write leave
    trap '' INT
    [[ -n $tty ]] && __tt_ask ""
    [[ -n $tty ]] && stty "$tty" 2>/dev/null
    trap 'pvint=1' INT
    TTHEME_RAW=0
    [[ -n $tune ]] && __tt_pv_untune
    __tt_pv_bg_save || :
    if [[ -n $spec ]]; then
      TTHEME_SPEC=$spec
      if [[ $mode == pin ]]; then
        __tt_pin_save "${bgview[$sel]:-$sel}" "${pkeys[picked]}" "$orig" $pvbare
        [[ $TTHEME_SPEC == "$orig" ]] || __tt_announce
        __tt_sync
      elif (( picked == 1 )); then
        __tt_announce
        __tt_keep "$sel" force
      else
        __tt_announce
        __tt_shown "$sel" force && __tt_reload
      fi
    else
      (( ${#bgedit} + ${#bgswap} )) && [[ -n ${TTHEME_PALETTE[$cn]} ]] && { __tt_shown "$cn" && __tt_reload }
    fi
    if (( pvpreset )); then
      __tt_preset_done "${hubwas%% *}"
    elif (( hubleft )); then
      __tt_installs_done "$hubwas"
    fi
    trap - INT
  }
  (( pvupdate )) && { __tt_installs update; return }
  return 0
}
