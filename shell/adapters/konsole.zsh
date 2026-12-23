source "$TTHEME_CODE/adapters/_bg.zsh"

__tt_kept TTHEME_KONSOLE_PROFILE TTHEME_KONSOLE_SHOWN TTHEME_KONSOLE_NAME
typeset -gi TTHEME_KONSOLE_LINKS=-1

__tt_konsole_wired() { (( ${TTHEME_TERMINALS[(Ie)konsole]} )) }

__tt_keepable() { __tt_konsole_wired }

__tt_takes_default() { __tt_konsole_wired && __tt_osc_reset }

__tt_konsole_colors() {
  local -a p=(${=1})
  REPLY=""
  [[ $p[1] == - ]] || REPLY+="Background=$p[1];"
  REPLY+="Foreground=$p[2];CustomCursorColor=$p[3]"
}

__tt_scheme() {
  __tt_konsole_colors "${TTHEME_PALETTE[${1%:*}]}"
  REPLY="Profile=ttheme: $1;$REPLY"
}

__tt_konsole_ini() {
  local line group=""
  REPLY=""
  [[ -r $1 ]] || return 1
  for line in "${(@f)$(<$1)}"; do
    if [[ $line == \[*\] ]]; then
      group=${${line#\[}%\]}
    elif [[ $group == $2 && $line == $3=* ]]; then
      REPLY=${line#*=}
      return 0
    fi
  done
  return 1
}

__tt_links() {
  (( TTHEME_KONSOLE_LINKS >= 0 )) || __tt_konsole_links
  (( TTHEME_KONSOLE_LINKS ))
}

__tt_konsole_links() {
  local file found dir REPLY
  local -i depth=0
  TTHEME_KONSOLE_LINKS=0
  __tt_konsole_ini ${XDG_CONFIG_HOME:-$HOME/.config}/konsolerc 'Desktop Entry' DefaultProfile && file=$REPLY
  while (( depth++ < 8 )) && [[ -n $file && $file != FALLBACK/ ]]; do
    found=""
    for dir in ${XDG_DATA_HOME:-$HOME/.local/share} ${(s.:.)${XDG_DATA_DIRS:-/usr/local/share:/usr/share}}; do
      [[ -r $dir/konsole/${file%.profile}.profile ]] && { found=$dir/konsole/${file%.profile}.profile; break }
    done
    [[ -n $found ]] || return 0
    if __tt_konsole_ini $found 'Interaction Options' AllowEscapedLinks; then
      [[ $REPLY == true ]] && TTHEME_KONSOLE_LINKS=1
      return 0
    fi
    file=""
    __tt_konsole_ini $found General Parent && file=$REPLY
  done
}

__tt_konsole_new() {
  if ! __tt_konsole_wired; then
    REPLY=Profile=
  elif [[ -n $TTHEME_STARTUP && -n ${TTHEME_PALETTE[$TTHEME_STARTUP]} ]]; then
    __tt_scheme $TTHEME_STARTUP
  else
    REPLY='Profile=ttheme: own'
  fi
}

__tt_konsole_profile() {
  local name=$1 out
  (( ! TTHEME_TMUX && $+commands[dbus-send] )) &&
    [[ -n $KONSOLE_DBUS_SERVICE && $KONSOLE_DBUS_SESSION == /Sessions/<-> ]] || return 1
  local -a bus=(dbus-send --session --print-reply --reply-timeout=1000 --dest=$KONSOLE_DBUS_SERVICE $KONSOLE_DBUS_SESSION)
  if [[ -z $name ]]; then
    out=$($bus org.kde.konsole.Session.profile 2>/dev/null) || return 1
    name=${${(M)${(f)out}:#*string \"*\"}#*string \"}
    name=${name%\"}
    [[ -n $name ]] || return 1
  fi
  $bus org.kde.konsole.Session.setProfile string:$name > /dev/null 2>&1
  TTHEME_KONSOLE_PROFILE=$name
  return 0
}

__tt_konsole_show() {
  [[ $3 != force && $1 == "$TTHEME_KONSOLE_SHOWN" ]] && return 0
  local out="" part shown=$1
  for part in "${(@s:;:)1}"; do
    case $part in
      Profile=*)
        [[ $3 != force && ${part#*=} == "$TTHEME_KONSOLE_PROFILE" ]] || __tt_konsole_profile "${part#*=}" || shown=""
        ;;
      Background=\#??????) out+=$'\e]11;'${part#*=}$'\e\\' ;;
      Foreground=\#??????) out+=$'\e]10;'${part#*=}$'\e\\' ;;
      CustomCursorColor=\#??????) out+=$'\e]50;'$part$'\a' ;;
    esac
  done
  [[ -z $out ]] || __tt_out "$out"
  TTHEME_KONSOLE_SHOWN=$shown TTHEME_KONSOLE_NAME=$2
}

__tt_cli_env() {
  local REPLY=$TTHEME_KONSOLE_SHOWN
  [[ -n $REPLY || -n $TTHEME_PAINTED ]] || __tt_konsole_new
  [[ -n $REPLY ]] && pass+=(TTHEME_KONSOLE_LOOK=$REPLY)
}

__tt_osc_apply() {
  local -a p=(${=1})
  (( ${#p} >= 20 )) || return 1
  local REPLY
  __tt_look_of "$1"
  if __tt_konsole_wired && __tt_known "$REPLY"; then
    local name=$REPLY
    __tt_scheme $name
    __tt_konsole_show "${REPLY#Profile=*;}" $name force
  elif [[ $p[1] == \#?????? ]]; then
    __tt_konsole_colors "$1"
    __tt_konsole_show "$REPLY" "" force
  else
    if [[ $p[1] == - ]]; then
      __tt_out $'\e]10;'$p[2]$'\e\\'
    else
      __tt_out $'\e]11;'$p[1]$'\e\\\e]10;'$p[2]$'\e\\'
    fi
    TTHEME_KONSOLE_SHOWN=""
  fi
  export TTHEME_PAINTED=1
  (( TTHEME_TMUX )) && tmux set -q @ttheme_bg "$p[1]" 2>/dev/null
  __tt_worn "$1"
  return 0
}

__tt_osc_reset() {
  local REPLY name=""
  __tt_konsole_wired && [[ -n ${TTHEME_PALETTE[$TTHEME_STARTUP]} ]] && name=$TTHEME_STARTUP
  __tt_konsole_new
  __tt_konsole_show "$REPLY" "$name" force
  unset TTHEME_PAINTED
  (( TTHEME_TMUX )) && tmux set -qu @ttheme_bg 2>/dev/null
  __tt_worn ""
  return 0
}

__tt_reloaded() {
  local REPLY name=""
  __tt_konsole_wired || return 0
  if [[ -z $TTHEME_PAINTED ]]; then
    [[ -n ${TTHEME_PALETTE[$TTHEME_STARTUP]} ]] && name=$TTHEME_STARTUP
    __tt_konsole_new
  else
    __tt_look_of "$TTHEME_SPEC"
    name=$REPLY
    __tt_known "$name" || return 0
    __tt_scheme $name
  fi
  __tt_konsole_show "$REPLY" $name
  return 0
}

__tt_shown() {
  __tt_known "$1" && __tt_konsole_wired || return 1
  [[ $TTHEME_KONSOLE_PROFILE == "ttheme: $1" ]] || __tt_konsole_profile "ttheme: $1"
  return 1
}

__tt_bg_shown() {
  REPLY=$TTHEME_KONSOLE_NAME
  [[ -n $REPLY ]]
}

__tt_bg_refresh() {
  local REPLY name=$TTHEME_KONSOLE_NAME
  [[ -n $name ]] && __tt_palettes_load || return 0
  __tt_scheme $name
  __tt_konsole_show "$REPLY" $name
  return 0
}

__tt_bg_cells() {
  local REPLY resp
  __tt_ask $'\e[16t' || return 0
  resp=$REPLY
  [[ $resp == *'[6;'<1->';'<1->t ]] || return 0
  resp=${${resp##*\[6;}%t}
  bgch=${resp%;*} bgcw=${resp#*;}
}

__tt_bg_crop() {
  __tt_bg_send $1
  REPLY="$REPLY $4"
}

() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY
  [[ -o interactive && -t 1 && -z $TTHEME_PAINTED && -z $TMUX && -n $TTHEME_STARTUP && -n ${TTHEME_PALETTE[$TTHEME_STARTUP]} ]] && __tt_konsole_wired || return 0
  __tt_scheme $TTHEME_STARTUP
  TTHEME_KONSOLE_SHOWN=$REPLY TTHEME_KONSOLE_NAME=$TTHEME_STARTUP TTHEME_KONSOLE_PROFILE="ttheme: $TTHEME_STARTUP"
}
