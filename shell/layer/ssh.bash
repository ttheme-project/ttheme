__tt_words() {
  local text=$1 word='' some='' mark=$'\1' i deep char
  local operator='^(&&|&>>|&>|&|\|\||\|&|\||;;&|;;|;&|;|\(|\)|<<<|<<-|<<|<&|<>|<|>>|>&|>\||>)'
  reply=()
  for (( i = 0; i < ${#text}; i++ )); do
    char=${text:i:1}
    case $char in
      [[:space:]])
        [[ -z $some ]] || reply+=("$word")
        word='' some=''
        [[ $char != $'\n' ]] || reply+=("$mark;") ;;
      \\)
        (( ++i ))
        word+=${text:i:1} some=1 ;;
      \')
        while (( ++i < ${#text} )) && [[ ${text:i:1} != \' ]]; do word+=${text:i:1}; done
        some=1 ;;
      \")
        while (( ++i < ${#text} )) && [[ ${text:i:1} != \" ]]; do
          [[ ${text:i:1} != \\ ]] || (( ++i ))
          word+=${text:i:1}
        done
        some=1 ;;
      [\&\|\;\(\)\<\>])
        if [[ $char == \( && $word == *\$ ]]; then
          deep=1 word+=$char
          while (( deep && ++i < ${#text} )); do
            char=${text:i:1} word+=$char
            [[ $char != \( ]] || (( ++deep ))
            [[ $char != \) ]] || (( --deep ))
          done
          continue
        fi
        if [[ $char == [\<\>] && $word == +([0-9]) ]]; then
          mark+=$word
        elif [[ -n $some ]]; then
          reply+=("$word")
        fi
        word='' some=''
        [[ ${text:i} =~ $operator ]]
        reply+=("$mark${BASH_REMATCH[1]}")
        mark=$'\1'
        (( i += ${#BASH_REMATCH[1]} - 1 )) ;;
      *) word+=$char some=1 ;;
    esac
  done
  [[ -z $some ]] || reply+=("$word")
}

__tt_ssh_host() {
  local word host='' i=0 tty=0 ended=0
  local -a reply words
  __tt_words "$1"
  words=("${reply[@]}")
  while [[ ${words[i]-} == @([[:alpha:]_]*([[:alnum:]_])=*|command|exec) ]]; do (( ++i )); done
  if __tt_ssh_wrapped "${words[@]:i}"; then
    (( i += REPLY - 1 ))
  elif [[ ${words[i]-} != @(ssh|*/ssh) ]]; then
    return 1
  fi
  for (( ++i; i < ${#words[@]}; i++ )); do
    word=${words[i]}
    case $word in
      $'\1&&' | $'\1||' | $'\1;' | $'\1;;' | $'\1;&' | $'\1;;&') break ;;
      $'\0012>' | $'\0012>>' | $'\0012>|' | $'\0012>&') (( ++i )); continue ;;
      $'\1'*) return 1 ;;
    esac
    if (( ! ended )) && [[ $word == -?* ]]; then
      [[ $word != -- ]] || { ended=1; continue; }
      word=${word#-}
      while [[ -n $word ]]; do
        case $word in
          t*) (( ++tty )) ;;
          [fGNnsTVOQW]*) return 1 ;;
          [BbcDEeFIiJLlmoPpRSw]*)
            [[ -n ${word:1} ]] || (( ++i ))
            break ;;
        esac
        word=${word:1}
      done
      continue
    fi
    if [[ -n $host ]]; then
      (( tty )) || return 1
      break
    fi
    host=$word
  done
  if [[ $host == ssh://* ]]; then
    host=${host#ssh://}
    [[ $host != *:+([0-9]) ]] || host=${host%:*}
  fi
  host=${host##*@} host=${host#\[} host=${host%\]}
  REPLY=${host,,}
  [[ -n $REPLY ]]
}

__tt_ssh_rule() {
  local key name best=''
  name=${TTHEME_PINS["ssh:$1"]-} name=${name%:*}
  [[ -z ${TTHEME_PALETTE[${name:--}]-} ]] || { REPLY=ssh:$1; return 0; }
  for key in "${!TTHEME_PINS[@]}"; do
    name=${TTHEME_PINS[$key]%:*}
    [[ $key == ssh:*[*?]* && -n ${TTHEME_PALETTE[${name:--}]-} && $1 == ${key#ssh:} ]] || continue
    (( ${#key} <= ${#best} )) || best=$key
  done
  [[ -n $best ]] || return 1
  REPLY=$best
}

__tt_ssh_back() {
  local back=$TTHEME_SSH_BACK worn=$TTHEME_SSH_SPEC bare=$TTHEME_SSH_BARE
  TTHEME_SSH_BACK='' TTHEME_SSH_SPEC='' TTHEME_SSH_BARE=''
  [[ $TTHEME_SPEC == "$worn" && $back != "$worn" ]] || return 0
  __tt_look_back "$back" "$bare"
}

__tt_line() {
  local HISTTIMEFORMAT='' IFS=$'\n' line
  local -a command reply
  __tt_words "$1"
  command=("${reply[@]}")
  line=$(builtin history 1)
  line=${line#*[0-9][*[:space:]][[:space:]]}
  line=${line:0:1000}
  __tt_words "$line"
  REPLY=$1
  [[ "${reply[*]:0:${#command[@]}}" != "${command[*]}" ]] || REPLY=$line
}

__tt_ssh_worn() {
  local REPLY text=${1:0:1000} name
  (( ! TTHEME_TMUX )) && [[ -n $TTHEME_STARTUP && $text == *ssh* ]] && __tt_ssh_host "$text" || return 0
  if [[ ${2-} != whole ]]; then
    __tt_line "$text"
    __tt_ssh_host "$REPLY" || return 0
  fi
  __tt_ssh_rule "$REPLY" || return 0
  name=${TTHEME_PINS[$REPLY]}
  __tt_spec_of "$name"
  [[ -n ${TTHEME_LOOK[$name]-} ]] || name=${name%:*}
  __tt_look_keep TTHEME_SSH_BACK TTHEME_SSH_BARE
  TTHEME_SSH_SPEC=$REPLY
  [[ $TTHEME_SSH_SPEC == "$TTHEME_SPEC" ]] || __tt_wear "$TTHEME_SSH_SPEC" "$name"
  return 0
}

__tt_ran() {
  local first=$TTHEME_RAN
  TTHEME_RAN=2
  [[ $PWD == "$TTHEME_PWD" ]] || __tt_chpwd
  (( first == 1 )) || return 0
  [[ ${1%%[[:space:]]*} != ?(*/)tmux ]] || TTHEME_MUXED=1
  __tt_ssh_worn "$1"
}

__tt_debug() {
  [[ $TTHEME_RAN == 0 || $TTHEME_RAN == 2 && $PWD == "$TTHEME_PWD" || $BASH_COMMAND == @(__tt_|for TTHEME_ASIDE )* || ${PS0-} == *'${'[[:space:]\|]*"$BASH_COMMAND"*'}'* ]] || __tt_calm __tt_ran "$BASH_COMMAND"
  return "$1"
}

__tt_trap_add() {
  local IFS=$'\n' text
  local -a had=()
  text="${TTHEME_TRAPPED[*]}" text=${text#x} text=${text#$'\n'}
  [[ $text != *'__tt_debug '* ]] || return 0
  [[ -z $text || $text == 'trap -- - '* ]] || eval "had=(${text#trap -- })"
  if [[ -n ${had[0]-} ]]; then
    trap -- "${had[0]}"$'\n''__tt_debug "$?" "$_"' DEBUG
  else
    trap -- '__tt_debug 0 "$_"' DEBUG
  fi
}
