__tt_release_seen() {
  local REPLY raw key value
  local -A held=()
  reply=(0 '' 0 0 0 0 '' '')
  __tt_read "$1" || return 1
  raw=$REPLY
  for key in checked told trying failed since; do
    value=${raw#*"\"$key\":"}
    [[ $value != "$raw" ]] || value=''
    value=${value%%[^0-9]*}
    held[$key]=${value:-0}
  done
  for key in latest from noted; do
    value=${raw#*"\"$key\":\""}
    [[ $value != "$raw" ]] || value=''
    value=${value%%\"*}
    __tt_versioned "$value" || value=''
    held[$key]=$value
  done
  value=${held[latest]}
  [[ $value == *-canary.* && $TTHEME_VERSION != *-canary.* || $value != *-canary.* && $TTHEME_VERSION == *-canary.* ]] && held[latest]=''
  reply=("${held[checked]}" "${held[latest]}" "${held[told]}" "${held[trying]}" "${held[failed]}" "${held[since]}" "${held[from]}" "${held[noted]}")
}

__tt_release_put() {
  local json="{\"checked\":$1"
  [[ -z $2 ]] || json+=",\"latest\":\"$2\""
  (( ! $3 )) || json+=",\"told\":$3"
  (( ! $4 )) || json+=",\"trying\":$4"
  (( ! $5 )) || json+=",\"failed\":$5"
  (( ! $6 )) || json+=",\"since\":$6"
  [[ -z $7 ]] || json+=",\"from\":\"$7\""
  [[ -z $8 ]] || json+=",\"noted\":\"$8\""
  json+="}"
  __tt_put "$TTHEME_STATE_DIR/release.json" "$json"
}

__tt_newer() {
  local IFS=.
  local -a a=(${1%%-*}) b=(${2%%-*})
  local -i p=2147483647 q=2147483647
  [[ $1 != *-canary.+([0-9]) ]] || p=${1##*.}
  [[ $2 != *-canary.+([0-9]) ]] || q=${2##*.}
  (( a[0] > b[0] || ( a[0] == b[0] && ( a[1] > b[1] || ( a[1] == b[1] && ( a[2] > b[2] || ( a[2] == b[2] && p > q ) ) ) ) ) ))
}

__tt_release_tty() { [[ -t 2 ]]; }

__tt_release_next() {
  local -i told=$3
  (( $4 && $4 + 172800000 > told + 86400000 )) && told=$(( $4 + 172800000 - 86400000 ))
  TTHEME_RELEASE_NEXT=$(( $1 / 1000 + 86400 ))
  [[ -n $2 ]] && __tt_newer "$2" "$TTHEME_VERSION" && (( told / 1000 + 86400 < TTHEME_RELEASE_NEXT )) && TTHEME_RELEASE_NEXT=$(( told / 1000 + 86400 ))
  return 0
}

__tt_release_spawn() { ( __tt_cli latest < /dev/null > /dev/null 2>&1 & ); }

__tt_release() {
  __tt_release_tty && __tt_active || return 0
  local -a reply
  local REPLY file=$TTHEME_STATE_DIR/release.json at lock latest='' spawn=0 tell=0 hub=${1-} format=$TTHEME_OUTDATED behind=''
  if [[ -z $hub && -n ${TTHEME_BEHIND-} && -n $TTHEME_LAYER ]]; then
    __tt_current
    [[ -z $REPLY || $REPLY == "$TTHEME_LAYER" ]] || behind=1
  fi
  [[ $TTHEME_AUTO_UPDATE != off && ${CI:-false} == false ]] || return 0
  local -i checked told trying failed since period=86400 now=$(( EPOCHSECONDS * 1000 ))
  [[ $hub != hub ]] || period=3600
  __tt_read "$file"
  at=$REPLY
  [[ -z $hub && $at == "$TTHEME_RELEASE_AT" ]] && (( EPOCHSECONDS < TTHEME_RELEASE_NEXT )) && return 0
  __tt_release_seen "$file"
  checked=${reply[0]} latest=${reply[1]} told=${reply[2]} trying=${reply[3]} failed=${reply[4]} since=${reply[5]}
  TTHEME_RELEASE_AT=$at
  __tt_release_next "$checked" "$latest" "$told" "$since"
  (( EPOCHSECONDS >= checked / 1000 + period && EPOCHSECONDS >= failed / 1000 + 3600 )) && spawn=1
  [[ -z $hub && -z $behind && -n $latest ]] && __tt_newer "$latest" "$TTHEME_VERSION" && __tt_release_stuck "$now" "$told" "$since" && tell=1
  (( spawn || tell )) || return 0
  [[ -d $TTHEME_STATE_DIR ]] || mkdir -p "$TTHEME_STATE_DIR" 2> /dev/null
  { exec {lock}>> "$TTHEME_STATE_DIR/release.lock"; } 2> /dev/null || return 0
  __tt_lock "$lock" 0 || { exec {lock}>&-; return 0; }
  spawn=0 tell=0
  __tt_release_seen "$file"
  checked=${reply[0]} latest=${reply[1]} told=${reply[2]} trying=${reply[3]} failed=${reply[4]} since=${reply[5]}
  (( EPOCHSECONDS >= checked / 1000 + period && EPOCHSECONDS >= failed / 1000 + 3600 )) && spawn=1 checked=$now trying=$now
  [[ -z $hub && -z $behind && -n $latest ]] && __tt_newer "$latest" "$TTHEME_VERSION" && __tt_release_stuck "$now" "$told" "$since" && tell=1 told=$now
  __tt_release_next "$checked" "$latest" "$told" "$since"
  (( spawn || tell )) && __tt_release_put "$checked" "$latest" "$told" "$trying" "$failed" "$since" "${reply[6]}" "${reply[7]}"
  __tt_read "$file"
  TTHEME_RELEASE_AT=$REPLY
  exec {lock}>&-
  (( ! spawn )) || __tt_release_spawn
  [[ -t 2 && -z ${NO_COLOR-} && $TERM != dumb && -n $TTHEME_OUTDATED_COLOR ]] && format=$TTHEME_OUTDATED_COLOR
  (( tell )) && [[ -n $format ]] && printf "$format\n" "$latest" "$TTHEME_VERSION" >&2
  return 0
}

__tt_release_notes() {
  local IFS=$' \t\n' url=$TTHEME_RELEASES format=$TTHEME_UPDATED lock
  local -a reply a b
  __tt_release_seen "$TTHEME_STATE_DIR/release.json"
  [[ -n ${reply[6]} && ${reply[7]} != "$TTHEME_VERSION" ]] && __tt_newer "$TTHEME_VERSION" "${reply[6]}" || return 0
  IFS=.
  a=(${reply[6]%%-*}) b=($TTHEME_VERSION)
  IFS=$' \t\n'
  [[ $TTHEME_VERSION == +([0-9]).+([0-9]).+([0-9]) ]] && (( a[0] == b[0] && a[1] == b[1] && b[2] - a[2] == 1 )) && url+=/tag/v$TTHEME_VERSION
  [[ -t 1 && -z ${NO_COLOR-} && $TERM != dumb && -n $TTHEME_UPDATED_COLOR ]] && format=$TTHEME_UPDATED_COLOR
  [[ -z $format ]] || printf "$format\n" "$TTHEME_VERSION" "$url"
  { exec {lock}>> "$TTHEME_STATE_DIR/release.lock"; } 2> /dev/null || return 0
  if __tt_lock "$lock" 1; then
    __tt_release_seen "$TTHEME_STATE_DIR/release.json"
    __tt_release_put "${reply[0]}" "${reply[1]}" "${reply[2]}" "${reply[3]}" "${reply[4]}" "${reply[5]}" "${reply[6]}" "$TTHEME_VERSION"
  fi
  exec {lock}>&-
  return 0
}

__tt_release_stuck() { (( $1 - $2 >= 86400000 && $3 && $1 - $3 >= 172800000 )); }
