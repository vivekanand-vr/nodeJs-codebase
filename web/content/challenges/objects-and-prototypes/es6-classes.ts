import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "bank-account",
    title: "A bank account class",
    difficulty: "easy",
    language: "js",
    prompt:
      "Write a class `Account` with a `balance` that starts at the constructor argument (default `0`), `deposit(amount)` and `withdraw(amount)`. `withdraw` must throw an `Error` when the balance is too low.",
    starterCode:
      "class Account {\n  // your code\n}\n\nconst acc = new Account(100);\nacc.withdraw(30);\nconsole.log(acc.balance); // 70\n",
    tests: [
      { name: "starts with the given balance", code: "assert.equal(new Account(50).balance, 50)" },
      { name: "defaults to 0", code: "assert.equal(new Account().balance, 0)" },
      {
        name: "deposit and withdraw",
        code: "const a = new Account(10); a.deposit(5); a.withdraw(12); assert.equal(a.balance, 3)",
      },
      { name: "rejects overdrafts", code: "assert.throws(() => new Account(5).withdraw(6), Error)" },
    ],
    hints: [
      "`constructor(balance = 0) { this.balance = balance; }`",
      "Check `amount > this.balance` before subtracting.",
    ],
    solution:
      'class Account {\n  constructor(balance = 0) {\n    this.balance = balance;\n  }\n  deposit(amount) {\n    this.balance += amount;\n  }\n  withdraw(amount) {\n    if (amount > this.balance) throw new Error("Insufficient funds");\n    this.balance -= amount;\n  }\n}\n\nconst acc = new Account(100);\nacc.withdraw(30);\nconsole.log(acc.balance); // 70\n',
    xp: 20,
  },
  {
    id: "private-fields",
    title: "Truly private state",
    difficulty: "medium",
    language: "js",
    prompt:
      "Rewrite the account with a **private field** `#balance`, a read-only `balance` getter and the same `deposit`/`withdraw`. Assigning `acc.balance = 1e9` must not change anything, and the balance must not show up in `Object.keys`.",
    starterCode: "class Account {\n  // your code\n}\n",
    tests: [
      {
        name: "getter reads the balance",
        code: "const a = new Account(10); a.deposit(5); assert.equal(a.balance, 15)",
      },
      {
        name: "can't be overwritten",
        code: "const a = new Account(10); try { a.balance = 1e9; } catch {} assert.equal(a.balance, 10)",
      },
      { name: "not an own property", code: "assert.deepEqual(Object.keys(new Account(3)), [])" },
      { name: "still rejects overdrafts", code: "assert.throws(() => new Account(1).withdraw(2))" },
    ],
    hints: [
      "Declare `#balance;` in the class body.",
      "`get balance() { return this.#balance; }` — with no setter, assignment is ignored (or throws in strict code).",
    ],
    solution:
      'class Account {\n  #balance;\n  constructor(balance = 0) {\n    this.#balance = balance;\n  }\n  get balance() {\n    return this.#balance;\n  }\n  deposit(amount) {\n    this.#balance += amount;\n  }\n  withdraw(amount) {\n    if (amount > this.#balance) throw new Error("Insufficient funds");\n    this.#balance -= amount;\n  }\n}\n',
    xp: 35,
  },
  {
    id: "inheritance",
    title: "Extend with super",
    difficulty: "hard",
    language: "js",
    prompt:
      'Given `Shape`, write `Rectangle extends Shape` (`width`, `height`, `area()`) and `Square extends Rectangle` (one `side`). `describe()` comes from `Shape` and must print the **subclass** name, e.g. `"Square with area 9"`. Add a static `Square.unit()` that returns a 1×1 square.',
    starterCode:
      "class Shape {\n  area() {\n    return 0;\n  }\n  describe() {\n    return `${this.constructor.name} with area ${this.area()}`;\n  }\n}\n\n// Rectangle and Square here\n\nconsole.log(new Square(3).describe());\n",
    tests: [
      { name: "rectangle area", code: "assert.equal(new Rectangle(2, 5).area(), 10)" },
      {
        name: "square is a rectangle",
        code: "const s = new Square(3); assert.ok(s instanceof Rectangle); assert.equal(s.area(), 9)",
      },
      { name: "describe uses the subclass name", code: "assert.equal(new Square(3).describe(), 'Square with area 9')" },
      {
        name: "static factory",
        code: "const u = Square.unit(); assert.ok(u instanceof Square); assert.equal(u.area(), 1)",
      },
    ],
    hints: [
      "`class Square extends Rectangle { constructor(side) { super(side, side); } }`",
      "`static unit() { return new Square(1); }` — or `new this(1)` so subclasses work too.",
    ],
    solution:
      "class Shape {\n  area() {\n    return 0;\n  }\n  describe() {\n    return `${this.constructor.name} with area ${this.area()}`;\n  }\n}\n\nclass Rectangle extends Shape {\n  constructor(width, height) {\n    super();\n    this.width = width;\n    this.height = height;\n  }\n  area() {\n    return this.width * this.height;\n  }\n}\n\nclass Square extends Rectangle {\n  constructor(side) {\n    super(side, side);\n  }\n  static unit() {\n    return new this(1);\n  }\n}\n\nconsole.log(new Square(3).describe());\n",
    xp: 50,
  },
];
