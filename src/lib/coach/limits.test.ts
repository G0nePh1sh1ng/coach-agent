import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isCoachReady } from "./agent";
import { takeQuestion } from "./limits";

const shared = globalThis as { coachUse?: unknown };
/** What a second server knows about earlier questions. */
const newServer = () => delete shared.coachUse;

beforeEach(() => {
  newServer();
  vi.stubEnv("QUESTIONS_PER_PERSON_PER_DAY", "2");
  vi.stubEnv("QUESTIONS_PER_DAY", "3");
});

afterEach(() => vi.unstubAllEnvs());

it("holds the cap per person across servers, through their cookie", () => {
  const first = takeQuestion("ann");
  if (!("asked" in first)) throw new Error("refused");
  newServer();
  const second = takeQuestion("ann", first.asked);
  if (!("asked" in second)) throw new Error("refused");
  expect(second.asked.count).toBe(2);
  newServer();
  expect(takeQuestion("ann", second.asked)).toHaveProperty("refusal");
  // A count from another day does not matter.
  expect(takeQuestion("ann", { day: 1, count: 9 })).toHaveProperty("asked");
});

it("holds both caps on one server even without the cookie", () => {
  takeQuestion("ann");
  takeQuestion("ann");
  expect(takeQuestion("ann")).toHaveProperty("refusal");
  expect(takeQuestion("bob")).toHaveProperty("asked");
  expect(takeQuestion("cat")).toHaveProperty("refusal");
});

it("keeps the coach off on Vercel until a spend limit is confirmed", () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "key");
  vi.stubEnv("VERCEL", "");
  expect(isCoachReady()).toBe(true);
  vi.stubEnv("VERCEL", "1");
  expect(isCoachReady()).toBe(false);
  vi.stubEnv("SPEND_LIMIT_CONFIRMED", "true");
  expect(isCoachReady()).toBe(true);
});
