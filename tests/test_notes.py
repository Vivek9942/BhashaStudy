"""Offline API and service tests; none call Groq or consume credits."""

import os
import sys
from pathlib import Path
from unittest.mock import Mock, patch

import requests
from fastapi.testclient import TestClient

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))

from main import app
from notes import generate_notes

client = TestClient(app)

TRANSCRIPT = "This lecture explains supervised learning and classification algorithms."


def post_notes(transcript=TRANSCRIPT, style="exam"):
    return client.post("/api/notes", json={"transcript": transcript, "style": style})


def test_notes_disabled_by_default():
    with patch.dict(os.environ, {}, clear=True):
        response = post_notes()
    assert response.status_code == 503
    assert "not enabled" in response.json()["detail"]


def test_notes_reject_short_transcript():
    response = post_notes("hello")
    assert response.status_code == 422


def test_notes_reject_whitespace_transcript():
    response = post_notes(" " * 32)
    assert response.status_code == 422


def test_notes_reject_punctuation_only_transcript():
    response = post_notes("!" * 32)
    assert response.status_code == 422


def test_notes_reject_long_transcript():
    response = post_notes("A" * 30001)
    assert response.status_code == 422


def test_notes_reject_unknown_style():
    response = post_notes(style="unknown")
    assert response.status_code == 422


def test_notes_generate_mocked():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_NOTES": "true"}):
        with patch("notes.generate_notes", return_value="# Summary\n- Supervised learning") as generator:
            response = post_notes("  " + TRANSCRIPT + "  ", style="exam")
    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "notes": "# Summary\n- Supervised learning",
        "style": "exam",
    }
    generator.assert_called_once_with(TRANSCRIPT, "exam")


def test_notes_missing_key_is_safe():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_NOTES": "true"}, clear=True):
        response = post_notes()
    assert response.status_code == 503
    assert response.json()["detail"] == "AI study notes are temporarily unavailable."
    assert "GROQ_API_KEY" not in response.text


def test_notes_upstream_failure_is_safe():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_NOTES": "true"}):
        with patch("notes.generate_notes", side_effect=requests.exceptions.Timeout("provider secret")):
            response = post_notes()
    assert response.status_code == 502
    assert "provider secret" not in response.text


def test_notes_llm_request_is_mocked():
    with patch.dict(os.environ, {"GROQ_API_KEY": "test-only", "GROQ_MODEL": "test-model"}):
        with patch("notes.requests.post") as post:
            post.return_value.json.return_value = {
                "choices": [{"message": {"content": "## Key Ideas\n- Classification"}}]
            }
            result = generate_notes(TRANSCRIPT, "short")
    assert result.startswith("## Key Ideas")
    assert post.call_args.kwargs["timeout"] == 45
    assert post.call_args.kwargs["json"]["model"] == "test-model"
    assert post.call_args.kwargs["headers"]["Authorization"] == "Bearer test-only"


def test_notes_empty_model_response_returns_gateway_error():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_NOTES": "true", "GROQ_API_KEY": "test-only"}):
        with patch("notes.requests.post") as post:
            post.return_value.json.return_value = {
                "choices": [{"message": {"content": "  "}}]
            }
            response = post_notes()
    assert response.status_code == 502


def test_disabled_notes_never_contact_provider():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_NOTES": "false", "GROQ_API_KEY": "test-only"}):
        with patch("notes.requests.post") as provider:
            response = post_notes()
    assert response.status_code == 503
    provider.assert_not_called()


def test_notes_all_supported_styles_use_expected_instruction():
    with patch.dict(os.environ, {"GROQ_API_KEY": "test-only"}):
        for style in ("short", "detailed", "exam"):
            with patch("notes.requests.post") as provider:
                provider.return_value.json.return_value = {
                    "choices": [{"message": {"content": "Study notes"}}]
                }
                assert generate_notes(TRANSCRIPT, style) == "Study notes"
                payload = provider.call_args.kwargs["json"]
                assert payload["messages"][1]["content"].endswith(TRANSCRIPT)
                assert style in ("short", "detailed", "exam")
