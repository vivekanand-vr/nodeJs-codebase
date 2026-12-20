/* ===================================================================
 * CH 11 — TypeScript for Node.js Backends (Express-style)
 * ===================================================================
 *
 * THE BACKEND TYPING PROBLEM
 *   TypeScript types vanish at runtime, but HTTP bodies, query strings,
 *   env vars and DB rows arrive as UNTRUSTED `unknown` data. You need:
 *     1. RUNTIME validation (Zod, Valibot, ArkType, class-validator)
 *     2. Types INFERRED from the validators — one source of truth
 *
 *       schema ──z.infer──► TypeScript type
 *         │
 *         └── .parse(req.body) at runtime ──► typed, trusted data
 *
 * THIS CHAPTER
 *   Builds a ~40-line Zod-like validator to show HOW inference works,
 *   then a typed router + handlers + error classes + env config, mirroring
 *   Module_04's Express TypeScript Template (which uses real Zod).
 *
 * KEY CONCEPTS
 * -> Type the EDGES (requests, env, DB, external APIs); the core follows.
 * -> Generic handler types: Handler<Params, Body, Query, ResBody>.
 * -> Extend Express's Request via module augmentation (see CH 07).
 * -> Typed errors with status codes → one central error middleware.
 *
 * REAL EXPRESS EQUIVALENTS (reference)
 *   import { Request, Response, NextFunction, RequestHandler } from "express";
 *   const h: RequestHandler<{ id: string }, UserDto, CreateUserBody> = ...
 *   const Body = z.object({ email: z.string().email() });
 *   type Body = z.infer<typeof Body>;
 * =================================================================== */

// ─── 1. A Mini Schema Library With Type Inference ─────────────────

type Issue = { path: string; message: string };
class ValidationError extends Error {
  constructor(public issues: Issue[]) {
    super(`Validation failed: ${issues.map((i) => `${i.path} ${i.message}`).join("; ")}`);
  }
}

interface Schema<T> {
  parse(input: unknown, path?: string): T;
  optional(): Schema<T | undefined>;
}
type Infer<S> = S extends Schema<infer T> ? T : never; // ≈ z.infer

function makeSchema<T>(check: (input: unknown, path: string) => T): Schema<T> {
  return {
    parse: (input, path = "") => check(input, path || "value"),
    optional: () => makeSchema((input, path) => (input === undefined ? undefined : check(input, path))),
  };
}
const fail = (path: string, message: string): never => {
  throw new ValidationError([{ path, message }]);
};

const v = {
  string: (opts: { min?: number; email?: boolean } = {}) =>
    makeSchema<string>((x, p) => {
      if (typeof x !== "string") return fail(p, "must be a string");
      if (opts.min !== undefined && x.length < opts.min) return fail(p, `must have ≥ ${opts.min} chars`);
      if (opts.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) return fail(p, "must be an email");
      return x;
    }),
  number: (opts: { int?: boolean; min?: number } = {}) =>
    makeSchema<number>((x, p) => {
      const n = typeof x === "string" && x.trim() !== "" ? Number(x) : x; // coerce query strings
      if (typeof n !== "number" || Number.isNaN(n)) return fail(p, "must be a number");
      if (opts.int && !Number.isInteger(n)) return fail(p, "must be an integer");
      if (opts.min !== undefined && n < opts.min) return fail(p, `must be ≥ ${opts.min}`);
      return n;
    }),
  enum: <const E extends readonly string[]>(values: E) =>
    makeSchema<E[number]>((x, p) => (values.includes(x as string) ? (x as E[number]) : fail(p, `must be one of ${values.join("|")}`))),
  object: <Shape extends Record<string, Schema<unknown>>>(shape: Shape) =>
    makeSchema<{ [K in keyof Shape]: Infer<Shape[K]> }>((x, p) => {
      if (typeof x !== "object" || x === null) return fail(p, "must be an object");
      const out: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        try {
          out[key] = shape[key]!.parse((x as Record<string, unknown>)[key], `${p}.${key}`);
        } catch (e) {
          if (e instanceof ValidationError) issues.push(...e.issues);
          else throw e;
        }
      }
      if (issues.length) throw new ValidationError(issues); // report ALL problems at once
      return out as { [K in keyof Shape]: Infer<Shape[K]> };
    }),
};

// ─── 2. Schemas = Single Source of Truth ──────────────────────────

const CreateUserBody = v.object({
  email: v.string({ email: true }),
  name: v.string({ min: 2 }),
  role: v.enum(["admin", "member"] as const).optional(),
});
type CreateUserBody = Infer<typeof CreateUserBody>;
// { email: string; name: string; role: "admin" | "member" | undefined }

const ListUsersQuery = v.object({
  page: v.number({ int: true, min: 1 }).optional(),
  limit: v.number({ int: true, min: 1 }).optional(),
});

// ─── 3. Typed Request / Response / Handler ────────────────────────

interface Req<P = Record<string, string>, B = unknown, Q = Record<string, unknown>> {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  params: P;
  body: B;
  query: Q;
  correlationId: string;
}
interface Res<T = unknown> {
  status: number;
  body?: T;
}
type Handler<P, B, Q, R> = (req: Req<P, B, Q>) => Promise<Res<R>>;

// ─── 4. Typed Errors (→ like utils/errors/app.error.ts) ───────────

class AppError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = new.target.name;
  }
}
class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404);
  }
}
class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409);
  }
}

// ─── 5. Service Layer (pure business logic, fully typed) ──────────

