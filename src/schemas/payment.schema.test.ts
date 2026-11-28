import { describe, expect, it } from "vitest";
import { paymentSchema } from "./payment.schema.js";

describe("paymentSchema", () => {
  it("accepte un corps avec un jeton de paiement", () => {
    const result = paymentSchema.safeParse({ token: "tok_visa" });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ token: "tok_visa" });
  });

  it("refuse un corps sans jeton, avec un jeton vide ou qui n'est pas du texte", () => {
    expect(paymentSchema.safeParse({}).success).toBe(false);
    expect(paymentSchema.safeParse({ token: "" }).success).toBe(false);
    expect(paymentSchema.safeParse({ token: 42 }).success).toBe(false);
    expect(paymentSchema.safeParse({ token: null }).success).toBe(false);
  });

  it("refuse un champ en plus : le client ne peut pas imposer un montant", () => {
    const result = paymentSchema.safeParse({ token: "tok_visa", amountCents: 1 });

    expect(result.success).toBe(false);
  });
});
