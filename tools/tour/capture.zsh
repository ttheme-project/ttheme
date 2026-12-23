#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail no_equals

if ! command -v tmux > /dev/null 2>&1; then
  print -u2 "site:tour needs tmux"
  exit 1
fi

unset TMUX TMUX_TMPDIR

typeset -g ROOT=${${(%):-%x}:A:h:h:h}
typeset -g HERE=$ROOT/tools/tour
typeset -g TEMP MODE HOME_DIR OUT_DIR
typeset -g SHELL_COLS=77 HUB_COLS=100 PHONE_COLS=48
typeset -g GUEST_REPO=kecan0406/ttheme-bemani GUEST=kecan0406@bemani/pop-n-music/usanuko
typeset -ga CAST=(vocaloid/hatsune-miku pukey-goddess-shot-trick/femme-soule pop-n-music/usanuko
  evangelion/souryuu-asuka-langley lucky-star/izumi-konata touhou-project/hakurei-reimu touhou-project/kochiya-sanae)
typeset -ga OPEN=(Enter 2xDown Enter 2xDown Enter 2xDown Enter 2xDown Enter 3xDown Enter Down)
typeset -ga UP=(hatsune-miku 2xUp kochiya-sanae Up hakurei-reimu 2xUp usanuko 2xUp izumi-konata 2xUp
  souryuu-asuka-langley 2xUp femme-soule)
typeset -ga OFFLINE=(HTTPS_PROXY=http://127.0.0.1:9 HTTP_PROXY=http://127.0.0.1:9)

own_env() {
  reply=(PATH=$PATH HOME=$HOME_DIR ZDOTDIR=$HOME_DIR LANG=C.UTF-8 TERM=xterm-256color COLORTERM=truecolor
    TTHEME_AUTO_UPDATE=off TTHEME_MARKETPLACE_LOOKUP=off)
}

ttheme_quiet() {
  own_env
  env -i $reply $OFFLINE KITTY_WINDOW_ID=1 node $ROOT/bin/ttheme.js "$@" < /dev/null > /dev/null 2>&1 || true
}

ttheme_online() {
  own_env
  env -i $reply KITTY_WINDOW_ID=1 node $ROOT/bin/ttheme.js "$@" < /dev/null > /dev/null || {
    print -u2 "site:tour could not run ttheme $*"
    return 1
  }
}

in_home() {
  own_env
  env -i $reply "$@"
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
  for i in {1..150}; do
    tmux -L $SOCKET capture-pane -p 2>/dev/null | grep -qF -- "$1" && return 0
    sleep 0.1
  done
  print -u2 "  $1 never showed"
  return 1
}

reach() {
  local i
  for i in {1..20}; do
    tmux -L $SOCKET capture-pane -p 2>/dev/null | grep -qF -- "$1" && return 0
    tmux -L $SOCKET send-keys Down
    sleep 0.15
  done
  print -u2 "  no $1 below"
  return 1
}

press() {
  case $1 in
    '='*)
      tmux -L $SOCKET capture-pane -e -p -N > $OUT_DIR/${1#=}@$COLS.ansi
      return
      ;;
    '~'*) await "${1#'~'}" ;;
    '>'*) reach "${1#'>'}" ;;
    '$'*) tmux -L $SOCKET send-keys -l -- "${1#'$'}" && tmux -L $SOCKET send-keys Enter ;;
    <->x*) tmux -L $SOCKET send-keys -N ${1%%x*} -- "${1#*x}" ;;
    '|'*) tmux -L $SOCKET resize-window -x ${1#'|'} ;;
    S-Enter) tmux -L $SOCKET send-keys -- $'\e[13;2u' ;;
    *) tmux -L $SOCKET send-keys -- "$1" ;;
  esac
  settle
}

