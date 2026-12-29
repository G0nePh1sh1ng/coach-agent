import "server-only";
import { parseEdits } from "@/lib/routines/edits";
import { viewEdits } from "@/lib/routines/proposal";
import { sealProposal } from "@/lib/routines/apply";
import { toRows, type TrainingData } from "@/lib/sql/rows";
import { QueryError, Sandbox, type QueryResult } from "@/lib/sql/sandbox";
import type { Emit } from "./events";

/**
 * The only way anything reads the log or suggests a change. Both the model and the scripted
 * sample go through it, so there is no path that skips showing the lifter.
 */
export class Notebook {
  private readonly sandbox: Sandbox;
  private count = 0;

  constructor(
    private readonly data: TrainingData,
    private readonly userId: string | null,
    private readonly emit: Emit,
  ) {
    this.sandbox = new Sandbox(toRows(data));
  }

  async query(
    purpose: string,
    sql: string,
  ): Promise<{ id: number; result: QueryResult } | { id: number; error: string }> {
    this.count += 1;
    const id = this.count;
    this.emit({ type: "query", id, purpose, sql });
    try {
      const result = await this.sandbox.query(sql);
      this.emit({ type: "result", id, ...result });
      return { id, result };
    } catch (error) {
      const message =
        error instanceof QueryError ? error.message : "The query could not be run.";
      this.emit({ type: "query_error", id, message });
      return { id, error: message };
    }
  }

  /** Throws an EditError the model can act on when the proposal does not hold up. */
  propose(routineId: unknown, summary: unknown, rawEdits: unknown): void {
    const exercises = new Map(this.data.exercises.map((entry) => [entry.id, entry]));
    const routine = this.data.routines.find((entry) => entry.id === routineId);
    if (!routine) {
      throw new RoutineNotFoundError();
    }
    const edits = parseEdits(rawEdits, routine, exercises);
    this.emit({
      type: "proposal",
      proposal: {
        routine: routine.title,
        summary: typeof summary === "string" ? summary.slice(0, 300) : "",
        edits: viewEdits(routine, edits, exercises, this.data.workouts),
        token:
          this.userId === null
            ? null
            : sealProposal(
                this.userId,
                routine,
                edits,
                (id) => exercises.get(id)?.title ?? id,
              ),
      },
    });
  }

  close(): Promise<void> {
    return this.sandbox.close();
  }
}

export class RoutineNotFoundError extends Error {
  constructor() {
    super(
      "routine_id is not one of the lifter's routines. Look it up in routine_sets.",
    );
    this.name = "RoutineNotFoundError";
  }
}
