/*
 * ============================================================
 *  CH 15 - TypeScript with React: Typing Components & Hooks
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ┌───────────────────────────┬────────────────────────────────────────────────┐
 *  │ What                      │ How to type it                                 │
 *  ├───────────────────────────┼────────────────────────────────────────────────┤
 *  │ Props                     │ type Props = { title: string; onClose?: () => void } │
 *  │ children                  │ children: React.ReactNode                      │
 *  │ Extend native element     │ React.ComponentProps<"button"> / <typeof Comp> │
 *  │ useState                  │ inferred; useState<User | null>(null)          │
 *  │ useRef (DOM)              │ useRef<HTMLInputElement>(null)                 │
 *  │ useReducer                │ discriminated-union actions                    │
 *  │ Events                    │ React.ChangeEvent<HTMLInputElement>,           │
 *  │                           │ React.FormEvent<HTMLFormElement>, MouseEvent   │
 *  │ Context                   │ createContext<T | null>(null) + custom hook    │
 *  │ Generic component         │ function List<T>(props: ListProps<T>)          │
 *  │ Polymorphic "as" prop     │ <C extends React.ElementType>                  │
 *  └───────────────────────────┴────────────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Prefer plain functions with typed props over React.FC (no implicit
 *    children, works with generics).
 *  - Model mutually-exclusive props/state with DISCRIMINATED UNIONS
 *    (Module_10 CH 03) → impossible states become compile errors.
 *  - `satisfies` for config objects, `as const` for literal tuples.
 *  - React 19: ref is a normal prop for function components (no forwardRef).
 *
 *  Type-check:  tsc --noEmit --strict --jsx react-jsx CH\ 15-typescriptWithReact.tsx
 *  (needs @types/react). In the platform this lesson renders in a sandbox.
 * ============================================================
 */

import {
  createContext,
  useContext,
  useReducer,
  useRef,
  useState,
  type ComponentProps,
  type ElementType,
  type ReactNode,
  type ChangeEvent,
  type FormEvent,
} from "react";

// Compile-time assertions (same helpers as Module_10)
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

// ─── 1. PROPS, CHILDREN & DEFAULTS ───────────────────────────

type CardProps = {
  title: string;
  subtitle?: string;
  variant?: "neon" | "plain";
  children: ReactNode;
};

export function Card({ title, subtitle, variant = "plain", children }: CardProps) {
  return (
    <section className={`card card--${variant}`}>
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
      {children}
    </section>
  );
}
// <Card title="Hi" variant="glow" />   ❌ '"glow"' not assignable; children missing

// ─── 2. EXTENDING NATIVE ELEMENTS ────────────────────────────

type ButtonProps = ComponentProps<"button"> & {
  loading?: boolean;
  intent?: "primary" | "danger";
};

export function Button({ loading = false, intent = "primary", children, disabled, ...rest }: ButtonProps) {
  return (
    <button {...rest} data-intent={intent} disabled={disabled || loading} aria-busy={loading}>
      {loading ? "Loading…" : children}
    </button>
  );
}
// <Button onClick={(e) => e.currentTarget} type="submit">  ← all native props + types for free

// ─── 3. DISCRIMINATED-UNION PROPS ────────────────────────────

type AlertProps =
  | { kind: "info"; message: string }
  | { kind: "error"; message: string; retry: () => void }; // retry REQUIRED only for errors

export function Alert(props: AlertProps) {
  if (props.kind === "error") {
    return (
      <div role="alert">
        {props.message} <button onClick={props.retry}>Retry</button>
      </div>
    );
  }
  return <div role="status">{props.message}</div>;
}
// <Alert kind="error" message="x" />   ❌ Property 'retry' is missing

// ─── 4. STATE, REFS & EVENTS ─────────────────────────────────

type User = { id: number; name: string; email: string };

export function SignupForm({ onSubmit }: { onSubmit: (u: Omit<User, "id">) => Promise<void> }) {
  const [form, setForm] = useState({ name: "", email: "" }); // inferred: { name: string; email: string }
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.name) {
      setError("Name is required");
      nameRef.current?.focus(); // ref may be null → optional chaining
      return;
    }
    await onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <input ref={nameRef} name="name" value={form.name} onChange={handleChange} aria-invalid={!!error} />
      <input name="email" type="email" value={form.email} onChange={handleChange} />
      {error && <p role="alert">{error}</p>}
      <Button type="submit">Sign up</Button>
    </form>
  );
}

