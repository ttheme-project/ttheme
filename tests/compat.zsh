#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

typeset -g ROOT=${${(%):-%x}:A:h:h}
typeset -g SANDBOX=${${TMPDIR:-/tmp}%/}/ttheme-sandbox
typeset -g OUT=${TTHEME_COMPAT_OUT:-${${TMPDIR:-/tmp}%/}/ttheme-compat}
typeset -g EXPECT=$ROOT/tests/compat/expect.tsv
[[ ${TTHEME_COMPAT_IMAGE-} == konsole-old ]] && EXPECT=$ROOT/tests/compat/expect-konsole-old.tsv
typeset -g XVFB=${TTHEME_XVFB_DISPLAY:-:77}
typeset -g SWAY_RUN=${TTHEME_SWAY_RUN:-${${TMPDIR:-/tmp}%/}/ttheme-sway}
typeset -g TIP=${TTHEME_GHOSTTY_TIP:-/opt/ghostty-tip/bin}
typeset -g REX_APP=${TTHEME_REX_APP:-/Applications/Rex.app}
typeset -g REX_CLI="${commands[rex]:-$REX_APP/Contents/Helpers/Rex Server.rex/Contents/MacOS/rex}"
typeset -ga TERMINALS=(ghostty iterm2 wezterm kitty alacritty warp terminal-app konsole konsole-old rio contour rex orca tecolot)
typeset -ga LINUX_TERMINALS=(ghostty ghostty-tip kitty alacritty wezterm warp rio contour foot)
typeset -gA FLAG=(ghostty '' ghostty-tip '' iterm2 '--iterm --trust' wezterm --wezterm kitty --kitty alacritty --alacritty warp --warp terminal-app '--terminal-app --pictured' konsole --konsole rio --rio contour --contour rex --rex orca --orca tecolot --tecolot foot --foot)
typeset -gA ADAPTER=(ghostty ghostty ghostty-tip ghostty iterm2 iterm2 wezterm wezterm kitty kitty alacritty alacritty warp warp terminal-app terminal-app konsole konsole rio rio contour contour rex rex orca orca tecolot tecolot foot foot)
typeset -gA PATTERN=(ghostty "--config-file=$SANDBOX/" ghostty-tip "--config-file=$SANDBOX/" iterm2 "iTerm2 -suite ttheme-sandbox"
  wezterm "wezterm-gui --config-file $SANDBOX/" kitty "kitty --config $SANDBOX/" alacritty "alacritty --config-file $SANDBOX/"
  warp /Applications/Warp.app/Contents/MacOS/ konsole "konsole --separate --workdir $SANDBOX" rio "rio --working-dir $SANDBOX" contour "contour working-directory $SANDBOX"
  rex $REX_APP/Contents/MacOS/Rex orca "user-data-dir=${TTHEME_ORCA_DATA:-$HOME/.cache/ttheme-compat-orca}" foot "foot --app-id=ttheme-sandbox"
  tecolot "Contents/MacOS/Tecolot -tthemeSandbox $SANDBOX")
typeset -gi LINUX=0
typeset -ga MEASURING=()
typeset -g COVERED=""
if [[ $OSTYPE == linux* ]]; then
  LINUX=1
  PATTERN[warp]='^warp-terminal'
fi

