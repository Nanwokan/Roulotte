import { z } from "zod";

const intString = z.string().regex(/^\d+$/, "Doit être un entier");

export const idParamSchema = z.object({
  id: intString.transform(Number).pipe(z.number().min(1, "Doit être strictement positif")),
});

export const paginationQuerySchema = z.object({
  page: intString
    .transform(Number)
    .pipe(z.number().min(1, "Doit être >= 1"))
    .optional()
    .transform((v) => v ?? 1),
  pageSize: intString
    .transform(Number)
    .pipe(z.number().min(1, "Doit être >= 1").max(50, "Doit être <= 50"))
    .optional()
    .transform((v) => v ?? 20),
});

export function zodDetails(error: z.ZodError) {
  return error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}