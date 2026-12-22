#!/usr/bin/env bash
set -o pipefail
made=$(TZ=UTC git log -1 --format=%cd --date=format-local:%Y-%m-%dT%H:%M:%SZ HEAD) || exit 1
left=$(gh api "repos/$GITHUB_REPOSITORY/actions/artifacts?name=times&per_page=100" | jq -r --arg made "$made" '.artifacts[] | select((.expired | not) and .created_at < $made and .workflow_run.head_branch == "main") | "\(.workflow_run.head_sha) \(.workflow_run.id)"') || exit 1
for sha in $(git log --first-parent --format=%H -n 200 HEAD); do
  id=$(awk -v sha="$sha" '$1 == sha { print $2; exit }' <<< "$left")
  [ -n "$id" ] || continue
  gh run download "$id" -R "$GITHUB_REPOSITORY" -n times -D "$HOME/times" || exit 1
  echo "times: main's at $sha, from run $id"
  exit 0
done
echo "times: no push to main left times before $made for an ancestor of HEAD, so everything weighs the same"
