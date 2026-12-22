import Link from "next/link";
import { PageFrame } from "@/components/site-layout";

const bars = [38, 55, 42, 78, 60, 92, 68];
const days = ["M", "T", "W", "T", "F", "S", "S"];

export default function Home() {
  return (
    <PageFrame>
      <main className="page-width">
        <section className="hero">
          <div>
            <p className="eyebrow">A training partner that asks first</p>
            <h1>
              Better ideas. <span>Your call.</span>
            </h1>
            <p className="hero-copy">
              Coach Agent is a concept for proposing routine improvements as a clear
              before-and-after diff. You review every change; nothing is written to Hevy
              without your explicit approval. This scaffold does not generate advice or
              change routines.
            </p>
            <div className="action-row">
              <Link className="button" href="/dashboard">
                Open dashboard <span aria-hidden="true">-&gt;</span>
              </Link>
              <Link className="button button-secondary" href="/connect">
                Connect Hevy
              </Link>
            </div>
            <p
              className="muted-copy"
              style={{ marginTop: "1rem", fontSize: "0.75rem" }}
            >
              Fictional demo data only. No account is needed to explore.
            </p>
          </div>

          <aside
            aria-label="Sample training dashboard preview"
            className="preview-card"
          >
            <div className="preview-topline">
              <p className="preview-title">Routine review preview</p>
              <span className="tag tag-live">
                <span aria-hidden="true" className="tag-dot" />
                SAMPLE DATA
              </span>
            </div>
            <p
              className="muted-copy"
              style={{ marginTop: "0.4rem", fontSize: "0.75rem" }}
            >
              Weekly working sets
            </p>
            <div aria-hidden="true" className="chart">
              {bars.map((height, index) => (
                <div className="chart-column" key={`${days[index]}-${index}`}>
                  <span className="chart-bar" style={{ height: `${height}%` }} />
                  <span className="chart-label">{days[index]}</span>
                </div>
              ))}
            </div>
            <div className="stat-grid">
              <div className="stat-tile">
                <span className="stat-value">4</span>
                <span className="stat-label">sessions this week</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value">+2.5 kg</span>
                <span className="stat-label">bench estimated 1RM</span>
              </div>
            </div>
          </aside>
        </section>

        <section aria-label="Coach Agent concept" className="feature-strip">
          <article className="feature">
            <p className="eyebrow">01 / Propose</p>
            <h2>Ideas grounded in training</h2>
            <p>
              The concept uses workout context to prepare a routine-change proposal,
              never an unrequested edit.
            </p>
          </article>
          <article className="feature">
            <p className="eyebrow">02 / Compare</p>
            <h2>See every change as a diff</h2>
            <p>
              A planned before-and-after review makes additions, removals, and
              adjustments understandable before approval.
            </p>
          </article>
          <article className="feature">
            <p className="eyebrow">03 / Approve</p>
            <h2>You decide what gets written</h2>
            <p>
              Routine writes are intended to happen only after a clear, specific
              approval from the athlete.
            </p>
          </article>
        </section>
      </main>
    </PageFrame>
  );
}
