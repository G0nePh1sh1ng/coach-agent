import { describe, expect, it, vi } from "vitest";
import type { CoachEvent } from "@/lib/coach/events";
import { Notebook } from "@/lib/coach/notebook";
import { answerSample, SAMPLE_IDS } from "./coach";
import { getSampleTraining } from "./data";

vi.mock("server-only", () => ({}));

async function ask(id: string): Promise<CoachEvent[]> {
  const events: CoachEvent[] = [];
  const emit = (event: CoachEvent) => void events.push(event);
  const notebook = new Notebook(getSampleTraining(), null, emit);
  await answerSample(id, notebook, emit);
  await notebook.close();
  return events;
}

describe("the sample coach", () => {
  it.each(SAMPLE_IDS)("answers %s from queries that all ran", async (id) => {
    const events = await ask(id);
    const results = events.filter((event) => event.type === "result");
    expect(events.filter((event) => event.type.includes("error"))).toEqual([]);
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results.every((event) => event.rows.length > 0)).toBe(true);
    const text = events
      .filter((event) => event.type === "text")
      .map((event) => event.text)
      .join("");
    expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
  });

  it("suggests a change only where the log supports one, and seals nothing", async () => {
    const proposals = await Promise.all(
      SAMPLE_IDS.map(async (id) =>
        (await ask(id)).filter((event) => event.type === "proposal"),
      ),
    );
    expect(proposals.map((list) => list.length)).toEqual([1, 1, 0]);
    expect(proposals.flat().every((event) => event.proposal.token === null)).toBe(true);
  });

  it("refuses anything it has no script for", async () => {
    for (const id of ["toString", "something else"]) {
      expect((await ask(id)).map((event) => event.type)).toEqual(["error"]);
    }
  });
});
