if [[ $OSTYPE != linux* ]] || (( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] < 501 )); then
  echo "shell/check.bash skipped: the bash layer needs Linux and bash 5.1, and this is $OSTYPE and bash $BASH_VERSION"
  exit 0
fi
if { : < /dev/tty; } 2> /dev/null; then
  exec setsid -w bash "$0"
fi

root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
unset "${!TTHEME_@}" "${!XDG_@}" "${!KITTY_@}" "${!WARP_@}" TERM_PROGRAM GHOSTTY_RESOURCES_DIR WEZTERM_PANE ALACRITTY_WINDOW_ID KONSOLE_VERSION ITERM_SESSION_ID WT_SESSION TMUX STY PROMPT_COMMAND BASH_ENV ENV
export TMUX_TMPDIR=$root HOME=$root/home TTHEME_KEYS=text TTHEME_AUTO_UPDATE=off LC_ALL=C.UTF-8 TERM=xterm-256color
data=$HOME/.local/share/ttheme conf=$HOME/.config/ttheme state=$HOME/.local/state/ttheme
ver=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' package.json)
mkdir -p "$data/versions/$ver" "$data/shell" "$conf" "$state"
cp -R shell/ttheme.* shell/preview.* shell/layer shell/preview shell/adapters "$data/versions/$ver/"
cp dist/shell/palettes.zsh dist/shell/start.zsh "$data/shell/"
for shell in zsh bash; do
  cp "shell/entry.$shell" "$data/ttheme.$shell"
  cp "shell/launch-tab.$shell" "$data/"
done
ln -s "versions/$ver" "$data/current"
miku=ttheme-project@ttheme/vocaloid/hatsune-miku
sed -i "s|^typeset -g TTHEME_STARTUP=.*|typeset -g TTHEME_STARTUP=$miku|" "$data/shell/start.zsh" "$data/shell/palettes.zsh"

wrong() {
  printf '%s\n' "$@" >&2
  : > "$root/wrong"
}

