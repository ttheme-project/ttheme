__tt_pv_norm() { REPLY=${(L)1//[^[:alnum:]]/} }

typeset -ga __tt_pv_acts_help=('quit ctrl-c' 'close ? esc')
typeset -ga __tt_pv_acts_palettes=('quit ctrl-c' 'clear esc ctrl-u' 'select enter shift-enter' 'move down up' 'next tab right' 'previous shift-tab left' 'edge home end' 'page pgdn pgup' 'toggle space' 'update alt-u' 'group alt-g' 'settings alt-c' 'help ?' 'erase backspace' 'type [[:print:]]' 'paste paste')
typeset -ga __tt_pv_acts_pick=('quit ctrl-c' 'cancel esc' 'previous left shift-tab' 'next right tab' 'select enter shift-enter')
typeset -ga __tt_pv_acts_group=('quit ctrl-c' 'move down up j k' 'pick space enter' 'close esc alt-g ©' 'help ?')
typeset -ga __tt_pv_acts_settings=('quit ctrl-c' 'move down up j k' 'previous left shift-left' 'next right shift-right' 'save enter' 'close esc' 'help ?')
typeset -ga __tt_pv_acts_sample=('quit ctrl-c' 'close esc enter' 'apply shift-enter' 'help ?' 'previous left shift-left' 'next right shift-right')
typeset -ga __tt_pv_acts_edit=('quit ctrl-c' 'apply shift-enter' 'help ?')
typeset -ga __tt_pv_acts_edit_palette=('select enter' 'switch left right h l' 'save s' 'close esc' 'previous up k' 'next down j' 'last end' 'first home')
typeset -ga __tt_pv_acts_edit_picture=('save s' 'close esc' 'previous up k' 'next down j' 'first home' 'last end' 'select enter' 'find f' 'adjust left right shift-left shift-right' 'default =' 'tune any')
typeset -ga __tt_pv_acts_edit_sample=('select enter' 'save s' 'close esc' 'previous up k' 'next down j end' 'first home')
typeset -ga __tt_pv_acts_edit_colors=('select enter' 'save s' 'close esc' 'previous up k' 'next down j' 'last end' 'first home')
typeset -ga __tt_pv_acts_edit_apply=('select enter' 'save s' 'close esc' 'previous up k' 'next down j home')
typeset -ga __tt_pv_acts_tune=('quit ctrl-c' 'up up' 'down down' 'recolor c' 'adjust left right shift-left shift-right' 'place [1-9]' 'toggle space' 'default =' 'reset +' 'previous ,' 'next .' 'drop D' 'copy y')
typeset -ga __tt_pv_areas=(palette picture sample colors apply)
typeset -gi __tt_pv_snaps=0 __tt_pv_keys=0

__tt_pv_kname() {
  case $key in
    $'\r') REPLY=enter ;;
    $'\x03') REPLY=ctrl-c ;;
    $'\x15') REPLY=ctrl-u ;;
    $'\t') REPLY=tab ;;
    $'\x7f'|$'\x08') REPLY=backspace ;;
    ' ') REPLY=space ;;
    stab) REPLY=shift-tab ;;
    senter) REPLY=shift-enter ;;
    sleft) REPLY=shift-left ;;
    sright) REPLY=shift-right ;;
    alt?) REPLY=alt-${key#alt} ;;
    *) REPLY=$key ;;
  esac
}

