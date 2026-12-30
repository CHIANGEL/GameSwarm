# Source in games/021-boba-express. The headless sysroot lacks a default fonts.conf.
source ../../scripts/env.sh
if [[ ! -f "$FONTCONFIG_PATH/fonts.conf" && -d "$GAMESWARM_TOOLCHAIN/sysroot/usr/share/fonts" ]]; then
  mkdir -p build
  export FONTCONFIG_FILE="$PWD/build/fonts.conf"
  printf '%s\n' "<fontconfig><dir>$GAMESWARM_TOOLCHAIN/sysroot/usr/share/fonts</dir><cachedir>$PWD/build/font-cache</cachedir></fontconfig>" > "$FONTCONFIG_FILE"
fi
