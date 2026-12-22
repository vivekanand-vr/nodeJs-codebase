import { bank } from "./define.ts";

const { lesson, list } = bank("senior-frontend");
export default list;
let q;

q = lesson("dom-and-events/dom-manipulation");
q.f(
  1,
  "Select the first element with the class `card`.",
  `
document.___(".card");`,
  ["querySelector", "getElementById", "querySelectorAll", "getElement"],
  "`querySelectorAll` returns every match.",
);
q.s(
  2,
  "Which is safe for inserting user text?",
  ["textContent", "innerHTML", "outerHTML", "insertAdjacentHTML"],
  "`textContent` never parses HTML.",
);
q.t(
  2,
  "Appending through a DocumentFragment can avoid repeated layout work.",
  true,
  "The nodes are inserted in one operation.",
);

q = lesson("dom-and-events/events-propagation-and-delegation");
q.s(
  2,
  "In which order do the phases happen?",
  ["Capture, target, bubble", "Bubble, target, capture", "Target, capture, bubble", "Capture, bubble, target"],
  "Events travel down, then back up.",
);
q.f(
  2,
  "Stop the event reaching parent elements.",
  `
button.addEventListener("click", (e) => e.___());`,
  ["stopPropagation", "preventDefault", "stopImmediate", "cancel"],
  "`preventDefault` cancels the browser's action instead.",
);
q.s(
  2,
  "What is event delegation?",
  [
    "One listener on a parent handles its children",
    "A listener on every child",
    "Events sent to a worker",
    "Delaying events",
  ],
  "It relies on bubbling, and works for elements added later.",
);

q = lesson("dom-and-events/custom-events-and-event-target");
q.f(
  2,
  "Attach data to a custom event.",
  `
const e = new CustomEvent("saved", { ___: { id: 1 } });
console.log(e.detail.id);`,
  ["detail", "data", "payload", "value"],
  "Listeners read `event.detail`.",
  { prints: "1" },
);
q.t(2, "`dispatchEvent` runs the listeners synchronously.", true, "They finish before it returns.");
q.s(
  2,
  "What does this print?",
  ["ping", "undefined", "Nothing", "A TypeError"],
  "`EventTarget` can be used without the DOM.",
  {
    code: `
const bus = new EventTarget();
bus.addEventListener("ping", (e) => console.log(e.type));
bus.dispatchEvent(new Event("ping"));`,
    prints: "ping",
  },
);

q = lesson("browser-apis/fetch-and-abort-controller");
q.t(2, "`fetch` rejects when the server answers 404.", false, "It rejects on network failure; check `response.ok`.");
q.f(
  2,
  "Make the request cancellable.",
  `
const controller = new AbortController();
fetch("/api", { ___: controller.signal });
controller.abort();`,
  ["signal", "abort", "cancel", "controller"],
  "Aborting rejects the fetch with AbortError.",
);
q.s(
  2,
  "Which call reads the response body as JSON?",
  ["await res.json()", "res.body", "JSON.parse(res)", "res.data"],
  "The body is read asynchronously.",
);

q = lesson("browser-apis/browser-storage-and-indexeddb");
q.p(
  2,
  "Match each store with its trait.",
  [
    ["localStorage", "Strings, kept across sessions"],
    ["sessionStorage", "Cleared when the tab closes"],
    ["IndexedDB", "Large structured data, asynchronous"],
    ["Cookies", "Sent with requests"],
  ],
  "Pick by size, lifetime and who needs it.",
);
q.s(
  2,
  "What does this code print in a browser?",
  ["string", "number", "object", "undefined"],
  "Storage keeps strings only.",
  {
    code: `
localStorage.setItem("n", 1);
console.log(typeof localStorage.getItem("n"));`,
  },
);
q.t(2, "`localStorage` access is synchronous and can block the page.", true, "Keep stored values small.");

