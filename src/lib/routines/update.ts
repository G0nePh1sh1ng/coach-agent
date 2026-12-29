import type { RoutineUpdate } from "@/lib/hevy/api-client";
import type { HevyRoutine } from "@/lib/hevy/types";

/** Hevy replaces the whole routine, so everything it can hold is sent back. */
export function toUpdate(routine: HevyRoutine): RoutineUpdate {
  return {
    title: routine.title,
    ...(routine.folder_id === undefined ? {} : { folder_id: routine.folder_id }),
    exercises: routine.exercises.map((exercise) => ({
      exercise_template_id: exercise.exercise_template_id,
      superset_id: exercise.superset_id ?? null,
      rest_seconds: exercise.rest_seconds ?? null,
      pinned_notes: (exercise.pinned_notes ?? [{ content: exercise.notes ?? "" }])
        .filter(({ content }) => content)
        .map(({ content }) => ({ content })),
      sets: exercise.sets.map((set) => ({
        type: set.type,
        weight_kg: set.weight_kg ?? null,
        reps: set.reps ?? null,
        rep_range:
          set.rep_range && (set.rep_range.start !== null || set.rep_range.end !== null)
            ? { start: set.rep_range.start ?? null, end: set.rep_range.end ?? null }
            : null,
        distance_meters: set.distance_meters ?? null,
        duration_seconds: set.duration_seconds ?? null,
        custom_metric: set.custom_metric ?? null,
      })),
    })),
  };
}

/** Two routines that would train the same. Ignores IDs and dates Hevy rewrites on save. */
export function isSameRoutine(left: HevyRoutine, right: HevyRoutine): boolean {
  return JSON.stringify(comparable(left)) === JSON.stringify(comparable(right));
}

function comparable(routine: HevyRoutine) {
  const update = toUpdate(routine);
  return {
    ...update,
    folder_id: routine.folder_id ?? null,
    exercises: update.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({
        ...set,
        // Hevy may store kilograms with rounding.
        weight_kg: set.weight_kg == null ? null : Math.round(set.weight_kg * 10) / 10,
      })),
    })),
  };
}
