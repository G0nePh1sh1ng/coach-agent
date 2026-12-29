import { cacheLife } from "next/cache";
import Link from "next/link";
import { CoachDesk, type Starter } from "@/components/coach-desk";
import { PageFrame } from "@/components/site-layout";
import type { CoachEvent } from "@/lib/coach/events";
import { Notebook } from "@/lib/coach/notebook";
import { answerSample } from "@/lib/sample/coach";
import { getSampleTraining } from "@/lib/sample/data";

const starters: Starter[] = [
  { sample: "bench", question: "Why is my bench stuck?" },
  { sample: "hamstrings", question: "Am I training my hamstrings enough?" },
  { sample: "squat", question: "Is my squat still going up?" },
];

export default async function HomePage() {
  const events = await getFirstAnswer();
  return (
    <PageFrame>
      <div className="max-w-3xl">
        <h1 className="text-3xl">Ask your Hevy log why your bench is stuck</h1>
        <p className="mt-3 text-[1.0625rem]">
          Claude writes SQL against your workouts and answers from what comes back. You
          see every query. It can also edit a routine in Hevy, but only the lines you
          tick.
        </p>
        <p className="mt-3 text-[1.0625rem]">
          <Link className="text-link font-semibold" href="/coach">
            Connect Hevy and ask your own
          </Link>
          , or read the example below. That lifter is made up and the answers were
          written in advance. The queries are real.
        </p>
      </div>
      <CoachDesk
        canAsk
        isSample
        shown={{ question: starters[0].question, events }}
        starters={starters}
      />
    </PageFrame>
  );
}

/** Worked out once, at build time, so the page opens with an answer on it. */
async function getFirstAnswer(): Promise<CoachEvent[]> {
  "use cache";
  cacheLife("max");
  const events: CoachEvent[] = [];
  const emit = (event: CoachEvent) => void events.push(event);
  const notebook = new Notebook(getSampleTraining(), null, emit);
  try {
    await answerSample("bench", notebook, emit);
  } finally {
    await notebook.close();
  }
  return events;
}