scene() {
  local COLS=$2 SOCKET=ttheme-tour-$$-$MODE-$1-$2 key
  shift 2
  own_env
  local -a own=($reply $OFFLINE) as=()
  own+=(TTHEME_FORCE=1 TTHEME_GROUP=work TTHEME_SORT=cast TTHEME_ANNOUNCE=0 TTHEME_KEYS=text)
  while [[ $1 == -* ]]; do
    case $1 in
      -g) as+=(-u TMUX TERM_PROGRAM=ghostty) ;;
      -p) as+=(-u TMUX KITTY_WINDOW_ID=1) ;;
      -r) as+=(NODE_OPTIONS=--import=$HERE/github.mjs TTHEME_TOUR_REPO=$HOME_DIR/pastel.tgz) ;;
    esac
    shift
  done
  {
    env -i $own tmux -L $SOCKET -f /dev/null new-session -d -x $COLS -y 26 "env $as zsh -d -i"
    tmux -L $SOCKET set-option -g status off
    settle
    for key in "$@"; do
      press "$key"
    done
  } always {
    tmux -L $SOCKET kill-server 2>/dev/null || true
    rm -f /tmp/tmux-$UID/$SOCKET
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

set_in() {
  NAME=$2 VALUE=$3 perl -pi -e 's/^(?:# )?: \$\{$ENV{NAME}:=.*\}$/: \${$ENV{NAME}:=$ENV{VALUE}}/' \
    $HOME_DIR/.config/ttheme/$1config.zsh
}

pins_of() {
  local place name
  for place name in "$@"; do
    print -r -- "$place  ttheme-project@ttheme/${(@M)CAST:#*/$name}"
  done
}

make_home() {
  mkdir -p $HOME_DIR/.cache/ttheme $HOME_DIR/work/api/.git $HOME_DIR/blog $OUT_DIR
  ttheme_quiet init --yes
  set_in '' TTHEME_MODE $MODE
  cat $HERE/shell.zsh >> $HOME_DIR/.zshrc
  cp $ROOT/site/commons.json $HOME_DIR/.cache/ttheme/commons.json
  ttheme_online marketplace add $GUEST_REPO
  in_home bun $HERE/guest.ts $GUEST
  ttheme_online marketplace remove ${GUEST%%/*}
  ttheme_quiet add ttheme-project@ttheme/${^CAST}
  in_home bun $HERE/pictures.ts ttheme-project@ttheme/${^CAST}
  in_home bun $HERE/pastel.ts $HOME_DIR/ttheme-pastel
  tar czf $HOME_DIR/pastel.tgz -C $HOME_DIR ttheme-pastel
  ttheme_quiet sync
  pins_of '~/blog/**' hakurei-reimu '~/work/**' usanuko '~/work/api/**' izumi-konata ssh:nas kochiya-sanae \
    > $HOME_DIR/.config/ttheme/pins
}

each() {
  local name key
  reply=()
  for name in ${CAST:t}; do
    for key in "$@"; do
      reply+=("${key//@/$name}")
    done
  done
}

each_up() {
  local step key
  reply=()
  for step in $UP; do
    [[ $step == *Up ]] && reply+=($step) && continue
    for key in "$@"; do
      reply+=("${key//@/$step}")
    done
  done
}

check_scene() {
  each '$ttheme check @' '~Passes every' =check-@ '$clear'
  scene check $1 $reply
}

tabs_scene() {
  each '$ttheme use @' '$git status -sb' '$ls -F' =use-@ '$clear'
  scene tabs $1 $reply
}

list_scene() {
  each_up =pv-@
  scene list $1 -p '$ttheme' $OPEN $reply
}

picture_scene() {
  each_up Enter '~Opacity' '>▶ Opacity' 40xLeft =picture-@ 20xRight s '~Saved' =saved-@ Escape
  scene picture $1 -p '$ttheme' $OPEN $reply
}

dial_scene() {
  local at
  local -a dial=(=dial-0)
  for at in {1..20}; do
    dial+=(2xRight =dial-$at)
  done
  scene dial $1 -p '$ttheme' $OPEN Enter '~Opacity' '>▶ Opacity' 40xLeft $dial
}

share_scene() {
  each '$ttheme use @' '$clear' '$ttheme share' '~Share how' Enter '~◆ Palettes' Enter '~Show it off' =share-@ \
    Escape '$clear'
  scene share $1 $reply
}

pin_scene() {
  local HOME_DIR=$HOME_DIR-pins-$1 name
  local -a others
  for name in ${CAST:t}; do
    case $name in
      hakurei-reimu | izumi-konata) others=(hatsune-miku kochiya-sanae usanuko) ;;
      kochiya-sanae) others=(hakurei-reimu izumi-konata usanuko) ;;
      *) others=(hakurei-reimu izumi-konata kochiya-sanae) ;;
    esac
    pins_of '~/blog/**' $others[1] '~/work/api/**' $others[2] ssh:nas $others[3] > $HOME_DIR/pins-$name
  done
  each "|$1" '$cp ~/pins-@ ~/.config/ttheme/pins' '$cd ~/work' '$ttheme use @' '$clear' '$ttheme pin' '~Preview (7/7)' \
    S-Enter '~(PIN)' =pin-below-@ Left =pin-here-@ Right Enter '~Pinned' "|$2" '$cd' '$clear' '$ttheme pins' \
    '$cd blog' '$cd ~/work/api' '$cd ~/work' =pins-@
  scene pin $1 -p $reply
}

init_scene() {
  local HOME_DIR=$HOME_DIR-new-$1
  mkdir -p $HOME_DIR
  {
    cat $HERE/shell.zsh
    print -r -- "npx() { shift; node $ROOT/bin/ttheme.js \"\$@\" --prompt }"
  } > $HOME_DIR/.zshrc
  scene init $1 -g '$npx ttheme init' '~Wire which' =init-1 Down Space =init-2 2xDown Space =init-3
}

preset_scenes() {
  local away=dark
  [[ $MODE == dark ]] && away=light
  scene presets $SHELL_COLS '$ttheme preset work' y '~copy of default' '$ttheme preset home' y '~copy of work'
  set_in presets/work/ TTHEME_MODE $away
  set_in presets/work/ TTHEME_BG off
  perl -ni -e 'print if m{^~/work}' $HOME_DIR/.config/ttheme/presets/work/pins
  preset_scene $HUB_COLS Enter
  preset_scene $PHONE_COLS Left C-c '$clear' '$ttheme preset work'
}

preset_scene() {
  scene preset $1 -p '$ttheme preset' '~‹ home ›' =config-home Right '~‹ work ›' =config-work ${@:2} \
    '~2 pins' '$ttheme preset home' '~, 4 pins' =preset
}

market_scenes() {
  local cols
  for cols in $SHELL_COLS $PHONE_COLS; do
    ttheme_quiet marketplace remove alice@pastel
    scene market $cols -r '$ttheme marketplace add alice/ttheme-pastel' '~once a day' y '~Browse tab' =market
  done
  together "browse_scene $HUB_COLS" "browse_scene $PHONE_COLS Right"
}

browse_scene() {
  scene browse $1 -p '$ttheme' Tab Down ${@:2} =browse
}

record() {
  MODE=$1 HOME_DIR=$TEMP/$1/home OUT_DIR=$TEMP/$1/screens
  make_home
  if [[ $MODE == light ]]; then
    check_scene $SHELL_COLS
    preset_scenes
    return
  fi
  cp -R $HOME_DIR $HOME_DIR-pins-$HUB_COLS
  cp -R $HOME_DIR $HOME_DIR-pins-$PHONE_COLS
  together "check_scene $SHELL_COLS" {tabs,share}_scene\ {$SHELL_COLS,$PHONE_COLS} \
    {list,picture,dial}_scene\ {$HUB_COLS,$PHONE_COLS} init_scene\ {$SHELL_COLS,$PHONE_COLS} \
    "pin_scene $HUB_COLS $SHELL_COLS" "pin_scene $PHONE_COLS $PHONE_COLS"
  preset_scenes
  market_scenes
}

{
  TEMP=$(mktemp -d)
  together 'record light' 'record dark'
  MODE=dark HOME_DIR=$TEMP/dark/home
  in_home bun $HERE/frames.ts $TEMP $ROOT/site/tour.json
} always {
  [[ -n $TEMP ]] && rm -rf $TEMP
}
