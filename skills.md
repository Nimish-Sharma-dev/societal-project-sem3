# Agent skills and workflows

Use available skills when they fit the task. Skill names vary by agent environment. Read the installed skill instructions before using a skill and record meaningful workflow changes here.

## Fast development workflow

1. Read the project context and inspect existing files.
2. Choose one small end-to-end task with a clear acceptance check.
3. Implement using existing conventions and original code.
4. Run focused tests, then exercise the relevant user flow.
5. Update the documentation listed in [AGENTS.md](AGENTS.md).

## Useful capabilities

| Capability | When to use it | Expected output |
| --- | --- | --- |
| Repository navigation | Starting a task | Relevant paths and existing conventions |
| Frontend development | Building the home page or viewer | Responsive UI with keyboard and touch controls |
| Three.js and GLB work | Adding a module | Centred model, stable camera, clean resource disposal |
| MediaPipe integration | Implementing screen gestures | Gesture state and repeatable input checks |
| Local Python audio | Connecting speech | Whisper transcription and Kokoro playback |
| Local model integration | Answering doubts | Ollama response grounded in module data |
| Testing and browser inspection | Before handoff | Test results and observed layout behavior |
| Documentation | Every change | Current setup, context, and change log |

## Parallel work

When the user or applicable instructions authorize agents, divide work by clear file ownership. Agree on module and control contracts first. Integrate and test the combined result before reporting completion. Avoid simultaneous edits to shared documentation.

## Reusable checks

- Model centring stays consistent across different GLB bounds.
- Hologram mode shows one view, supports vertical flip, and never activates gestures.
- Screen mode shows no camera feed and supports the specified gestures.
- Every direct command works without calling the language model.
- Typed questions and buttons remain usable when audio is unavailable.
- Phone layout fits a 6–7 inch screen and the installed demo works offline.

## Lessons learned (2026-12-22)

- **Run heavy model downloads/imports sequentially on Windows**: parallel cold imports of `torch`, `kokoro`, `fastrtc`, and `vite build` saturate disk/CPU and look like hangs.
- **Always use `python -u`** in background scripts so download/startup logs flush immediately.
- **Kokoro-82M offline setup**: pin `en-core-web-sm==3.8.0` in `requirements.txt` (prevents runtime `spacy.cli.download` calls) and pin `torch>=2.2.0,<2.9.0` (needed by `curated_transformers` `@torch.jit.script`).
- **FastRTC offline setup**: pre-cache `freddyaboulton/silero-vad` via `get_silero_model()` in `scripts/setup_offline_assets.py` so `ReplyOnPause` mounts with `HF_HUB_OFFLINE=1`.
- **Thread safety**: guard `KokoroTTS` (`espeak-ng`) and `WhisperSTT` with `threading.RLock()` when serving from FastAPI worker threads alongside FastRTC.
- **Test Ollama reasoning models live**: `qwen3:4b` can emit orphan `</think>` closing tags without an opening `<think>`; `strip_think_tags()` handles both forms.
- **Fast pytest collection**: set `DISABLE_DEFAULT_APP=1` in `backend/tests/conftest.py` to avoid eagerly importing `fastrtc`/`gradio` during test collection.
- **Live visual verification**: when Chrome remote debugging is unavailable for the browser subagent, Playwright headless Chromium with SwiftShader captures accurate laptop and mobile layouts (avoid relying on SwiftShader simultaneously with CPU-bound PyTorch TTS benchmarks).

## Regression checks for mode changes

For workspace changes, check the dashboard, library search, saved modules, guide and service status at desktop and phone widths. Verify that saved and recent modules persist in the browser and that hologram mode hides the workspace navigation.

Delay camera permission, enter hologram mode, then grant access. Verify the returned track ends and screen mode can start tracking again. Repeat with a pending microphone request and hide the panel. Check both widths with simulated media before hardware testing. Run the offline setup script with --check to audit the cache without downloading.
