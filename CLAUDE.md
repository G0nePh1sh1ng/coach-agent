# Project guide

## Product direction

A coach that answers from the lifter's Hevy log with visible read-only SQL, and changes a routine only after the lifter approves. See docs/SPEC.md for the decisions.

## Stack and commands

- Next.js App Router, React, strict TypeScript, Tailwind CSS, pnpm, the Anthropic SDK
- Run pnpm dev, pnpm lint, pnpm typecheck, pnpm test, and pnpm build
- To try the whole app without accounts or cost, use scripts/mock-hevy.mjs and scripts/mock-claude.mjs

## Privacy and quality

- Never commit .env*, keys, or tokens.
- Hevy's OAuth, scopes, limits and terms are published at https://developers.hevy.com. Check there, never guess.
- Only src/app/api/apply may write to Hevy, after a click, from a sealed suggestion. Never give the model a tool that writes.
- Every query the model runs must be shown. All SQL goes through src/lib/sql/sandbox.ts.
- Never send notes, the login or the user ID to the model. Never log questions, queries or answers.
- If what the model sees or how long data is kept changes, update /privacy in the same change.
- Preserve the sample, which needs no login or key and costs nothing.
