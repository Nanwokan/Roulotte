import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateApp } from "../app.js";
import { signToken } from "../fourni/auth/crypto.js";
import { findDishesByIds, findOrderById, markOrderAsPaid } from "../repositories/orders.repository.js";

// Aucune base de données : Prisma et le repository des commandes sont remplacés
vi.mock("../lib/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/orders.repository.js");

type OrderRow = NonNullable<Awaited<ReturnType<typeof findOrderById>>>;

// Une commande impayée de 800 centimes (2 x Frites maison) appartenant au client 3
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

const SECRET = "secret-de-test-assez-long";
const tokenFor = (id: number, role: "CUSTOMER" | "STAFF" | "ADMIN") => signToken({ id, role }, SECRET, "1h");
const owner = () => `Bearer ${tokenFor(3, "CUSTOMER")}`;

describe("routes des commandes (HTTP)", () => {
  let app: ReturnType<typeof CreateApp>;

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRET);
    vi.stubEnv("CORS_ORIGIN", "http://localhost:5173");
    vi.stubEnv("PAYMENT_PROVIDER", "fake"); // faux prestataire, autorisé seulement pendant les tests
    app = CreateApp();
  });

  beforeEach(() => {
    vi.mocked(findDishesByIds).mockReset();
    vi.mocked(findOrderById).mockReset();
    vi.mocked(markOrderAsPaid).mockReset();
  });

  it("POST /orders/:id/payment : le client paie sa commande (200)", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder()).mockResolvedValueOnce(anOrder({ paymentStatus: "PAID" }));
    vi.mocked(markOrderAsPaid).mockResolvedValue(true);

    const res = await request(app).post("/orders/12/payment").set("Authorization", owner()).send({ token: "tok_visa" });

    expect(res.status).toBe(200);
    expect(res.body.paymentStatus).toBe("PAID");
  });

  it("POST /orders/:id/payment : sans jeton d'authentification (401)", async () => {
    const res = await request(app).post("/orders/12/payment").send({ token: "tok_visa" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("POST /orders/:id/payment : la cuisine n'a pas le droit de payer (403)", async () => {
    const res = await request(app)
      .post("/orders/12/payment")
      .set("Authorization", `Bearer ${tokenFor(2, "STAFF")}`)
      .send({ token: "tok_visa" });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("POST /orders/:id/payment : la commande d'un autre client est introuvable (404)", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder({ userId: 99 }));

    const res = await request(app).post("/orders/12/payment").set("Authorization", owner()).send({ token: "tok_visa" });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(markOrderAsPaid).not.toHaveBeenCalled();
  });

  it("POST /orders/:id/payment : une commande déjà payée ne se repaie pas (409)", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder({ paymentStatus: "PAID" }));

    const res = await request(app).post("/orders/12/payment").set("Authorization", owner()).send({ token: "tok_visa" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
    expect(markOrderAsPaid).not.toHaveBeenCalled();
  });

  it("POST /orders/:id/payment : paiement refusé par le prestataire (402), la commande reste impayée", async () => {
    vi.mocked(findOrderById).mockResolvedValueOnce(anOrder());

    const res = await request(app).post("/orders/12/payment").set("Authorization", owner()).send({ token: "tok_declined" });

    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe("PAYMENT_DECLINED");
    expect(markOrderAsPaid).not.toHaveBeenCalled();
  });

  it("POST /orders : un plat inexistant ou indisponible est refusé (422)", async () => {
    vi.mocked(findDishesByIds).mockResolvedValueOnce([]); // le plat 999 n'existe pas

    const res = await request(app)
      .post("/orders")
      .set("Authorization", owner())
      .send({ items: [{ dishId: 999, quantity: 1 }] });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("DISH_UNAVAILABLE");
    expect(res.body.error.details).toEqual([{ dishId: 999, reason: "NOT_FOUND" }]);
  });
});
