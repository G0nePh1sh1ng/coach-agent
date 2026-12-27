import Link from "next/link";
import { PageFrame } from "@/components/site-layout";

export default function Home() {
  return (
    <PageFrame>
      <main className="page-width">
        <section className="hero">
          <div>
            <p className="eyebrow">AI and agents</p>
            <h1>Coach Agent</h1>
            <p className="hero-copy">Read-only SQL for training data, visible queries and results, and routine diffs that require approval before Hevy writes. This is a Hevy Labs concept preview; product features are not implemented yet.</p>
            <div className="action-row">
              <Link className="button" href="/dashboard">Open concept <span aria-hidden="true">-&gt;</span></Link>
            </div>
          </div>
        </section>
      </main>
    </PageFrame>
  );
}

