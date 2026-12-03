/** In-memory localStorage double for the unit and integration layers. The game's only datastore is browser localStorage
 *  (`src/save/storage.ts`), and Node has none, so tests install this one. Fidelity gap: no real quota, no per-origin isolation,
 *  no `storage` events; real browser storage is exercised only by the e2e layer. The safety guard recognises it by `MEMORY_DOUBLE`. */

/** Marks a storage object as this double, for `storageKind` in `safety.ts`. */
export const MEMORY_DOUBLE = Symbol.for('tide.test.memoryStorage');

/** A Map-backed `Storage`. Set `failWrites` to make `setItem` throw as a full or blocked browser storage does. */
export interface MemoryStorage extends Storage {
  readonly data: Map<string, string>;
  failWrites: boolean;
  readonly [MEMORY_DOUBLE]: true;
}

/** A new empty double, optionally pre-filled. */
export function createMemoryStorage(seed: Record<string, string> = {}): MemoryStorage {
  const data = new Map(Object.entries(seed));
  const s = {
    data,
    failWrites: false,
    [MEMORY_DOUBLE]: true as const,
    get length(): number { return data.size; },
    key: (i: number): string | null => [...data.keys()][i] ?? null,
    getItem: (k: string): string | null => data.get(k) ?? null,
    setItem(k: string, v: string): void {
      if (s.failWrites) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      data.set(k, String(v));
    },
    removeItem: (k: string): void => { data.delete(k); },
    clear: (): void => { data.clear(); },
  };
  return s as MemoryStorage;
}

/** Puts `storage` on `globalThis.localStorage` and returns it with a `restore` that puts back whatever was there. */
export function installMemoryStorage(storage: MemoryStorage = createMemoryStorage()): { storage: MemoryStorage; restore: () => void } {
  const g = globalThis as { localStorage?: unknown };
  const had = Object.getOwnPropertyDescriptor(g, 'localStorage');
  Object.defineProperty(g, 'localStorage', { value: storage, configurable: true, writable: true });
  return {
    storage,
    restore: () => { if (had) Object.defineProperty(g, 'localStorage', had); else delete g.localStorage; },
  };
}
