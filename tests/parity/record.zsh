#!/usr/bin/env zsh
emulate -L zsh

cd ${0:A:h:h:h}
local dir=$(mktemp -d)
trap 'rm -rf -- $dir' EXIT
PT_RECORD_ARGS="$*" bun test --coverage --coverage-reporter=lcov --coverage-dir=$dir ./tests/parity/cover.ts
local walked=$?
bun tests/parity/affected.ts harness $dir/lcov.info --base $PWD || return 1
return $walked
