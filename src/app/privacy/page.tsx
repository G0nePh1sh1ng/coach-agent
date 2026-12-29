import type { Metadata } from "next";
import { PageFrame } from "@/components/site-layout";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <PageFrame>
      <div className="prose max-w-2xl">
        <h1 className="text-4xl sm:text-5xl">Privacy</h1>
        <p className="text-lg">
          There is no user database. Your log is read to answer your questions, then let
          go.
        </p>
        <h2>What is read from Hevy</h2>
        <p>
          Your workouts, your exercise list and your routines. Never your body
          measurements or profile.
        </p>
        <h2>What is changed in Hevy</h2>
        <p>
          Only a routine, and only the edits you ticked and approved. The AI cannot
          write to Hevy. Its suggestion waits for your click.
        </p>
        <h2>What the AI sees</h2>
        <p>
          When you ask the coach something, these go to Anthropic, which runs the Claude
          model:
        </p>
        <ul>
          <li>your question, and the recent questions and answers on the page;</li>
          <li>
            the results of the queries you see, which can include dates, weights, reps
            and the names of your workouts, routines and exercises.
          </li>
        </ul>
        <p>
          Your notes, Hevy login, user ID and name are not sent. Under Anthropic’s
          standard terms for this service, it deletes the data within 30 days and does
          not train its models on it. It can keep a conversation for up to two years if
          its safety systems flag it, and longer where the law requires. The sample and
          your own SQL send nothing to Anthropic.
        </p>
        <h2>What this app keeps, and for how long</h2>
        <ul>
          <li>
            Your Hevy login, user ID and time zone, encrypted in a cookie in your own
            browser, for up to 30 days.
          </li>
          <li>
            Your workouts, exercises and routines, in the server’s memory, for up to 15
            minutes, so follow-up questions are quick.
          </li>
          <li>
            How many questions you asked today, by user ID, in memory until the next day
            or a restart, to limit cost.
          </li>
        </ul>
        <p>
          The conversation lives in the open page and is gone when you close or reload
          it. Questions and answers are never logged. “Disconnect Hevy” removes your
          login and your log right away.
        </p>
        <h2>What it is used for</h2>
        <p>
          Answering you, with your consent, and nothing else. It is not sold, used for
          ads, or combined with other people’s data.
        </p>
        <h2>Cookies</h2>
        <p>
          The login cookie above, and one that protects the sign-in step for ten
          minutes. Your choice of kg or lb is saved in your browser. There is no
          tracking.
        </p>
      </div>
    </PageFrame>
  );
}
