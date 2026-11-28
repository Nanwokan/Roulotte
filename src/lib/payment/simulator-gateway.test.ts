import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../utils/http-error.js";
import { createSimulatorGateway } from "./simulator-gateway.js";

const gateway = createSimulatorGateway("http://localhost:4010/", "sk_test_roulotte");

const payment = {
  amountCents: 1550,
  reference: "order-42",
  token: "tok_visa",
  idempotencyKey: "key-42",
};

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const accepted = { id: "ch_123", status: "succeeded", amountCents: 1550 }; // réponse 201 du simulateur
const timeoutError = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");

// Récupère l'erreur lancée par pay() pour vérifier son statut et son code
async function failure() {
  const error = await gateway.pay(payment).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(HttpError);
  return error as HttpError;
}

describe("createSimulatorGateway", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie la requête attendue par le simulateur et renvoie l'id du paiement", async () => {
    fetchMock.mockResolvedValueOnce(reply(201, accepted));

    await expect(gateway.pay(payment)).resolves.toEqual({ id: "ch_123" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("http://localhost:4010/v1/charges");
    expect(options.method).toBe("POST");
    expect(options.headers).toEqual({
      Authorization: "Bearer sk_test_roulotte",
      "Idempotency-Key": "key-42",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(options.body)).toEqual({
      amountCents: 1550,
      currency: "EUR",
      reference: "order-42",
      token: "tok_visa",
    });
  });

  it("un paiement refusé (402) n'est jamais réessayé", async () => {
    fetchMock.mockResolvedValue(reply(402, { id: "ch_1", status: "declined" }));

    const error = await failure();

    expect(error).toMatchObject({ status: 402, code: "PAYMENT_DECLINED" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("un prestataire en panne (500) : 3 tentatives avec attente croissante, puis 502", async () => {
    fetchMock.mockResolvedValue(reply(500));
    const start = Date.now();

    const error = await failure();

    expect(error).toMatchObject({ status: 502, code: "PAYMENT_PROVIDER_ERROR" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(Date.now() - start).toBeGreaterThanOrEqual(550); // 200 ms + 400 ms d'attente
  });

  it("un prestataire trop lent : 3 tentatives, puis 504", async () => {
    fetchMock.mockImplementation(() => Promise.reject(timeoutError()));

    const error = await failure();

    expect(error).toMatchObject({ status: 504, code: "PAYMENT_PROVIDER_TIMEOUT" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("un réseau coupé donne un 502 et non un 504", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")));

    const error = await failure();

    expect(error).toMatchObject({ status: 502, code: "PAYMENT_PROVIDER_ERROR" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("une panne passagère puis un succès : 2 tentatives avec la même Idempotency-Key", async () => {
    fetchMock.mockResolvedValueOnce(reply(503)).mockResolvedValueOnce(reply(201, accepted));

    await expect(gateway.pay(payment)).resolves.toEqual({ id: "ch_123" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const keys = fetchMock.mock.calls.map(([, options]) => options.headers["Idempotency-Key"]);
    expect(keys).toEqual(["key-42", "key-42"]);
  });

  it("une requête rejetée par le prestataire (400, 401) donne un 502 sans nouvel essai", async () => {
    fetchMock.mockResolvedValue(reply(401));

    const error = await failure();

    expect(error).toMatchObject({ status: 502, code: "PAYMENT_PROVIDER_ERROR" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("une réponse 201 qui n'a pas la forme attendue donne un 502 sans nouvel essai", async () => {
    fetchMock.mockResolvedValue(reply(201, { status: "succeeded" })); // pas d'id

    const error = await failure();

    expect(error).toMatchObject({ status: 502, code: "PAYMENT_PROVIDER_ERROR" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
