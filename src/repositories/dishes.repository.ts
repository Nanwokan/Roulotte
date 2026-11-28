import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

export type DishFilters = {
  categoryId?: number;
  available?: boolean;
  allergenFree?: string[];
};

const dishSelect = {
  id: true,
  name: true,
  description: true,
  priceCents: true,
  available: true,
  stock: true,
  imageUrl: true,
  category: { select: { id: true, name: true } },
  allergens: { select: { code: true, label: true } },
};

export function findDishes({ categoryId, available, allergenFree = [] }: DishFilters = {}) {
  return prisma.dish.findMany({
    where: {
      ...(categoryId !== undefined && { categoryId }),
      ...(available !== undefined && { available }),
      ...(allergenFree.length > 0 && {
        allergens: { none: { code: { in: allergenFree } } },
      }),
    },
    select: dishSelect,
    orderBy: [{ category: { position: "asc" } }, { name: "asc" }],
  });
}

export function findDishById(id: number) {
  return prisma.dish.findUnique({
    where: { id },
    select: dishSelect,
  });
}

export function findDishByName(name: string) {
  return prisma.dish.findUnique({
    where: { name },
  });
}

export function createDish(data: Prisma.DishCreateInput) {
  return prisma.dish.create({
    data,
    select: dishSelect,
  })
}

export type DishRow = NonNullable<Awaited<ReturnType<typeof findDishById>>>;

// c'est ce que le Decorator "avec cache" va envelopper
export interface DishReader {
  findDishes(filters?: DishFilters): Promise<DishRow[]>;
  findDishById(id: number): Promise<DishRow | null>;
}

export const prismaDishReader: DishReader = { findDishes, findDishById };
