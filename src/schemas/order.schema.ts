import { z } from "zod";
import { paginationQuerySchema } from "./common.schema.js";

export const STATUSES = ["RECEIVED", "PREPARING", "READY", "PICKED_UP", "CANCELLED"] as const;

export const orderUpdateSchema = z
  .object({ status: z.enum(STATUSES) })
  .strict();

export const listOrdersQuerySchema = paginationQuerySchema.extend({
  status: z
    .string()
    .transform((s) => s.split(",").map((x) => x.trim()))
    .pipe(z.array(z.enum(STATUSES)).min(1))
    .optional(),
  sort: z.enum(["createdAt", "-createdAt"]).default("-createdAt"),
});