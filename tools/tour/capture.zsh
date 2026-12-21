#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail no_equals

if ! command -v tmux > /dev/null 2>&1; then
  print -u2 "site:tour needs tmux"
  exit 1
fi

typeset -g ROOT=${${(%):-%x}:A:h:h:h}
typeset -g HERE=$ROOT/tools/tour
typeset -g SOCKET=ttheme-tour-$$
typeset -g HOME_DIR OUT_DIR
typeset -ga OFFICIAL=(ttheme-project@ttheme/vocaloid/hatsune-miku ttheme-project@ttheme/pukey-goddess-shot-trick/femme-soule
  ttheme-project@ttheme/evangelion/souryuu-asuka-langley ttheme-project@ttheme/lucky-star/izumi-konata
  ttheme-project@ttheme/touhou-project/hakurei-reimu ttheme-project@ttheme/touhou-project/kochiya-sanae)
typeset -ga FETCHED=(kecan0406@bemani/pop-n-music/usanuko)
typeset -ga TABS=(hatsune-miku femme-soule usanuko)
typeset -ga WALK=(hatsune-miku vocaloid kochiya-sanae hakurei-reimu touhou-project usanuko pop-n-music izumi-konata
  lucky-star souryuu-asuka-langley evangelion femme-soule pukey-goddess-shot-trick)
typeset -ga OPEN=(Enter Down Down Enter Down Down Enter Down Down Enter Down Down Enter Down Down Down Enter Down)

base_env() {
  reply=(PATH=$PATH HOME=$HOME_DIR XDG_CONFIG_HOME=$HOME_DIR TTHEME_AUTO_UPDATE=off TTHEME_MARKETPLACE_LOOKUP=off
    HTTPS_PROXY=http://127.0.0.1:9 HTTP_PROXY=http://127.0.0.1:9 ZDOTDIR=$HOME_DIR GHOSTTY_RESOURCES_DIR=x)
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

scene() {
  local -a as=()
  if [[ $1 == -p ]]; then
    as=(-u TMUX KITTY_WINDOW_ID=1)
    shift
  fi
  local name=$1 cmd=$2 key
  shift 2
  local -a envs=(XDG_CONFIG_HOME=$HOME_DIR XDG_DATA_HOME=$HOME_DIR/.local/share XDG_STATE_HOME=$HOME_DIR/.local/state
    XDG_CACHE_HOME=$HOME_DIR/.cache HOME=$HOME_DIR TTHEME_FORCE=1 TTHEME_GROUP=work TTHEME_SORT=cast TTHEME_ANNOUNCE=0
    TTHEME_MARKETPLACE_LOOKUP=off TTHEME_AUTO_UPDATE=off TTHEME_KEYS=text HTTPS_PROXY=http://127.0.0.1:9 HTTP_PROXY=http://127.0.0.1:9)
  {
    tmux -L $SOCKET kill-server 2>/dev/null || true
    env -u TERM_PROGRAM -u TERM_PROGRAM_VERSION -u TMUX tmux -L $SOCKET new-session -d -x 100 -y 26 \
      "env -u GHOSTTY_RESOURCES_DIR -u KITTY_WINDOW_ID -u WEZTERM_PANE -u ALACRITTY_WINDOW_ID -u ITERM_SESSION_ID -u NO_COLOR $as $envs COLORTERM=truecolor zsh -f -c 'source $HOME_DIR/.local/share/ttheme/ttheme.zsh; cd ~; ${cmd}; sleep 120'"
    settle
    for key in "$@"; do
      if [[ $key == '='* ]]; then
        tmux -L $SOCKET capture-pane -e -p -N > $OUT_DIR/${key#=}.ansi
      elif [[ $key == '~'* ]]; then
        await "${key#'~'}"
        settle
      elif [[ $key == S-Enter ]]; then
        tmux -L $SOCKET send-keys -- $'\e[13;2u'
        settle
      else
        tmux -L $SOCKET send-keys -- "$key"
        settle
      fi
    done
  } always {
    tmux -L $SOCKET kill-server 2>/dev/null || true
  }
}

make_home() {
  HOME_DIR=$(mktemp -d)
  ttheme_quiet init --yes
  perl -pi -e 's/^: \$\{TTHEME_MODE:=system\}$/: \$\{TTHEME_MODE:=dark\}/' $HOME_DIR/ttheme/config.zsh
  mkdir -p $HOME_DIR/.cache/ttheme $HOME_DIR/work/api/.git $HOME_DIR/blog
  cp $ROOT/site/commons.json $HOME_DIR/.cache/ttheme/commons.json
  ttheme_quiet add $OFFICIAL
  ttheme_online add $FETCHED
  in_home bun $HERE/pictures.ts $OFFICIAL $FETCHED
  ttheme_quiet sync
  print -l '~/work/api/**  ttheme-project@ttheme/lucky-star/izumi-konata' \
    '~/blog/**  ttheme-project@ttheme/touhou-project/hakurei-reimu' \
    'ssh:nas  ttheme-project@ttheme/touhou-project/kochiya-sanae' > $HOME_DIR/ttheme/pins
  scene setup 'ttheme preset work' y
  scene setup 'ttheme default souryuu-asuka-langley; ttheme preset stream' y
  scene setup 'ttheme default femme-soule; ttheme preset default'
}

capture() {
  local p
  local -a up5=(Up Up Up Up Up) up6=(Up Up Up Up Up Up) walk=(=pv-$WALK[1])
  for p in $WALK[2,-1]; do
    walk+=(Up =pv-$p)
  done
  for p in $TABS; do
    scene use-$p "source $HERE/use.zsh $p" =use-$p
    scene check-$p "source $HERE/check.zsh $p" =check-$p
  done
  scene -p preview ttheme $OPEN $walk
  scene -p picture ttheme $OPEN Enter =pic-hatsune-miku Escape $up5 Enter =pic-usanuko Escape $up6 Enter =pic-femme-soule
  scene -p config ttheme M-c =config-default Right =config-stream Right =config-work
  scene -p browse ttheme Tab =browse-card Down =browse-add Down =browse-search
  scene -p pin 'cd ~/work; ttheme pin' Down Down Down Down Down Enter Down S-Enter =pin-below Left =pin-here
  scene pins 'cd ~/work/api; print -P "%F{2}~/work/api%f %F{5}❯%f ttheme pins"; ttheme pins' =pins
  scene share 'ttheme share' =share-link Down =share-marketplace
  scene link 'print -P "%F{2}~%f %F{5}❯%f ttheme share hatsune-miku"; ttheme share hatsune-miku | cat' =share-out
  scene init "export NO_MOTION=1; clear; node $ROOT/bin/ttheme.js init --prompt" '~Wire which' =init-ghostty Down =init-down Space =init-iterm Down Down =init-more
}

{
  OUT_DIR=$(mktemp -d)
  make_home
  capture
  in_home bun $HERE/frames.ts $OUT_DIR $ROOT/site/tour.json $WALK
} always {
  [[ -n $HOME_DIR ]] && rm -rf $HOME_DIR
  [[ -n $OUT_DIR ]] && rm -rf $OUT_DIR
}
