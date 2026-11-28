import type { DishFilters, DishReader } from "./dishes.repository.js";

export type CachedDishReader = DishReader & { clear(): void };

export function createCachedDishReader(inner: DishReader): CachedDishReader {
  const cache = new Map<string, unknown>();
  let version = 0; // augmente à chaque invalidation

  async function cached<T>(key: string, read: () => Promise<T>): Promise<T> {
    if (cache.has(key)) return cache.get(key) as T;
    const versionBeforeRead = version;
    const value = await read();
    if (value !== null && version === versionBeforeRead) cache.set(key, value);
    return value;
  }

  return {
    findDishes: (filters?: DishFilters) =>
      cached(`list:${JSON.stringify(filters ?? {})}`, () => inner.findDishes(filters)),
    findDishById: (id: number) => cached(`dish:${id}`, () => inner.findDishById(id)),
    clear() {
      cache.clear();
      version++;
    },
  };
}
