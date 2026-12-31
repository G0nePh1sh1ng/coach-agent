import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageFrame } from "@/components/site-layout";
import { TimeZoneField } from "@/components/time-zone-field";
import { isHevyReady } from "@/lib/hevy/fresh-session";

export const metadata: Metadata = { title: "Connect Hevy" };

const messages: Record<string, string> = {
  access_denied: "You declined access in Hevy, so nothing was read.",
  invalid_state: "That sign-in took too long or was already used. Try again.",
  oauth_error: "Hevy could not finish the sign-in. Try again.",
  token_exchange_failed: "Hevy did not accept the sign-in. Try again in a minute.",
  ended: "Your Hevy connection has ended. Connect again to go on.",
  hevy_down: "Hevy did not answer. Try again in a minute.",
};

export default async function ConnectPage({ searchParams }: PageProps<"/connect">) {
  await connection();
  const { error, done } = await searchParams;
  return (
    <PageFrame>
      <div className="max-w-2xl">
        <h1 className="text-3xl">Use your own log</h1>
        {typeof error === "string" && Object.hasOwn(messages, error) ? (
          <p className="mt-5 font-medium text-removed-ink" role="alert">
            {messages[error]}
          </p>
        ) : null}
        {done ? (
          <p className="mt-5 font-medium text-added-ink" role="status">
            Disconnected. To remove the app’s permission too, open your Hevy settings.
          </p>
        ) : null}
        <p className="mt-5 text-lg">Hevy will ask you to allow this app to:</p>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Read your workouts, exercises and routines, to answer your questions.</li>
          <li>
            Change routines. It only does so when you approve a change on screen, and it
            never touches your workouts.
          </li>
        </ul>
        <p className="mt-5">
          When you ask the coach something, your question and the query results are sent
          to Anthropic, the company behind the AI, which deletes them within 30 days
          unless its safety systems flag them. Nothing is sent before you ask. Hevy also
          sends your username and profile picture, and neither is kept. You need to be
          16 or over.
        </p>
        {isHevyReady() ? (
          <form action="/api/hevy/authorize" className="mt-7" method="post">
            <TimeZoneField fallback="UTC" />
            <button className="button" type="submit">
              Connect Hevy
            </button>
          </form>
        ) : (
          <div className="box mt-7">
            <p>
              Hevy login is not switched on for this copy of the app. The sample shows
              how it works.
            </p>
            <Link className="button mt-4" href="/">
              See the example
            </Link>
          </div>
        )}
        <p className="mt-6">
          <Link className="text-link" href="/privacy">
            What we read, send and keep
          </Link>
        </p>
      </div>
    </PageFrame>
  );
}
