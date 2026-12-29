import "server-only";

const DAY_MS = 86_400_000;

const shared = globalThis as typeof globalThis & {
  coachUse?: { day: number; total: number; byUser: Map<string, number> };
};

/**
 * Every question costs the owner money, so there is a cap per person and one for everyone.
 * Counts live in memory and reset on restart. The spend limit in the Claude Console is the
 * real backstop.
 */
export function takeQuestion(userId: string): string | null {
  const day = Math.floor(Date.now() / DAY_MS);
  if (shared.coachUse?.day !== day) {
    shared.coachUse = { day, total: 0, byUser: new Map() };
  }
  const use = shared.coachUse;
  const mine = use.byUser.get(userId) ?? 0;
  if (mine >= limit("QUESTIONS_PER_PERSON_PER_DAY", 20)) {
    return "You have used today’s questions. The count resets at midnight UTC. Your own SQL still works.";
  }
  if (use.total >= limit("QUESTIONS_PER_DAY", 100)) {
    return "The coach has answered all it can today. Your own SQL still works.";
  }
  use.total += 1;
  use.byUser.set(userId, mine + 1);
  return null;
}

function limit(name: string, fallback: number): number {
  const value = Number(process.env[name]?.trim() || Number.NaN);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}
