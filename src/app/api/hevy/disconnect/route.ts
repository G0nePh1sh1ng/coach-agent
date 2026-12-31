import { clearSession, getSession } from "@/lib/hevy/session";
import { forgetTraining } from "@/lib/training";

export async function POST() {
  const session = await getSession();
  if (session) {
    forgetTraining(session.userId);
  }
  await clearSession();
  return new Response(null, { status: 303, headers: { Location: "/connect?done=1" } });
}
