/**
 * Build time only (uses the TypeScript compiler API). Turns one lesson file into a runnable
 * program per numbered section:
 *
 *   - The whole file is parsed once. Statements that sit entirely inside one section are
 *     "units"; statements that span sections (an `async function main() { … }` wrapper, an IIFE)
 *     are "frames" — kept, and searched for units inside.
 *   - Section N's program keeps: the setup code before section 1, all frames, section N's units,
 *     and — transitively — the earlier units that declare names section N uses (or that patch a
 *     prototype/builtin with a method it calls). Every other unit is blanked out.
 *   - Lines are blanked, never removed, so program line numbers equal file line numbers: errors
 *     map straight back to the snippet. Output from lines outside the section is muted.
 *   - Node sections run on the simulated runtime (sandbox/node) when everything they require is
 *     part of it, and DOM sections in the preview iframe (sandbox/dom). The rest of Node, React,
 *     decorators and real modules are view-only.
 */
import ts from "typescript";
import type { Language, SectionRun, ViewOnlyReason } from "./types.ts";
import { SECTION_RE } from "./parse-lesson.ts";
import { isNodeModule } from "../sandbox/node/modules.ts";

interface Unit {
  node: ts.Statement;
  section: number; // 0 = setup before section 1
  start: number; // 0-based lines
  end: number;
  depth: number; // how many frames it sits inside
  declares: Set<string>;
  uses: Set<string>;
  usesProps: Set<string>;
  patchesProps: Set<string>;
  /** for `x.y = …`, `x.push(…)`, `x.count++`: the root identifier it changes or calls on */
  mutates: string | null;
}

export interface SectionProgram {
  run: SectionRun | null;
  viewOnly: ViewOnlyReason | null;
}

