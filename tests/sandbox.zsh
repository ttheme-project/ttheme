#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

typeset -g ROOT=${${(%):-%x}:A:h:h}
typeset -g REAL_HOME=$HOME
typeset -g MINE=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme
typeset -g MINE_DATA=${XDG_DATA_HOME:-$HOME/.local/share}/ttheme
typeset -g MINE_CACHE=${XDG_CACHE_HOME:-$HOME/.cache}/ttheme
typeset -g SANDBOX=${${TMPDIR:-/tmp}%/}/ttheme-sandbox
typeset -g SUITE=ttheme-sandbox
typeset -g SUITE_DIR="$HOME/Library/Application Support/$SUITE"
typeset -g ITERM_APP="^[^ ]*/iTerm2 -suite $SUITE( |$)"
typeset -g ITERM_SERVER="^$SUITE_DIR/iTermServer"
typeset -g WEZTERM_APP=${TTHEME_WEZTERM_APP:-/Applications/WezTerm.app}
typeset -g WEZTERM_GUI="wezterm-gui --config-file $SANDBOX/"
typeset -g KITTY_APP=${TTHEME_KITTY_APP:-/Applications/kitty.app}
typeset -g KITTY_GUI="kitty --config $SANDBOX/"
typeset -g ALACRITTY_APP=${TTHEME_ALACRITTY_APP:-/Applications/Alacritty.app}
typeset -g ALACRITTY_GUI="alacritty --config-file $SANDBOX/"
typeset -g RIO_APP=${TTHEME_RIO_APP:-/Applications/Rio.app}
typeset -g RIO_GUI="rio --working-dir $SANDBOX"
typeset -g CONTOUR_APP=${TTHEME_CONTOUR_APP:-/Applications/contour.app}
typeset -g CONTOUR_GUI="contour working-directory $SANDBOX"
typeset -g REX_APP=${TTHEME_REX_APP:-/Applications/Rex.app}
typeset -g REX_CLI="${commands[rex]:-$REX_APP/Contents/Helpers/Rex Server.rex/Contents/MacOS/rex}"
typeset -g ORCA_APP=${TTHEME_ORCA_APP:-/Applications/Orca.app}
typeset -g ORCA_DATA=${TTHEME_ORCA_DATA:-$REAL_HOME/.cache/ttheme-compat-orca}
typeset -g TECOLOT_APP=${TTHEME_TECOLOT_APP:-/Applications/Tecolot.app}
typeset -g TECOLOT_GUI="Contents/MacOS/Tecolot -tthemeSandbox $SANDBOX"
typeset -g WARP_LAUNCH=$HOME/.warp/launch_configurations/ttheme-sandbox.yaml
typeset -g KONSOLE_GUI="konsole --separate --workdir $SANDBOX"
typeset -g FOOT_GUI="foot --app-id=ttheme-sandbox"
typeset -g XVFB=${TTHEME_XVFB_DISPLAY:-:77}
typeset -g SWAY_RUN=${TTHEME_SWAY_RUN:-${${TMPDIR:-/tmp}%/}/ttheme-sway}
typeset -gi PICTURED=0 BRING=0 LINUX=0
typeset -ga GHOSTTY_SIZE=()
[[ $OSTYPE == linux* ]] && LINUX=1
export ORCA_CLI_COMMAND=false
typeset -ga FOREIGN=(GHOSTTY_RESOURCES_DIR GHOSTTY_BIN_DIR GHOSTTY_SHELL_FEATURES TERM_PROGRAM TERM_PROGRAM_VERSION
  COLORTERM TERMINFO KITTY_WINDOW_ID ITERM_SESSION_ID ITERM_PROFILE WEZTERM_PANE WEZTERM_EXECUTABLE WEZTERM_UNIX_SOCKET
  WT_SESSION WT_PROFILE_ID ALACRITTY_WINDOW_ID KONSOLE_VERSION KONSOLE_DBUS_SERVICE KONSOLE_DBUS_SESSION KONSOLE_DBUS_WINDOW
  TECOLOT_RESOURCES_DIR TECOLOT_SHELL_FEATURES)

quit_iterm() {
  local i
  pkill -f -- $ITERM_APP 2>/dev/null || :
  for i in {1..30}; do
    pgrep -f -- $ITERM_APP > /dev/null || break
    sleep 0.1
  done
  pkill -f -- $ITERM_SERVER 2>/dev/null || :
}

rex_cli() {
  env -u ZDOTDIR -u XDG_CONFIG_HOME -u XDG_DATA_HOME -u XDG_STATE_HOME -u XDG_CACHE_HOME HOME=$REAL_HOME "$REX_CLI" "$@"
}

orca_cli() {
  env ORCA_USER_DATA_PATH=$ORCA_DATA $ORCA_APP/Contents/Resources/bin/orca "$@"
}

quit_orca() {
  pkill -f -- "$ORCA_DATA" 2>/dev/null || :
}

quit_rex() {
  [[ -x $REX_CLI ]] || return 0
  rex_cli --autostart=false kill $SUITE > /dev/null 2>&1 || :
}

