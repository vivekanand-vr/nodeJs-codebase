/**
 * A simulated network: `http.createServer` registers a handler, `listen` a port, and requests
 * (from `fetch`, `http.get` or the site's request panel) are handed to it in memory.
 */
import { Buffer } from "./buffer.ts";
import { EventEmitter } from "./events.ts";
import type { Loop } from "./loop.ts";
import type { createStreams } from "./stream.ts";

export interface SimRequest {
  method: string;
  path: string;
  headers?: Record<string, string>;
  body?: string;
}
export interface SimResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export const STATUS_CODES: Record<number, string> = {
  100: "Continue", 200: "OK", 201: "Created", 202: "Accepted", 204: "No Content", 206: "Partial Content",
  301: "Moved Permanently", 302: "Found", 304: "Not Modified", 307: "Temporary Redirect", 308: "Permanent Redirect",
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed",
  408: "Request Timeout", 409: "Conflict", 410: "Gone", 413: "Payload Too Large", 415: "Unsupported Media Type",
  422: "Unprocessable Entity", 429: "Too Many Requests", 500: "Internal Server Error", 501: "Not Implemented",
  502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout",
}; // prettier-ignore

export function createHttp(loop: Loop, stream: ReturnType<typeof createStreams>) {
  const servers = new Map<number, Server>();
  let nextPort = 49152;

  class IncomingMessage extends stream.Readable {
    method = "GET";
    url = "/";
    httpVersion = "1.1";
    headers: Record<string, string> = {};
    statusCode = 200;
    statusMessage = "";
    socket = { remoteAddress: "127.0.0.1" };
    constructor(body: string) {
      let sent = false;
      super({
        read: () => {
          if (sent) return;
          sent = true;
          loop.io(() => {
            if (body) this.push(Buffer.from(body));
            this.push(null);
          });
        },
      });
    }
  }

  class ServerResponse extends stream.Writable {
    statusCode = 200;
    statusMessage = "";
    headersSent = false;
    private _headers = new Map<string, [string, unknown]>();
    private _chunks: Buffer[] = [];
    constructor(onDone: (r: SimResponse) => void) {
      super({
        write: (chunk: Buffer, _enc, cb) => {
          this.headersSent = true;
          this._chunks.push(Buffer.from(chunk as Uint8Array));
          cb();
        },
        final: (cb) => {
          this.headersSent = true;
          const headers: Record<string, string> = {};
          for (const [key, [, value]] of this._headers) headers[key] = Array.isArray(value) ? value.join(", ") : String(value); // prettier-ignore
          onDone({ status: this.statusCode, headers, body: Buffer.concat(this._chunks).toString() });
          cb();
        },
      });
    }
    setHeader(name: string, value: unknown) {
      if (this.headersSent) {
        throw Object.assign(new Error("Cannot set headers after they are sent to the client"), { code: "ERR_HTTP_HEADERS_SENT" }); // prettier-ignore
      }
      this._headers.set(name.toLowerCase(), [name, value]);
      return this;
    }
    getHeader(name: string) {
      return this._headers.get(name.toLowerCase())?.[1];
    }
    removeHeader(name: string) {
      this._headers.delete(name.toLowerCase());
    }
    hasHeader(name: string) {
      return this._headers.has(name.toLowerCase());
    }
    writeHead(status: number, message?: unknown, headers?: unknown) {
      this.statusCode = status;
      if (typeof message === "string") this.statusMessage = message;
      const extra = (typeof message === "object" ? message : headers) as Record<string, unknown> | undefined;
      for (const [k, v] of Object.entries(extra ?? {})) this.setHeader(k, v);
      this.headersSent = true;
      return this;
    }
    override end(chunk?: unknown, encoding?: never, cb?: never) {
      if (this.writableEnded) return this;
      this.headersSent = true;
      return super.end(chunk, encoding, cb);
    }
  }

  class Server extends EventEmitter {
    listening = false;
    private port = 0;
    constructor(handler?: (req: IncomingMessage, res: ServerResponse) => void) {
      super();
      if (handler) this.on("request", handler as never);
    }
    listen(...args: unknown[]) {
      const cb = args.find((a) => typeof a === "function") as (() => void) | undefined;
      const first = args[0];
      const asked = Number(typeof first === "object" && first ? (first as { port?: number }).port : typeof first === "function" ? 0 : first); // prettier-ignore
      const port = asked || nextPort++;
      if (servers.has(port)) {
        const err = Object.assign(new Error(`listen EADDRINUSE: address already in use :::${port}`), { code: "EADDRINUSE", port }); // prettier-ignore
        loop.nextTick(() => this.emit("error", err));
        return this;
      }
      this.port = port;
      this.listening = true;
      servers.set(port, this);
      loop.io(() => {
        this.emit("listening");
        cb?.();
      });
      return this;
    }
    address() {
      return this.listening ? { address: "::", family: "IPv6", port: this.port } : null;
    }
    close(cb?: (e?: Error) => void) {
      const was = this.listening;
      this.listening = false;
      if (servers.get(this.port) === this) servers.delete(this.port);
      loop.io(() => {
        cb?.(was ? undefined : Object.assign(new Error("Server is not running."), { code: "ERR_SERVER_NOT_RUNNING" }));
        if (was) this.emit("close");
      });
      return this;
    }
    closeAllConnections() {}
    setTimeout() {
      return this;
    }
  }

  /** Hand one request to the server on `port` (or the only one listening). */
  function dispatch(request: SimRequest, port?: number): Promise<SimResponse> {
    const server = port ? servers.get(port) : [...servers.values()].at(-1);
    if (!server) {
      return Promise.reject(Object.assign(new Error(`connect ECONNREFUSED 127.0.0.1:${port ?? 0}`), { code: "ECONNREFUSED" })); // prettier-ignore
    }
    return new Promise((resolve) => {
      const req = new IncomingMessage(request.body ?? "");
      req.method = request.method.toUpperCase();
      req.url = request.path.startsWith("/") ? request.path : `/${request.path}`;
      req.headers = { host: `localhost:${server.address()?.port}` };
      for (const [k, v] of Object.entries(request.headers ?? {})) req.headers[k.toLowerCase()] = v;
      if (request.body) req.headers["content-length"] = String(Buffer.byteLength(request.body));
      const res = new ServerResponse(resolve);
      loop.io(() => server.emit("request", req, res));
    });
  }

  const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:(\d+))?(\/.*)?$/;

  /** `fetch` for the simulated servers; anything else goes to the real network. */
  function createFetch(real: typeof fetch) {
    return async (input: unknown, init: RequestInit = {}) => {
      const url = String((input as Request).url ?? input);
      const local = LOCAL.exec(url);
      if (!local) return real(input as RequestInfo, init);
      const headers: Record<string, string> = {};
      new Headers(init.headers).forEach((v, k) => (headers[k] = v));
      const body = init.body == null ? undefined : String(init.body);
      if (body !== undefined && !headers["content-type"]) headers["content-type"] = "text/plain;charset=UTF-8";
      let out: SimResponse;
      try {
        out = await dispatch({ method: init.method ?? "GET", path: local[4] ?? "/", headers, body }, Number(local[3] ?? 80)); // prettier-ignore
      } catch (cause) {
        throw new TypeError("fetch failed", { cause });
      }
      const empty = [101, 204, 205, 304].includes(out.status);
      return new Response(empty ? null : out.body, { status: out.status, headers: out.headers });
    };
  }

  /** `http.request` / `http.get` against a simulated server. */
  function request(input: unknown, options?: unknown, cb?: unknown) {
    const callback = [options, cb].find((a) => typeof a === "function") as ((res: IncomingMessage) => void) | undefined;
    const o = (typeof input === "object" ? input : typeof options === "object" ? options : {}) as { method?: string; path?: string; port?: number; headers?: Record<string, string> }; // prettier-ignore
    const url = typeof input === "string" || input instanceof URL ? LOCAL.exec(String(input)) : null;
    const chunks: Buffer[] = [];
    const client = new stream.Writable({
      write(chunk: Buffer, _e, done) {
        chunks.push(Buffer.from(chunk as Uint8Array));
        done();
      },
      final(done) {
        dispatch(
          { method: o.method ?? "GET", path: url?.[4] ?? o.path ?? "/", headers: o.headers, body: Buffer.concat(chunks).toString() }, // prettier-ignore
          Number(url?.[3] ?? o.port ?? 80),
        ).then(
          (r) => {
            const res = new IncomingMessage(r.body);
            res.statusCode = r.status;
            res.statusMessage = STATUS_CODES[r.status] ?? "";
            res.headers = r.headers;
            loop.io(() => (callback?.(res), client.emit("response", res)));
          },
          (e) => client.destroy(e),
        );
        done();
      },
    });
    return client;
  }

  return {
    module: {
      createServer: (options: unknown, handler?: unknown) =>
        new Server((typeof options === "function" ? options : handler) as never),
      Server,
      IncomingMessage,
      ServerResponse,
      STATUS_CODES,
      request,
      get(input: unknown, options?: unknown, cb?: unknown) {
        const client = request(input, options, cb);
        client.end();
        return client;
      },
    },
    dispatch,
    createFetch,
    hasServer: () => servers.size > 0,
  };
}
