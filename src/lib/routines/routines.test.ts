import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HevyRoutine } from "@/lib/hevy/types";
import { applyProposal, sealProposal, undoProposal } from "./apply";
import { applyEdits, EditError, parseEdits } from "./edits";
import { viewEdits } from "./proposal";
import { isSameRoutine, toUpdate } from "./update";

vi.mock("server-only", () => ({}));

const exercises = new Map(
  [
    { id: "bench", title: "Bench", primary_muscle_group: "chest", type: "weight_reps" },
    {
      id: "row",
      title: "Row",
      primary_muscle_group: "upper_back",
      type: "weight_reps",
    },
    {
      id: "plank",
      title: "Plank",
      primary_muscle_group: "abdominals",
      type: "duration",
    },
  ].map((exercise) => [exercise.id, exercise]),
);
const makeRoutine = (): HevyRoutine => ({
  id: "r1",
  title: "Push",
  folder_id: 3,
  updated_at: "2026-01-01T00:00:00Z",
  exercises: [
    {
      title: "Bench",
      exercise_template_id: "bench",
      superset_id: 1,
      rest_seconds: 90,
      pinned_notes: [{ content: "Elbows in" }],
      sets: [
        { type: "warmup", weight_kg: 40, reps: 8 },
        { type: "normal", weight_kg: 80, reps: null, rep_range: { start: 5, end: 7 } },
      ],
    },
    {
      title: "Plank",
      exercise_template_id: "plank",
      rest_seconds: null,
      notes: "Old style note",
      sets: [{ type: "normal", duration_seconds: 60 }],
    },
  ],
});
const set = { type: "normal", weight_kg: 75, reps: 6, rep_start: null, rep_end: null };
const parse = (...edits: object[]) => parseEdits(edits, makeRoutine(), exercises);
const rest = {
  action: "change_rest",
  exercise_number: 1,
  rest_seconds: 150,
  reason: "Tired",
};
const sets = {
  action: "change_sets",
  exercise_number: 1,
  sets: [set],
  reason: "Lighter",
};

describe("checking edits", () => {
  it.each([
    ["no edits", []],
    ["no reason", [{ ...rest, reason: " " }]],
    ["an exercise that is not there", [{ ...rest, exercise_number: 3 }]],
    ["an unknown action", [{ ...rest, action: "delete_routine" }]],
    [
      "an invented exercise",
      [{ action: "add_exercise", exercise_id: "x", sets: [set], reason: "r" }],
    ],
    ["a wild weight", [{ ...sets, sets: [{ ...set, weight_kg: 5000 }] }]],
    ["text for a number", [{ ...sets, sets: [{ ...set, reps: "6" }] }]],
    ["reps and a range", [{ ...sets, sets: [{ ...set, rep_start: 5, rep_end: 8 }] }]],
    ["half a range", [{ ...sets, sets: [{ ...set, reps: null, rep_start: 5 }] }]],
    ["reps for a timed exercise", [{ ...sets, exercise_number: 2 }]],
    ["the same edit twice", [rest, rest]],
    [
      "changing what it removes",
      [rest, { action: "remove_exercise", exercise_number: 1, reason: "r" }],
    ],
    [
      "an empty routine",
      [1, 2].map((exercise_number) => ({
        action: "remove_exercise",
        exercise_number,
        reason: "r",
      })),
    ],
  ])("refuses %s", (_, edits) => {
    expect(() => parse(...edits)).toThrow(EditError);
  });

  it("keeps everything an edit does not name", () => {
    const before = makeRoutine();
    const after = applyEdits(before, parse(rest), exercises);
    expect(after).toEqual({
      ...before,
      exercises: [{ ...before.exercises[0], rest_seconds: 150 }, before.exercises[1]],
    });
    expect(before).toEqual(makeRoutine());
  });

  it("numbers exercises as they were, even when an earlier one goes", () => {
    const edits = parse(
      { action: "remove_exercise", exercise_number: 1, reason: "r" },
      { ...rest, exercise_number: 2 },
      { action: "add_exercise", exercise_id: "row", sets: [set], reason: "r" },
    );
    const { exercises: list } = applyEdits(makeRoutine(), edits, exercises);
    expect(list.map(({ title, rest_seconds }) => [title, rest_seconds])).toEqual([
      ["Plank", 150],
      ["Row", null],
    ]);
  });

  it("warns about weights never lifted and notes that go", () => {
    const heavy = { ...set, weight_kg: 120 };
    const workout = {
      id: "w",
      title: "",
      start_time: "",
      end_time: "",
      updated_at: "",
      exercises: [
        {
          title: "Bench",
          exercise_template_id: "bench",
          sets: [{ type: "normal" as const, weight_kg: 90, reps: 3 }],
        },
      ],
    };
    const [first, second] = viewEdits(
      makeRoutine(),
      [
        ...parse({ ...sets, sets: [heavy] }),
        ...parse({
          action: "replace_exercise",
          exercise_number: 1,
          exercise_id: "row",
          sets: [heavy],
          reason: "r",
        }),
      ],
      exercises,
      [workout],
    );
    expect(first).toMatchObject({ heavierThan: 90, losesNotes: false });
    expect(second).toMatchObject({ heavierThan: null, losesNotes: true });
  });
});