q = lesson("browser-apis/observers");
q.p(
  2,
  "Match each observer with what it watches.",
  [
    ["IntersectionObserver", "Visibility in the viewport"],
    ["MutationObserver", "DOM tree changes"],
    ["ResizeObserver", "Element size changes"],
  ],
  "Observers avoid polling.",
);
q.s(
  2,
  "Which suits lazy loading images?",
  ["IntersectionObserver", "MutationObserver", "A scroll loop", "setInterval"],
  "It reports when an element approaches the viewport.",
);
q.f(
  2,
  "Stop observing everything.",
  `
const observer = new ResizeObserver(() => {});
observer.___();`,
  ["disconnect", "stop", "close", "remove"],
  "`disconnect` removes all observations.",
);

q = lesson("browser-apis/web-workers");
q.t(1, "A web worker cannot access the DOM directly.", true, "It talks to the page with messages.");
q.f(
  2,
  "Send data to the worker.",
  `
const worker = new Worker("w.js");
worker.___({ n: 1 });`,
  ["postMessage", "send", "emit", "dispatch"],
  "The data is structured-cloned.",
);
q.s(
  3,
  "What can avoid copying a large ArrayBuffer to a worker?",
  ["Transferring it", "JSON.stringify", "A closure", "A global variable"],
  "Ownership moves to the worker.",
);

q = lesson("rendering-performance/rendering-pipeline");
q.s(
  2,
  "Which order describes rendering?",
  [
    "Style, layout, paint, composite",
    "Paint, layout, style, composite",
    "Layout, style, composite, paint",
    "Composite, paint, layout, style",
  ],
  "Each step depends on the previous.",
);
q.m(
  3,
  "Which properties can usually animate without layout?",
  ["transform", "opacity"],
  ["width", "top"],
  "They can be handled by the compositor.",
);
q.t(2, "CSS in the head blocks rendering until it is loaded.", true, "The browser needs styles before painting.");

q = lesson("rendering-performance/request-animation-frame-and-layout-thrashing");
q.f(
  2,
  "Run code before the next repaint.",
  `
___(() => {});`,
  ["requestAnimationFrame", "setInterval", "queueMicrotask", "requestIdleCallback"],
  "It is synced to the display's refresh.",
);
q.s(
  3,
  "What causes layout thrashing?",
  ["Alternating DOM writes and layout reads", "Using CSS classes", "Too many promises", "Large JSON"],
  "Each read forces a fresh layout. Batch reads, then writes.",
);
q.t(
  2,
  "Reading `offsetHeight` after changing a style can force a synchronous layout.",
  true,
  "The browser must compute it immediately.",
);

q = lesson("rendering-performance/core-web-vitals-and-performance");
q.p(
  2,
  "Match each metric with what it measures.",
  [
    ["LCP", "Loading of the main content"],
    ["INP", "Responsiveness to input"],
    ["CLS", "Visual stability"],
  ],
  "These are the Core Web Vitals.",
);
q.s(
  2,
  "Which helps reduce layout shift?",
  ["Reserving space with width and height", "More JavaScript", "Lazy loading the hero image", "Removing alt text"],
  "The browser can lay out before the image arrives.",
);
q.s(
  3,
  "What hurts INP most?",
  ["Long tasks on the main thread", "A large favicon", "HTTPS", "CSS comments"],
  "Input waits until the task ends.",
);

q = lesson("browser-security/xss-csrf-and-csp");
q.p(
  2,
  "Match each term with its description.",
  [
    ["XSS", "Attacker's script runs in your page"],
    ["CSRF", "A forged request uses your cookies"],
    ["CSP", "A policy limiting what can load"],
  ],
  "Different problems, different defences.",
);
q.m(
  3,
  "Which reduce XSS risk?",
  ["Escaping output", "A strict Content-Security-Policy"],
  ["Using innerHTML with user input", "eval on query strings"],
  "Never turn user data into code.",
);
q.t(
  3,
  "A script injected by XSS can read an HttpOnly cookie.",
  false,
  "HttpOnly hides it from JavaScript, though the script can still make requests.",
);

