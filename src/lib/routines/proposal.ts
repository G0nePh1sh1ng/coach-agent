import type {
  HevyExerciseTemplate,
  HevyRoutine,
  HevyRoutineExercise,
  HevyRoutineSet,
  HevyWorkout,
} from "@/lib/hevy/types";
import { applyEdits, type Edit } from "./edits";

export interface ExerciseView {
  title: string;
  rest_seconds: number | null;
  sets: HevyRoutineSet[];
}

export interface EditView {
  reason: string;
  before: ExerciseView | null;
  after: ExerciseView | null;
  /** The heaviest logged set, when a planned set goes above it. */
  heavierThan: number | null;
  /** Replacing an exercise drops the notes pinned to the old one. */
  losesNotes: boolean;
}

export interface Proposal {
  routine: string;
  summary: string;
  edits: EditView[];
  /** Sealed for the server that will write it. Null for the sample, which writes nothing. */
  token: string | null;
}

/** One before and after per edit, so each can be approved or left out alone. */
export function viewEdits(
  routine: HevyRoutine,
  edits: Edit[],
  exercises: Map<string, HevyExerciseTemplate>,
  workouts: HevyWorkout[],
): EditView[] {
  return edits.map((edit) => {
    const changed = applyEdits(routine, [edit], exercises).exercises;
    const before =
      edit.action === "add_exercise"
        ? null
        : routine.exercises[edit.exercise_number - 1];
    const after =
      edit.action === "remove_exercise"
        ? null
        : edit.action === "add_exercise"
          ? changed[changed.length - 1]
          : changed[edit.exercise_number - 1];
    return {
      reason: edit.reason,
      before: before && view(before),
      after: after && view(after),
      heavierThan:
        after && edit.action !== "change_rest" ? recordBeaten(after, workouts) : null,
      losesNotes:
        edit.action === "replace_exercise" && (before?.pinned_notes ?? []).length > 0,
    };
  });
}

function view({ title, rest_seconds, sets }: HevyRoutineExercise): ExerciseView {
  return { title, rest_seconds: rest_seconds ?? null, sets };
}

function recordBeaten(
  exercise: HevyRoutineExercise,
  workouts: HevyWorkout[],
): number | null {
  const planned = Math.max(0, ...exercise.sets.map((set) => set.weight_kg ?? 0));
  let heaviest = 0;
  for (const workout of workouts) {
    for (const done of workout.exercises ?? []) {
      if (done.exercise_template_id === exercise.exercise_template_id) {
        for (const set of done.sets) {
          heaviest = Math.max(heaviest, set.weight_kg ?? 0);
        }
      }
    }
  }
  return heaviest > 0 && planned > heaviest ? heaviest : null;
}
