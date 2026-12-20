// An old, UNTYPED CommonJS library (imagine it came from npm without types).
// Its types are described separately in legacy-math.d.ts.

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function average(numbers) {
  if (numbers.length === 0) return null;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

class Vector {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
  length() {
    return Math.hypot(this.x, this.y);
  }
}

module.exports = { clamp, average, Vector, VERSION: "1.4.2" };
