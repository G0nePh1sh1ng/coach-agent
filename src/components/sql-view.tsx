"use client";

import { useState } from "react";
import type { Cell } from "@/lib/sql/schema";

const PARTS =
  /('(?:[^']|'')*')|\b(select|from|where|and|or|not|in|like|between|is|null|group|order|by|having|limit|with|as|on|join|left|inner|union|all|distinct|case|when|then|else|end|over|partition|desc|asc|cast)\b/gi;

export function SqlCode({ sql }: { sql: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of sql.matchAll(PARTS)) {
    parts.push(
      sql.slice(last, match.index),
      match[1] ? (
        <i key={match.index}>{match[0]}</i>
      ) : (
        <b key={match.index}>{match[0]}</b>
      ),
    );
    last = match.index + match[0].length;
  }
  parts.push(sql.slice(last));
  return (
    <pre className="sql" tabIndex={0}>
      <code>{parts}</code>
    </pre>
  );
}

const FIRST_ROWS = 6;

export interface ResultData {
  columns: string[];
  rows: Cell[][];
  isCut: boolean;
  milliseconds: number;
}

export function ResultTable({ result }: { result: ResultData }) {
  const [showsAll, setShowsAll] = useState(false);
  const { columns, rows, isCut, milliseconds } = result;
  const shown = showsAll ? rows : rows.slice(0, FIRST_ROWS);
  const isNumber = (column: number) =>
    rows.some((row) => typeof row[column] === "number");
  return (
    <div className="mt-2">
      {rows.length > 0 ? (
        <div className="overflow-x-auto" tabIndex={0}>
          <table className="grid-table">
            <thead>
              <tr>
                {columns.map((column, index) => (
                  <th
                    className={isNumber(index) ? "number" : ""}
                    key={index}
                    scope="col"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td className={isNumber(index) ? "number" : ""} key={index}>
                      {cell ?? <span className="text-soft">none</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-soft">
        <span>
          {rows.length === 0
            ? "No rows"
            : isCut
              ? `First ${rows.length} rows`
              : `${rows.length} ${rows.length === 1 ? "row" : "rows"}`}
          {` in ${milliseconds} ms`}
        </span>
        {rows.length > FIRST_ROWS ? (
          <button
            className="text-link cursor-pointer"
            onClick={() => setShowsAll(!showsAll)}
            type="button"
          >
            {showsAll ? "Show fewer" : "Show all rows"}
          </button>
        ) : null}
      </p>
    </div>
  );
}
