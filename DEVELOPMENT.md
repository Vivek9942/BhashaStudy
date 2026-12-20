# BhashaStudy 2.0 — Development Notes

This branch is an isolated work-in-progress. The deployed `main` branch is not changed.

## Phase 1: study notes API (initial implementation)

- `POST /api/notes` accepts JSON `{"transcript": "...", "style": "short|detailed|exam"}`.
- A configured `GROQ_API_KEY` is required server-side; never place it in the frontend or Git.
- `GROQ_MODEL` is optional (default: `openai/gpt-oss-20b`).
- Requests are bounded and the service returns generic upstream errors rather than leaking provider responses.
- New tests mock the external service and do **not** consume API credits.
- The existing transcription endpoint and frontend remain unchanged.

**Not production-ready yet.** Run all existing and new tests, configure credentials privately in a separate test deployment, and verify functionality before designing the frontend or merging to `main`.

## Next
1. Confirm the complete test suite and integration behavior.
2. Add study-notes controls to the development frontend.
3. Add loading, empty/error states and integration tests.
4. Do not merge or redeploy the existing public resume application without approval.
