import type { TheoryBlock, TheoryChunk } from "@/lib/content/types";
import { renderInline } from "./inline";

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
    case "table":
    case "pre":
      return (
        <pre
          className="diagram overflow-x-auto rounded-lg border border-border bg-surface-2 p-4 text-[13px] leading-snug"
          tabIndex={0}
        >
          {chunk.text}
        </pre>
      );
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
