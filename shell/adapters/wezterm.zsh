source "$TTHEME_CODE/adapters/_bg.zsh"

__tt_kept TTHEME_WEZTERM_SHOWN
typeset -g TTHEME_WEZTERM_VIEW=""

__tt_keepable() { (( ${TTHEME_TERMINALS[(Ie)wezterm]} )) }

__tt_wezterm_var() {
  local REPLY
  __tt_b64s "$2"
  __tt_out $'\e]1337;SetUserVar='$1'='$REPLY$'\a'
}

__tt_shown() {
  local shown=$1
  [[ -n $TTHEME_PAINTED && -n ${TTHEME_PALETTE[${1%:*}]} ]] && shown+=" ${${TTHEME_PALETTE[${1%:*}]}%% *}"
  [[ $2 != force && $TTHEME_WEZTERM_SHOWN == "$shown" ]] && return 1
  TTHEME_WEZTERM_SHOWN=$shown
  __tt_wezterm_var ttheme_shown "$shown"
  return 1
}

__tt_bg_shown() { REPLY=${TTHEME_WEZTERM_SHOWN%% *} }

__tt_bg_refresh() { __tt_shown "${TTHEME_WEZTERM_SHOWN%% *}" force }

__tt_bg_lasting() { return 1 }

__tt_bg_cells() {
  local REPLY resp
  __tt_ask $'\e[16t' || return 0
  resp=$REPLY
  [[ $resp == *'[6;'<1->';'<1->t ]] || return 0
  resp=${${resp##*\[6;}%t}
  bgch=${resp%;*} bgcw=${resp#*;}
}

__tt_pv_bg_findable() { (( bgcw )) && __tt_keepable }

__tt_bg_hide() {
  local -a p=(${=TTHEME_PALETTE[${1%:*}]})
  __tt_wezterm_var ttheme_view "$p[1]||1|1|1|0|0|0|0|5"
  TTHEME_WEZTERM_VIEW=find
}

__tt_pv_bg_show() {
  (( bgcw )) || return 0
  local name=$1 view="" REPLY
  local -i W=$(( pw * bgcw )) H=$(( ph * bgch ))
  local -a p=(${=TTHEME_PALETTE[${name%:*}]}) reply
  (( ${#p} >= 20 )) || return 0
  bgname=$name
  __tt_bg_load $name
  if [[ $name != "$bginc" || "${bgsize[$name]} ${bgpos[$name]} ${bgop[$name]} ${bgoff[$name]}" != "${bgload[$name]}" ]]; then
    view="$p[1]||1|$W|$H|0|0|0|0|5|cover"
    __tt_bg_canvas $name $W $H && view="$p[1]|$REPLY|${bgop[$name]}|${(j:|:)reply[2,-1]}|${bgpos[$name]}|$reply[1]"
  fi
  [[ $view == "$TTHEME_WEZTERM_VIEW" ]] && return 0
  TTHEME_WEZTERM_VIEW=$view
  __tt_wezterm_var ttheme_view "$view"
}

__tt_pv_bg_lost() {
  __tt_bg_forget
  bgname="" bgshown="" bganchor=0 TTHEME_WEZTERM_VIEW=-
}

__tt_pv_bg_close() {
  local view=$TTHEME_WEZTERM_VIEW
  (( bgcw )) && { printf '\e_Ga=d,d=A,q=2\e\\'; __tt_pv_bg_lost }
  TTHEME_WEZTERM_VIEW=""
  [[ -z $view ]] || __tt_wezterm_var ttheme_view ""
}
