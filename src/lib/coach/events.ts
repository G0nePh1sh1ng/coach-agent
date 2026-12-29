import type { Proposal } from "@/lib/routines/proposal";
import type { Cell } from "@/lib/sql/schema";

/** What the server streams to the page while a question is being answered. */
export type CoachEvent =
  | { type: "query"; id: number; purpose: string; sql: string }
  | {
      type: "result";
      id: number;
      columns: string[];
      rows: Cell[][];
      isCut: boolean;
      milliseconds: number;
    }
  | { type: "query_error"; id: number; message: string }
  | { type: "text"; text: string }
  | { type: "proposal"; proposal: Proposal }
  | { type: "error"; message: string };

export type Emit = (event: CoachEvent) => void;

export type Unit = "kg" | "lb";

export interface Turn {
  question: string;
  answer: string;
  /** What the page showed besides the words: queries, suggestions and decisions. */
  note: string;
}
