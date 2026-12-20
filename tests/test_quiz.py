"""Quiz API tests are offline and never spend Groq credits."""

import os
import sys
import json
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
from main import app
from quiz import generate_quiz

client = TestClient(app)
TEXT = "The lecture explains supervised machine learning through classification examples and model evaluation."


def question(i):
    return {
        "question": f"Which supervised learning principle is mentioned in example {i}?",
        "options": ["Classification", "Clustering", "Sorting", "Encryption"],
        "correct_index": 0,
        "explanation": "The lecture describes supervised classification.",
    }


def test_disabled_by_default():
    with patch.dict(os.environ, {}, clear=True):
        with patch("quiz.requests.post") as provider:
            result = client.post("/api/quiz", json={"transcript": TEXT})
        assert result.status_code == 503
        provider.assert_not_called()


def test_short_transcript_rejected():
    assert client.post("/api/quiz", json={"transcript": "short"}).status_code == 422


def test_invalid_question_count_rejected():
    for count in [0, 2, 11]:
        assert client.post("/api/quiz", json={"transcript": TEXT, "count": count}).status_code == 422


def test_whitespace_rejected():
    assert client.post("/api/quiz", json={"transcript": " " * 60}).status_code == 422


def test_success_mocked_api():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_QUIZ": "true"}):
        with patch("quiz.generate_quiz", return_value=[question(i) for i in range(3)]):
            result = client.post("/api/quiz", json={"transcript": TEXT, "count": 3})
    assert result.status_code == 200
    assert len(result.json()["questions"]) == 3
    assert result.json()["questions"][0]["correct_index"] == 0


def test_missing_key_is_safe():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_QUIZ": "true"}, clear=True):
        result = client.post("/api/quiz", json={"transcript": TEXT})
    assert result.status_code == 503
    assert "GROQ_API_KEY" not in result.text


def test_upstream_failure_is_sanitized():
    with patch.dict(os.environ, {"BHASHASTUDY_ENABLE_QUIZ": "true"}):
        with patch("quiz.generate_quiz", side_effect=ValueError("secret provider payload")):
            result = client.post("/api/quiz", json={"transcript": TEXT})
    assert result.status_code == 502
    assert "secret provider payload" not in result.text


def test_generation_parses_and_validates_model_json():
    with patch.dict(os.environ, {"GROQ_API_KEY": "fake-only"}):
        with patch("quiz.requests.post") as provider:
            provider.return_value.json.return_value = {
                "choices": [{"message": {"content": json.dumps({"questions": [question(i) for i in range(3)]})}}]
            }
            data = generate_quiz(TEXT, 3)
            assert len(data) == 3
            assert data[0].correct_index == 0
            assert provider.call_args.kwargs["timeout"] == 45
            assert provider.call_args.kwargs["json"]["response_format"] == {"type": "json_object"}


def test_model_wrong_question_count_fails():
    with patch.dict(os.environ, {"GROQ_API_KEY": "fake-only"}):
        with patch("quiz.requests.post") as provider:
            provider.return_value.json.return_value = {
                "choices": [{"message": {"content": json.dumps({"questions": [question(0)]})}}]
            }
            try:
                generate_quiz(TEXT, 3)
            except ValueError:
                pass
            else:
                raise AssertionError("incorrect count should fail")


def test_duplicate_options_fail():
    with patch.dict(os.environ, {"GROQ_API_KEY": "fake-only"}):
        with patch("quiz.requests.post") as provider:
            q = question(0)
            q["options"] = ["Same", "Same", "Other", "Last"]
            provider.return_value.json.return_value = {
                "choices": [{"message": {"content": json.dumps({"questions": [q] * 3})}}]
            }
            try:
                generate_quiz(TEXT, 3)
            except ValueError:
                pass
            else:
                raise AssertionError("duplicate options should fail")
