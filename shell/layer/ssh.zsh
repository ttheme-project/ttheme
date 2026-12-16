__tt_ssh_host() {
  setopt localoptions extendedglob
  local w o host=""
  local -a words=(${(z)1})
  local -i i=1 tty=0 ended=0
  while [[ ${words[i]} == ([[:alpha:]_][[:alnum:]_]#=*|command|exec|noglob|nocorrect|-) ]]; do (( ++i )); done
  if __tt_ssh_wrapped "${(@)words[i,-1]}"; then
    (( i += REPLY - 1 ))
  elif [[ ${${(Q)words[i]}:t} != ssh ]]; then
    return 1
  fi
  for (( ++i; i <= ${#words}; i++ )); do
    case ${words[i]} in
      ('&&'|'||'|';'|';;'|';&'|';|') break ;;
      ('2>'|'2>>'|'2>|'|'2>&') (( ++i )); continue ;;
      ('&'|'&!'|'&|'|'|'|'|&'|[0-9]#[\<\>]*|'&>'*) return 1 ;;
    esac
    w=${(Q)words[i]}
    if (( ! ended )) && [[ $w == -?* ]]; then
      [[ $w == -- ]] && { ended=1; continue }
      o=${w#-}
      while [[ -n $o ]]; do
        case ${o[1]} in
          (t) (( ++tty )) ;;
          ([fGNnsTVOQW]) return 1 ;;
          ([BbcDEeFIiJLlmoPpRSw]) [[ -n ${o[2,-1]} ]] || (( ++i )); break ;;
        esac
        o=${o[2,-1]}
      done
      continue
    fi
    if [[ -n $host ]]; then
      (( tty )) || return 1
      break
    fi
    host=$w
  done
  [[ $host == ssh://* ]] && host=${${host#ssh://}%:<->}
  REPLY=${(L)${${host##*@}#\[}%\]}
  [[ -n $REPLY ]]
}

__tt_ssh_rule() {
  local k best=""
  [[ -n ${TTHEME_PALETTE[${TTHEME_PINS[ssh:$1]%:*}]} ]] && { REPLY=ssh:$1; return 0 }
  for k in ${(k)TTHEME_PINS}; do
    [[ $k == ssh:*[*?]* && -n ${TTHEME_PALETTE[${TTHEME_PINS[$k]%:*}]} && $1 == ${~k#ssh:} ]] || continue
    (( ${#k} > ${#best} )) && best=$k
  done
  [[ -n $best ]] || return 1
  REPLY=$best
}

__tt_ssh_back() {
  local back=$TTHEME_SSH_BACK worn=$TTHEME_SSH_SPEC bare=$TTHEME_SSH_BARE
  TTHEME_SSH_BACK="" TTHEME_SSH_SPEC="" TTHEME_SSH_BARE=""
  [[ $TTHEME_SPEC == "$worn" && $back != "$worn" ]] || return 0
  __tt_look_back "$back" "$bare"
}

__tt_ran() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local REPLY name
  TTHEME_RAN=1
  [[ ${${(z)3}[1]:t} == tmux ]] && TTHEME_MUXED=1
  [[ -n $TTHEME_STARTUP ]] || return 0
  [[ $3 == *ssh* ]] && __tt_ssh_host "$3" && __tt_ssh_rule "$REPLY" || return 0
  name=$TTHEME_PINS[$REPLY]
  __tt_spec_of "$name"
  name=${${TTHEME_LOOK[$name]:+$name}:-${name%:*}}
  __tt_look_keep TTHEME_SSH_BACK TTHEME_SSH_BARE
  TTHEME_SSH_SPEC=$REPLY
  [[ $TTHEME_SSH_SPEC == "$TTHEME_SPEC" ]] || __tt_wear "$TTHEME_SSH_SPEC" "$name"
  return 0
}

__tt_unmux() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  (( TTHEME_MUXED )) || return 0
  __tt_pv_forget
  __tt_rewear force
  TTHEME_MUXED=0
}

__tt_blur() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  [[ -z ${TTHEME_TRACE-} ]] || __tt_mark focus.out
  TTHEME_FRONT=0
  __tt_blurred
  __tt_wake_due
}

__tt_line_init() {
  emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}
  local ahead
  integer quiet=0
  (( TTHEME_RECHECK )) && __tt_recheck
  (( TTHEME_RAN )) && __tt_mend
  ahead=$TTHEME_TYPED
  __tt_typed
  (( ! PENDING )) && [[ -z $ahead ]] && quiet=1
  (( TTHEME_FOCUS && quiet )) && __tt_focus_on
  (( TTHEME_APPEARANCE && (TTHEME_MODE_SYSTEM || TTHEME_APPEARANCE_RESETS) && quiet )) && __tt_appearance_on
  (( quiet )) && __tt_wake_due
  return 0
}

__tt_bind_appearance() {
  local k
  __tt_modes
  zle -N __tt_appearance_heard
  TTHEME_APPEARANCE=1
  __tt_appearance_resets && TTHEME_APPEARANCE_RESETS=1
  for k in emacs viins vicmd; do
    bindkey -M $k '^[[?997;1n' __tt_appearance_heard
    bindkey -M $k '^[[?997;2n' __tt_appearance_heard
  done
}

__tt_bind_focus() {
  local k
  zle -N __tt_focus
  zle -N __tt_blur
  TTHEME_FOCUS=1
  for k in emacs viins vicmd; do
    bindkey -M $k '^[[I' __tt_focus
    bindkey -M $k '^[[O' __tt_blur
  done
}