q = lesson("browser-security/cookies-and-cors");
q.s(
  2,
  "Who enforces CORS?",
  ["The browser", "The DNS server", "The JavaScript engine in Node", "The database"],
  "Servers send headers; the browser decides.",
);
q.f(
  3,
  "Send cookies with a cross-origin request.",
  `
fetch("https://api.example.com", { credentials: "___" });`,
  ["include", "omit", "same-origin", "send"],
  "The server must also allow credentials.",
);
q.t(
  3,
  "`Access-Control-Allow-Origin: *` can be combined with credentialed requests.",
  false,
  "A specific origin is required.",
);

q = lesson("js-for-react/referential-equality-and-immutability");
q.s(
  2,
  "Why doesn't React re-render after `items.push(x); setItems(items)`?",
  ["The array reference is unchanged", "push is asynchronous", "React ignores arrays", "setItems needs two arguments"],
  "State is compared with Object.is.",
);
q.f(
  2,
  "Add an item without mutating.",
  `
const items = [1];
const next = ___;
console.log(next.join(), items.join());`,
  ["[...items, 2]", "items.push(2) && items", "items", "items.concat"],
  "Spread creates a new array.",
  { prints: "1,2 1" },
);
q.t(
  2,
  "Two inline arrow functions with the same body are equal under `Object.is`.",
  false,
  "Each evaluation creates a new function.",
);

q = lesson("js-for-react/stale-closures-and-hooks-mental-model");
q.s(
  3,
  "Why can an interval in `useEffect(fn, [])` show an old count?",
  ["It closed over the first render's value", "setInterval is broken", "State never changes", "React caches the DOM"],
  "Add dependencies or use an updater function.",
);
q.f(
  2,
  "Update state from its latest value.",
  `
setCount(___);`,
  ["(c) => c + 1", "count + 1", "count++", "++count"],
  "An updater receives the current value.",
);
q.t(
  2,
  "Each render has its own props and state values.",
  true,
  "Handlers see the values of the render that created them.",
);

q = lesson("js-for-react/typescript-with-react");
q.f(
  2,
  "Type the children of a component.",
  `
type Props = { children: React.___ };`,
  ["ReactNode", "Element", "HTML", "Component"],
  "`ReactNode` covers anything renderable.",
  { ts: false },
);
q.s(
  2,
  "What type does `useState<string | null>(null)` give the state?",
  ["string | null", "null", "string", "any"],
  "The type argument widens the initial value.",
);
q.t(
  2,
  "`React.ChangeEvent<HTMLInputElement>` types an input's change event.",
  true,
  "`e.target.value` is then a string.",
);

q = lesson("tooling-and-a11y/bundlers-and-tooling");
q.p(
  2,
  "Match each term with its meaning.",
  [
    ["Tree shaking", "Removing unused code"],
    ["Code splitting", "Loading chunks on demand"],
    ["Minification", "Shrinking the source"],
    ["Source map", "Mapping output back to source"],
  ],
  "Bundlers do all of these.",
);
q.t(2, "Tree shaking works best with static ES module imports.", true, "They can be analysed without running code.");
q.s(
  2,
  "What does a transpiler such as Babel or esbuild do?",
  ["Turns newer or typed syntax into runnable JavaScript", "Runs tests", "Hosts the site", "Manages git"],
  "It transforms source to source.",
);

q = lesson("tooling-and-a11y/accessibility-essentials");
q.s(
  1,
  "Which element should an action that isn't navigation use?",
  ["button", "div", "span", "a without href"],
  "Buttons are focusable and keyboard-operable by default.",
);
q.f(
  1,
  "Give the image a text alternative.",
  `
<img src="cat.jpg" ___="A sleeping cat">`,
  ["alt", "title", "label", "name"],
  "Screen readers announce `alt`.",
  { ts: false },
);
q.m(
  2,
  "Which improve accessibility?",
  ["Visible focus styles", "Labels on inputs", "Sufficient colour contrast"],
  ["Removing outlines", "Colour as the only cue"],
  "Keyboard and screen reader users depend on them.",
);
