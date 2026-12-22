"""Tests for deterministic direct voice command matching (no LLM)."""

import pytest

from app.command_matcher import match_command


@pytest.mark.parametrize(
    ("utterance", "expected"),
    [
        ("rotate left", "rotateLeft"),
        ("Rotate left.", "rotateLeft"),
        ("please rotate left!", "rotateLeft"),
        ("turn left", "rotateLeft"),
        ("can you rotate left?", "rotateLeft"),
        ("rotate right", "rotateRight"),
        ("ROTATE RIGHT", "rotateRight"),
        ("rotate write", "rotateRight"),
        ("turn right a bit", "rotateRight"),
        ("zoom in", "zoomIn"),
        ("Zoom in please.", "zoomIn"),
        ("make it bigger", "zoomIn"),
        ("zoom out", "zoomOut"),
        ("zoom out a little", "zoomOut"),
        ("make it smaller", "zoomOut"),
        ("stop", "stop"),
        ("Stop!", "stop"),
        ("pause simulation", "stop"),
        ("freeze", "stop"),
        ("start", "start"),
        ("resume", "start"),
        ("play", "start"),
        ("start again", "start"),
        ("reset", "reset"),
        ("reset view", "reset"),
        ("reset the model", "reset"),
        ("could you please reset?", "reset"),
    ],
)
def test_matches_direct_commands(utterance: str, expected: str) -> None:
    assert match_command(utterance) == expected


@pytest.mark.parametrize(
    "utterance",
    [
        "",
        "   ",
        "why does a pendulum stop?",
        "why does a pendulum stop moving",
        "when does the bob stop",
        "what happens when I zoom in on the bob",
        "how do you start a pendulum",
        "does length reset the time period",
        "stop and explain gravity",
        "please explain restoring force",
        "tell me about the time period formula",
        "what is the effect of mass on a pendulum",
    ],
)
def test_does_not_hijack_questions(utterance: str) -> None:
    assert match_command(utterance) is None
