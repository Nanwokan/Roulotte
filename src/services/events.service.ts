import type { Response } from "express";

type Role = "CUSTOMER" | "STAFF" | "ADMIN";
type Client = { userId: number; role: Role; res: Response };

const clients = new Set<Client>();

export function addClient(client: Client) {
  clients.add(client);
}

export function removeClient(client: Client) {
  clients.delete(client);
}

function send(client: Client, event: string, order: unknown) {
  client.res.write(`event: ${event}\ndata: ${JSON.stringify(order)}\n\n`);
}

export function publishOrderCreated(order: { customer: { id: number } }) {
  for (const c of clients) {
    if (c.role === "STAFF" || c.role === "ADMIN") send(c, "order.created", order);
  }
}

export function publishOrderUpdated(order: { customer: { id: number } }) {
  for (const c of clients) {
    if (c.role === "CUSTOMER" && c.userId === order.customer.id) {
      send(c, "order.updated", order);
    }
  }
}