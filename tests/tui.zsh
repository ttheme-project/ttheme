#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

if ! command -v tmux > /dev/null 2>&1; then
  print "tui skipped — no tmux on this machine"
  exit 0
fi

typeset -g ROOT=${${(%):-%x}:A:h:h}
typeset -g SOCKET=ttheme-tui-$$
typeset -g SCREENS=$ROOT/tests/screens
typeset -g FIXTURE=$ROOT/tests/fixture
typeset -g COLS=100 ROWS=24
typeset -gi PAINTED=0

typeset -gA STATES=(
  empty  ''
  few    'ttheme-project@ttheme/lumen-song/korund ttheme-project@ttheme/briarwood-rocks/kipa'
  marketplace 'ttheme-project@ttheme/lumen-song/korund fix@shop/neon/arcade fix@shop/dusk'
  pinned 'ttheme-project@ttheme/lumen-song/korund ttheme-project@ttheme/briarwood-rocks/kipa'
)

typeset -ga SCENARIOS=(
  'browse-empty    empty  browse'
  'browse-filter   few    browse   k i@(1/6'
  'browse-picked   few    browse   do:open do:open to:browse/palettes=briony do:pick'
  'browse-review   few    browse   do:open do:open to:browse/palettes=briony do:pick do:select wait:browse/review'
  'browse-series   few    browse   do:open do:pick'
  'browse-panel   marketplace browse   to:browse/marketplaces=fix@shop do:open'
  'browse-marketplaces  marketplace browse   Down DC'
  'browse-keys     few    browse   do:help wait:browse/keys do:help wait:browse/help'
  'browse-search   few    browse   to:browse/marketplaces=search do:select wait:browse/search'
  'browse-add      few    browse   to:browse/marketplaces=new do:select wait:browse/add b o b Enter@give'
  'hub-few         few    hub'
  'hub-empty       empty  hub'
  'hub-browse      few    hub      do:next wait:browse/marketplaces'
  'hub-ask         few    hub      do:next wait:browse/marketplaces do:open do:open to:browse/palettes=briony do:pick Tab@Apply'
  'hub-back        few    hub      to:preview/palettes=lumen-song do:select do:next wait:browse/marketplaces BTab wait:preview/palettes'
  'hub-keys        few    hub      do:help wait:preview/keys do:help wait:preview/help'
  'hub-fold-hover  few    hub      move:4:7 Down'
  'preview-open    few    hub  to:preview/palettes=lumen-song do:select'
  'config-open     few    hub  do:settings wait:config/settings'
  'config-choices  few    hub  do:settings wait:config/settings to:config/settings=Rating do:next'
  'config-changed  few    hub  do:settings wait:config/settings to:config/settings=Blur do:next do:next'
  'config-leave    few    hub  do:settings wait:config/settings to:config/settings=Blur do:next do:switch wait:config/leave'
  'config-keys     few    hub  do:settings wait:config/settings do:help wait:config/keys do:help wait:config/help'
  'preview-group   marketplace hub  do:group to:preview/group=TTHEME_GROUP:marketplace do:pick'
  'preview-sample  few    hub  to:preview/palettes=lumen-song do:select to:preview/palettes=korund do:select wait:preview/edit-colors do:next do:next do:select wait:preview/sample'
  'theme-edit      few    hub  to:preview/palettes=lumen-song do:select to:preview/palettes=korund do:select wait:preview/edit-colors'
  'theme-editor    few    hub  to:preview/palettes=lumen-song do:select to:preview/palettes=korund do:select wait:preview/edit-colors do:next do:select wait:edit/slots'
  'theme-keys      few    hub  to:preview/palettes=lumen-song do:select to:preview/palettes=korund do:select wait:preview/edit-colors do:help wait:preview/help'
  'editor-keys     few    hub  to:preview/palettes=lumen-song do:select to:preview/palettes=korund do:select wait:preview/edit-colors do:next do:select wait:edit/slots do:help wait:edit/keys do:help wait:edit/help'
  'browse-marketplace   marketplace browse   to:browse/marketplaces=fix@shop do:open do:open to:browse/palettes=arcade'
  'preview-marketplace  marketplace hub  Down Enter Down'
  'hub-marketplace      marketplace hub'
  'pins-map        pinned pins'
  'pin-scope       pinned pin      Enter Down S-Enter@PIN Left'
  'pin-repo        pinned pin-deep Enter Down S-Enter@PIN Right'
  'pin-ssh         pinned pin-ssh  Enter Down S-Enter@PIN'
  'unpin-choose    pinned unpin    Right'
)

