import { HttpError } from "../../utils/http-error.js";
import type { PaymentGateway, PaymentRequest, PaymentResult } from "./payment-gateway.js";

export function createFakeGateway(): PaymentGateway {
  return {
    async pay(request: PaymentRequest): Promise<PaymentResult> {
      if (request.token === "tok_declined") {
        throw new HttpError(402, "PAYMENT_DECLINED", "Paiement refusé");
      }
      return { id: `fake-${request.reference}` };
    },
  };
}
