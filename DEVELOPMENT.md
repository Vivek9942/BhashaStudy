# BhashaStudy 2.0 — Development branch

**Status:** Work in progress. `main` and the existing Render services are not modified.

## Phase 1: AI study notes

After audio transcription, the development frontend now displays an optional **AI Study Notes** panel with three styles (short, detailed, exam-oriented). Users can review/correct the transcript before generation, copy notes, or download them as a UTF-8 text file. It displays generated notes as plain text to avoid injecting AI-produced markup into the page, and includes progress, error, and copy controls.

### Backend API

`POST /api/notes`

Request example:

```json
{"transcript":"A sufficiently long lecture transcript with at least 30 characters.","style":"exam"}
```

Success response example:

```json
{"success":true,"notes":"...","style":"exam"}
```

Validation: transcript length 30–30,000 characters; style one of `short`, `detailed`, `exam`.

The endpoint is **disabled by default**. Set `BHASHASTUDY_ENABLE_NOTES=true` only in a private development backend. The service also needs `GROQ_API_KEY` in the **backend environment**. Optional `GROQ_MODEL` defaults to `openai/gpt-oss-20b`. Do not commit API keys or put them in browser scripts.

### Run a local backend (development only)

```powershell
python -m pip install -r requirements.txt pytest
$env:BHASHASTUDY_ENABLE_NOTES = "true"
$env:GROQ_API_KEY = "your-private-key"
python -m uvicorn main:app --app-dir src --host 127.0.0.1 --port 8000
```

Serve `frontend/` via a local development web server on port 5500 (the backend CORS allowlist currently includes localhost:5500). For development, set the backend URL **before** loading `script.js`, for example:

```html
<script>window.BHASHASTUDY_API_BASE_URL = "http://127.0.0.1:8000";</script>
<script src="script.js"></script>
```

Do **not** commit a local override that unintentionally changes production frontend routing. The default frontend API target remains the existing production backend, where `/api/notes` is **not deployed**; using the development frontend against that production backend will return an error for notes until a separate development backend exists.

**Security warning:** This feature flag is only a deployment safeguard, not authentication. Never expose an enabled notes endpoint publicly without authorization, abuse protection and rate limiting.

### Checks

GitHub Actions runs syntax and mocked tests on pushes to `develop`. Locally:

```powershell
python -m pytest -q tests/test_api.py tests/test_stt_unit.py tests/test_notes.py
node --check frontend/script.js
```

`tests/test_stt.py` is a live integration test and intentionally excluded from CI because it needs private credentials and can consume Gnani API credits.

### Phase 2: frontend polishing

- Notes can be generated from a reviewed transcript (original transcription is retained).
- Changing the transcript or note style clears any stale notes.
- Plain-text `.txt` download is available without adding dependencies.
- These frontend features are only on `develop` and are not published on the resume URL.

### Before release

- Configure and test `GROQ_API_KEY` in a separately hosted backend.
- Add abuse prevention and rate limiting before exposing an unauthenticated paid LLM endpoint.
- Test the full UI and Hindi/English transcription plus notes end to end.
- Validate model output quality; notes must not promise perfect factual accuracy.
- Verify stable CORS, hosting and rollback, and secure production configuration.
- Keep `main` unchanged until the user explicitly approves deployment.
