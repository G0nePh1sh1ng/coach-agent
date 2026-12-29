"use client";

import { useId, useState } from "react";
import type { Unit } from "@/lib/coach/events";
import type { HevyRoutineSet } from "@/lib/hevy/types";
import type { EditView, ExerciseView, Proposal } from "@/lib/routines/proposal";
import { post } from "./post";

type State =
  | { step: "open"; message?: string }
  | { step: "saving" }
  | { step: "written"; undo: string | null; message: string; isWarning?: boolean }
  | { step: "undone" }
  | { step: "declined" };

interface ApplyReply {
  status: "written" | "differs" | "undone" | "refused";
  undo?: string;
  message?: string;
}

export function ProposalCard({
  proposal,
  unit,
  onDecision,
}: {
  proposal: Proposal;
  unit: Unit;
  onDecision: (note: string) => void;
}) {
  const heading = useId();
  const { routine, summary, edits, token } = proposal;
  const [approved, setApproved] = useState(() => edits.map(() => true));
  const [state, setState] = useState<State>({ step: "open" });
  const count = approved.filter(Boolean).length;
  const isOpen = state.step === "open" || state.step === "saving";

  async function write() {
    const chosen = approved.flatMap((isOn, index) => (isOn ? [index] : []));
    if (token === null) {
      setState({
        step: "written",
        undo: null,
        message:
          "This is the sample, so nothing was written. With your own log, this button updates the routine in Hevy.",
      });
      return;
    }
    setState({ step: "saving" });
    const reply = await post<ApplyReply>("/api/apply", { token, approved: chosen });
    if (!reply.ok) {
      setState({ step: "open", message: reply.message });
    } else if (reply.data.status === "refused") {
      setState({ step: "open", message: reply.data.message });
    } else {
      const isWarning = reply.data.status === "differs";
      setState({
        step: "written",
        undo: reply.data.undo ?? null,
        isWarning,
        message: isWarning
          ? "Hevy saved the routine, but it does not match this exactly. Check it in Hevy, or undo."
          : `Written to Hevy and checked. ${routine} now has ${chosen.length === 1 ? "this change" : `these ${chosen.length} changes`}.`,
      });
      onDecision(
        `the lifter approved ${chosen.length} of ${edits.length} edits to ${routine}, and they were written to Hevy`,
      );
    }
  }

  async function undo(undoToken: string) {
    const before = state;
    setState({ step: "saving" });
    const reply = await post<ApplyReply>("/api/apply", {
      token: undoToken,
      action: "undo",
    });
    if (reply.ok && reply.data.status === "undone") {
      setState({ step: "undone" });
      onDecision(`the lifter undid the change to ${routine}`);
    } else if (before.step === "written") {
      setState({
        ...before,
        isWarning: true,
        message:
          (reply.ok ? reply.data.message : reply.message) ?? "Undo did not work.",
      });
    }
  }

  return (
    <section aria-labelledby={heading} className="card mt-6 border-pine">
      <h3 className="text-xl" id={heading}>
        Suggested change to {routine}
      </h3>
      {summary ? <p className="mt-1 text-soft">{summary}</p> : null}
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {edits.map((edit, index) => (
          <li className="py-4" key={index}>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                checked={approved[index]}
                className="mt-1 size-5 shrink-0 accent-pine"
                disabled={state.step !== "open"}
                onChange={() =>
                  setApproved(approved.map((isOn, at) => (at === index ? !isOn : isOn)))
                }
                type="checkbox"
              />
              <span>
                <span className="font-semibold">{titleOf(edit)}</span>
                <span className="block text-[0.95rem] text-soft">{edit.reason}</span>
              </span>
            </label>
            <div className={`mt-3 sm:ml-8 ${approved[index] ? "" : "opacity-45"}`}>
              <Diff edit={edit} unit={unit} />
              {edit.heavierThan !== null ? (
                <p className="mt-2 text-sm font-medium text-removed-ink">
                  Heavier than anything you have logged on this lift (
                  {weight(edit.heavierThan, unit)}).
                </p>
              ) : null}
              {edit.losesNotes ? (
                <p className="mt-2 text-sm font-medium text-removed-ink">
                  Your notes on the old exercise will be removed from this routine.
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {isOpen ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            className="button"
            disabled={count === 0 || state.step === "saving"}
            onClick={write}
            type="button"
          >
            {state.step === "saving"
              ? "Working with Hevy…"
              : `Write ${count} ${count === 1 ? "change" : "changes"} to Hevy`}
          </button>
          <button
            className="button button-plain"
            disabled={state.step === "saving"}
            onClick={() => {
              setState({ step: "declined" });
              onDecision(`the lifter declined the suggested change to ${routine}`);
            }}
            type="button"
          >
            No thanks
          </button>
        </div>
      ) : null}
      <div aria-live="polite" className="mt-3">
        {state.step === "open" && !state.message ? (
          <p className="text-sm text-soft">
            Nothing changes in Hevy until you approve.
          </p>
        ) : null}
        {state.step === "open" && state.message ? (
          <p className="font-medium text-removed-ink">{state.message}</p>
        ) : null}
        {state.step === "written" ? (
          <>
            <p
              className={
                state.isWarning
                  ? "font-medium text-removed-ink"
                  : "font-medium text-added-ink"
              }
            >
              {state.message}
            </p>
            {state.undo ? (
              <button
                className="button button-plain mt-3"
                onClick={() => undo(state.undo!)}
                type="button"
              >
                Undo in Hevy
              </button>
            ) : null}
          </>
        ) : null}
        {state.step === "undone" ? (
          <p className="font-medium">Undone. {routine} is back to how it was.</p>
        ) : null}
        {state.step === "declined" ? (
          <p className="font-medium">Left as it is. Nothing was written.</p>
        ) : null}
      </div>
    </section>
  );
}

function titleOf({ before, after }: EditView): string {
  if (!before) {
    return `Add ${after!.title}`;
  }
  if (!after) {
    return `Remove ${before.title}`;
  }
  return before.title === after.title
    ? before.title
    : `${before.title} becomes ${after.title}`;
}

function Diff({ edit: { before, after }, unit }: { edit: EditView; unit: Unit }) {
  const old = before ? describe(before, unit) : [];
  const next = after ? describe(after, unit) : [];
  // Unchanged lines are left out, unless the whole exercise comes or goes.
  const isSwap = before && after && before.title === after.title;
  const removed = isSwap ? old.filter((line) => !next.includes(line)) : old;
  const added = isSwap ? next.filter((line) => !old.includes(line)) : next;
  return (
    <div className="overflow-x-auto rounded-md border border-rule font-mono text-[0.8125rem]">
      {removed.map((line) => (
        <p className="bg-removed px-3 py-1 text-removed-ink" key={`old ${line}`}>
          <span aria-hidden="true">- </span>
          <span className="sr-only">Now: </span>
          {line}
        </p>
      ))}
      {added.map((line) => (
        <p className="bg-added px-3 py-1 text-added-ink" key={`new ${line}`}>
          <span aria-hidden="true">+ </span>
          <span className="sr-only">New: </span>
          {line}
        </p>
      ))}
      {removed.length + added.length === 0 ? (
        <p className="px-3 py-1 text-soft">Same as now</p>
      ) : null}
    </div>
  );
}

function describe({ sets, rest_seconds }: ExerciseView, unit: Unit): string[] {
  const groups: Array<{ text: string; count: number }> = [];
  for (const set of sets) {
    const text = describeSet(set, unit);
    const last = groups[groups.length - 1];
    if (last?.text === text) {
      last.count += 1;
    } else {
      groups.push({ text, count: 1 });
    }
  }
  return [
    groups
      .map(({ text, count }) => `${count} ${count === 1 ? "set" : "sets"} of ${text}`)
      .join(", then "),
    rest_seconds === null ? "rest not set" : `rest ${rest_seconds} seconds`,
  ];
}

function describeSet(set: HevyRoutineSet, unit: Unit): string {
  const range = set.rep_range;
  const amount =
    range && range.start !== null
      ? `${range.start}-${range.end ?? "?"} reps`
      : set.reps != null
        ? `${set.reps} reps`
        : set.duration_seconds != null
          ? `${set.duration_seconds} seconds`
          : set.distance_meters != null
            ? `${set.distance_meters} m`
            : "open reps";
  const load = set.weight_kg ? ` at ${weight(set.weight_kg, unit)}` : "";
  return `${amount}${load}${set.type === "normal" ? "" : ` (${set.type})`}`;
}

function weight(kilograms: number, unit: Unit): string {
  const value = unit === "lb" ? kilograms * 2.20462 : kilograms;
  return `${Math.round(value * 10) / 10} ${unit}`;
}
