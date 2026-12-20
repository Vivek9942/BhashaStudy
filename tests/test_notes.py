"""Tests for optional study-notes API; no live Groq calls or credits needed."""

import sys
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))

from main import app
from notes import generate_notes

client = TestClient(app)


def test_notes_reject_short_transcript():
    response = client.post("/api/notes", json={"transcript": "hello"})
    assert response.status_code == 422


def test_notes_reject_unknown_style():
    response = client.post(
        "/api/notes", json={"transcript": "The lecture discusses supervised learning and classification.", "style": "unknown"}
    )
    assert response.status_code == 422


def test_notes_generate_mocked():
    with patch("notes.generate_notes", return_value="# Summary\\n- Supervised learning"):
        response = client.post(
            "/api/notes",
            json={"transcript": "The lecture discusses supervised learning and classification.", "style": "exam"},
        )
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["style"] == "exam"


def test_notes_missing_key_is_safe():
    with patch.dict("os.environ", {}, clear=True):
        response = client.post(
            "/api/notes",
            json={"transcript": "The lecture discusses supervised learning and classification."},
        )
    assert response.status_code == 503
    assert "GROQ_API_KEY missing" in response.json()["detail"]


def test_notes_llm_request_is_mocked():
    with patch.dict("os.environ", {"GROQ_API_KEY": "test-only"}):
        with patch("notes.requests.post") as post:
            post.return_value.json.return_value = {
                "choices": [{"message": {"content": "## Key Ideas\\n- Classification"}}]
            }
            result = generate_notes(
                "The lecture discusses supervised learning and classification.", "short"
            )
    assert result.startswith("## Key Ideas")
    assert post.call_args.kwargs["timeout"] == 45
