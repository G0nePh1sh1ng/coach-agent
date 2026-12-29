import type {
  HevyExerciseTemplate,
  HevyRoutine,
  HevyWorkout,
  HevyWorkoutExercise,
} from "@/lib/hevy/types";
import type { TrainingData } from "@/lib/sql/rows";

export const SAMPLE_TODAY = "2026-12-27";
const DAY_MS = 86_400_000;
const WEEKS = 24;
/** Bench stops moving here. */
const STALL_WEEK = 14;

const EXERCISES: HevyExerciseTemplate[] = (
  [
    ["79D0BB3A", "Bench Press (Barbell)", "chest", "barbell"],
    ["SAMPLE01", "Incline Bench Press (Dumbbell)", "chest", "dumbbell"],
    ["55E6546F", "Bent Over Row (Barbell)", "upper_back", "barbell"],
    ["SAMPLE02", "Lat Pulldown (Cable)", "lats", "machine"],
    ["SAMPLE03", "Overhead Press (Barbell)", "shoulders", "barbell"],
    ["D04AC939", "Squat (Barbell)", "quadriceps", "barbell"],
    ["SAMPLE04", "Leg Press (Machine)", "quadriceps", "machine"],
    ["SAMPLE05", "Seated Leg Curl (Machine)", "hamstrings", "machine"],
    ["SAMPLE06", "Romanian Deadlift (Barbell)", "hamstrings", "barbell"],
    ["SAMPLE07", "Standing Calf Raise (Machine)", "calves", "machine"],
    ["SAMPLE08", "Bicep Curl (Dumbbell)", "biceps", "dumbbell"],
  ] as const
).map(([id, title, primary_muscle_group, equipment]) => ({
  id,
  title,
  primary_muscle_group,
  equipment,
  type: "weight_reps",
}));

type Plan = [
  id: string,
  sets: number,
  weight: number,
  start: number,
  end: number,
  rest: number,
];

const ROUTINES: Array<{ id: string; title: string; day: number; plan: Plan[] }> = [
  {
    id: "sample-upper-a",
    title: "Upper A",
    day: 0,
    plan: [
      ["79D0BB3A", 4, 87.5, 5, 7, 120],
      ["55E6546F", 4, 75, 6, 8, 120],
      ["SAMPLE01", 3, 28, 8, 10, 90],
      ["SAMPLE02", 3, 65, 8, 10, 90],
    ],
  },
  {
    id: "sample-lower-a",
    title: "Lower A",
    day: 1,
    plan: [
      ["D04AC939", 4, 117.5, 5, 7, 180],
      ["SAMPLE04", 3, 180, 8, 10, 120],
      ["SAMPLE05", 3, 45, 10, 12, 90],
    ],
  },
  {
    id: "sample-upper-b",
    title: "Upper B",
    day: 3,
    plan: [
      ["SAMPLE03", 4, 50, 5, 7, 120],
      ["79D0BB3A", 4, 87.5, 5, 7, 120],
      ["SAMPLE02", 4, 65, 8, 10, 90],
      ["SAMPLE08", 3, 14, 10, 12, 60],
    ],
  },
  {
    id: "sample-lower-b",
    title: "Lower B",
    day: 4,
    plan: [
      ["D04AC939", 3, 110, 6, 8, 180],
      ["SAMPLE04", 4, 180, 8, 10, 120],
      ["SAMPLE07", 4, 80, 10, 12, 60],
    ],
  },
];

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

function build(): TrainingData {
  const random = seededRandom(11);
  const titles = new Map(EXERCISES.map(({ id, title }) => [id, title]));
  const lastMonday = Date.parse(SAMPLE_TODAY) - 6 * DAY_MS;
  const workouts: HevyWorkout[] = [];

  for (let week = 0; week < WEEKS; week += 1) {
    for (const { id: routineId, title, day, plan } of ROUTINES) {
      if (random() < 0.07 && week < WEEKS - 2) {
        continue;
      }
      const start = lastMonday - (WEEKS - 1 - week) * 7 * DAY_MS + day * DAY_MS;
      const exercises = plan.map(
        ([id, sets, target, low, high]): HevyWorkoutExercise => {
          const isBench = id === "79D0BB3A";
          const step = target >= 100 ? 5 : target >= 40 ? 2.5 : 2;
          const behind = isBench
            ? Math.max(0, STALL_WEEK - week)
            : Math.max(0, WEEKS - 3 - week);
          const weight = Math.max(step * 2, target - Math.floor(behind / 4) * step);
          const isStalled = isBench && week >= STALL_WEEK;
          // On the bench every set is a grind, so reps drop from set to set.
          const reps = Array.from({ length: sets }, (_, index) =>
            isStalled
              ? Math.max(3, high - 1 - index - (random() < 0.35 ? 1 : 0))
              : Math.min(
                  high,
                  low + 1 + Math.floor(random() * 2) + (behind % 4 === 0 ? 1 : 0),
                ),
          );
          return {
            title: titles.get(id)!,
            exercise_template_id: id,
            sets: reps.map((count, index) => ({
              type: "normal" as const,
              weight_kg: weight,
              reps: count,
              rpe: isStalled ? (index === 0 ? 9 : 10) : count >= high ? 8 : 8.5,
            })),
          };
        },
      );
      const time = new Date(start + 18 * 3_600_000).toISOString();
      workouts.push({
        id: `${routineId}-${week}`,
        title,
        start_time: time,
        end_time: new Date(start + 18 * 3_600_000 + 62 * 60_000).toISOString(),
        updated_at: time,
        exercises,
      });
    }
  }

  const routines: HevyRoutine[] = ROUTINES.map(({ id, title, plan }) => ({
    id,
    title,
    folder_id: null,
    updated_at: `${SAMPLE_TODAY}T00:00:00Z`,
    exercises: plan.map(([exerciseId, sets, weight, start, end, rest]) => ({
      title: titles.get(exerciseId)!,
      exercise_template_id: exerciseId,
      superset_id: null,
      rest_seconds: rest,
      pinned_notes: [],
      sets: Array.from({ length: sets }, () => ({
        type: "normal" as const,
        weight_kg: weight,
        reps: null,
        rep_range: { start, end },
      })),
    })),
  }));
  return { workouts, exercises: EXERCISES, routines, timeZone: "UTC" };
}

let data: TrainingData | undefined;

/** A made-up lifter. The bench is stuck and the hamstrings get little work. */
export function getSampleTraining(): TrainingData {
  data ??= build();
  return data;
}
