// A flat schema keeps snapshots small and makes copying/merging predictable.
export type SaveValue = number | boolean | string;
// Check each field after inference so an inline default of true still accepts false.
export type SaveFields<T> = { [K in keyof T]-?: T[K] extends SaveValue ? T[K] : never };

export interface SaveEnvelope<T> {
  schemaVersion: number;
  data: T;
}

/** Preload asynchronous platforms in init. The hot path, including pagehide, is synchronous. */
export interface StorageAdapter {
  readonly name: string;
  init?(key: string): boolean | Promise<boolean>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

export interface SaveOptions<T extends SaveFields<T>> {
  gameId: string;
  schemaVersion: number;
  defaults: T;
  /** Key n transforms the payload from version n to n+1. */
  migrations?: Record<number, Migration>;
  legacyMigrate?: (readLocal: (key: string) => string | null) => Partial<T> | null;
  /** Enforce game-specific bounds after merging known, correctly typed fields. */
  normalize?: (data: T) => T;
  debounceMs?: number;
  initTimeoutMs?: number;
  localBackup?: boolean;
}

export interface SaveMeta {
  gameId: string;
  key: string;
  schemaVersion: number;
  adapter: string;
  hydrated: boolean;
  pending: boolean;
}

export interface SaveDebug<T extends SaveFields<T>> {
  get(): Readonly<T>;
  meta(): SaveMeta;
  jumpToLevel(level: number): void;
  patch(changes: Partial<T>): void;
  reset(): void;
  flush(): void;
}
