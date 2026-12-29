"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CoachEvent, Turn, Unit } from "@/lib/coach/events";
import type { Proposal } from "@/lib/routines/proposal";
import { AnswerText, queryAnchor } from "./answer-text";
import { postStream } from "./post";
import { ProposalCard } from "./proposal-card";
import { SqlPanel } from "./sql-panel";
import { ResultTable, SqlCode, type ResultData } from "./sql-view";

interface Query {
  id: number;
  purpose: string;
  sql: string;
  answer: ResultData | string | null;
}

interface Entry {
  id: number;
  question: string;
  queries: Query[];
  text: string;
  proposals: Proposal[];
  decisions: string[];
  error: string | null;
  isRunning: boolean;
}

export interface Starter {
  /** Which scripted answer to play. Only in the sample. */
  sample?: string;
  question: string;
}

const FIRST_SQL = `SELECT exercise, count(*) AS sets, max(e1rm_kg) AS best_e1rm_kg
FROM sets
WHERE set_type <> 'warmup'
GROUP BY exercise_id
ORDER BY sets DESC
LIMIT 10`;

const UNIT_KEY = "coach-unit";
const unitListeners = new Set<() => void>();
const subscribeUnit = (listener: () => void) => {
  unitListeners.add(listener);
  return () => void unitListeners.delete(listener);
};
const readUnit = (): Unit => {
  try {
    return localStorage.getItem(UNIT_KEY) === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
};

export function CoachDesk({
  isSample,
  canAsk,
  starters,
  shown,
}: {
  isSample: boolean;
  canAsk: boolean;
  starters: Starter[];
  /** An answer that is already on the page when it opens. */
  shown?: { question: string; events: CoachEvent[] };
}) {
  const [entries, setEntries] = useState<Entry[]>(() =>
    shown ? [shown.events.reduce(addEvent, newEntry(1, shown.question, false))] : [],
  );
  const [draft, setDraft] = useState("");
  const [sql, setSql] = useState(FIRST_SQL);
  const unit = useSyncExternalStore<Unit>(subscribeUnit, readUnit, () => "kg");
  const running = useRef<AbortController | null>(null);
  const isRunning = entries.some((entry) => entry.isRunning);

  useEffect(() => () => running.current?.abort(), []);

  async function ask({ question, sample }: Starter) {
    if (running.current) {
      return;
    }
    const controller = new AbortController();
    running.current = controller;
    const id = entries.length + 1;
    const change = (update: (entry: Entry) => Partial<Entry>) =>
      setEntries((all) =>
        all.map((entry) => (entry.id === id ? { ...entry, ...update(entry) } : entry)),
      );
    setDraft("");
    setEntries([...entries, newEntry(id, question, true)]);
    const error = await postStream<CoachEvent>(
      "/api/ask",
      sample ? { sample } : { question, unit, history: toHistory(entries) },
      controller.signal,
      (event) => change((entry) => applyEvent(entry, event)),
    );
    running.current = null;
    change((entry) => ({ isRunning: false, error: error ?? entry.error }));
  }

  return (
    <>
      <div className="mt-8 space-y-12">
        {entries.map((entry) => (
          <EntryView
            entry={entry}
            key={entry.id}
            onDecision={(note) =>
              setEntries((all) =>
                all.map((other) =>
                  other.id === entry.id
                    ? { ...other, decisions: [...other.decisions, note] }
                    : other,
                ),
              )
            }
            onEditQuery={(text) => {
              setSql(text);
              document.getElementById("sql")?.scrollIntoView();
              document.getElementById("sql-input")?.focus({ preventScroll: true });
            }}
            unit={unit}
          />
        ))}
      </div>

      <section aria-label="Ask the coach" className={entries.length ? "mt-12" : ""}>
        {canAsk && !isSample ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim()) {
                void ask({ question: draft.trim() });
              }
            }}
          >
            <label className="font-semibold" htmlFor="question">
              {entries.length ? "Ask something else" : "Ask about your training"}
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <input
                autoComplete="off"
                className="field"
                id="question"
                maxLength={1000}
                onChange={(event) => setDraft(event.target.value)}
                value={draft}
              />
              <button
                className={`button shrink-0 ${entries.length ? "button-plain" : ""}`}
                disabled={isRunning || !draft.trim()}
                type="submit"
              >
                Ask
              </button>
            </div>
            <p className="mt-2 text-sm text-soft">
              Your question and the query results go to Anthropic, whose Claude model
              writes the answer. Your notes and login never do.
            </p>
          </form>
        ) : null}
        {!canAsk ? (
          <p className="box">
            The coach is not switched on for this copy of the app. Your own queries
            below still work.
          </p>
        ) : null}
        {canAsk && (isSample || entries.length === 0) ? (
          <div className="mt-5 flex flex-col items-start gap-2">
            {starters
              .filter(
                (starter) =>
                  !entries.some((entry) => entry.question === starter.question),
              )
              .map((starter) => (
                <button
                  className="text-link cursor-pointer py-1 text-left"
                  disabled={isRunning}
                  key={starter.question}
                  onClick={() => ask(starter)}
                  type="button"
                >
                  {starter.question}
                </button>
              ))}
          </div>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <fieldset className="flex items-center gap-4">
            <legend className="sr-only">Units for routine weights</legend>
            {(["kg", "lb"] as const).map((option) => (
              <label className="flex cursor-pointer items-center gap-1.5" key={option}>
                <input
                  checked={unit === option}
                  className="size-4 accent-ink"
                  name="unit"
                  onChange={() => {
                    try {
                      localStorage.setItem(UNIT_KEY, option);
                    } catch {
                      // Private windows can refuse storage. Kilograms still work.
                    }
                    unitListeners.forEach((listener) => listener());
                  }}
                  type="radio"
                />
                {option}
              </label>
            ))}
          </fieldset>
          {isRunning ? (
            <button
              className="text-link cursor-pointer"
              onClick={() => running.current?.abort()}
              type="button"
            >
              Stop answering
            </button>
          ) : null}
        </div>
      </section>

      <SqlPanel isSample={isSample} onChange={setSql} sql={sql} />
    </>
  );
}

