import Link from "next/link";
import { PageFrame } from "@/components/site-layout";

export default function HomePage() {
  return (
    <PageFrame>
      <h1 className="max-w-3xl text-4xl sm:text-6xl">
        A coach that shows its work, then asks first
      </h1>
      <p className="mt-6 max-w-2xl text-lg sm:text-xl">
        Ask about your training. The coach looks up the answer in your Hevy log with
        SQL, and you see each query and what came back. If it wants to change a routine,
        you get a before and after, and decide.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link className="button" href="/sample">
          Try the sample
        </Link>
        <Link className="button button-plain" href="/coach">
          Use my Hevy log
        </Link>
      </div>

      <figure className="mt-14">
        <div className="card grid gap-6 p-5 sm:p-7 md:grid-cols-2">
          <div className="min-w-0">
            <p className="font-semibold">Why is my bench stuck?</p>
            <pre className="sql mt-3" tabIndex={0}>
              {`SELECT set_number, avg(reps), avg(rpe)
FROM sets
WHERE exercise_id = '79D0BB3A'
  AND date > '2026-11-01'
GROUP BY set_number`}
            </pre>
            <p className="mt-3">
              You get 5.7 reps on set 1 and 3 on set 4. Your routine asks for 5 to 7,
              with 120 seconds of rest.
            </p>
          </div>
          <div className="min-w-0">
            <p className="font-semibold">Suggested change to Upper A</p>
            <div className="mt-3 overflow-hidden rounded-md border border-rule font-mono text-[0.8125rem]">
              <p className="bg-removed px-3 py-1.5 text-removed-ink">
                - rest 120 seconds
              </p>
              <p className="bg-added px-3 py-1.5 text-added-ink">+ rest 180 seconds</p>
            </div>
            <p className="mt-3">
              Nothing changes in Hevy until you approve it, and you can undo it for a
              day.
            </p>
          </div>
        </div>
        <figcaption className="mt-2 text-sm text-soft">
          From the sample, which uses a made-up lifter.
        </figcaption>
      </figure>

      <section className="mt-14 grid gap-8 md:grid-cols-3">
        <div>
          <h2 className="text-xl">Check any answer</h2>
          <p className="mt-2 text-soft">
            Numbers link to the query they came from. Open it, edit it and run it
            yourself.
          </p>
        </div>
        <div>
          <h2 className="text-xl">Approve each change</h2>
          <p className="mt-2 text-soft">
            Take one edit and leave another. If you changed the routine in Hevy
            meanwhile, the write is refused.
          </p>
        </div>
        <div>
          <h2 className="text-xl">Keep your data yours</h2>
          <p className="mt-2 text-soft">
            There is no database of users. Your log stays in memory for 15 minutes, and{" "}
            <Link className="text-link" href="/privacy">
              the privacy page
            </Link>{" "}
            says what the AI sees.
          </p>
        </div>
      </section>
    </PageFrame>
  );
}
