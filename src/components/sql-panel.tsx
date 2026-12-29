"use client";

import { useState } from "react";
import { TABLES } from "@/lib/sql/schema";
import { post } from "./post";
import { ResultTable, type ResultData } from "./sql-view";

/** The coach's tool, in the lifter's hands. Costs nothing and uses no AI. */
export function SqlPanel({
  isSample,
  sql,
  onChange,
}: {
  isSample: boolean;
  sql: string;
  onChange: (sql: string) => void;
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [answer, setAnswer] = useState<ResultData | string | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    setIsRunning(true);
    const reply = await post<ResultData>("/api/sql", { sql, sample: isSample });
    setAnswer(reply.ok ? reply.data : reply.message);
    setIsRunning(false);
  }

  return (
    <section
      aria-labelledby="own-sql"
      className="mt-14 scroll-mt-6 border-t border-ink pt-8"
      id="sql"
    >
      <h2 className="text-xl" id="own-sql">
        Write your own query
      </h2>
      <p className="mt-1 max-w-2xl">Same tables, read only. This part uses no AI.</p>
      <form className="mt-4" onSubmit={run}>
        <label className="sr-only" htmlFor="sql-input">
          SQL query
        </label>
        <textarea
          className="field font-mono text-sm"
          id="sql-input"
          onChange={(event) => onChange(event.target.value)}
          rows={Math.min(14, Math.max(5, sql.split("\n").length + 1))}
          spellCheck={false}
          value={sql}
        />
        <button
          className="button button-plain mt-3"
          disabled={isRunning || !sql.trim()}
          type="submit"
        >
          {isRunning ? "Running…" : "Run query"}
        </button>
      </form>
      <div aria-live="polite">
        {typeof answer === "string" ? (
          <p className="mt-4 font-medium text-removed-ink">{answer}</p>
        ) : answer ? (
          <ResultTable key={answer.milliseconds + sql} result={answer} />
        ) : null}
      </div>
      <details className="mt-6">
        <summary className="cursor-pointer font-medium">Tables and columns</summary>
        <dl className="mt-3 grid gap-5 sm:grid-cols-2">
          {TABLES.map(({ name, about, columns }) => (
            <div key={name}>
              <dt>
                <code className="font-mono font-medium">{name}</code>
                <span className="block text-sm text-soft">{about}</span>
              </dt>
              <dd className="mt-1 font-mono text-[0.8125rem] leading-6">
                {Object.keys(columns).join(", ")}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
