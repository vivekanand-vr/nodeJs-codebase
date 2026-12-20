// CommonJS module used by CH 10.
// module.exports is a plain object; importers get a COPY of primitive values.

let counter = 0;

function increment() {
  counter++;
}

module.exports = {
  counter, // value copied at export time — will NOT update for importers
  increment,
  getCounter: () => counter,
  greet: (name) => `Hello from CommonJS, ${name}`,
};
