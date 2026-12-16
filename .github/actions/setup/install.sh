#!/bin/sh
mkdir -p ~/zsh-debs && cd ~/zsh-debs || exit 1
cached() { ls zsh_*.deb zsh-common_*.deb > /dev/null 2>&1; }
cached ||
  { rm -f ./*.deb; apt-get download zsh zsh-common && cached; } ||
  { rm -f ./*.deb; sudo apt-get update && apt-get download zsh zsh-common && cached; } ||
  exit 1
for deb in ./zsh-common_*.deb ./zsh_*.deb; do
  if dpkg-deb --fsys-tarfile "$deb" | tar -t | grep -qv -E '^\./((etc|usr)(/.*)?)?$'; then
    sudo dpkg -i "$deb" || exit 1
  else
    sudo dpkg-deb -x "$deb" / || exit 1
  fi
done
zsh -fc 'exit 0' || exit 1
command -v tmux > /dev/null && command -v sqlite3 > /dev/null ||
  sudo apt-get install -y tmux sqlite3 ||
  { sudo apt-get update && sudo apt-get install -y tmux sqlite3; }
