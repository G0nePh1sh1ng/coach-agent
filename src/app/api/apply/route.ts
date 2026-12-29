import { getFreshSession } from "@/lib/hevy/fresh-session";
import { explainHevyError, fail, readPost, SIGNED_OUT } from "@/lib/http";
import { applyProposal, undoProposal } from "@/lib/routines/apply";
import { forgetTraining } from "@/lib/training";

/**
 * The only route that can change Hevy. It needs a click by the signed-in lifter and a
 * sealed suggestion this server made for them. The coach has no way to call it.
 */
export async function POST(request: Request) {
  const body = await readPost(request);
  if (!body || typeof body.token !== "string") {
    return fail(400, "That request was not valid.");
  }
  let session;
  try {
    session = await getFreshSession();
  } catch (error) {
    return fail(502, explainHevyError(error));
  }
  if (!session) {
    return fail(401, SIGNED_OUT);
  }
  const { accessToken, userId } = session;
  try {
    const approved = Array.isArray(body.approved)
      ? body.approved.filter((entry) => Number.isInteger(entry))
      : [];
    return Response.json(
      body.action === "undo"
        ? await undoProposal(accessToken, userId, body.token)
        : await applyProposal(accessToken, userId, body.token, approved),
    );
  } catch (error) {
    console.error(
      "Writing a routine failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return fail(
      502,
      `${explainHevyError(error)} Check the routine in Hevy before you try again.`,
    );
  } finally {
    // The saved copy may now be out of date, even after an error.
    forgetTraining(userId);
  }
}
