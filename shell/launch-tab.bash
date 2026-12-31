#!/usr/bin/env bash

config=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme
preset=''
read -r preset 2> /dev/null < "${XDG_STATE_HOME:-$HOME/.local/state}/ttheme/preset"
[[ $preset =~ ^[a-z0-9][a-z0-9_-]{0,31}$ && $preset != default && -d $config/presets/$preset ]] && config+=/presets/$preset
[[ -r $config/config.zsh ]] && source "$config/config.zsh"

if [[ ${TTHEME_TAB_PALETTE:-off} != off ]]; then
  source "${BASH_SOURCE[0]%/*}/ttheme.bash"
  if [[ -n ${TTHEME_STARTUP-} ]]; then
    __tt_calm __tt_next
    __tt_calm __tt_apply "$REPLY"
    export TTHEME_SPEC=$REPLY
  fi
fi

shell=${SHELL:-/bin/bash}
[[ ${shell##*/} == bash ]] || set --
exec "$shell" "$@"
