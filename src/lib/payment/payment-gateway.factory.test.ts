import { afterEach, describe, expect, it, vi } from "vitest";
import { createPaymentGateway, readSimulatorSettings } from "./payment-gateway.factory.js";

describe("readSimulatorSettings", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renvoie l'URL et la clé quand le .env est complet", () => {
    vi.stubEnv("PAYMENT_URL", "http://localhost:4010");
    vi.stubEnv("PAYMENT_API_KEY", "sk_test_roulotte");

    expect(readSimulatorSettings()).toEqual({
      url: "http://localhost:4010",
      apiKey: "sk_test_roulotte",
    });
  });

  it("refuse une URL absente ou qui n'est pas en http(s)", () => {
    vi.stubEnv("PAYMENT_API_KEY", "sk_test_roulotte");

    vi.stubEnv("PAYMENT_URL", "");
    expect(() => readSimulatorSettings()).toThrow("PAYMENT_URL");

    vi.stubEnv("PAYMENT_URL", "localhost:4010");
    expect(() => readSimulatorSettings()).toThrow("PAYMENT_URL");
  });

  it("refuse une clé absente ou vide", () => {
    vi.stubEnv("PAYMENT_URL", "http://localhost:4010");

    vi.stubEnv("PAYMENT_API_KEY", "   ");
    expect(() => readSimulatorSettings()).toThrow("PAYMENT_API_KEY");
  });
});

describe("createPaymentGateway", () => {
  const payment = {
    amountCents: 1550,
    reference: "order-42",
    token: "tok_visa",
    idempotencyKey: "key-42",
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('"fake" renvoie le faux gateway pendant les tests', async () => {
    const gateway = createPaymentGateway("fake");

    await expect(gateway.pay(payment)).resolves.toEqual({ id: "fake-order-42" });
  });

  it('"fake" est refusé hors des tests, pour ne jamais tourner en production', () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => createPaymentGateway("fake")).toThrow("réservé aux tests");

    vi.stubEnv("NODE_ENV", "development");
    expect(() => createPaymentGateway("fake")).toThrow("réservé aux tests");
  });

  it('"simulator" renvoie un gateway quand le .env est complet', () => {
    vi.stubEnv("PAYMENT_URL", "http://localhost:4010");
    vi.stubEnv("PAYMENT_API_KEY", "sk_test_roulotte");

    expect(typeof createPaymentGateway("simulator").pay).toBe("function");
  });

  it('"simulator" sans configuration empêche le démarrage', () => {
    vi.stubEnv("PAYMENT_URL", "");

    expect(() => createPaymentGateway("simulator")).toThrow("PAYMENT_URL");
  });

  it("refuse un prestataire inconnu", () => {
    expect(() => createPaymentGateway("stripe")).toThrow("PAYMENT_PROVIDER inconnu : stripe");
  });

  it("sans paramètre, lit PAYMENT_PROVIDER dans le .env", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");

    await expect(createPaymentGateway().pay(payment)).resolves.toEqual({ id: "fake-order-42" });
  });

  it("sans paramètre ni PAYMENT_PROVIDER, le simulateur est utilisé par défaut", () => {
    vi.stubEnv("PAYMENT_PROVIDER", undefined);
    vi.stubEnv("PAYMENT_URL", ""); // le simulateur exige une URL : l'erreur prouve qu'il est choisi

    expect(() => createPaymentGateway()).toThrow("PAYMENT_URL");
  });
});
