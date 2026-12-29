import "server-only";
import { readTraining } from "./hevy/history";
import type { Session } from "./hevy/session";
import type { TrainingData } from "./sql/rows";

const KEEP_MS = 15 * 60_000;

interface Saved {
  data: Promise<TrainingData>;
  timeZone: string;
  until: number;
}

/**
 * Kept in memory for a short while, so follow-up questions do not read all of Hevy again.
 * On globalThis because Next.js loads this file separately for pages and for each route,
 * and disconnecting has to clear what the others saved.
 */
const shared = globalThis as typeof globalThis & {
  coachTraining?: Map<string, Saved>;
};
const recent = (shared.coachTraining ??= new Map());

export function getTraining(session: Session): Promise<TrainingData> {
  const now = Date.now();
  for (const [userId, entry] of recent) {
    if (entry.until <= now) {
      recent.delete(userId);
    }
  }
  const saved = recent.get(session.userId);
  if (saved?.timeZone === session.timeZone) {
    return saved.data;
  }
  const data = readTraining(session.accessToken, session.timeZone);
  const entry: Saved = { data, timeZone: session.timeZone, until: now + KEEP_MS };
  recent.set(session.userId, entry);
  setTimeout(() => forgetEntry(session.userId, entry), KEEP_MS).unref();
  data.catch(() => forgetEntry(session.userId, entry));
  return data;
}

export function forgetTraining(userId: string): void {
  recent.delete(userId);
}

function forgetEntry(userId: string, entry: Saved): void {
  if (recent.get(userId) === entry) {
    recent.delete(userId);
  }
}
