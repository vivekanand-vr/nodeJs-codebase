/** A small Express: routers, path parameters, middleware, JSON bodies and error handlers. */
import type { createHttp } from "./http.ts";
import { STATUS_CODES } from "./http.ts";

type Next = (error?: unknown) => void;
// the request and response are plain Node objects with Express's helpers added
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Handler = (...args: Any[]) => unknown;

interface Layer {
  method: string | null;
  pattern: RegExp;
  keys: string[];
  /** `use` mounts strip their prefix from req.url */
  mount: boolean;
  handler: Handler;
}

function compile(path: string, mount: boolean) {
  const keys: string[] = [];
  const body = path
    .replace(/\/+$/, "")
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/:(\w+)/g, (_, key) => (keys.push(key), "([^/]+)"))
    .replace(/\*\w*/g, ".*");
  return { keys, pattern: new RegExp(`^${body}${mount ? "(?=/|$)" : "/?$"}`, "i") };
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "all"] as const;

function send(res: Any, body: unknown) {
  if (body === undefined) return res.end();
  if (body !== null && typeof body === "object" && !(body instanceof Uint8Array)) return res.json(body);
  if (!res.getHeader("content-type")) {
    res.setHeader("Content-Type", body instanceof Uint8Array ? "application/octet-stream" : "text/html; charset=utf-8");
  }
  res.end(body instanceof Uint8Array ? body : String(body));
  return res;
}

function decorate(req: Any, res: Any) {
  if (res.json) return;
  const url = new URL(req.url, "http://localhost");
  req.path = url.pathname;
  req.originalUrl = req.url;
  req.query = Object.fromEntries(url.searchParams);
  req.params = {};
  req.get = req.header = (name: string) => req.headers[name.toLowerCase()];
  req.ip = "127.0.0.1";
  res.locals = {};
  res.status = (code: number) => ((res.statusCode = code), res);
  res.set = res.header = (name: Any, value?: unknown) => {
    if (typeof name === "object") for (const [k, v] of Object.entries(name)) res.setHeader(k, v);
    else res.setHeader(name, value);
    return res;
  };
  res.type = (type: string) => res.set("Content-Type", type.includes("/") ? type : type === "json" ? "application/json" : `text/${type}`); // prettier-ignore
  res.json = (value: unknown) => {
    if (!res.getHeader("content-type")) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(value));
    return res;
  };
  res.send = (body: unknown) => (send(res, body), res);
  res.sendStatus = (code: number) =>
    res
      .status(code)
      .type("plain")
      .send(STATUS_CODES[code] ?? String(code));
  res.redirect = (location: string) => (res.status(302).set("Location", location), res.end(), res);
}

export function createExpress(http: ReturnType<typeof createHttp>) {
  function createRouter() {
    const stack: Layer[] = [];
    const router: Any = (req: Any, res: Any, out?: Next) => handle(req, res, out);

    const add = (method: string | null, path: string, handlers: Any[], mount: boolean) => {
      for (const handler of handlers.flat()) {
        if (typeof handler !== "function") throw new TypeError("argument handler must be a function");
        stack.push({ method, mount, handler, ...compile(path, mount) });
      }
    };
    router.use = (first: Any, ...rest: Any[]) => {
      if (typeof first === "string") add(null, first, rest, true);
      else add(null, "", [first, ...rest], true);
      return router;
    };
    for (const method of METHODS) {
      router[method] = (path: string, ...handlers: Any[]) => {
        add(method === "all" ? null : method.toUpperCase(), path, handlers, false);
        return router;
      };
    }
    router.route = (path: string) => {
      const chain: Any = {};
      for (const method of METHODS) chain[method] = (...h: Any[]) => (router[method](path, ...h), chain);
      return chain;
    };

    function handle(req: Any, res: Any, out?: Next) {
      decorate(req, res);
      let index = 0;
      const base = { url: req.url, baseUrl: req.baseUrl ?? "", params: req.params };
      const next: Next = (error) => {
        Object.assign(req, base);
        const layer = stack[index++];
        if (!layer) {
          if (out) return out(error);
          return finalHandler(req, res, error);
        }
        const path = req.url.split("?")[0];
        const match = layer.pattern.exec(path);
        const isErrorHandler = layer.handler.length === 4;
        const method = req.method === "HEAD" && layer.method === "GET" ? "HEAD" : layer.method;
        if (!match || (method && method !== req.method) || isErrorHandler !== (error !== undefined && error !== null)) {
          return next(error);
        }
        req.params = { ...base.params };
        layer.keys.forEach((key, i) => (req.params[key] = decodeURIComponent(match[i + 1])));
        if (layer.mount && match[0]) {
          req.baseUrl = base.baseUrl + match[0];
          req.url = req.url.slice(match[0].length) || "/";
          if (!req.url.startsWith("/")) req.url = `/${req.url}`;
          req.path = req.url.split("?")[0];
        }
        try {
          const result = isErrorHandler ? layer.handler(error, req, res, next) : layer.handler(req, res, next);
          // Express 5 forwards rejected promises to the error handlers
          if (result && typeof (result as PromiseLike<unknown>).then === "function") (result as Promise<unknown>).then(undefined, (e) => next(e ?? new Error("Rejected"))); // prettier-ignore
        } catch (e) {
          next(e);
        }
      };
      next();
    }
    return router;
  }

  function finalHandler(req: Any, res: Any, error: unknown) {
    if (res.writableEnded) return;
    const status = error ? ((error as Any).status ?? (error as Any).statusCode ?? 500) : 404;
    if (error && status >= 500) console.error((error as Error).stack ?? String(error));
    res.status(status).type("plain").send(error ? (STATUS_CODES[status] ?? "Error") : `Cannot ${req.method} ${req.originalUrl}`); // prettier-ignore
  }

  const express: Any = () => {
    const app: Any = createRouter();
    const settings = new Map<string, unknown>();
    const get = app.get;
    app.get = (path: string, ...handlers: Any[]) => (handlers.length ? get(path, ...handlers) : settings.get(path));
    app.set = (key: string, value: unknown) => (settings.set(key, value), app);
    app.disable = (key: string) => app.set(key, false);
    app.enable = (key: string) => app.set(key, true);
    app.locals = {};
    app.listen = (...args: unknown[]) => http.module.createServer(app).listen(...args);
    return app;
  };
  express.Router = createRouter;

  const parser = (type: RegExp, parse: (text: string) => unknown) => () => (req: Any, res: Any, next: Next) => {
    if (!type.test(req.headers["content-type"] ?? "")) return next();
    let text = "";
    req.on("data", (chunk: unknown) => (text += String(chunk)));
    req.on("end", () => {
      try {
        req.body = text ? parse(text) : {};
        next();
      } catch (e) {
        next(Object.assign(e as Error, { status: 400 }));
      }
    });
  };
  express.json = parser(/^application\/([\w.+-]*\+)?json/i, (t) => JSON.parse(t));
  express.urlencoded = parser(/^application\/x-www-form-urlencoded/i, (t) =>
    Object.fromEntries(new URLSearchParams(t)),
  );
  express.text = parser(/^text\//i, (t) => t);
  express.static = () => (_req: Any, _res: Any, next: Next) => next();
  return express;
}