__tt_pv_act() {
  local kn entry t
  (( ++__tt_pv_keys ))
  __tt_pv_kname
  kn=$REPLY
  for entry in "${(@P)${:-__tt_pv_acts_$1}}"; do
    for t in ${=entry#* }; do
      if [[ $t == "$kn" || $t == any ]] || [[ $t == \[?*\] && $key == ${~t} ]]; then
        REPLY=${entry%% *}
        return 0
      fi
    done
  done
  REPLY=''
}

__tt_pv_js() {
  REPLY=${${1//\\/\\\\}//\"/\\\"}
  REPLY=\"${REPLY//[[:cntrl:]]/}\"
}

__tt_pv_js_acts() {
  local entry t out="" keys
  for entry in "$@"; do
    keys=""
    for t in ${=entry#* }; do
      __tt_pv_js $t
      keys+=${keys:+,}$REPLY
    done
    __tt_pv_js ${entry%% *}
    out+=${out:+,}"{\"name\":$REPLY,\"keys\":[$keys]}"
  done
  REPLY=$out
}

__tt_pv_snap() {
  local id role="dialog" value="" items="" text="" i label REPLY
  local -a acts
  __tt_pv_layer
  case $REPLY in
    help) id=help acts=($__tt_pv_acts_help) ;;
    pick) id=pick acts=($__tt_pv_acts_pick) value=${pkeys[pk]-} ;;
    sample) id=sample acts=($__tt_pv_acts_sample) ;;
    settings) id=settings role=form acts=($__tt_pv_acts_settings) value=${cvars[cf]-}
      for i in {1..${#cvars}}; do
        __tt_pv_js ${cvars[i]}; label=$REPLY
        __tt_pv_js ${clabel[i]-}
        items+=${items:+,}"{\"value\":$label,\"label\":$REPLY}"
      done ;;
    group) id=group role=listbox acts=($__tt_pv_acts_group) value=${gitems[gm]-}
      for i in $gitems; do
        __tt_pv_js $i
        items+=${items:+,}"{\"value\":$REPLY,\"label\":$REPLY}"
      done ;;
    edit)
      label=${__tt_pv_areas[tfocus + 1]:-apply}
      id=edit-$label role=form text=$tename
      acts=($__tt_pv_acts_edit "${(@P)${:-__tt_pv_acts_edit_$label}}")
      [[ $label == picture && -n $tune ]] && acts+=($__tt_pv_acts_tune) ;;
    *) id=palettes role=listbox acts=($__tt_pv_acts_palettes) value=${rval[cur]-} text=$flt
      for i in {1..${#rval}}; do
        [[ ${rtype[i]} == rule ]] && continue
        label=${rval[i]:t}
        [[ ${rtype[i]} == cat ]] && label=${rval[i]#*/}
        __tt_pv_js $label; label=$REPLY
        __tt_pv_js ${rval[i]}
        items+=${items:+,}"{\"value\":$REPLY,\"label\":$label}"
      done ;;
  esac
  local where=preview
  [[ $mode == pin ]] && where=pin
  local line="{\"seq\":$(( ++__tt_pv_snaps )),\"pid\":$$,\"keys\":$__tt_pv_keys,\"screen\":\"$where\""
  __tt_pv_js $where/$id; line+=",\"focused\":$REPLY,\"components\":[{\"id\":$REPLY,\"role\":\"$role\""
  [[ -n $value ]] && { __tt_pv_js $value; line+=",\"value\":$REPLY" }
  [[ -n $text ]] && { __tt_pv_js $text; line+=",\"text\":$REPLY" }
  [[ -n $items ]] && line+=",\"items\":[$items]"
  __tt_pv_js_acts $acts
  line+=",\"actions\":[$REPLY]}]}"
  print -r -- $line >> $TTHEME_SNAPSHOT 2>/dev/null
}

__tt_pv_seek() {
  (( TTHEME_PALETTES_IN )) || __tt_palettes
  local t s w part key REPLY
  for t in ${(k)TTHEME_PALETTE}; do
    key="" s=${TTHEME_SUBJECT[$t]}
    w=${s%%/*}
    for part in "$t" "${t##*/}" "${t%%/*}" "${TTHEME_WORK_NAME[$w]}" "${TTHEME_WORK_NATIVE[$w]}" "${${(M)s:#*/*}#*/}" "${(@s:|:)TTHEME_NATIVE_NAMES[$t]}" "${TTHEME_CHARACTER[$t]}"; do
      [[ -n $part ]] || continue
      __tt_pv_norm "$part"
      key+="|$REPLY"
    done
    pvseek[$t]=$key
  done
}

__tt_pv_alias() {
  REPLY=""
  [[ -n $nflt && -n $2 ]] || return 0
  local main
  __tt_pv_norm "$1"
  main=$REPLY
  __tt_pv_norm "$2"
  [[ $main != *$nflt* && $REPLY == *$nflt* ]] && REPLY=$2 || REPLY=""
  return 0
}
