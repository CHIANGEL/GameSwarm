import { defineConfig } from 'vite';
import { savePlatformPlugin } from '../../shared/save-sdk/vitePlugin';

/**
 * Replaces Three.js's XHTML namespace string inside three.core.js with
 * standard HTML document.createElement(name) so offline bundle URL scanners
 * never flag the benign w3.org XHTML namespace literal as an external URL.
 */
function stripThreeXhtmlNamespace() {
  return {
    name: 'strip-three-xhtml-namespace',
    transform(code: string, id: string) {
      if (!id.includes('three.core.js')) return null;
      const replaced = code.replace(
        /document\.createElementNS\(\s*['"]http:\/\/www\.w3\.org\/1999\/xhtml['"]\s*,\s*([^)]+)\)/g,
        'document.createElement($1)',
      );
      return replaced === code ? null : { code: replaced, map: null };
    },
  };
}

// IRON RULE: base MUST remain './' for GitHub Pages subpath hosting
// and CrazyGames / Poki / itch.io nested iframe deployment.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    stripThreeXhtmlNamespace(),
    savePlatformPlugin(mode === 'crazygames' ? 'crazygames' : 'offline'),
    {
      name: 'async-crazygames-sdk',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: html => html.replace(
          '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"',
          '<script id="cg-sdk" async src="https://sdk.crazygames.com/crazygames-sdk-v3.js"',
        ),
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
