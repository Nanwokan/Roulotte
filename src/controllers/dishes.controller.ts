import type { Request, Response } from "express";
import { AuthHttpError } from "../fourni/auth/errors.js";
import { updateDishImage } from "../services/dish-image.service.js";
import { dishSchema, dishUpdateSchema } from "../schemas/dish.schema.js";
import { createDishService, updateDishService,getAllDishes, getDishById, deleteDishService} from  "../services/dishes.service.js";
import {getPagination} from "../services/pagination.service.js"
import { paginationQuerySchema, zodDetails } from "../schemas/common.schema.js";
import type { DishReader } from "../repositories/dishes.repository.js";

export function getDishes(reader: DishReader) {
  return async (req: Request, res: Response) => {
    try {
      const { category, available, allergenFree } = req.query;

      const pagination = paginationQuerySchema.safeParse(req.query);
      if (!pagination.success) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Données invalides",
            details: zodDetails(pagination.error),
          },
        });
      }
      const { page, pageSize } = pagination.data;
      if (category !== undefined) {
        const id = Number(category);
        if (!Number.isInteger(id) || id < 1) {
          return res.status(400).json({ error: "category doit être un entier >= 1" });
        }
      }
      if (available !== undefined && (typeof available !== "string" || !["true", "false"].includes(available))) {
        return res.status(400).json({ error: "available doit valoir 'true' ou 'false'" });
      }
      if (allergenFree !== undefined && typeof allergenFree !== "string") {
        return res.status(400).json({ error: "allergenFree doit être une liste de codes séparés par des virgules" });
      }

      const allergenCodes = allergenFree
        ? allergenFree.split(",").map(c => c.trim()).filter(Boolean)
        : [];

      const dishes = await getAllDishes(reader, {
        categoryId: category !== undefined ? Number(category) : undefined,
        available: available !== undefined ? available === "true" : undefined,
        allergenFree: allergenCodes,
      });
      res.status(200).json(getPagination(dishes, page, pageSize));
      } catch (error) {
      console.error("Error fetching dishes:", error);
      res.status(500).json({ error: "Failed to fetch dishes" });
    }
  };
}
export function getDish(reader: DishReader) {
  return async (req: Request<{ id: string }>, res: Response) => {
      const { id } = req.params;

      if (!/^\d+$/.test(id) || Number(id) < 1) {
        throw new AuthHttpError(400, "VALIDATION_ERROR", "id doit être un entier >= 1");
      }

      const dish = await getDishById(reader, Number(id));

      if (!dish) {
        throw new AuthHttpError(404, "NOT_FOUND", "Plat introuvable");
      }

      res.status(200).json(dish);
  };
}

export async function createDish(req: Request, res: Response) {

  const result = dishSchema.safeParse(req.body);
  if (!result.success) {
    throw new AuthHttpError(
      400,
      "VALIDATION_ERROR",
      "Données invalides",
    );
  }

  const dish = await createDishService(result.data);

  return res.status(201).location(`/dishes/${dish.id}`).json(dish);
}

export async function updateDish(req: Request, res: Response) {
  const id = Number(req.params.id)

  const result = dishUpdateSchema.safeParse(req.body);
  if (!result.success) {
    throw new AuthHttpError(
      400,
      "VALIDATION_ERROR",
      "Données invalides",
    );
  }

  const dish = await updateDishService(id,result.data);

  return res.status(200).json(dish);
}

export async function deleteDish(req: Request, res: Response) {
  const id = Number(req.params.id)
  await deleteDishService(id);
  return res.status(204).send();
}
export async function updateDishImageController(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    throw new AuthHttpError(400, "VALIDATION_ERROR", "id doit être un entier >= 1");
  }

  if (!req.file) {
    throw new AuthHttpError(400, "VALIDATION_ERROR", "Aucun fichier fourni");
  }

  const dish = await updateDishImage(id, req.file.buffer);
  return res.status(200).json(dish);
}
