import { askCoach, CoachError, isCoachReady } from "@/lib/coach/agent";
import type { CoachEvent, Turn, Unit } from "@/lib/coach/events";
import { takeQuestion } from "@/lib/coach/limits";
import { Notebook } from "@/lib/coach/notebook";
import { getFreshSession } from "@/lib/hevy/fresh-session";
import { saveSession } from "@/lib/hevy/session";
import { explainHevyError, fail, readPost, SIGNED_OUT } from "@/lib/http";
import { answerSample } from "@/lib/sample/coach";
import { getSampleTraining } from "@/lib/sample/data";
import type { TrainingData } from "@/lib/sql/rows";
import { getTraining } from "@/lib/training";

const MAX_QUESTION = 1_000;
const MAX_ANSWER = 6_000;
const MAX_TURNS = 6;
/** Counted from the start of the request, so it ends before the host cuts it off. */
const TIME_LIMIT_MS = 270_000;
export const maxDuration = 300;

/** Answers one question as a stream of events, one JSON object per line. */
export async function POST(request: Request) {
  const deadline = AbortSignal.timeout(TIME_LIMIT_MS);
  const body = await readPost(request);
  if (!body) {
    return fail(400, "That request was not valid.");
  }
  if (body.sample !== undefined) {
    const notebookFor = (emit: (event: CoachEvent) => void) =>
      new Notebook(getSampleTraining(), null, emit);
    return stream(request, deadline, async (emit) => {
      const notebook = notebookFor(emit);
      try {
        await answerSample(String(body.sample), notebook, emit);
      } finally {
        await notebook.close();
      }
    });
  }

  const question = text(body.question, MAX_QUESTION);
  if (!question) {
    return fail(400, "Write a question first.");
  }
  if (!isCoachReady()) {
    return fail(503, "The coach is not switched on for this copy of the app.");
  }
  let session;
  let data: TrainingData;
  try {
    session = await getFreshSession();
    if (!session) {
      return fail(401, SIGNED_OUT);
    }
    data = await getTraining(session);
  } catch (error) {
    logFailure("Reading Hevy", error);
    return fail(502, explainHevyError(error));
  }
  const taken = takeQuestion(session.userId, session.asked);
  if ("refusal" in taken) {
    return fail(429, taken.refusal);
  }
  await saveSession({ ...session, asked: taken.asked });

  const { userId, timeZone } = session;
  const unit: Unit = body.unit === "lb" ? "lb" : "kg";
  const history = parseHistory(body.history);
  return stream(request, deadline, async (emit, signal) => {
    const notebook = new Notebook(data, userId, emit);
    try {
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        dateStyle: "short",
      }).format(new Date());
      await askCoach({ question, history, unit, today, notebook, emit, signal });
    } finally {
      await notebook.close();
    }
  });
}

function stream(
  request: Request,
  deadline: AbortSignal,
  work: (emit: (event: CoachEvent) => void, signal: AbortSignal) => Promise<void>,
): Response {
  const left = new AbortController();
  const signal = AbortSignal.any([left.signal, request.signal, deadline]);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: CoachEvent) => {
        if (!left.signal.aborted) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      };
      try {
        await work(emit, signal);
      } catch (error) {
        if (!left.signal.aborted && !request.signal.aborted) {
          if (!(error instanceof CoachError) && !signal.aborted) {
            logFailure("Answering", error);
          }
          emit({
            type: "error",
            message:
              error instanceof CoachError
                ? error.message
                : signal.aborted
                  ? "That took too long. Try a narrower question."
                  : "Something went wrong on our side. Try again.",
          });
        }
      }
      if (!left.signal.aborted) {
        controller.close();
      }
    },
    cancel() {
      left.abort();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      // Stops proxies from holding the stream back until it is complete.
      "X-Accel-Buffering": "no",
    },
  });
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseHistory(value: unknown): Turn[] {
  return (Array.isArray(value) ? value : [])
    .slice(-MAX_TURNS)
    .map((entry: Record<string, unknown> | null) => ({
      question: text(entry?.question, MAX_QUESTION),
      answer: text(entry?.answer, MAX_ANSWER),
      note: text(entry?.note, MAX_ANSWER),
    }))
    .filter((turn) => turn.question && turn.answer);
}

function logFailure(what: string, error: unknown) {
  console.error(`${what} failed:`, error instanceof Error ? error.message : "unknown");
}
