source "$TTHEME_CODE/adapters/_bg.bash"

__tt_kept TTHEME_WEZTERM_SHOWN
declare -g TTHEME_WEZTERM_VIEW='' TTHEME_OPENING=$'\e]133;L\a'
declare -gi TTHEME_WEZTERM_GREETS=0

__tt_greet() { TTHEME_WEZTERM_GREETS=1; }

__tt_greeted() {
  (( TTHEME_WEZTERM_GREETS )) || return 0
  TTHEME_WEZTERM_GREETS=0
  printf '\e]133;L\a'
  __tt_announce
}

__tt_keepable() { __tt_in wezterm "${TTHEME_TERMINALS[@]}"; }

__tt_wezterm_var() {
  local REPLY
  __tt_b64s "$2"
  __tt_out $'\e]1337;SetUserVar='"$1=$REPLY"$'\a'
}

__tt_shown() {
  local shown=$1 name=${1%:*}
  local -a p=(${TTHEME_PALETTE[${name:--}]-})
  [[ -z ${TTHEME_PAINTED-} || -z ${p[0]-} ]] || shown+=" ${p[0]}"
  [[ ${2-} == force || $TTHEME_WEZTERM_SHOWN != "$shown" ]] || return 1
  TTHEME_WEZTERM_SHOWN=$shown
  __tt_wezterm_var ttheme_shown "$shown"
  return 1
}

__tt_bg_shown() { REPLY=${TTHEME_WEZTERM_SHOWN%% *}; }

__tt_bg_refresh() { __tt_shown "${TTHEME_WEZTERM_SHOWN%% *}" force; }

__tt_bg_lasting() { return 1; }

__tt_bg_cells() {
  local REPLY
  __tt_ask $'\e[16t' || return 0
  [[ $REPLY =~ \[6\;0*([1-9][0-9]*)\;0*([1-9][0-9]*)t$ ]] || return 0
  bgch=${BASH_REMATCH[1]} bgcw=${BASH_REMATCH[2]}
}

__tt_pv_bg_findable() { (( bgcw )) && __tt_keepable; }

__tt_bg_hide() {
  local name=${1%:*}
  local -a p=(${TTHEME_PALETTE[${name:--}]-})
  __tt_wezterm_var ttheme_view "${p[0]-}||1|1|1|0|0|0|0|5"
  TTHEME_WEZTERM_VIEW=find
}

__tt_pv_bg_show() {
  (( bgcw )) || return 0
  local name=$1 view='' REPLY kind IFS=$' \t\n'
  local -i W=$(( pw * bgcw )) H=$(( ph * bgch ))
  local -a reply p=(${TTHEME_PALETTE[${1%:*}]-})
  (( ${#p[@]} >= 20 )) || return 0
  bgname=$name
  __tt_bg_load "$name"
  if [[ $name != "$bginc" || "${bgsize[$name]-} ${bgpos[$name]-} ${bgop[$name]-} ${bgoff[$name]-}" != "${bgload[$name]-}" ]]; then
    view="${p[0]}||1|$W|$H|0|0|0|0|5|cover"
    if __tt_bg_canvas "$name" "$W" "$H"; then
      kind=${reply[0]}
      IFS='|'
      view="${p[0]}|$REPLY|${bgop[$name]-}|${reply[*]:1}|${bgpos[$name]-}|$kind"
    fi
  fi
  [[ $view != "$TTHEME_WEZTERM_VIEW" ]] || return 0
  TTHEME_WEZTERM_VIEW=$view
  __tt_wezterm_var ttheme_view "$view"
}

__tt_pv_bg_lost() {
  __tt_bg_forget
  bgname='' bgshown='' bganchor=0 TTHEME_WEZTERM_VIEW=-
}

__tt_pv_bg_close() {
  local view=$TTHEME_WEZTERM_VIEW
  (( ! bgcw )) || { printf '\e_Ga=d,d=A,q=2\e\\'; __tt_pv_bg_lost; }
  TTHEME_WEZTERM_VIEW=''
  [[ -z $view ]] || __tt_wezterm_var ttheme_view ''
}
