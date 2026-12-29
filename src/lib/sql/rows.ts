import type { HevyExerciseTemplate, HevyRoutine, HevyWorkout } from "@/lib/hevy/types";
import type { Cell, TableRows } from "./schema";

const DAY_MS = 86_400_000;
/** Estimated maxes drift on long sets. */
const MAX_ESTIMATE_REPS = 12;

export interface TrainingData {
  workouts: HevyWorkout[];
  exercises: HevyExerciseTemplate[];
  routines: HevyRoutine[];
  timeZone: string;
}

/**
 * Notes and descriptions are left out on purpose. They can hold private remarks, or text
 * written by whoever shared a routine, and the coach does not need either.
 */
export function toRows({
  workouts,
  exercises,
  routines,
  timeZone,
}: TrainingData): TableRows {
  const muscles = new Map(
    exercises.map((entry) => [entry.id, entry.primary_muscle_group]),
  );
  const rows: TableRows = { workouts: [], sets: [], exercises: [], routine_sets: [] };
  const clock = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
  });

  for (const workout of workouts) {
    const start = new Date(workout.start_time);
    if (Number.isNaN(start.getTime())) {
      continue;
    }
    const parts = Object.fromEntries(
      clock.formatToParts(start).map((part) => [part.type, part.value]),
    );
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    const week = mondayOf(date);
    const length = workout.end_time
      ? Math.round((Date.parse(workout.end_time) - start.getTime()) / 60_000)
      : null;
    rows.workouts.push([
      workout.id,
      workout.title,
      date,
      week,
      Number(parts.hour),
      length !== null && length > 0 ? length : null,
    ]);
    (workout.exercises ?? []).forEach((exercise, exerciseIndex) => {
      const id = exercise.exercise_template_id ?? null;
      exercise.sets.forEach((set, setIndex) => {
        rows.sets.push([
          workout.id,
          date,
          week,
          id,
          exercise.title,
          (id && muscles.get(id)) ?? null,
          exerciseIndex + 1,
          setIndex + 1,
          set.type,
          set.weight_kg,
          set.reps,
          set.rpe ?? null,
          set.duration_seconds ?? null,
          set.distance_meters ?? null,
          set.type === "warmup" ? null : estimateMax(set.weight_kg, set.reps),
        ]);
      });
    });
  }

  rows.exercises = exercises.map((entry): Cell[] => [
    entry.id,
    entry.title,
    entry.type ?? null,
    entry.primary_muscle_group,
    entry.equipment ?? null,
  ]);

  for (const routine of routines) {
    routine.exercises.forEach((exercise, exerciseIndex) => {
      exercise.sets.forEach((set, setIndex) => {
        rows.routine_sets.push([
          routine.id,
          routine.title,
          exerciseIndex + 1,
          exercise.exercise_template_id,
          exercise.title,
          muscles.get(exercise.exercise_template_id) ?? null,
          exercise.rest_seconds ?? null,
          setIndex + 1,
          set.type,
          set.weight_kg ?? null,
          set.reps ?? null,
          set.rep_range?.start ?? null,
          set.rep_range?.end ?? null,
        ]);
      });
    });
  }
  return rows;
}

export function estimateMax(
  weightKg: number | null,
  reps: number | null,
): number | null {
  if (!weightKg || weightKg <= 0 || !reps || reps < 1 || reps > MAX_ESTIMATE_REPS) {
    return null;
  }
  const max = reps === 1 ? weightKg : weightKg * (1 + reps / 30);
  return Math.round(max * 10) / 10;
}

function mondayOf(date: string): string {
  const day = Date.parse(`${date}T00:00:00Z`);
  const sinceMonday = (new Date(day).getUTCDay() + 6) % 7;
  return new Date(day - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}
