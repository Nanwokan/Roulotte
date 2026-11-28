import { describe, expect, it } from "vitest";
import { HttpError } from "../../utils/http-error.js";
import { createFakeGateway } from "./fake-gateway.js";

const payment = {
  amountCents: 1550,
  reference: "order-42",
  token: "tok_visa",
  idempotencyKey: "key-42",
};

describe("createFakeGateway", () => {
  it("accepte le paiement et renvoie un id construit avec la référence", async () => {
    await expect(createFakeGateway().pay(payment)).resolves.toEqual({ id: "fake-order-42" });
  });

  it("refuse le jeton tok_declined avec une HttpError 402", async () => {
    const error = await createFakeGateway()
      .pay({ ...payment, token: "tok_declined" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 402, code: "PAYMENT_DECLINED" });
  });
});
