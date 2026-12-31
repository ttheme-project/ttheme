#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail extended_glob
zmodload zsh/zpty zsh/zselect zsh/datetime
zmodload -F zsh/stat b:zstat

typeset -g ROOT=${${(%):-%x}:A:h:h}
typeset -g WORK=$(mktemp -d)
typeset -g TAB=zsh WAKE=URG
typeset -g SIGN='bench> '
typeset -gi EAGER=1
typeset -g BUF="" FD="" MAIN="" TERMINAL="" BG=""
typeset -gi MARK=0
typeset -ga EXTRA=()
typeset -gA ASKED=() SHOWN=()
typeset -gF LATE=0
typeset -gi APART=0
typeset -ga TRAILS=()
typeset -g FIRST=""
typeset -gi MUTE=0
typeset -ga LATER=()
typeset -ga METRICS=(first_prompt first_command command input)
typeset -gA LIMIT=(first_prompt 50 first_command 150 command 10 input 20)
typeset -g FORKS=$ROOT/tests/forks.tsv
typeset -gA IDENTITY=(
  ghostty 'GHOSTTY_RESOURCES_DIR=x'
  kitty 'KITTY_WINDOW_ID=1'
  wezterm 'WEZTERM_PANE=1'
  iterm2 'ITERM_SESSION_ID=w0t0p0:x TERM_PROGRAM=iTerm.app'
  alacritty 'ALACRITTY_WINDOW_ID=1'
  windows-terminal 'WT_SESSION=x'
  konsole 'KONSOLE_VERSION=260803'
  terminal-app 'TERM_PROGRAM=Apple_Terminal'
  warp 'TERM_PROGRAM=WarpTerminal'
  rio 'TERM_PROGRAM=rio'
  contour 'TERM_PROGRAM=contour'
  rex 'TERM_PROGRAM=rex'
  orca 'TERM_PROGRAM=Orca'
  tecolot 'TERM_PROGRAM=tecolot'
  foot 'TERM=foot'
)
trap 'stop; rm -rf $WORK' EXIT

if [[ $1 == --shell ]]; then
  [[ $2 == (zsh|bash) ]] || { print -u2 "--shell takes zsh or bash"; exit 1 }
  TAB=$2
  shift 2
fi
if [[ $TAB == bash ]]; then
  if [[ $OSTYPE != linux* ]] || ! bash -c '(( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] >= 501 ))'; then
    print "latency.zsh skipped bash: its layer needs Linux and bash 5.1, and this is $OSTYPE and $(bash -c 'echo bash $BASH_VERSION')"
    exit 0
  fi
  WAKE=WINCH EAGER=0 SIGN=$'\e[?2004h' FORKS=$ROOT/tests/forks-bash.tsv
  for term in ${(k)IDENTITY}; do [[ -e $ROOT/shell/adapters/$term.bash ]] || unset "IDENTITY[$term]"; done
fi

