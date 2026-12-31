TTHEME_DATA=${BASH_SOURCE[0]%/*}

if declare -F __tt_rehook > /dev/null; then
  __tt_rehook
elif [[ $OSTYPE == linux* ]] && (( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] >= 501 )); then
  if shopt -q expand_aliases; then
    shopt -u expand_aliases
    source "$TTHEME_DATA/current/ttheme.bash"
    shopt -s expand_aliases
  else
    source "$TTHEME_DATA/current/ttheme.bash"
  fi
else
  ttheme() {
    zsh -c 'source "${XDG_DATA_HOME:-$HOME/.local/share}/ttheme/ttheme.zsh" && ttheme "$@"' ttheme "$@"
  }
fi