for file in shell/{launch-tab,ttheme,preview}.bash shell/{layer,preview,adapters}/*.bash; do
  bash -O extglob -n "$file" || wrong "$file: bash cannot parse it"
  bare=$(grep -nE '\breturn *(;|\}|$)' "$file")
  [[ -z $bare ]] || wrong "$file: a return without a status, which bash 5.1 and 5.2 answer with the status from before the signal whose trap it runs under" "$bare"
done

asked=() terminal=()

same() { asked+=("$1" "$2"); }

answers() {
  local shell=$1 fixture=$2 home=$root/tab
  shift 2
  rm -rf "$home"
  cp -R "$HOME" "$home"
  case $shell in
    zsh) set -- zsh -fc 'say() { printf "%s\n" "$*"; }; source "$1" || exit 1; shift; eval "$1"; shift; for asked; do ( eval "$asked" ) 2>&1; printf "=> %d\036" $?; done' zsh "$home/.local/share/ttheme/ttheme.zsh" "$fixture" "$@" ;;
    bash) set -- bash --norc --noprofile -c 'say() { printf "%s\n" "$*"; }; source "$1" || exit 1; shift; __tt_calm eval "$1"; shift; for asked; do ( __tt_calm eval "$asked" ) 2>&1; printf "=> %d\036" $?; done' bash "$home/.local/share/ttheme/ttheme.bash" "$fixture" "$@" ;;
  esac
  mapfile -t -d $'\036' told < <(cd "$home" && HOME=$home env "${terminal[@]}" "$@" < /dev/null 2>&1)
  told=("${told[@]//"$home"/HOME}")
}

compare() {
  local world=$1 fixture=$2 i
  local -a names=() snippets=() wanted=() told=()
  for (( i = 0; i < ${#asked[@]}; i += 2 )); do names+=("${asked[i]}") snippets+=("${asked[i + 1]}"); done
  asked=()
  answers zsh "$fixture" "${snippets[@]}"
  wanted=("${told[@]}")
  answers bash "$fixture" "${snippets[@]}"
  if (( ${#wanted[@]} != ${#snippets[@]} || ${#told[@]} != ${#snippets[@]} )); then
    wrong "$world: asked ${#snippets[@]} things, zsh answered ${#wanted[@]} and bash ${#told[@]}" "${told[*]: -1}"
    return
  fi
  for i in "${!names[@]}"; do
    [[ ${told[i]} == "${wanted[i]}" ]] || wrong "$world: ${names[i]}: < zsh, > bash" "$(diff <(cat -v <<< "${wanted[i]}") <(cat -v <<< "${told[i]}"))"
  done
}

rei=ttheme-project@ttheme/evangelion/ayanami-rei homura=ttheme-project@ttheme/madoka-magica/akemi-homura

stub='__tt_cli() { printf "cli"; printf " [%s]" "$@"; echo; }'

for verb in '' -h --help help 'help all' 'help --help' frobnicate --frobnicate 'help frobnicate' init uninstall use 'use nosuchpalette' 'use homura' 'use akemi-homura' \
  "use $homura" "use $homura --help" 'use a b' akemi-homura 'default nosuchpalette' default 'pins extra' pins 'pin nosuchdirectory' 'pin ssh:' 'pin ssh:bob@teal' 'pin ssh:a/b' \
  unpin 'unpin nosuchdirectory' 'unpin ssh:teal' 'preset a b' 'config extra' 'on extra' 'light extra'; do
  same "ttheme $verb" "ttheme $verb"
done
for verb in add check config dark default edit info light marketplace new off on palette pin pins preset remove share system unpin update use; do
  same "ttheme help $verb" "ttheme help $verb"
  same "ttheme $verb --help" "ttheme $verb --help"
done
same 'ttheme config with an editor' 'EDITOR=echo ttheme config'
same 'the exit code of the CLI' '__tt_cli() { return 3; }; ttheme palette measure'
same 'the words the CLI takes' '__tt_cli() { printf "[%s]" "$@"; }; ttheme palette measure "a b.png" --crop 1,2,3,4 --json'
same 'preview without a terminal' '__tt_preview hub'
for name in akemi-homura "$homura" kita-ikuyo ho ayanami-reii 'a b' '*' '$HOME' ''; do
  same "the palette '$name'" "REPLY=; __tt_resolve ${name@Q}; say \"\$? \$REPLY\"; __tt_label ${name@Q}; say \"\$REPLY\""
done
same 'a name two palettes share' "__tt_palettes; TTHEME_PALETTE[kai@arcade/akemi-homura]=x; TTHEME_SHORT[akemi-homura]='$homura kai@arcade/akemi-homura'; TTHEME_LABEL[$homura]=$homura; TTHEME_LABEL[kai@arcade/akemi-homura]=kai@arcade/akemi-homura; __tt_resolve akemi-homura; say \$?"
compare 'commands' "$stub"

mkdir -p "$HOME"/{work/{app/{src,web},site,'two words','a[1]','$x'},repo/{.git,lib/deep},other/below/further}
ln -s ../work/app "$HOME/other/link"
printf '%s\n' "~/work/**  $miku" "~/work/app  $rei" "~/work/app/**  $homura" "~/work/two words  $homura" "~/work/a[1]  $rei" "~/work/\$x  $miku" "~/repo/**  $rei" "  ~/other/below/   $homura  " \
  '# a note' '' 'broken' "~/work/site  nobody@nowhere/none" "ssh:teal  $miku" "ssh:*.lab  $rei" "ssh:db.*  $homura" "ssh:10.0.0.?  $miku" "ssh:TEAL2  $rei" "ssh:gone  nobody@nowhere/none" > "$conf/pins"
show='__tt_show() { printf "%s\n" "spec [$TTHEME_SPEC] pin [$TTHEME_PIN] base [$TTHEME_BASE_SPEC] painted [${TTHEME_PAINTED-}]"; }; __tt_active() { return 0; }'
for dir in work work/app work/app/src work/site 'work/two words' 'work/a[1]' 'work/$x' repo repo/lib/deep other other/below other/below/further other/link other/link/src / . /tmp; do
  same "the pin of $dir" "cd -- ${dir@Q} && REPLY=; __tt_dir_rule \"\$PWD\"; say \"\$? \$REPLY\""
  same "cd into $dir and out" "$show; cd -- ${dir@Q} && __tt_dir_sync; __tt_show; cd / && __tt_dir_sync; __tt_show"
  same "a palette of the tab's own under $dir" "$show; __tt_wear \"\${TTHEME_PALETTE[$homura]}\" $homura; cd -- ${dir@Q} && __tt_dir_sync; __tt_show; cd / && __tt_dir_sync; __tt_show"
  same "ttheme unpin in $dir" "cd -- ${dir@Q} && ttheme unpin | sort; cat ~/.config/ttheme/pins"
  [[ $dir == work/app ]] || same "the scopes of $dir" "cd -- ${dir@Q} && __tt_pin_scopes \"\$PWD\"; printf '%s\n' \"\${plabel[@]}\" \"\${pkeys[@]}\" \"\$pkdef\""
done
for key in '~/work' '~/work/**' '~/new' '~/work/two words/**' 'ssh:teal' 'ssh:new' '/' '/**' '~' '~/**'; do
  same "a pin saved to $key" "$show; __tt_pin_save $rei ${key@Q} \"\${TTHEME_PALETTE[$rei]}\"; say \$?; cat ~/.config/ttheme/pins; __tt_show"
  same "the pin of $key dropped" "$show; __tt_unpin_drop ${key@Q}; say \$?; cat ~/.config/ttheme/pins; __tt_show"
  same "where $key is" "__tt_pin_where ${key@Q}; say \"\$REPLY\""
done
same 'the last pin dropped' "$show; printf '%s\n' '~/work  $miku' > ~/.config/ttheme/pins; __tt_pins_load; __tt_unpin_drop '~/work'; ls ~/.config/ttheme"
same 'ttheme pins' 'ttheme pins'
for dir in work/app/src other repo/lib; do same "the pins map in $dir" "cd ${dir@Q}; __tt_pins_map"; done
same 'ttheme unpin with a path' 'ttheme unpin work/app; say $?; cat ~/.config/ttheme/pins'
same 'ttheme unpin with a host' 'ttheme unpin ssh:teal; say $?; cat ~/.config/ttheme/pins'
for path in "$HOME" "$HOME/work" "$HOME/work/a b" "${HOME}x" / /etc ''; do same "the short name of $path" "__tt_tilde ${path@Q}; say \"\$REPLY\""; done
compare 'pins' "$stub"

line() { same "ssh pins at: $1" "__tt_active() { return 0; }; TTHEME_STARTUP=$miku; typed_line ${1@Q} > /dev/null; say \"[\$TTHEME_SSH_SPEC]\""; }
for host in teal TEAL bob@teal me@teal2 db.one x.lab a.b.lab 10.0.0.5 10.0.0.55 gone nowhere ssh://bob@teal:22 ssh://teal '[::1]' teal. ''; do
  same "the pin of the host $host" "REPLY=; __tt_ssh_rule ${host@Q}; say \"\$? \$REPLY\""
  line "ssh $host"
done
for typed in 'ssh -p 22 teal' 'ssh -p22 teal' 'ssh -l bob teal' 'ssh -t teal htop' 'ssh -tt teal htop' 'ssh teal htop' 'ssh teal -t htop' 'ssh -N teal' 'ssh -T teal' 'ssh -W a:1 teal' 'ssh -f teal' 'ssh -G teal' 'ssh -V' 'ssh -Q cipher' \
  'ssh -o User=bob teal' 'ssh -oUser=bob teal' 'ssh -oRequestTTY=force teal htop' 'ssh -4 -A teal' 'ssh -vvv teal' 'ssh -i ~/.ssh/id teal' 'ssh -L 1:a:2 teal' 'ssh -J jump teal' 'ssh -Nf teal' 'ssh -tp 22 teal' 'ssh -- teal' 'ssh -O exit teal' \
  '/usr/bin/ssh teal' 'command ssh teal' 'exec ssh teal' 'env TERM=xterm ssh teal' 'TERM=xterm ssh teal' 'sudo ssh teal' 'time ssh teal' '\ssh teal' 'sshfs teal:/ x' 'kitten ssh teal' 'kitty +kitten ssh teal' 'wezterm ssh teal' 'ghostty +ssh teal' 'ghostty +ssh --x -- teal' \
  'ssh teal | cat' 'echo x | ssh teal' 'ssh teal > out' 'ssh teal < in' 'ssh teal 2> err' 'ssh teal &' 'ssh teal; ls' 'ls; ssh teal' 'ls && ssh teal' '(ssh teal)' '{ ssh teal; }' 'ssh "teal"' "ssh 'teal'" 'ssh te\al' 'ssh $host' 'ssh teal # note' 'ssh teal "echo; ls"' 'mosh teal' 'autossh teal' 'autossh -M 0 teal' 'et teal' 'scp a teal:' 'gcloud ssh teal' 'if ssh teal; then ls; fi' 'while ssh teal; do :; done' '  ssh   teal  ' 'ssh teal && echo done'; do
  line "$typed"
done
compare 'ssh' "$stub"'; if [ -n "$ZSH_VERSION" ]; then typed_line() { __tt_ran "" "" "$1"; }; else typed_line() { __tt_ssh_worn "$1"; }; fi'

for text in '' a 'plain words' 'a  b' '배경 이미지' 'らき☆すた' 'エヴァンゲリオン' 'हिन्दी' 'mixed 배경 text' '\u00b7•…\u2014' 'e\u0301te\u0301' '👩‍🚀 go' '⚠️ x' 'ñandú' $'tab\there'; do
  printf -v text '%b' "$text"
  for width in 0 1 2 5 8 12 40; do
    same "'$text' cut to $width" "__tt_clip ${text@Q} $width; say \"\$? [\$REPLY]\""
  done
done
same 'colors in a cut line' 'text="${TTHEME_SGR[bold]}bold${TTHEME_SGR[/bold]} and ${TTHEME_SGR[dim]}dim words${TTHEME_SGR[/dim]}"; for width in 3 4 5 9 14 40; do __tt_clip "$text" $width; say "$? [$REPLY]"; done'
for keys in enter 'ctrl+u' 'shift+tab' 'alt+shift+ctrl+a' 'pgup pgdn / home end' 'bksp' 'f1' ''; do
  same "the keys '$keys'" "__tt_cap ${keys@Q}; say \"[\$REPLY]\"; TTHEME_KEYS=mac; __tt_cap ${keys@Q}; say \"[\$REPLY]\""
done
for keys in 'enter  tab  opens the picker under the slot' 'Any text  bksp  ctrl+u clears' 'the bksp of it' '↑↓  lightness  ←→  chroma  ⇧←→  hue by 5'; do
  same "the help line '$keys'" "__tt_capped ${keys@Q}; say \"[\$REPLY]\"; TTHEME_KEYS=mac; __tt_capped ${keys@Q}; say \"[\$REPLY]\""
done
for bytes in '26 22 29' '26 22 29 204' '0' '255 255' '1 2 3 4 5 6 7'; do same "base64 of the bytes $bytes" "__tt_b64 $bytes; say \"\$REPLY\""; done
for text in a ab abc 'ttheme_worn' '색' $'\n'; do same "base64 of '$text'" "__tt_b64s ${text@Q}; say \"\$REPLY\""; done
compare 'text' "$stub"

paint() {
  local setup="__tt_active() { return 0; }; __tt_reload() { say reload; }; __tt_nap() { :; }; __tt_show() { printf '%s\n' \"spec [\$TTHEME_SPEC] painted [\${TTHEME_PAINTED-}]\"; }" spec name
  terminal=("${@:2}")
  same 'the adapter' 'say "$TTHEME_ADAPTER"; __tt_paints; say $?; __tt_keepable; say $?; __tt_reverts; say $?; __tt_holds; say $?; __tt_takes_default; say $?; __tt_reports_appearance; say $?; __tt_follows_focus; say $?; __tt_appearance_resets; say $?'
  for name in "$miku" "$rei"; do
    spec="\"\${TTHEME_PALETTE[$name]}\""
    same "$name painted" "$setup; __tt_apply $spec; say \$?; __tt_show"
    same "$name worn" "$setup; __tt_wear $spec $name; say \$?; __tt_show"
    same "$name worn twice" "$setup; __tt_wear $spec $name > /dev/null; __tt_wear $spec $name; __tt_show"
    same "$name with the tab's color off" "$setup; TTHEME_TAB_COLOR=off; __tt_apply $spec; __tt_show"
    same "$name off again" "$setup; __tt_wear $spec $name > /dev/null; TTHEME_STARTUP=; __tt_off_here; __tt_show"
    same "$name put back" "$setup; __tt_wear $spec $name > /dev/null; __tt_repaint; __tt_show"
    same "$name reset" "$setup; __tt_wear $spec $name > /dev/null; TTHEME_SPEC=; __tt_osc_reset; __tt_show"
    same "$name announced" "$setup; TTHEME_FX=none; __tt_wear $spec $name > /dev/null; __tt_announce"
    same "$name in tmux" "$setup; TTHEME_TMUX=1; __tt_apply $spec; __tt_show"
  done
  compare "$1" "$stub"
}

paint alacritty ALACRITTY_WINDOW_ID=1
paint kitty TERM=xterm-kitty KITTY_WINDOW_ID=1
paint foot TERM=foot
paint ghostty TERM_PROGRAM=ghostty TERM=xterm-ghostty
paint wezterm TERM_PROGRAM=WezTerm WEZTERM_PANE=0
paint konsole KONSOLE_VERSION=260803
paint contour TERM_PROGRAM=contour
paint rex TERM_PROGRAM=rex
paint rio TERM_PROGRAM=rio
paint orca TERM_PROGRAM=Orca
paint windows-terminal WT_SESSION=a-b
paint warp TERM_PROGRAM=WarpTerminal
paint editor NVIM=/tmp/nvim.sock TERM_PROGRAM=ghostty
paint unknown TERM=xterm-256color
paint 'two terminals at once' KITTY_WINDOW_ID=1 WEZTERM_PANE=0
terminal=()

settings='shown() { for name in "${TTHEME_SETTINGS[@]}"; do eval "printf \"%s\n\" \"$name=[\${$name-}]\""; done; printf "%s\n" "config [$TTHEME_CONFIG] base [$TTHEME_CONFIG_BASE] pins [$TTHEME_PINS_FILE]"; }
moved() { sed -i "1s/\$/ $1/" ~/.local/share/ttheme/shell/start.zsh; touch -d "+$1 hours" ~/.local/share/ttheme/shell/start.zsh; }
tuned() { cat > "$1"; touch -d "+$2 hours" "$1"; }'
config=$conf/config.zsh own=$conf/presets/outside
same 'the settings of a tab with no config.zsh' shown
same 'a setting saved with no config.zsh' '__tt_config_write TTHEME_SORT cast; say $?; cat ~/.config/ttheme/config.zsh; __tt_reconfig; say $?; shown'
same 'settings saved together' '__tt_config_write TTHEME_SORT cast TTHEME_BG_BLUR 4 TTHEME_SORT abc; cat ~/.config/ttheme/config.zsh'
for value in off '' 'a b' '$HOME' '*' '"q"'; do
  same "TTHEME_FIND_BLOCK saved as '$value'" "__tt_config_write TTHEME_FIND_BLOCK ${value@Q}; say \$?; grep FIND_BLOCK ~/.config/ttheme/config.zsh; __tt_reconfig; say \"[\$TTHEME_FIND_BLOCK]\""
done
compare 'no settings' "$stub; $settings"

printf '%s\n' '# mine' ': ${TTHEME_MODE:=light}' ': ${TTHEME_SORT:=cast}' '# : ${TTHEME_GROUP:=work}' 'TTHEME_BG_BLUR=3' 'export TTHEME_FX=none' ": \${TTHEME_FIND_BLOCK:='a b'}" 'if [[ -n $HOME ]]; then : ${TTHEME_MOUSE:=off}; fi' > "$config"
same 'the settings of a config.zsh by hand' shown
for setting in 'TTHEME_MODE dark' 'TTHEME_MODE light' 'TTHEME_SORT abc' 'TTHEME_GROUP marketplace' 'TTHEME_BG_BLUR 0' 'TTHEME_FX typewriter' 'TTHEME_MOUSE on' 'TTHEME_KEYS mac'; do
  same "$setting saved by hand" "__tt_config_write $setting; say \$?; cat ~/.config/ttheme/config.zsh; __tt_reconfig; shown"
done
same 'a config.zsh another tab wrote' "tuned ~/.config/ttheme/config.zsh 1 <<< ': \\${TTHEME_SORT:=recent}'; __tt_reconfig; say \$?; shown; __tt_reconfig; say \$?"
same 'a setting typed in the tab' "TTHEME_SORT=mine; tuned ~/.config/ttheme/config.zsh 1 <<< ': \\${TTHEME_SORT:=recent}'; __tt_fresh; shown"
compare 'settings by hand' "$stub; $settings"
terminal=(TTHEME_SORT=outer TTHEME_MODE=system)
same 'exported settings' shown
same 'exported settings after a change' "tuned ~/.config/ttheme/config.zsh 1 <<< ': \\${TTHEME_SORT:=recent}'; __tt_reconfig; shown; env | grep ^TTHEME_ | grep -v KEYS | sort"
compare 'settings from the environment' "$stub; $settings"
terminal=()

mkdir -p "$own"
printf '%s\n' ': ${TTHEME_TAB_COLOR:=off}' ': ${TTHEME_SORT:=cast}' > "$own/config.zsh"
printf '%s\n' "~/work/**  $rei" > "$own/pins"
printf '%s\n' ': ${TTHEME_GROUP:=marketplace}' ': ${TTHEME_TAB_PALETTE:=seq}' > "$config"
outside="echo 'typeset -g TTHEME_PRESET=outside' >> ~/.local/share/ttheme/shell/start.zsh; moved 1"
same 'a preset another tab switched to' "$outside; __tt_fresh; shown; cd ~/work; REPLY=; __tt_dir_rule \"\$PWD\"; say \"\$REPLY\""
same 'a pin saved in a preset' "$outside; __tt_pin_save $homura ~/work \"\${TTHEME_PALETTE[$homura]}\"; cat ~/.config/ttheme/presets/outside/pins"
same 'a setting of its own saved in a preset' "$outside; __tt_fresh; __tt_config_write TTHEME_TAB_COLOR on TTHEME_GROUP work; cat ~/.config/ttheme/presets/outside/config.zsh ~/.config/ttheme/config.zsh"
same 'a preset whose folder went' "$outside; rm -r ~/.config/ttheme/presets/outside; __tt_fresh; __tt_config_write TTHEME_TAB_COLOR off; shown; ls ~/.config/ttheme/presets"
same 'a preset switched off again' "$outside; __tt_fresh; sed -i /PRESET=outside/d ~/.local/share/ttheme/shell/start.zsh; moved 2; __tt_fresh; shown"
compare 'presets' "$stub; $settings"
rm -rf "$conf/presets" "$config"

release='now=$(date +%s)000
put() { mkdir -p ~/.local/state/ttheme; printf "%s\n" "$1" > ~/.local/state/ttheme/release.json; }
told() { sed "s/[0-9]\{13\}/TIME/g" ~/.local/state/ttheme/release.json; }
tab() { TTHEME_RELEASE_AT=- TTHEME_RELEASE_NEXT=0; __tt_release "$@"; say "spawned $spawned"; told; }
__tt_active() { return 0; }; __tt_release_tty() { return 0; }; __tt_release_spawn() { spawned=$(( spawned + 1 )); }
TTHEME_VERSION=1.2.29 TTHEME_AUTO_UPDATE=on TTHEME_OUTDATED="ttheme %s is out, you have %s" spawned=0'
hour=3600000 day=86400000
for stamp in '' '{"checked":$now}' "{\"checked\":\$(( now - $day + $hour ))}" "{\"checked\":\$(( now - $day - 5000 ))}" "{\"checked\":\$now,\"latest\":\"1.2.30\",\"since\":\$(( now - $hour ))}" \
  "{\"checked\":\$now,\"latest\":\"1.2.30\",\"since\":\$(( now - 3 * $day ))}" "{\"checked\":\$now,\"latest\":\"1.2.30\",\"told\":\$(( now - $hour )),\"since\":\$(( now - 3 * $day ))}" \
  "{\"checked\":\$now,\"latest\":\"1.2.30\",\"told\":\$(( now - 2 * $day )),\"since\":\$(( now - 3 * $day ))}" '{"checked":$now,"latest":"1.2.29"}' '{"checked":$now,"latest":"1.2.9"}' '{"checked":$now,"latest":"1.10.0"}' '{"checked":0,"latest":"1.2.30"}' \
  "{\"checked\":\$(( now - $hour - 5000 )),\"latest\":\"1.2.30\"}" '{"checked":$now,"trying":$now}' '{"checked":$now,"latest":"1.2.29","trying":$(( now - 40000 ))}' "{\"checked\":\$(( now - 23 * $hour )),\"latest\":\"1.2.30\",\"failed\":\$now}" 'not json' '{}'; do
  written="put \"${stamp//\"/\\\"}\""
  [[ -n $stamp ]] || written=:
  same "a prompt with the stamp $stamp" "$written; tab; tab"
  same "the hub with the stamp $stamp" "$written; tab hub; tab hub"
  same "a prompt with updates off and the stamp $stamp" "$written; TTHEME_AUTO_UPDATE=off; tab"
  same "a prompt on CI with the stamp $stamp" "$written; CI=true; tab; CI=false; tab"
  same "Preview's version with the stamp $stamp" "$written; __tt_preview() { :; }; . \"\$TTHEME_CODE/preview.\${ZSH_VERSION:+z}\${BASH_VERSION:+ba}sh\"; vline= vchk=0 vwarn=0 vnew=0 vgood=0; __tt_pv_standing; say \"\$vline|\$vchk|\$vwarn|\$vnew|\$vgood\""
done
compare 'releases' "$stub; $release"

backgrounds=$data/backgrounds kagami=ttheme-project--ttheme--lucky-star--hiiragi-kagami
mkdir -p "$backgrounds"
for file in "$kagami@fill-42.png" "$kagami@60-bottom-right.png" "$kagami@130-bottom-right-1600x1000.png" wall.png ttheme-project--ttheme--vocaloid--hatsune-miku.png; do : > "$backgrounds/$file"; done
printf '%s\n' '# by inkwell,paperboat' '# from safebooru 400001 https://safebooru.org/index.php?page=post&s=view&id=400001' '# image safebooru_400001 1/1' '# colors tone' \
  "background-image = $kagami@fill-42.png" 'background-image-fit = cover' 'background-image-opacity = 0.2' '# credit safebooru_400001 Background art by inkwell (x.com/inkwell), paperboat https://www.pixiv.net/artworks/123' \
  '# source safebooru_400001 pixiv 123 https://www.pixiv.net/artworks/123' '# profile safebooru_400001 inkwell x https://x.com/inkwell' '# profile safebooru_400001 paperboat pixiv https://www.pixiv.net/users/9 x https://x.com/paperboatart' > "$backgrounds/$kagami.conf"
printf '%s\n' "background-image = $kagami@130-bottom-right-1600x1000.png" 'background-image-fit = cover' 'background-image-position = bottom-right' 'background-image-opacity = 0.252' > "$backgrounds/$kagami.tune.conf"
printf '%s\n' 'background-image = wall.png' 'background-image-fit = cover' 'background-image-position = center' 'background-image-opacity = 0.35' > "$backgrounds/ttheme-project--ttheme--vocaloid--hatsune-miku.conf"
kagami=ttheme-project@ttheme/lucky-star/hiiragi-kagami
pictures='__tt_active() { return 0; }; __tt_reload() { say reload; }; __tt_ghostty_took() { :; }
tables="bgfrom bgurl bgby bgsrc bgfill bgfocus bgsize bgpos bgop bgdef bgoff bgbase bgload bgshot bgshotkey bgcolors bgedges bgcred bgpage bgprof"
loaded() { typeset -A bgfrom=() bgurl=() bgby=() bgsrc=() bgfill=() bgfocus=() bgsize=() bgpos=() bgop=() bgdef=() bgoff=() bgbase=() bgload=() bgshot=() bgshotkey=() bgdim=() bgtunef=() bgofff=() bgimages=() bgpic=() bgpics=() bgact=() bgview=() bgswap=() bgthumb=() tsnaps=() bgedit=() bgcolors=() bgedges=() bgcred=() bgpage=() bgprof=(); __tt_bg_load "$1"; "${@:2}"; }
held() { for table in $(echo $tables); do eval "printf \"%s [%s]\n\" $table \"\${${table}[\$1]-}\""; done; }
files() { ( cd ~/.local/share/ttheme/backgrounds; ls; cat *.conf ); }
[ -z "$BASH_VERSION" ] || { unset -f __tt_preview; . "$TTHEME_CODE/preview.bash"; }'
for numbers in '2560 1550 0 0 714 518 1 1 -70 0 855 518' '2045 1994 0 0 800 640 8 16 407 256 393 384' '2560 1550 -40 -36 2944 1773 16 34 -40 -36 2944 1782 1' '100 100 0 0 10 10 1 1 0 0 10 10' '3000 200 0 0 640 480 8 16 0 0 640 480'; do
  same "a picture placed at $numbers" "REPLY=; __tt_bg_place $numbers; say \"\$? \$REPLY\""
done
for numbers in '2056 2560 1600 1000 199 5 contain 62' '2056 2560 1600 1000 fill 5 cover 42' '800 600 1600 1000 100 9 contain 50' '800 600 1600 1000 40 1 contain 50' '4000 300 900 1200 fill 7 cover 10' '4000 300 900 1200 140 3 contain'; do
  same "a picture framed at $numbers" "REPLY=; __tt_bg_frame $numbers; say \"\$? \$REPLY\""
done
same 'the window a picture covers' 'REPLY=; pw=179 ph=50 bgcw=16 bgch=34 bgrel=1 bgpad="36 36 28 28 1"; __tt_bg_surface; say "$REPLY"; bgpad="0 0 0 0 0"; __tt_bg_surface; say "$REPLY"'
for name in $kagami $miku $rei; do
  same "the picture of $name" "loaded $name held $name"
  same "the files of $name saved as they are" "loaded $name __tt_bg_write $name; files"
  same "the files of $name made smaller" "smaller() { bgsize[$name]=40 bgpos[$name]=3 bgop[$name]=0.5; __tt_bg_write $name; say \$?; }; loaded $name smaller; files; loaded $name held $name"
  same "the files of $name hidden" "hidden() { bgoff[$name]=1; __tt_bg_write $name; say \$?; }; loaded $name hidden; files; loaded $name held $name"
  same "the files of $name back to its defaults" "plain() { bgsize[$name]=fill bgpos[$name]=5 bgop[$name]=0.2 bgoff[$name]=0; __tt_bg_write $name; say \$?; }; loaded $name plain; files"
  same "the look of $name" "__tt_shown $name; say \$?; cat ~/.local/share/ttheme/backgrounds/shown.conf; __tt_shown $name; say \$?; TTHEME_FRONT=0; __tt_shown $rei; say \$?; TTHEME_FRONT=1; __tt_shown $rei; say \$?; cat ~/.local/share/ttheme/backgrounds/shown.conf; __tt_bg_shown; say \"\$REPLY\""
  for width in 12 20 40 80; do
    same "the credit of $name in $width columns" "credit() { local tune=$name tpick=$name color=0; __tt_pv_bg_credit $width; say \"\$REPLY\"; __tt_pv_bg_profiles $width; say \"\$REPLY\"; }; loaded $name credit"
  done
done
terminal=(TERM_PROGRAM=ghostty)
compare 'pictures in Ghostty' "$stub; $pictures"
terminal=()

color='__tt_color() { return 0; }'
for dir in work/app/src other repo/lib work; do same "the colored map of pins in $dir" "cd ${dir@Q}; __tt_pins_map"; done
same 'an unpinned directory in color' "cd work/site; ttheme unpin | sort"
same 'the line for a tab here' 'cd work/app/src; __tt_here_line Here; say "$REPLY"; cd /; __tt_here_line Then; say "$REPLY"'
same 'help in color' 'ttheme help; ttheme help pin'
compare 'color' "$stub; $color"

modes='__tt_active() { return 0; }; __tt_reload() { say reload; }; __tt_wake() { say wake; }; __tt_resync() { say "sync for $(cat ~/.local/state/ttheme/appearance)"; }; TTHEME_MODE_SYSTEM=1 TTHEME_MODE_WORN=dark'
for heard in dark light; do
  same "the appearance $heard" "__tt_appearance_of $heard; say \"\$? \$REPLY\"; __tt_appearance_resets; say \$?"
done
same 'the appearance another terminal wrote' "$modes; mkdir -p ~/.local/state/ttheme; echo dark > ~/.local/state/ttheme/appearance; __tt_appeared; say \"\$? \$(cat ~/.local/state/ttheme/appearance)\""
compare 'appearance' "$stub"

rc=$HOME/check.rc
printf '%s\n' "~/work/**  $miku" "ssh:teal  $rei" > "$conf/pins"

plain() { sed $'s/\e\\][^\e\a]*\\(\e\\\\\\|\a\\)//g; s/\e\\[[?0-9;]*[a-zA-Z]//g'; }

typed() {
  local before=$1 lines=$2
  printf '%s\n' 'unset PROMPT_COMMAND' 'unalias -a' 'PS1= PS2=' "$before" '. ~/.local/share/ttheme/ttheme.bash' > "$rc"
  out=$(cd "$HOME" && env ALACRITTY_WINDOW_ID=1 "${@:3}" timeout -s KILL 20 bash --noediting --noprofile --rcfile "$rc" -i <<< "$lines" 2> "$root/errors")
  errors=$(plain < "$root/errors" | grep -v 'no job control in this shell\|cannot set terminal process group\|^exit$\|^$')
  out=$(plain <<< "$out")
}

holds() {
  [[ $2 == "$3" ]] || wrong "$1: < wanted, > got" "$(diff <(cat -v <<< "$3") <(cat -v <<< "$2"))"
  [[ -z $errors ]] || wrong "$1 wrote to the screen:" "$errors"
  errors=
}

typed 'seen=; PROMPT_COMMAND="seen+=\" \$?\""' $'false\n(exit 7)\ntrue\necho "$seen"'
holds "the status a user's prompt command sees" "$out" ' 0 1 7 0'
typed '' $'PROMPT_COMMAND=(\'__tt_precmd; seen+=" $?"\')\nfalse\n(exit 7)\necho "$seen"'
holds "the status after the layer's own prompt command" "$out" ' 0 1 7'
typed 'one() { a+=1; }; two() { b+=2; }; PROMPT_COMMAND=(one two)' $':\necho "$a $b ${PROMPT_COMMAND[*]:0:2}"'
holds "a user's prompt commands in an array" "$out" '11 22 one two'
typed '' $'(exit 7)\necho $?\n: one two\necho "$_"\necho "${#PROMPT_COMMAND[@]}"\n. ~/.local/share/ttheme/ttheme.bash\necho "${#PROMPT_COMMAND[@]}"'
holds 'the status and the last word a command leaves, and a second read of the layer' "$out" $'7\ntwo\n2\n2'
typed 'PS0="[ps0]"' $':\n:'
out=$errors errors=
holds "a user's PS0" "${out%exit}" '[ps0][ps0]'
typed "trap 'echo \"ran \$BASH_COMMAND\"' DEBUG" $'cd work\necho "$TTHEME_PIN"\ntrap -p DEBUG > ~/trap; grep -c ran ~/trap'
holds "a user's DEBUG trap beside a pin" "$(grep -v '__tt_\|TTHEME_TRAPP\|TTHEME_ASIDE\|__bp_inside\|/dev/fd/9\|^ran PS1\|^ran \. ' <<< "$out" | uniq)" "$(printf '%s\n' 'ran cd work' 'ran echo "$TTHEME_PIN"' "$HOME/work/**" 'ran trap -p DEBUG > ~/trap' 'ran grep -c ran ~/trap' 1 'ran grep -c ran ~/trap')"
typed 'ssh() { echo "${TTHEME_SSH_SPEC%% *}"; }' $'ssh teal\nssh teal | cat\nls > /dev/null; ssh teal\n(ssh teal)\ncd work && ssh teal\ncd\nssh -N teal\nssh teal'
holds 'the palette while ssh runs' "$out" $'#12181d\n\n\n\n\n\n#12181d'
if (( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] >= 503 )); then
  typed 'ssh() { echo "${TTHEME_SSH_SPEC%% *}"; }; hook() { :; }' $'PS0+=\'${ hook; }\'\nssh teal\nls > /dev/null; ssh teal'
  holds "the palette while ssh runs, beside another tool's hook in PS0" "$out" '#12181d'
fi
typed "trap 'echo bye' EXIT; trap 'echo resized' WINCH" $'ls ~/.local/state/ttheme/shells | sed "s/$$/PID/"\n__tt_poked() { echo woken; }\nkill -WINCH $$\n:\ntrap -p WINCH | grep -c resized'
holds "a user's EXIT and WINCH traps" "$out" $'PID.winch\nresized\n1\nbye'
[[ -z $(ls "$state/shells" 2> /dev/null) ]] || wrong 'a closed tab stayed on the list of tabs to wake'
typed 'rm() { (kill -HUP "$BASHPID"; command rm "$@"); }' :
[[ -z $(ls "$state/shells" 2> /dev/null) ]] || wrong 'a tab whose terminal hung up while it closed stayed on the list of tabs to wake'
typed '' $'before=$(shopt -p; set +o; declare -p IFS)\nttheme pins > /dev/null\ncd work\ncd ..\n[[ $before == "$(shopt -p; set +o; declare -p IFS)" ]] && echo same'
holds "a user's shell options" "$out" same
typed 'shopt -s nullglob dotglob; shopt -u extglob' $'__tt_cli() { kill -INT $$; }\nttheme update\nshopt -q nullglob && shopt -q dotglob && ! shopt -q extglob && echo kept'
holds "a user's shell options after ctrl+c in ttheme" "$out" kept
after_tmux() {
  typed "$1; alias mux='tmux -V'" $'__tt_rewear() { echo "paints again"; }\n:\nmux > /dev/null\n:\n'"$(type -P tmux)"$' -V > /dev/null\n:'
  holds "a tab after tmux, with $2" "$out" $'paints again\npaints again'
}
after_tmux 'set -h' 'a pin'
after_tmux 'set +h' 'a pin and set +h'
mv "$conf/pins" "$root/pins"
after_tmux 'set +h' 'no pin and set +h'
mv "$root/pins" "$conf/pins"
typed '' $'before=${EPOCHREALTIME/[.,]}\nfor (( i = 0; i < 20000; i++ )); do :; done\n(( ${EPOCHREALTIME/[.,]} - before < 2000000 )) && echo quick'
holds 'a loop of 20,000 commands beside a pin' "$out" quick
printf -v long '%0100000d' 0
typed '' $'before=${EPOCHREALTIME/[.,]}\n: ssh '"$long"$'\n(( ${EPOCHREALTIME/[.,]} - before < 1000000 )) && echo quick'
holds 'the prompt after a command of 100,000 characters' "$out" quick
typed 'ssh() { :; }' $'{ sleep 9 & mine=$!; } 2> /dev/null\ndisown\nssh teal\n[[ $! == "$mine" ]] && echo same\nkill "$mine"'
holds "a user's last background job after ssh" "$out" same
typed $'trap \'echo "one\ntrap -- two"\' EXIT' :
holds "a user's EXIT trap of two lines" "$out" $'one\ntrap -- two'
typed '' $': > use\ntold() { COMP_LINE=$1 COMP_POINT=${#1} COMPREPLY=(); __tt_complete ttheme "${1##* }" ""; echo "${#COMPREPLY[@]}"; }\ntold "ttheme us? "\ntold "ttheme use hatsune"\nrm use'
holds 'tab completion after a word with a wildcard' "$out" $'0\n1'
bare=$(LC_ALL=xx_XX.UTF-8 bash --noprofile --rcfile /dev/null -ic : 2>&1 | grep -c setlocale)
typed '' $'told() { REPLY=; "$@"; echo "$REPLY"; }\ntold __tt_calm __tt_b64s a\ntold __tt_calm __tt_char 1 <<< a\ntold __tt_calm __tt_sift $\'\\e[0n\'\ntold __tt_calm __tt_spelled a\nttheme pins > /dev/null' LC_ALL=xx_XX.UTF-8
[[ $(grep -c setlocale <<< "$errors") != "$bare" ]] || errors=
holds 'a tab whose LC_ALL names a locale this machine lacks' "$out" $'YQ==\na\n\na'
typed 'vars=$(compgen -v | sort) functions=$(compgen -A function | sort)' $'comm -13 <(echo "$vars") <(compgen -v | sort) | grep -v "^TTHEME_\\|^BASH_\\|^COMP_\\|^FUNCNAME$\\|^LINENO$\\|^PIPESTATUS$\\|^functions$\\|^vars$\\|^PS0$\\|^PROMPT_COMMAND$\\|^_$\\|^REPLY$\\|^OPTIND$\\|^OLDPWD$\\|^COLUMNS$\\|^LINES$\\|^HIST"\ncomm -13 <(echo "$functions") <(compgen -A function | sort) | grep -v "^__tt_\\|^ttheme$"'
holds 'the names the layer leaves in the shell' "$out" ''
typed '' $'( PS1="$ " TTHEME_FOCUS=1 TTHEME_REPORTING=0; __tt_editing() { :; }\nline() { __tt_line_opens "$1"; printf "%q " "${PS1@P}" "${PS1@P}"; echo; }\nline 0; line 0; line 1\n__tt_line_opens 1; PS1="> "; line 0\nshopt -u promptvars; PS1="$ "; __tt_line_opens 1; printf "%q\\n" "$PS1" )'
holds 'the prompt turns the report of the focus on ahead of all it shows, once, again after a command, and later if nothing showed it' "$out" $'$\'\\001\\E[?1004h\\E^\\002\\n\\001\\E\\\\\\002$ \' \\$\\  \n\\$\\  \\$\\  \n$\'\\001\\E[?1004h\\E^\\002\\n\\001\\E\\\\\\002$ \' \\$\\  \n$\'\\001\\E[?1004h\\E^\\002\\n\\001\\E\\\\\\002> \' \\>\\  \n\\$\\ '

lines=$'cd ~/work\necho "$TTHEME_PIN"\nttheme pins\ncd /\necho "[$TTHEME_PIN]"\nttheme use nosuchpalette 2>&1\nttheme help pin'
typed '' "$lines"
plain=$out
holds 'a tab with the options bash starts with' "$plain" "$out"
for option in "alias mkdir=false rm=false kill=false printf=false node=false" 'set -u' 'set -f' 'set -o noclobber' 'set -o posix' 'set +o history' 'shopt -s nullglob' 'shopt -s failglob' 'shopt -s dotglob' 'shopt -s nocasematch' 'shopt -s nocaseglob' 'shopt -s extglob' 'IFS=:' 'IFS=' 'shopt -s lastpipe' 'shopt -s compat44' 'unset HISTFILE'; do
  typed "$option" "$lines"
  holds "a tab with $option" "$out" "$plain"
done

opens() {
  out=$(env "${@:3}" bash --norc --noprofile -c '. "$1"; __tt_active() { return 0; }; __tt_hook() { TTHEME_FOCUS=1; }; __tt_listen() { :; }; __tt_ask() { echo asked; return 1; }; __tt_announce() { echo named; }
    __tt_started; __tt_prompts; TTHEME_RAN=1; __tt_prompts' bash "$data/ttheme.bash" 2>&1 | plain)
  holds "$1" "$out" "$2"
}
opens 'a new tab names its palette and asks the terminal nothing' named ALACRITTY_WINDOW_ID=1
opens 'a new WezTerm tab names its palette once and asks the terminal nothing' named WEZTERM_PANE=0

for shell in bash fish; do
  printf '%s\n' '#!/bin/sh' 'echo "${0##*/} [$*]"' > "$root/$shell"
  chmod +x "$root/$shell"
  out=$(SHELL=$root/$shell bash "$data/launch-tab.bash" --posix 2>&1)
  [[ $shell == bash ]] && wanted='bash [--posix]' || wanted='fish []'
  holds "the words Ghostty hands bash, in a tab whose shell is $shell" "$out" "$wanted"
  rm "$root/$shell"
