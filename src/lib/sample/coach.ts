import "server-only";
import type { Emit } from "@/lib/coach/events";
import type { Notebook } from "@/lib/coach/notebook";
import type { Cell } from "@/lib/sql/schema";
import { SAMPLE_TODAY } from "./data";

/**
 * The sample costs nothing to run: what the coach says is written in advance. The queries
 * are real, run on the made-up log, and every number below is read from their results.
 */
type Script = (notebook: Notebook, say: (text: string) => void) => Promise<void>;

const BENCH = "79D0BB3A";
const SQUAT = "D04AC939";
const LEG_CURL = "SAMPLE05";

const SCRIPTS: Record<string, Script> = {
  async bench(notebook, say) {
    const weeks = await read(
      notebook,
      "First, is the bench really stuck? Best estimated max, four weeks at a time.",
      `SELECT min(date) AS from_date,
       max(weight_kg) AS heaviest_kg,
       max(e1rm_kg) AS best_e1rm_kg
FROM sets
WHERE exercise_id = '${BENCH}'
GROUP BY cast((julianday('${SAMPLE_TODAY}') - julianday(date)) / 28 AS integer)
ORDER BY from_date`,
    );
    const sets = await read(
      notebook,
      "It is flat. Now, what happens inside a session? Reps and effort by set, last eight weeks.",
      `SELECT set_number,
       round(avg(reps), 1) AS avg_reps,
       round(avg(rpe), 1) AS avg_rpe,
       count(*) AS sets
FROM sets
WHERE exercise_id = '${BENCH}'
  AND date > date('${SAMPLE_TODAY}', '-56 days')
GROUP BY set_number
ORDER BY set_number`,
    );
    const plans = await read(
      notebook,
      "Reps fall off fast. What do the saved routines ask for?",
      `SELECT routine, exercise_number, count(*) AS sets,
       max(weight_kg) AS weight_kg, rep_start, rep_end, rest_seconds
FROM routine_sets
WHERE exercise_id = '${BENCH}'
GROUP BY routine_id`,
    );
    const best = weeks.map((row) => Number(row[2]));
    const first = sets[0];
    const last = sets[sets.length - 1];
    const plan = plans[0];
    say(
      `Most likely fatigue inside the session. You get ${first[1]} reps on set 1 and ${last[1]} on set ${last[0]} [2].

Your best estimated bench max has stayed between ${Math.min(...best.slice(-3))} and ${Math.max(...best.slice(-3))} kg for about 12 weeks [1]. Your routine asks for ${plan[4]} to ${plan[5]} reps with ${plan[6]} seconds of rest [3], so most sets miss the target, and set ${last[0]} averages an effort of ${last[2]} out of 10 [2].

I would rest longer and take a little weight off for a few weeks. The log cannot rule out sleep, food or stress.`,
    );
    const set = {
      type: "normal",
      weight_kg: 82.5,
      reps: null,
      rep_start: 5,
      rep_end: 7,
    };
    notebook.propose("sample-upper-a", "Longer rest and 5 kg less on the bench.", [
      {
        action: "change_rest",
        exercise_number: 1,
        rest_seconds: 180,
        reason: `Reps drop from ${first[1]} to ${last[1]} across your sets with ${plan[6]} seconds of rest.`,
      },
      {
        action: "change_sets",
        exercise_number: 1,
        sets: [set, set, set, set],
        reason: "5 kg lighter should put all four sets back inside 5 to 7 reps.",
      },
    ]);
  },

  async hamstrings(notebook, say) {
    const muscles = await read(
      notebook,
      "Working sets per muscle in a normal week, over the last eight weeks.",
      `SELECT muscle, round(count(*) / 8.0, 1) AS sets_per_week
FROM sets
WHERE set_type <> 'warmup'
  AND date > date('${SAMPLE_TODAY}', '-56 days')
GROUP BY muscle
ORDER BY sets_per_week DESC`,
    );
    const plans = await read(
      notebook,
      "Where do the leg days plan hamstring work?",
      `SELECT routine,
       sum(muscle = 'quadriceps') AS quad_sets,
       sum(muscle = 'hamstrings') AS hamstring_sets
FROM routine_sets
WHERE routine LIKE 'Lower%'
GROUP BY routine_id`,
    );
    const lately = await read(
      notebook,
      "What weight and reps does the leg curl sit at now?",
      `SELECT date, weight_kg, group_concat(reps, ', ') AS reps
FROM sets
WHERE exercise_id = '${LEG_CURL}'
GROUP BY workout_id
ORDER BY date DESC
LIMIT 4`,
    );
    const per = (muscle: string) =>
      Number(muscles.find((row) => row[0] === muscle)?.[1] ?? 0);
    const without = plans.find((row) => row[2] === 0);
    const weight = Number(lately[0][1]);
    say(
      `Less than the rest of your legs. You average ${per("hamstrings")} hamstring sets a week against ${per("quadriceps")} for quads [1]. Only one of your two leg days has any: ${String(without?.[0])} has none [2].

General training advice, not something your log shows, is that most muscles do well on roughly 10 or more hard sets a week. Adding leg curls to ${String(without?.[0])} would double what you do now. I kept the ${weight} kg you already handle [3].`,
    );
    const set = {
      type: "normal",
      weight_kg: weight,
      reps: null,
      rep_start: 10,
      rep_end: 12,
    };
    notebook.propose("sample-lower-b", "Train hamstrings on both leg days.", [
      {
        action: "add_exercise",
        exercise_id: LEG_CURL,
        sets: [set, set, set],
        rest_seconds: 90,
        reason: `${String(without?.[0])} has ${String(without?.[1])} quad sets and no hamstring work.`,
      },
    ]);
  },

  async squat(notebook, say) {
    const months = await read(
      notebook,
      "Best squat and estimated max in each month.",
      `SELECT strftime('%Y-%m', date) AS month,
       max(weight_kg) AS heaviest_kg,
       max(e1rm_kg) AS best_e1rm_kg,
       count(DISTINCT workout_id) AS sessions
FROM sets
WHERE exercise_id = '${SQUAT}'
GROUP BY month
ORDER BY month`,
    );
    const effort = await read(
      notebook,
      "Is there anything left in the tank? Effort on squats, last four weeks.",
      `SELECT round(avg(rpe), 1) AS avg_rpe, max(rpe) AS hardest, count(*) AS sets
FROM sets
WHERE exercise_id = '${SQUAT}'
  AND date > date('${SAMPLE_TODAY}', '-28 days')`,
    );
    const first = months[0];
    const last = months[months.length - 1];
    say(
      `Yes. Your best estimated squat max went from ${first[2]} kg in ${monthName(first[0])} to ${last[2]} kg in ${monthName(last[0])} [1]. Your sets average ${effort[0][0]} out of 10 for effort [2], so you are not at your limit yet.

I would leave the squat alone. There is nothing here to fix, so I have no change to suggest.`,
    );
  },
};

export const SAMPLE_IDS = Object.keys(SCRIPTS);

export async function answerSample(
  id: string,
  notebook: Notebook,
  emit: Emit,
): Promise<void> {
  const script = Object.hasOwn(SCRIPTS, id) ? SCRIPTS[id] : undefined;
  if (!script) {
    emit({
      type: "error",
      message:
        "The example answers only the three questions shown. Your own SQL works.",
    });
    return;
  }
  await script(notebook, (text) => emit({ type: "text", text }));
}

async function read(
  notebook: Notebook,
  purpose: string,
  sql: string,
): Promise<Cell[][]> {
  const answer = await notebook.query(purpose, sql);
  if ("error" in answer) {
    throw new Error(`A sample query failed: ${answer.error}`);
  }
  return answer.result.rows;
}

function monthName(month: Cell): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(`${String(month)}-01T00:00:00Z`),
  );
}
