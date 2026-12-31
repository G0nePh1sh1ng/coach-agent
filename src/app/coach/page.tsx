import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CoachDesk, type Starter } from "@/components/coach-desk";
import { PageFrame } from "@/components/site-layout";
import { isCoachReady } from "@/lib/coach/agent";
import { isHevyReady } from "@/lib/hevy/fresh-session";
import { getSession, isExpiring, type Session } from "@/lib/hevy/session";
import { explainHevyError } from "@/lib/http";
import type { TrainingData } from "@/lib/sql/rows";
import { getTraining } from "@/lib/training";

export const metadata: Metadata = { title: "My log" };

/** Vercel's longest allowed time on the free plan, for people with years of workouts. */
export const maxDuration = 300;

const starters: Starter[] = [
  { question: "Which of my lifts have stopped going up?" },
  { question: "Which muscles do I train the least?" },
  { question: "Suggest one change to my next routine" },
];

export default async function CoachPage({ searchParams }: PageProps<"/coach">) {
  await connection();
  const session = isHevyReady() ? await getSession() : null;
  if (!session) {
    redirect("/connect");
  }
  // "fresh" means the login was renewed a moment ago, so short logins cannot loop.
  if (isExpiring(session) && !(await searchParams).fresh) {
    redirect("/api/hevy/refresh");
  }
  const result = await load(session);
  return (
    <PageFrame>
      <h1 className="text-2xl">Ask your log</h1>
      {typeof result === "string" ? (
        <section className="box mt-8 max-w-2xl" role="alert">
          <p>{result}</p>
          <Link className="button mt-5" href="/connect">
            Connect again
          </Link>
        </section>
      ) : result.workouts.length === 0 ? (
        <p className="box mt-8 max-w-2xl">
          There are no workouts in your Hevy log yet. Log a few, then come back.
        </p>
      ) : (
        <>
          <p className="mt-4 text-lg">
            {result.workouts.length.toLocaleString("en-US")} workouts and{" "}
            {result.routines.length}{" "}
            {result.routines.length === 1 ? "routine" : "routines"} read from Hevy.
          </p>
          <CoachDesk canAsk={isCoachReady()} isSample={false} starters={starters} />
        </>
      )}
      <form action="/api/hevy/disconnect" className="mt-14" method="post">
        <button className="text-link cursor-pointer" type="submit">
          Disconnect Hevy
        </button>
        <p className="mt-2 text-sm text-soft">
          Deletes your login right away. Any copy of your log in our server’s memory is
          gone within 15 minutes.
        </p>
      </form>
    </PageFrame>
  );
}

async function load(session: Session): Promise<TrainingData | string> {
  try {
    return await getTraining(session);
  } catch (error) {
    console.error(
      "Reading Hevy failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return explainHevyError(error);
  }
}
