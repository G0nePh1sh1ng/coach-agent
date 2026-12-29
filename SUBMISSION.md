# Coach Agent

**Category:** AI and agents

A coach that shows its work, then asks first. It answers from your Hevy log with SQL you can read, edit and rerun, and it changes a routine only after you approve each edit.

## Why it is more than a chat

- **Reasoning you can check.** Every query and result is on the page, and answers link to the query each number came from.
- **You stay in control.** The coach has no way to write. You tick the edits you want, the server checks that the routine has not changed since, writes, reads it back, and offers an undo.
- **It can say no.** It is told to leave a lift alone when it is progressing, and to say when the log cannot answer.

## How to test

1. Open `/sample` and press each question. No login needed.
2. Press "Edit and run it yourself" under any query, change it, and run it. Try `DELETE FROM sets`.
3. With a Hevy account, choose "Use my Hevy log", ask for one change to a routine, untick an edit, approve, look in Hevy, then undo.

## Screenshots

- [An answer and its suggested change](docs/screenshots/answer.png)
- [The queries behind it](docs/screenshots/queries.png)
- [On a phone](docs/screenshots/mobile.png)

## Still to add

Live link.
