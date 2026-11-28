import { z } from "zod";
import { HttpError } from "../../utils/http-error.js";
import type {
  PaymentGateway,
  PaymentRequest,
  PaymentResult,
} from "./payment-gateway.js";

const TIMEOUT_MS = 2000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;

const paymentResponseSchema = z.object({
  id: z.string(),
  status: z.literal("succeeded"),
});

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function sendPaymentRequest(
  url: string,
  apiKey: string,
  request: PaymentRequest,
): Promise<Response> {
  return fetch(new URL("/v1/charges", url), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Idempotency-Key": request.idempotencyKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amountCents: request.amountCents,
      currency: "EUR",
      reference: request.reference,
      token: request.token,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

// Vérifier la réponse du simulateur
async function readPayment(
  response: Response,
): Promise<PaymentResult> {
  const data = await response.json();
  const result = paymentResponseSchema.safeParse(data);

  if (!result.success) {
    throw new HttpError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Réponse du prestataire invalide",
    );
  }

  return { id: result.data.id };
}

// Traiter les différents statuts HTTP
async function handlePaymentResponse(
  response: Response,
): Promise<PaymentResult | undefined> {
  if (response.status === 201) {
    return readPayment(response);
  }

  if (response.status === 402) {
    throw new HttpError(
      402,
      "PAYMENT_DECLINED",
      "Paiement refusé",
    );
  }

  if (response.status < 500) {
    throw new HttpError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Requête rejetée par le prestataire",
    );
  }

  return undefined;
}

export function createSimulatorGateway(
  url: string,
  apiKey: string,
): PaymentGateway {
  return {
    async pay(request: PaymentRequest): Promise<PaymentResult> {
      let timedOut = false;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const response = await sendPaymentRequest(url, apiKey, request);
          const payment = await handlePaymentResponse(response);

          if (payment) {
            return payment;
          }

          timedOut = false;
        } catch (error) {
          if (error instanceof HttpError) {
            throw error;
          }

          if (error instanceof SyntaxError) {
            throw new HttpError(
              502,
              "PAYMENT_PROVIDER_ERROR",
              "Réponse du prestataire invalide",
            );
          }

          timedOut = (error as Error)?.name === "TimeoutError";
        }

        if (attempt < MAX_ATTEMPTS) {
          await sleep(RETRY_DELAY_MS * attempt);
        }
      }

      if (timedOut) {
        throw new HttpError(
          504,
          "PAYMENT_PROVIDER_TIMEOUT",
          "Le prestataire de paiement est trop lent",
        );
      }

      throw new HttpError(
        502,
        "PAYMENT_PROVIDER_ERROR",
        "Le prestataire de paiement est indisponible",
      );
    },
  };
}