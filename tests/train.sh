#!/bin/sh
last=$(git for-each-ref 'refs/tags/v*' --sort=-creatordate --format='%(creatordate:unix) %(contents:subject)' | grep -v -e ' hotfix$' -e ' canary$' | head -1 | cut -d' ' -f1)
[ -n "$last" ] || exit 0
now=$(date +%s)
echo $(((now - last) / 86400))
[ $((now - last)) -ge $((6 * 86400)) ]