describe("writing to Hevy", () => {
  let hevy: HevyRoutine;
  let puts: number;

  beforeEach(() => {
    hevy = makeRoutine();
    puts = 0;
    vi.stubEnv("SESSION_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
    vi.stubGlobal("fetch", async (_: URL, init: RequestInit) => {
      if (init.method === "PUT") {
        puts += 1;
        const { routine } = JSON.parse(String(init.body)) as { routine: HevyRoutine };
        hevy = { ...hevy, ...routine };
      }
      return Response.json({ routine: hevy });
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const propose = () =>
    sealProposal(
      "me",
      makeRoutine(),
      parse(rest, sets),
      (id) => exercises.get(id)!.title,
    );

  it("writes only the approved edits, keeps notes, and can undo", async () => {
    const result = await applyProposal("token", "me", propose(), [0]);
    expect(result.status).toBe("written");
    expect(hevy.exercises[0].rest_seconds).toBe(150);
    expect(hevy.exercises[0].sets).toHaveLength(2);
    expect(hevy.exercises[0].pinned_notes).toEqual([{ content: "Elbows in" }]);
    expect(hevy.exercises[1].pinned_notes).toEqual([{ content: "Old style note" }]);

    const undo = "undo" in result ? result.undo : "";
    expect((await undoProposal("token", "me", undo)).status).toBe("undone");
    expect(toUpdate(hevy)).toEqual(toUpdate(makeRoutine()));
  });

  it("refuses when the routine changed in Hevy since", async () => {
    hevy.exercises[0].sets[1].weight_kg = 82.5;
    expect((await applyProposal("token", "me", propose(), [0])).status).toBe("refused");
    expect(puts).toBe(0);
  });

  it("refuses to undo over a later edit", async () => {
    const result = await applyProposal("token", "me", propose(), [0]);
    hevy.title = "Push day";
    const undo = "undo" in result ? result.undo : "";
    expect((await undoProposal("token", "me", undo)).status).toBe("refused");
    expect(puts).toBe(1);
  });

  it("refuses other people, old, altered and empty approvals", async () => {
    const token = propose();
    const statuses = [
      await applyProposal("token", "someone else", token, [0]),
      await applyProposal("token", "me", `${token.slice(0, -4)}AAAA`, [0]),
      await applyProposal("token", "me", "made up", [0]),
      await applyProposal("token", "me", token, []),
      await applyProposal("token", "me", token, [9]),
      await undoProposal("token", "me", token),
    ].map(({ status }) => status);
    expect(new Set(statuses)).toEqual(new Set(["refused"]));
    vi.useFakeTimers({ now: Date.now() + 3 * 60 * 60_000 });
    expect((await applyProposal("token", "me", token, [0])).status).toBe("refused");
    expect(puts).toBe(0);
  });

  it("ignores what Hevy rewrites on save", () => {
    const saved = makeRoutine();
    saved.updated_at = "2027-01-01T00:00:00Z";
    saved.exercises[0].sets[1].weight_kg = 80.02;
    expect(isSameRoutine(saved, makeRoutine())).toBe(true);
  });
});
