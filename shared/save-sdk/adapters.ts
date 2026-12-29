import type { StorageAdapter } from './types.ts';

type StringStore = Pick<StorageAdapter, 'getItem' | 'setItem'>;

interface CrazyGamesSDK {
  init(): Promise<void>;
  readonly environment?: string;
  readonly data: StringStore;
}

export function crazyGamesAdapter(): StorageAdapter {
  let data: StringStore;
  return {
    name: 'crazygames',
    async init() {
      if (typeof window === 'undefined') return false;
      const host = window as Window & { CrazyGames?: { SDK?: CrazyGamesSDK } };
      const sdk = host.CrazyGames?.SDK;
      if (!sdk) return false;
      await sdk.init();
      if (sdk.environment === 'disabled') return false;
      data = sdk.data;
      return typeof data?.getItem === 'function' && typeof data.setItem === 'function';
    },
    // Even when init succeeds, getItem can throw dataModuleDisabled.
    getItem: key => data.getItem(key),
    setItem: (key, value) => data.setItem(key, value),
  };
}

export function localAdapter(): StorageAdapter {
  // Defer the property access itself. It can throw SecurityError in an iframe.
  return {
    name: 'local',
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
  };
}

export function memoryAdapter(): StorageAdapter {
  const items = new Map<string, string>();
  return {
    name: 'memory',
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value); },
  };
}
