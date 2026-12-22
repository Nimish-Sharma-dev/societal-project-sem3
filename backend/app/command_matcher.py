"""Deterministic voice command matcher.

Matches viewer control commands directly without calling the LLM.
Deliberately conservative so physics questions containing words like
"stop", "start", or "zoom" are routed to the knowledge-graph Q&A flow.
"""

from __future__ import annotations

import re

from .models import ControlAction

_QUESTION_STARTERS = (
    "what ",
    "why ",
    "how ",
    "when ",
    "where ",
    "who ",
    "which ",
    "is ",
    "are ",
    "does ",
    "do ",
    "did ",
    "will ",
    "should ",
    "explain ",
    "tell me ",
    "describe ",
    "define ",
    "give me ",
)

_POLITE_PREFIX_RE = re.compile(
    r"^(?:(?:can|could|would)\s+you\s+)?(?:please\s+|now\s+|just\s+|okay\s+|ok\s+|hey\s+|um\s+|uh\s+)*"
)
_POLITE_SUFFIX_RE = re.compile(
    r"(?:\s+(?:please|now|it|the model|the view|the simulation|the pendulum|again|a bit|a little|slightly|back))+$"
)

# Exact normalized phrases mapped to shared frontend/backend ControlAction names.
_PHRASE_TO_ACTION: dict[str, ControlAction] = {
    # Rotate left
    "rotate left": "rotateLeft",
    "turn left": "rotateLeft",
    "spin left": "rotateLeft",
    "move left": "rotateLeft",
    "rotate to the left": "rotateLeft",
    "turn to the left": "rotateLeft",
    "rotate anti clockwise": "rotateLeft",
    "rotate anticlockwise": "rotateLeft",
    "rotate counterclockwise": "rotateLeft",
    "rotate counter clockwise": "rotateLeft",
    "left": "rotateLeft",
    # Rotate right
    "rotate right": "rotateRight",
    "rotate write": "rotateRight",  # common Whisper homophone
    "turn right": "rotateRight",
    "spin right": "rotateRight",
    "move right": "rotateRight",
    "rotate to the right": "rotateRight",
    "turn to the right": "rotateRight",
    "rotate clockwise": "rotateRight",
    "right": "rotateRight",
    # Zoom in
    "zoom in": "zoomIn",
    "zoom closer": "zoomIn",
    "closer": "zoomIn",
    "move closer": "zoomIn",
    "make it bigger": "zoomIn",
    "bigger": "zoomIn",
    "larger": "zoomIn",
    "enlarge": "zoomIn",
    "scale up": "zoomIn",
    "magnify": "zoomIn",
    # Zoom out
    "zoom out": "zoomOut",
    "zoom back": "zoomOut",
    "zoom farther": "zoomOut",
    "zoom further": "zoomOut",
    "move back": "zoomOut",
    "farther": "zoomOut",
    "further": "zoomOut",
    "make it smaller": "zoomOut",
    "smaller": "zoomOut",
    "shrink": "zoomOut",
    "scale down": "zoomOut",
    # Stop / Pause
    "stop": "stop",
    "stop motion": "stop",
    "stop simulation": "stop",
    "stop moving": "stop",
    "pause": "stop",
    "pause simulation": "stop",
    "freeze": "stop",
    "halt": "stop",
    "hold": "stop",
    "hold on": "stop",
    # Start / Resume
    "start": "start",
    "start motion": "start",
    "start simulation": "start",
    "start moving": "start",
    "resume": "start",
    "resume simulation": "start",
    "play": "start",
    "continue": "start",
    "unpause": "start",
    "go": "start",
    # Reset
    "reset": "reset",
    "reset view": "reset",
    "reset camera": "reset",
    "reset model": "reset",
    "reset simulation": "reset",
    "reset position": "reset",
    "back to start": "reset",
    "back to center": "reset",
    "back to centre": "reset",
    "center": "reset",
    "centre": "reset",
}

_CAN_YOU_COMMAND_RE = re.compile(r"^(?:can|could|would)\s+you\s+(?:please\s+)?(.+?)\??$")


def normalize_utterance(text: str) -> str:
    """Lowercase, normalize dashes/whitespace, and strip non-word punctuation except '?'."""
    cleaned = text.lower().strip()
    cleaned = cleaned.replace("-", " ")
    cleaned = re.sub(r"[^a-z0-9\s?]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def match_command(transcript: str) -> ControlAction | None:
    """Return a ControlAction when transcript is a direct viewer command, else None."""
    if not transcript or not transcript.strip():
        return None

    normalized = normalize_utterance(transcript)
    if not normalized:
        return None

    # Allow polite question-shaped imperatives like "could you rotate left?"
    is_question_mark = normalized.endswith("?")
    if is_question_mark:
        can_match = _CAN_YOU_COMMAND_RE.match(normalized)
        if not can_match:
            return None
        candidate = can_match.group(1).strip()
    else:
        if any(normalized.startswith(prefix) for prefix in _QUESTION_STARTERS):
            return None
        candidate = normalized

    candidate = candidate.rstrip("?").strip()
    if candidate in _PHRASE_TO_ACTION:
        return _PHRASE_TO_ACTION[candidate]

    # Strip polite filler prefix once
    stripped = _POLITE_PREFIX_RE.sub("", candidate).strip()
    if stripped in _PHRASE_TO_ACTION:
        return _PHRASE_TO_ACTION[stripped]

    # Strip polite trailing filler (e.g., "rotate left please", "zoom in a bit")
    stripped_both = _POLITE_SUFFIX_RE.sub("", stripped).strip()
    if stripped_both in _PHRASE_TO_ACTION:
        return _PHRASE_TO_ACTION[stripped_both]

    return None
