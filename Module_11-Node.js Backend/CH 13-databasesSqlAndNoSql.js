/*
 * ============================================================
 *  CH 13 - Databases: SQL vs NoSQL, Transactions, Indexes, N+1
 * ============================================================
 *
 *  Uses Node's built-in SQLite (node:sqlite, Node 22.5+). It prints an
 *  "ExperimentalWarning" — that's expected. Concepts transfer directly
 *  to PostgreSQL / MySQL.
 *
 *  THEORY:
 *  -------
 *  ┌────────────────────┬───────────────────────────────┬──────────────────────────────┐
 *  │                    │ SQL (Postgres, MySQL, SQLite) │ NoSQL (MongoDB, DynamoDB,    │
 *  │                    │                               │ Redis, Cassandra)            │
 *  ├────────────────────┼───────────────────────────────┼──────────────────────────────┤
 *  │ Data model         │ tables, rows, strict schema   │ documents / key-value / wide │
 *  │ Relationships      │ JOINs + foreign keys          │ embed or reference manually  │
 *  │ Transactions       │ ACID, multi-row, built in     │ varies (often single-doc)    │
 *  │ Scaling            │ vertical + read replicas      │ horizontal sharding built in │
 *  │ Best for           │ relational, consistent data:  │ flexible/huge/simple-access  │
 *  │                    │ orders, payments, users       │ data: logs, sessions, feeds  │
 *  └────────────────────┴───────────────────────────────┴──────────────────────────────┘
 *  Default choice for most apps: PostgreSQL (it also has JSONB for flexible data).
 *
 *  ACID: Atomicity (all or nothing) · Consistency (constraints hold) ·
 *        Isolation (concurrent txns don't see half-done work) · Durability
 *
 *  KEY POINTS:
 *  -----------
 *  - ALWAYS use parameterised queries (CH 12).
 *  - Index columns used in WHERE / JOIN / ORDER BY — check with EXPLAIN.
 *  - The N+1 problem: 1 query for a list + N queries for each item's
 *    relations. Fix with a JOIN or a single "WHERE id IN (...)" query.
 *  - Use a connection POOL in servers (pg.Pool); never one connection per request.
 *  - ORMs / query builders: Prisma, Drizzle, TypeORM, Sequelize, Knex, Kysely.
 *  - Manage schema changes with MIGRATIONS (versioned, in git).
 * ============================================================
 */

const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync(":memory:");
const plain = (rows) => rows.map((r) => ({ ...r })); // sqlite rows have a null prototype

// ─── 1. SCHEMA (a migration would contain this) ──────────────

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    email      TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    balance    INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0)   -- money in paise
  );
  CREATE TABLE orders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total      INTEGER NOT NULL,
    status     TEXT NOT NULL CHECK (status IN ('pending','paid','refunded')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// ─── 2. CRUD WITH PREPARED STATEMENTS ────────────────────────

const insertUser = db.prepare("INSERT INTO users (email, name, balance) VALUES (?, ?, ?)");
const { lastInsertRowid } = insertUser.run("ana@dev.io", "Ana", 50_000);
insertUser.run("ben@dev.io", "Ben", 1_000);
insertUser.run("cy@dev.io", "Cy", 0);
console.log("new user id:", lastInsertRowid); // Output: new user id: 1

const byEmail = db.prepare("SELECT id, name FROM users WHERE email = ?");
console.log({ ...byEmail.get("ben@dev.io") }); // Output: { id: 2, name: 'Ben' }

// Named parameters
db.prepare("UPDATE users SET name = :name WHERE id = :id").run({ name: "Benjamin", id: 2 });
console.log(byEmail.get("ben@dev.io").name); // Output: Benjamin

// Constraints protect data integrity
try {
  insertUser.run("ana@dev.io", "Duplicate", 0);
} catch (e) {
  console.log("constraint:", e.message.includes("UNIQUE")); // Output: constraint: true
}

// ─── 3. SEED ORDERS & QUERY WITH JOIN / GROUP BY ─────────────

const insertOrder = db.prepare("INSERT INTO orders (user_id, total, status) VALUES (?, ?, ?)");
for (const [u, t, s] of [[1, 2500, "paid"], [1, 1200, "paid"], [2, 800, "pending"], [3, 4000, "refunded"], [1, 300, "pending"]]) {
  insertOrder.run(u, t, s);
}
const report = db.prepare(`
  SELECT u.name, COUNT(o.id) AS orders, SUM(CASE WHEN o.status = 'paid' THEN o.total ELSE 0 END) AS paid_total
  FROM users u
  LEFT JOIN orders o ON o.user_id = u.id
  GROUP BY u.id
  ORDER BY paid_total DESC
`).all();
console.log(plain(report));
// Output: [ { name: 'Ana', orders: 3, paid_total: 3700 }, { name: 'Benjamin', orders: 1, paid_total: 0 }, { name: 'Cy', orders: 1, paid_total: 0 } ]

// ─── 4. TRANSACTIONS — ALL OR NOTHING ────────────────────────

function transfer(fromId, toId, amount) {
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(amount, fromId); // CHECK fails if < 0
    db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(amount, toId);
    db.exec("COMMIT");
    return "ok";
  } catch (e) {
    db.exec("ROLLBACK"); // undo the partial work
    return `rolled back (${e.message.includes("CHECK") ? "insufficient funds" : e.message})`;
  }
}
const balances = () => plain(db.prepare("SELECT id, balance FROM users ORDER BY id").all()).map((r) => r.balance);
console.log(transfer(1, 3, 10_000), balances()); // Output: ok [ 40000, 1000, 10000 ]
console.log(transfer(2, 3, 5_000), balances());  // Output: rolled back (insufficient funds) [ 40000, 1000, 10000 ]

