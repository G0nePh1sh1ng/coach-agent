import "server-only";
import { getRoutine, putRoutine } from "@/lib/hevy/api-client";
import { seal, unseal } from "@/lib/hevy/crypto";
import type { HevyRoutine } from "@/lib/hevy/types";
import { applyEdits, type Edit } from "./edits";
import { isSameRoutine, toUpdate } from "./update";

const PROPOSAL_LASTS_MS = 2 * 60 * 60_000;
const UNDO_LASTS_MS = 24 * 60 * 60_000;

interface SealedProposal {
  kind: "proposal";
  userId: string;
  until: number;
  routine: HevyRoutine;
  edits: Edit[];
  titles: Array<[string, string]>;
}

interface SealedUndo {
  kind: "undo";
  userId: string;
  until: number;
  before: HevyRoutine;
  after: HevyRoutine;
}

export type ApplyResult =
  | { status: "written"; undo: string }
  /** Saved, but reading it back showed something else than what was approved. */
  | { status: "differs"; undo: string }
  | { status: "undone" }
  | { status: "refused"; message: string };

/**
 * The proposal travels through the browser sealed, so what is written is exactly what the
 * server showed. Nobody can swap in other edits, another routine or another account.
 */
export function sealProposal(
  userId: string,
  routine: HevyRoutine,
  edits: Edit[],
  titleOf: (id: string) => string,
): string {
  const proposal: SealedProposal = {
    kind: "proposal",
    userId,
    until: Date.now() + PROPOSAL_LASTS_MS,
    routine,
    edits,
    titles: edits.flatMap((edit): Array<[string, string]> =>
      "exercise_id" in edit ? [[edit.exercise_id, titleOf(edit.exercise_id)]] : [],
    ),
  };
  return seal(JSON.stringify(proposal));
}

export async function applyProposal(
  accessToken: string,
  userId: string,
  token: string,
  approved: number[],
): Promise<ApplyResult> {
  const sealed = open(token, userId);
  if (sealed?.kind !== "proposal") {
    return refuse("This suggestion has expired. Ask the coach again.");
  }
  const edits = sealed.edits.filter((_, index) => approved.includes(index));
  if (edits.length === 0) {
    return refuse("Pick at least one change to write.");
  }
  const titles = new Map(sealed.titles.map(([id, title]) => [id, { title }]));
  const target = applyEdits(sealed.routine, edits, titles);
  if (target.exercises.length === 0) {
    return refuse("That would leave the routine empty.");
  }

  // The lifter may have edited the routine in Hevy since the coach read it.
  const current = await getRoutine(accessToken, sealed.routine.id);
  if (!isSameRoutine(current, sealed.routine)) {
    return refuse(
      "This routine has changed in Hevy since the coach read it. Nothing was written. Ask again to get a fresh suggestion.",
    );
  }
  await putRoutine(accessToken, target.id, toUpdate(target));
  const saved = await getRoutine(accessToken, target.id);
  const undo: SealedUndo = {
    kind: "undo",
    userId,
    until: Date.now() + UNDO_LASTS_MS,
    before: current,
    after: saved,
  };
  return {
    status: isSameRoutine(saved, target) ? "written" : "differs",
    undo: seal(JSON.stringify(undo)),
  };
}

export async function undoProposal(
  accessToken: string,
  userId: string,
  token: string,
): Promise<ApplyResult> {
  const sealed = open(token, userId);
  if (sealed?.kind !== "undo") {
    return refuse("This can no longer be undone here. Edit the routine in Hevy.");
  }
  const current = await getRoutine(accessToken, sealed.after.id);
  if (!isSameRoutine(current, sealed.after)) {
    return refuse(
      "This routine has changed again since, so undoing could erase that. Edit it in Hevy.",
    );
  }
  await putRoutine(accessToken, sealed.before.id, toUpdate(sealed.before));
  const restored = await getRoutine(accessToken, sealed.before.id);
  return isSameRoutine(restored, sealed.before)
    ? { status: "undone" }
    : refuse("Hevy did not restore everything. Check the routine in Hevy.");
}

function open(token: string, userId: string): SealedProposal | SealedUndo | null {
  const plain = unseal(token);
  const sealed = plain ? (JSON.parse(plain) as SealedProposal | SealedUndo) : null;
  return sealed && sealed.userId === userId && sealed.until > Date.now()
    ? sealed
    : null;
}

function refuse(message: string): ApplyResult {
  return { status: "refused", message };
}
