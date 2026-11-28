import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCachedDishReader } from "./cached-dishes.repository.js";
import type { DishFilters, DishRow } from "./dishes.repository.js";

const aDish = (id: number) => ({ id, name: `Plat ${id}` }) as DishRow;

describe("createCachedDishReader", () => {
  // Faux repository : renvoie le contenu de dishes et compte ses appels
  let dishes: DishRow[];
  const inner = {
    findDishes: vi.fn(async (_filters?: DishFilters) => dishes),
    findDishById: vi.fn(async (id: number) => dishes.find((d) => d.id === id) ?? null),
  };

  beforeEach(() => {
    dishes = [aDish(1), aDish(2)];
    inner.findDishes.mockClear();
    inner.findDishById.mockClear();
  });

  it("ne lit la source qu'une fois pour deux lectures identiques de la liste", async () => {
    const reader = createCachedDishReader(inner);

    const first = await reader.findDishes({ categoryId: 1 });
    const second = await reader.findDishes({ categoryId: 1 });

    expect(second).toEqual(first);
    expect(inner.findDishes).toHaveBeenCalledTimes(1);
  });

  it("garde des entrées distinctes pour des filtres ou des identifiants différents", async () => {
    const reader = createCachedDishReader(inner);

    await reader.findDishes({ categoryId: 1 });
    await reader.findDishes({ categoryId: 2 });
    await reader.findDishes();
    expect(inner.findDishes).toHaveBeenCalledTimes(3);

    await reader.findDishById(1);
    await reader.findDishById(1);
    await reader.findDishById(2);
    expect(inner.findDishById).toHaveBeenCalledTimes(2);
  });

  it("relit la source et renvoie la donnée fraîche après clear()", async () => {
    const reader = createCachedDishReader(inner);
    await reader.findDishById(1);

    dishes = [{ ...aDish(1), name: "Plat modifié" }];
    expect((await reader.findDishById(1))?.name).toBe("Plat 1"); // encore la valeur mémorisée

    reader.clear();
    expect((await reader.findDishById(1))?.name).toBe("Plat modifié");
  });

  it("ne mémorise pas un plat introuvable", async () => {
    const reader = createCachedDishReader(inner);
    expect(await reader.findDishById(99)).toBeNull();

    dishes = [aDish(99)]; // le plat est créé ensuite
    expect((await reader.findDishById(99))?.id).toBe(99);
  });

  it("ne remet pas en cache une lecture commencée avant une invalidation", async () => {
    const reader = createCachedDishReader(inner);
    let release!: (value: DishRow[]) => void;
    inner.findDishes.mockImplementationOnce(
      () => new Promise<DishRow[]>((resolve) => { release = resolve; }),
    );

    const inFlight = reader.findDishes();
    reader.clear(); 
    release([aDish(1)]); 
    await inFlight;

    dishes = [aDish(2)];
    const fresh = await reader.findDishes();

    expect(fresh[0]?.id).toBe(2); 
    expect(inner.findDishes).toHaveBeenCalledTimes(2);
  });
});
