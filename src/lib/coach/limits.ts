import "server-only";
import type { Asked } from "@/lib/hevy/session";

const DAY_MS = 86_400_000;

const shared = globalThis as typeof globalThis & {
  coachUse?: { day: number; total: number; byUser: Map<string, number> };
};

/**
 * Every question costs the owner money, so there is a cap per person and one for everyone.
 *
 * Both counts live in this server's memory. The person's own count is also in their sealed
 * login cookie, so it holds when a host runs several servers. The count for everyone
 * cannot do that: each server has its own, and it starts again at zero with each new one.
 * Only a spend limit in the Claude Console is a hard stop. See `isSpendSafe`.
 */
export function takeQuestion(
  userId: string,
  asked?: Asked,
): { asked: Asked } | { refusal: string } {
  const day = Math.floor(Date.now() / DAY_MS);
  if (shared.coachUse?.day !== day) {
    shared.coachUse = { day, total: 0, byUser: new Map() };
  }
  const use = shared.coachUse;
  const mine = Math.max(
    use.byUser.get(userId) ?? 0,
    asked?.day === day ? asked.count : 0,
  );
  if (mine >= limit("QUESTIONS_PER_PERSON_PER_DAY", 20)) {
    return {
      refusal:
        "You have used today’s questions. The count resets at midnight UTC. Your own SQL still works.",
    };
  }
  if (use.total >= limit("QUESTIONS_PER_DAY", 100)) {
    return {
      refusal: "The coach has answered all it can today. Your own SQL still works.",
    };
  }
  use.total += 1;
  use.byUser.set(userId, mine + 1);
  return { asked: { day, count: mine + 1 } };
}

/**
 * On Vercel the cap for everyone is only a guess, so the coach stays off there until the
 * owner confirms that a spend limit is set in the Claude Console.
 */
export function isSpendSafe(): boolean {
  return (
    !process.env.VERCEL ||
    process.env.SPEND_LIMIT_CONFIRMED?.trim().toLowerCase() === "true"
  );
}

function limit(name: string, fallback: number): number {
  const value = Number(process.env[name]?.trim() || Number.NaN);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}
