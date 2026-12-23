import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseBoxTables, type BoxTable } from "@/lib/content/box-table";
import type { TheoryBlock, TheoryChunk } from "@/lib/content/types";
import { renderInline } from "./inline";

/** Inlined at build time (not an <img>) so the drawing follows the site's theme. */
function Diagram({ name }: { name: string }) {
  const svg = readFileSync(join(process.cwd(), "public", "diagrams", `${name}.svg`), "utf8");
  return (
    <figure
      data-testid="diagram"
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-border [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-w-[760px] [&>svg]:min-w-[520px]"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function Table({ table }: { table: BoxTable }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border" tabIndex={0}>
      <table className="w-full border-collapse text-left text-sm leading-6">
        {table.header && (
          <thead className="bg-surface-2">
            <tr>
              {table.header.map((cell, i) => (
                <th key={i} scope="col" className="border-b border-border px-3 py-2 font-semibold">
                  {renderInline(cell)}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i} className="border-b border-border bg-surface last:border-b-0">
              {row.map((cell, j) => (
                <td
                  key={j}
                  // a short last row spans the remaining columns
                  colSpan={j === row.length - 1 && table.header ? Math.max(1, table.header.length - j) : 1}
                  className={`px-3 py-2 align-top ${j === 0 ? "font-mono text-[13px]" : ""}`}
                >
                  {renderInline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pre({ text }: { text: string }) {
  return (
    <pre
      className="diagram overflow-x-auto rounded-lg border border-border bg-surface-2 p-4 text-[13px] leading-snug"
      tabIndex={0}
    >
      {text}
    </pre>
  );
}

function Chunk({ chunk }: { chunk: TheoryChunk }) {
  switch (chunk.type) {
    case "p":
      return <p className="leading-7">{renderInline(chunk.text)}</p>;
    case "list": {
      const List = chunk.ordered ? "ol" : "ul";
      return (
        <List
          className={`flex flex-col gap-1.5 pl-5 leading-7 ${chunk.ordered ? "list-decimal" : "list-disc"} marker:text-accent-text`}
        >
          {chunk.items.map((item, i) => (
            <li key={i}>
              {renderInline(item.text)}
              {item.sub.length > 0 && (
                <ul className="mt-1 flex list-[circle] flex-col gap-1 pl-5 text-muted">
                  {item.sub.map((s, j) => (
                    <li key={j}>{renderInline(s)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </List>
      );
    }
    case "diagram":
      return <Diagram name={chunk.name} />;
    case "table":
    case "pre": {
      const segments = parseBoxTables(chunk.text);
      if (!segments) return <Pre text={chunk.text} />;
      return segments.map((s, i) => (s.type === "table" ? <Table key={i} table={s} /> : <Pre key={i} text={s.text} />));
    }
  }
}

/** Theory extracted from the header / conclusion comments of a lesson file. */
export function Theory({ blocks }: { blocks: TheoryBlock[] }) {
  return (
    <div className="flex flex-col gap-6">
      {blocks.map((block, i) => (
        <div key={i} className="flex flex-col gap-3">
          {block.heading && !/^THEORY$/i.test(block.heading) && (
            <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-accent-text">
              {block.heading}
            </h3>
          )}
          {block.chunks.map((chunk, j) => (
            <Chunk key={j} chunk={chunk} />
          ))}
        </div>
      ))}
    </div>
  );
}
