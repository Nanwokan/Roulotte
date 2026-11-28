import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  res.setHeader("X-Request-Id", id);
  (req as any).id = id;

  const start = Date.now();
  res.on("finish", () => {
    console.log(`[${id}] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });

  next();
}