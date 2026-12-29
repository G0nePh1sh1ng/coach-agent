import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getSampleTraining } from "@/lib/sample/data";
import { createMockClaude } from "../../../scripts/mock-claude.mjs";
import { askCoach } from "./agent";
import type { CoachEvent, Turn } from "./events";
import { Notebook } from "./notebook";

vi.mock("server-only", () => ({}));

interface SeenRequest {
  messages: Array<{ role: string; content: unknown }>;
  [key: string]: unknown;
}
const seen: SeenRequest[] = [];
const claude = createMockClaude(seen);

beforeAll(async () => {
  await new Promise<void>((done) => claude.listen(0, "127.0.0.1", done));
  const { port } = claude.address() as AddressInfo;
  vi.stubEnv("ANTHROPIC_BASE_URL", `http://127.0.0.1:${port}`);
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
beforeEach(() => void (seen.length = 0));
afterAll(() => {
  claude.closeAllConnections();
  claude.close();
  vi.unstubAllEnvs();
});

async function ask(question: string, history: Turn[] = []): Promise<CoachEvent[]> {
  const events: CoachEvent[] = [];
  const emit = (event: CoachEvent) => void events.push(event);
  const notebook = new Notebook(getSampleTraining(), null, emit);
  try {
    await askCoach({
      question,
      history,
      unit: "kg",
      today: "2026-12-27",
      notebook,
      emit,
      signal: new AbortController().signal,
    });
  } finally {
    await notebook.close();
  }
  return events;
}

describe("the coach", () => {
  it("shows each query and result, suggests, then answers", async () => {
    const events = await ask("Help my first lift");
    const types = events.map((event) => event.type).filter((type) => type !== "text");
    expect(types).toEqual(["query", "result", "proposal"]);
    const words = events
      .map((event) => (event.type === "text" ? event.text : ""))
      .join("");
    expect(words).toContain("more rest");
  });

  it("only ever adds to the conversation, which the API requires", async () => {
    await ask("Help my first lift");
    expect(seen).toHaveLength(3);
    for (const [index, request] of seen.slice(1).entries()) {
      const earlier = seen[index].messages;
      expect(request.messages.slice(0, earlier.length)).toEqual(earlier);
      expect(request.system).toEqual(seen[0].system);
      expect(request.tools).toEqual(seen[0].tools);
    }
  });

  it("cannot write, invent tools, or slip past the checks", async () => {
    const events = await ask("attack");
    expect(events.filter((event) => event.type === "proposal")).toEqual([]);
    expect(events.some((event) => event.type === "query_error")).toBe(true);
    const results = seen[1].messages.at(-1)!.content as Array<{ is_error?: boolean }>;
    expect(results.map((result) => result.is_error)).toEqual([true, true, true]);
  });

  it("tells the coach what the lifter decided last time", async () => {
    await ask("And now?", [
      { question: "First", answer: "Rest more.", note: "the lifter declined" },
    ]);
    const { messages } = seen[0];
    expect(messages.map(({ role }) => role)).toEqual(["user", "assistant", "user"]);
    expect(messages[2].content).toContain("the lifter declined");
  });

  it("stops after a fixed number of steps", async () => {
    await expect(ask("forever")).rejects.toThrow(/too many steps/);
    expect(seen).toHaveLength(10);
  });

  it("explains a refusal and a bad key in plain words", async () => {
    await expect(ask("refuse")).rejects.toThrow(/can’t help/);
    vi.stubEnv("ANTHROPIC_API_KEY", "bad");
    await expect(ask("Hello")).rejects.toThrow(/not set up correctly/);
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
  });
});
