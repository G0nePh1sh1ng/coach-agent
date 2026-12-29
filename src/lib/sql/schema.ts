/** What the coach and the lifter can query. Shown on the page and given to the model. */
export const TABLES = [
  {
    name: "workouts",
    about: "one row per workout",
    columns: {
      workout_id: "text",
      title: "text",
      date: "text, YYYY-MM-DD in the lifter's time zone",
      week: "text, the Monday that starts the week",
      hour: "integer, 0 to 23",
      minutes: "integer, null if unknown",
    },
  },
  {
    name: "sets",
    about: "one row per logged set, warmups included",
    columns: {
      workout_id: "text",
      date: "text",
      week: "text",
      exercise_id: "text",
      exercise: "text",
      muscle: "text, main muscle, such as chest or quadriceps",
      exercise_number: "integer, order in the workout from 1",
      set_number: "integer, order in the exercise from 1",
      set_type: "text: normal, warmup, dropset or failure",
      weight_kg: "real, null for bodyweight",
      reps: "integer",
      rpe: "real, null if not logged",
      seconds: "real, for timed sets",
      meters: "real, for distance",
      e1rm_kg: "real, Epley estimate, null for warmups and sets over 12 reps",
    },
  },
  {
    name: "exercises",
    about: "every exercise in the lifter's Hevy library, done or not",
    columns: {
      exercise_id: "text",
      title: "text",
      type: "text",
      muscle: "text",
      equipment: "text",
    },
  },
  {
    name: "routine_sets",
    about: "the saved routines, one row per planned set",
    columns: {
      routine_id: "text",
      routine: "text",
      exercise_number: "integer, from 1",
      exercise_id: "text",
      exercise: "text",
      muscle: "text",
      rest_seconds: "integer",
      set_number: "integer, from 1",
      set_type: "text",
      weight_kg: "real",
      reps: "integer",
      rep_start: "integer, for rep ranges",
      rep_end: "integer",
    },
  },
] as const;

export type TableName = (typeof TABLES)[number]["name"];
export type Cell = string | number | null;
export type TableRows = Record<TableName, Cell[][]>;

export function createStatements(): string[] {
  return TABLES.map(
    ({ name, columns }) =>
      `CREATE TABLE ${name} (${Object.entries(columns)
        .map(([column, about]) => `${column} ${about.match(/^\w+/)![0].toUpperCase()}`)
        .join(", ")})`,
  );
}

export function describeSchema(): string {
  return TABLES.map(
    ({ name, about, columns }) =>
      `${name}: ${about}\n${Object.entries(columns)
        .map(([column, detail]) => `  ${column} (${detail})`)
        .join("\n")}`,
  ).join("\n\n");
}
