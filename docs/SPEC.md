# Coach Agent product spec

## Status
Explainable training analysis and approved routine changes.

## User
TBD.

## Core flow
TBD.

## Must-have features
- Run read-only SQL on user training data.
- Show every query and result.
- Propose routine changes as a diff.
- Write to Hevy only after approval.

## Hevy data needed
Training history and routine data for reads; write scope TBD.

## Privacy
- Minimize collected and stored data.
- Provide clear access, retention, disconnect and deletion behavior.
- Do not sell or share Hevy training data outside stated purposes.
- Use Hevy login and exact read/write permissions once confirmed.

## Out of scope
- App feature implementation in this scaffold.
- Unknown OAuth URLs, scopes or rate limits.
- Hevy writes unless the concept explicitly requires approval and they are added later.

## Open questions
- TBD.
- Exact OAuth URLs and scopes: TBD.
- Numeric rate limits: TBD.

