/* ===================================================================
 * CH 09 — Decorators (TypeScript 5 / TC39 Standard Decorators)
 * ===================================================================
 *
 * WHAT IS A DECORATOR?
 *   A function applied with `@name` to a class or class member that can
 *   OBSERVE, REPLACE or WRAP it — a declarative way to add cross-cutting
 *   behaviour (logging, validation, caching, DI, routing, ORM metadata).
 *
 * TWO FLAVOURS — DON'T MIX THEM UP
 * ┌────────────────────────────┬────────────────────────────────────────┐
 * │ Standard (TS 5.0+, TC39)   │ Legacy "experimentalDecorators"        │
 * ├────────────────────────────┼────────────────────────────────────────┤
 * │ no flag needed             │ "experimentalDecorators": true         │
 * │ (value, context) signature │ (target, key, descriptor) signature    │
 * │ context.addInitializer     │ + emitDecoratorMetadata/reflect-metadata│
 * │ no parameter decorators    │ parameter decorators supported         │
 * │ the future of JS           │ used by NestJS, TypeORM, Angular (old) │
 * └────────────────────────────┴────────────────────────────────────────┘
 *   This chapter uses STANDARD decorators.
 *
 * DECORATOR KINDS & SIGNATURES (standard)
 * ┌──────────┬──────────────────────────────────────────┬────────────────────┐
 * │ Kind     │ Receives                                 │ May return         │
 * ├──────────┼──────────────────────────────────────────┼────────────────────┤
 * │ class    │ (ctor, ClassDecoratorContext)            │ a replacement class│
 * │ method   │ (method, ClassMethodDecoratorContext)    │ replacement method │
 * │ getter/  │ (fn, ClassGetter/SetterDecoratorContext) │ replacement fn     │
 * │ setter   │                                          │                    │
 * │ field    │ (undefined, ClassFieldDecoratorContext)  │ initializer mapper │
 * │ accessor │ ({get,set}, ClassAccessorDecoratorContext)│ {get,set,init}     │
 * └──────────┴──────────────────────────────────────────┴────────────────────┘
 *
 * IMPORTANT NOTES
 * 1. Decorators run ONCE, at class DEFINITION time (not per instance) —
 *    use context.addInitializer for per-instance setup.
 * 2. Multiple decorators compose bottom-up: @a @b m() → a(b(m)).
 * 3. Decorator FACTORIES (@retry(3)) are functions returning decorators.
 * =================================================================== */

// ─── 1. Method Decorator: Logging ─────────────────────────────────

function log<This, Args extends unknown[], Ret>(
  target: (this: This, ...args: Args) => Ret,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Ret>
) {
  const name = String(context.name);
  return function (this: This, ...args: Args): Ret {
    console.log(`→ ${name}(${args.join(", ")})`);
    const result = target.call(this, ...args);
    console.log(`← ${name} = ${String(result)}`);
    return result;
  };
}

class Calculator {
  @log
  add(a: number, b: number) {
    return a + b;
  }
}
new Calculator().add(2, 3);
// Output: → add(2, 3)
//         ← add = 5

// ─── 2. Decorator Factory: Retry ──────────────────────────────────

function retry(times: number) {
  return function <This, Args extends unknown[], Ret>(
    target: (this: This, ...args: Args) => Promise<Ret>,
    context: ClassMethodDecoratorContext
  ) {
    return async function (this: This, ...args: Args): Promise<Ret> {
      let lastError: unknown;
      for (let attempt = 1; attempt <= times; attempt++) {
        try {
          return await target.call(this, ...args);
        } catch (e) {
          lastError = e;
          console.log(`${String(context.name)} attempt ${attempt} failed`);
        }
      }
      throw lastError;
    };
  };
}

// ─── 3. Bound Methods via addInitializer ──────────────────────────

function bound<This, Args extends unknown[], Ret>(
  target: (this: This, ...args: Args) => Ret,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Ret>
) {
  context.addInitializer(function (this: This) {
    // runs for EACH new instance, before the constructor body
    (this as Record<string | symbol, unknown>)[context.name] = target.bind(this);
  });
}

class Button {
  constructor(private label: string) {}
  @bound
  onClick() {
    return `clicked ${this.label}`;
  }
}
const { onClick } = new Button("Save");
console.log(onClick()); // Output: clicked Save  (`this` survived extraction)

