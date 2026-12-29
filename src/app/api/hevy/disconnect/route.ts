import { NextResponse } from "next/server";
import { clearSession, getSession } from "@/lib/hevy/session";
import { forgetTraining } from "@/lib/training";

export async function POST(request: Request) {
  const session = await getSession();
  if (session) {
    forgetTraining(session.userId);
  }
  await clearSession();
  return NextResponse.redirect(new URL("/connect?done=1", request.url), 303);
}
