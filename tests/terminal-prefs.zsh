#!/usr/bin/env zsh
emulate -L zsh
setopt err_return

local domain=${2:-com.apple.Terminal} key
local backup=${TMPDIR%/}/ttheme-terminal-prefs${2:+.$2}.plist
local -a keep now

case $1 in
  save)
    [[ -e $backup ]] || defaults export $domain $backup
    ;;
  restore)
    [[ -e $backup ]] || return 0
    defaults import $domain $backup
    keep=(${${(M)${(f)"$(plutil -p $backup)"}:#  \"*}%%\" =>*})
    now=(${${(M)${(f)"$(defaults export $domain - | plutil -p -)"}:#  \"*}%%\" =>*})
    for key in ${now:|keep}; do
      defaults delete $domain "${key#  \"}" 2>/dev/null || :
    done
    rm -f -- $backup
    ;;
  *)
    print -u2 "usage: terminal-prefs.zsh save|restore [domain]"
    return 1
    ;;
esac