// ─── 4. Memoize (getter / method cache) ───────────────────────────

function memoize<This, Ret>(
  target: (this: This, arg: number) => Ret,
  _context: ClassMethodDecoratorContext
) {
  const cache = new WeakMap<object, Map<number, Ret>>();
  return function (this: This, arg: number): Ret {
    const perInstance = cache.get(this as object) ?? new Map<number, Ret>();
    cache.set(this as object, perInstance);
    if (!perInstance.has(arg)) perInstance.set(arg, target.call(this, arg));
    return perInstance.get(arg)!;
  };
}

class MathService {
  calls = 0;
  @memoize
  fib(n: number): number {
    this.calls++;
    return n < 2 ? n : this.fib(n - 1) + this.fib(n - 2);
  }
}
const ms = new MathService();
console.log(ms.fib(40), "computed in", ms.calls, "calls"); // Output: 102334155 computed in 41 calls

// ─── 5. Field Decorator: Default & Transform Values ───────────────

function trim<This>(_: undefined, _context: ClassFieldDecoratorContext<This, string>) {
  return (initial: string) => initial.trim(); // maps the initial value
}
function clampTo(min: number, max: number) {
  return <This>(_: undefined, _ctx: ClassFieldDecoratorContext<This, number>) =>
    (initial: number) => Math.min(Math.max(initial, min), max);
}
class Profile {
  @trim name = "   Neha   ";
  @clampTo(0, 120) age = 250;
}
const pr = new Profile();
console.log(`[${pr.name}]`, pr.age); // Output: [Neha] 120

// ─── 6. Auto-Accessor Decorator: Validation on Every Set ──────────

function positive<This>(
  target: ClassAccessorDecoratorTarget<This, number>,
  context: ClassAccessorDecoratorContext<This, number>
): ClassAccessorDecoratorResult<This, number> {
  return {
    set(value: number) {
      if (value <= 0) throw new RangeError(`${String(context.name)} must be positive, got ${value}`);
      target.set.call(this, value);
    },
    init(value: number) {
      if (value <= 0) throw new RangeError(`${String(context.name)} must be positive`);
      return value;
    },
  };
}
class Product {
  @positive accessor price = 100; // `accessor` creates a private backing field + get/set
}
const prod = new Product();
prod.price = 250;
try {
  prod.price = -5;
} catch (e) {
  console.log((e as Error).message); // Output: price must be positive, got -5
}
console.log(prod.price); // Output: 250

// ─── 7. Class Decorator: Registry / Metadata ──────────────────────

const controllers = new Map<string, Function>();
function controller(basePath: string) {
  return function <T extends abstract new (...args: any[]) => unknown>(target: T, context: ClassDecoratorContext<T>) {
    controllers.set(basePath, target);
    context.addInitializer(() => console.log(`registered ${String(context.name)} at ${basePath}`));
  };
}

@controller("/users")
class UserController {
  @retry(3)
  async fetchUser(id: string) {
    if (fetchAttempts++ < 2) throw new Error("db timeout"); // fail the first two calls
    return { id, name: "Asha" };
  }
}
let fetchAttempts = 0;
// Output: registered UserController at /users  (printed at class definition time)
console.log([...controllers.keys()]); // Output: [ '/users' ]

new UserController().fetchUser("u1").then((u) => console.log("got", u.name));
// Output: fetchUser attempt 1 failed / fetchUser attempt 2 failed / got Asha

// ─── 8. Class Decorator: Sealing — Mind the Timing! ───────────────

// ⚠️ A class decorator body runs BEFORE static fields are defined.
//    Calling Object.seal(target) directly here would make `static env = ...`
//    throw "Cannot define property env, object is not extensible".
//    context.addInitializer callbacks run AFTER the class is fully defined.
function sealed<T extends new (...args: any[]) => object>(target: T, context: ClassDecoratorContext<T>) {
  context.addInitializer(function () {
    Object.seal(target);
    Object.seal(target.prototype);
  });
}
@sealed
class Config {
  static env = "prod";
}
try {
  (Config as unknown as Record<string, unknown>).hacked = true; // TS output is strict mode → throws
} catch (e) {
  console.log((e as Error).constructor.name); // Output: TypeError
}
console.log("hacked" in Config, Config.env); // Output: false prod

export {};
