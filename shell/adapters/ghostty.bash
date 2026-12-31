source "$TTHEME_CODE/adapters/_bg.bash"

__tt_keepable() { return 0; }

__tt_ssh_wrapped() {
  local -i n=1
  [[ ${1##*/} == ghostty && ${2-} == +ssh ]] || return 1
  shift 2
  while [[ ${1-} == --* ]]; do
    n+=1
    [[ $1 != -- ]] || break
    shift
  done
  REPLY=$(( n + 1 ))
}

__tt_bg_shown() { __tt_ghostty_shown; }

__tt_shown() {
  local dir=$TTHEME_DATA/backgrounds was file REPLY
  [[ ${2-} == force ]] || (( TTHEME_FRONT || TTHEME_TMUX )) || return 1
  __tt_bg_shown
  was=$REPLY
  [[ $was != "$1" && -d $dir ]] || return 1
  __tt_bg_file "$1"
  file=$REPLY
  __tt_put "$dir/shown.conf" "config-file = ?$file.conf" || return 1
  __tt_bg_file "$was"
  [[ -r $dir/$file.conf || ( -n $was && -r $dir/$REPLY.conf ) ]]
}

__tt_unworn() { [[ -z $TTHEME_STARTUP ]] && __tt_shown '' "${1-}"; }

__tt_ghostty_took() {
  local file=$TTHEME_DATA/backgrounds/shown.conf
  local -i end=$(( ${EPOCHREALTIME/[.,]} + 100000 )) rest=3000
  [[ -N $file ]] || rest=10000
  while [[ -N $file ]]; do
    (( ${EPOCHREALTIME/[.,]} < end )) || return 0
  done
  end=$(( ${EPOCHREALTIME/[.,]} + rest ))
  while (( ${EPOCHREALTIME/[.,]} < end )); do :; done
}

__tt_wear() {
  local REPLY=${2-} name
  [[ -n $REPLY ]] || __tt_look_of "$1"
  name=$REPLY
  TTHEME_SPEC=$1
  if __tt_known "$name" && __tt_shown "$name" "${3-}"; then
    TTHEME_GHOSTTY_SENT=0
    __tt_reload
    (( ! TTHEME_GHOSTTY_SENT )) || __tt_ghostty_took
    __tt_apply "$1"
    return 0
  fi
  __tt_apply "$1"
  return 1
}

__tt_pv_claim() {
  TTHEME_GHOSTTY_SENT=0
  __tt_shown "$1" force && __tt_reload && (( TTHEME_GHOSTTY_SENT )) && __tt_ghostty_took
  return 0
}

__tt_ghostty_unquoted() {
  REPLY=$1
  [[ $REPLY != \"*\" ]] || { REPLY=${REPLY#\"}; REPLY=${REPLY%\"}; }
}

__tt_bg_cells() {
  local REPLY line v f
  local -i l=2 r=2 t=2 b=2 bal=0 fs=0 sc=2 i
  local -a lines files=("${XDG_CONFIG_HOME:-$HOME/.config}"/ghostty/config{,.ghostty})
  local -A seen=()
  for (( i = 0; i < ${#files[@]}; i++ )); do
    f=${files[i]}
    [[ -z ${seen[$f]-} ]] || continue
    seen[$f]=1
    [[ -f $f && -r $f ]] || continue
    mapfile -t lines < "$f"
    for line in "${lines[@]}"; do
      v=${line#*=}
      v=${v// /}
      case $line in
        window-padding-x*=*) [[ ! $v =~ ^[0-9]+(,[0-9]+)?$ ]] || l=${v%%,*} r=${v##*,} ;;
        window-padding-y*=*) [[ ! $v =~ ^[0-9]+(,[0-9]+)?$ ]] || t=${v%%,*} b=${v##*,} ;;
        window-padding-balance*=*)
          case $v in
            0 | f | F | false) bal=0 ;;
            1 | t | T | true) bal=1 ;;
            equal) bal=2 ;;
          esac ;;
        font-size*=*) [[ ! $v =~ ^[0-9]+(\.[0-9]+)?$ ]] || fs=${v%%.*} ;;
        config-file*=*)
          v=${line#*=}
          v=${v#"${v%%[![:space:]]*}"}
          v=${v%"${v##*[![:space:]]}"}
          __tt_ghostty_unquoted "$v"
          __tt_ghostty_unquoted "${REPLY#\?}"
          v=$REPLY
          [[ -n $v ]] || continue
          [[ $v != \~/* ]] || v=$HOME/${v#\~/}
          [[ $v == /* ]] || v=${f%/*}/$v
          __tt_absolute "$v"
          files+=("$REPLY")
          ;;
      esac
    done
  done
  __tt_ask $'\e_Ga=t,f=24,s=1,v=1,i=1,q=2;AAAA\e\\\e_Ga=p,i=1,p=9,P=999998,Q=1,C=1,q=1\e\\\e_Ga=d,d=i,i=1,p=9,q=2\e\\\e[16t' || return 0
  [[ $REPLY =~ \[6\;0*([1-9][0-9]*)\;0*([1-9][0-9]*)t$ ]] || return 0
  bgch=${BASH_REMATCH[1]} bgcw=${BASH_REMATCH[2]}
  [[ $REPLY != *$'\e_G'*';E'* ]] || bgrel=1
  (( ! fs || bgch * 10 >= fs * 20 )) || sc=1
  (( bgrel )) || return 0
  bgpad="$(( l * sc )) $(( r * sc )) $(( t * sc )) $(( b * sc )) $bal"
  bgmx=$(( ((l > r ? l : r) * sc + bgcw - 1) / bgcw + 1 ))
  bgmy=$(( ((bal == 1 ? t + b : t > b ? t : b) * sc + bgch - 1) / bgch + 1 ))
}

__tt_bg_crop() {
  __tt_bg_send "$1"
  REPLY="$REPLY $4"
}
