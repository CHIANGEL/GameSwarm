import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

// Keep the TypeScript bundle in memory. No generated modules or extra runtime dependencies.
export const project = fileURLToPath(new URL('../', import.meta.url));
const { outputFiles } = await build({
  stdin: {
    contents: `
      export * from './src/core/levels';
      export * from './src/core/solver';
      export * from './src/core/board';
      export * from './src/core/simulation';
    `,
    resolveDir: project,
  },
  bundle: true, platform: 'node', format: 'esm', write: false,
});
export const core = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
