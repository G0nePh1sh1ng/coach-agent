import type {
  HevyExerciseTemplate,
  HevyRoutine,
  HevyRoutineExercise,
  HevyRoutineSet,
  HevySetType,
} from "@/lib/hevy/types";

export interface PlannedSet {
  type: HevySetType;
  weight_kg: number | null;
  reps: number | null;
  rep_start: number | null;
  rep_end: number | null;
}

/** Exercise numbers count from 1 in the routine as it is before any edit. */
export type Edit = { reason: string } & (
  | { action: "change_sets"; exercise_number: number; sets: PlannedSet[] }
  | { action: "change_rest"; exercise_number: number; rest_seconds: number }
  | {
      action: "replace_exercise";
      exercise_number: number;
      exercise_id: string;
      sets: PlannedSet[];
    }
  | { action: "remove_exercise"; exercise_number: number }
  | {
      action: "add_exercise";
      exercise_id: string;
      sets: PlannedSet[];
      rest_seconds: number | null;
    }
);

export class EditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EditError";
  }
}

const MAX_EDITS = 12;
const MAX_SETS = 12;
const MAX_REPS = 100;
const MAX_WEIGHT_KG = 600;
const MAX_REST_SECONDS = 900;
const SET_TYPES: HevySetType[] = ["warmup", "normal", "failure", "dropset"];

/**
 * Checks what the model proposed. Anything odd is an error the model can read and fix.
 * Nothing is quietly corrected, because the lifter would approve something else.
 */
export function parseEdits(
  value: unknown,
  routine: HevyRoutine,
  exercises: Map<string, HevyExerciseTemplate>,
): Edit[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new EditError("edits must be a list with at least one edit.");
  }
  if (value.length > MAX_EDITS) {
    throw new EditError(`Propose at most ${MAX_EDITS} edits at once.`);
  }
  const seen = new Set<string>();
  const removed = new Set<number>();
  const edits = value.map((entry: unknown, index): Edit => {
    const where = `Edit ${index + 1}`;
    const raw = (typeof entry === "object" && entry !== null ? entry : {}) as Record<
      string,
      unknown
    >;
    const reason =
      typeof raw.reason === "string" ? raw.reason.trim().slice(0, 300) : "";
    if (!reason) {
      throw new EditError(`${where}: give a reason.`);
    }

    const exerciseNumber = () => {
      const number = raw.exercise_number;
      if (
        !Number.isInteger(number) ||
        (number as number) < 1 ||
        (number as number) > routine.exercises.length
      ) {
        throw new EditError(
          `${where}: exercise_number must be 1 to ${routine.exercises.length}.`,
        );
      }
      const key = `${String(raw.action)}:${String(number)}`;
      if (seen.has(key)) {
        throw new EditError(`${where}: repeats an earlier edit of the same exercise.`);
      }
      seen.add(key);
      return number as number;
    };
    const exerciseId = () => {
      const id = raw.exercise_id;
      if (typeof id !== "string" || !exercises.has(id)) {
        throw new EditError(
          `${where}: exercise_id is not in the exercises table. Look it up with run_sql.`,
        );
      }
      checkCountsReps(exercises.get(id), where);
      return id;
    };

    switch (raw.action) {
      case "change_sets": {
        const number = exerciseNumber();
        const { exercise_template_id: id } = routine.exercises[number - 1];
        checkCountsReps(exercises.get(id), where);
        return {
          action: "change_sets",
          reason,
          exercise_number: number,
          sets: parseSets(raw.sets, where),
        };
      }
      case "change_rest":
        return {
          action: "change_rest",
          reason,
          exercise_number: exerciseNumber(),
          rest_seconds: parseRest(raw.rest_seconds, where),
        };
      case "replace_exercise":
        return {
          action: "replace_exercise",
          reason,
          exercise_number: exerciseNumber(),
          exercise_id: exerciseId(),
          sets: parseSets(raw.sets, where),
        };
      case "remove_exercise": {
        const number = exerciseNumber();
        removed.add(number);
        return { action: "remove_exercise", reason, exercise_number: number };
      }
      case "add_exercise":
        return {
          action: "add_exercise",
          reason,
          exercise_id: exerciseId(),
          sets: parseSets(raw.sets, where),
          rest_seconds:
            raw.rest_seconds === null || raw.rest_seconds === undefined
              ? null
              : parseRest(raw.rest_seconds, where),
        };
      default:
        throw new EditError(
          `${where}: action must be change_sets, change_rest, replace_exercise, remove_exercise or add_exercise.`,
        );
    }
  });

  for (const edit of edits) {
    if (
      edit.action !== "remove_exercise" &&
      edit.action !== "add_exercise" &&
      removed.has(edit.exercise_number)
    ) {
      throw new EditError(
        `Exercise ${edit.exercise_number} is both removed and changed. Pick one.`,
      );
    }
    if (
      edit.action === "change_sets" &&
      edits.some(
        (other) =>
          other.action === "replace_exercise" &&
          other.exercise_number === edit.exercise_number,
      )
    ) {
      throw new EditError(
        `Exercise ${edit.exercise_number} is replaced, so put its sets in that edit.`,
      );
    }
  }
  if (applyEdits(routine, edits, exercises).exercises.length === 0) {
    throw new EditError("That would leave the routine empty.");
  }
  return edits;
}

