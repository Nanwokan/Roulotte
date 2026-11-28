import { createAuth } from "./fourni/auth/index.js";
import { userRepository } from "./repositories/user.repository.js";
import { createPaymentGateway } from "./lib/payment/payment-gateway.factory.js";
import { prismaDishReader, type DishReader } from "./repositories/dishes.repository.js";

export function createContainer() {
  const auth = createAuth({
    users: userRepository,
    jwtSecret: process.env.JWT_SECRET!,      // 16 caractères au moins, lu dans .env
    jwtExpiresIn: process.env.JWT_EXPIRES_IN, // facultatif, "2h" par défaut
  });
 
  const paymentGateway = createPaymentGateway();

  const dishReader: DishReader = prismaDishReader;

  return {
    auth,
    paymentGateway,
    dishReader,
  };
}

export type container = ReturnType<typeof createContainer>;
