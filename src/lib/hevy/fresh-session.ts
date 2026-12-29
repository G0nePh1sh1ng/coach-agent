import "server-only";
import { forgetTraining } from "@/lib/training";
import { getMissingOAuthConfiguration, isDemoMode } from "./config";
import { ConnectionEndedError, refreshTokens, type HevyTokens } from "./oauth";
import {
  clearSession,
  getSession,
  isExpiring,
  saveSession,
  type Session,
} from "./session";

const KEEP_MS = 60_000;

/**
 * A refresh token works once. Two requests at the same moment would both spend it, so the
 * second one shares the first one's answer. On globalThis because Next.js loads this file
 * separately for each route.
 */
const shared = globalThis as typeof globalThis & {
  coachRefreshes?: Map<string, Promise<HevyTokens>>;
};
const inFlight = (shared.coachRefreshes ??= new Map());

export function isHevyReady(): boolean {
  return !isDemoMode() && getMissingOAuthConfiguration().length === 0;
}

/** For route handlers only, because pages cannot save the new login. */
export async function getFreshSession(): Promise<Session | null> {
  const session = isHevyReady() ? await getSession() : null;
  if (!session || !isExpiring(session)) {
    return session;
  }
  try {
    const { accessToken, refreshToken, expiresAt } = await refreshOnce(
      session.refreshToken,
    );
    const fresh = { ...session, accessToken, refreshToken, expiresAt };
    await saveSession(fresh);
    return fresh;
  } catch (error) {
    if (error instanceof ConnectionEndedError) {
      forgetTraining(session.userId);
      await clearSession();
      return null;
    }
    throw error;
  }
}

function refreshOnce(refreshToken: string): Promise<HevyTokens> {
  const running = inFlight.get(refreshToken);
  if (running) {
    return running;
  }
  const started = refreshTokens(refreshToken);
  inFlight.set(refreshToken, started);
  const forget = () => inFlight.delete(refreshToken);
  started.then(() => setTimeout(forget, KEEP_MS).unref(), forget);
  return started;
}
