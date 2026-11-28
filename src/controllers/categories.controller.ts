import type { Request, Response } from "express";
import { getAllCategories } from "../services/categories.service.js";

export async function getCategories(req: Request, res: Response) {
  try {
    const categories = await getAllCategories();
    res.status(200).json(categories);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
}