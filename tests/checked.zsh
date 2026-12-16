#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

cd ${${(%):-%x}:A:h:h}

local stamp=$(git rev-parse --git-path ttheme-checked)

snapshot() {
  local index=$(mktemp)
  cp -- $(git rev-parse --git-path index) $index
  GIT_INDEX_FILE=$index git add -A
  GIT_INDEX_FILE=$index git write-tree
  rm -f -- $index
}

listed() {
  (( $# )) || return 0
  print -rl -- "  "${^@[1,8]}
  (( $# <= 8 )) || print -r -- "  … and $(( $# - 8 )) more"
}

push() {
  local checked="" ref sha remote base tree now
  local -a lane=(${(f)"$(<tests/lane)"}) changed outside differ rest
  [[ -r $stamp ]] && checked=$(<$stamp)
  while read -r ref sha remote base; do
    [[ -n ${sha//0} ]] || continue
    if [[ $remote != refs/heads/main && $sha != $(git rev-parse HEAD) ]]; then
      print -u2 "pre-push: ${remote#refs/heads/} is not checked out here, so its pull request's ci checks it"
      continue
    fi
    tree=$(git rev-parse "$sha^{tree}")
    if [[ $tree == "$checked" ]]; then
      print -u2 "pre-push: mise run ci passed on this tree"
      continue
    fi
    if [[ -n $checked && $(git log -1 --format=%s $sha) == 'release: '* && $(git rev-parse -q --verify "$sha^^{tree}") == "$checked" ]]; then
      changed=(${(f)"$(git diff --name-only "$sha^" $sha)"})
      rest=(${changed:#(package.json|CHANGELOG.md)})
      if (( ! $#rest )); then
        print -u2 "pre-push: a release commit over the tree mise run ci passed"
        continue
      fi
    fi
    if [[ $remote == refs/heads/main && -n ${base//0} ]] && ! git merge-base --is-ancestor $base $sha 2>/dev/null; then
      print -u2 "pre-push: refused — main has commits this push lacks: git fetch, rebase onto origin/main and push again"
      return 1
    fi
    [[ -n ${base//0} ]] || base=$(git merge-base origin/main $sha 2>/dev/null || git hash-object -t tree /dev/null)
    outside=(${(f)"$(git diff --no-renames --name-only $base $sha -- $lane)"})
    if (( $#outside )) && [[ -n $checked ]] && differ=(${(f)"$(git diff --no-renames --name-only $checked $sha -- $lane 2>/dev/null)"}) && (( ! $#differ )); then
      outside=()
    fi
    now=$(snapshot)
    if [[ $now != $tree ]]; then
      print -u2 "pre-push: refused — the working tree differs from the commit this push sends, and the check runs on the working tree:"
      listed ${(f)"$(git diff --name-only $tree $now)"} >&2
      print -u2 "commit or stash what differs and push again"
      return 1
    fi
    if (( $#outside )); then
      print -u2 "pre-push: mise run ci has not passed on this tree, which changes more than site/, docs/, Markdown and the instruction files, so it runs now, as ci would:"
      listed $outside >&2
      if gate >&2; then
        [[ -r $stamp ]] && checked=$(<$stamp)
        continue
      fi
      print -u2 "pre-push: refused — mise run ci failed above: fix what it names, commit and push again"
      return 1
    fi
    print -u2 "pre-push: this push changes only site/, docs/, Markdown and the instruction files, so mise run ci:site checks it in place of ci…"
    if mise run --output summary ci:site >&2; then
      print -u2 "pre-push: mise run ci:site passed"
    else
      print -u2 "pre-push: refused — mise run ci:site failed above: fix what it names, commit and push again"
      return 1
    fi
  done
}

gate() {
  local before=$(snapshot)
  local -x TTHEME_WORKERS=$(( $(getconf _NPROCESSORS_ONLN) / 4 ))
  (( TTHEME_WORKERS )) || TTHEME_WORKERS=1
  if ! mise run --output summary check ::: lint ::: fmt || ! mise run --output summary ci:build || ! mise run --output summary --continue-on-error ci:all; then
    print -u2 "ci failed: fix the tasks named above and run mise run ci again; only what failed and what the fix touches runs. mise tasks log <task> prints a task's whole output"
    return 1
  fi
  if [[ $(snapshot) == $before ]]; then
    print -r -- $before > $stamp
  else
    print "ci passed, but the tree changed while it ran, so mise run release checks it again"
  fi
}

case $1 in
  ci)
    gate
    ;;
  clean)
    [[ $(snapshot) == $(git rev-parse 'HEAD^{tree}') ]] && return 0
    print -u2 "release: the working tree differs from HEAD — commit or stash first"
    return 1
    ;;
  fresh)
    [[ -r $stamp && $(<$stamp) == $(git rev-parse 'HEAD^{tree}') ]]
    ;;
  push)
    push
    ;;
  *)
    print -u2 "usage: checked.zsh ci|clean|fresh|push"
    return 1
    ;;
esac
