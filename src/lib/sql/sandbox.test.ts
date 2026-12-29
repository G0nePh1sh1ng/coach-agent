import { afterAll, describe, expect, it, vi } from "vitest";
import { getSampleTraining } from "@/lib/sample/data";
import { estimateMax, toRows } from "./rows";
import { QueryError, Sandbox } from "./sandbox";

vi.mock("server-only", () => ({}));

const sandbox = new Sandbox(toRows(getSampleTraining()));
afterAll(() => sandbox.close());

describe("the SQL sandbox", () => {
  it("answers ordinary analysis queries", async () => {
    const { columns, rows } = await sandbox.query(`
      -- best week per lift
      WITH weekly AS (SELECT exercise, week, max(e1rm_kg) AS best FROM sets GROUP BY 1, 2)
      SELECT exercise, best, rank() OVER (ORDER BY best DESC) AS place FROM weekly LIMIT 3`);
    expect(columns).toEqual(["exercise", "best", "place"]);
    expect(rows).toHaveLength(3);
  });

  it.each([
    "DELETE FROM sets",
    "DROP TABLE sets",
    "INSERT INTO sets SELECT * FROM sets",
    "WITH a AS (SELECT 1) DELETE FROM sets",
    "WITH a AS (SELECT 1) UPDATE sets SET reps = 1",
    "PRAGMA query_only = OFF",
    "ATTACH 'other.db' AS other",
    "SELECT load_extension('x')",
    "SELECT readfile('/etc/passwd')",
    "SELECT * FROM pragma_database_list",
    "SELECT randomblob(1000000000)",
    "SELECT hex(zeroblob(1000000000))",
    "VACUUM INTO 'copy.db'",
    "",
  ])("refuses %s", async (sql) => {
    await expect(sandbox.query(sql)).rejects.toThrow(QueryError);
  });

  it("runs only the first statement", async () => {
    await sandbox.query("SELECT 1; DELETE FROM sets").catch(() => undefined);
    const { rows } = await sandbox.query("SELECT count(*) FROM sets");
    expect(Number(rows[0][0])).toBeGreaterThan(1000);
  });

  it("stops a query that never ends, and works again after", async () => {
    await expect(
      sandbox.query(
        "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n",
      ),
    ).rejects.toThrow(/Stopped after/);
    expect((await sandbox.query("SELECT 7 AS seven")).rows).toEqual([[7]]);
  });

  it("cuts long results and long text", async () => {
    const many = await sandbox.query("SELECT * FROM sets");
    expect(many.rows).toHaveLength(200);
    expect(many.isCut).toBe(true);
    const wide = await sandbox.query("SELECT group_concat(exercise) FROM sets");
    expect(String(wide.rows[0][0]).length).toBeLessThan(210);
  });

  it("names the tables when one is missing", async () => {
    await expect(sandbox.query("SELECT * FROM lifts")).rejects.toThrow(/routine_sets/);
  });
});

describe("the rows", () => {
  it("uses the lifter's own day and week", () => {
    const { workouts } = toRows({
      workouts: [
        {
          id: "a",
          title: "Late",
          start_time: "2026-03-02T02:30:00Z",
          end_time: "2026-03-02T03:30:00Z",
          updated_at: "2026-03-02T03:30:00Z",
          exercises: [],
        },
      ],
      exercises: [],
      routines: [],
      timeZone: "America/New_York",
    });
    expect(workouts).toEqual([["a", "Late", "2026-03-01", "2026-02-23", 21, 60]]);
  });

  it("estimates a max only from sets that allow it", () => {
    expect(estimateMax(100, 1)).toBe(100);
    expect(estimateMax(100, 6)).toBe(120);
    expect(estimateMax(100, 13)).toBeNull();
    expect(estimateMax(null, 5)).toBeNull();
  });
});
