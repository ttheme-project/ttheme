#!/usr/bin/env bash
set -o pipefail
made=$(TZ=UTC git log -1 --format=%cd --date=format-local:%Y-%m-%dT%H:%M:%SZ HEAD) || exit 1
runs=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=100" | jq -r --arg made "$made" '.workflow_runs[] | select(.updated_at < $made) | "\(.head_sha) \(.id)"') || exit 1
for sha in $(git log --first-parent --format=%H -n 200 HEAD); do
  id=$(awk -v sha="$sha" '$1 == sha { print $2; exit }' <<< "$runs")
  [ -n "$id" ] || continue
  artifact=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$id/artifacts" --jq '.artifacts[] | select(.name == "times" and (.expired | not)) | .id') || exit 1
  if [ -z "$artifact" ]; then
    echo "times: the push run of main's $sha, the newest behind HEAD, left no times, so everything weighs the same"
    exit 0
  fi
  gh run download "$id" -R "$GITHUB_REPOSITORY" -n times -D "$HOME/times" || exit 1
  echo "times: main's at $sha, from run $id"
  exit 0
done
echo "times: no push to main finished before $made for an ancestor of HEAD, so everything weighs the same"
