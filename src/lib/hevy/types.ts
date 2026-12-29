export type HevySetType = "normal" | "warmup" | "failure" | "dropset";

export interface HevyWorkoutSet {
  type: HevySetType;
  weight_kg: number | null;
  reps: number | null;
  distance_meters?: number | null;
  duration_seconds?: number | null;
  rpe?: number | null;
}

export interface HevyWorkoutExercise {
  title: string;
  exercise_template_id?: string;
  sets: HevyWorkoutSet[];
}

export interface HevyWorkout {
  id: string;
  title: string;
  start_time: string;
  end_time?: string;
  updated_at: string;
  exercises?: HevyWorkoutExercise[];
}

export interface UpdatedWorkoutEvent {
  type: "updated";
  workout: HevyWorkout;
}

export interface DeletedWorkoutEvent {
  type: "deleted";
  id: string;
  deleted_at?: string;
}

export type WorkoutEvent = UpdatedWorkoutEvent | DeletedWorkoutEvent;

export interface PaginatedWorkoutEvents {
  page: number;
  page_count: number;
  events: WorkoutEvent[];
}

export interface WorkoutEventsSync {
  events: WorkoutEvent[];
  nextCursor: string;
}

export interface HevyExerciseTemplate {
  id: string;
  title: string;
  primary_muscle_group: string;
  type?: string;
  equipment?: string;
}

export interface HevyRoutineSet {
  type: HevySetType;
  weight_kg?: number | null;
  reps?: number | null;
  rep_range?: { start: number | null; end: number | null } | null;
  distance_meters?: number | null;
  duration_seconds?: number | null;
  custom_metric?: number | null;
}

export interface HevyRoutineExercise {
  title: string;
  exercise_template_id: string;
  superset_id?: number | null;
  rest_seconds?: number | null;
  pinned_notes?: Array<{ content: string }>;
  /** Hevy's older single note. Only used when pinned_notes is missing. */
  notes?: string | null;
  sets: HevyRoutineSet[];
}

export interface HevyRoutine {
  id: string;
  title: string;
  folder_id?: number | null;
  updated_at: string;
  exercises: HevyRoutineExercise[];
}
