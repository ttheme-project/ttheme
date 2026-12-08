FROM --platform=linux/amd64 archlinux:base
ARG ARCH_DAY=2026/12/07
RUN echo "Server = https://archive.archlinux.org/repos/$ARCH_DAY/\$repo/os/\$arch" > /etc/pacman.d/mirrorlist \
  && pacman -Syy --noconfirm --disable-sandbox archlinux-keyring \
  && pacman -Syuu --noconfirm --needed --disable-sandbox \
    konsole xorg-server-xvfb xcompmgr xdotool imagemagick dbus xorg-xdpyinfo xorg-xprop xorg-xwininfo zsh sqlite procps-ng \
    curl ca-certificates xz unzip ttf-dejavu \
  && pacman -Scc --noconfirm
ARG NODE=v22.23.3
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/node.tar.xz https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz \
  && tar -xJf /tmp/node.tar.xz -C /opt && rm /tmp/node.tar.xz \
  && ln -s /opt/node-$NODE-linux-x64/bin/node /usr/local/bin/node
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/bun.sh https://bun.sh/install && bash /tmp/bun.sh "bun-v1.3.14" && rm /tmp/bun.sh
ENV PATH=/root/.bun/bin:$PATH LANG=C.UTF-8 TMPDIR=/tmp TTHEME_COMPAT_IMAGE=konsole
WORKDIR /work
