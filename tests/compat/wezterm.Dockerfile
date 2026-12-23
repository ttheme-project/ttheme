FROM --platform=linux/amd64 ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb xdotool imagemagick x11-utils dbus zsh sqlite3 procps curl ca-certificates xz-utils unzip fonts-dejavu-core \
    libgl1-mesa-dri libegl1 libegl-mesa0 libglx-mesa0 libxkbcommon-x11-0 \
  && rm -rf /var/lib/apt/lists/*
ARG WEZTERM
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/wezterm.deb https://github.com/wezterm/wezterm/releases/download/$WEZTERM/wezterm-$WEZTERM.Ubuntu22.04.deb \
  && apt-get update && apt-get install -y --no-install-recommends /tmp/wezterm.deb \
  && rm -rf /var/lib/apt/lists/* /tmp/wezterm.deb
RUN chsh -s /usr/bin/zsh root
ARG NODE=v22.23.3
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/node.tar.xz https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz \
  && tar -xJf /tmp/node.tar.xz -C /opt && rm /tmp/node.tar.xz \
  && ln -s /opt/node-$NODE-linux-x64/bin/node /usr/local/bin/node
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/bun.sh https://bun.sh/install && bash /tmp/bun.sh "bun-v1.3.14" && rm /tmp/bun.sh
ENV PATH=/root/.bun/bin:$PATH LANG=C.UTF-8 TMPDIR=/tmp TTHEME_COMPAT_IMAGE=wezterm
WORKDIR /work