abandon() {
  trap '' HUP INT TERM
  (( ${#MEASURING} )) && { quit $MEASURING || : }
  exit $1
}

trap 'abandon 129' HUP
trap 'abandon 130' INT
trap 'abandon 143' TERM

installed() {
  if (( LINUX )); then
    [[ $1 == foot ]] && { (( $+commands[foot] && $+commands[sway] && $+commands[swaymsg] && $+commands[grim] && $+commands[jq] )); return }
    (( $+commands[Xvfb] && $+commands[xdotool] && $+commands[import] )) || return 1
    case $1 in
      ghostty|kitty|alacritty|rio|contour) (( $+commands[$1] )) ;;
      ghostty-tip) [[ -x $TIP/ghostty ]] ;;
      wezterm) (( $+commands[wezterm-gui] )) ;;
      warp) (( $+commands[warp-terminal] )) ;;
      konsole) (( $+commands[konsole] && $+commands[dbus-run-session] )) ;;
      *) return 1 ;;
    esac
    return
  fi
  case $1 in
    ghostty) [[ -d /Applications/Ghostty.app ]] ;;
    iterm2) [[ -d /Applications/iTerm.app ]] ;;
    wezterm) [[ -x ${TTHEME_WEZTERM_APP:-/Applications/WezTerm.app}/Contents/MacOS/wezterm-gui ]] ;;
    kitty) [[ -x ${TTHEME_KITTY_APP:-/Applications/kitty.app}/Contents/MacOS/kitty ]] ;;
    alacritty) [[ -x ${TTHEME_ALACRITTY_APP:-/Applications/Alacritty.app}/Contents/MacOS/alacritty ]] ;;
    warp) [[ -d /Applications/Warp.app ]] ;;
    terminal-app) [[ -d /System/Applications/Utilities/Terminal.app ]] ;;
    konsole) (( $+commands[konsole] && $+commands[dbus-run-session] && $+commands[Xvfb] && $+commands[xdotool] && $+commands[import] )) ;;
    rio) [[ -x ${TTHEME_RIO_APP:-/Applications/Rio.app}/Contents/MacOS/rio ]] ;;
    contour) [[ -x ${TTHEME_CONTOUR_APP:-/Applications/contour.app}/Contents/MacOS/contour ]] ;;
    rex) [[ -d $REX_APP && -x $REX_CLI ]] ;;
    orca) [[ -x ${TTHEME_ORCA_APP:-/Applications/Orca.app}/Contents/Resources/bin/orca ]] ;;
    tecolot) [[ -x ${TTHEME_TECOLOT_APP:-/Applications/Tecolot.app}/Contents/MacOS/Tecolot ]] ;;
    *) return 1 ;;
  esac
}

pids_of() {
  if [[ $1 == terminal-app ]]; then
    pgrep -x Terminal
  else
    pgrep -f -- $PATTERN[$1]
  fi | tr '\n' ' '
}

window_of() {
  osascript -l JavaScript -e "ObjC.import('CoreGraphics');
    const pids = '$1'.split(' ').filter(Boolean).map(Number);
    const all = ObjC.castRefToObject(\$.CGWindowListCopyWindowInfo(\$.kCGWindowListOptionOnScreenOnly, 0)).js
      .map(d => d.js).filter(d => d.kCGWindowLayer.js === 0 && pids.includes(d.kCGWindowOwnerPID.js));
    const name = (d) => d.kCGWindowName ? d.kCGWindowName.js : '';
    const big = (a, b) => b.kCGWindowBounds.js.Height.js - a.kCGWindowBounds.js.Height.js;
    const old = '$3'.split(' ');
    const w = all.filter(d => name(d).includes('$2')).sort(big)[0]
      || all.filter(d => !old.includes(String(d.kCGWindowNumber.js))).sort(big)[0];
    w ? w.kCGWindowNumber.js : ''"
}

windows_of() {
  osascript -l JavaScript -e "ObjC.import('CoreGraphics');
    const pids = '$1'.split(' ').filter(Boolean).map(Number);
    ObjC.castRefToObject(\$.CGWindowListCopyWindowInfo(0, 0)).js.map(d => d.js)
      .filter(d => pids.includes(d.kCGWindowOwnerPID.js)).map(d => d.kCGWindowNumber.js).join(' ')"
}

covered_of() {
  osascript -l JavaScript -e "ObjC.import('CoreGraphics');
    const all = ObjC.castRefToObject(\$.CGWindowListCopyWindowInfo(\$.kCGWindowListOptionOnScreenOnly, 0)).js.map(d => d.js);
    const at = all.findIndex(d => d.kCGWindowNumber.js === $1);
    const box = (d) => { const b = d.kCGWindowBounds.js; return [b.X.js, b.Y.js, b.X.js + b.Width.js, b.Y.js + b.Height.js] };
    const me = at < 0 ? null : box(all[at]);
    const above = me ? all.slice(0, at).filter(d => d.kCGWindowLayer.js === 0 && (d.kCGWindowAlpha ? d.kCGWindowAlpha.js : 1) > 0).map(box) : [];
    const steps = [...Array(9).keys()].map(i => (i + 0.5) / 9);
    const hid = (x, y) => above.some(o => x >= o[0] && x < o[2] && y >= o[1] && y < o[3]);
    !me || steps.every(u => steps.every(v => hid(me[0] + u * (me[2] - me[0]), me[1] + v * (me[3] - me[1])))) ? 'covered' : ''"
}

