FROM --platform=linux/amd64 debian:bookworm
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    konsole xvfb xcompmgr xdotool imagemagick dbus dbus-x11 x11-utils zsh sqlite3 procps \
    curl ca-certificates xz-utils unzip fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*
ARG NODE=v22.23.3
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/node.tar.xz https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz \
  && tar -xJf /tmp/node.tar.xz -C /opt && rm /tmp/node.tar.xz \
  && ln -s /opt/node-$NODE-linux-x64/bin/node /usr/local/bin/node
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/bun.sh https://bun.sh/install && bash /tmp/bun.sh "bun-v1.3.14" && rm /tmp/bun.sh
ENV PATH=/root/.bun/bin:$PATH LANG=C.UTF-8 TMPDIR=/tmp TTHEME_COMPAT_IMAGE=konsole-old
WORKDIR /work
