#!/usr/bin/env bash
# GameSwarm shared toolchain environment (Node.js LTS + npm cache + Playwright Chromium & sysroot libs on NAS)
export GAMESWARM_TOOLCHAIN="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain"
export PATH="$HOME/.local/bin:$GAMESWARM_TOOLCHAIN/node/bin:$PATH"
export npm_config_cache="$GAMESWARM_TOOLCHAIN/npm-cache"
export PLAYWRIGHT_BROWSERS_PATH="$GAMESWARM_TOOLCHAIN/ms-playwright"
export LD_LIBRARY_PATH="$GAMESWARM_TOOLCHAIN/sysroot/usr/lib/x86_64-linux-gnu:$GAMESWARM_TOOLCHAIN/sysroot/lib/x86_64-linux-gnu:$GAMESWARM_TOOLCHAIN/sysroot/usr/lib/x86_64-linux-gnu/nss${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export FONTCONFIG_PATH="$GAMESWARM_TOOLCHAIN/sysroot/etc/fonts"
export NODE_PATH="/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/node_modules${NODE_PATH:+:$NODE_PATH}"
