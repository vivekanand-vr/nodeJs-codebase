// ES Module used by CH 10 / CH 11.
// Named exports + a default export + a LIVE binding.

export const PI = 3.14159;

export function add(a, b) {
  return a + b;
}

export let counter = 0;
export function increment() {
  counter++; // importers see the updated value (live binding)
}

export default function multiply(a, b) {
  return a * b;
}
