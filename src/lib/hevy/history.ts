import "server-only";
import type { TrainingData } from "@/lib/sql/rows";
import { getExerciseTemplates, getRoutines, syncWorkoutEvents } from "./api-client";
import type { HevyWorkout, WorkoutEvent } from "./types";

export async function readTraining(
  accessToken: string,
  timeZone: string,
): Promise<TrainingData> {
  const [{ events }, exercises, routines] = await Promise.all([
    syncWorkoutEvents(accessToken),
    getExerciseTemplates(accessToken),
    getRoutines(accessToken),
  ]);
  return { workouts: latestWorkouts(events), exercises, routines, timeZone };
}

/** Events come newest first, so the first mention of a workout is its current state. */
export function latestWorkouts(events: WorkoutEvent[]): HevyWorkout[] {
  const seen = new Set<string>();
  const workouts: HevyWorkout[] = [];
  for (const event of events) {
    const id = event.type === "updated" ? event.workout.id : event.id;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    if (event.type === "updated") {
      workouts.push(event.workout);
    }
  }
  return workouts;
}
