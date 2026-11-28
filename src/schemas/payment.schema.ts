import { z } from "zod";

export const paymentSchema = z.strictObject({
  token: z.string().min(1),
});