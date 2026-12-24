#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"

git diff --no-renames --name-only "$1" "$2" -- \
  ':(exclude)site/' \
  ':(exclude)docs/' \
  ':(exclude)tools/tour/' \
  ':(exclude).github/ISSUE_TEMPLATE/' \
  ':(exclude,glob)*.md' \
  ':(exclude,glob)**/AGENTS.md' \
  ':(exclude,glob).claude/rules/**/*.md' \
  ':(exclude,glob).agents/skills/**/*.md'
git diff --no-renames --name-only "$1" "$2" -- site/app/fonts site/package.json