const NODE_RE =
  /\brequire\s*[(.]|\bprocess\s*\.|\bsetImmediate\b|\b__dirname\b|\b__filename\b|\bmodule\s*\.\s*exports\b|\bexports\s*\.|\bBuffer\s*\.|\bglobal\s*\./;
const DOM_RE =
  /\bdocument\s*\.|\bwindow\s*\.|\blocalStorage\b|\bsessionStorage\b|\bnavigator\s*\.|\bHTMLElement\b|\bindexedDB\b|\bIntersectionObserver\b|\bMutationObserver\b|\bResizeObserver\b|\brequestAnimationFrame\b|\balert\s*\(|\bcustomElements\b|\bgetComputedStyle\b|\bnew\s+(Shared)?Worker\b|\bBroadcastChannel\b/;
const NODE_BUILTINS =
  /^node:|^(fs|path|http|https|events|util|os|crypto|child_process|stream|worker_threads|url|zlib|net|dns|cluster|readline|buffer|assert|timers|perf_hooks|v8|vm|async_hooks)(\/|$)/;
/** Node features the simulation cannot provide. */
const NODE_ONLY_RE =
  /\bimport\s*\.\s*meta\b|\bimport\s*\(|\bnew\s+Worker\b|\bfs(p|\.promises)?\.(open|openSync|watch|watchFile)\b|\brequire\.(resolve|cache)\b|\brequire\s*\(\s*[^"'\s)]|\bmonitorEventLoopDelay\b|\bprocess\.memoryUsage\b/;
/** Statements that change the disk: a later section reading it needs them to have run. */
const FS_RE = /\b(writeFile|appendFile|mkdir|mkdtemp|rename|copyFile|unlink|rm|createWriteStream)(Sync)?\s*\(/;
const REQUIRE_RE = /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g;
const BUILTIN_OBJECTS = new Set(["Array", "Object", "String", "Number", "Function", "Promise", "Math", "JSON", "Date", "Map", "Set", "Symbol", "Reflect"]); // prettier-ignore

function scriptKind(language: Language) {
  return language === "tsx" ? ts.ScriptKind.TSX : language === "ts" ? ts.ScriptKind.TS : ts.ScriptKind.JS;
}

/* ── names ─────────────────────────────────────────────────────────────────── */

function bindingNames(name: ts.BindingName, out: Set<string>) {
  if (ts.isIdentifier(name)) out.add(name.text);
  else for (const el of name.elements) if (!ts.isOmittedExpression(el)) bindingNames(el.name, out);
}

function topLevelDeclares(stmt: ts.Statement): Set<string> {
  const out = new Set<string>();
  if (ts.isVariableStatement(stmt)) for (const d of stmt.declarationList.declarations) bindingNames(d.name, out);
  else if (
    (ts.isFunctionDeclaration(stmt) ||
      ts.isClassDeclaration(stmt) ||
      ts.isEnumDeclaration(stmt) ||
      ts.isInterfaceDeclaration(stmt) ||
      ts.isTypeAliasDeclaration(stmt) ||
      ts.isModuleDeclaration(stmt)) &&
    stmt.name &&
    ts.isIdentifier(stmt.name)
  )
    out.add(stmt.name.text);
  else if (ts.isImportDeclaration(stmt) && stmt.importClause) {
    const c = stmt.importClause;
    if (c.name) out.add(c.name.text);
    if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) out.add(c.namedBindings.name.text);
    if (c.namedBindings && ts.isNamedImports(c.namedBindings))
      for (const s of c.namedBindings.elements) out.add(s.name.text);
  }
  return out;
}

/** Is this identifier a name being declared, or a property/label name rather than a reference? */
function isNonReference(id: ts.Identifier): boolean {
  const p = id.parent;
  if (!p) return false;
  if (ts.isPropertyAccessExpression(p) && p.name === id) return true;
  if (ts.isQualifiedName(p) && p.right === id) return true;
  if (
    (ts.isPropertyAssignment(p) ||
      ts.isMethodDeclaration(p) ||
      ts.isPropertyDeclaration(p) ||
      ts.isGetAccessorDeclaration(p) ||
      ts.isSetAccessorDeclaration(p) ||
      ts.isPropertySignature(p) ||
      ts.isMethodSignature(p) ||
      ts.isEnumMember(p) ||
      ts.isJsxAttribute(p)) &&
    p.name === id
  )
    return true;
  if (ts.isBindingElement(p) && p.propertyName === id) return true;
  if ((ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) && p.label === id) return true;
  if ((ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) && p.propertyName === id) return true;
  return false;
}

function isDeclarationName(id: ts.Identifier): boolean {
  const p = id.parent;
  return (
    (ts.isVariableDeclaration(p) ||
      ts.isParameter(p) ||
      ts.isFunctionDeclaration(p) ||
      ts.isFunctionExpression(p) ||
      ts.isClassDeclaration(p) ||
      ts.isClassExpression(p) ||
      ts.isBindingElement(p) ||
      ts.isTypeParameterDeclaration(p) ||
      ts.isInterfaceDeclaration(p) ||
      ts.isTypeAliasDeclaration(p) ||
      ts.isEnumDeclaration(p) ||
      ts.isImportClause(p) ||
      ts.isImportSpecifier(p) ||
      ts.isNamespaceImport(p)) &&
    (p as { name?: ts.Node }).name === id
  );
}

function analyze(stmt: ts.Statement) {
  const uses = new Set<string>();
  const local = new Set<string>();
  const usesProps = new Set<string>();
  const patchesProps = new Set<string>();
  let decorators = false;
  let namespace = false;
  let jsx = false;
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) {
      if (isDeclarationName(node)) local.add(node.text);
      else if (!isNonReference(node)) uses.add(node.text);
      else if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) usesProps.add(node.text);
    } else if (ts.isDecorator(node)) decorators = true;
    else if (ts.isModuleDeclaration(node) && !(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Ambient)) {
      // a namespace with runtime values — sucrase can't emit it
      if (node.body && ts.isModuleBlock(node.body) && node.body.statements.some((st) => !ts.isInterfaceDeclaration(st) && !ts.isTypeAliasDeclaration(st))) namespace = true; // prettier-ignore
    } else if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) jsx = true;
    else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left)
    ) {
      // `Array.prototype.myMap = …`, `Promise.myAll = …`, `Foo.prototype.bar = …`
      const target = node.left.expression;
      const isProto = ts.isPropertyAccessExpression(target) && target.name.text === "prototype";
      if (isProto || (ts.isIdentifier(target) && BUILTIN_OBJECTS.has(target.text)))
        patchesProps.add(node.left.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(stmt);
  const declares = topLevelDeclares(stmt);
  for (const d of declares) local.add(d);
  for (const l of local) uses.delete(l);
  return {
    declares,
    uses,
    usesProps,
    patchesProps,
    mutates: mutationRoot(stmt),
    decorators: decorators || namespace,
    jsx,
  };
}

function rootIdentifier(expr: ts.Expression): string | null {
  let e: ts.Expression = expr;
  for (;;) {
    if (ts.isIdentifier(e)) return e.text;
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) e = e.expression;
    else if (ts.isCallExpression(e)) e = e.expression;
    else if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
    else return null;
  }
}

/** `obj.x = …`, `obj.push(…)`, `app.use(…)`, `obj.count++`, `delete obj.x` → "obj" */
function mutationRoot(stmt: ts.Statement): string | null {
  if (!ts.isExpressionStatement(stmt)) return null;
  const e = stmt.expression;
  if (
    ts.isBinaryExpression(e) &&
    e.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    e.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  ) {
    return ts.isIdentifier(e.left) ? null : rootIdentifier(e.left);
  }
  if (
    ts.isCallExpression(e) &&
    (ts.isPropertyAccessExpression(e.expression) || ts.isElementAccessExpression(e.expression))
  ) {
    return rootIdentifier(e.expression);
  }
  if ((ts.isPostfixUnaryExpression(e) || ts.isPrefixUnaryExpression(e)) && !ts.isIdentifier(e.operand))
    return rootIdentifier(e.operand);
  if (ts.isDeleteExpression(e)) return rootIdentifier(e.expression);
  return null;
}

/* ── comments → blank lines ────────────────────────────────────────────────── */

/** Which lines contain at least one code token (comments and whitespace don't count). */
function codeLines(sf: ts.SourceFile): boolean[] {
  const lineCount = sf.getLineStarts().length;
  const has = new Array<boolean>(lineCount).fill(false);
  // Walk the AST's tokens (a bare scanner can't tell `/` from a regex) and mark the lines each covers.
  const mark = (node: ts.Node) => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    if (node.kind >= ts.SyntaxKind.FirstToken && node.kind <= ts.SyntaxKind.LastToken) {
      const a = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const b = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
      for (let l = a; l <= b; l++) has[l] = true;
      return;
    }
    const children = node.getChildren(sf);
    if (children.length === 0) {
      const a = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const b = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
      for (let l = a; l <= b; l++) has[l] = true;
    }
    for (const c of children) mark(c);
  };
  for (const c of sf.getChildren(sf)) mark(c);
  return has;
}

