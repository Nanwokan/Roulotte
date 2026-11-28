# La Roulotte — API de click & collect

API REST d'un food truck (Node.js, TypeScript, Express 5, Prisma 7 + SQLite, Zod, Vitest). Elle implémente le contrat `contrat/openapi.yaml` fourni (copie dans `docs/openapi.yaml`).

# Bilan des tests lors de la présentation

Au moment de la présentation, les tests du Palier 1 étaient fonctionnels.

Pour le Palier 2, il manquait la partie Stock et Cycle de vie des commandes.

Aucun test des paliers 3 et 4 ne fonctionnait, à part :

**Palier 3**
- ✔ GET /health vérifie la base : `{ status: "ok", database: "up" }` (138.2856ms)
- ✔ Réservé à l'admin (403), plat inexistant → 404 (111.9541ms)
- ✔ Une modification est visible immédiatement dans la carte (186.1093ms)

## Statut de l'API

Toutes les routes étaient détectées, sauf :
- **Palier 3** : GET /events (SSE)
- **Palier 4** : POST orders/:id/payment

## Travaux réalisés après la présentation

Depuis la soutenance, nous avons poursuivi ainsi :

- **Palier 2 terminé** : décrément du stock avec refus `OUT_OF_STOCK` dans une transaction, cycle de vie des commandes (transitions autorisées, annulation par le client, remise en stock). La recette du palier 2 est maintenant à 15/15.
- **Palier 3 en grande partie réalisé** : flux SSE `/events`, envoi des photos de plats, en-tête `X-Request-Id`. Le Decorator du cache est écrit et testé, mais pas branché (voir « Ce qui ne fonctionne pas, et les limites »).
- **Palier 4 : paiement** : route `POST /orders/:id/payment`, interface `PaymentGateway`, Adapter du simulateur (délai de 2 s, 3 tentatives, `Idempotency-Key`, réponse validée par Zod), Factory et faux prestataire pour les tests. Avec les deux options : Swagger UI et GitHub Actions.
- **Qualité** : 40 tests (`npm test`), dont 7 tests HTTP avec Supertest, configuration Vitest, `tsconfig.json` versionné et passage de 34 à 2 erreurs de types, suppression de l'ancien code d'authentification remplacé par le module fourni, génération du client Prisma à l'installation.

## Lancement

```bash
npm install                # dépendances + génération du client Prisma
cp .env.example .env       # puis, dans .env : renseigner JWT_SECRET (16 caractères minimum)
npm run migrate            # crée la base et applique les migrations
npm run seed               # 5 catégories, 14 allergènes, 16 plats, 3 comptes
npm run dev                # http://localhost:3000
```

- Comptes de démonstration : `admin@roulotte.test` / `Admin123!`, `cuisine@roulotte.test` / `Cuisine123!`, `client@roulotte.test` / `Client123!`.
- Pour payer une commande, le simulateur de paiement du kit doit tourner (`npm run paiement` dans le kit). `PAYMENT_URL` et `PAYMENT_API_KEY` sont obligatoires dans `.env` : l'API refuse de démarrer sans eux.
- Tests : `npm test` (40 tests, dont 7 tests HTTP avec Supertest, sans API ni base).

## Palier atteint

Mesure de la recette automatique sur une base propre, avec le simulateur de paiement du kit :

| Palier | Recette | État |
|---|---|---|
| 1 — carte, comptes, commandes | 37/37 | atteint |
| 2 — cycle de vie, stock, administration de la carte | 15/15 | atteint |
| 3 — temps réel, photos, cache | 11/12 | **partiel** (voir ci-dessous) |
| 4 — paiement | 7/7 | paiement atteint, mais le palier 3 qu'il suppose n'est pas complet |

Au total, 70 tests de recette sur 71 sont verts. **Le palier validé de façon cumulative est le palier 2.** Les 40 tests (`npm test`) passent.

## Ce qui ne fonctionne pas, et les limites