x_window() {
  local pid only
  for only in --onlyvisible ""; do
    for pid in ${=$(pids_of $1)}; do
      REPLY=$(DISPLAY=$XVFB xdotool search $only --pid $pid 2>/dev/null | tail -1) || REPLY=""
      if [[ -n $REPLY ]]; then
        return 0
      fi
    done
  done
  REPLY=""
  return 1
}

sample() {
  if (( LINUX )); then
    bun $ROOT/tests/compat/sample-png.ts $1
  else
    osascript -l JavaScript $ROOT/tests/compat/sample.js $1
  fi
}

sway_of() { SWAYSOCK=$SWAY_RUN/sway.sock swaymsg "$@" }

wayland_of() {
  local -a socket=($SWAY_RUN/wayland-<->(N))
  REPLY=${socket[1]:t}
  [[ -n $REPLY ]]
}

sway_rect() {
  local pid
  REPLY=""
  for pid in ${=$(pids_of $1)}; do
    REPLY=$(sway_of -t get_tree 2>/dev/null | jq -r --argjson pid $pid '.. | objects | select(.pid? == $pid) | .rect | "\(.x),\(.y) \(.width)x\(.height)"' 2>/dev/null | head -1)
    [[ -n $REPLY ]] && return 0
  done
  return 1
}

shoot() {
  local term=$1 title=$2 old=$3 shot=$4 wid REPLY rect
  if (( LINUX )) && [[ $term == foot ]]; then
    sway_rect $term || return 1
    rect=$REPLY
    wayland_of || return 1
    XDG_RUNTIME_DIR=$SWAY_RUN WAYLAND_DISPLAY=$REPLY grim -g $rect $shot 2>/dev/null
    return
  fi
  if (( LINUX )); then
    x_window $term || return 1
    DISPLAY=$XVFB import -window $REPLY $shot 2>/dev/null
    return
  fi
  wid=$(window_of "$(pids_of $term)" $title $old)
  [[ -n $wid ]] || return 1
  COVERED=$(covered_of $wid)
  screencapture -x -o -l $wid $shot
}

nudge() {
  local pid wid other REPLY
  if (( LINUX )) && [[ $1 == foot ]]; then
    wayland_of || return 1
    XDG_RUNTIME_DIR=$SWAY_RUN WAYLAND_DISPLAY=$REPLY foot --app-id=ttheme-nudge sleep 5 > /dev/null 2>&1 &!
    pid=$!
    for wid in {1..30}; do
      sway_of -t get_tree 2>/dev/null | jq -e '.. | objects | select(.app_id? == "ttheme-nudge")' > /dev/null 2>&1 && break
      sleep 0.1
    done
    sway_of '[app_id="ttheme-nudge"] focus' > /dev/null 2>&1 || { kill $pid 2>/dev/null; return 1 }
    sleep 0.3
    sway_of '[app_id="ttheme-sandbox"] focus' > /dev/null 2>&1
    sleep 0.3
    sway_of '[app_id="ttheme-nudge"] kill' > /dev/null 2>&1
    kill -KILL $pid 2>/dev/null
    return 0
  fi
  (( LINUX && $+commands[xmessage] )) || return 1
  x_window $1 || return 1
  wid=$REPLY
  DISPLAY=$XVFB xmessage -geometry +0+0 ttheme-compat > /dev/null 2>&1 &!
  pid=$!
  sleep 0.5
  other=$(DISPLAY=$XVFB xdotool search --class xmessage 2>/dev/null | tail -1)
  [[ -n $other ]] || { kill $pid 2>/dev/null; return 1 }
  DISPLAY=$XVFB xdotool windowfocus $wid; sleep 0.3
  DISPLAY=$XVFB xdotool windowfocus $other; sleep 0.3
  DISPLAY=$XVFB xdotool windowfocus $wid; sleep 0.3
  kill $pid 2>/dev/null
  return 0
}

