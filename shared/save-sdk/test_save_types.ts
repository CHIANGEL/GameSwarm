// Compile-only checks, covered by tsc -p shared/save-sdk.
import { SaveManager } from './index.ts';

const options = { gameId: 'sdk-test', schemaVersion: 1 };
const save = new SaveManager({ ...options, defaults: { currentLevel: 1, soundEnabled: true } });
save.patch({ currentLevel: 2, soundEnabled: false });

// @ts-expect-error unknown fields are not part of the progress schema
save.patch({ score: 1 });
// @ts-expect-error a string cannot replace a numeric field
save.patch({ currentLevel: '2' });
// @ts-expect-error nested board snapshots are not lightweight fields
new SaveManager({ ...options, defaults: { board: [[0]] } });
