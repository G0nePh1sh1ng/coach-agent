export type Reply<T> = { ok: true; data: T } | { ok: false; message: string };

const OFFLINE = "We could not reach the app. Check your connection and try again.";

export async function post<T>(url: string, body: object): Promise<Reply<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.ok
      ? { ok: true, data: (await response.json()) as T }
      : { ok: false, message: await readMessage(response) };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** Calls back once per line of a newline-separated JSON stream. */
export async function postStream<T>(
  url: string,
  body: object,
  signal: AbortSignal,
  onEvent: (event: T) => void,
): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok || !response.body) {
      return await readMessage(response);
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return null;
      }
      const lines = (rest + value).split("\n");
      rest = lines.pop()!;
      for (const line of lines) {
        onEvent(JSON.parse(line) as T);
      }
    }
  } catch {
    return signal.aborted ? "Stopped." : OFFLINE;
  }
}

async function readMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    message?: unknown;
  } | null;
  return typeof body?.message === "string"
    ? body.message
    : "Something went wrong on our side. Try again.";
}
