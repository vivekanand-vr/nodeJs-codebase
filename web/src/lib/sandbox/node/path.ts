/** `node:path`, POSIX flavour. */
export function createPath(cwd: () => string) {
  const normalizeParts = (parts: string[], absolute: boolean) => {
    const out: string[] = [];
    for (const p of parts) {
      if (!p || p === ".") continue;
      if (p === "..") {
        if (out.length && out[out.length - 1] !== "..") out.pop();
        else if (!absolute) out.push("..");
      } else out.push(p);
    }
    return out;
  };
  const check = (p: unknown) => {
    if (typeof p !== "string") {
      throw Object.assign(new TypeError(`The "path" argument must be of type string. Received ${typeof p}`), {
        code: "ERR_INVALID_ARG_TYPE",
      });
    }
    return p;
  };
  const normalize = (p: string) => {
    if (!check(p)) return ".";
    const absolute = p.startsWith("/");
    let out = normalizeParts(p.split("/"), absolute).join("/");
    if (!out && !absolute) out = ".";
    if (out && p.endsWith("/")) out += "/";
    return absolute ? `/${out}` : out;
  };
  const join = (...parts: string[]) => {
    const joined = parts.map(check).filter(Boolean).join("/");
    return joined ? normalize(joined) : ".";
  };
  const resolve = (...parts: string[]) => {
    let full = "";
    for (let i = parts.length - 1; i >= 0 && !full.startsWith("/"); i--) {
      if (check(parts[i])) full = full ? `${parts[i]}/${full}` : parts[i];
    }
    if (!full.startsWith("/")) full = full ? `${cwd()}/${full}` : cwd();
    return `/${normalizeParts(full.split("/"), true).join("/")}`;
  };
  const trim = (p: string) => check(p).replace(/(?!^)\/+$/, "");
  const basename = (p: string, ext?: string) => {
    const base = trim(p).split("/").pop() ?? "";
    return ext && base !== ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
  };
  const extname = (p: string) => {
    const base = basename(p);
    const i = base.lastIndexOf(".");
    return i > 0 && base !== ".." ? base.slice(i) : "";
  };
  const dirname = (p: string) => {
    const t = trim(p);
    const i = t.lastIndexOf("/");
    if (i < 0) return ".";
    return i === 0 ? "/" : t.slice(0, i);
  };
  const relative = (from: string, to: string) => {
    const a = resolve(from).split("/").filter(Boolean);
    const b = resolve(to).split("/").filter(Boolean);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => ".."), ...b.slice(i)].join("/");
  };
  const parse = (p: string) => {
    const base = basename(p);
    const ext = extname(p);
    const root = p.startsWith("/") ? "/" : "";
    const dir = p.includes("/") ? dirname(p) : "";
    return { root, dir, base, ext, name: ext ? base.slice(0, -ext.length) : base };
  };
  const format = (o: { root?: string; dir?: string; base?: string; name?: string; ext?: string }) => {
    const base = o.base ?? `${o.name ?? ""}${o.ext ? (o.ext.startsWith(".") ? o.ext : `.${o.ext}`) : ""}`;
    const dir = o.dir ?? o.root ?? "";
    return !dir ? base : dir === o.root ? `${dir}${base}` : `${dir}/${base}`;
  };
  const path = {
    sep: "/",
    delimiter: ":",
    join,
    resolve,
    normalize,
    basename,
    extname,
    dirname,
    relative,
    parse,
    format,
    isAbsolute: (p: string) => check(p).startsWith("/"),
    posix: null as unknown,
  };
  path.posix = path;
  return path;
}