fresh() {
  pkill -f -- "--config-file=$SANDBOX/" 2>/dev/null || :
  pkill -f -- $WEZTERM_GUI 2>/dev/null || :
  pkill -f -- $KITTY_GUI 2>/dev/null || :
  pkill -f -- $ALACRITTY_GUI 2>/dev/null || :
  pkill -f -- $KONSOLE_GUI 2>/dev/null || :
  pkill -f -- $FOOT_GUI 2>/dev/null || :
  pkill -f -- $TECOLOT_GUI 2>/dev/null || :
  pkill -f -- "Xvfb $XVFB " 2>/dev/null || :
  pkill -f -- "sway -c $SWAY_RUN/config" 2>/dev/null || :
  quit_iterm
  quit_rex
  quit_orca
  defaults delete $SUITE 2>/dev/null || :
  rm -rf -- $SANDBOX $SANDBOX-mine $SUITE_DIR $ORCA_DATA
  mkdir -p $SANDBOX
  print -rl -- 'autoload -Uz compinit && compinit' "PROMPT='%F{8}sandbox%f %~ %# '" > $SANDBOX/.zshrc
}

isolate() {
  unset ${(M)${(k)parameters}:#TTHEME_*} XDG_CONFIG_HOME XDG_STATE_HOME XDG_CACHE_HOME XDG_DATA_HOME ZDOTDIR
  export HOME=$SANDBOX TTHEME_ITERM_SUITE=$SUITE DBUS_SESSION_BUS_ADDRESS=disabled:
}

clone() {
  cp -cR -- $1 $2 2>/dev/null || { rm -rf -- $2; cp -R -- $1 $2 }
}

bring() {
  local to=$SANDBOX/.config/ttheme data=$SANDBOX/.local/share/ttheme cache=$SANDBOX/.cache/ttheme item src dest conf text from short
  local -a moved=() lines=()
  for item in config.zsh tone.json pins; do
    [[ -e $MINE/$item ]] || continue
    rm -rf -- $to/$item
    clone $MINE/$item $to/$item
  done
  for item in kept.json backgrounds; do
    from=$MINE_DATA/$item
    [[ -e $from ]] || from=$MINE/$item
    [[ -e $from ]] || continue
    rm -rf -- $data/$item
    mkdir -p $data
    clone $from $data/$item
  done
  from=$MINE_CACHE/marketplaces
  [[ -e $from ]] || from=$MINE/marketplaces
  if [[ -e $from ]]; then
    rm -rf -- $cache/marketplaces
    mkdir -p $cache
    clone $from $cache/marketplaces
  fi
  for src in ${(f)"$(node -p "(require(process.argv[1]).marketplaces ?? []).map((s) => s.replace(/^~(?=\\/|$)/, process.argv[2])).filter((s) => s.startsWith('/')).join('\\n')" $MINE/installed.json $REAL_HOME)"}; do
    [[ -d $src ]] || continue
    dest=$SANDBOX-mine/marketplace/${src:t}
    while [[ -e $dest ]]; do dest+=-; done
    mkdir -p ${dest:h}
    clone $src $dest
    moved+=($src $dest)
  done
  if [[ -f $to/pins ]]; then
    lines=("${(@f)$(<$to/pins)}")
    print -rl -- "${(@)lines/#\~/$REAL_HOME}" > $to/pins
  fi
  for conf in $data/backgrounds/*.conf(N); do
    text=$(<$conf)
    for from in $MINE_DATA/backgrounds $MINE/backgrounds; do
      text=${text//$from\//$data/backgrounds/}
      [[ $from == $REAL_HOME/* ]] || continue
      short="~${from#$REAL_HOME}"
      text=${text//$short\//$data/backgrounds/}
    done
    print -r -- $text > $conf
  done
  REAL_HOME=$REAL_HOME node -e '
const fs = require("node:fs")
const [mine, made, ...pairs] = process.argv.slice(1)
const own = JSON.parse(fs.readFileSync(mine, "utf8"))
const fresh = JSON.parse(fs.readFileSync(made, "utf8"))
const moved = new Map(pairs.flatMap((source, i) => (i % 2 === 0 ? [[source, pairs[i + 1]]] : [])))
const local = ["terminals"]
const next = Object.fromEntries(Object.entries(own).filter(([key]) => !local.includes(key)))
for (const key of local.filter((key) => key in fresh)) next[key] = fresh[key]
if (next.marketplaces) next.marketplaces = next.marketplaces.map((source) => source.replace(/^~(?=\/|$)/, process.env.REAL_HOME)).map((source) => moved.get(source) ?? source)
fs.writeFileSync(made, `${JSON.stringify(next, null, 2)}\n`)
' $MINE/installed.json $to/installed.json $moved
}

wire() {
  local label=$1 named config=${XDG_CONFIG_HOME:-$HOME/.config}/ttheme/config.zsh i
  local -a lines
  shift
  node $ROOT/bin/ttheme.js init --yes > /dev/null
  lines=("${(@f)$(<$config)}")
  for i in {1..$#lines}; do
    [[ $lines[i] == ': ${TTHEME_MODE:='*'}' ]] && lines[i]=': ${TTHEME_MODE:=dark}'
  done
  print -rl -- "${lines[@]}" > $config
  node $ROOT/bin/ttheme.js sync > /dev/null
  (( $# == 0 )) || node $SANDBOX/.local/share/ttheme/current/ttheme.js add $@ > /dev/null
  if (( BRING )); then
    bring
    node $ROOT/bin/ttheme.js init --yes > /dev/null
  fi
  if (( PICTURED && $# )); then
    named=$(bun $ROOT/tests/picture.ts $SANDBOX/.local/share ${@[-1]})
    node $SANDBOX/.local/share/ttheme/current/ttheme.js image $named tuned > /dev/null
  fi
  print -r -- "ttheme sandbox — $SANDBOX"
  print -r -- "palettes: $label"
}

xvfb_up() {
  local i
  pgrep -f -- "Xvfb $XVFB " > /dev/null && return 0
  (( $+commands[Xvfb] && $+commands[xdotool] )) || return 1
  Xvfb $XVFB -screen 0 1400x900x24 -nolisten tcp > /dev/null 2>&1 &!
  for i in {1..50}; do
    DISPLAY=$XVFB xdotool getdisplaygeometry > /dev/null 2>&1 && break
    sleep 0.1
  done
  [[ $1 == composited ]] && (( $+commands[xcompmgr] )) && DISPLAY=$XVFB xcompmgr > /dev/null 2>&1 &!
  return 0
}

sway_up() {
  local i
  local -a socket
  [[ -S $SWAY_RUN/sway.sock ]] && SWAYSOCK=$SWAY_RUN/sway.sock swaymsg -t get_version > /dev/null 2>&1 && return 0
  (( $+commands[sway] && $+commands[swaymsg] )) || return 1
  rm -rf -- $SWAY_RUN
  mkdir -p -m 700 $SWAY_RUN
  print -rl -- 'output * mode 1400x900' 'default_border none' 'xwayland disable' \
    'for_window [app_id="ttheme-nudge"] floating enable' > $SWAY_RUN/config
  XDG_RUNTIME_DIR=$SWAY_RUN SWAYSOCK=$SWAY_RUN/sway.sock WLR_BACKENDS=headless WLR_RENDERER=pixman \
    WLR_LIBINPUT_NO_DEVICES=1 sway -c $SWAY_RUN/config > $SWAY_RUN/log 2>&1 &!
  for i in {1..50}; do
    socket=($SWAY_RUN/wayland-<->(N))
    [[ -S $SWAY_RUN/sway.sock && -n $socket ]] && break
    sleep 0.1
  done
  [[ -n $socket ]] || return 1
  (( $+commands[wtype] )) && XDG_RUNTIME_DIR=$SWAY_RUN WAYLAND_DISPLAY=${socket[1]:t} wtype -s 86400000 > /dev/null 2>&1 &!
  return 0
}

open_foot() {
  local behind=$1
  local -a env=(${FOREIGN/#/-u}) set=(SHELL=${commands[zsh]:-/bin/zsh}) socket
  (( LINUX && $+commands[foot] )) || return 1
  if [[ -n $behind ]]; then
    sway_up || return 1
    socket=($SWAY_RUN/wayland-<->(N))
    env+=(-u DISPLAY) set+=(XDG_RUNTIME_DIR=$SWAY_RUN WAYLAND_DISPLAY=${socket[1]:t})
  fi
  env $env $set foot --app-id=ttheme-sandbox --working-directory=$SANDBOX ${commands[zsh]:-/bin/zsh} -il > /dev/null 2>&1 &!
}

open_linux() {
  local behind=$1
  local -a env=(${FOREIGN/#/-u}) set=(SHELL=${commands[zsh]:-/bin/zsh})
  shift
  if [[ -n $behind ]]; then
    xvfb_up || return 1
    env+=(-u WAYLAND_DISPLAY) set+=(DISPLAY=$XVFB)
  fi
  env $env $set "$@" > /dev/null 2>&1 &!
}

open_ghostty() {
  if (( LINUX )); then
    (( $+commands[ghostty] )) || return 1
    open_linux "$1" ghostty --config-default-files=false --config-file=$SANDBOX/.config/ghostty/config \
      --window-save-state=never --working-directory=$SANDBOX --gtk-single-instance=false $GHOSTTY_SIZE
    return
  fi
  open -na Ghostty --args \
    --config-default-files=false \
    --config-file=$SANDBOX/.config/ghostty/config \
    --window-save-state=never \
    --quit-after-last-window-closed=true \
    --working-directory=$SANDBOX \
    $GHOSTTY_SIZE
}

iterm_suite() {
  local legacy=$1 trust=$2
  local dp="$SANDBOX/Library/Application Support/iTerm2/DynamicProfiles"
  local shell="/usr/bin/env HOME=$SANDBOX TTHEME_ITERM_SUITE=$SUITE ZDOTDIR=$SANDBOX XDG_CONFIG_HOME=$SANDBOX/.config XDG_DATA_HOME=$SANDBOX/.local/share XDG_STATE_HOME=$SANDBOX/.local/state XDG_CACHE_HOME=$SANDBOX/.cache TTHEME_AUTO_UPDATE=${TTHEME_AUTO_UPDATE:-off} /bin/zsh -il"
  mkdir -p $dp
  jq -n --arg cmd $shell --arg dir $SANDBOX '{Profiles: [{
      Name: "ttheme sandbox", Guid: "sandbox",
      "Dynamic Profile Parent Name": "Default",
      "Custom Command": "Yes", Command: $cmd,
      "Custom Directory": "Yes", "Working Directory": $dir,
      "Close Sessions On End": true
    }]}' > $dp/sandbox.json
  defaults write $SUITE DynamicProfilesPath -string $dp
  defaults write $SUITE "Default Bookmark Guid" -string sandbox
  defaults write $SUITE EnableAPIServer -bool true
  defaults write $SUITE SetCookie -bool true
  defaults write $SUITE SetIT2AppPath -bool true
  defaults write $SUITE PromptOnQuit -bool false
  defaults write $SUITE DisableAppNap -bool true
  defaults write $SUITE NoSyncVariablesToReport -string allow:id,allow:tab.id,allow:tab.window.id,allow:profileName,allow:user.ttheme_bg
  if (( legacy )); then
    defaults write $SUITE UseMetal -bool false
  else
    defaults write $SUITE disableMetalWhenUnplugged -bool false
    defaults write $SUITE disableMetalInLowPowerMode -bool false
  fi
  if (( trust )); then
    defaults write $SUITE PreventEscapeSequenceFromChangingProfile -bool false
    local key
    for key in Blend "Background Image Mode" "Background Image Location"; do
      defaults write $SUITE "NoSyncSetProfileProperty_$key" -int 0
    done
  fi
}

open_iterm() {
  local behind=$1
  env -u GHOSTTY_RESOURCES_DIR -u GHOSTTY_BIN_DIR -u GHOSTTY_SHELL_FEATURES -u TERM_PROGRAM -u TERM_PROGRAM_VERSION \
    -u COLORTERM -u TERMINFO -u KITTY_WINDOW_ID -u ITERM_SESSION_ID \
    open ${behind:+-g} -na iTerm --args -suite $SUITE \
    -ApplePersistenceIgnoreState YES -NSQuitAlwaysKeepsWindows NO -SUHasLaunchedBefore YES -SUEnableAutomaticChecks NO
}

sandbox_shell() {
  print -rl -- '#!/bin/zsh -f' 'unset ${(M)${(k)parameters}:#TTHEME_*}' \
    "exec /usr/bin/env HOME=$SANDBOX ZDOTDIR=$SANDBOX XDG_CONFIG_HOME=$SANDBOX/.config XDG_DATA_HOME=$SANDBOX/.local/share XDG_STATE_HOME=$SANDBOX/.local/state XDG_CACHE_HOME=$SANDBOX/.cache TTHEME_AUTO_UPDATE=${TTHEME_AUTO_UPDATE:-off} /bin/zsh -il" > $SANDBOX/sandbox.command
  chmod +x $SANDBOX/sandbox.command
}

open_wezterm() {
  if (( LINUX )); then
    (( $+commands[wezterm-gui] )) || return 1
    open_linux "$1" wezterm-gui --config-file $SANDBOX/.config/wezterm/wezterm.lua \
      start --always-new-process --cwd $SANDBOX -- ${commands[zsh]:-/bin/zsh} -il
    return
  fi
  [[ -x $WEZTERM_APP/Contents/MacOS/wezterm-gui ]] || return 1
  env ${FOREIGN/#/-u} $WEZTERM_APP/Contents/MacOS/wezterm-gui --config-file $SANDBOX/.config/wezterm/wezterm.lua \
    start --always-new-process --cwd $SANDBOX -- /bin/zsh -il > /dev/null 2>&1 &!
}

open_kitty() {
  if (( LINUX )); then
    (( $+commands[kitty] )) || return 1
    open_linux "$1" KITTY_CONFIG_DIRECTORY=$SANDBOX/.config/kitty kitty \
      --config $SANDBOX/.config/kitty/kitty.conf --directory $SANDBOX ${commands[zsh]:-/bin/zsh} -il
    return
  fi
  [[ -x $KITTY_APP/Contents/MacOS/kitty ]] || return 1
  env ${FOREIGN/#/-u} KITTY_CONFIG_DIRECTORY=$SANDBOX/.config/kitty $KITTY_APP/Contents/MacOS/kitty \
    --config $SANDBOX/.config/kitty/kitty.conf --directory $SANDBOX /bin/zsh -il > /dev/null 2>&1 &!
}

open_alacritty() {
  if (( LINUX )); then
    (( $+commands[alacritty] )) || return 1
    open_linux "$1" alacritty --config-file $SANDBOX/.config/alacritty/alacritty.toml \
      --working-directory $SANDBOX -e ${commands[zsh]:-/bin/zsh} -il
    return
  fi
  [[ -x $ALACRITTY_APP/Contents/MacOS/alacritty ]] || return 1
  env ${FOREIGN/#/-u} $ALACRITTY_APP/Contents/MacOS/alacritty --config-file $SANDBOX/.config/alacritty/alacritty.toml \
    --working-directory $SANDBOX -e /bin/zsh -il > /dev/null 2>&1 &!
}

open_rio() {
  if (( LINUX )); then
    (( $+commands[rio] )) || return 1
    open_linux "$1" rio --working-dir $SANDBOX -e ${commands[zsh]:-/bin/zsh} -il
    return
  fi
  [[ -x $RIO_APP/Contents/MacOS/rio ]] || return 1
  env ${FOREIGN/#/-u} $RIO_APP/Contents/MacOS/rio --working-dir $SANDBOX -e /bin/zsh -il > /dev/null 2>&1 &!
}

open_contour() {
  if (( LINUX )); then
    (( $+commands[contour] )) || return 1
    open_linux "$1" contour working-directory $SANDBOX ${commands[zsh]:-/bin/zsh} -il
    return
  fi
  [[ -x $CONTOUR_APP/Contents/MacOS/contour ]] || return 1
  env ${FOREIGN/#/-u} $CONTOUR_APP/Contents/MacOS/contour working-directory $SANDBOX /bin/zsh -il > /dev/null 2>&1 &!
}

orca_up() {
  local i
  (( ! LINUX )) && [[ -x $ORCA_APP/Contents/Resources/bin/orca ]] || return 1
  mkdir -p $SANDBOX/orca-shell $SANDBOX/orca-project
  : > $SANDBOX/orca-shell/.zshrc
  git -C $SANDBOX/orca-project init -q 2>/dev/null
  env -i HOME=$REAL_HOME PATH=/usr/bin:/bin:/usr/sbin:/sbin USER=$USER LOGNAME=$USER SHELL=/bin/zsh TMPDIR=$TMPDIR \
    LANG=${LANG:-en_US.UTF-8} ZDOTDIR=$SANDBOX/orca-shell ORCA_USER_DATA_PATH=$ORCA_DATA \
    $ORCA_APP/Contents/MacOS/Orca --user-data-dir=$ORCA_DATA --use-mock-keychain > $SANDBOX/orca.log 2>&1 &!
  for i in {1..150}; do
    orca_cli status --json 2>/dev/null | grep -q '"reachable": true' && break
    sleep 0.2
  done
  orca_cli repo add --path ${SANDBOX:A}/orca-project --json > /dev/null 2>&1
}

open_orca() {
  sandbox_shell
  orca_cli terminal create --worktree path:${SANDBOX:A}/orca-project --command "exec $SANDBOX/sandbox.command" --json > /dev/null 2>&1
}

open_tecolot() {
  local support="$SANDBOX/Library/Application Support/com.tirania.Tecolot" id=00000000-0000-0000-0000-000000000001
  (( ! LINUX )) && [[ -x $TECOLOT_APP/Contents/MacOS/Tecolot ]] || return 1
  mkdir -p $support/Profiles
  print -r -- '{"version":1,"defaultProfileID":"'$id'"}' > $support/store.json
  print -r -- '{"version":1,"profile":{"id":"'$id'","name":"Default","themeName":"ttheme light","darkThemeName":"ttheme dark"}}' > $support/Profiles/$id.json
  zsh $ROOT/tests/terminal-prefs.zsh save com.tirania.Tecolot
  env -i HOME=$SANDBOX CFFIXED_USER_HOME=$SANDBOX PATH=/usr/bin:/bin:/usr/sbin:/sbin USER=$USER LOGNAME=$USER SHELL=/bin/zsh \
    TMPDIR=$TMPDIR LANG=${LANG:-en_US.UTF-8} ZDOTDIR=$SANDBOX XDG_CONFIG_HOME=$SANDBOX/.config XDG_DATA_HOME=$SANDBOX/.local/share \
    XDG_STATE_HOME=$SANDBOX/.local/state XDG_CACHE_HOME=$SANDBOX/.cache TTHEME_AUTO_UPDATE=${TTHEME_AUTO_UPDATE:-off} \
    $TECOLOT_APP/Contents/MacOS/Tecolot -tthemeSandbox $SANDBOX -ApplePersistenceIgnoreState YES -NSQuitAlwaysKeepsWindows NO \
    -SUEnableAutomaticChecks NO > $SANDBOX/tecolot.log 2>&1 &!
}

open_rex() {
  (( ! LINUX )) && [[ -x $REX_CLI ]] || return 1
  rex_cli --autostart=false new $SUITE --shell=none --cwd $SANDBOX --env HOME=$SANDBOX --env ZDOTDIR=$SANDBOX \
    --env XDG_CONFIG_HOME=$SANDBOX/.config --env XDG_DATA_HOME=$SANDBOX/.local/share \
    --env XDG_STATE_HOME=$SANDBOX/.local/state --env XDG_CACHE_HOME=$SANDBOX/.cache \
    --env TTHEME_AUTO_UPDATE=${TTHEME_AUTO_UPDATE:-off} -- /bin/zsh -il > /dev/null || return 1
  osascript -e "tell application \"Rex\" to show session \"$SUITE\"" > /dev/null
}

open_konsole() {
  local behind=$1
  local -a env=(${FOREIGN/#/-u})
  (( $+commands[konsole] && $+commands[dbus-run-session] )) || return 1
  if [[ -n $behind ]]; then
    xvfb_up composited || return 1
    env+=(-u WAYLAND_DISPLAY DISPLAY=$XVFB QT_QPA_PLATFORM=xcb)
  fi
  env $env dbus-run-session -- ${=KONSOLE_GUI} -e zsh -il > /dev/null 2>&1 &!
}

open_warp() {
  local behind=$1
  if (( LINUX )); then
    (( $+commands[warp-terminal] )) || return 1
    if pgrep -x warp-terminal > /dev/null || pgrep -x warp > /dev/null; then
      print -u2 "a Warp is already running, and the sandbox's has to be the only one, since a second start opens its window there"
      return 1
    fi
    [[ -n $XDG_RUNTIME_DIR ]] || { mkdir -m 700 -p $SANDBOX/.run && export XDG_RUNTIME_DIR=$SANDBOX/.run }
    open_linux "$behind" warp-terminal
    return
  fi
  [[ -d /Applications/Warp.app ]] || return 1
  sandbox_shell
  mkdir -p ${WARP_LAUNCH:h}
  print -rl -- "name: ${WARP_LAUNCH:t:r}" 'windows:' '  - tabs:' '      - title: ttheme sandbox' '        layout:' \
    "          cwd: $SANDBOX" '        commands:' "          - exec: exec $SANDBOX/sandbox.command" > $WARP_LAUNCH
  env -i /usr/bin/open ${behind:+-g} "warp://launch/${WARP_LAUNCH:t}"
}

open_terminal_app() {
  local behind=$1
  sandbox_shell
  env -i /usr/bin/open ${behind:+-g} -a Terminal $SANDBOX/sandbox.command --args -ApplePersistenceIgnoreState YES
}

activate() {
  (( LINUX )) && return 0
  osascript -l JavaScript -e "ObjC.import('AppKit'); \$.NSRunningApplication.runningApplicationWithProcessIdentifier($1).activateWithOptions(0)" > /dev/null
}

hand_back() {
  local front=$1 parent=$2 raise=$3 pid i
  for i in {1..50}; do
    pid=$(pgrep -f -- $parent) && pid=${pid%%$'\n'*} && pgrep -P $pid > /dev/null && break
    [[ -n $raise && -n $pid ]] && (( i % 5 == 1 )) && activate $pid
    sleep 0.1
  done
  [[ $front == <-> ]] || return 0
  activate $front 2> /dev/null || :
}

absent() {
  if (( LINUX )); then
    print -u2 -r -- "no $1 to open — it has to be on PATH, and --behind needs Xvfb and xdotool"
  else
    print -u2 -r -- "$2"
  fi
}

told() {
  if (( LINUX )); then
    print -r -- "opened a separate $1 on it${2:+ on the private display $XVFB} — closing it quits only that one; files stay until the next run"
  else
    print -r -- "opened a separate $1 on it — ⌘Q quits only that one; files stay until the next run"
  fi
}

usage() { print -u2 "usage: sandbox [--here | --behind] [--iterm [--legacy] [--trust] | --wezterm | --kitty | --alacritty | --warp | --terminal-app | --konsole | --rio | --contour | --rex | --orca | --tecolot | --foot] [--pictured] [--size COLSxROWS] [--zshenv FILE] [--empty | --mine | palette…]" }

main() {
  local -a here behind iterm wezterm kitty alacritty warp tapp konsole rio contour rex orca tecolot foot legacy trust empty mine pictured zshenv size
  zparseopts -D -E -F -- -here=here -behind=behind -iterm=iterm -wezterm=wezterm -kitty=kitty -alacritty=alacritty -warp=warp -terminal-app=tapp \
    -konsole=konsole -rio=rio -contour=contour -rex=rex -orca=orca -tecolot=tecolot -foot=foot -legacy=legacy -trust=trust -empty=empty -mine=mine -pictured=pictured -zshenv:=zshenv -size:=size || { usage; return 1 }
  local -i other=$(( $#iterm + $#wezterm + $#kitty + $#alacritty + $#warp + $#tapp + $#konsole + $#rio + $#contour + $#rex + $#orca + $#tecolot + $#foot ))
  (( other > 1 || $#here && ($#behind || other) || ($#legacy || $#trust) && ! $#iterm || ($#empty || $#mine) && $# || $#empty && $#mine )) && { usage; return 1 }
  if (( $#mine )); then
    (( $#warp || $#tapp )) && { print -u2 -r -- "--mine stays out of --warp and --terminal-app, which wire the user's own app settings"; return 1 }
    [[ -r $MINE/installed.json ]] || { print -u2 "no ttheme install at ${MINE/#$REAL_HOME/~} to bring in"; return 1 }
  fi
  local -a palettes=($@)
  PICTURED=$#pictured BRING=$#mine
  if (( $#size )); then
    [[ $size[-1] == <->x<-> ]] || { usage; return 1 }
    GHOSTTY_SIZE=(--window-width=${size[-1]%x*} --window-height=${size[-1]#*x})
  fi
  local label=${(j: :)palettes}
  if (( $#mine )); then
    label="yours, from ${MINE/#$REAL_HOME/~}"
  elif (( $#empty )); then
    label="none, \`ttheme\` picks them"
  elif (( ! $#palettes )); then
    palettes=(${(f)"$(node -p "require(process.argv[1]).palettes.map((p) => p.name).join('\\n')" $ROOT/dist/builtin.json)"})
    label="all $#palettes"
  fi
  fresh
  local node
  node=$(node -p process.execPath 2>/dev/null) && print -r -- "path=(${(q)node:h} \$path)" > $SANDBOX/.zshenv
  (( $#zshenv )) && cat -- $zshenv[-1] >> $SANDBOX/.zshenv
  local auto=${TTHEME_AUTO_UPDATE:-off}
  isolate
  export TTHEME_AUTO_UPDATE=$auto
  if (( $#here )); then
    wire $label $palettes
    print -r -- "exit leaves; files stay until the next run"
    cd $HOME
    exec zsh -il
  fi
  export XDG_CONFIG_HOME=$SANDBOX/.config XDG_DATA_HOME=$SANDBOX/.local/share XDG_STATE_HOME=$SANDBOX/.local/state XDG_CACHE_HOME=$SANDBOX/.cache ZDOTDIR=$SANDBOX
  local front=""
  (( $+commands[lsappinfo] )) && [[ $(lsappinfo info -only pid "$(lsappinfo front)") =~ 'pid"?[[:space:]]*=[[:space:]]*([0-9]+)' ]] && front=$match[1]
  if (( $#iterm )); then
    iterm_suite $#legacy $#trust
    ( unset GHOSTTY_RESOURCES_DIR TERM_PROGRAM KITTY_WINDOW_ID; ITERM_SESSION_ID=w0 wire $label $palettes )
    open_iterm "${behind:+1}" || { print -u2 "no iTerm2 to open"; return 1 }
    (( $#behind )) && hand_back "$front" $ITERM_SERVER
    print -r -- "opened a separate iTerm2 (settings suite $SUITE) on it — ⌘Q quits only that one; files stay until the next run"
    return
  fi
  if (( $#wezterm )); then
    ( unset $FOREIGN; WEZTERM_PANE=0 wire $label $palettes )
    open_wezterm "${behind:+1}" || { absent wezterm-gui "no WezTerm at $WEZTERM_APP — TTHEME_WEZTERM_APP names another WezTerm.app"; return 1 }
    (( $#behind )) && hand_back "$front" $WEZTERM_GUI
    told WezTerm "${behind:+1}"
    return
  fi
  if (( $#kitty )); then
    ( unset $FOREIGN; KITTY_WINDOW_ID=1 wire $label $palettes )
    open_kitty "${behind:+1}" || { absent kitty "no kitty at $KITTY_APP — TTHEME_KITTY_APP names another kitty.app"; return 1 }
    (( $#behind )) && hand_back "$front" $KITTY_GUI
    told kitty "${behind:+1}"
    return
  fi
  if (( $#alacritty )); then
    ( unset $FOREIGN; ALACRITTY_WINDOW_ID=1 wire $label $palettes )
    open_alacritty "${behind:+1}" || { absent alacritty "no Alacritty at $ALACRITTY_APP — TTHEME_ALACRITTY_APP names another Alacritty.app"; return 1 }
    (( $#behind )) && hand_back "$front" $ALACRITTY_GUI
    told Alacritty "${behind:+1}"
    return
  fi
  if (( $#contour )); then
    ( unset $FOREIGN; TERM_PROGRAM=contour wire $label $palettes )
    open_contour "${behind:+1}" || { absent contour "no Contour at $CONTOUR_APP — TTHEME_CONTOUR_APP names another contour.app"; return 1 }
    (( $#behind )) && hand_back "$front" $CONTOUR_GUI
    told Contour "${behind:+1}"
    return
  fi
  if (( $#orca )); then
    ( unset $FOREIGN; TERM_PROGRAM=Orca HOME=$SANDBOX wire $label $palettes
      node -e 'const fs = require("fs"), f = process.argv[1], j = JSON.parse(fs.readFileSync(f, "utf8")); j.terminals = []; fs.writeFileSync(f, JSON.stringify(j, null, 2))' \
        $SANDBOX/.config/ttheme/installed.json && HOME=$SANDBOX node $ROOT/bin/ttheme.js sync > /dev/null )
    orca_up || { absent orca "no Orca at $ORCA_APP — TTHEME_ORCA_APP names another Orca.app"; return 1 }
    [[ $front == <-> ]] && { activate $front 2> /dev/null || : }
    open_orca || { print -u2 "Orca never opened a terminal"; return 1 }
    sleep 1
    [[ $front == <-> ]] && { activate $front 2> /dev/null || : }
    print -r -- "opened a terminal in a second Orca with its own profile ($ORCA_DATA); quitting it ends it; files stay until the next run"
    return
  fi
  if (( $#tecolot )); then
    ( unset $FOREIGN; TERM_PROGRAM=tecolot HOME=$SANDBOX wire $label $palettes )
    open_tecolot "${behind:+1}" || { absent tecolot "no Tecolot at $TECOLOT_APP — TTHEME_TECOLOT_APP names another Tecolot.app"; return 1 }
    (( $#behind )) && hand_back "$front" $TECOLOT_GUI
    print -r -- "opened a separate Tecolot whose profiles and themes live in the sandbox, its default profile on \"ttheme light\" and \"ttheme dark\" — quitting it ends it; its preferences are put back by compat; files stay until the next run"
    return
  fi
  if (( $#rex )); then
    ( unset $FOREIGN; TERM_PROGRAM=rex wire $label $palettes )
    open_rex || { absent rex "no Rex at $REX_APP — TTHEME_REX_APP names another Rex.app"; return 1 }
    (( $#behind )) && hand_back "$front" "rex server run"
    print -r -- "opened a Rex session, $SUITE, on it — closing its tab ends it; files stay until the next run"
    return
  fi
  if (( $#foot )); then
    ( unset $FOREIGN; TERM=foot wire $label $palettes )
    open_foot "${behind:+1}" || { print -u2 "no foot to open — it runs on Linux, has to be on PATH, and --behind needs sway"; return 1 }
    print -r -- "opened a separate foot on it${behind:+ on a private headless sway} — closing it quits only that one; files stay until the next run"
    return
  fi
  if (( $#rio )); then
    ( unset $FOREIGN; TERM_PROGRAM=rio wire $label $palettes )
    open_rio "${behind:+1}" || { absent rio "no Rio at $RIO_APP — TTHEME_RIO_APP names another Rio.app"; return 1 }
    (( $#behind )) && hand_back "$front" $RIO_GUI
    told Rio "${behind:+1}"
    return
  fi
  if (( $#warp )); then
    if (( LINUX )); then
      mkdir -p $XDG_CONFIG_HOME/warp-terminal
      print -rl -- '[appearance.themes]' 'theme = "dark"' > $XDG_CONFIG_HOME/warp-terminal/settings.toml
      print -r -- '{"prefs":{"HasCompletedOnboarding":"true","HasCompletedHOAOnboarding":"true","SettingsFileMigrationComplete":"true"}}' > $XDG_CONFIG_HOME/warp-terminal/user_preferences.json
    else
      mkdir -p $SANDBOX/.warp
      print -rl -- '[appearance.themes]' 'theme = "dark"' > $SANDBOX/.warp/settings.toml
    fi
    ( unset $FOREIGN; TERM_PROGRAM=WarpTerminal wire $label $palettes )
    open_warp "${behind:+1}" || { absent warp-terminal "no Warp to open"; return 1 }
    if (( LINUX )); then
      told Warp "${behind:+1}"
    else
      print -r -- "opened a Warp tab on it through ${WARP_LAUNCH/#$REAL_HOME/~} — exit leaves; files stay until the next run"
    fi
    return
  fi
  if (( $#konsole )); then
    ( unset $FOREIGN; KONSOLE_VERSION=260803 wire $label $palettes )
    open_konsole "${behind:+1}" || { print -u2 "no Konsole to open — --konsole needs konsole and dbus-run-session, and --behind Xvfb and xdotool"; return 1 }
    print -r -- "opened a separate Konsole on it${behind:+ on the private display $XVFB}, on a D-Bus session of its own — closing it quits only that one; files stay until the next run"
    return
  fi
  if (( $#tapp )); then
    zsh $ROOT/tests/terminal-prefs.zsh save
    ( unset $FOREIGN; TERM_PROGRAM=Apple_Terminal wire $label $palettes )
    open_terminal_app "${behind:+1}" || { print -u2 "Terminal.app did not open a window"; return 1 }
    print -r -- "opened a Terminal.app window on it — exit leaves; files stay until the next run"
    return
  fi
  GHOSTTY_RESOURCES_DIR=${GHOSTTY_RESOURCES_DIR:-x} wire $label $palettes
  open_ghostty "${behind:+1}" || { absent ghostty "no Ghostty to open — \`mise run sandbox --here\` runs it in this tab"; return 1 }
  (( $#behind )) && hand_back "$front" "--config-file=$SANDBOX/" raise
  told Ghostty "${behind:+1}"
}

main $@
