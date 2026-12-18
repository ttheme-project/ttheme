#!/bin/zsh -f

config=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme
preset=${XDG_STATE_HOME:-$HOME/.local/state}/ttheme/preset
[[ -r $preset ]] && preset=$(<$preset) || preset=
[[ $preset =~ '^[a-z0-9][a-z0-9_-]{0,31}$' && $preset != default && -d $config/presets/$preset ]] && config+=/presets/$preset
[[ -r $config/config.zsh ]] && source $config/config.zsh

if [[ ${TTHEME_TAB_PALETTE:-off} != off ]]; then
  source ${0:a:h}/ttheme.zsh
  if [[ -n $TTHEME_STARTUP ]]; then
    __tt_next
    __tt_apply "$REPLY"
    export TTHEME_SPEC=$REPLY
  fi
fi

exec ${SHELL:-/bin/zsh} -l
