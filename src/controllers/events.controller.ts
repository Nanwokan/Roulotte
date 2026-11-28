import type { Request, Response } from "express";
import { currentUser } from "../fourni/auth/index.js";
import { addClient, removeClient } from "../services/events.service.js";

export function streamEvents(req: Request, res: Response) {
  const user = currentUser(req);

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  res.write(": connected\\n\\n");

  const client = { userId: user.id, role: user.role, res };
  addClient(client);

res.write(": connected\n\n");

const ping = setInterval(
  () => res.write(": ping\n\n"),
  25_000
);
  res.on("close", () => {
    clearInterval(ping);
    removeClient(client);
  });
}
