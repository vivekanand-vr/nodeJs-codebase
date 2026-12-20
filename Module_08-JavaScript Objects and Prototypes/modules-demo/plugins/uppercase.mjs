// A "plugin" loaded on demand with dynamic import() in CH 11.
export const name = "uppercase";
export default (text) => text.toUpperCase();
