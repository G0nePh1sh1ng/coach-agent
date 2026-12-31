import { connection, NextResponse } from "next/server";
import { getMissingOAuthConfiguration, getOAuthConfiguration } from "@/lib/hevy/config";
import { getFreshSession } from "@/lib/hevy/fresh-session";
import { clearSession } from "@/lib/hevy/session";

/** Pages cannot set cookies, so an expired login passes through here on its way. */
export async function GET(request: Request) {
  await connection();
  if (getMissingOAuthConfiguration().length > 0) {
    return new Response(null, { status: 303, headers: { Location: "/connect" } });
  }
  const { appUrl } = getOAuthConfiguration();
  try {
    if (await getFreshSession()) {
      return NextResponse.redirect(new URL("/coach?fresh=1", appUrl));
    }
    if (!new URL(request.url).searchParams.has("again")) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      return NextResponse.redirect(new URL("/api/hevy/refresh?again=1", appUrl));
    }
    await clearSession();
    return NextResponse.redirect(new URL("/connect?error=ended", appUrl));
  } catch (error) {
    console.error(
      "Refresh failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.redirect(new URL("/connect?error=hevy_down", appUrl));
  }
}
