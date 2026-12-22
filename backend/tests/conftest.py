"""Pytest setup: avoid eagerly mounting FastRTC/Gradio during test collection."""

import os

os.environ["DISABLE_DEFAULT_APP"] = "1"
os.environ["ENABLE_FASTRTC"] = "0"