done

for muxed in 0 1; do
  out=$(bash --norc --noprofile -c '. "$1"; __tt_ask() { REPLY=$'"'"'\e]11;rgb:0000/0000/0000\e\\'"'"'; }; __tt_wear() { echo "wears $2"; }; __tt_apply() { echo "paints again"; }
    TTHEME_TMUX=$2 TTHEME_PAINTED=1 TTHEME_SPEC=${TTHEME_PALETTE[$TTHEME_STARTUP]} TTHEME_PINS=([ssh:teal]=$3)
    TTHEME_RAN=1; __tt_mend; echo "$TTHEME_RAN"; __tt_ssh_worn "ssh teal" whole' bash "$data/ttheme.bash" "$muxed" "$rei" 2>&1)
  if (( muxed )); then
    holds 'a tmux pane after a command and at ssh, where painting would reach the pane in front' "$out" 0
  else
    holds 'a tab after a command that changed its colors and at ssh' "$out" $'paints again\n0\nwears '"$rei"
  fi
done

for follows in 0 1; do
  for worn in "$miku" "$rei" -; do
    out=$(TERM_PROGRAM=WarpTerminal WARP_TERMINAL_SESSION_UUID=tab bash --norc --noprofile -c '. "$1"; follows=$2
      __tt_warp_follows() { (( follows )); }; __tt_warp_unpictured() { REPLY=plain; }; __tt_warp_ref() { REPLY=$2; }; __tt_warp_set() { echo "shows $1"; }
      mkdir -p "$TTHEME_WARP_TABS"; echo "1 - $3 - - -" > "$TTHEME_WARP_TABS/tab"; __tt_bg_hide "$4"; rm -r "$TTHEME_WARP_TABS"' bash "$data/ttheme.bash" "$follows" "$worn" "$miku" 2>&1)
    wanted="shows $miku"
    (( ! follows )) || [[ $worn == "$miku" ]] || wanted=
    holds "a Warp tab that wears $worn while the editor of $miku opens, with follows=$follows" "$out" "$wanted"
  done
done

typed 'OSTYPE=darwin25' $'declare -f ttheme | grep -c "zsh -c"\ncompgen -A function __tt_'
holds 'bash on another system, which gets the command through zsh' "$out" 1

reads() {
  local reader=$2 bytes=$3 wanted=$4
  out=$(printf %b "$bytes" | bash --norc --noprofile -c '. "$1"; unset -f __tt_preview; . "$TTHEME_CODE/preview.bash"
    read() { builtin read "$@"; local ended=$? IFS=" "; (( ended )) || [[ "$*" != *"-N 1 -t"* ]] || ended=142; return $ended; }
    eval "$2"' bash "$data/ttheme.bash" "$reader" 2>&1)
  holds "$1" "$out" "$wanted"
}

for key in 'down \e[B' 'esc \e' 'a a' 'é é' '한 한' '🎨 🎨'; do
  reads "the key ${key%% *}, which arrives as the wait for it ends" '__tt_pv_read; printf %s "$key"' "${key#* }" "${key%% *}"
done
reads 'the right arrow in unpin, which arrives as the wait for it ends' '__tt_key; printf %s "$REPLY"' '\e[C' right
for length in 4090 4091 4092 4093 4094; do
  printf -v text "%0${length}d" 0
  reads "the key after a paste of $length characters" '__tt_pv_paste; __tt_pv_getch 1; printf %s "$key $REPLY"' "$text\e[201~z" 'paste z'
done

cp -R "$data/versions/$ver" "$data/versions/9.9.9"
swapped="ln -sfn versions/9.9.9 ~/.local/share/ttheme/current; sed -i '1s/\$/ 9/; s/^typeset -g TTHEME_VERSION=.*/typeset -g TTHEME_VERSION=9.9.9/' ~/.local/share/ttheme/shell/start.zsh"
cp -R "$data" "$root/data"
typed 'mine=kept' $'cd ~/work\necho "$TTHEME_LAYER $TTHEME_PIN"\n'"$swapped"$'\necho "$TTHEME_LAYER $TTHEME_PIN $mine ${#PROMPT_COMMAND[@]}"\ncd /\necho "[$TTHEME_PIN]"'
holds 'a tab whose ttheme was updated' "$out" "$ver $HOME/work/**"$'\n'"9.9.9 $HOME/work/** kept 2"$'\n[]'
rm -rf "$data"
cp -R "$root/data" "$data"
typed 'PROMPT_COMMAND="seen+=1"' $'rm -rf ~/.local/share/ttheme\ntype -t ttheme\n:\necho "$seen $PROMPT_COMMAND $PS0"'
holds 'a tab whose ttheme was uninstalled' "$out" '1111 seen+=1 '
mv "$root/data" "$data"

printf '%s\n' "~/work/**  $miku" "~/work/app  $rei" "~/repo/**  $rei" "ssh:teal  $homura" > "$conf/pins"
mkdir -p "$conf/presets/outside"
: > "$conf/presets/outside/config.zsh"

pane() { tmux -L "$socket" capture-pane -ep -t "$1" 2> /dev/null | sed $'s/e\\.g\\. [^\e]*\e\\[0m */e.g. /'; }

screens() {
  local name=$1 size=$2 command=$3 socket=ttheme-check-$BASHPID shell key step=0 since zsh bash was home
  shift 3
  for shell in zsh bash; do
    home=$root/$BASHPID/$shell
    mkdir -p "${home%/*}"
    cp -R "$HOME" "$home"
    tmux -L "$socket" -f /dev/null new-session -d -s "$shell" -x "${size%x*}" -y "${size#*x}" -c "$home" \
      "env HOME=$home TTHEME_FORCE=1 TTHEME_ANNOUNCE=0 TTHEME_FX=none $shell -c '. ~/.local/share/ttheme/ttheme.$shell; $command; printf \"left %d\n\" \$?; cat ~/.config/ttheme/pins; read -r _'"
  done
  for key in '' "$@"; do
    step=$(( step + 1 ))
    for shell in zsh bash; do
      case $key in
        '') ;;
        idle) sleep 4.5 ;;
        S-Enter) tmux -L "$socket" send-keys -t "$shell" -l $'\e[13;2u' ;;
        *) tmux -L "$socket" send-keys -t "$shell" "$key" ;;
      esac
    done
    since=$SECONDS was=
    sleep 0.05
    while :; do
      zsh=$(pane zsh | sed $'s/ctrl+j ctrl+k\\(\e\\[0m\\)/ctrl+k\\1       /') bash=$(pane bash)
      [[ $zsh == "$bash" && $zsh == *[![:space:]]* && $zsh == "$was" ]] && break
      was=$zsh
      if (( SECONDS - since > 10 )); then
        wrong "$name, after key $step ($key): < zsh, > bash" "$(diff <(cat -v <<< "$zsh") <(cat -v <<< "$bash"))"
        break 2
      fi
      sleep 0.03
    done
  done
  tmux -L "$socket" kill-server 2> /dev/null
}

