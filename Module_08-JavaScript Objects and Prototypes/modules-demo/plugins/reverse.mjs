// A "plugin" loaded on demand with dynamic import() in CH 11.
export const name = "reverse";
export default (text) => [...text].reverse().join("");
