import type { Express } from "express";
import type { Auth } from "../fourni/auth/auth.js";
import { streamEvents } from "../controllers/events.controller.js";

export default (app: Express, auth: Auth) => {
  app.get("/events", auth.requireAuth, streamEvents);
};