- **SSE** : `order.updated` n'est envoyé qu'au client de la commande, pas à la cuisine ni aux administrateurs, comme le contrat le prévoit. C'est le seul test de recette en échec (palier 3). Un paiement réussi annonce bien `order.updated`, mais seul le client le reçoit.
- **Cache de la carte non activé** : le Decorator existe et est testé, mais il n'est pas branché. Il doit être invalidé à chaque modification d'un plat et à chaque commande (le stock change), ce qui demande un bus d'événements commun au SSE et au cache, qui n'existe pas. Les deux tests de recette sur le cache passent, mais parce qu'aucun cache n'est actif.
- **Pas de bus d'événements** : le service des commandes appelle directement `src/services/events.service.ts` (SSE) ; le principe « le service ne connaît pas SSE » n'est pas respecté.
- **Paiement** : la clé d'idempotence est tirée au hasard à chaque requête. Un client qui reclique avec la même carte après une erreur 502 ou 504 peut être débité deux fois si le prestataire avait accepté le premier paiement.
- **Architecture** : Prisma est appelé hors des repositories dans `src/services/dishes.service.ts` (modification et suppression d'un plat), `src/services/dish-image.service.ts` et `src/routes/health.route.ts`. Les repositories sont des fonctions, sans interface (sauf `DishReader` pour la lecture de la carte). Les erreurs ne sont pas centralisées : `HttpError` est traitée dans le controller des commandes, `AuthHttpError` par le module d'authentification.
- **Tests** : les tests HTTP (Supertest, avec une base et un prestataire simulés) ne couvrent que le paiement et la création de commande (cas 200, 401, 403, 404, 409, 402 et 422) ; les autres routes ne sont vérifiées que par la recette.
- **TypeScript** : `npx tsc --noEmit` signale 2 erreurs (paramètres sans type de `updateDishImageController`, `src/controllers/dishes.controller.ts`).

## Schéma de données

```mermaid
erDiagram
  User ||--o{ Order : passe
  Category ||--o{ Dish : contient
  Dish }o--o{ Allergen : "contient (n-n implicite)"
  Order ||--o{ OrderItem : contient
  Dish ||--o{ OrderItem : "est commandé"

  User {
    int id PK
    string email UK
    string name
    string passwordHash
    string role "CUSTOMER, STAFF ou ADMIN"
    datetime createdAt
  }
  Category {
    int id PK
    string name UK
    int position
  }
  Allergen {
    int id PK
    string code UK
    string label
  }
  Dish {
    int id PK
    string name UK
    string description
    float priceCents
    boolean available
    int stock "null = illimité"
    string imageUrl
    int categoryId FK
  }
  Order {
    int id PK
    string status "RECEIVED, PREPARING, READY, PICKED_UP ou CANCELLED"
    string note
    float totalCents
    string paymentStatus "UNPAID ou PAID"
    int userId FK
    datetime createdAt
    datetime updatedAt
  }
  OrderItem {
    int id PK
    int quantity
    float unitPriceCents "prix figé au moment de la commande"
    int orderId FK
    int dishId FK
  }
```

Relations : un `User` passe plusieurs `Order` (1-n) ; une `Category` contient plusieurs `Dish` (1-n) ; `Dish` et `Allergen` sont liés en n-n (table de jointure implicite de Prisma) ; une `Order` contient plusieurs `OrderItem` (1-n). `OrderItem` est la table de jointure explicite n-n entre `Order` et `Dish` : elle porte la quantité et le prix figé.

Les migrations sont dans `prisma/migrations/`, le seed dans `prisma/seed.ts`.

## Choix d'architecture

- **Couches** : `src/routes` → `src/controllers` → `src/services` → `src/repositories` → Prisma (`src/lib/prisma.ts`). Aucun `req` ni `res` dans les services, sauf `src/services/events.service.ts`, qui garde les connexions SSE.
- **Composition root** : `src/container.ts` assemble le module d'authentification, la passerelle de paiement et le repository de la carte ; `src/app.ts` les transmet aux routes.
- **Authentification** : le module fourni `src/fourni/auth` est branché sans modification. Les routes protégées portent `requireAuth` et, selon le cas, `requireRole` (la carte, les catégories, les allergènes, `/health`, `/docs` sont publics) ; le service vérifie le propriétaire d'une commande (404 pour la commande d'un autre client).
- **Validation** : schémas Zod stricts à l'entrée (`src/schemas/`, `createOrderSchema` dans `src/controllers/orders.controller.ts`), qui refusent les champs inconnus. Les prix viennent toujours de la base, jamais du client.
- **Erreurs** : format unique du contrat, `{ error: { code, message, details? } }`.
- **DAO / Repository** : les requêtes Prisma sont regroupées par table dans `src/repositories/` (`dishes`, `orders`, `categories`, `allergens`, `user`). Un service ne contient pas de requête et se teste avec un faux repository (`src/services/orders.service.payment.test.ts` remplace `orders.repository`).
- **DAL / Transaction** : une commande écrit plusieurs tables et le stock ne doit jamais être dépassé, même avec des commandes simultanées. Dans `prisma.$transaction`, `createOrder` décrémente le stock par une mise à jour conditionnelle puis crée la commande et ses lignes (tout ou rien), et `transitionOrder` change le statut et remet le stock à l'annulation. `markOrderAsPaid` n'écrit que si la commande est encore impayée. Fichier : `src/repositories/orders.repository.ts`.
- **Configuration** : tout est dans `.env` (`.env.example` fourni).

