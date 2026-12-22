import { tokenize, type TokenKind } from "@/lib/guess/tokens";

const CLASS: Record<TokenKind, string> = {
  comment: "text-muted italic",
  string: "text-success",
  number: "text-info",
  keyword: "text-accent-text font-medium",
  call: "text-text",
  text: "text-text",
};

/** Read-only code with light syntax colouring. Rendered as text nodes, so it needs no escaping. */
export function CodeView({
  code,
  label = "Code",
  language = "JavaScript",
}: {
  code: string;
  label?: string;
  language?: string;
}) {
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-surface">
      <figcaption className="border-b border-border bg-surface-2 px-4 py-2 font-mono text-xs text-muted">
        {language}
      </figcaption>
      <pre
        aria-label={label}
        tabIndex={0}
        className="overflow-x-auto px-4 py-3 font-mono text-[13.5px] leading-relaxed focus-visible:outline-2 focus-visible:outline-accent-text"
      >
        <code>
          {tokenize(code).map((t, i) => (
            <span key={i} className={CLASS[t.kind]}>
              {t.text}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
