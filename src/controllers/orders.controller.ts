import type { Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import { placeOrder, listOrders, getOrder, updateStatusOrderService, payOrder } from "../services/orders.service.js";
import { orderUpdateSchema, listOrdersQuerySchema } from "../schemas/order.schema.js";
import { paymentSchema } from "../schemas/payment.schema.js";
import { idParamSchema, zodDetails } from "../schemas/common.schema.js";
import { AuthHttpError } from "../fourni/auth/errors.js";
import { currentUser } from "../fourni/auth/index.js";
import type { PaymentGateway } from "../lib/payment/payment-gateway.js";

const STATUSES = ["RECEIVED", "PREPARING", "READY", "PICKED_UP", "CANCELLED"];



const createOrderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            dishId: z.number().int().min(1),
            quantity: z.number().int().min(1).max(10),
          })
          .strict(),
      )
      .min(1)
      .max(20)
      .refine((items) => new Set(items.map((i) => i.dishId)).size === items.length, {
        message: "Pas deux lignes pour le même plat",
      }),
    note: z.string().max(200).optional(),
  })
  .strict();

function validationError(res: Response, details: { path: string; message: string }[]) {
  return res.status(400).json({
    error: { code: "VALIDATION_ERROR", message: "Données invalides", details },
  });
}

function handleError(res: Response, error: unknown) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined && { details: error.details }),
      },
    });
  }
  console.error("Orders error:", error);
  return res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur" },
  });
}

export async function createOrder(req: Request, res: Response) {
  try {
    const result = createOrderSchema.safeParse(req.body);
    if (!result.success) return validationError(res, zodDetails(result.error));

    const order = await placeOrder(currentUser(req).id, result.data.items, result.data.note);
    return res.status(201).location(`/orders/${order.id}`).json(order);
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateStatusOrder(req: Request, res: Response) {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) return validationError(res, zodDetails(params.error));

    const body = orderUpdateSchema.safeParse(req.body);
    if (!body.success) return validationError(res, zodDetails(body.error));

    const order = await updateStatusOrderService(params.data.id, currentUser(req), body.data.status);
    return res.status(200).json(order);
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getOrders(req: Request, res: Response) {
  try {
    const query = listOrdersQuerySchema.safeParse(req.query);
    if (!query.success) return validationError(res, zodDetails(query.error));

    const { status, sort, page, pageSize } = query.data;
    const result = await listOrders(currentUser(req), {
      statuses: status,
      newestFirst: sort === "-createdAt",
      page,
      pageSize,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getOrderById(req: Request, res: Response) {
  try {
    const params = idParamSchema.safeParse(req.params);
    if (!params.success) return validationError(res, zodDetails(params.error));

    const order = await getOrder(params.data.id, currentUser(req));
    return res.status(200).json(order);
  } catch (error) {
    return handleError(res, error);
  }
}

export function paymentOrder(gateway: PaymentGateway) {
  return async (req: Request, res: Response) => {
    try {
      const params = idParamSchema.safeParse(req.params);
      if (!params.success) return validationError(res, zodDetails(params.error));

      const body = paymentSchema.safeParse(req.body);
      if (!body.success) return validationError(res, zodDetails(body.error));

      const order = await payOrder(params.data.id, currentUser(req), body.data.token, gateway);
      return res.status(200).json(order);
    } catch (error) {
      return handleError(res, error);
    }
  };
}