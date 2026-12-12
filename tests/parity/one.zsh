#!/usr/bin/env zsh
emulate -L zsh
zmodload zsh/system

local lock=/tmp/ttheme-parity-$UID.lock fd who=""
: >> $lock
if ! zsystem flock -t 0 -f fd $lock 2>/dev/null; then
  [[ -r $lock.who ]] && who=$(<$lock.who)
  print -u2 "parity: waiting for the walk already running (${who:-another checkout}) to end, one at a time on this machine…"
  zsystem flock -f fd $lock || return 1
fi
print -r -- "${PWD:t}, pid $$" >| $lock.who
"$@"
