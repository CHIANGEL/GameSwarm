import { defineConfig } from 'vite';
import { savePlatformPlugin } from '../../shared/save-sdk/vitePlugin';

// IRON RULE: base MUST remain './' for GitHub Pages subpath hosting
// and CrazyGames / Poki / itch.io nested iframe deployment.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [savePlatformPlugin(mode === 'crazygames' ? 'crazygames' : 'offline')],
  server: { fs: { allow: ['.', '../../shared/save-sdk'] } },
  build: {
    assetsDir: 'assets',
    assetsInlineLimit: 20000,
    sourcemap: false,
    target: 'es2020',
  },
}));
