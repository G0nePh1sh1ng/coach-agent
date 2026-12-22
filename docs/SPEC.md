# Coach Agent product spec

## Status

Scaffolding only. Routine analysis, proposals, and Hevy writes are planned, not
implemented.

## User

An athlete who wants help reviewing their training routine but expects to stay
in control of every change.

## Core flow

1. Connect Hevy with the minimum approved read access.
2. Review training context and request a routine proposal.
3. Inspect a before-and-after diff, rationale, and any uncertainty.
4. Explicitly approve one specific proposal.
5. Apply only that approved change through a confirmed Hevy write capability
   and show the result.

## Must-have features

- Suggestions grounded in visible workout and routine context.
- A complete, understandable diff with rationale and reversibility notes.
- No writes until a distinct, informed approval for the exact proposed change.
- Confirmation of what changed, and useful error handling if applying it fails.
- Clear controls to reject a proposal, disconnect, and delete retained data.
- Advice framed as optional general training information, not medical care.

## Hevy scopes needed

The concept needs read access to workouts and the current routine, plus
permission to create or update a routine after approval. The published API spec
does not establish routine read/write endpoints or OAuth scope names. Verify
that these capabilities exist and their exact minimum scopes in current
official Hevy documentation before configuring an app; do not request write
access unless explicitly supported.

## Out of scope

- Applying changes without an explicit user approval action.
- Automatically changing a routine on a schedule.
- Medical diagnosis, guaranteed results, or replacing a qualified coach.
- Using Hevy data to train or fine-tune AI models.
- Implementing proposals or routine writes in this scaffold.

## Open questions

- Which routine fields can the current Hevy API read and update?
- How should proposals account for injuries, equipment, and user constraints?
- What review, undo, and conflict-handling behavior is possible with the API?
- Which AI provider and data-retention terms are acceptable?
- What exact Hevy OAuth scopes are available for workout/routine read and write?
- How does the one-app-per-developer Labs rule affect the competition plan?
