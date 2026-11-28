import type { Express } from "express";
import healthRoute from "./health.route.js";
import categoryRoute from "./category.route.js";
import allergenRoute from "./allergen.route.js";
import dishRoute from "./dish.route.js";
import orderRoute from "./order.route.js";
import docsRoute from "./docs.route.js";
import eventsRoute from "./events.route.js";
import type { Auth } from "../fourni/auth/auth.js";
import type { PaymentGateway } from "../lib/payment/payment-gateway.js";
import type { DishReader } from "../repositories/dishes.repository.js";

export default (app: Express, auth:Auth, paymentGateway: PaymentGateway, dishReader: DishReader) => {
  healthRoute(app);
  categoryRoute(app);
  allergenRoute(app);
  dishRoute(app, auth, dishReader);
  orderRoute(app, auth, paymentGateway);
  docsRoute(app);
  eventsRoute(app, auth);
};
