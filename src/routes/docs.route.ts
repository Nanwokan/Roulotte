import type { Express } from "express";
import { fileURLToPath } from "node:url";
import swaggerUi from "swagger-ui-express";

// Swagger UI lit le contrat OpenAPI servi sur /openapi.yaml
export default (app: Express) => {
  app.get("/openapi.yaml", (req, res) => {
    res.sendFile(fileURLToPath(new URL("../../docs/openapi.yaml", import.meta.url)));
  });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(undefined, { swaggerOptions: { url: "/openapi.yaml" } }));
};
