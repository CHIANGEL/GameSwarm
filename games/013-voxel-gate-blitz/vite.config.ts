import { defineConfig } from 'vite';
import { savePlatformPlugin } from '../../shared/save-sdk/vitePlugin';

// IRON RULE: base MUST remain './' for GitHub Pages subpath hosting
// and CrazyGames / Poki / itch.io nested iframe deployment.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    savePlatformPlugin(mode === 'crazygames' ? 'crazygames' : 'offline'),
    {
      name: 'three-html-namespace',
      apply: 'build',
      transform(code, id) {
        if (!id.endsWith('/three/build/three.core.js')) return;
        // Use the host HTML namespace. The offline check treats Three's literal URI as an external asset.
        return code.replace("'http://www.w3.org/1999/xhtml'", 'document.documentElement.namespaceURI');
      },
    },
  ],
  server: { fs: { allow: ['.', '../../shared/save-sdk'] } },
  build: {
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
  },
}));
