import { afterEach, describe, expect, it, vi } from "vitest";
import { readSimulatorSettings } from "./payment-gateway.factory.js";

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