## Design patterns

| Pattern | Problème concret du projet | Fichier |
|---|---|---|
| **Singleton** | une seule instance de `PrismaClient` pour toute l'application, au lieu d'une par module | `src/lib/prisma.ts` |
| **Adapter** | le simulateur de paiement parle HTTP (`POST /v1/charges`, en-tête `Idempotency-Key`, statuts 201, 402 ou 5xx) alors que le service de paiement ne veut qu'une méthode `pay()` et des erreurs 402, 502 ou 504 ; l'Adapter gère aussi le délai de 2 s et les 3 tentatives | `src/lib/payment/simulator-gateway.ts` (interface : `src/lib/payment/payment-gateway.ts`) |
| **Factory** | choisir la passerelle selon `PAYMENT_PROVIDER` : simulateur HTTP pour l'application, faux prestataire pour les tests (refusé hors `NODE_ENV=test`) | `src/lib/payment/payment-gateway.factory.ts` |
| **Decorator** | la carte est lue à chaque ouverture de page et change rarement : un repository « avec cache » enveloppe le repository Prisma sans modifier le service (non activé, voir plus haut) | `src/repositories/cached-dishes.repository.ts` |
| **Observer** | la cuisine et le client doivent voir une commande évoluer en direct : les clients SSE s'abonnent et reçoivent les événements (implémentation partielle, sans bus commun) | `src/services/events.service.ts`, `src/controllers/events.controller.ts` |
| **DTO** | le front attend `customer` et `items[].lineTotalCents`, que la base ne stocke pas : la réponse est construite par une fonction de sortie | `toOrderResponse` dans `src/services/orders.service.ts` |

## Répartition du travail


| Membre | Travail |
|---|---|
| `Nanwokan Ouattara` | catégories et allergènes ; authentification et branchement du module fourni ; administration des plats (création, modification, suppression) ; **paiement** (interface, Adapter, route, tests...) ; Decorator du cache ; Swagger UI ; GitHub Actions |
| `Paul Redler` | lecture de la carte paginée (`GET /dishes`, `GET /dishes/:id`) ; création et lecture des commandes ; stock décrémenté et cycle de vie des commandes (palier 2) ; route introuvable ; SSE (`/events`) ; envoi des photos de plats ; en-tête `X-Request-Id` |

## Options du palier 4

**Swagger UI** — documentation interactive sur `/docs`, alimentée par le contrat fourni. `docs/openapi.yaml` est une copie à l'identique du contrat du formateur, servie sur `/openapi.yaml` ; la route est `src/routes/docs.route.ts` (paquet `swagger-ui-express`).

**GitHub Actions** — `.github/workflows/ci.yml` : à chaque push, installation (`npm ci`), vérification des types (`npx tsc --noEmit`) et tests (`npm test`). Le workflow n'a pas encore été exécuté sur GitHub, et son étape de types échoue tant que les 2 erreurs TypeScript signalées plus haut ne sont pas corrigées.
