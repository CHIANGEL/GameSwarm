import { crazyGamesAdapter, localAdapter, memoryAdapter } from './adapters.ts';
import type { SaveEnvelope, SaveFields, SaveMeta, SaveOptions, StorageAdapter } from './types.ts';

export const SAVE_LIMIT_BYTES = 900_000;
const encoder = new TextEncoder();

export function storageKey(gameId: string): string {
  if (typeof gameId !== 'string' || gameId.length < 3 || gameId.length > 49 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(gameId)) {
    throw new Error('Expected a game slug of 3–49 lowercase letters, digits and internal hyphens');
  }
  return `gameswarm:${gameId}:save`;
}

function withinLimit(raw: string): boolean {
  return raw.length < SAVE_LIMIT_BYTES && encoder.encode(raw).byteLength < SAVE_LIMIT_BYTES;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validField(value: unknown): boolean {
  return typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value);
}

async function ready(adapter: StorageAdapter, key: string, timeoutMs: number): Promise<boolean> {
  if (!adapter.init) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      adapter.init(key),
      new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), timeoutMs); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export class SaveManager<T extends SaveFields<T>> {
  private readonly options: SaveOptions<T>;
  private readonly key: string;
  private readonly platforms: StorageAdapter[] = [crazyGamesAdapter()];
  private readonly local = localAdapter();
  private readonly memory = memoryAdapter();
  private targets: StorageAdapter[] = [];
  private initialization?: Promise<void>;
  private hydrated = false;
  private timer?: ReturnType<typeof setTimeout>;
  private data: T;
  private serialized: string;
  private persisted: string;

  constructor(options: SaveOptions<T>) {
    this.key = storageKey(options.gameId);
    if (!Number.isSafeInteger(options.schemaVersion) || options.schemaVersion < 1) {
      throw new Error('Expected a positive integer schemaVersion');
    }
    if (!isRecord(options.defaults) || !Object.values(options.defaults).every(validField)) {
      throw new Error('Save defaults must contain only finite numbers, strings and booleans');
    }
    this.options = { ...options, defaults: { ...options.defaults } };
    this.data = { ...options.defaults };
    this.serialized = this.persisted = this.encode(this.data);
  }

  /** Last registered platform is tried first, before CrazyGames, local and memory. */
  registerAdapter(adapter: StorageAdapter): this {
    if (this.initialization) throw new Error('Register adapters before save.init()');
    this.platforms.unshift(adapter);
    return this;
  }

  init(): Promise<void> {
    return this.initialization ??= this.hydrate();
  }

  get(): Readonly<T> {
    if (!this.hydrated) throw new Error('Await save.init() before reading progress');
    return { ...this.data };
  }

  meta(): SaveMeta {
    return {
      gameId: this.options.gameId, key: this.key, schemaVersion: this.options.schemaVersion,
      adapter: this.targets[0]?.name ?? 'pending', hydrated: this.hydrated, pending: this.serialized !== this.persisted,
    };
  }

  private encode(data: T): string {
    const envelope: SaveEnvelope<T> = { schemaVersion: this.options.schemaVersion, data };
    const raw = JSON.stringify(envelope);
    if (!withinLimit(raw)) throw new RangeError('Save must be smaller than 900 KB');
    return raw;
  }

  private merge(base: T, fields: unknown): T {
    const next = { ...base };
    if (isRecord(fields)) {
      for (const key of Object.keys(base) as (keyof T & string)[]) {
        const value = fields[key];
        if (typeof value === typeof base[key] && validField(value)) next[key] = value as T[typeof key];
      }
    }
    return next;
  }

  private normalize(base: T, fields: unknown): T {
    const next = this.merge(base, fields);
    return this.options.normalize ? this.merge(base, this.options.normalize(next)) : next;
  }

  private restore(raw: string, local: boolean): { data: T; migrated: boolean } {
    if (!withinLimit(raw)) throw new RangeError('Oversized save');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      // Corrupt local JSON can be repaired by the next actual change.
      if (local) return { data: this.options.defaults, migrated: false };
      throw error;
    }
    if (!isRecord(parsed) || !isRecord(parsed.data)) {
      if (local && (!isRecord(parsed) || parsed.schemaVersion === this.options.schemaVersion)) {
        return { data: this.options.defaults, migrated: false };
      }
      throw new Error('Invalid save envelope');
    }
    const from = parsed.schemaVersion;
    if (typeof from !== 'number' || !Number.isSafeInteger(from) || from < 1 ||
        from > this.options.schemaVersion) throw new Error('Unsupported schema');
    let fields = parsed.data;
    for (let v = from; v < this.options.schemaVersion; v++) {
      const migrate = this.options.migrations?.[v];
      if (!migrate) throw new Error(`Missing migration from v${v}`);
      fields = migrate(fields);
      if (!isRecord(fields)) throw new Error('Invalid migration result');
    }
    return {
      data: this.normalize(this.options.defaults, fields),
      migrated: from !== this.options.schemaVersion,
    };
  }

  private legacy(): Partial<T> | null {
    try {
      return this.options.legacyMigrate?.(key => this.local.getItem(key)) ?? null;
    } catch {
      return null;
    }
  }

  private async hydrate(): Promise<void> {
    for (const adapter of [...this.platforms, this.local]) {
      const primary = this.targets.length === 0;
      if (!primary && (adapter !== this.local || this.options.localBackup === false)) continue;
      try {
        if (!await ready(adapter, this.key, this.options.initTimeoutMs ?? 3500)) continue;
        const raw = adapter.getItem(this.key);
        // Check the backup too. Never overwrite a newer schema or a failed migration.
        if (raw !== null) {
          const { data, migrated } = this.restore(raw, adapter === this.local);
          if (primary) {
            this.serialized = this.encode(data);
            this.persisted = migrated ? raw : this.serialized;
            this.data = data;
          }
        } else if (primary) {
          // A healthy platform owns guest/account selection, even on first play.
          const legacy = this.legacy();
          if (legacy) {
            const data = this.normalize(this.options.defaults, legacy);
            this.serialized = this.encode(data);
            this.persisted = '';
            this.data = data;
          }
        }
        this.targets.push(adapter);
      } catch {
        // A failed read (including dataModuleDisabled) rules out writes for this session.
        continue;
      }
    }
    if (!this.targets.length) this.targets.push(this.memory);
    this.hydrated = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.onExit);
      window.addEventListener('beforeunload', this.onExit);
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibility);
    this.schedule();
  }

  /** False means locked, unchanged, or rejected. Invalid input never replaces good state. */
  patch(changes: Partial<T>): boolean {
    if (!this.hydrated) return false;
    try {
      const next = this.normalize(this.data, changes);
      const raw = this.encode(next);
      if (raw === this.serialized) return false;
      this.serialized = raw;
      this.data = next;
      this.schedule();
      return true;
    } catch {
      return false;
    }
  }

  reset(): void {
    if (!this.hydrated) return;
    // A default envelope prevents importing the old legacy key again.
    this.data = { ...this.options.defaults };
    this.serialized = this.encode(this.data);
    this.flush();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    if (this.serialized !== this.persisted) {
      this.timer = setTimeout(this.onExit, this.options.debounceMs ?? 300);
    }
  }

  flush(): void {
    if (!this.hydrated) return;
    clearTimeout(this.timer);
    if (this.serialized === this.persisted) return;
    this.targets = this.targets.filter(adapter => {
      try {
        adapter.setItem(this.key, this.serialized);
        return true;
      } catch {
        return false;
      }
    });
    if (!this.targets.length) {
      this.memory.setItem(this.key, this.serialized);
      this.targets.push(this.memory);
    }
    this.persisted = this.serialized;
  }

  private readonly onExit = (): void => this.flush();
  private readonly onVisibility = (): void => { if (document.hidden) this.flush(); };

  dispose(): void {
    this.flush();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onExit);
      window.removeEventListener('beforeunload', this.onExit);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
  }
}
