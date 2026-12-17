#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

cd ${${(%):-%x}:A:h:h}

local -a areas=(core store pictures terminals tui cli shell site docs builtin schemas skills tests ci agents)
local -a bad
local hash subject area line

judge() {
  local hash=$1 subject=$2
  area=${subject%%: *}
  if [[ $subject != *': '* ]] || (( ! ${areas[(Ie)$area]} )); then
    bad+=("$hash ${subject[1,60]}: no area")
  elif (( ${#subject} > 72 )); then
    bad+=("$hash ${subject[1,60]}…: ${#subject} characters")
  elif [[ $subject == *. ]]; then
    bad+=("$hash $subject: a full stop")
  fi
  return 0
}

if (( $# )); then
  for line in "${(@f)$(<$1)}"; do
    [[ -z $line || $line == \#* ]] || { subject=$line; break }
  done
  [[ $subject == (Merge |fixup! |squash! |amend! )* || $subject == release:\ <->.<->.<-> ]] || judge message "$subject"
else
  git rev-parse --verify -q origin/main > /dev/null || return 0
  git log --no-merges --format='%h %ae %s' origin/main..HEAD | while read -r hash email subject; do
    [[ $email == 49699333+dependabot\[bot\]@users.noreply.github.com || $subject == release:\ <->.<->.<-> ]] || judge $hash "$subject"
  done
fi

(( $#bad )) || return 0
print -u2 -l -- $bad "A subject is <area>: <summary> in 72 characters at most, without a full stop, the area one of: ${(j:, :)areas} — where most of the change is: a folder under src/ by its name, shell/ site/ docs/ builtin/ schemas/ skills/ tests/ by theirs, ci for .github, .githooks and mise.toml, agents for the instruction files, docs for the other Markdown at the root"
return 1