serve() {
  local term=$1 title=$2 old=$3 req shot color i
  if [[ -e $SANDBOX/compat/focus.req ]]; then
    rm -f -- $SANDBOX/compat/focus.req
    if nudge $term; then
      print -r -- moved > $SANDBOX/compat/focus.done
    else
      print -r -- skip > $SANDBOX/compat/focus.done
    fi
  fi
  for req in $SANDBOX/compat/*.req(N); do
    sleep 0.4
    shot=$OUT/$term-${req:t:r}.png
    COVERED=""
    shoot $term $title "$old" $shot || continue
    if (( FRONT && ! LINUX )) && [[ -n $COVERED ]] && raise $term; then
      sleep 0.6
      COVERED=""
      shoot $term $title "$old" $shot || continue
    fi
    for i in 1 2 3; do
      color=$(sample $shot 2>/dev/null)
      [[ $color == *'#'* ]] && break
      sleep 0.3
    done
    print -r -- ${COVERED:+$COVERED }$color > $SANDBOX/compat/${req:t:r}.done
    rm -f -- $req
  done
}

quit() {
  local i
  case $1 in
    terminal-app)
      if (( ! $2 )); then
        pkill -x Terminal 2>/dev/null || :
        for i in {1..50}; do
          pgrep -x Terminal > /dev/null || break
          sleep 0.1
        done
      fi
      zsh $ROOT/tests/terminal-prefs.zsh restore
      ;;
    warp)
      if (( LINUX )); then
        pkill -f -- $PATTERN[warp] 2>/dev/null || :
      else
        rm -f -- $HOME/.warp/launch_configurations/ttheme-sandbox.yaml
      fi
      ;;
    rex) "$REX_CLI" --autostart=false kill ttheme-sandbox > /dev/null 2>&1 || : ;;
    orca) pkill -f -- ${TTHEME_ORCA_DATA:-$HOME/.cache/ttheme-compat-orca} 2>/dev/null || : ;;
    tecolot)
      pkill -f -- $PATTERN[tecolot] 2>/dev/null || :
      for i in {1..50}; do
        pgrep -f -- $PATTERN[tecolot] > /dev/null || break
        sleep 0.1
      done
      zsh $ROOT/tests/terminal-prefs.zsh restore com.tirania.Tecolot
      ;;
    *) pkill -f -- $PATTERN[$1] 2>/dev/null || : ;;
  esac
  (( LINUX )) && { pkill -f -- "Xvfb $XVFB " 2>/dev/null || : }
  (( LINUX )) && { pkill -f -- "sway -c $SWAY_RUN/config" 2>/dev/null || : }
  return 0
}

measure() {
  local term=$1 hook i title=ttheme-compat-$1-$$ was=0 old="" raised=0
  local -a env=()
  (( LINUX )) || [[ $term == (konsole|rex) ]] || old=$(windows_of "$(pids_of $term)")
  if [[ $term == terminal-app ]]; then
    pgrep -x Terminal > /dev/null && was=1
    zsh $ROOT/tests/terminal-prefs.zsh save
    defaults write com.apple.Terminal 'Default Window Settings' Basic
    defaults write com.apple.Terminal 'Startup Window Settings' Basic
  fi
  [[ $term == ghostty-tip ]] && env=(PATH=$TIP:$PATH)
  hook=$(mktemp "${TMPDIR:-/tmp}/ttheme-compat.XXXXXX")
  print -rl -- "typeset -g CC_ADAPTER=$ADAPTER[$term] CC_TITLE=$title" "source ${(q)ROOT}/tests/compat/cases.zsh" > $hook
  MEASURING=($term $was)
  if ! env $env zsh $ROOT/tests/sandbox.zsh --behind ${=FLAG[$term]} --zshenv $hook ttheme-project@ttheme/vocaloid/hatsune-miku ttheme-project@ttheme/evangelion/souryuu-asuka-langley ttheme-project@ttheme/evangelion/ayanami-rei > /dev/null; then
    rm -f $hook
    { quit $term $was } always { MEASURING=() }
    print -u2 "$term: the sandbox never started it"
    return 1
  fi
  rm -f $hook
  for i in {1..900}; do
    [[ -e $SANDBOX/compat/done ]] && break
    [[ -d $SANDBOX/compat ]] && serve $term $title "$old"
    (( FRONT && ! LINUX && ! raised && i % 10 == 1 )) && raise $term && raised=1
    sleep 0.1
  done
  { quit $term $was } always { MEASURING=() }
  [[ -e $SANDBOX/compat/done ]] || { print -u2 "$term: the cases never finished"; return 1 }
  cp $SANDBOX/compat/results $OUT/$term.tsv
  [[ -s $SANDBOX/compat/errors ]] && cp $SANDBOX/compat/errors $OUT/$term.err
  return 0
}

column_of() {
  local -a head=(${=${(f)"$(<$EXPECT)"}[1]})
  REPLY=${head[(Ie)$1]}
}

expected() {
  local line
  column_of $1
  (( REPLY )) || { REPLY='?'; return }
  local -i col=$REPLY
  for line in ${(f)"$(<$EXPECT)"}; do
    [[ ${${=line}[1]} == $2 ]] && { REPLY=${${=line}[col]}; return }
  done
  REPLY='?'
}

update() {
  local term=$1 line id
  local -A got
  for line in ${(f)"$(<$OUT/$term.tsv)"}; do got[${line%%$'\t'*}]=${${(s:	:)line}[2]}; done
  column_of $term
  local -i col=$REPLY
  local -a out=()
  for line in ${(f)"$(<$EXPECT)"}; do
    local -a f=(${=line})
    [[ -n ${got[$f[1]]} && ( ${got[$f[1]]} != skip || $f[col] == '?' ) ]] && f[col]=$got[$f[1]]
    out+=("${(j:	:)f}")
  done
  print -rl -- $out > $EXPECT
}

report() {
  local -a terms=($@) cases=(${${(f)"$(<$EXPECT)"}[2,-1]%%$'\t'*})
  local term id line mark want got detail REPLY
  local -i broken=0
  local -a better=()
  local -A result note
  for term in $terms; do
    [[ -r $OUT/$term.tsv ]] || continue
    for line in ${(f)"$(<$OUT/$term.tsv)"}; do
      local -a f=("${(@s:	:)line}")
      result[$term.$f[1]]=$f[2] note[$term.$f[1]]=$f[3]
    done
  done
  printf '%-15s' case; printf ' %-13s' $terms; print
  for id in $cases; do
    printf '%-15s' $id
    for term in $terms; do
      got=${result[$term.$id]:-}
      expected $term $id
      want=$REPLY
      if [[ -z $got ]]; then mark="  (not run)"
      elif [[ $got == skip && $want != skip ]]; then mark="  skip"
      elif [[ $want == '?' ]]; then mark="? $got"
      elif [[ $got == $want ]]; then [[ $got == pass ]] && mark="✓ pass" || mark="– $got"
      elif [[ $want == pass ]]; then mark="✗ $got"; broken+=1
      else mark="+ $got"; better+=("$term $id: $want → $got — ${note[$term.$id]}")
      fi
      printf ' %-13s' $mark
    done
    print
  done
  print
  for term in $terms; do
    for id in $cases; do
      got=${result[$term.$id]:-}
      expected $term $id
      [[ -n $got && $got != $REPLY ]] && print -r -- "$term $id: $got — ${note[$term.$id]}"
    done
    [[ -s $OUT/$term.err ]] && print -r -- "$term stderr: $(<$OUT/$term.err)"
    drift $term && print -r -- "$REPLY: a difference may be the new release"
  done
  print -r -- "✓ as expected – known gap ✗ regression + better than expected ? not measured before, skip: not measurable this run — screenshots in $OUT"
  print -rn -- ${(F)better}${better:+$'\n'} >> $OUT/better.log
  (( ! broken ))
}

version_of() {
  local app=""
  REPLY=""
  if (( LINUX )); then
    case $1 in
      ghostty) REPLY=$(ghostty +version 2>/dev/null | head -1) ;;
      ghostty-tip) REPLY=$($TIP/ghostty +version 2>/dev/null | head -1) ;;
      kitty) REPLY=$(kitty --version 2>/dev/null) ;;
      alacritty) REPLY=$(alacritty --version 2>/dev/null) ;;
      wezterm) REPLY=$(wezterm --version 2>/dev/null) ;;
      warp) REPLY=$(dpkg-query -W -f '${Version}' warp-terminal 2>/dev/null) ;;
      rio) REPLY=$(rio --version 2>/dev/null) ;;
      contour) REPLY=$(contour version 2>/dev/null | head -1) ;;
      foot) REPLY=$(foot --version 2>/dev/null | head -1) && REPLY="foot ${${REPLY#foot version: }%% *}" ;;
      konsole) REPLY=$(QT_QPA_PLATFORM=offscreen konsole --version 2>/dev/null | head -1) ;;
    esac
  else
    case $1 in
      ghostty) app=/Applications/Ghostty.app ;;
      iterm2) app=/Applications/iTerm.app ;;
      wezterm) app=${TTHEME_WEZTERM_APP:-/Applications/WezTerm.app} ;;
      kitty) app=${TTHEME_KITTY_APP:-/Applications/kitty.app} ;;
      alacritty) app=${TTHEME_ALACRITTY_APP:-/Applications/Alacritty.app} ;;
      warp) app=/Applications/Warp.app ;;
      terminal-app) app=/System/Applications/Utilities/Terminal.app ;;
      rio) app=${TTHEME_RIO_APP:-/Applications/Rio.app} ;;
      contour) app=${TTHEME_CONTOUR_APP:-/Applications/contour.app} ;;
      rex) app=$REX_APP ;;
      orca) app=${TTHEME_ORCA_APP:-/Applications/Orca.app} ;;
      tecolot) app=${TTHEME_TECOLOT_APP:-/Applications/Tecolot.app} ;;
    esac
    [[ -n $app ]] && REPLY=$(defaults read $app/Contents/Info.plist CFBundleShortVersionString 2>/dev/null)
    [[ $1 == wezterm && -x $app/Contents/MacOS/wezterm ]] && REPLY=$($app/Contents/MacOS/wezterm --version 2>/dev/null) && REPLY=${REPLY#wezterm }
  fi
  REPLY=${${REPLY//[[:space:]]/ }:-?}
}

versions() {
  local term REPLY
  for term in $@; do
    version_of $term
    print -r -- "$term: $REPLY"
  done
}

commit_of() {
  REPLY=${TTHEME_COMPAT_COMMIT:-}
  [[ -n $REPLY ]] && return
  REPLY=$(git -C $ROOT rev-parse --short=10 HEAD 2>/dev/null) || { REPLY='?'; return }
  git -C $ROOT diff --quiet HEAD 2>/dev/null || REPLY+=+
}

record() {
  local term=$1 file=$ROOT/tests/compat/measured.tsv REPLY version day
  version_of $term
  version=$REPLY
  commit_of
  day=$(date -u +%Y-%m-%d)
  [[ -r $file ]] || print -r -- $'expect\tterminal\tversion\tmeasured\tcommit' > $file
  local -a rows=("${(@f)$(<$file)}")
  local head=$rows[1]
  rows=(${rows[2,-1]:#${EXPECT:t:r}$'\t'$term$'\t'*})
  rows+=("${EXPECT:t:r}"$'\t'"$term"$'\t'"$version"$'\t'"$day"$'\t'"$REPLY")
  print -rl -- $head ${(o)rows} > $file
}

newest() {
  [[ -n ${TTHEME_COMPAT_BUILD_ARGS-} ]] && return
  typeset -g TTHEME_COMPAT_BUILD_ARGS
  TTHEME_COMPAT_BUILD_ARGS=$(zsh $ROOT/tests/compat/latest.zsh) && [[ -n $TTHEME_COMPAT_BUILD_ARGS ]] ||
    { print -u2 "compat: the newest releases could not be read, which needs gh signed in or GH_TOKEN"; return 1 }
}

in_container() {
  local image=$1 tag=ttheme-$1 log=$OUT/$1.build.log arg REPLY
  local -a build=()
  shift
  (( $+commands[docker] )) || { print -u2 "$image: these cases run in a container, which needs Docker"; return 1 }
  if [[ $image == (linux|contour|wezterm|konsole|foot) ]]; then
    newest || return 1
    for arg in ${=TTHEME_COMPAT_BUILD_ARGS}; do build+=(--build-arg $arg); done
  fi
  print -r -- "$image: building tests/compat/$image.Dockerfile…${build:+ ${(j: :)${=TTHEME_COMPAT_BUILD_ARGS}}}"
  if ! docker build --progress=plain -t $tag $build -f "$ROOT/tests/compat/$image.Dockerfile" "$ROOT/tests/compat" > $log 2>&1; then
    print -u2 -r -- "$image: the image never built — the end of $log:"
    tail -n 60 $log >&2
    return 1
  fi
  commit_of
  docker run --rm -v "$ROOT":/work -v "$OUT":"$OUT" -e TTHEME_COMPAT_OUT="$OUT" -e TTHEME_COMPAT_COMMIT="$REPLY" $tag zsh tests/compat.zsh $@
}

raise() {
  local pid
  for pid in ${=$(pids_of $1)}; do
    osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true" > /dev/null 2>&1 && return 0
  done
  return 1
}

newest_of() {
  local feed
  REPLY=""
  case $1 in
    kitty) REPLY=$(gh api repos/kovidgoyal/kitty/releases/latest --jq .tag_name 2>/dev/null) ;;
    alacritty) REPLY=$(gh api repos/alacritty/alacritty/releases/latest --jq .tag_name 2>/dev/null) ;;
    rio) REPLY=$(gh api repos/raphamorim/rio/releases/latest --jq .tag_name 2>/dev/null) ;;
    tecolot) REPLY=$(gh api repos/migueldeicaza/tecolot/releases/latest --jq .tag_name 2>/dev/null) ;;
    ghostty) REPLY=$(gh api 'repos/ghostty-org/ghostty/tags?per_page=100' --jq '.[].name' 2>/dev/null | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1) ;;
    wezterm) REPLY=$(gh api repos/wezterm/wezterm/releases/tags/nightly --jq '.assets[] | select(.name == "WezTerm-macos-nightly.zip") | .updated_at[:10]' 2>/dev/null) && REPLY=${REPLY//-/} ;;
    iterm2) feed=$(curl -fsSL --max-time 10 https://iterm2.com/appcasts/final_modern.xml 2>/dev/null) && REPLY=${${(M)${(f)feed}:#*<title>Version *}[1]} && REPLY=${${REPLY#*<title>Version }%%<*} ;;
    warp) REPLY=$(curl -fsSL --max-time 10 https://releases.warp.dev/linux/deb/dists/stable/main/binary-amd64/Packages 2>/dev/null |
      awk '$1 == "Package:" { name = $2 } $1 == "Version:" && name == "warp-terminal" { print $2 }' | sort -V | tail -1) && REPLY=${REPLY/.stable/} ;;
  esac
  REPLY=${REPLY#v}
  [[ -n $REPLY ]]
}

behind() {
  local term=$1 have newest
  version_of $term
  have=$REPLY
  newest_of $term || return 1
  newest=$REPLY
  if [[ $term == wezterm ]]; then
    local -i built uploaded
    zmodload zsh/datetime
    strftime -r -s built %Y%m%d ${have%%-*} 2>/dev/null && strftime -r -s uploaded %Y%m%d $newest 2>/dev/null || return 1
    (( uploaded - built > 2 * 86400 )) || return 1
    have=${have%%-*}
  fi
  [[ $term == ghostty && $have != [0-9]##.[0-9]##.[0-9]## ]] && return 1
  [[ $have != '?' && $have != $newest && $(print -l -- $have $newest | sort -V | tail -1) == $newest ]] || return 1
  REPLY="$term $have is installed, but ${${term:#wezterm}:+$newest}${${(M)term:#wezterm}:+the nightly of $newest} is out"
}

drift() {
  local term=$1 how=${2:-is what ran} row file=$ROOT/tests/compat/measured.tsv
  version_of $term
  [[ -r $file && $REPLY != '?' ]] || return 1
  row=${(M)${(f)"$(<$file)"}:#${EXPECT:t:r}$'\t'$term$'\t'*}
  [[ ${${(s:	:)row}[3]} != $REPLY ]] || return 1
  REPLY="$term $REPLY $how, but tests/compat/${EXPECT:t} was measured on ${${(s:	:)row}[3]:-no version}${row:+ (${${(s:	:)row}[4]})}"
}

stale() {
  local term REPLY
  for term in $TERMINALS; do
    installed $term || continue
    (( LINUX )) || ! behind $term || print -r -- "compat: $REPLY, so update it and run mise run compat --front --update $term"
    drift $term 'is installed' && print -r -- "compat: $REPLY, so run mise run compat --front --update $term"
  done
  return 0
}

main() {
  local -a upd linux old
  zparseopts -D -E -F -- -update=upd -linux=linux -stale=old -front=front || { print -u2 "usage: compat [--update] [--front] [--linux | --stale] [terminal…]"; return 1 }
  typeset -gi FRONT=$#front
  (( ! $#old )) || { stale; return 0 }
  if (( $#linux )); then
    EXPECT=$ROOT/tests/compat/expect-linux.tsv
    TERMINALS=($LINUX_TERMINALS)
  fi
  local -a terms=(${@:-$TERMINALS}) ran=() missed=()
  local term contained=0
  for term in $terms; do
    (( ${TERMINALS[(Ie)$term]} )) || { print -u2 "unknown terminal $term — one of $TERMINALS"; return 1 }
  done
  mkdir -p $OUT
  [[ -n $TTHEME_COMPAT_IMAGE ]] || rm -rf -- $OUT/*(N)
  if (( $#linux )) && [[ $TTHEME_COMPAT_IMAGE != (linux|contour|wezterm|foot) ]]; then
    if (( ${terms[(Ie)contour]} )); then
      terms=(${terms:#contour})
      in_container contour $upd --linux contour || contained=1
      (( ${#terms} )) || return $contained
    fi
    if (( ${terms[(Ie)wezterm]} )); then
      terms=(${terms:#wezterm})
      in_container wezterm $upd --linux wezterm || contained=1
      (( ${#terms} )) || return $contained
    fi
    if (( ${terms[(Ie)foot]} )); then
      terms=(${terms:#foot})
      in_container foot $upd --linux foot || contained=1
      (( ${#terms} )) || return $contained
    fi
    in_container linux $upd --linux $terms && (( ! contained ))
    return
  fi
  if (( ! $#linux && $# && ${terms[(Ie)konsole]} )) && ! installed konsole && (( $+commands[docker] )); then
    terms=(${terms:#konsole})
    in_container konsole $upd konsole || contained=1
    (( ${#terms} )) || return $contained
  fi
  if (( ! $#linux && $# && ${terms[(Ie)konsole-old]} )) && (( $+commands[docker] )); then
    terms=(${terms:#konsole-old})
    in_container konsole-old $upd konsole || contained=1
    (( ${#terms} )) || return $contained
  fi
  (( $#linux )) && versions $terms
  for term in $terms; do
    if ! installed $term; then
      print -r -- "$term: not installed, skipped"
      continue
    fi
    print -r -- "$term: running the cases…"
    if measure $term; then
      ran+=($term)
    else
      missed+=($term)
    fi
  done
  (( ${#ran} )) || return 1
  if (( $#upd )); then
    for term in $ran; do
      update $term
      record $term
    done
  fi
  report $ran $missed && (( ! contained && ! ${#missed} ))
}

main $@
