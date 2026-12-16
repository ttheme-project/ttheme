#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

cd ${${(%):-%x}:A:h:h}

local base=$1 task
shift
local -a tasks=() args=() reached=() line=()
while (( $# )) && [[ $1 != -- ]]; do
  tasks+=($1)
  shift
done
[[ $1 == -- ]] && { shift; args=($@) }

reached=(${(f)"$(bun tests/reach.ts $base $tasks)"})
if (( ! $#reached )); then
  print "selection: nothing this pull request changes is among the sources of ${(j:, :)tasks}, so they wait for the merge queue's full run"
  return 0
fi
for task in $reached; do
  line+=(::: $task)
done
mise run --continue-on-error --output summary ${line[2,-1]} $args
