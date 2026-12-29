import { CopyButton } from "./copy";

const box = "min-w-0 overflow-hidden rounded-[10px] border border-(--line) bg-(--surface)";

function Bar({ title, copy }: { title: string; copy?: string }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 border-b border-(--line) px-[15px] py-2">
      <p className="min-w-0 font-mono text-[12px] leading-[19px] text-(--text-muted)">{title}</p>
      {copy && <CopyButton text={copy} />}
    </div>
  );
}

/** A titled code block. Copy takes `code` (the commands without prompts); without it there's no button. Long lines wrap on a phone, and everywhere with `wrap`. */
export function CodeBlock({ title, lines, code, wrap = false }: { title: string; lines: { text: string; tone?: "muted" | "accent" }[]; code?: string; wrap?: boolean }) {
  return (
    <div className={box}>
      <Bar title={title} copy={code} />
      <pre
        tabIndex={wrap ? undefined : 0}
        className={`px-[15px] py-4 font-mono text-[13px] leading-6 ${wrap ? "break-words whitespace-pre-wrap" : "overflow-x-auto max-sm:[overflow-wrap:anywhere] max-sm:whitespace-pre-wrap"}`}
      >
        {lines.map((l, i) => (
          <div key={i} className={l.tone === "muted" ? "text-(--text-muted)" : l.tone === "accent" ? "text-(--accent-ink)" : "text-(--ink)"}>
            {l.text || " "}
          </div>
        ))}
      </pre>
    </div>
  );
}

/** A sample email or prompt in the body font, with Copy. Pass the text as a string. */
export function Sample({ title = "Sample", copy = true, children }: { title?: string; copy?: boolean; children: string }) {
  return (
    <div className={box}>
      <Bar title={title} copy={copy ? children : undefined} />
      <div className="px-[15px] py-4 text-[15px] leading-[26px] break-words whitespace-pre-line text-(--ink)">{children}</div>
    </div>
  );
}

/** One command or address with a copy button. `prefix` is shown but not copied: "" for a URL. */
export function CommandLine({ command, prefix = "$ " }: { command: string; prefix?: string }) {
  return (
    <div className="flex w-full items-center justify-between gap-4 rounded-[10px] border border-(--line) bg-white px-3 py-2.5">
      <code tabIndex={0} className="min-w-0 overflow-x-auto font-mono text-[13px] leading-6 whitespace-nowrap text-(--ink)">
        {prefix}
        {command}
      </code>
      <CopyButton text={command} quiet />
    </div>
  );
}
