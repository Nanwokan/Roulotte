import express from "express";
import { authErrorHandler, AuthHttpError, installSecurity } from "./fourni/auth/index.js";
import { config } from "dotenv";
import registerRoutes from "./routes/index.js";
import { createContainer } from "./container.js";
import { notFound } from "./middlewares/not-found.middleware.js";
import { requestId } from "./middlewares/request-id.middleware.js";
import path from "node:path";

export function CreateApp() {
  config();
  const container = createContainer()
  const app = express();

  installSecurity(app, { corsOrigin: process.env.CORS_ORIGIN! }); // AVANT les routes
  app.use(requestId);
  app.use("/uploads", (_req, res, next) => {
    // Les images doivent pouvoir être affichées par le front sur un autre port.
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  }, express.static(path.resolve(process.cwd(), "uploads"), {
    fallthrough: false,
    immutable: true,
    maxAge: "1y",
  }));

  app.use("/auth", container.auth.router);
  registerRoutes(app, container.auth, container.paymentGateway, container.dishReader); // les routes

  app.use(authErrorHandler);
  app.use(notFound);
  return app;
}
