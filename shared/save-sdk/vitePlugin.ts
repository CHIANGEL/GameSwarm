// Build-only entry point. Keep the platform URL out of the runtime SDK.
export function savePlatformPlugin(platform: 'offline' | 'crazygames') {
  const crazy = platform === 'crazygames';
  return {
    name: 'gameswarm-save-platform',
    apply: 'build' as const,
    config: () => ({ build: { outDir: crazy ? 'dist-crazygames' : 'dist' } }),
    transformIndexHtml() {
      return crazy ? [{
        tag: 'script',
        attrs: { src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
        injectTo: 'head-prepend' as const,
      }] : [];
    },
  };
}
