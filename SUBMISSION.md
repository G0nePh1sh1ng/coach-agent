# Coach Agent

**Category:** AI and agents

Ask your Hevy log a question. Claude answers from SQL you can read, edit and rerun, and it edits a routine only on the lines you tick.

## Why it is more than a chat

- **Reasoning you can check.** Every query and result is on the page, and answers link to the query each number came from.
- **You stay in control.** The coach has no way to write. You tick the edits you want, the server checks that the routine has not changed since, writes, reads it back, and offers an undo.
- **It can say no.** It is told to leave a lift alone when it is progressing, and to say when the log cannot answer.

## How to test

1. Open the home page and press each question. No login needed.
2. Press "Edit this query" under any query, change it, and run it. Try `DELETE FROM sets`.
3. With a Hevy account, choose "Connect Hevy and ask your own", ask for one change to a routine, untick an edit, approve, look in Hevy, then undo.

## Screenshots

- [An answer and its suggested change](docs/screenshots/answer.png)
- [A suggestion waiting for approval, from the local stand-ins for Hevy and Claude](docs/screenshots/live.png)
- [On a phone](docs/screenshots/mobile.png)

## Still to add

Live link.