TT_VER=${${(M)${(f)"$(<$ROOT/package.json)"}:#*\"version\":*}//[^0-9.]/}

home() {
  local h=$WORK/$1 tab=$2 src=${3:-$ROOT/shell}
  mkdir -p $h
  if [[ $TAB == bash ]]; then
    print -rl -- "if [[ -n \$TT_TRACE ]]; then exec 7>>\$HOME/trace; BASH_XTRACEFD=7 PS4='+\${BASHPID}> '; set -x; fi" \
      'printf UP_$((2*3))_$$_' 'unset PROMPT_COMMAND' "PS1='bench> '" > $h/.bashrc
  else
    print -rl -- 'skip_global_compinit=1' \
      "if [[ -n \$TT_TRACE ]]; then zmodload zsh/system; setopt prompt_subst; PS4='+\${sysparams[pid]}> '; exec 2>>\$HOME/trace; setopt xtrace; fi" \
      'print -rn -- UP_$((2*3))_$$_' > $h/.zshenv
    print -rl -- 'autoload -Uz compinit && compinit -u -d $HOME/.zcompdump' "PROMPT='bench> '" > $h/.zshrc
  fi
  [[ -n $tab ]] || return 0
  local tt=$h/.config/ttheme sh=$h/.config/ttheme
  [[ "$(<$src/ttheme.zsh)" != *'$TTHEME_HOME/shell/start.zsh'* ]] || { tt=$h/.local/share/ttheme sh=$h/.local/share/ttheme/shell }
  mkdir -p $h/.config/ttheme $tt $sh
  if [[ -r $src/entry.zsh ]]; then
    mkdir -p $tt/versions/$TT_VER
    cp -R $src/ttheme.$TAB $src/preview.$TAB(N) $src/layer(N) $src/preview(N) $src/adapters $tt/versions/$TT_VER/
    cp $src/entry.$TAB $tt/ttheme.$TAB
    ln -s versions/$TT_VER $tt/current
  else
    cp -R $src/ttheme.zsh $src/preview.zsh(N) $src/layer(N) $src/preview(N) $src/adapters $tt/
  fi
  cp $ROOT/dist/shell/palettes.zsh $ROOT/dist/shell/start.zsh $sh/
  setting $h 'typeset -ga TTHEME_TERMINALS=(konsole warp)' 'typeset -g TTHEME_STARTUP=ttheme-project@ttheme/lucky-star/izumi-konata'
  mkdir -p $h/.warp/themes $h/.config/warp-terminal $h/.local/share/warp-terminal/themes
  print -rl -- '[appearance.themes]' 'theme = "dark"' | tee $h/.warp/settings.toml > $h/.config/warp-terminal/settings.toml
  ( source $sh/palettes.zsh
    for n in $TTHEME_ORDER; do : > $h/.warp/themes/ttheme-${${n//@/--}//\//--}.yaml; done
    setting $h "typeset -g TTHEME_STARTUP_OTHER=\"$TTHEME_PALETTE_OTHER[$TTHEME_STARTUP]\"" )
  cp $h/.warp/themes/*.yaml $h/.local/share/warp-terminal/themes/
  touch -t 202001010000 $h/.warp/themes/*.yaml $h/.local/share/warp-terminal/themes/*.yaml
  print -r -- ": \${TTHEME_TAB_PALETTE:=$tab}" > $h/.config/ttheme/config.zsh
  print -r -- "source \"${tt/#$h/\$HOME}/ttheme.$TAB\"" >> $h/.${TAB}rc
}

compiled() {
  local f
  for f in $1/*.zsh(N) $1/{layer,preview,adapters}/*.zsh(N) $1/current/*.zsh(N) $1/current/{layer,preview,adapters}/*.zsh(N); do
    [[ $f == */config.zsh ]] || zcompile -UR -- $f.zwc $f
  done
}

setting() {
  local f
  for f in $1/.local/share/ttheme/shell/{palettes,start}.zsh(N) $1/.config/ttheme/{palettes,start}.zsh(N); do print -rl -- ${@:2} >> $f; done
}

answer() {
  local p c k trails=""
  local -a out=()
  local -F until
  for p in "${(@ps:\e:)1}"; do
    case $p in
      \](<->|4\;<->)\;\?*)
        k=${${p#\]}%%\;\?*}
        c=${SHOWN[$k]}
        [[ -z $c && $k == 11 ]] && c=$BG
        c=${${c:-#1e1e2e}#\#}
        out+=($'\e'"${p%%\?*}rgb:${c[1,2]}${c[1,2]}/${c[3,4]}${c[3,4]}/${c[5,6]}${c[5,6]}"$'\e\\')
        ASKED[$2]=1 ;;
      \](<->|4\;<->)\;\#[[:xdigit:]](#c6)*) SHOWN[${${p#\]}%%\;\#*}]=\#${(L)${p##*\#}[1,6]} ;;
      \]1(10|11|12|17)*) unset "SHOWN[${${p#\]1}[1,2]}]" ;;
      \]104*) for k in ${(k)SHOWN[(I)4;*]}; do unset "SHOWN[$k]"; done ;;
      \[5n*) out+=($'\e[0n') ;;
      \[\?996n*) out+=($'\e[?997;1n') ;;
      \[16t*) out+=($'\e[6;16;8t') ;;
      \[\?1004h*) trails=$TRAILS[1]; (( ${#TRAILS} < 2 )) || shift TRAILS ;;
      \[\?2004h*) [[ -z $FIRST ]] || zpty -w -n sh "$FIRST"; FIRST="" ;;
    esac
  done
  (( ! MUTE )) || return 0
  (( $#out )) || [[ $trails == <-> ]] || return 0
  if (( LATE )); then
    LATER+=($(( EPOCHREALTIME + LATE )) "${(j::)out}")
  elif (( APART )); then
    for p in $out; do
      zpty -w -n sh "$p"
      until=$(( EPOCHREALTIME + RANDOM % APART / 1000000. ))
      while (( EPOCHREALTIME < until )); do :; done
    done
  elif (( $#out )); then
    zpty -w -n sh "${(j::)out}"
  fi
  [[ $trails == <-> ]] || return 0
  until=$(( EPOCHREALTIME + trails / 1000000. ))
  while (( EPOCHREALTIME < until )); do :; done
  zpty -w -n sh $'\e[I'
}

later() {
  local -a keep=()
  local -i i
  for (( i = 1; i < ${#LATER}; i += 2 )); do
    if (( EPOCHREALTIME >= LATER[i] )); then
      zpty -w -n sh "$LATER[i+1]" || :
    else
      keep+=($LATER[i] "$LATER[i+1]")
    fi
  done
  LATER=($keep)
}

upto() {
  local chunk
  local -F end=$(( EPOCHREALTIME + $2 ))
  until eval $1; do
    (( EPOCHREALTIME < end )) || return 1
    (( ${#LATER} )) && later
    zselect -t 1 -r $FD || continue
    zpty -rt sh chunk || continue
    BUF+=$chunk
    answer "$chunk" $3
  done
}

prompts() {
  local -a parts=("${(@ps:$SIGN:)BUF}")
  REPLY=$(( ${#parts} - 1 ))
}

start() {
  local name=$1 h=$WORK/$1 term=$TERMINAL
  local -a env=(PATH=$PATH HOME=$h ZDOTDIR=$h XDG_CONFIG_HOME=$h/.config XDG_STATE_HOME=$h/.state XDG_CACHE_HOME=$h/.cache TERM=xterm-256color TTHEME_AUTO_UPDATE=off TTHEME_KEYS=text $EXTRA)
  [[ -n $term ]] || { [[ $name == (ref-|)(terminal-app|konsole) ]] && term=${name#ref-} || term=ghostty }
  env+=(${=IDENTITY[$term]})
  stop
  BUF="" ASKED[$name]=0 SHOWN=()
  typeset -gF T0=$EPOCHREALTIME
  zpty -b ${${TAB:#zsh}:+-e} sh env -i ${(q)env} $TAB -i
  FD=$REPLY
  upto '[[ $BUF == *UP_6_<->_* ]]' 5 $name || { fail "$name: the shell never started"; return 1 }
  MAIN=${${BUF##*UP_6_}%%_*}
  zpty -w -n sh "${2-echo TYPED_\$((6*7))}"
  [[ -z $2 ]] || return 0
  (( EAGER )) || upto '(( ASKED[$name] )) || [[ $BUF == *"bench> "* ]]' 2 $name || :
  zpty -w -n sh $'\r'
}

stop() {
  local keep=$BUF
  LATER=()
  if [[ -n $MAIN ]] && zpty -t sh 2>/dev/null; then
    kill -HUP $MAIN 2>/dev/null || :
    upto '! zpty -t sh' 2 stop || :
  fi
  [[ -z $FD ]] || zpty -d sh || :
  BUF=$keep MAIN="" FD=""
}

step() {
  local REPLY n
  prompts; n=$REPLY
  zpty -w -n sh "$1"
  upto 'prompts; (( REPLY > n ))' 3 $2 || { fail "$2: no prompt after ${(V)1}"; return 1 }
}

mark() {
  local -a size
  zstat -A size +size -- $WORK/$1/trace 2>/dev/null || size=(0)
  MARK=$size[1]
}

forked() {
  local -a pids=(${(u)${(f)"$(tail -c +$(( MARK + 1 )) $WORK/$1/trace | grep -oE '\+[0-9]+> ' | tr -dc '0-9\n')"}}) words
  REPLY=${#${pids:#$MAIN}}
  [[ $TAB == bash ]] || return 0
  words=(${(f)"$(tail -c +$(( MARK + 1 )) $WORK/$1/trace | sed -n "s/^+*$MAIN> \(command \)\{0,1\}\([^ ]*\).*/\2/p")"})
  REPLY=$(( REPLY + $(bash -c 'for word; do [[ $(type -t -- "$word") != file ]] || echo; done' bash $words | wc -l) ))
}

fail() {
  print -u2 "$1"
  print -ru2 -- "the terminal saw: ${(V)BUF[-2000,-1]}"
  return 1
}

measure() {
  local name=$1 REPLY n m
  local -F t
  start $name
  upto '[[ $BUF == *"bench> "* ]]' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  typeset -gF fp=$(( (EPOCHREALTIME - T0) * 1000 ))
  zpty -w -n sh $'echo SYNC_$((1+1))\r'
  upto '[[ $BUF == *(TYPED_42|SYNC_2)* ]]' 2 $name || { fail "$name: the shell stopped answering"; return 1 }
  typeset -g fc=lost
  if [[ $BUF == *TYPED_42* ]]; then
    fc=$(( (EPOCHREALTIME - T0) * 1000 ))
    n=3
  elif [[ -n $2 ]]; then
    fail "$name: a command typed before the first prompt never ran"
    return 1
  else
    n=2
  fi
  upto '[[ $BUF == *SYNC_2* ]] && prompts && (( REPLY >= n ))' 2 $name || { fail "$name: no prompt after the commands typed so far"; return 1 }
  typeset -ga cl=() il=()
  repeat $3; do
    prompts; n=$REPLY
    t=$EPOCHREALTIME
    zpty -w -n sh $'\r'
    upto 'prompts; (( REPLY > n ))' 2 $name || { fail "$name: an empty command never came back"; return 1 }
    cl+=$(( (EPOCHREALTIME - t) * 1000 ))
  done
  repeat $3; do
    m=${#BUF}
    t=$EPOCHREALTIME
    zpty -w -n sh x
    upto '[[ ${BUF[m+1,-1]} == *x* ]]' 2 $name || { fail "$name: a key never showed"; return 1 }
    il+=$(( (EPOCHREALTIME - t) * 1000 ))
  done
  (( $3 )) && zpty -w -n sh $'\C-u'
  if [[ -n $2 ]]; then
    zpty -w -n sh $'echo ERR_$((6*7)) >&2\r'
    upto '[[ $BUF == *ERR_42* ]]' 2 $name || { fail "$name: stderr no longer reaches the terminal"; return 1 }
  fi
  stop
}

quantile() {
  local p=$1
  shift
  local -a s=(${(f)"$(print -l -- $@ | sort -g)"})
  REPLY=$s[$(( (${#s} - 1) * p / 100 + 1 ))]
}

median() { quantile 50 $@ }

typing() {
  local name=$1 REPLY session
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  zpty -w -n sh $'stty rows 50 cols 160\r'
  upto 'prompts && (( REPLY >= 3 ))' 5 $name || { fail "$name: no prompt after resizing"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  [[ ${BUF%%$'\e[?2026h'*} == *$'\e[16t'* ]] ||
    { fail "$name: preview asked for its cell size inside a synchronized update, which WezTerm answers only once the update ends"; return 1 }
  zpty -w -n sh ' '
  repeat 40; do
    zpty -w -n sh $'\e[B'
    upto false 0.005 $name || :
  done
  upto false 0.3 $name || :
  local -i from=${#BUF}
  upto 'calm $from' 6 $name || { fail "$name: preview never settled into redrawing its search row alone after the keys"; return 1 }
  from=$REPLY
  upto 'ticks $from && (( REPLY >= 8 || $#reply ))' 6 $name || { fail "$name: preview's search hint never animated while it sat idle"; return 1 }
  (( ! $#reply )) || { fail "$name: while preview sat idle, its search hint redrew the whole screen (${reply[1]} characters) instead of its search row"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'*"bench> "* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  stop
  session=${${BUF#*$'\e[?1049h'}%$'\e[?1049l'*}
  [[ $session != *('^[['|$'\e[B')* ]] || { fail "$name: keys typed while preview drew were echoed into it"; return 1 }
}

flow() {
  local name=$1 REPLY
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  zpty -w -n sh $'stty ixon -ixany\r'
  upto 'prompts && (( REPLY >= 3 ))' 5 $name || { fail "$name: no prompt after stty"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  zpty -w -n sh $'\x13'
  upto false 0.3 $name || :
  local -i from=${#BUF}
  zpty -w -n sh $'\e[B'
  upto '(( ${#BUF} > from ))' 2 $name || { zpty -w -n sh $'\x11'; fail "$name: ctrl+s stopped preview's output, so the key after it drew nothing"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  stop
}

pasting() {
  local name=$1 REPLY
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  [[ ${BUF#*$'\e[?1049h'} == *$'\e[?2004h'* ]] || { fail "$name: preview left bracketed paste off, so a pasted newline pressed enter"; return 1 }
  zpty -w -n sh $'\e[200~kita-ikuyo\r\recho PASTED_$((6*7))\r\e[201~'
  upto false 0.5 $name || :
  [[ $BUF != *$'\e[?1049l'* ]] || { fail "$name: a paste closed preview and ran its last line in the shell"; return 1 }
  zpty -w -n sh $'\e'
  upto false 0.3 $name || :
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'*"bench> "* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  zpty -w -n sh $'\e]11;rgb:1e1e/1e1e/2e2e\e\\\e_Gi=31;OK\e\\'
  upto false 0.5 $name || :
  [[ $BUF != *(rgb:1e1e|gi=31)* ]] || { fail "$name: an answer that came after preview stopped waiting was typed into its search"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'*"bench> "* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  zpty -w -n sh $'\ec'
  upto false 0.3 $name || :
  zpty -w -n sh $'\e[B\e[B\e[B\e[B'
  upto false 0.3 $name || :
  zpty -w -n sh $'\e[C'
  upto false 0.3 $name || :
  zpty -w -n sh $'\x03'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'*"bench> "* ]]' 5 $name || { fail "$name: preview never closed on ctrl+c"; return 1 }
  [[ ${BUF##*$'\e[?1049l'} != *$'\e[?1000h'* ]] || { fail "$name: leaving preview with Mouse changed in its settings turned mouse reporting on at the prompt"; return 1 }
  BUF=""
  zpty -w -n sh $'cd ~/a && ttheme unpin\r'
  upto '[[ $BUF == *UNPIN* ]]' 5 $name || { fail "$name: unpin never offered its choice"; return 1 }
  [[ ${BUF##*$'\e[?2004l'} == *$'\e[?2004h'* ]] || { fail "$name: unpin's choice left bracketed paste off, so a pasted newline chose"; return 1 }
  zpty -w -n sh $'\e[200~x\recho PASTED_$((6*7))\r\e[201~'
  upto false 0.5 $name || :
  [[ $BUF != *Unpinned* ]] || { fail "$name: a paste into unpin's choice unpinned"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *"bench> "* ]]' 5 $name || { fail "$name: unpin's choice never closed"; return 1 }
  upto false 0.3 $name || :
  stop
  [[ $BUF != *PASTED_42* ]] || { fail "$name: a line pasted into preview or unpin's choice ran in the shell"; return 1 }
}

hovering() {
  local name=$1 REPLY session key
  local -a keys=(' ')
  local -i from sent
  repeat 8; do keys+=($'\e[B'); done
  TERMINAL=iterm2 EXTRA=(TTHEME_KEYACK=1)
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e]7172;on'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  from=${#BUF}
  for key in $keys; do
    sent=${#BUF}
    zpty -w -n sh $key
    upto '[[ ${BUF[sent+1,-1]} == *$'"'"'\e]7172;stay;'"'"'* ]]' 5 $name || { fail "$name: preview never drew what ${(V)key} moved to"; return 1 }
  done
  session=${BUF[from+1,-1]}
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'*"bench> "* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  stop
  TERMINAL="" EXTRA=()
  if [[ $name == *-switch ]]; then
    [[ $session == *$'\e]1337;SetProfile=ttheme: '* ]] ||
      { fail "$name: hovering palettes in an iTerm2 that lets the shell switch profiles never switched one, so nothing was tested"; return 1 }
    [[ $session != *($'\e]4;'|$'\e]10;#'|$'\e]11;#')* ]] ||
      { fail "$name: a preview hover in iTerm2 painted OSC colors where one profile switch carries the whole palette in a fraction of the time"; return 1 }
    return 0
  fi
  [[ $session == *$'\e]11;#'* ]] || { fail "$name: hovering palettes in iTerm2 never painted one, so nothing was tested"; return 1 }
  [[ $session != *$'\e]4;'* ]] || { fail "$name: a preview hover in iTerm2 paints the ANSI colors again — each OSC color is a profile change there that holds its parser, and twenty per hover made every arrow key lag"; return 1 }
}

hostile() {
  local name=$1 REPLY
  home $name off
  if [[ $TAB == bash ]]; then
    print -rl -- 'printf UP_$((2*3))_$$_' 'unset PROMPT_COMMAND' "PS1='bench> '" 'set -Cu -o vi' 'shopt -s failglob nocasematch dotglob' 'IFS=:' \
      'source "$HOME/.local/share/ttheme/ttheme.bash"' > $WORK/$name/.bashrc
  else
    print -rl -- 'autoload -Uz compinit && compinit -u -d $HOME/.zcompdump' "PROMPT='bench> '" \
      'setopt no_clobber sh_word_split ksh_arrays no_unset warn_create_global glob_subst extended_glob' \
      'source "$HOME/.local/share/ttheme/ttheme.zsh"' > $WORK/$name/.zshrc
  fi
  measure $name stderr 0
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  step $'ttheme use kita-ikuyo\r' $name
  step $'cd /\r' $name
  stop
  [[ $BUF == *$'\e]11;#'* ]] || { fail "$name: ttheme use painted nothing under the user's options"; return 1 }
  [[ $BUF != *(parameter not set|file exists|bad pattern|bad output format|bad substitution|bad math|no matches found|created globally|command not found|unbound variable|cannot overwrite|no match|syntax error)* ]] ||
    { fail "$name: the layer broke under options a user's .${TAB}rc sets before it"; return 1 }
}

returning() {
  local name=$1 REPLY
  local -F end
  EXTRA=(TTHEME_KEYACK=1)
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e]7172;on'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  BUF=""
  zpty -w -n sh $'\t'
  end=$(( EPOCHREALTIME + 5 ))
  until [[ $BUF == *$'\e]7172;on'* ]]; do
    (( EPOCHREALTIME < end )) || { fail "$name: preview never came back from the screen it handed the terminal to"; return 1 }
    upto false 0.015 $name || :
    zpty -w -n sh $'\e[B'
  done
  [[ ${BUF%%$'\e]7172;on'*} == *"now 30×10"* ]] || { fail "$name: preview came back from a screen the window was resized under still drawing for the size it had before"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  stop
  EXTRA=()
}

ahead() {
  local name=$1 REPLY
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  step $'ttheme use kita-ikuyo\r' $name
  step $'echo HIST_$((3*3))\r' $name
  BUF=""
  zpty -w -n sh $'sleep 0.3\r'
  upto false 0.1 $name || :
  zpty -w -n sh $'\e[A\e[A'
  upto '[[ $BUF == *$'"'"'\e]11;?'"'"'*"HIST_\$((3*3))"* ]]' 3 $name || { fail "$name: an arrow key typed while the shell asked the terminal never reached the command line"; return 1 }
  zpty -w -n sh $'\C-u'
  BUF=""
  zpty -w -n sh $'sleep 0.3\r'
  upto false 0.1 $name || :
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e]11;?'"'"'* ]]' 3 $name || { fail "$name: the shell never asked after a command"; return 1 }
  upto false 0.6 $name || :
  zpty -w -n sh $'\C-u'
  step $'echo AFTER_$((4*4))\r' $name
  [[ $BUF == *AFTER_16* && $BUF != *(rgb:|command not found)* ]] || { fail "$name: an escape typed while the shell asked the terminal let the answer onto the command line"; return 1 }
  stop
}

slow() {
  local name=$1 REPLY
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  stop
  rm -f -- $WORK/$name/.state/ttheme/colors.*(N)
  BUF="" ASKED[$name]=0
  start $name 'echo SLOW'
  upto '(( ASKED[$name] ))' 2 $name || { fail "$name: the layer asked the terminal nothing, so nothing was tested"; return 1 }
  upto false 0.1 $name || :
  FIRST=$'T_$((8*8))\r'
  zpty -w -n sh $'LY_$((7*7)) \'two  words\'; : '${(l:3000::x:)}$'\recho NEX'
  upto '[[ $BUF == *"SLOWLY_49 two  words"* ]]' 3 $name || { fail "$name: a line typed while a slow .${TAB}rc ran lost its order"; return 1 }
  upto '[[ $BUF == *NEXT_64* ]]' 3 $name || { fail "$name: the line begun behind a whole one typed ahead lost its start"; return 1 }
  stop
}

late() {
  local name=$1 REPLY
  home $name off
  LATE=0.5
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 && ! ${#LATER} ))' 5 $name ||
    { LATE=0; fail "$name: no prompt after the command typed ahead and the answers sent late"; return 1 }
  LATE=0
  (( ASKED[$name] )) || { fail "$name: the layer asked the terminal nothing, so no answer came late"; return 1 }
  step $'echo AFTER_$((5*5))\r' $name
  [[ $BUF == *AFTER_25* && $BUF != *(command not found|no such file or directory)* ]] ||
    { fail "$name: an answer the terminal sent after the layer stopped waiting reached the command line"; return 1 }
  stop
}

listed() {
  local name=$1 REPLY added=$'ttheme (|\a)add *'
  home $name off
  print -l 'set show-all-if-ambiguous on' 'set menu-complete-display-prefix on' 'TAB: menu-complete' > $WORK/$name/.inputrc
  TRAILS=(150)
  start $name
  upto '[[ $BUF == *TYPED_42*$'"'"'\e[?1004h'"'"'*"bench> "*"bench> "* ]]' 5 $name || { fail "$name: no prompt that read the answer to the focus switch"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme \t'
  upto '[[ $BUF == *unpin*"bench> "* ]]' 3 $name || { fail "$name: the first Tab listed no commands"; return 1 }
  upto false 0.1 $name || :
  zpty -w -n sh $'\t'
  upto '[[ ${BUF##*bench> } == ${~added} ]]' 3 $name || { fail "$name: the terminal reported its focus between two Tabs, and the second one listed the commands again"; return 1 }
  TRAILS=()
  stop
}

mute() {
  local name=$1 REPLY
  home $name off
  print 'set convert-meta on' > $WORK/$name/.inputrc
  MUTE=1
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name ||
    { MUTE=0; fail "$name: a command typed while the shell asked a terminal that never answers was lost"; return 1 }
  MUTE=0
  stop
}

apart() {
  local name=$1 REPLY
  home $name off
  TERMINAL=orca APART=150
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  repeat 120; do step $':\r' $name; done
  [[ $BUF != *'^['* ]] || { fail "$name: an answer that came apart from the one before it was echoed above the prompt"; return 1 }
  stop
}

trailed() {
  local name=$1 REPLY
  local -a drawn
  home $name off
  TRAILS=(${@:2})
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  upto false 0.1 $name || :
  repeat 40; do
    drawn=("${(@ps:bench> :)BUF}")
    zpty -w -n sh $':\r'
    upto '(( ${#${(@ps:bench> :)BUF}} > ${#drawn} + 1 ))' 3 $name || { fail "$name: no prompt that read the answer to the focus switch"; return 1 }
  done
  [[ $BUF != *'^['* ]] || { fail "$name: an answer to the focus switch that came late was echoed at the prompt"; return 1 }
  TRAILS=()
  stop
}

split() {
  local name=$1 REPLY tty
  home $name off
  print -rl -- 'printf UP_$((2*3))_$$_' "PS1='\nTOP_\$((6*7))\nbench> '" 'source "$HOME/.local/share/ttheme/ttheme.bash"' > $WORK/$name/.bashrc
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  tty=$(readlink /proc/$MAIN/fd/0)
  zpty -w -n sh 'echo half'
  upto '[[ $BUF == *"bench> echo half"* ]]' 2 $name || { fail "$name: the line typed never showed"; return 1 }
  stty ixon < $tty
  zpty -w -n sh $'\x13\e[O'
  upto false 0.1 $name || :
  BUF=""
  stty -drain cols 60 < $tty
  zpty -w -n sh $'\x11'
  upto '[[ $BUF == *"bench> echo half"* ]]' 2 $name || { fail "$name: a window resized as it lost the focus never drew the line being edited again"; return 1 }
  upto false 0.2 $name || :
  [[ $BUF != *TOP_42* ]] || { fail "$name: a window resized as it lost the focus drew the first line of a longer prompt a second time"; return 1 }
  stop
}

begun() {
  local name=$1 hosts=$2 REPLY tty seen
  home $name off
  print -r -- '/nowhere/** nosuch' > $WORK/$name/.config/ttheme/pins
  print -rl -- '__bp_inside_preexec=0 at_prompt=' '__bp_interactive_mode() { at_prompt=1; }' \
    '__bp_precmd_invoke_cmd() { local each; for each in "${precmd_functions[@]}"; do "$each"; done; }' \
    '__bp_preexec_invoke_exec() { (( __bp_inside_preexec )) || [[ -z $at_prompt ]] || { at_prompt=; printf "BEGUN<%s>" "$BASH_COMMAND"; }; }' \
    'run_mine() { local each; for each in "${USER_PROMPT_COMMAND[@]}"; do eval $each; done; }' \
    "$hosts" 'trap __bp_preexec_invoke_exec DEBUG' >> $WORK/$name/.bashrc
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  tty=$(readlink /proc/$MAIN/fd/0)
  BUF=""
  step $': one\r' $name
  stty cols 60 < $tty
  zpty -w -n sh $'\e[O\e[I'
  upto false 0.2 $name || :
  step $': two\r' $name
  seen=$(print -r -- $BUF | grep -o 'BEGUN<[^>]*>' | tr '\n' ' ')
  [[ $seen == 'BEGUN<: one> BEGUN<: two> ' ]] ||
    { fail "$name: a tool that listens for commands through bash-preexec heard ${seen:-nothing} for two commands, a resize and a change of focus"; return 1 }
  stop
}

noted() {
  local name=$1 by=$2 REPLY what='a shell woken at its prompt'
  [[ $by == focus ]] && what='a tab brought to the front at its prompt'
  home $name off
  print -r -- '/nowhere/** nosuch' > $WORK/$name/.config/ttheme/pins
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  step $': one two\r' $name
  BUF=""
  zpty -w -n sh 'echo NOTE_'
  upto '[[ $BUF == *NOTE_* ]]' 2 $name || { fail "$name: the line typed never showed"; return 1 }
  print -rl -- '/nowhere/** nosuch' '/elsewhere/** nosuch' > $WORK/$name/.config/ttheme/pins
  if [[ $by == focus ]]; then
    zpty -w -n sh $'\e[I'
  else
    kill -$WAKE $MAIN
  fi
  upto '[[ $BUF == *"pinned to /elsewhere"* ]]' 3 $name || { fail "$name: $what never read the pins another tab changed"; return 1 }
  upto '[[ $BUF == *"pinned to /elsewhere"*"bench> echo NOTE_"* ]]' 3 $name || { fail "$name: $what never drew the line being edited again after what it had to say"; return 1 }
  step $'$((6*7))_$_\r' $name
  [[ $BUF == *NOTE_42_* && $BUF != *NOTE_ttheme:* ]] ||
    { fail "$name: what $what had to say landed inside the line being edited"; return 1 }
  [[ $BUF == *NOTE_42_two* ]] || { fail "$name: $what lost the last argument \$_ held"; return 1 }
  stop
}

urged() {
  local name=$1 REPLY
  home $name off
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name: no prompt within 5s"; return 1 }
  BUF=""
  zpty -w -n sh $'ttheme\r'
  upto '[[ $BUF == *$'"'"'\e[?1049h'"'"'*$'"'"'\e[?2026l'"'"'* ]]' 5 $name || { fail "$name: preview never drew"; return 1 }
  repeat 30; do
    kill -$WAKE $MAIN
    upto false 0.01 $name || :
  done
  upto false 0.3 $name || :
  [[ $BUF != *$'\e[?1049l'* ]] || { fail "$name: preview closed under a run of wakes from other tabs, taking their interrupted reads for a hung-up terminal"; return 1 }
  zpty -w -n sh $'\e'
  upto '[[ $BUF == *$'"'"'\e[?1049l'"'"'* ]]' 5 $name || { fail "$name: preview never closed"; return 1 }
  stop
}

releasing() {
  local term=$1 name=release-$1 h=$WORK/release-$1 log REPLY
  local -a runs
  log=$h/node.log
  home $name off
  mkdir -p $h/bin $h/.state/ttheme
  print -rl -- '#!/bin/sh' "echo \"\$@\" >> $log" > $h/bin/node
  chmod +x $h/bin/node
  print -r -- "{\"checked\":$(( EPOCHSECONDS * 1000 - 172800000 )),\"latest\":\"99.0.0\",\"since\":$(( EPOCHSECONDS * 1000 - 259200000 ))}" > $h/.state/ttheme/release.json
  TERMINAL=$term EXTRA=(TTHEME_AUTO_UPDATE=on PATH=$h/bin:$PATH)
  start $name || return 1
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$term: no prompt after the command typed ahead"; return 1 }
  upto '[[ -r $log ]]' 3 $name || { fail "$term: a first tab two days after the last check did not start the update check"; return 1 }
  upto '[[ $BUF == *"is out, you have"* ]]' 3 $name || { fail "$term: a newer release known from the stamp was not told at the first prompt"; return 1 }
  step $'echo NEXT_$((6*7))\r' $name
  (( ${#${(@s:is out, you have:)BUF}} == 2 )) || { fail "$term: a newer release was told more than once in a day"; return 1 }
  runs=(${(f)"$(<$log)"})
  (( ${#runs} == 1 )) && [[ $runs[1] == *"ttheme.js latest" ]] || { fail "$term: the update check was not one run of the latest verb: $(<$log)"; return 1 }
  stop
  TERMINAL="" EXTRA=()
}

typeset -ga PARTS=(startup paste back ahead ${${TAB:#bash}:+hover} hostile late ${${TAB:#zsh}:+apart} ${${TAB:#zsh}:+trailed} ${${TAB:#zsh}:+split} ${${TAB:#zsh}:+begun} noted ${(ok)IDENTITY/#/release:})

part() {
  local name asks=terminal-app
  [[ $TAB == zsh ]] || asks=konsole
  case $1 in
    startup)
      home base
      home off off
      home seq seq
      home seq-off seq
      setting $WORK/seq-off 'typeset -g TTHEME_STARTUP='
      home $asks off
      if (( ! EAGER )); then
        EAGER=1
        for name in base off seq seq-off $asks; do measure $name stderr 0; done
        EAGER=0
      fi
      for name in base off seq seq-off $asks; do
        measure $name stderr 0
        [[ $name == (base|seq) ]] || (( ASKED[$name] )) || { fail "$name: the layer asked the terminal nothing, so nothing was tested"; return 1 }
      done
      for name in off seq-off $asks; do
        measure $name stderr 0
        (( ASKED[$name] )) || { fail "$name: a second tab never checked the colors it remembered"; return 1 }
        [[ $TAB == bash || ${BUF%%$'\e]11;?'*} == *"bench> "* ]] || { fail "$name: a second tab asked the terminal before its first prompt"; return 1 }
      done
      typing off
      flow off
      ;;
    paste)
      home paste off
      mkdir -p $WORK/paste/a/b
      print -rl -- "$WORK/paste/a ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo" "$WORK/paste/a/b ttheme-project@ttheme/evangelion/ayanami-rei" > $WORK/paste/.config/ttheme/pins
      pasting paste
      ;;
    back)
      home back off
      print -r -- "const { execSync } = require('node:child_process'); if (process.argv[2] === 'browse') { execSync('stty rows 10 cols 30', { stdio: 'inherit' }); process.exit(21) } process.exit(1)" > $WORK/back/.local/share/ttheme/current/ttheme.js
      returning back
      ;;
    ahead)
      home ahead off
      ahead ahead
      home slow off
      print -r -- 'sleep 0.4' >> $WORK/slow/.${TAB}rc
      slow slow
      ;;
    hover)
      home iterm2 off
      home iterm2-switch off
      setting $WORK/iterm2-switch 'typeset -g TTHEME_ITERM_SWITCH=1' "typeset -g TTHEME_ITERM_PROFILES=$WORK/iterm2-switch/profiles.json"
      print -r -- '{}' > $WORK/iterm2-switch/profiles.json
      touch -t 202001010000 $WORK/iterm2-switch/profiles.json
      hovering iterm2
      hovering iterm2-switch
      ;;
    hostile)
      hostile options
      hostile 'options with spaces'
      TERMINAL=${${asks:#konsole}:+iterm2}
      hostile options-${TERMINAL:=konsole}
      TERMINAL=""
      ;;
    late)
      late late
      mute mute
      ;;
    apart)
      apart apart
      ;;
    trailed)
      trailed trailed 150
      trailed trailed-later none 5000 150
      trailed trailed-slow 20000
      listed listed
      ;;
    split)
      split split
      ;;
    begun)
      begun begun 'PROMPT_COMMAND=(__bp_precmd_invoke_cmd __bp_interactive_mode "${PROMPT_COMMAND[@]}")'
      TERMINAL=warp
      begun begun-in-warp 'USER_PROMPT_COMMAND=("${PROMPT_COMMAND[@]}"); PROMPT_COMMAND=(__bp_precmd_invoke_cmd __bp_interactive_mode); precmd_functions=(run_mine) preexec_functions=()'
      TERMINAL=""
      ;;
    noted)
      noted noted wake
      noted focused focus
      urged urged
      ;;
    release:?*)
      releasing ${1#release:}
      ;;
    *)
      print -u2 "latency.zsh: no part $1 — one of ${(j:, :)PARTS}"
      return 1
      ;;
  esac
}

check() {
  (( $# )) && { part $1; return }
  local parts p most n=0
  local -a failed
  parts=$(mktemp -d)
  most=${TTHEME_WORKERS:-$(getconf _NPROCESSORS_ONLN)}
  zmodload -F zsh/parameter p:jobstates
  {
    for p in $PARTS; do
      (( ++n ))
      while (( ${#jobstates} >= most )); do sleep 0.05; done
      ( zsh $ROOT/tests/latency.zsh --shell $TAB check $p > $parts/$n 2>&1 || : > $parts/$n.failed ) &
    done
    wait
    n=0
    for p in $PARTS; do
      (( ++n ))
      [[ -e $parts/$n.failed ]] || continue
      print -u2 "latency check: $p failed"
      cat $parts/$n >&2
      failed+=($p)
    done
  } always {
    rm -rf $parts
  }
  (( ! ${#failed} )) || return 1
  if [[ $TAB == bash ]]; then
    print "latency check ok in bash tabs — typeahead, whole lines and stderr survive the startup queries, a line typed across a slow .bashrc keeps its order, a tool that listens through bash-preexec hears each command once, preview never echoes keys, its idle hint redraws one row, ctrl+s never stops its output, a paste never presses its keys, a late answer is never typed into it and it redraws for a window resized under another screen, keys typed while the shell asks the terminal reach the command line whole, a .bashrc's own options break none of it, an answer that comes after the layer stopped waiting never reaches the command line, what a shell woken or brought to the front at its prompt has to say lands on a line of its own, a run of wakes leaves preview open, and in every terminal a first tab starts the daily update check once and a newer release is told once at a prompt"
    return 0
  fi
  print "latency check ok — typeahead and stderr survive the startup queries (base, off, seq, seq while ttheme is off, terminal-app), a second tab asks only after its prompt, preview never echoes keys, its idle hint redraws one row, its hover in iTerm2 switches profiles where it may and otherwise leaves the ANSI colors alone, ctrl+s never stops its output, a paste never presses its keys, a late answer is never typed into it and it redraws for a window resized under another screen, keys typed while the shell asks the terminal reach the command line whole, a .zshrc's own options break none of it, an answer that comes after the layer stopped waiting never reaches the command line, what a shell woken or brought to the front at its prompt has to say lands on a line of its own, a run of wakes leaves preview open, and in every terminal a first tab starts the daily update check once and a newer release is told once at a prompt"
}

bench() {
  local -a against
  zparseopts -D -E -F -- -against:=against || { usage; return 1 }
  local runs=${1:-30} ref=$against[-1] name i k REPLY lo hi
  local -a names=(base off seq terminal-app) order d a b
  local -A sum=() base=()
  if [[ -n $ref ]]; then
    git -C $ROOT rev-parse -q --verify "$ref^{commit}" > /dev/null || { print -u2 "no commit $ref"; return 1 }
    mkdir -p $WORK/ref
    git -C $ROOT archive "$ref" shell | tar -x -C $WORK/ref
    names+=(ref-off ref-seq ref-terminal-app)
  fi
  home base
  for name in ${names:#base}; do
    home $name ${${name#ref-}/terminal-app/off} ${${(M)name:#ref-*}:+$WORK/ref/shell}
    compiled $WORK/$name/.config/ttheme
    compiled $WORK/$name/.local/share/ttheme
    compiled $WORK/$name/.local/share/ttheme/shell
  done
  BG=$(source $WORK/off/.local/share/ttheme/shell/start.zsh && print -r -- ${TTHEME_PALETTE[$TTHEME_STARTUP]%% *})
  for name in $names; do measure $name "" 1 > /dev/null; done
  for i in {1..$runs}; do
    order=(${(Oa)names})
    (( i % 2 )) && order=($names)
    for name in $order; do
      measure $name "" 5
      sum[$name.first_prompt]+=" $fp" sum[$name.first_command]+=" $fc"
      median $cl; sum[$name.command]+=" $REPLY"
      median $il; sum[$name.input]+=" $REPLY"
    done
    print -nu2 "\r$i/$runs"
  done
  print -u2
  printf '%-18s' "ms, median"
  for k in $METRICS; do printf '%24s' "${k//_/ } (≤$LIMIT[$k])"; done
  print
  for name in $names; do
    printf '%-18s' ${name/#ref-/$ref }
    for k in $METRICS; do
      if [[ ${sum[$name.$k]} == *lost* ]]; then
        printf '%24s' "typed keys lost"
        continue
      fi
      median ${=sum[$name.$k]}
      if [[ $name == base ]]; then
        base[$k]=$REPLY
        printf '%24.2f' $REPLY
      else
        printf '%13.2f %+6.2f %2d%%' $REPLY $(( REPLY - base[$k] )) $(( (REPLY - base[$k]) * 100 / LIMIT[$k] ))
      fi
    done
    print
  done
  print "$runs runs per shell, interleaved; each ttheme row is the median, its difference from base, and that difference as a share of zsh-bench's threshold (the largest latency its author could not tell from zero)"
  [[ -n $ref ]] || return 0
  print "\nworking tree minus $ref, paired by run: median [p25, p75]"
  for name in off seq terminal-app; do
    printf '%-18s' $name
    for k in $METRICS; do
      a=(${=sum[$name.$k]}) b=(${=sum[ref-$name.$k]}) d=()
      if [[ "$a $b" == *lost* ]]; then
        printf '%24s' "typed keys lost"
        continue
      fi
      for i in {1..$#a}; do d+=$(( a[i] - b[i] )); done
      quantile 25 $d; lo=$REPLY
      quantile 75 $d; hi=$REPLY
      median $d
      printf '%24s' "$(printf '%+.2f [%+.2f, %+.2f]' $REPLY $lo $hi)"
    done
    print
  done
}

calm() {
  local frame
  local -a frames=("${(@ps:\e[?2026h:)${BUF[$1+1,-1]}}")
  local -i at=$(( $1 + ${#frames[1]} )) hints=0
  REPLY=$1
  for frame in ${frames[2,-1]}; do
    (( at += 8 + ${#frame} ))
    [[ $frame == *$'\e[?2026l'* ]] || continue
    if [[ $frame == *$'\n'* ]]; then
      REPLY=$at hints=0
    else
      (( ++hints ))
    fi
  done
  (( hints >= 2 ))
}

ticks() {
  local frame
  local -a frames=("${(@ps:\e[?2026h:)${BUF[$1+1,-1]}}")
  REPLY=0 reply=()
  for frame in ${frames[2,-1]}; do
    [[ $frame == *$'\e[?2026l'* ]] || continue
    if [[ $frame == *$'\n'* ]]; then
      reply=(${#frame})
      break
    fi
    (( ++REPLY ))
  done
  return 0
}

traced() {
  local name=$1 term=$2 mode=$3 focus=$4 keys REPLY
  local -a counts=()
  TERMINAL=$term EXTRA=(TTHEME_TAB_PALETTE=$mode)
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name ($term, $mode): no prompt after the command typed ahead"; return 1 }
  stop
  EXTRA=(TTHEME_TAB_PALETTE=$mode TT_TRACE=1)
  : > $WORK/$name/trace
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name ($term, $mode): no prompt after the command typed ahead"; return 1 }
  MARK=0
  forked $name
  counts+=($REPLY)
  if [[ $mode == off ]]; then
    for keys in $'\r' ${focus:+$'\e[I\r'} $'cd /\r'; do
      mark $name
      step $keys $name
      forked $name
      counts+=($REPLY)
    done
  else
    mark $name
    step "printf '\\e]112\\e\\\\'"$'\r' $name
    step $'\r' $name
    forked $name
    counts+=($REPLY)
  fi
  stop
  TERMINAL="" EXTRA=()
  reply=($counts)
}

focused() {
  local line=${(M)${(f)"$(<$ROOT/dist/shell/start.zsh)"}:#typeset -ga TTHEME_FOCUSES=*}
  local -a focus=(${=${${line#*\(}%\)}})
  (( ${focus[(Ie)$1]} ))
}

heard() {
  local f=$WORK/$1/.state/ttheme/appearance
  upto '[[ -r $f && "$(<$f)" == dark ]]' 3 $1 || { fail "$1 (ghostty, system): the prompt never heard the appearance it asked for"; return 1 }
}

appeared() {
  local name=$1
  TERMINAL=ghostty EXTRA=(TTHEME_TAB_PALETTE=off)
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name (ghostty, system): no prompt after the command typed ahead"; return 1 }
  stop
  rm -f -- $WORK/$name/.state/ttheme/appearance
  EXTRA=(TTHEME_TAB_PALETTE=off TT_TRACE=1)
  : > $WORK/$name/trace
  start $name
  upto '[[ $BUF == *TYPED_42* ]] && prompts && (( REPLY >= 2 ))' 5 $name || { fail "$name (ghostty, system): no prompt after the command typed ahead"; return 1 }
  heard $name || return 1
  rm -f -- $WORK/$name/.state/ttheme/appearance
  mark $name
  step ${${TAB:#zsh}:+:}$'\r' $name || return 1
  heard $name || return 1
  forked $name
  stop
  TERMINAL="" EXTRA=()
}

forks() {
  local -a upd head terms journeys base painted counts row out
  local -A want got
  local term journey line cell expect mark focus
  local -i i more=0 less=0
  zparseopts -D -E -F -- -update=upd || { usage; return 1 }
  head=(${=${(f)"$(<$FORKS)"}[1]})
  terms=(${head[2,-1]})
  for line in ${${(f)"$(<$FORKS)"}[2,-1]}; do
    row=(${=line})
    journeys+=($row[1])
    for (( i = 2; i <= $#row; i++ )); do want[$row[1].$terms[i-1]]=$row[i]; done
  done
  home fork-base
  home fork off
  traced fork-base ghostty off || return 1
  base=($reply)
  traced fork-base ghostty seq || return 1
  painted=($reply)
  for term in $terms; do
    focus=""
    focused $term && focus=1
    traced fork $term off $focus || return 1
    counts=($reply)
    got[start.$term]=$(( counts[1] - base[1] ))
    got[command.$term]=$(( counts[2] - base[2] ))
    got[focus.$term]=-
    (( $#counts == 4 )) && got[focus.$term]=$(( counts[3] - base[2] ))
    got[cd.$term]=$(( counts[-1] - base[3] ))
    traced fork $term seq || return 1
    got[start-seq.$term]=$(( reply[1] - base[1] ))
    got[mend.$term]=$(( reply[2] - painted[2] ))
    got[system.$term]=-
  done
  home fork-system off
  setting $WORK/fork-system 'typeset -g TTHEME_MODE_SYSTEM=1'
  appeared fork-system || return 1
  got[system.ghostty]=$(( REPLY - base[2] ))
  if (( $#upd )); then
    out=("${(pj:\t:)head}")
    for journey in $journeys; do
      row=($journey)
      for term in $terms; do row+=(${got[$journey.$term]}); done
      out+=("${(pj:\t:)row}")
    done
    print -rl -- $out > $FORKS
    print -r -- "wrote $FORKS"
    return 0
  fi
  printf '%-12s' 'forks'
  printf ' %-18s' $terms
  print
  for journey in $journeys; do
    printf '%-12s' $journey
    for term in $terms; do
      cell=${got[$journey.$term]} expect=${want[$journey.$term]}
      if [[ $cell == $expect ]]; then
        mark="✓ $cell"
      elif [[ $cell == - || $expect == - ]] || (( cell > expect )); then
        mark="✗ $cell, was $expect" more+=1
      else
        mark="+ $cell, was $expect" less+=1
      fi
      printf ' %-18s' $mark
    done
    print
  done
  print -r -- "processes a shell with ttheme starts beyond a bare $TAB, counted from its xtrace: a warm new tab (start, start-seq), an empty command, a focus-in, a cd, a command that resets a painted tab's cursor (mend), and in Ghostty a prompt under system (system) — xtrace is off inside a zle widget, so the ask and the hear are counted by shell/check.zsh, not here"
  (( more )) && print -u2 "✗: a hot path starts a process again that $FORKS says it does not — find the new \$(…) or external command"
  (( less )) && print -u2 "+: fewer processes than $FORKS — lock the win in with \`mise run forks --update\`"
  (( more + less == 0 ))
}

usage() { print -u2 "usage: latency.zsh [--shell zsh|bash] check [part] | forks [--update] | bench [--against <ref>] [runs]" }

case $1 in
  check) shift; check $@ ;;
  forks) shift; forks $@ ;;
  bench) shift; bench $@ ;;
  *) usage; return 1 ;;
esac