fixture_home() {
  local state=$1 home
  home=$(mktemp -d)
  env -i PATH=$PATH HOME=$home XDG_CONFIG_HOME=$home TTHEME_AUTO_UPDATE=off ZDOTDIR=$home GHOSTTY_RESOURCES_DIR=x \
    node $ROOT/bin/ttheme.js init --yes < /dev/null > /dev/null
  perl -pi -e 's/^: \$\{TTHEME_MODE:=system\}$/: \$\{TTHEME_MODE:=dark\}/' $home/ttheme/config.zsh
  env -i PATH=$PATH HOME=$home XDG_CONFIG_HOME=$home TTHEME_AUTO_UPDATE=off \
    node $ROOT/bin/ttheme.js sync > /dev/null
  cp $FIXTURE/builtin.json $home/.local/share/ttheme/current/
  mkdir -p $home/.cache/ttheme
  cp $FIXTURE/commons.json $home/.cache/ttheme/
  if [[ $state == marketplace ]]; then
    cp -R $ROOT/tests/marketplace $home/shop
    env -i PATH=$PATH HOME=$home XDG_CONFIG_HOME=$home TTHEME_AUTO_UPDATE=off \
      node $ROOT/bin/ttheme.js marketplace add $home/shop > /dev/null
  fi
  local -a palettes=(${=STATES[$state]})
  if (( ${#palettes} )); then
    env -i PATH=$PATH HOME=$home XDG_CONFIG_HOME=$home TTHEME_AUTO_UPDATE=off \
      node $ROOT/bin/ttheme.js add $palettes > /dev/null
  fi
  if [[ $state == pinned ]]; then
    mkdir -p $home/work/.git $home/work/api/v2 $home/work/site $home/notes
    print -l '~/work/**  ttheme-project@ttheme/lumen-song/korund' '~/work/site  ttheme-project@ttheme/briarwood-rocks/kipa' '~/notes/**  ttheme-project@ttheme/briarwood-rocks/rue' '/nonexistent-ttheme/archive/**  ttheme-project@ttheme/briarwood-rocks/kipa' 'ssh:teal  ttheme-project@ttheme/lumen-song/korund' 'ssh:*.prod  ttheme-project@ttheme/briarwood-rocks/kipa' > $home/ttheme/pins
  fi
  print -r -- $home
}

command_for() {
  local target=$1 home=$2
  case $target in
    browse) print -r -- "node $ROOT/bin/ttheme.js $target" ;;
    edit:?*) print -r -- "node $ROOT/bin/ttheme.js edit ${target#edit:}" ;;
    kit:?*) print -r -- "bun $ROOT/tests/kit.ts ${target#kit:}" ;;
    hub) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; ttheme" ;;
    pins) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; cd ~/work/api/v2; ttheme pins" ;;
    pin) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; cd ~/work; ttheme pin" ;;
    pin-deep) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; cd ~/work/api/v2; ttheme pin" ;;
    pin-ssh) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; cd ~/work; ttheme pin ssh:teal" ;;
    unpin) print -r -- "source $home/.local/share/ttheme/ttheme.zsh; cd ~/work/site; ttheme unpin" ;;
    *) print -u2 "unknown target $target"; return 1 ;;
  esac
}

scenario_env() {
  reply=(XDG_CONFIG_HOME=$1 XDG_DATA_HOME=$1/.local/share XDG_STATE_HOME=$1/.local/state XDG_CACHE_HOME=$1/.cache HOME=$1 TTHEME_FORCE=1 TTHEME_GROUP=work TTHEME_SORT=abc TTHEME_ANNOUNCE=0 TTHEME_MARKETPLACE_LOOKUP=off TTHEME_NAME_LOOKUP=off TTHEME_AUTO_UPDATE=off TTHEME_KEYS=${KEYS:-text} TTHEME_SNAPSHOT=$1/snapshots.jsonl)
}

