# Coach Agent

Ask about your training, and watch the coach find the answer in your Hevy log. Every SQL query is shown with its result. If it suggests a routine change, you see a before and after, pick the edits you want, and only then is Hevy updated.

![A question, its answer and a suggested change](docs/screenshots/answer.png)

## Try it

```powershell
pnpm install
pnpm dev --port 3004
```

Open http://localhost:3004. No Hevy account, key or settings needed. The example's answers are written in advance; the queries run for real, and so do yours.

## Turn it on

1. In the [Hevy developer portal](https://developers.hevy.com), create an app with the scopes `read-workout`, `read-exercise`, `read-routine` and `modify-routine`, and the redirect `http://localhost:3004/api/hevy/callback`.
2. In the [Claude Console](https://platform.claude.com), create an API key and set a monthly spend limit.
3. Copy `.env.example` to `.env.local`, fill it in, and set `DEMO_MODE=false` and `APP_URL=http://localhost:3004`.
4. Restart the app and choose "Connect Hevy and ask your own".

The default model needs an Anthropic organization with standard 30-day data retention. Each question is billed to your key. The server prints the token count of each answer.

## Try all of it without accounts

Run `node scripts/mock-hevy.mjs` and `node scripts/mock-claude.mjs` in two terminals, and put the addresses they print in `.env.local`, with any text as the client ID, secret and API key.

## Hosting

No database or disk is needed. Use a host that runs Node.js 24 as a normal server, allows answers that stream for up to four minutes, and supports worker threads. Daily question caps are counted per server process.

## Checks

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
