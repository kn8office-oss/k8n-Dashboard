interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const globalForCache = globalThis as unknown as {
  __officeflowCache?: Map<string, CacheEntry>;
};

const store =
  globalForCache.__officeflowCache ?? new Map<string, CacheEntry>();

if (!globalForCache.__officeflowCache) {
  globalForCache.__officeflowCache = store;
}

export async function getOrSetCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data as T;
  }
  const data = await fetcher();
  store.set(key, { data, expiresAt: Date.now() + ttlMs });
  return data;
}

export function invalidateCompanyCache(companyId: string, prefixes?: string[]) {
  for (const key of store.keys()) {
    if (!key.startsWith(`${companyId}:`)) continue;
    if (!prefixes || prefixes.some((p) => key.startsWith(`${companyId}:${p}`))) {
      store.delete(key);
    }
  }
}

