import { fileURLToPath } from 'node:url';
import { workerData } from 'node:worker_threads';

// Keep the TypeScript bundle in memory. No generated modules or extra runtime dependencies.
export const project = fileURLToPath(new URL('../', import.meta.url));
async function bundleCore() {
  const { build } = await import('esbuild');
  const { outputFiles } = await build({
    stdin: {
      contents: `
        export * from './src/core/levels';
        export * from './src/core/solver';
        export * from './src/core/rules';
        export * from './src/core/board';
        export * from './src/core/simulation';
      `,
      resolveDir: project,
    },
    bundle: true, platform: 'node', format: 'esm', write: false,
  });
  return 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
}

export const coreUrl = workerData?.coreUrl ?? await bundleCore();
export const core = await import(coreUrl);
