#!/usr/bin/env bash
# GameSwarm shared toolchain environment (Node.js LTS + npm cache + Playwright browsers on NAS)
export GAMESWARM_TOOLCHAIN="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain"
export PATH="$HOME/.local/bin:$GAMESWARM_TOOLCHAIN/node/bin:$PATH"
export npm_config_cache="$GAMESWARM_TOOLCHAIN/npm-cache"
export PLAYWRIGHT_BROWSERS_PATH="$GAMESWARM_TOOLCHAIN/ms-playwright"