// ─── 5. useReducer WITH TYPED ACTIONS ────────────────────────

type FetchState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: string };

type FetchAction<T> = { type: "start" } | { type: "resolve"; data: T } | { type: "reject"; error: string };

export function fetchReducer<T>(state: FetchState<T>, action: FetchAction<T>): FetchState<T> {
  switch (action.type) {
    case "start":
      return { status: "loading" };
    case "resolve":
      return { status: "success", data: action.data };
    case "reject":
      return { status: "error", error: action.error };
    default: {
      const _exhaustive: never = action; // adding a new action type without handling it = compile error
      return state;
    }
  }
}

export function UserList() {
  const [state, dispatch] = useReducer(fetchReducer<User[]>, { status: "idle" });
  const load = () => {
    dispatch({ type: "start" });
    fetch("/api/users")
      .then((r) => r.json() as Promise<User[]>)
      .then((data) => dispatch({ type: "resolve", data }))
      .catch((e: unknown) => dispatch({ type: "reject", error: e instanceof Error ? e.message : String(e) }));
  };
  if (state.status === "success") return <ul>{state.data.map((u) => <li key={u.id}>{u.name}</li>)}</ul>; // data only exists here
  if (state.status === "error") return <Alert kind="error" message={state.error} retry={load} />;
  return <Button loading={state.status === "loading"} onClick={load}>Load users</Button>;
}

// ─── 6. TYPED CONTEXT WITH A SAFE HOOK ───────────────────────

type Theme = "dark" | "light";
type ThemeContextValue = { theme: Theme; toggle: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const toggle = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx; // narrowed: never null for callers
}

// ─── 7. GENERIC COMPONENTS ───────────────────────────────────

type ListProps<T> = {
  items: readonly T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  onSelect?: (item: T) => void;
};

export function List<T>({ items, getKey, renderItem, onSelect }: ListProps<T>) {
  return (
    <ul>
      {items.map((item) => (
        <li key={getKey(item)} onClick={() => onSelect?.(item)}>
          {renderItem(item)}
        </li>
      ))}
    </ul>
  );
}

const users: User[] = [{ id: 1, name: "Ana", email: "ana@example.com" }];
export const listExample = (
  <List
    items={users}
    getKey={(u) => u.id}
    renderItem={(u) => <b>{u.name}</b>}
    onSelect={(u) => console.log(u.email)} // u is inferred as User
  />
);

// ─── 8. POLYMORPHIC "as" PROP ────────────────────────────────

type TextProps<C extends ElementType> = { as?: C; children: ReactNode } & Omit<ComponentProps<C>, "as" | "children">;

export function Text<C extends ElementType = "span">({ as, children, ...rest }: TextProps<C>) {
  const Component: ElementType = as ?? "span";
  return <Component {...rest}>{children}</Component>;
}
export const linkText = (
  <Text as="a" href="/docs">
    Docs
  </Text>
); // href allowed because as="a"
// <Text as="button" href="/x">  ❌ 'href' does not exist on button props

// ─── 9. TYPE-LEVEL CHECKS ────────────────────────────────────

type ButtonOnClick = NonNullable<ButtonProps["onClick"]>;
type FirstParam = Parameters<ButtonOnClick>[0];
export type Checks = [
  Expect<Equal<FirstParam["currentTarget"], EventTarget & HTMLButtonElement>>,
  Expect<Equal<Extract<FetchState<number>, { status: "success" }>["data"], number>>,
  Expect<Equal<Parameters<typeof useTheme>, []>>,
];

// Runtime sanity check of the pure reducer
let s: FetchState<string[]> = { status: "idle" };
s = fetchReducer(s, { type: "start" });
s = fetchReducer(s, { type: "resolve", data: ["a", "b"] });
console.log(s); // Output: { status: 'success', data: [ 'a', 'b' ] }
