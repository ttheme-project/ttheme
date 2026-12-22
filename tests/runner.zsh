#!/usr/bin/env zsh
emulate -L zsh

local label=blacksmith-4vcpu-ubuntu-2604 repo=ttheme-project/ttheme cap=2700 now used

(( $+commands[gh] && $+commands[blacksmith] && $+commands[jq] )) || exit 0
now=$(gh variable list -R $repo --json name,value --jq '.[] | select(.name == "CI_RUNNER") | .value' 2>/dev/null) || exit 0
[[ -z $now || $now == $label ]] || exit 0

used=$(BLACKSMITH_DISABLE_AUTO_UPDATE=1 blacksmith usage --org ttheme-project --start-time $(date -u +%Y-%m-01T00:00:00Z) --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) 2>/dev/null |
  jq -r '(.summary // .).billing_minutes / 2 | ceil' 2>/dev/null)

if [[ $used == <-> ]] && (( used < cap )); then
  [[ $now == $label ]] || gh variable set CI_RUNNER -R $repo --body $label >/dev/null 2>&1
  print -u2 "runner: the merge queue checks on Blacksmith, with $used of its 3000 free minutes used this month"
else
  [[ -z $now ]] || gh variable delete CI_RUNNER -R $repo >/dev/null 2>&1
  print -u2 "runner: the merge queue checks on GitHub's runners: ${used:-an unknown number} of Blacksmith's 3000 free minutes used this month"
fi
exit 0
