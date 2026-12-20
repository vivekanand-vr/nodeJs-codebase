/*
 * ============================================================
 *  CH 06 - Property Descriptors, freeze / seal / preventExtensions
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Every property has hidden ATTRIBUTES described by a "descriptor".
 *
 *  DATA DESCRIPTOR                 ACCESSOR DESCRIPTOR
 *   value        the value          get   getter function
 *   writable     can be changed?    set   setter function
 *   enumerable   shows in keys/for-in/JSON/spread?
 *   configurable can be deleted / have attributes changed?
 *
 *  DEFAULTS:
 *   - Normal assignment (obj.x = 1)        → all flags true
 *   - Object.defineProperty(obj, "x", {…}) → unspecified flags FALSE
 *
 *  LOCKING LEVELS (all SHALLOW!):
 *  ┌──────────────────────┬──────┬────────┬────────┬─────────────────┐
 *  │ Method               │ Add  │ Delete │ Change │ Check           │
 *  ├──────────────────────┼──────┼────────┼────────┼─────────────────┤
 *  │ preventExtensions    │  ✗   │   ✓    │   ✓    │ isExtensible    │
 *  │ seal                 │  ✗   │   ✗    │   ✓    │ isSealed        │
 *  │ freeze               │  ✗   │   ✗    │   ✗    │ isFrozen        │
 *  └──────────────────────┴──────┴────────┴────────┴─────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Violations fail SILENTLY in sloppy mode, throw TypeError in strict.
 *  - Nested objects are NOT frozen → write a deepFreeze for that.
 *  - Built-ins like Math.PI are non-writable, non-configurable.
 * ============================================================
 */

// ─── 1. READING DESCRIPTORS ──────────────────────────────────

const user = { name: "Om" };
console.log(Object.getOwnPropertyDescriptor(user, "name"));
// Output: { value: 'Om', writable: true, enumerable: true, configurable: true }

console.log(Object.getOwnPropertyDescriptor(Math, "PI"));
// Output: { value: 3.141592653589793, writable: false, enumerable: false, configurable: false }

// ─── 2. defineProperty DEFAULTS TO false ─────────────────────

const config = {};
Object.defineProperty(config, "apiKey", { value: "abc123" });
config.apiKey = "hacked";               // silently ignored (sloppy mode)
console.log(config.apiKey);             // Output: abc123
console.log(Object.keys(config));       // Output: [] (not enumerable)
console.log(JSON.stringify(config));    // Output: {}
console.log(delete config.apiKey);      // Output: false (not configurable)

// ─── 3. STRICT MODE THROWS ───────────────────────────────────

(function () {
  "use strict";
  try {
    config.apiKey = "nope";
  } catch (e) {
    console.log(e.constructor.name); // Output: TypeError
  }
})();

// ─── 4. HIDDEN (NON-ENUMERABLE) PROPERTIES ───────────────────

const entity = { id: 1 };
Object.defineProperty(entity, "_internal", {
  value: "meta",
  enumerable: false,
  writable: true,
  configurable: true,
});
console.log(entity);                                  // Output: { id: 1 }
console.log(entity._internal);                        // Output: meta
console.log(Object.getOwnPropertyNames(entity));      // Output: [ 'id', '_internal' ]

// ─── 5. ACCESSOR PROPERTIES ──────────────────────────────────

const person = { first: "Ada", last: "Lovelace" };
Object.defineProperty(person, "fullName", {
  get() {
    return `${this.first} ${this.last}`;
  },
  set(v) {
    [this.first, this.last] = v.split(" ");
  },
  enumerable: true,
});
person.fullName = "Grace Hopper";
console.log(person.first, person.fullName); // Output: Grace Grace Hopper

// ─── 6. defineProperties — SEVERAL AT ONCE ───────────────────

const point = Object.defineProperties({}, {
  x: { value: 1, enumerable: true },
  y: { value: 2, enumerable: true },
});
console.log(point, Object.isFrozen(point)); // Output: { x: 1, y: 2 } false

// ─── 7. preventExtensions ────────────────────────────────────

const pe = Object.preventExtensions({ a: 1 });
pe.b = 2;      // ignored
pe.a = 10;     // allowed
delete pe.a;   // allowed
console.log(pe, Object.isExtensible(pe)); // Output: {} false

// ─── 8. seal ─────────────────────────────────────────────────

const sealed = Object.seal({ a: 1 });
sealed.a = 2;      // allowed
sealed.b = 3;      // ignored
delete sealed.a;   // ignored
console.log(sealed, Object.isSealed(sealed)); // Output: { a: 2 } true

// ─── 9. freeze (shallow) ─────────────────────────────────────

const frozen = Object.freeze({ a: 1, nested: { b: 2 } });
frozen.a = 99;
frozen.nested.b = 99;     // nested object is NOT frozen
console.log(frozen);      // Output: { a: 1, nested: { b: 99 } }
console.log(Object.isFrozen(frozen), Object.isFrozen(frozen.nested)); // Output: true false

// Frozen arrays
const days = Object.freeze(["Mon", "Tue"]);
try {
  days.push("Wed");
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError (push throws even in sloppy mode)
}

// ─── 10. deepFreeze ──────────────────────────────────────────

function deepFreeze(obj) {
  for (const key of Reflect.ownKeys(obj)) {
    const value = obj[key];
    if (value && typeof value === "object" && !Object.isFrozen(value)) deepFreeze(value);
  }
  return Object.freeze(obj);
}
const settings = deepFreeze({ db: { host: "localhost", ports: [5432] } });
settings.db.host = "evil";
settings.db.ports[0] = 1;
console.log(settings.db.host, settings.db.ports[0]); // Output: localhost 5432

// ─── 11. CONST vs FREEZE ─────────────────────────────────────

const constObj = { v: 1 };
constObj.v = 2;               // const only blocks REASSIGNING the variable
console.log(constObj.v);      // Output: 2

// ─── 12. PRACTICAL: ENUM-LIKE CONSTANT OBJECTS ───────────────

const Status = Object.freeze({ ACTIVE: "active", BANNED: "banned" });
Status.ACTIVE = "x";
console.log(Status.ACTIVE, Object.values(Status)); // Output: active [ 'active', 'banned' ]
