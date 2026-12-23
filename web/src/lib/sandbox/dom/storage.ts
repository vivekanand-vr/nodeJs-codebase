/**
 * In-memory stand-ins for the storage a sandboxed page can't reach: its origin is opaque, so the
 * browser refuses localStorage, sessionStorage, cookies and IndexedDB. Each run starts empty.
 */
import { IDBFactory as FakeFactory, IDBKeyRange as FakeKeyRange } from "fake-indexeddb";

const QUOTA = 5 * 1024 * 1024;

export function createStorage(): Storage {
  const items = new Map<string, string>();
  const api = {
    getItem: (key: string) => items.get(String(key)) ?? null,
    setItem(key: string, value: unknown) {
      const text = String(value);
      let size = String(key).length + text.length;
      for (const [k, v] of items) if (k !== String(key)) size += k.length + v.length;
      if (size > QUOTA) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      items.set(String(key), text);
    },
    removeItem: (key: string) => void items.delete(String(key)),
    clear: () => items.clear(),
    key: (index: number) => [...items.keys()][index] ?? null,
  };
  // `localStorage.theme = "dark"`, `"theme" in localStorage` and Object.keys(localStorage) work too
  return new Proxy(api as unknown as Storage, {
    get: (_t, key) =>
      key === "length" ? items.size : key in api ? api[key as keyof typeof api] : items.get(String(key)),
    set: (_t, key, value) => (api.setItem(String(key), value), true),
    has: (_t, key) => key in api || items.has(String(key)),
    deleteProperty: (_t, key) => (items.delete(String(key)), true),
    ownKeys: () => [...items.keys()],
    getOwnPropertyDescriptor: (_t, key) =>
      items.has(String(key))
        ? { value: items.get(String(key)), enumerable: true, configurable: true, writable: true }
        : undefined,
  });
}

/** `document.cookie`: assigning sets one cookie, reading lists the visible ones. */
export function createCookieJar() {
  const jar = new Map<string, { value: string; expires: number }>();
  return {
    get() {
      const now = Date.now();
      return [...jar]
        .filter(([, c]) => c.expires > now)
        .map(([name, c]) => `${name}=${c.value}`)
        .join("; ");
    },
    set(line: string) {
      const [pair, ...attributes] = String(line).split(";");
      const eq = pair.indexOf("=");
      const name = eq < 0 ? "" : pair.slice(0, eq).trim();
      let expires = Infinity;
      let maxAge: number | null = null;
      for (const attribute of attributes) {
        const [key, value = ""] = attribute.split("=").map((s) => s.trim());
        if (/^httponly$/i.test(key)) return; // scripts can't create HttpOnly cookies
        if (/^expires$/i.test(key) && !Number.isNaN(Date.parse(value))) expires = Date.parse(value);
        if (/^max-age$/i.test(key) && /^-?\d+$/.test(value)) maxAge = Number(value);
      }
      if (maxAge !== null) expires = Date.now() + maxAge * 1000;
      jar.set(name, { value: pair.slice(eq + 1).trim(), expires });
    },
  };
}

export function installStorage(win: Window) {
  const define = (target: object, name: string, descriptor: PropertyDescriptor) =>
    Object.defineProperty(target, name, { configurable: true, enumerable: true, ...descriptor });
  define(win, "localStorage", { value: createStorage() });
  define(win, "sessionStorage", { value: createStorage() });
  define(win, "indexedDB", { value: new FakeFactory() });
  define(win, "IDBKeyRange", { value: FakeKeyRange });
  define(win.document, "cookie", createCookieJar());
}