// ─── 5. INDEXES & EXPLAIN ────────────────────────────────────

const plan = (sql) => plain(db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()).map((r) => r.detail).join(" | ");
console.log(plan("SELECT * FROM orders WHERE status = 'paid'"));
// Output: SCAN orders                          ← full table scan
db.exec("CREATE INDEX idx_orders_status ON orders(status)");
console.log(plan("SELECT * FROM orders WHERE status = 'paid'"));
// Output: SEARCH orders USING INDEX idx_orders_status (status=?)

// Composite index: column order matters (equality columns first, then range/sort)
db.exec("CREATE INDEX idx_orders_user_created ON orders(user_id, created_at)");

// ─── 6. THE N+1 QUERY PROBLEM ────────────────────────────────

let queryCount = 0;
const q = (sql, ...params) => {
  queryCount++;
  return plain(db.prepare(sql).all(...params));
};

queryCount = 0;
const usersList = q("SELECT id, name FROM users");
for (const u of usersList) u.orders = q("SELECT id, total FROM orders WHERE user_id = ?", u.id); // 1 query PER user ❌
console.log("N+1 approach queries:", queryCount); // Output: N+1 approach queries: 4

queryCount = 0;
const users2 = q("SELECT id, name FROM users");
const ids = users2.map((u) => u.id);
const allOrders = q(`SELECT id, user_id, total FROM orders WHERE user_id IN (${ids.map(() => "?").join(",")})`, ...ids);
const byUser = Map.groupBy(allOrders, (o) => o.user_id);
for (const u of users2) u.orders = byUser.get(u.id) ?? [];
console.log("batched approach queries:", queryCount, "| Ana's orders:", users2[0].orders.length); // Output: batched approach queries: 2 | Ana's orders: 3
// (ORMs: Prisma `include`, TypeORM `relations`, GraphQL DataLoader solve the same problem)

// ─── 7. PAGINATION: OFFSET vs CURSOR ─────────────────────────

for (let i = 0; i < 20; i++) insertOrder.run(2, 100 + i, "paid");
const offsetPage = q("SELECT id FROM orders ORDER BY id LIMIT 5 OFFSET 10"); // slow for deep pages, unstable on inserts
const cursorPage = q("SELECT id FROM orders WHERE id > ? ORDER BY id LIMIT 5", 10); // uses the PK index; stable
console.log(offsetPage.map((r) => r.id), cursorPage.map((r) => r.id)); // Output: [ 11, 12, 13, 14, 15 ] [ 11, 12, 13, 14, 15 ]

// ─── 8. JSON COLUMNS (document-style data inside SQL) ────────

db.exec("CREATE TABLE events (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)");
db.prepare("INSERT INTO events (payload) VALUES (?)").run(JSON.stringify({ type: "signup", plan: "pro", tags: ["web"] }));
console.log({ ...db.prepare("SELECT json_extract(payload, '$.plan') AS plan FROM events").get() }); // Output: { plan: 'pro' }
// PostgreSQL JSONB: payload->>'plan', GIN indexes on JSON fields.

// ─── 9. NoSQL DOCUMENT MODELLING (reference) ─────────────────

/*
   MongoDB "order" document — EMBED what is read together, REFERENCE what is shared:
   {
     _id: ObjectId("..."),
     userId: ObjectId("..."),               // reference (users change independently)
     status: "paid",
     items: [                                // embedded (always read with the order)
       { sku: "KB-1", name: "Keyboard", priceAtPurchase: 2499, qty: 1 }
     ],
     shipping: { city: "Pune", pin: "411001" }
   }
   db.orders.createIndex({ userId: 1, createdAt: -1 })
   db.orders.find({ userId, status: "paid" }).sort({ createdAt: -1 }).limit(20)
*/

// ─── 10. ORM EXAMPLE (reference — Prisma) ────────────────────

/*
   const user = await prisma.user.findUnique({
     where: { email },
     include: { orders: { where: { status: "paid" }, orderBy: { createdAt: "desc" } } },
   });
   await prisma.$transaction([
     prisma.user.update({ where: { id: from }, data: { balance: { decrement: amt } } }),
     prisma.user.update({ where: { id: to },   data: { balance: { increment: amt } } }),
   ]);
*/

db.close();
