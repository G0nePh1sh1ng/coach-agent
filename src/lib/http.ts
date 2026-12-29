import "server-only";
import { HevyApiError } from "./hevy/api-client";

const MAX_BODY_CHARACTERS = 400_000;

/** Same-site JSON posts only. Another website cannot make the browser send one of these. */
export async function readPost(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const site = request.headers.get("sec-fetch-site");
  if (
    (site && site !== "same-origin") ||
    !request.headers.get("content-type")?.startsWith("application/json")
  ) {
    return null;
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARACTERS) {
    return null;
  }
  try {
    const body: unknown = JSON.parse(raw);
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function fail(status: number, message: string): Response {
  return Response.json({ message }, { status });
}

export const SIGNED_OUT = "Your Hevy connection has ended. Connect again to go on.";

export function explainHevyError(error: unknown): string {
  const status = error instanceof HevyApiError ? error.status : 0;
  if (status === 401 || status === 403) {
    return "Hevy did not allow that. If you removed the app in Hevy, connect again.";
  }
  if (status === 404) {
    return "That routine is no longer in Hevy.";
  }
  if (status === 429) {
    return "Hevy is limiting requests right now. Wait five minutes and try again.";
  }
  return "Hevy did not answer as expected. Try again in a minute.";
}
