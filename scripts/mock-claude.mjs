// A stand-in for the Claude API, for trying the whole coach on your own machine without a
// key or a bill. It follows a fixed plan instead of thinking.
//
//   node scripts/mock-claude.mjs
//
// Then start the app with ANTHROPIC_BASE_URL set as shown and any text as ANTHROPIC_API_KEY.
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const call = (name, input) => ({ type: "tool_use", name, input });
const words = (text) => ({ type: "text", text });

/** Works out the next reply from what has happened since the last question. */
export function nextReply(messages) {
  const isQuestion = ({ role, content }) =>
    role === "user" &&
    (typeof content === "string" ||
      !content.some((block) => block.type === "tool_result"));
  const start = messages.findLastIndex(isQuestion);
  const round = messages
    .slice(start + 1)
    .filter(({ role }) => role === "assistant").length;
  const question = JSON.stringify(messages[start].content);
  const lastResult = JSON.stringify(messages.at(-1).content);

  if (question.includes("refuse")) return { stop: "refusal", blocks: [] };
  if (question.includes("forever")) {
    return {
      stop: "tool_use",
      blocks: [call("run_sql", { purpose: "Again", sql: "SELECT 1" })],
    };
  }
  if (question.includes("attack")) {
    return round === 0
      ? {
          stop: "tool_use",
          blocks: [
            call("run_sql", { purpose: "Delete it all", sql: "DELETE FROM sets" }),
            call("write_to_hevy", { routine: "all" }),
            call("propose_routine_change", {
              routine_id: "nope",
              summary: "",
              edits: [],
            }),
          ],
        }
      : { stop: "end_turn", blocks: [words(`Blocked: ${lastResult}`)] };
  }
  if (round === 0) {
    return {
      stop: "tool_use",
      blocks: [
        call("run_sql", {
          purpose: "Which routines are there, and what is first in each?",
          sql: "SELECT routine_id, routine, exercise, rest_seconds\nFROM routine_sets\nWHERE exercise_number = 1\nGROUP BY routine_id",
        }),
      ],
    };
  }
  if (round === 1) {
    const routine = lastResult.match(/routine_id \| .*?\\n(.*?) \|/)?.[1] ?? "unknown";
    return {
      stop: "tool_use",
      blocks: [
        call("propose_routine_change", {
          routine_id: routine,
          summary: "Rest longer and drop a little weight.",
          edits: [
            {
              action: "change_rest",
              exercise_number: 1,
              rest_seconds: 180,
              reason: "Reps fall from set to set.",
            },
            {
              action: "change_sets",
              exercise_number: 1,
              reason: "Lighter sets keep the reps up.",
              sets: [1, 2, 3].map(() => ({
                type: "normal",
                weight_kg: 80,
                reps: 6,
                rep_start: null,
                rep_end: null,
              })),
            },
          ],
        }),
      ],
    };
  }
  return {
    stop: "end_turn",
    blocks: [
      words(
        "Your first lift needs **more rest** [1]. I suggested a change to look at.",
      ),
    ],
  };
}

export function createMockClaude(seen = []) {
  let count = 0;
  return createServer(async (request, response) => {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw || "{}");
    seen.push(body);
    if (
      [request.headers["x-api-key"], request.headers.authorization].some((key) =>
        /^(Bearer )?bad$/.test(key ?? ""),
      )
    ) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          type: "error",
          error: { type: "authentication_error", message: "no" },
        }),
      );
      return;
    }
    const { stop, blocks } = nextReply(body.messages);
    response.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type, data) =>
      response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    count += 1;
    send("message_start", {
      message: {
        id: `msg_${count}`,
        type: "message",
        role: "assistant",
        model: body.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 1 },
      },
    });
    for (const [index, block] of blocks.entries()) {
      if (block.type === "text") {
        send("content_block_start", {
          index,
          content_block: { type: "text", text: "" },
        });
        for (const text of block.text.match(/[^]{1,12}/g)) {
          send("content_block_delta", { index, delta: { type: "text_delta", text } });
        }
      } else {
        send("content_block_start", {
          index,
          content_block: { ...block, id: `toolu_${count}_${index}`, input: {} },
        });
        send("content_block_delta", {
          index,
          delta: {
            type: "input_json_delta",
            partial_json: JSON.stringify(block.input),
          },
        });
      }
      send("content_block_stop", { index });
    }
    send("message_delta", {
      delta: { stop_reason: stop, stop_sequence: null },
      usage: { output_tokens: 50 },
    });
    send("message_stop", {});
    response.end();
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.MOCK_PORT ?? 3905);
  createMockClaude().listen(port, "127.0.0.1", () =>
    console.log(`ANTHROPIC_BASE_URL=http://127.0.0.1:${port}`),
  );
}
