"use client";
/** A project lesson: a file tree beside one file at a time, in the order the walkthrough reads them. */
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, File, Folder } from "lucide-react";

interface ProjectView {
  path: string;
  view: ReactNode;
}

interface Node {
  name: string;
  /** index into the file list; undefined for folders */
  file?: number;
  children: Node[];
}

function buildTree(paths: string[]): Node[] {
  const root: Node[] = [];
  paths.forEach((path, i) => {
    const parts = path.split("/");
    let level = root;
    parts.forEach((name, depth) => {
      const isFile = depth === parts.length - 1;
      let node = level.find((n) => n.name === name);
      if (!node) level.push((node = { name, file: isFile ? i : undefined, children: [] }));
      level = node.children;
    });
  });
  return root;
}

const step =
  "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:border-accent disabled:opacity-40";

export function ProjectExplorer({ files }: { files: ProjectView[] }) {
  const [active, setActive] = useState(0);

  const list = (nodes: Node[]) => (
    <ul className="flex flex-col">
      {nodes.map((n) => (
        <li key={n.name}>
          {n.file === undefined ? (
            <>
              <span className="flex items-center gap-1.5 py-1 text-muted">
                <Folder aria-hidden="true" className="size-3.5 shrink-0" /> {n.name}
              </span>
              <div className="ml-1.5 border-l border-border pl-2">{list(n.children)}</div>
            </>
          ) : (
            <button
              type="button"
              aria-current={n.file === active ? "true" : undefined}
              onClick={() => setActive(n.file!)}
              className={`flex w-full items-center gap-1.5 rounded px-1 py-1 text-left [overflow-wrap:anywhere] ${n.file === active ? "bg-accent/15 text-accent-text" : "hover:bg-surface-2"}`}
            >
              <File aria-hidden="true" className="size-3.5 shrink-0" /> {n.name}
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
      <nav
        aria-label="Project tree"
        className="self-start rounded-xl border border-border bg-surface p-3 font-mono text-xs md:sticky md:top-6"
      >
        {list(buildTree(files.map((f) => f.path)))}
      </nav>
      <div className="flex min-w-0 flex-col gap-3">
        {/* every file stays in the exported HTML; only one is shown */}
        {files.map((f, i) => (
          <div key={f.path} hidden={i !== active}>
            {f.view}
          </div>
        ))}
        <div className="flex items-center justify-between">
          <button type="button" disabled={active === 0} onClick={() => setActive(active - 1)} className={step}>
            <ArrowLeft aria-hidden="true" className="size-3.5" /> Previous file
          </button>
          <span className="text-xs text-muted">
            {active + 1} of {files.length}
          </span>
          <button
            type="button"
            disabled={active === files.length - 1}
            onClick={() => setActive(active + 1)}
            className={step}
          >
            Next file <ArrowRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
