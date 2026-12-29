import { getFreshSession } from "@/lib/hevy/fresh-session";
import { explainHevyError, fail, readPost, SIGNED_OUT } from "@/lib/http";
import { getSampleTraining } from "@/lib/sample/data";
import { toRows, type TrainingData } from "@/lib/sql/rows";
import { QueryError, Sandbox } from "@/lib/sql/sandbox";
import { getTraining } from "@/lib/training";

/** The lifter's own query, in the same sandbox the coach uses. */
export async function POST(request: Request) {
  const body = await readPost(request);
  if (!body || typeof body.sql !== "string" || !body.sql.trim()) {
    return fail(400, "Write a query first.");
  }
  let data: TrainingData;
  if (body.sample === true) {
    data = getSampleTraining();
  } else {
    try {
      const session = await getFreshSession();
      if (!session) {
        return fail(401, SIGNED_OUT);
      }
      data = await getTraining(session);
    } catch (error) {
      console.error(
        "Reading Hevy failed:",
        error instanceof Error ? error.message : "unknown",
      );
      return fail(502, explainHevyError(error));
    }
  }
  const sandbox = new Sandbox(toRows(data));
  try {
    return Response.json(await sandbox.query(body.sql));
  } catch (error) {
    return error instanceof QueryError
      ? fail(422, error.message)
      : fail(500, "The query could not be run.");
  } finally {
    await sandbox.close();
  }
}