if command -v tmux > /dev/null; then
  screens 'the list of palettes' 110x34 'ttheme' Down Down Enter Down Up NPage PPage End Home Space Down Right Left Down k a BSpace C-u n o s u c h x C-u &
  screens 'the help of the list' 110x34 'ttheme' Down '?' '?' Down Escape '?' Escape &
  screens 'the ways to group and sort' 110x34 'ttheme' M-g Down Space Down Down Space Escape Down Enter Down M-g Escape &
  screens 'the panel of a palette' 120x40 'ttheme' Down Enter Down Enter Down Down Right Up End Home Tab '?' Escape Escape &
  screens 'the sample of a palette' 120x40 'ttheme' Down Enter Down Enter Down Down Enter Right Right Left Escape Escape &
  screens 'choosing where a palette goes' 110x34 'ttheme' Down Enter Down S-Enter Right Right Left Escape S-Enter Tab Escape &
  screens 'pinning a directory' 110x34 'cd work/app; ttheme pin' Down Enter Down S-Enter Right Right Left Enter &
  screens 'pinning in a repository' 110x34 'cd repo/lib/deep; ttheme pin' Down Enter Down S-Enter Right Enter &
  screens 'pinning a host' 110x34 'ttheme pin ssh:teal' Down Enter Down Down S-Enter Enter &
  screens 'the presets' 110x34 'ttheme preset' Down Up Escape &
  screens 'unpinning a directory' 110x34 'cd work/app; ttheme unpin' Right Right Left Escape &
  screens 'the map of pins' 110x34 'cd work/app/src; ttheme pins' &
  screens 'a narrow window' 46x16 'ttheme' Down Enter Down Down '?' Escape Down Enter Down Escape Escape &
  screens 'the moving example of the filter' 46x16 'TTHEME_FX=typewriter; ttheme' idle &
  screens 'a window too small' 24x6 'ttheme' Down Escape &
  screens 'a wide window' 200x50 'ttheme' Down Enter Down Enter Down Right Escape &
  wait
else
  echo "shell/check.bash skipped preview's screens: no tmux on this machine"
fi

[[ ! -e $root/wrong ]] || exit 1
echo 'bash layer ok'
