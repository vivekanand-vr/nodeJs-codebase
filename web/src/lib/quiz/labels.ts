/** A readable name from a module id, without shipping the whole course to the browser. */
const UPPER = new Set(["json", "dom", "http", "ts", "es6", "a11y", "jwt", "api"]);

export function moduleLabel(id: string): string {
  if (!id) return "Guess the Output";
  const words = id.replace(/-\d+$/, "").split("-");
  const text = words.map((w) => (UPPER.has(w) ? w.toUpperCase() : w)).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
