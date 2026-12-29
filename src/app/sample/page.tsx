import type { Metadata } from "next";
import { CoachDesk, type Starter } from "@/components/coach-desk";
import { PageFrame } from "@/components/site-layout";

export const metadata: Metadata = { title: "Sample" };

const starters: Starter[] = [
  { sample: "bench", question: "Why is my bench stuck?" },
  { sample: "hamstrings", question: "Am I training my hamstrings enough?" },
  { sample: "squat", question: "Is my squat still going up?" },
];

export default function SamplePage() {
  return (
    <PageFrame>
      <h1 className="text-4xl sm:text-5xl">Sample coach</h1>
      <p className="mt-4 max-w-2xl text-lg">
        This is a made-up lifter with 24 weeks of training. The coach’s words here are
        written in advance, so the sample needs no login or AI. The queries run for
        real.
      </p>
      <CoachDesk canAsk isSample starters={starters} />
    </PageFrame>
  );
}
