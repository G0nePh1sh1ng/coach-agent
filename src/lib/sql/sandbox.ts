import "server-only";
import { Worker } from "node:worker_threads";
import { createStatements, TABLES, type Cell, type TableRows } from "./schema";

export interface QueryResult {
  columns: string[];
  rows: Cell[][];
  /** More rows existed than are kept. */
  isCut: boolean;
  milliseconds: number;
}

export class QueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QueryError";
  }
}

/** Each open sandbox is a thread with its own database, so there is a ceiling. */
const MAX_OPEN = 8;
const TIME_LIMIT_MS = 3_000;
const START_LIMIT_MS = 15_000;
const MAX_ROWS = 200;
const MAX_CELL_CHARACTERS = 200;
const MAX_SQL_CHARACTERS = 5_000;

const ALLOWED_FUNCTIONS = `abs avg ceil ceiling coalesce count cume_dist date datetime
dense_rank exp first_value floor format group_concat ifnull iif instr julianday lag last_value
lead length like ln log log10 log2 lower ltrim max min mod nth_value ntile nullif percent_rank
pow power printf rank replace round row_number rtrim sign sqrt strftime string_agg substr
substring sum time total trim trunc unixepoch upper`.split(/\s+/);

/**
 * Runs as plain text in its own thread, for two reasons: a runaway query can be killed
 * without freezing the server, and the database holds one person's rows and nothing else.
 * After loading, SQLite itself refuses anything but reading.
 */
const WORKER = `
const { parentPort, workerData } = require("node:worker_threads");
const { DatabaseSync, constants } = require("node:sqlite");
const db = new DatabaseSync(":memory:", { allowExtension: false });
db.exec("PRAGMA hard_heap_limit = 268435456");
for (const statement of workerData.create) db.exec(statement);
db.exec("BEGIN");
for (const [table, rows] of Object.entries(workerData.rows)) {
  if (!rows.length) continue;
  const insert = db.prepare(
    "INSERT INTO " + table + " VALUES (" + rows[0].map(() => "?").join(",") + ")"
  );
  for (const row of rows) insert.run(...row);
}
db.exec("COMMIT");
db.exec("CREATE INDEX sets_by_exercise ON sets (exercise_id, date)");
db.exec("PRAGMA query_only = ON");
const functions = new Set(workerData.functions);
const open = [constants.SQLITE_SELECT, constants.SQLITE_READ, constants.SQLITE_RECURSIVE];
db.setAuthorizer((action, first, second) =>
  open.includes(action) ||
  (action === constants.SQLITE_FUNCTION && functions.has(String(second).toLowerCase()))
    ? constants.SQLITE_OK
    : constants.SQLITE_DENY
);
const clean = (value) => {
  if (typeof value === "bigint") return Number(value);
  if (value instanceof Uint8Array) return "(binary)";
  if (typeof value === "string" && value.length > workerData.maxCell)
    return value.slice(0, workerData.maxCell) + "...";
  return value;
};
parentPort.on("message", (sql) => {
  const started = performance.now();
  try {
    const statement = db.prepare(sql);
    const columns = statement.columns().map((column) => column.name);
    statement.setReturnArrays(true);
    const rows = [];
    let isCut = false;
    for (const row of statement.iterate()) {
      if (rows.length === workerData.maxRows) { isCut = true; break; }
      rows.push(row.map(clean));
    }
    const milliseconds = Math.max(1, Math.round(performance.now() - started));
    parentPort.postMessage({ result: { columns, rows, isCut, milliseconds } });
  } catch (error) {
    parentPort.postMessage({ error: String(error.message) });
  }
});
parentPort.postMessage({ ready: true });
`;

type Reply = { ready?: true; result?: QueryResult; error?: string };

const shared = globalThis as typeof globalThis & { coachSandboxes?: number };

/** One person's training log as a read-only database. Close it when done. */
export class Sandbox {
  private worker: Worker | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly rows: TableRows) {}

  /** One query at a time. The model may ask for several at once. */
  query(sql: string): Promise<QueryResult> {
    const run = this.queue.then(() => this.run(sql));
    this.queue = run.catch(() => undefined);
    return run;
  }

  async close(): Promise<void> {
    await this.stop();
  }

  private async stop(): Promise<void> {
    const worker = this.worker;
    if (worker) {
      this.worker = null;
      shared.coachSandboxes = (shared.coachSandboxes ?? 1) - 1;
      await worker.terminate();
    }
  }

  private async run(sql: string): Promise<QueryResult> {
    if (sql.length > MAX_SQL_CHARACTERS) {
      throw new QueryError("That query is too long.");
    }
    if (!/^\s*(--[^\n]*\n\s*|\/\*[^]*?\*\/\s*)*(select|with|values)\b/i.test(sql)) {
      throw new QueryError("Only SELECT queries can run here.");
    }
    const worker = this.worker ?? (await this.start());
    const reply = await this.exchange(worker, TIME_LIMIT_MS, () =>
      worker.postMessage(sql),
    );
    if (reply.error !== undefined) {
      throw new QueryError(explain(reply.error));
    }
    return reply.result!;
  }

  private async start(): Promise<Worker> {
    if ((shared.coachSandboxes ?? 0) >= MAX_OPEN) {
      throw new QueryError(
        "Too many queries are running right now. Try again in a moment.",
      );
    }
    const worker = new Worker(WORKER, {
      eval: true,
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: 256 },
      workerData: {
        create: createStatements(),
        rows: this.rows,
        functions: ALLOWED_FUNCTIONS,
        maxRows: MAX_ROWS,
        maxCell: MAX_CELL_CHARACTERS,
      },
    });
    worker.unref();
    this.worker = worker;
    shared.coachSandboxes = (shared.coachSandboxes ?? 0) + 1;
    await this.exchange(worker, START_LIMIT_MS);
    return worker;
  }

  private exchange(worker: Worker, limit: number, send?: () => void): Promise<Reply> {
    return new Promise((resolve, reject) => {
      const settle = (finish: () => void) => {
        clearTimeout(timer);
        worker.removeAllListeners("message");
        worker.removeAllListeners("error");
        // Without a listener, a thread that dies between queries would take the server down.
        worker.on("error", () => undefined);
        finish();
      };
      const fail = (message: string) =>
        settle(() => {
          void this.stop();
          reject(new QueryError(message));
        });
      const timer = setTimeout(
        () => fail(`Stopped after ${limit / 1000} seconds. Try a narrower query.`),
        limit,
      );
      worker.once("message", (reply: Reply) => settle(() => resolve(reply)));
      worker.once("error", () => fail("The query could not be run."));
      send?.();
    });
  }
}

function explain(message: string): string {
  if (/not authorized to use function/i.test(message)) {
    return `${message}. Only common read functions are available.`;
  }
  if (/not authorized|prohibited/i.test(message)) {
    return "Not allowed. Queries can only read your training tables.";
  }
  if (/no such table/i.test(message)) {
    return `${message}. Tables: ${TABLES.map((table) => table.name).join(", ")}.`;
  }
  return message;
}