settle() {
  local before='' after='' i
  for i in {1..80}; do
    after=$(tmux -L $SOCKET capture-pane -p 2>/dev/null) || return 0
    [[ -n ${after//[[:space:]]/} && $after == $before ]] && return 0
    before=$after
    sleep 0.12
  done
}

await() {
  local i
  for i in {1..150}; do
    tmux -L $SOCKET capture-pane -p 2>/dev/null | grep -qF -- "$1" && return 0
    sleep 0.1
  done
  print -u2 "      $1 never showed"
  return 1
}

normalize() {
  expand -t 8 |
    sed -E -e 's/Search….*│$/Search… ‹hint› │/' -e t -e 's/Search….*/Search… ‹hint›/' |
    sed -E -e 's/ {4,}(([^ ]| {1,3}[^ ])* {0,3}v[0-9]+\.[0-9]+\.[0-9]+)/    \1/' -e 's/v[0-9]+\.[0-9]+\.[0-9]+/v‹version›/' |
    sed -e 's/[[:space:]]*$//' |
    awk 'BEGIN{n=0} {lines[n++]=$0} END{while(n>0 && lines[n-1]=="") n--; for(i=0;i<n;i++) print lines[i]}'
}

typeset -gA TMUX_KEYS=(
  ' ' Space space Space enter Enter esc Escape tab Tab shift-tab BTab backspace BSpace
  up Up down Down left Left right Right shift-left S-Left shift-right S-Right
  pgup PPage pgdn NPage home Home end End shift-enter $'\e[13;2u'
)

tmux_key() {
  if (( ${+TMUX_KEYS[$1]} )); then
    print -r -- $TMUX_KEYS[$1]
  elif [[ $1 == ctrl-? ]]; then
    print -r -- C-${1#ctrl-}
  elif [[ $1 == alt-? ]]; then
    print -r -- M-${1#alt-}
  else
    print -r -- $1
  fi
}

frames() {
  if [[ -f $SNAP ]]; then
    print -r -- $(( $(wc -l < $SNAP) ))
  else
    print 0
  fi
}

last_frame() {
  frame $(frames)
}

frame() {
  (( $1 )) && sed -n "${1}p" $SNAP
}

typeset -g FREE_KEYS='[$c.actions[0:$i][] | .keys[]] as $taken | [$c.actions[$i].keys[] | select(. != "any" and (test("^\\[.+\\]$") | not)) | select(. as $k | $taken | index($k) | not)]'

keys_of() {
  last_frame | jq -r --arg id $1 --arg name $2 "
    first(.components[] | select(.id == \$id)) as \$c
    | (\$c.actions | map(.name) | index(\$name)) as \$i
    | if \$i == null then empty else ${FREE_KEYS}[] end"
}

press() {
  local n i was
  n=$(frames)
  was=$(frame $n | jq -c '{pid: (.pid // 0), keys: (.keys // 0)}')
  tmux -L $SOCKET send-keys -- "$(tmux_key $1)"
  for i in {1..150}; do
    if (( $(frames) > n )) &&
      tail -n +$(( n + 1 )) $SNAP | jq -e --argjson was ${was:-'{"pid":0,"keys":0}'} 'select(.pid != $was.pid or .keys > $was.keys)' > /dev/null; then
      return 0
    fi
    sleep 0.05
  done
  print -u2 "      no frame came after the key $1"
  return 1
}

wait_focus() {
  local i
  for i in {1..150}; do
    [[ $(last_frame | jq -r '.focused // empty') == $1 ]] && return 0
    sleep 0.05
  done
  print -u2 "      wait:$1 — $1 never took the focus, $(last_frame | jq -r '.focused // "no screen"') has it"
  return 1
}

spot() {
  last_frame | jq -r --arg id $1 --arg want $2 '
    if .focused != $id then "focus \(.focused)" else
      (first(.components[] | select(.id == $id)) // null) as $c
      | if $c == null then "missing"
        else [$c.items[]? | select(.value == $want or .label == $want)] as $hits
        | if ($hits | length) == 0 then "none"
          elif ($hits | length) > 1 then "ambiguous"
          elif $hits[0].value == $c.value then "here"
          else "away \($c.value // "")" end end end'
}

walk() {
  local id=$1 want=$2 key=$3 state i
  local -a seen
  for i in {1..300}; do
    state=$(spot $id $want)
    [[ $state == here ]] && return 0
    [[ $state == 'away '* ]] || return 2
    (( ${seen[(Ie)${state#away }]} )) && return 1
    seen+=(${state#away })
    press $key || return 2
  done
  return 1
}

reach() {
  local id=${1%%=*} want=${1#*=} state key across
  local -a moves crosses
  state=$(spot $id $want)
  case $state in
    here) return 0 ;;
    focus*) print -u2 "      to:$1 — ${state#focus } has the focus, not $id: reach it first with do: or wait: for it"; return 1 ;;
    none) print -u2 "      to:$1 — $id lists no item whose value or label is $want"; return 1 ;;
    ambiguous) print -u2 "      to:$1 — several items in $id are labelled $want: name one by its value"; return 1 ;;
    away*) ;;
    *) print -u2 "      to:$1 — the screen gives no snapshot of $id"; return 1 ;;
  esac
  moves=(${(f)"$(keys_of $id move)"})
  (( ${#moves} )) || { print -u2 "      to:$1 — $id has no move action with a key of its own"; return 1 }
  crosses=(${(f)"$(last_frame | jq -r --arg id $id 'first(.components[] | select(.id == $id)) | .seek[]?')"})
  for across in '' $crosses; do
    if [[ -n $across ]]; then
      key=$(keys_of $id $across | head -n 1)
      [[ -n $key ]] && { press $key || return 1 }
    fi
    for key in $moves; do
      walk $id $want $key
      case $? in
        0) return 0 ;;
        2) print -u2 "      to:$1 — $id lost the focus on the way"; return 1 ;;
      esac
    done
  done
  print -u2 "      to:$1 — moving through $id with ${(j:, :)moves}${crosses:+ across ${(j:, :)crosses}} never reached $want"
  return 1
}

act() {
  local key focused
  focused=$(last_frame | jq -r '.focused // empty')
  key=$(keys_of "$focused" $1 | head -n 1)
  if [[ -z $key ]]; then
    if last_frame | jq -e --arg f "$focused" --arg name $1 'first(.components[] | select(.id == $f)) | .actions | map(.name) | index($name) != null' > /dev/null; then
      print -u2 "      do:$1 — every key of $1 in $focused is taken by an action before it now: press that one first or name the key"
    else
      print -u2 "      do:$1 — ${focused:-the screen} has no action $1 now"
    fi
    return 1
  fi
  press $key
}

capture() {
  local state=$1 target=$2; shift 2
  local home cmd key
  local -a reply paint=(NO_COLOR=1) at
  (( PAINTED )) && paint=(COLORTERM=truecolor)
  home=$(fixture_home $state)
  typeset -g SNAP=$home/snapshots.jsonl
  {
    cmd=$(command_for $target $home)
    scenario_env $home
    tmux -L $SOCKET kill-server 2>/dev/null || true
    env -u TERM_PROGRAM -u TERM_PROGRAM_VERSION tmux -L $SOCKET new-session -d -x $COLS -y $ROWS \
      "env -u GHOSTTY_RESOURCES_DIR -u KITTY_WINDOW_ID -u WEZTERM_PANE -u ALACRITTY_WINDOW_ID -u ITERM_SESSION_ID -u NO_COLOR $reply $paint zsh -f -c '${cmd}; sleep 60'"
    settle
    for key in "$@"; do
      if [[ $key == (to|do|wait):?* ]]; then
        case $key in
          to:*) reach ${key#to:} || return 1 ;;
          do:*) act ${key#do:} || return 1 ;;
          wait:*) wait_focus ${key#wait:} || return 1 ;;
        esac
        settle
        continue
      elif [[ $key == move:* ]]; then
        at=(${(s.:.)key})
        tmux -L $SOCKET send-keys -- $'\e[<35;'$at[2]';'$at[3]'M'
      elif [[ ${key%%@*} == S-Enter ]]; then
        tmux -L $SOCKET send-keys -- $'\e[13;2u'
      else
        tmux -L $SOCKET send-keys -- "${key%%@*}"
      fi
      [[ $key == *@* ]] && await "${key#*@}"
      settle
    done
    if (( PAINTED )); then
      tmux -L $SOCKET capture-pane -e -p -N
    else
      tmux -L $SOCKET capture-pane -p | normalize
    fi
  } always {
    tmux -L $SOCKET kill-server 2>/dev/null || true
    rm -f ${TMUX_TMPDIR:-/tmp}/tmux-$UID/$SOCKET
    rm -rf $home
  }
}

scenario_fields() {
  local line
  for line in $SCENARIOS; do
    local -a parts=(${=line})
    [[ $parts[1] == $1 ]] && { print -r -- $line; return 0 }
  done
  return 1
}

chosen() {
  local line pat
  reply=()
  for line in $SCENARIOS; do
    local -a parts=(${=line})
    if (( $# == 0 )); then
      reply+=($line)
      continue
    fi
    for pat in $@; do
      [[ $parts[1] == ${~pat} ]] && { reply+=($line); break }
    done
  done
  (( ${#reply} )) && return 0
  print -u2 "no scenario matches ${(j: :)@} — try one of:"
  for line in $SCENARIOS; do print -u2 "  ${${=line}[1]}"; done
  return 1
}

run() {
  local mode=$1 line name failed=0 lost=0 golden actual shots most n=0
  local -a reply
  shift
  chosen $@
  local -a picked=($reply)
  mkdir -p $SCREENS
  shots=$(mktemp -d)
  most=${TTHEME_WORKERS:-$(getconf _NPROCESSORS_ONLN)}
  zmodload -F zsh/parameter p:jobstates
  {
    for line in $picked; do
      (( ++n ))
      while (( ${#jobstates} >= most )); do sleep 0.05; done
      (
        local -a parts=(${=line})
        SOCKET=ttheme-tui-$$-$n
        capture $parts[2] $parts[3] ${parts[4,-1]} > $shots/$n 2> $shots/$n.err || : > $shots/$n.lost
      ) &
    done
    wait
    n=0
    for line in $picked; do
      (( ++n ))
      name=${${=line}[1]}
      golden=$SCREENS/$name.txt
      [[ -s $shots/$n.err ]] && cat $shots/$n.err >&2
      if [[ -e $shots/$n.lost ]]; then
        print -u2 "  ✗ $name — a key's screen never came"
        lost=1
        continue
      fi
      actual=$(<$shots/$n)
      if [[ $mode == update ]]; then
        print -r -- $actual > $golden
        print "  updated $name"
      elif [[ ! -f $golden ]]; then
        print -u2 "  ✗ $name — no golden screen, run \`mise run tui --update\`"
        failed=1
      elif [[ $actual == "$(<$golden)" ]]; then
        print "  ✓ $name"
      else
        print -u2 "  ✗ $name"
        diff $golden =(print -r -- $actual) | sed 's/^/      /' >&2 || true
        failed=1
      fi
    done
  } always {
    rm -rf $shots
  }
  (( lost )) && print -u2 "\ntui: a screen never drew the text a key waits for, the word after @ in tests/tui.zsh's SCENARIOS"
  (( failed )) && print -u2 "\ntui: screens changed — look at the diff, then \`mise run tui --update${*:+ ${(j: :)${(q)@}}}\` if it is right"
  (( lost || failed )) && return 1
  print "\ntui ok — ${#picked} screens"
}

look() {
  local what=$1 size=$2 state=few target line out='' against='' here=$ROOT old l KEYS=text
  local -a keys flags parts
  if [[ -z $what || $size != <->x<-> ]]; then
    print -u2 "usage: mise run look <scenario | browse | hub | pins | pin | edit:<palette> | kit:<part>> <cols>x<rows> [keys…] [--state ${(kj: | :)STATES}] [--rows a-b] [--cols a-b] [--emit png,txt,styles] [--keys mac|text] [--against <git ref>] [--out <path>]"
    print -u2 "scenarios, each a state, a screen and keys (keys given here come after its own):"
    for l in $SCENARIOS; do print -u2 "  ${${=l}[1]}"; done
    return 1
  fi
  shift 2
  if line=$(scenario_fields $what); then
    parts=(${=line})
    state=$parts[2] target=$parts[3] keys=(${parts[4,-1]})
  else
    target=$what
  fi
  while (( $# )); do
    case $1 in
      --state) state=$2; shift 2 ;;
      --out) out=$2; shift 2 ;;
      --against) against=$2; shift 2 ;;
      --keys) KEYS=$2; shift 2 ;;
      --rows|--cols|--emit) flags+=($1 $2); shift 2 ;;
      *) keys+=($1); shift ;;
    esac
  done
  (( ${+STATES[$state]} )) || { print -u2 "no state $state — one of ${(kj:, :)STATES}"; return 1 }
  command_for $target - > /dev/null
  out=${out:-${${TMPDIR:-/tmp}%/}/ttheme-look/${what//[^[:alnum:]-]/-}}
  mkdir -p ${out:h}
  COLS=${size%x*} ROWS=${size#*x} SOCKET=ttheme-look-$$ PAINTED=1
  capture $state $target $keys > $out.ansi
  if [[ -n $against ]]; then
    old=$(mktemp -d)
    {
      git -C $here archive $against | tar -x -C $old
      ln -s $here/node_modules $old/node_modules
      ( cd $old && bun src/bin.ts build > /dev/null && bun build src/bin.ts --target=node --sourcemap=linked --outdir=bin --entry-naming=ttheme.js > /dev/null )
      print '{"type":"module"}' > $old/bin/package.json
      ROOT=$old
      if ! capture $state $target $keys > $out.before.ansi; then
        print -u2 "look: $against could not replay these keys — a build from before the screens wrote snapshots takes no to:, do: or wait:, so give the keys themselves"
        return 1
      fi
    } always {
      ROOT=$here
      rm -rf $old
    }
    flags+=(--against $out.before.ansi)
  fi
  bun $ROOT/tests/look.ts $out.ansi $size $out $flags
}

case ${1:-check} in
  --update|update) shift; run update $@ ;;
  look) shift; look $@ ;;
  check) run check ${@[2,-1]} ;;
  *) run check $@ ;;
esac
