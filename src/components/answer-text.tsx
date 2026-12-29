/** Paragraphs, simple lists, bold, and links from [2] to query 2. Never raw HTML. */
export function AnswerText({ text, turn }: { text: string; turn: number }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="space-y-3 text-[1.0625rem]">
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        const isList = lines.every((line) => /^\s*(?:[-*]|\d+\.)\s+/.test(line));
        return isList ? (
          <ul className="list-disc space-y-1 pl-5" key={index}>
            {lines.map((line, at) => (
              <li key={at}>
                {inline(line.replace(/^\s*(?:[-*]|\d+\.)\s+/, ""), turn)}
              </li>
            ))}
          </ul>
        ) : (
          <p
            className={`whitespace-pre-line ${index === 0 ? "text-2xl leading-snug font-semibold" : ""}`}
            key={index}
          >
            {inline(block.replace(/^#+\s+/, ""), turn)}
          </p>
        );
      })}
    </div>
  );
}

function inline(text: string, turn: number): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d+(?:,\s*\d+)*\])/).map((part, index) => {
    if (/^\*\*/.test(part)) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (/^\[\d/.test(part)) {
      return (
        <span className="font-mono text-sm" key={index}>
          [
          {part
            .slice(1, -1)
            .split(/,\s*/)
            .map((id, at) => (
              <span key={id}>
                {at > 0 ? ", " : ""}
                <a
                  aria-label={`Query ${id}`}
                  className="text-link text-link"
                  href={`#${queryAnchor(turn, Number(id))}`}
                >
                  {id}
                </a>
              </span>
            ))}
          ]
        </span>
      );
    }
    return part;
  });
}

export function queryAnchor(turn: number, id: number): string {
  return `query-${turn}-${id}`;
}
