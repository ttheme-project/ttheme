#!/usr/bin/env zsh
emulate -L zsh
setopt err_return pipe_fail

release() { gh api repos/$1/releases/latest --jq .tag_name }

zig_of() {
  gh api "repos/ghostty-org/ghostty/contents/build.zig.zon?ref=$1" --jq .content | base64 -d |
    sed -n 's/.*minimum_zig_version *= *"\([^"]*\)".*/\1/p'
}

warp_newest() {
  curl -fsSL --retry 5 --retry-all-errors https://releases.warp.dev/linux/deb/dists/stable/main/binary-amd64/Packages |
    awk '$1 == "Package:" { name = $2 } $1 == "Version:" && name == "warp-terminal" { print $2 }' | sort -V | tail -1
}

yesterday() {
  local -i t=$(( EPOCHSECONDS - 86400 ))
  date -u -d @$t +%Y/%m/%d 2>/dev/null || date -u -r $t +%Y/%m/%d
}

contour_newest() {
  gh api 'repos/contour-terminal/contour/releases?per_page=20' \
    --jq '.[] | select(.prerelease | not) | .tag_name as $t | select(any(.assets[]; .name == "contour-\($t | ltrimstr("v"))-ubuntu26.04-amd64.deb")) | $t' | head -1
}

main() {
  zmodload zsh/datetime
  local ghostty tip kitty alacritty rio contour warp wezterm
  ghostty=$(gh api 'repos/ghostty-org/ghostty/tags?per_page=100' --jq '.[].name' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)
  tip=$(gh api repos/ghostty-org/ghostty/commits/main --jq .sha)
  kitty=$(release kovidgoyal/kitty)
  alacritty=$(release alacritty/alacritty)
  rio=$(release raphamorim/rio)
  contour=$(contour_newest)
  warp=$(warp_newest)
  wezterm=$(gh api repos/wezterm/wezterm/releases/tags/nightly --jq '.assets[] | select(.name == "wezterm-nightly.Ubuntu26.04.deb") | .updated_at')
  [[ -n $wezterm ]] || { print -u2 "latest: WezTerm's nightly has no Ubuntu 26.04 package"; return 1 }
  [[ -n $warp ]] || { print -u2 "latest: Warp's apt index names no warp-terminal version"; return 1 }
  [[ -n $contour ]] || { print -u2 "latest: no Contour release has an Ubuntu 26.04 package"; return 1 }
  local -a args=(
    GHOSTTY=${ghostty#v} ZIG=$(zig_of $ghostty)
    GHOSTTY_TIP=$tip ZIG_TIP=$(zig_of $tip)
    KITTY=${kitty#v} ALACRITTY=${alacritty#v} RIO=${rio#v} WARP=$warp CONTOUR=${contour#v} WEZTERM=$wezterm
    ARCH_DAY=$(yesterday)
  )
  print -r -- ${(j: :)args}
}

main
