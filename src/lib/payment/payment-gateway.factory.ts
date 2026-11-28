import { createFakeGateway } from "./fake-gateway.js";
import type { PaymentGateway } from "./payment-gateway.js";
import { createSimulatorGateway } from "./simulator-gateway.js";

function isHttpUrl(value: string) {
  return URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol);
}

export function readSimulatorSettings() {
  const url = process.env.PAYMENT_URL;
  const apiKey = process.env.PAYMENT_API_KEY?.trim();

  if (!url || !isHttpUrl(url)) {
    throw new Error("PAYMENT_URL doit être une URL http(s) valide, ex. http://localhost:4010");
  }
  if (!apiKey) {
    throw new Error("PAYMENT_API_KEY est requise dans le .env");
  }

  return { url, apiKey };
}

export function createPaymentGateway(
  provider: string = process.env.PAYMENT_PROVIDER ?? "simulator",
): PaymentGateway {
  if (provider === "fake") {
    // vitest définit NODE_ENV=test : partout ailleurs, le faux gateway est refusé au démarrage
    if (process.env.NODE_ENV !== "test") {
      throw new Error("PAYMENT_PROVIDER=fake est réservé aux tests (NODE_ENV=test)");
    }
    return createFakeGateway();
  }
  if (provider === "simulator") {
    const { url, apiKey } = readSimulatorSettings();
    return createSimulatorGateway(url, apiKey);
  }
  throw new Error(`PAYMENT_PROVIDER inconnu : ${provider}`);
}