interface UserDto {
  id: number;
  email: string;
  name: string;
  role: "admin" | "member";
}
const users = new Map<number, UserDto>();
let nextId = 1;

const userService = {
  create(input: CreateUserBody): UserDto {
    if ([...users.values()].some((u) => u.email === input.email)) throw new ConflictError("Email already registered");
    const user: UserDto = { id: nextId++, email: input.email, name: input.name, role: input.role ?? "member" };
    users.set(user.id, user);
    return user;
  },
  get(id: number): UserDto {
    const user = users.get(id);
    if (!user) throw new NotFoundError("User");
    return user;
  },
  list(page = 1, limit = 10): UserDto[] {
    return [...users.values()].slice((page - 1) * limit, page * limit);
  },
};

// ─── 6. Controllers With Validation at the Edge ───────────────────

const createUser: Handler<{}, unknown, {}, UserDto> = async (req) => {
  const body = CreateUserBody.parse(req.body, "body"); // unknown → CreateUserBody
  return { status: 201, body: userService.create(body) };
};
const getUser: Handler<{ id: string }, unknown, {}, UserDto> = async (req) => {
  const id = v.number({ int: true, min: 1 }).parse(req.params.id, "params.id");
  return { status: 200, body: userService.get(id) };
};
const listUsers: Handler<{}, unknown, Record<string, unknown>, UserDto[]> = async (req) => {
  const { page, limit } = ListUsersQuery.parse(req.query, "query");
  return { status: 200, body: userService.list(page, limit) };
};

// ─── 7. Central Error Handler (→ like error.middleware.ts) ────────

function toErrorResponse(err: unknown, correlationId: string): Res<{ error: string; issues?: Issue[]; correlationId: string }> {
  if (err instanceof ValidationError) return { status: 400, body: { error: "ValidationError", issues: err.issues, correlationId } };
  if (err instanceof AppError) return { status: err.statusCode, body: { error: err.message, correlationId } };
  return { status: 500, body: { error: "Internal Server Error", correlationId } }; // never leak internals
}

// ─── 8. A Tiny Typed Router ───────────────────────────────────────

type AnyHandler = Handler<any, any, any, unknown>;
const routes: Array<{ method: Req["method"]; pattern: RegExp; keys: string[]; handler: AnyHandler }> = [];
function route(method: Req["method"], path: string, handler: AnyHandler) {
  const keys: string[] = [];
  const pattern = new RegExp("^" + path.replace(/:(\w+)/g, (_, k: string) => (keys.push(k), "([^/]+)")) + "$");
  routes.push({ method, pattern, keys, handler });
}
route("POST", "/api/v1/users", createUser);
route("GET", "/api/v1/users", listUsers);
route("GET", "/api/v1/users/:id", getUser);

let requestCounter = 0;
async function handle(method: Req["method"], url: string, body?: unknown): Promise<Res> {
  const [path, qs = ""] = url.split("?");
  const correlationId = `req-${++requestCounter}`;
  for (const r of routes) {
    const m = r.method === method ? r.pattern.exec(path!) : null;
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]!]));
    const query = Object.fromEntries(new URLSearchParams(qs));
    try {
      return await r.handler({ method, path: path!, params, body, query, correlationId });
    } catch (err) {
      return toErrorResponse(err, correlationId);
    }
  }
  return { status: 404, body: { error: `Cannot ${method} ${path}` } };
}

// ─── 9. Typed Environment Config (→ like config/index.ts) ─────────

const EnvSchema = v.object({
  PORT: v.number({ int: true, min: 1 }),
  NODE_ENV: v.enum(["development", "test", "production"] as const),
  DB_URL: v.string({ min: 1 }),
});
function loadEnv(raw: NodeJS.ProcessEnv) {
  return EnvSchema.parse(raw, "env"); // crash EARLY at startup on bad config
}
const env = loadEnv({ PORT: "3000", NODE_ENV: "development", DB_URL: "postgres://localhost/app" });
console.log(env.PORT + 1, env.NODE_ENV); // Output: 3001 development  (PORT is a number!)

// ─── 10. Simulated Requests ───────────────────────────────────────

async function demo() {
  const show = (r: Res) => console.log(r.status, JSON.stringify(r.body));
  show(await handle("POST", "/api/v1/users", { email: "asha@dev.io", name: "Asha", role: "admin" }));
  // Output: 201 {"id":1,"email":"asha@dev.io","name":"Asha","role":"admin"}
  show(await handle("POST", "/api/v1/users", { email: "not-an-email", name: "A" }));
  // Output: 400 {"error":"ValidationError","issues":[{"path":"body.email","message":"must be an email"},{"path":"body.name","message":"must have ≥ 2 chars"}],"correlationId":"req-2"}
  show(await handle("POST", "/api/v1/users", { email: "asha@dev.io", name: "Asha 2" }));
  // Output: 409 {"error":"Email already registered","correlationId":"req-3"}
  show(await handle("GET", "/api/v1/users/1"));
  // Output: 200 {"id":1,"email":"asha@dev.io","name":"Asha","role":"admin"}
  show(await handle("GET", "/api/v1/users/99"));
  // Output: 404 {"error":"User not found","correlationId":"req-5"}
  show(await handle("GET", "/api/v1/users?page=1&limit=5"));
  // Output: 200 [{"id":1,"email":"asha@dev.io","name":"Asha","role":"admin"}]
  show(await handle("DELETE", "/api/v1/users/1"));
  // Output: 404 {"error":"Cannot DELETE /api/v1/users/1"}
}
demo();

export {};
