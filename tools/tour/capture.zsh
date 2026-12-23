#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail no_equals

if ! command -v tmux > /dev/null 2>&1; then
  print -u2 "site:tour needs tmux"
  exit 1
fi

typeset -g ROOT=${${(%):-%x}:A:h:h:h}
typeset -g HERE=$ROOT/tools/tour
typeset -g HOME_DIR OUT_DIR
typeset -ga OFFICIAL=(ttheme-project@ttheme/vocaloid/hatsune-miku ttheme-project@ttheme/pukey-goddess-shot-trick/femme-soule
  ttheme-project@ttheme/evangelion/souryuu-asuka-langley ttheme-project@ttheme/lucky-star/izumi-konata
  ttheme-project@ttheme/touhou-project/hakurei-reimu ttheme-project@ttheme/touhou-project/kochiya-sanae)
typeset -ga FETCHED=(kecan0406@bemani/pop-n-music/usanuko)
typeset -ga TABS=(hatsune-miku femme-soule usanuko)
typeset -ga OPEN=(Enter 2xDown Enter 2xDown Enter 2xDown Enter 2xDown Enter 3xDown Enter Down)
typeset -g PROXY=http://127.0.0.1:9

base_env() {
  reply=(PATH=$PATH HOME=$HOME_DIR XDG_CONFIG_HOME=$HOME_DIR TTHEME_AUTO_UPDATE=off TTHEME_MARKETPLACE_LOOKUP=off
    HTTPS_PROXY=$PROXY HTTP_PROXY=$PROXY ZDOTDIR=$HOME_DIR GHOSTTY_RESOURCES_DIR=x)
}

ttheme_quiet() {
  base_env
  env -i $reply node $ROOT/bin/ttheme.js "$@" < /dev/null > /dev/null 2>&1 || true
}

ttheme_online() {
  base_env
  env -i ${reply:#HTTP*_PROXY=*} node $ROOT/bin/ttheme.js "$@" < /dev/null > /dev/null || {
    print -u2 "site:tour could not run ttheme $*"
    return 1
  }
}

in_home() {
  env HOME=$HOME_DIR XDG_CONFIG_HOME=$HOME_DIR XDG_DATA_HOME=$HOME_DIR/.local/share XDG_STATE_HOME=$HOME_DIR/.local/state \
    XDG_CACHE_HOME=$HOME_DIR/.cache "$@"
}

settle() {
  local before='' after='' i
  for i in {1..60}; do
    after=$(tmux -L $SOCKET capture-pane -p 2>/dev/null) || return 0
    [[ -n ${after//[[:space:]]/} && $after == $before ]] && return 0
    before=$after
    sleep 0.15
  done
}

await() {
  local i
  for i in {1..120}; do
    tmux -L $SOCKET capture-pane -p 2>/dev/null | grep -qF -- "$1" && return 0
    sleep 0.1
  done
  print -u2 "  $1 never showed"
  return 1
}

press() {
  case $1 in
    '='*)
      tmux -L $SOCKET capture-pane -e -p -N > $OUT_DIR/${1#=}@$COLS.ansi
      return
      ;;
    '~'*) await "${1#'~'}" ;;
    '$'*) tmux -L $SOCKET send-keys -l -- "${1#'$'}" && tmux -L $SOCKET send-keys Enter ;;
    ':'*) tmux -L $SOCKET send-keys -l -- "${1#:}" ;;
    <->x*) tmux -L $SOCKET send-keys -N ${1%%x*} -- "${1#*x}" ;;
    S-Enter) tmux -L $SOCKET send-keys -- $'\e[13;2u' ;;
    *) tmux -L $SOCKET send-keys -- "$1" ;;
  esac
  settle
}

scene() {
  local COLS=100 SOCKET=ttheme-tour-$$-$1 key
  shift
  local -a as=(-u GHOSTTY_RESOURCES_DIR -u KITTY_WINDOW_ID -u WEZTERM_PANE -u ALACRITTY_WINDOW_ID -u ITERM_SESSION_ID -u NO_COLOR)
  local -a envs=(HOME=$HOME_DIR XDG_CONFIG_HOME=$HOME_DIR XDG_DATA_HOME=$HOME_DIR/.local/share
    XDG_STATE_HOME=$HOME_DIR/.local/state XDG_CACHE_HOME=$HOME_DIR/.cache ZDOTDIR=$HOME_DIR COLORTERM=truecolor TTHEME_FORCE=1
    TTHEME_GROUP=work TTHEME_SORT=cast TTHEME_ANNOUNCE=0 TTHEME_MARKETPLACE_LOOKUP=off TTHEME_AUTO_UPDATE=off
    TTHEME_KEYS=text HTTPS_PROXY=$PROXY HTTP_PROXY=$PROXY)
  while [[ $1 == -* ]]; do
    case $1 in
      -p) as+=(-u TMUX) envs+=(KITTY_WINDOW_ID=1) ;;
      -r) envs+=(NODE_OPTIONS=--import=$HERE/github.mjs TTHEME_TOUR_REPO=$HOME_DIR/pastel.tgz) ;;
      -w) COLS=$2 && shift ;;
    esac
    shift
  done
  {
    env -u TERM_PROGRAM -u TERM_PROGRAM_VERSION -u TMUX \
      tmux -L $SOCKET new-session -d -x $COLS -y 26 "env $as $envs zsh -d -i"
    settle
    for key in "$@"; do
      press "$key"
    done
  } always {
    tmux -L $SOCKET kill-server 2>/dev/null || true
  }
}

