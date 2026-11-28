import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeGateway } from "../lib/payment/fake-gateway.js";
import { findOrderById, markOrderAsPaid } from "../repositories/orders.repository.js";
import { HttpError } from "../utils/http-error.js";
import { publishOrderUpdated } from "./events.service.js";
import { payOrder } from "./orders.service.js";

vi.mock("../lib/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/orders.repository.js");
vi.mock("./events.service.js");

type OrderRow = NonNullable<Awaited<ReturnType<typeof findOrderById>>>;

function anOrder(overrides: Partial<OrderRow> = {}) {
  return {
    id: 12,
    userId: 3,
    status: "RECEIVED",
    paymentStatus: "UNPAID",
    totalCents: 800,
    note: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    user: { id: 3, name: "Chris Client" },
    orderItems: [{ id: 1, orderId: 12, dishId: 8, quantity: 2, unitPriceCents: 400, dish: { name: "Frites maison" } }],
    ...overrides,
  } as OrderRow;
}

const customer = { id: 3, role: "CUSTOMER" as const };

describe("payOrder", () => {
  const gateway = createFakeGateway();
  const pay = vi.spyOn(gateway, "pay");

  beforeEach(() => {
    vi.mocked(findOrderById).mockReset();
    vi.mocked(markOrderAsPaid).mockReset();
    pay.mockClear();
  });

  it("paie la commande avec le montant du serveur, puis la marque payée", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder()).mockResolvedValueOnce(anOrder({ paymentStatus: "PAID" }));
    vi.mocked(markOrderAsPaid).mockResolvedValue(true);

    const order = await payOrder(12, customer, "tok_visa", gateway);

    expect(pay).toHaveBeenCalledWith({
      amountCents: 800,
      reference: "order-12",
      token: "tok_visa",
      idempotencyKey: expect.any(String),
    });
    expect(markOrderAsPaid).toHaveBeenCalledWith(12);
    expect(order.paymentStatus).toBe("PAID");
    expect(publishOrderUpdated).toHaveBeenCalledWith(order); // le client est prévenu par l'événement order.updated
  });

  it.each([
    ["la commande d'un autre client", anOrder({ userId: 99 }), 404, "NOT_FOUND"],
    ["une commande annulée", anOrder({ status: "CANCELLED" }), 409, "CONFLICT"],
    ["une commande déjà payée", anOrder({ paymentStatus: "PAID" }), 409, "CONFLICT"],
  ])("refuse %s sans appeler le prestataire", async (_name, order, status, code) => {
    vi.mocked(findOrderById).mockResolvedValueOnce(order);

    const error = await payOrder(12, customer, "tok_visa", gateway).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status, code });
    expect(pay).not.toHaveBeenCalled();
    expect(markOrderAsPaid).not.toHaveBeenCalled();
  });

  it("garde la commande impayée quand le prestataire refuse le paiement", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder());

    const error = await payOrder(12, customer, "tok_declined", gateway).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 402, code: "PAYMENT_DECLINED" });
    expect(markOrderAsPaid).not.toHaveBeenCalled();
  });
});
