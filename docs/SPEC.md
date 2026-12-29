# Coach Agent product spec

**User:** a lifter who logs in Hevy and wants advice they can check.

**Flow:** connect Hevy, ask a question, read the answer and the queries behind it, approve or decline a routine change, undo it if needed.

## Decisions

- **SQL is the reasoning.** The coach has two tools: run one read-only query, and suggest a routine change. The page shows every query with its result, and answers cite them by number.
- **The coach cannot write.** A suggestion is checked against the real routine, split into independent edits, and sealed by the server. Only the lifter's click sends it back.
- **Writes are guarded.** Hevy replaces a whole routine on update, so the app reads it again first and refuses if it changed. Then it sends everything back, reads the result and compares. Undo works for 24 hours, unless the routine changed again.
- **SQL is safe by construction.** Each run gets a throwaway in-memory SQLite database with one person's rows, in its own thread. SQLite refuses anything but reading, only listed functions work, and a query stops after 3 seconds or 200 rows.
- **The loop runs on our server**, not in a hosted agent service, so the log stays in memory here and no conversation is stored.
- **Cost is capped:** ten steps and four minutes per question, 20 questions per person and 100 in all per day. The counts are in memory, so also set a spend limit in the Claude Console.
- **The example is the home page, and free.** Its answers are written in advance; its queries are real.
- **It looks like the tools it is made of:** a results grid, a diff and a bumper-plate yellow bar. Answers sit beside their queries. No marketing page.

## Data

| What                             | Where            | How long                                                  |
| -------------------------------- | ---------------- | --------------------------------------------------------- |
| Login, user ID, time zone        | Encrypted cookie | 30 days or disconnect                                     |
| Workouts, exercises, routines    | Server memory    | 15 minutes or disconnect                                  |
| Conversation                     | The open page    | Until it closes                                           |
| Question, query results, answers | Anthropic        | 30 days as standard, longer if flagged or required by law |

Exercise notes are never put in the database, so neither the model nor the queries can see them.

## Hevy access

Scopes `read-workout`, `read-exercise`, `read-routine` and `modify-routine`.

## Out of scope

Creating routines, changing workouts, body measurements, editing timed or distance sets.

## To check with a real Hevy account

- Hevy's API does not return a routine's own description, so the app cannot show or resend it. Confirm that an update leaves it alone.
- Confirm that a folder and supersets survive an update.
