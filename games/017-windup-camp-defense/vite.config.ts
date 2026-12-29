import { defineConfig } from 'vite'

// IRON RULE: base MUST remain './' for GitHub Pages subpath hosting
// and CrazyGames / Poki / itch.io nested iframe deployment.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    assetsInlineLimit: 20000,
    sourcemap: false,
    target: 'es2020',
  },
})
