__tt_release_seen() {
  local raw c l t y f s fr n
  reply=(0 "" 0 0 0 0 "" "")
  [[ -r $1 ]] || return 1
  raw=$(<$1) 2>/dev/null
  [[ $raw == *'"checked":'* ]] && c=${${raw#*'"checked":'}%%[^0-9]*}
  [[ $raw == *'"latest":"'* ]] && l=${${raw#*'"latest":"'}%%\"*}
  [[ $raw == *'"told":'* ]] && t=${${raw#*'"told":'}%%[^0-9]*}
  [[ $raw == *'"trying":'* ]] && y=${${raw#*'"trying":'}%%[^0-9]*}
  [[ $raw == *'"failed":'* ]] && f=${${raw#*'"failed":'}%%[^0-9]*}
  [[ $raw == *'"since":'* ]] && s=${${raw#*'"since":'}%%[^0-9]*}
  [[ $raw == *'"from":"'* ]] && fr=${${raw#*'"from":"'}%%\"*}
  [[ $raw == *'"noted":"'* ]] && n=${${raw#*'"noted":"'}%%\"*}
  [[ $c == <-> ]] || c=0
  [[ $t == <-> ]] || t=0
  [[ $y == <-> ]] || y=0
  [[ $f == <-> ]] || f=0
  [[ $s == <-> ]] || s=0
  [[ $l == <->.<->.<->(|-canary.<->) ]] || l=""
  [[ $l == *-canary.* && $TTHEME_VERSION != *-canary.* || $l != *-canary.* && $TTHEME_VERSION == *-canary.* ]] && l=""
  [[ $fr == <->.<->.<->(|-canary.<->) ]] || fr=""
  [[ $n == <->.<->.<->(|-canary.<->) ]] || n=""
  reply=($c "$l" $t $y $f $s "$fr" "$n")
}

__tt_release_put() {
  local json="{\"checked\":$1"
  [[ -n $2 ]] && json+=",\"latest\":\"$2\""
  (( $3 )) && json+=",\"told\":$3"
  (( $4 )) && json+=",\"trying\":$4"
  (( $5 )) && json+=",\"failed\":$5"
  (( $6 )) && json+=",\"since\":$6"
  [[ -n $7 ]] && json+=",\"from\":\"$7\""
  [[ -n $8 ]] && json+=",\"noted\":\"$8\""
  json+="}"
  __tt_put $TTHEME_STATE_DIR/release.json "$json"
}

__tt_newer() {
  local -a a=(${(s:.:)${1%%-*}}) b=(${(s:.:)${2%%-*}})
  integer p=2147483647 q=2147483647
  [[ $1 == *-canary.<-> ]] && p=${1##*.}
  [[ $2 == *-canary.<-> ]] && q=${2##*.}
  (( a[1] > b[1] || ( a[1] == b[1] && ( a[2] > b[2] || ( a[2] == b[2] && ( a[3] > b[3] || ( a[3] == b[3] && p > q ) ) ) ) ) ))
}

__tt_release_tty() { [[ -t 2 ]] }

__tt_release_next() {
  integer told=$3
  (( $4 && $4 + 172800000 > told + 86400000 )) && told=$(( $4 + 172800000 - 86400000 ))
  TTHEME_RELEASE_NEXT=$(( $1 / 1000 + 86400 ))
  [[ -n $2 ]] && __tt_newer $2 $TTHEME_VERSION && (( told / 1000 + 86400 < TTHEME_RELEASE_NEXT )) && TTHEME_RELEASE_NEXT=$(( told / 1000 + 86400 ))
  return 0
}

__tt_release_spawn() {
  __tt_cli latest </dev/null >/dev/null 2>&1 &!
}

__tt_release() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  __tt_release_tty && __tt_active || return 0
  local -a at=("") reply
  local f=$TTHEME_STATE_DIR/release.json fd latest="" spawn=0 tell=0 hub=$1 fmt=$TTHEME_OUTDATED REPLY behind=""
  if [[ -z $hub && -n $TTHEME_BEHIND && -n $TTHEME_LAYER ]]; then
    __tt_current
    [[ -n $REPLY && $REPLY != $TTHEME_LAYER ]] && behind=1
  fi
  [[ $TTHEME_AUTO_UPDATE == off || ${CI:-false} != false ]] && return 0
  (( $+EPOCHSECONDS )) || zmodload -F zsh/datetime p:EPOCHSECONDS 2>/dev/null
  integer checked told trying failed since period=86400 now=$(( EPOCHSECONDS * 1000 ))
  [[ $hub == hub ]] && period=3600
  zstat -F %s.%N -A at +mtime -- $f 2>/dev/null
  [[ -z $hub && $at[1] == "$TTHEME_RELEASE_AT" ]] && (( EPOCHSECONDS < TTHEME_RELEASE_NEXT )) && return 0
  __tt_release_seen $f
  checked=$reply[1] latest=$reply[2] told=$reply[3] trying=$reply[4] failed=$reply[5] since=$reply[6]
  TTHEME_RELEASE_AT=$at[1]
  __tt_release_next $checked "$latest" $told $since
  (( EPOCHSECONDS >= checked / 1000 + period && EPOCHSECONDS >= failed / 1000 + 3600 )) && spawn=1
  [[ -z $hub && -z $behind && -n $latest ]] && __tt_newer $latest $TTHEME_VERSION && __tt_release_stuck $now $told $since && tell=1
  (( spawn || tell )) || return 0
  zmodload -F zsh/system b:zsystem 2>/dev/null
  zmodload -F zsh/files b:zf_mkdir 2>/dev/null
  zf_mkdir -p $TTHEME_STATE_DIR 2>/dev/null
  [[ -e $TTHEME_STATE_DIR/release.lock ]] || { : >>| $TTHEME_STATE_DIR/release.lock } 2>/dev/null
  zsystem flock -t 0 -f fd $TTHEME_STATE_DIR/release.lock 2>/dev/null || return 0
  spawn=0 tell=0
  __tt_release_seen $f
  checked=$reply[1] latest=$reply[2] told=$reply[3] trying=$reply[4] failed=$reply[5] since=$reply[6]
  (( EPOCHSECONDS >= checked / 1000 + period && EPOCHSECONDS >= failed / 1000 + 3600 )) && spawn=1 checked=$now trying=$now
  [[ -z $hub && -z $behind && -n $latest ]] && __tt_newer $latest $TTHEME_VERSION && __tt_release_stuck $now $told $since && tell=1 told=$now
  __tt_release_next $checked "$latest" $told $since
  (( spawn || tell )) && __tt_release_put $checked "$latest" $told $trying $failed $since "$reply[7]" "$reply[8]"
  zstat -F %s.%N -A at +mtime -- $f 2>/dev/null
  TTHEME_RELEASE_AT=$at[1]
  zsystem flock -u $fd
  (( spawn )) && __tt_release_spawn
  [[ -t 2 && -z $NO_COLOR && $TERM != dumb && -n $TTHEME_OUTDATED_COLOR ]] && fmt=$TTHEME_OUTDATED_COLOR
  (( tell )) && [[ -n $fmt ]] && printf "$fmt\n" $latest $TTHEME_VERSION >&2
  return 0
}

__tt_release_notes() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local -a reply a b
  local url=$TTHEME_RELEASES fmt=$TTHEME_UPDATED fd
  __tt_release_seen $TTHEME_STATE_DIR/release.json
  [[ -n $reply[7] && $reply[8] != $TTHEME_VERSION ]] && __tt_newer $TTHEME_VERSION $reply[7] || return 0
  a=(${(s:.:)${reply[7]%%-*}}) b=(${(s:.:)TTHEME_VERSION})
  [[ $TTHEME_VERSION == <->.<->.<-> ]] && (( a[1] == b[1] && a[2] == b[2] && b[3] - a[3] == 1 )) && url+=/tag/v$TTHEME_VERSION
  [[ -t 1 && -z $NO_COLOR && $TERM != dumb && -n $TTHEME_UPDATED_COLOR ]] && fmt=$TTHEME_UPDATED_COLOR
  [[ -n $fmt ]] && printf "$fmt\n" $TTHEME_VERSION $url
  zmodload -F zsh/system b:zsystem 2>/dev/null
  [[ -e $TTHEME_STATE_DIR/release.lock ]] || { : >>| $TTHEME_STATE_DIR/release.lock } 2>/dev/null
  if zsystem flock -t 1 -f fd $TTHEME_STATE_DIR/release.lock 2>/dev/null; then
    __tt_release_seen $TTHEME_STATE_DIR/release.json
    __tt_release_put $reply[1] "$reply[2]" $reply[3] $reply[4] $reply[5] $reply[6] "$reply[7]" $TTHEME_VERSION
    zsystem flock -u $fd
  fi
  return 0
}

__tt_release_stuck() {
  (( $1 - $2 >= 86400000 && $3 && $1 - $3 >= 172800000 ))
}
