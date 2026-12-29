# Source from the game directory on the shared Linux runner.
source ../../scripts/env.sh && export npm_config_cache="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/npm-cache-hq"
mkdir -p test-results
# The shared sysroot has fonts but lacks a default fonts.conf.
export FONTCONFIG_FILE="$PWD/test-results/fonts.conf"
printf '%s\n' "<fontconfig><dir>$GAMESWARM_TOOLCHAIN/sysroot/usr/share/fonts</dir><cachedir>$PWD/test-results/font-cache</cachedir></fontconfig>" > "$FONTCONFIG_FILE"