together() {
  local -a jobs=()
  local one failed=0
  for one in "$@"; do
    ${=one} &
    jobs+=($!)
  done
  for one in $jobs; do
    wait $one || failed=1
  done
  return $failed
}

make_home() {
  HOME_DIR=$(mktemp -d)
  ttheme_quiet init --yes
  perl -pi -e 's/^: \$\{TTHEME_MODE:=system\}$/: \$\{TTHEME_MODE:=dark\}/' $HOME_DIR/ttheme/config.zsh
  cat $HERE/shell.zsh >> $HOME_DIR/.zshrc
  mkdir -p $HOME_DIR/.cache/ttheme $HOME_DIR/work/api/.git $HOME_DIR/blog
  cp $ROOT/site/commons.json $HOME_DIR/.cache/ttheme/commons.json
  in_home bun $HERE/pastel.ts $HOME_DIR/ttheme-pastel
  tar czf $HOME_DIR/pastel.tgz -C $HOME_DIR ttheme-pastel
  ttheme_quiet add $OFFICIAL
  ttheme_online add $FETCHED
  in_home bun $HERE/pictures.ts $OFFICIAL $FETCHED
  ttheme_quiet sync
  print -l '~/work/api/**  ttheme-project@ttheme/lucky-star/izumi-konata' \
    '~/blog/**  ttheme-project@ttheme/touhou-project/hakurei-reimu' \
    'ssh:nas  ttheme-project@ttheme/touhou-project/kochiya-sanae' > $HOME_DIR/ttheme/pins
  scene setup '$ttheme preset work' y '$ttheme default souryuu-asuka-langley' '$ttheme preset stream' y \
    '$ttheme default femme-soule' '$ttheme preset default'
}

shell_scenes() {
  local tab
  scene shell '$git status -sb' '$ls -F' :ttheme =shell
  scene check '$ttheme check hatsune-miku' '~Passes every' =check
  for tab in $TABS; do
    scene use "\$ttheme use $tab" '$git status -sb' '$ls -F' =use-$tab
  done
}

list_scene() {
  scene list-$1 -p -w $1 '$ttheme' $OPEN =pv-hatsune-miku 2xUp =pv-kochiya-sanae Up =pv-hakurei-reimu 2xUp =pv-usanuko \
    2xUp =pv-izumi-konata 2xUp =pv-souryuu-asuka-langley 2xUp =pv-femme-soule
}

picture_scene() {
  local at
  local -a dial=(=pic-hatsune-miku)
  for at in {1..20}; do
    dial+=(2xRight =pic-hatsune-miku-$at)
  done
  scene picture-$1 -p -w $1 '$ttheme' $OPEN Enter '~Opacity' 6xDown 14xLeft $dial
}

share_scene() {
  scene share-$1 -w $1 '$ttheme use souryuu-asuka-langley' '$clear' '$ttheme share' '~Share how' =share-how \
    Enter '~◆ Palettes' Enter '~Show it off' =share-out
}

market_scene() {
  scene market -r -w $1 '$ttheme marketplace add alice/ttheme-pastel' '~once a day' y '~Browse tab' =market
}

story_scenes() {
  scene pin -p '$cd work' '$ttheme use usanuko' '$clear' '$ttheme pin' S-Enter =pin-below Left =pin-here Right Enter \
    '$cd api' '$ttheme pins' =pins
  scene pins -w 49 '$cd work' '$clear' '$cd api' '$ttheme pins' =pins
  scene config -p '$ttheme use izumi-konata' '$clear' '$ttheme' M-c =config-default Right =config-stream Right \
    =config-work Enter =preset
  market_scene 49
  ttheme_quiet marketplace remove alice@pastel
  market_scene 77
  scene browse -p '$ttheme use kochiya-sanae' '$clear' '$ttheme' Tab Down =browse
  scene browse -p -w 48 '$ttheme use kochiya-sanae' '$clear' '$ttheme' Tab Down Right =browse
}

{
  OUT_DIR=$(mktemp -d)
  make_home
  together shell_scenes 'list_scene 100' 'list_scene 48' 'picture_scene 100' 'picture_scene 48' 'share_scene 72' \
    'share_scene 48' story_scenes
  in_home bun $HERE/frames.ts $OUT_DIR $ROOT/site/tour.json
} always {
  [[ -n $HOME_DIR ]] && rm -rf $HOME_DIR
  [[ -n $OUT_DIR ]] && rm -rf $OUT_DIR
}