function EntryView({
  entry,
  unit,
  onDecision,
  onEditQuery,
}: {
  entry: Entry;
  unit: Unit;
  onDecision: (note: string) => void;
  onEditQuery: (sql: string) => void;
}) {
  const isWaiting = entry.isRunning && entry.queries.every((query) => query.answer);
  return (
    <article className="border-t border-ink pt-4">
      <h2 className="text-xl">{entry.question}</h2>
      <div className="mt-3 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          {entry.text.trim() ? (
            <div className="max-w-2xl">
              <AnswerText text={entry.text} turn={entry.id} />
            </div>
          ) : null}
          {entry.proposals.map((proposal, index) => (
            <ProposalCard
              key={index}
              onDecision={onDecision}
              proposal={proposal}
              unit={unit}
            />
          ))}
          <div aria-live="polite">
            {isWaiting ? (
              <p className="mt-5 text-soft">
                {entry.queries.length ? "Reading the results…" : "Looking at your log…"}
              </p>
            ) : null}
            {entry.error ? (
              <p className="mt-5 font-medium text-removed-ink">{entry.error}</p>
            ) : null}
          </div>
        </div>
        {entry.queries.length > 0 ? (
          <section aria-label="Queries behind this answer">
            <ol className="space-y-7">
              {entry.queries.map((query) => (
                <li
                  className="grid scroll-mt-6 grid-cols-[1.75rem_minmax(0,1fr)] target:outline-2 target:outline-offset-8 target:outline-link"
                  id={queryAnchor(entry.id, query.id)}
                  key={query.id}
                >
                  <span className="font-mono text-sm leading-6">{query.id}</span>
                  <div>
                    <p>{query.purpose}</p>
                    <div className="mt-2">
                      <SqlCode sql={query.sql} />
                    </div>
                    {query.answer === null ? (
                      <p className="mt-2 text-sm text-soft">
                        {entry.isRunning ? "Running…" : "Stopped"}
                      </p>
                    ) : typeof query.answer === "string" ? (
                      <p className="mt-2 text-sm text-removed-ink">
                        This query failed: {query.answer}
                      </p>
                    ) : (
                      <ResultTable result={query.answer} />
                    )}
                    <button
                      className="text-link mt-1 cursor-pointer text-sm text-soft"
                      onClick={() => onEditQuery(query.sql)}
                      type="button"
                    >
                      Edit this query
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </article>
  );
}

function newEntry(id: number, question: string, isRunning: boolean): Entry {
  return {
    id,
    question,
    queries: [],
    text: "",
    proposals: [],
    decisions: [],
    error: null,
    isRunning,
  };
}

function addEvent(entry: Entry, event: CoachEvent): Entry {
  return { ...entry, ...applyEvent(entry, event) };
}

function applyEvent(entry: Entry, event: CoachEvent): Partial<Entry> {
  const answer = (id: number, value: ResultData | string) => ({
    queries: entry.queries.map((query) =>
      query.id === id ? { ...query, answer: value } : query,
    ),
  });
  switch (event.type) {
    case "query":
      return {
        queries: [
          ...entry.queries,
          { id: event.id, purpose: event.purpose, sql: event.sql, answer: null },
        ],
      };
    case "result":
      return answer(event.id, event);
    case "query_error":
      return answer(event.id, event.message);
    case "text":
      return { text: entry.text + event.text };
    case "proposal":
      return { proposals: [...entry.proposals, event.proposal] };
    case "error":
      return { error: event.message };
  }
}

/** The server keeps no conversation, so the page sends the recent part along. */
function toHistory(entries: Entry[]): Turn[] {
  return entries
    .filter((entry) => entry.text.trim())
    .slice(-6)
    .map(({ question, text, queries, proposals, decisions }) => ({
      question,
      answer: text.trim(),
      note: [
        ...queries.map((query) => `query ${query.id}: ${query.purpose}`),
        ...proposals.map(
          (proposal) =>
            `you suggested a change to ${proposal.routine}: ${proposal.summary} (${proposal.edits
              .map((edit) => edit.reason)
              .join(" ")})`,
        ),
        ...(proposals.length && !decisions.length
          ? ["the lifter has not decided on it"]
          : decisions),
      ].join("; "),
    }));
}