/** Multi-line block comments as [firstLine, lastLine] (0-based), found via each token's trivia. */
function blockComments(sf: ts.SourceFile): [number, number][] {
  const text = sf.getFullText();
  const seen = new Set<number>();
  const out: [number, number][] = [];
  const add = (ranges: ts.CommentRange[] | undefined) => {
    for (const r of ranges ?? []) {
      if (r.kind !== ts.SyntaxKind.MultiLineCommentTrivia || seen.has(r.pos)) continue;
      seen.add(r.pos);
      const a = sf.getLineAndCharacterOfPosition(r.pos).line;
      const b = sf.getLineAndCharacterOfPosition(r.end).line;
      if (b > a) out.push([a, b]);
    }
  };
  const visit = (node: ts.Node) => {
    add(ts.getLeadingCommentRanges(text, node.getFullStart()));
    add(ts.getTrailingCommentRanges(text, node.getEnd()));
    for (const c of node.getChildren(sf)) visit(c);
  };
  visit(sf);
  return out;
}

/* ── main ──────────────────────────────────────────────────────────────────── */

export function buildSectionPrograms(rawSource: string, language: Language): Map<number, SectionProgram> {
  const source = rawSource.replace(/\r\n?/g, "\n").replace(/^#!.*/, "");
  const lines = source.split("\n");
  const kind = scriptKind(language);
  const sf = ts.createSourceFile(`lesson.${language}`, source, ts.ScriptTarget.Latest, true, kind);
  const lineOf = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line;

  // Section line ranges (0-based, inclusive). No headers → the whole file is section 1.
  const headers: { n: number; line: number }[] = [];
  lines.forEach((l, i) => {
    const m = l.match(SECTION_RE);
    if (m) headers.push({ n: Number(m[1]), line: i });
  });
  const ranges = new Map<number, { from: number; to: number }>();
  if (headers.length === 0) ranges.set(1, { from: 0, to: lines.length - 1 });
  headers.forEach((h, i) => ranges.set(h.n, { from: h.line + 1, to: (headers[i + 1]?.line ?? lines.length) - 1 }));
  const sectionAt = (line: number) => {
    if (headers.length === 0) return 1;
    let s = 0;
    for (const h of headers) if (line > h.line) s = h.n;
    return s;
  };

  // Units and frames
  const units: Unit[] = [];
  const meta = new Map<Unit, { decorators: boolean; jsx: boolean; imports: string[] }>();
  const frameNames = new Set<string>();
  const visitList = (stmts: readonly ts.Statement[], depth: number) => {
    for (const stmt of stmts) {
      const start = lineOf(stmt.getStart(sf));
      const end = lineOf(stmt.getEnd());
      const a = sectionAt(start);
      if (a === sectionAt(end)) {
        const info = analyze(stmt);
        const unit: Unit = { node: stmt, section: a, start, end, depth, ...info };
        units.push(unit);
        const imports =
          ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier) ? [stmt.moduleSpecifier.text] : [];
        meta.set(unit, { decorators: info.decorators, jsx: info.jsx, imports });
      } else {
        // a frame: descend into every statement list inside it
        for (const name of topLevelDeclares(stmt)) frameNames.add(name);
        const lists: (readonly ts.Statement[])[] = [];
        const find = (node: ts.Node) => {
          if (ts.isBlock(node) || ts.isModuleBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node)) {
            lists.push(node.statements);
            return;
          }
          ts.forEachChild(node, find);
        };
        ts.forEachChild(stmt, find);
        for (const list of lists) visitList(list, depth + 1);
      }
    }
  };
  visitList(sf.statements, 0);
  // Top-level statements that start a frame (`main();`, `main().catch(…)`) run in every program.
  const starters = units.filter((u) => u.depth === 0 && [...u.uses].some((n) => frameNames.has(n)));

  const hasCode = codeLines(sf);
  const comments = blockComments(sf);
  const result = new Map<number, SectionProgram>();

  for (const [n, range] of ranges) {
    if (n === 0) continue;
    // 1) pick units
    const own = units.filter((u) => u.section === n);
    const keep = new Set<Unit>([...units.filter((u) => u.section === 0), ...own, ...starters]);
    const queue = [...own, ...starters];
    const pull = (c: Unit) => {
      if (!keep.has(c)) {
        keep.add(c);
        queue.push(c);
      }
    };
    const setupDone = new Set<number>();
    for (;;) {
      while (queue.length) {
        const u = queue.shift()!;
        const before = units.filter((c) => c.section > 0 && c.section < n && c.start < u.start && !keep.has(c));
        for (const name of u.uses) {
          if ([...keep].some((k) => k.declares.has(name))) continue;
          const decl = before.filter((c) => c.declares.has(name)).at(-1);
          if (decl) pull(decl);
        }
        // earlier statements that change an object this unit uses (`app.use(…)`, `user.age = 5`)
        for (const c of before) if (c.mutates && c.mutates !== "console" && u.uses.has(c.mutates)) pull(c);
        // earlier prototype/builtin patches providing a method it calls
        for (const prop of u.usesProps) for (const c of before) if (c.patchesProps.has(prop)) pull(c);
      }
      // files written earlier must exist: replay the earlier disk changes (their output is muted)
      if ([...keep].some((k) => /\bfsp?\b/.test(k.node.getText(sf)) && k.section === n)) {
        for (const c of units) if (c.section > 0 && c.section < n && FS_RE.test(c.node.getText(sf))) pull(c);
        if (queue.length) continue;
      }
      // a log the setup functions append to (`const output = []`) is only full after the earlier
      // sections ran, printing statements included
      const collects = [...keep].some(
        (k) =>
          k.section === n &&
          units.some((c) => c.section < n && /=\s*\[\s*\]\s*;/.test(c.node.getText(sf)) && [...c.declares].some((d) => k.uses.has(d))), // prettier-ignore
      );
      if (collects && [...keep].some((k) => NODE_RE.test(k.node.getText(sf)))) {
        for (const c of units) if (c.section > 0 && c.section < n) pull(c);
        if (queue.length) continue;
      }
      // A section we borrow from also runs its quiet setup statements (`route("GET", …)`,
      // `registry.add(…)`) and loops: statements that don't print. Their output is muted anyway.
      const borrowed = [...new Set([...keep].map((k) => k.section))].filter((k) => k > 0 && k < n && !setupDone.has(k));
      if (!borrowed.length) break;
      for (const k of borrowed) {
        setupDone.add(k);
        for (const c of units) {
          if (c.section === k && isSetup(c.node) && !c.uses.has("console")) pull(c);
        }
      }
    }

    // `const zlib = require("node:zlib")` at the top must not disqualify sections that never use it
    for (const unit of keep) {
      const required = [...unit.node.getText(sf).matchAll(REQUIRE_RE)].map((m) => m[1]);
      if (unit.section === n || (!required.length && !meta.get(unit)!.imports.length)) continue;
      if (!unit.declares.size || [...required, ...meta.get(unit)!.imports].every(isNodeModule)) continue;
      if (![...keep].some((other) => other !== unit && [...unit.declares].some((d) => other.uses.has(d))))
        keep.delete(unit);
    }

    // 2) view-only?
    let viewOnly: ViewOnlyReason | null = null;
    const keptText = [...keep].map((u) => u.node.getText(sf)).join("\n");
    const keptMeta = [...keep].map((u) => meta.get(u)!);
    const imports = keptMeta.flatMap((m) => m.imports);
    const bare = stripComments(keptText);
    const required = [...bare.matchAll(REQUIRE_RE)].map((m) => m[1]);
    const modules = [...imports, ...required];
    const usesNode = NODE_RE.test(bare) || modules.some((m) => NODE_BUILTINS.test(m) || m === "express");
    let node = false;
    let dom = false;
    if (language === "tsx" || keptMeta.some((m) => m.jsx)) viewOnly = "react";
    else if (keptMeta.some((m) => m.decorators)) viewOnly = "ts-compiler";
    else if (usesNode) {
      // fakeable only if every module is simulated and nothing needs threads or a real disk
      if (modules.every(isNodeModule) && !NODE_ONLY_RE.test(bare)) node = true;
      else viewOnly = "node";
    } else if (imports.length || /\bimport\s*\(/.test(bare)) viewOnly = "module";
    else if (DOM_RE.test(bare)) dom = true;

    // 3) program text: blank dropped units and comment-only lines outside the section
    const out = [...lines];
    for (const u of units) if (!keep.has(u)) for (let l = u.start; l <= u.end; l++) out[l] = "";
    for (let l = 0; l < out.length; l++) {
      const inSection = l >= range.from && l <= range.to;
      if (!inSection && !hasCode[l]) out[l] = "";
    }
    // A block comment must survive whole or not at all: if code still shares its first or
    // last line, restore every line of it.
    for (const [a, b] of comments) {
      const live = (l: number) => hasCode[l] && out[l] !== "";
      if (live(a) || live(b)) for (let l = a; l <= b; l++) if (!out[l]) out[l] = lines[l];
    }
    // displayed code starts at the first non-blank line of the section
    let first = range.from;
    while (first < range.to && !lines[first].trim()) first++;
    let last = range.to;
    while (last > first && !lines[last].trim()) last--;
    const program = out.join("\n").replace(/\s+$/, "");
    const programLines = program.split("\n").length;
    const muted: [number, number][] = [];
    if (first > 0) muted.push([1, first]); // 1-based: lines 1..first are before the section
    if (last + 2 <= programLines) muted.push([last + 2, programLines]);
    const deps = [...new Set([...keep].filter((u) => u.section > 0 && u.section !== n).map((u) => u.section))].sort(
      (a, b) => a - b,
    );

    result.set(n, {
      viewOnly,
      run: viewOnly
        ? null
        : { program, start: first + 1, end: last + 1, muted, deps, ...(node ? { node } : {}), ...(dom ? { dom } : {}) },
    });
  }
  return result;
}

/** A call or assignment, or a loop of them (`for (const u of users) list.append(…)`). */
const isSetup = (node: ts.Statement) => ts.isExpressionStatement(node) || ts.isIterationStatement(node, false);

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}