/** Planks and runs are planned in seconds or meters, which these edits cannot express. */
function checkCountsReps(exercise: HevyExerciseTemplate | undefined, where: string) {
  if (/duration|distance|floors|steps/i.test(exercise?.type ?? "")) {
    throw new EditError(
      `${where}: ${exercise!.title} is planned by time or distance. Its sets cannot be edited here.`,
    );
  }
}

function parseSets(value: unknown, where: string): PlannedSet[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SETS) {
    throw new EditError(`${where}: sets must list 1 to ${MAX_SETS} sets.`);
  }
  return value.map((entry: unknown) => {
    const raw = (typeof entry === "object" && entry !== null ? entry : {}) as Record<
      string,
      unknown
    >;
    const number = (name: string, low: number, high: number, isWhole = true) => {
      const given = raw[name];
      if (given === null || given === undefined) {
        return null;
      }
      if (
        typeof given !== "number" ||
        !(given >= low && given <= high) ||
        (isWhole && !Number.isInteger(given))
      ) {
        throw new EditError(
          `${where}: ${name} must be ${isWhole ? "a whole number" : "a number"} from ${low} to ${high}, or null.`,
        );
      }
      return given;
    };
    if (!SET_TYPES.includes(raw.type as HevySetType)) {
      throw new EditError(`${where}: set type must be ${SET_TYPES.join(", ")}.`);
    }
    const set: PlannedSet = {
      type: raw.type as HevySetType,
      weight_kg: number("weight_kg", 0, MAX_WEIGHT_KG, false),
      reps: number("reps", 1, MAX_REPS),
      rep_start: number("rep_start", 1, MAX_REPS),
      rep_end: number("rep_end", 1, MAX_REPS),
    };
    if ((set.rep_start === null) !== (set.rep_end === null)) {
      throw new EditError(`${where}: a rep range needs both rep_start and rep_end.`);
    }
    if (
      set.rep_start !== null &&
      set.rep_end !== null &&
      set.rep_start >= set.rep_end
    ) {
      throw new EditError(`${where}: rep_start must be below rep_end.`);
    }
    if (set.reps === null && set.rep_start === null) {
      throw new EditError(`${where}: every set needs reps or a rep range.`);
    }
    if (set.reps !== null && set.rep_start !== null) {
      throw new EditError(`${where}: use reps or a rep range, not both.`);
    }
    return set;
  });
}

function parseRest(value: unknown, where: string): number {
  if (
    !Number.isInteger(value) ||
    (value as number) < 0 ||
    (value as number) > MAX_REST_SECONDS
  ) {
    throw new EditError(`${where}: rest_seconds must be 0 to ${MAX_REST_SECONDS}.`);
  }
  return value as number;
}

/** Returns a new routine. Everything an edit does not name stays exactly as it was. */
export function applyEdits(
  routine: HevyRoutine,
  edits: Edit[],
  exercises: Map<string, Pick<HevyExerciseTemplate, "title">>,
): HevyRoutine {
  const titleOf = (id: string) => exercises.get(id)?.title ?? id;
  const kept = routine.exercises.flatMap((exercise, index): HevyRoutineExercise[] => {
    let next = exercise;
    for (const edit of edits) {
      if (edit.action === "add_exercise" || edit.exercise_number !== index + 1) {
        continue;
      }
      switch (edit.action) {
        case "remove_exercise":
          return [];
        case "change_rest":
          next = { ...next, rest_seconds: edit.rest_seconds };
          break;
        case "change_sets":
          next = { ...next, sets: edit.sets.map(toHevySet) };
          break;
        case "replace_exercise":
          next = {
            ...next,
            exercise_template_id: edit.exercise_id,
            title: titleOf(edit.exercise_id),
            // Notes were about the old exercise.
            pinned_notes: [],
            sets: edit.sets.map(toHevySet),
          };
          break;
      }
    }
    return [next];
  });
  const added = edits.flatMap((edit): HevyRoutineExercise[] =>
    edit.action === "add_exercise"
      ? [
          {
            title: titleOf(edit.exercise_id),
            exercise_template_id: edit.exercise_id,
            superset_id: null,
            rest_seconds: edit.rest_seconds,
            pinned_notes: [],
            sets: edit.sets.map(toHevySet),
          },
        ]
      : [],
  );
  return { ...routine, exercises: [...kept, ...added] };
}

function toHevySet(set: PlannedSet): HevyRoutineSet {
  return {
    type: set.type,
    weight_kg: set.weight_kg,
    reps: set.reps,
    rep_range:
      set.rep_start === null ? null : { start: set.rep_start, end: set.rep_end },
    distance_meters: null,
    duration_seconds: null,
    custom_metric: null,
  };
}
