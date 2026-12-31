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

## Put it online (Vercel Hobby, free)

Vercel's free plan is for non-commercial use, and it does not deploy a private repository that belongs to a GitHub organization. Make the repository public, move it to a personal account, or pay for Pro.

1. In Vercel, import the repository. Node 24 and every other build setting come from `package.json`.
2. Add these under Settings, Environment Variables, for Production. Mark the secret ones as sensitive.

| Variable                                            | Value                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `DEMO_MODE`                                         | `false`                                                                         |
| `APP_URL`                                           | The site's origin, such as `https://example.vercel.app`, with no path           |
| `HEVY_CLIENT_ID`                                    | From the Hevy developer portal                                                  |
| `HEVY_CLIENT_SECRET`                                | From the Hevy developer portal. Secret                                          |
| `SESSION_ENCRYPTION_KEY`                            | A new key, not the one from your laptop. Secret                                 |
| `CONTACT_EMAIL`                                     | Shown on the privacy page. Until it is set the page shows a placeholder         |
| `ANTHROPIC_API_KEY`                                 | From the Claude Console. Secret. Without it the coach is off and the rest works |
| `SPEND_LIMIT_CONFIRMED`                             | `true`, only after you have set a monthly spend limit in the Claude Console     |
| `QUESTIONS_PER_PERSON_PER_DAY`, `QUESTIONS_PER_DAY` | Optional. 20 and 100 without them                                               |
| `COACH_MODEL`                                       | Optional. Another Claude Opus or Sonnet model ID                                |

Make a key with `node -p "crypto.randomBytes(32).toString('base64')"`. 3. In the Hevy developer portal, set the redirect address to `<APP_URL>/api/hevy/callback`. 4. Deploy, then open `<APP_URL>/api/health`. It answers `{"status":"ok"}` when every setting is there. 5. Connect your own Hevy account, ask one question, then disconnect.

No database is needed. An answer is stopped after 270 seconds, inside the free plan's 300.

A setting changed later only takes effect after a new deployment. Changing `SESSION_ENCRYPTION_KEY` signs everybody out.

### What the daily question caps can and cannot do

- **Per person.** The count is in the person's sealed login cookie as well as in memory, so it holds across servers. Someone who disconnects and connects again can start over on a server that has not seen them.
- **For everyone.** The count is in one server's memory. Vercel runs several servers and replaces them often, so the real total can go well past `QUESTIONS_PER_DAY`.
- **The only hard stop is the spend limit in the Claude Console.** That is why the coach stays off on Vercel until you set `SPEND_LIMIT_CONFIRMED`. The app cannot check the limit itself. It takes your word for it.

## Checks

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
