/*
 * ============================================================
 *  CH 04 - Constructor Functions, `new` & instanceof
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Before ES6 classes, "classes" were built with CONSTRUCTOR FUNCTIONS
 *  (capitalised by convention) + the `new` operator. Classes are still
 *  built on exactly this mechanism.
 *
 *  WHAT `new Fn(args)` DOES — 4 STEPS:
 *   1. Create a new empty object
 *   2. Set its [[Prototype]] to Fn.prototype
 *   3. Call Fn with `this` = the new object
 *   4. Return the new object — UNLESS Fn explicitly returns an OBJECT
 *      (returning a primitive is ignored)
 *
 *  INHERITANCE THE ES5 WAY:
 *   function Child(...) { Parent.call(this, ...); }        // own props
 *   Child.prototype = Object.create(Parent.prototype);    // methods
 *   Child.prototype.constructor = Child;                  // repair link
 *
 *  `instanceof`:
 *   obj instanceof Fn  ⇔  Fn.prototype appears anywhere in obj's chain
 *
 *  KEY POINTS:
 *  -----------
 *  - Forgetting `new` → `this` is undefined (strict) or globalThis.
 *  - new.target tells you whether the function was called with new.
 *  - Arrow functions cannot be used as constructors (no prototype).
 * ============================================================
 */

"use strict";

// ─── 1. A CONSTRUCTOR FUNCTION ───────────────────────────────

function User(name, email) {
  this.name = name;   // instance (own) data
  this.email = email;
}
// Shared methods live on the prototype
User.prototype.describe = function () {
  return `${this.name} <${this.email}>`;
};

const u1 = new User("Ana", "ana@x.com");
const u2 = new User("Ben", "ben@x.com");
console.log(u1.describe());                         // Output: Ana <ana@x.com>
console.log(u1.describe === u2.describe);           // Output: true (shared)
console.log(Object.getPrototypeOf(u1) === User.prototype); // Output: true
console.log(User.prototype.constructor === User);   // Output: true

// ─── 2. RE-IMPLEMENTING `new` ────────────────────────────────

function myNew(Constructor, ...args) {
  const obj = Object.create(Constructor.prototype);    // steps 1 + 2
  const result = Constructor.apply(obj, args);         // step 3
  return result !== null && (typeof result === "object" || typeof result === "function")
    ? result                                           // step 4 (explicit object)
    : obj;
}
const u3 = myNew(User, "Cy", "cy@x.com");
console.log(u3.describe(), u3 instanceof User); // Output: Cy <cy@x.com> true

// ─── 3. RETURN VALUE RULES ───────────────────────────────────

function ReturnsPrimitive() {
  this.a = 1;
  return 42; // ignored
}
function ReturnsObject() {
  this.a = 1;
  return { hijacked: true }; // replaces the new object
}
console.log(new ReturnsPrimitive()); // Output: ReturnsPrimitive { a: 1 }
console.log(new ReturnsObject());    // Output: { hijacked: true }

// ─── 4. FORGETTING `new` & new.target ────────────────────────

function Strict(name) {
  if (!new.target) return new Strict(name); // self-healing constructor
  this.name = name;
}
console.log(Strict("auto").name); // Output: auto

try {
  User("NoNew", "x");             // `this` is undefined in strict mode
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError
}

// ─── 5. ES5 INHERITANCE ──────────────────────────────────────

function Admin(name, email, permissions) {
  User.call(this, name, email);   // "super(...)": borrow parent's init
  this.permissions = permissions;
}
Admin.prototype = Object.create(User.prototype);
Admin.prototype.constructor = Admin;
Admin.prototype.describe = function () {
  // "super.describe()"
  return User.prototype.describe.call(this) + ` [${this.permissions.join(",")}]`;
};

const admin = new Admin("Dee", "dee@x.com", ["read", "write"]);
console.log(admin.describe()); // Output: Dee <dee@x.com> [read,write]
console.log(admin instanceof Admin, admin instanceof User, admin instanceof Object);
// Output: true true true

// ─── 6. instanceof INTERNALS ─────────────────────────────────

function myInstanceOf(obj, Ctor) {
  if (obj === null || (typeof obj !== "object" && typeof obj !== "function")) return false;
  let proto = Object.getPrototypeOf(obj);
  while (proto) {
    if (proto === Ctor.prototype) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}
console.log(myInstanceOf(admin, User), myInstanceOf({}, User)); // Output: true false
console.log(myInstanceOf(5, Number), 5 instanceof Number);      // Output: false false

// instanceof can be fooled by changing prototypes
const fake = Object.create(User.prototype);
console.log(fake instanceof User); // Output: true (never ran the constructor!)

// ─── 7. STATIC MEMBERS ───────────────────────────────────────

User.fromJSON = function (json) {
  const { name, email } = JSON.parse(json);
  return new User(name, email);
};
console.log(User.fromJSON('{"name":"Eve","email":"e@x.com"}').describe()); // Output: Eve <e@x.com>

// ─── 8. ARROW FUNCTIONS ARE NOT CONSTRUCTORS ─────────────────

const ArrowCtor = () => {};
try {
  new ArrowCtor();
} catch (e) {
  console.log(e.message); // Output: ArrowCtor is not a constructor
}
console.log(ArrowCtor.prototype); // Output: undefined

// ─── 9. FACTORY FUNCTION ALTERNATIVE (no `new`, no `this`) ───

function createUser(name) {
  let loginCount = 0; // truly private via closure
  return {
    name,
    login() {
      loginCount++;
      return `${name} logged in ${loginCount}x`;
    },
  };
}
const fu = createUser("Fin");
fu.login();
console.log(fu.login());        // Output: Fin logged in 2x
console.log(fu.loginCount);     // Output: undefined
