import { connection, NextResponse } from "next/server";
import { getMissingOAuthConfiguration, getOAuthConfiguration } from "@/lib/hevy/config";
import { getFreshSession } from "@/lib/hevy/fresh-session";

/** Pages cannot set cookies, so an expired login passes through here on its way. */
export async function GET(request: Request) {
  await connection();
  if (getMissingOAuthConfiguration().length > 0) {
    return NextResponse.redirect(new URL("/connect", request.url));
  }
  const { appUrl } = getOAuthConfiguration();
  try {
    const session = await getFreshSession();
    return NextResponse.redirect(
      new URL(session ? "/coach?fresh=1" : "/connect?error=ended", appUrl),
    );
  } catch (error) {
    console.error(
      "Refresh failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.redirect(new URL("/connect?error=hevy_down", appUrl));
  }
}
