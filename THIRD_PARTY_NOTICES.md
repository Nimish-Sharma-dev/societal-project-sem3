# Third-Party Notices

This project includes modified code and uses third-party open-source packages as follows.

## enricollen/fastRTC-voice-agent (Apache License 2.0)

- Source: https://github.com/enricollen/fastRTC-voice-agent
- License: Apache License, Version 2.0 (full text preserved at [backend/THIRD_PARTY_LICENSES/fastRTC-voice-agent.LICENSE](backend/THIRD_PARTY_LICENSES/fastRTC-voice-agent.LICENSE))
- Modified files adapted into this repository:
  - `backend/app/speech/provider.py` — derived from `src/speech/stt/provider.py` and `src/speech/tts/provider.py`; consolidated into a single local-only interface module.
  - `backend/app/speech/whisper_stt.py` — derived from `src/speech/stt/whisper_stt.py`; removed cloud assumptions, switched defaults to English `base.en` on CPU (`int8`), and added direct WAV/bytes decoding without requiring system `ffmpeg`.
  - `backend/app/speech/kokoro_tts.py` — derived from `src/speech/tts/kokoro_tts.py`; switched defaults to English (`lang_code="a"`, `af_heart`), added offline-friendly Hugging Face cache loading alongside local `voices/`, and fixed error handling.
  - `backend/app/speech/speech_service.py` — derived from `src/speech/speech_service.py`; removed ElevenLabs, Groq, and OpenAI providers, leaving local Whisper STT and local Kokoro TTS only.
  - `backend/app/fastrtc_stream.py` — derived from `main.py` and `main_custom_ui.py`; removed weather tool, cloud LLM providers, LiteLLM, LlamaIndex ReActAgent, and Gradio phone tunneling; wired local Whisper, deterministic command matching, module knowledge-graph Ollama Q&A, and local Kokoro into FastRTC `Stream` (`ReplyOnPause`).

## Original Implementation (No Code Copied)

- `ghosheh33/3D-Hand-Control-Project` (referenced by the user for concept only; no license file was found in that repository). All Three.js scene setup, GLB loading, bounding-box centring, pendulum GLB geometry (`scripts/generate_pendulum_glb.mjs`), and MediaPipe gesture tracking code in `frontend/` and `scripts/` were written from scratch.

## Runtime Libraries (Installed via npm / pip)

- **Three.js** (MIT) — 3D rendering and `GLTFLoader`.
- **cannon-es** (MIT) — rigid-body mechanics simulation for physics modules that require it (Simple Pendulum).
- **@mediapipe/tasks-vision** (Apache-2.0) — local hand landmark detection in screen mode (WASM and `hand_landmarker.task` downloaded during setup for offline use).
- **React / React DOM / Vite / Vitest** (MIT) — frontend UI, bundler, and tests.
- **FastAPI / Uvicorn / Pydantic / httpx / NumPy / SoundFile / cryptography** — local backend, audio utilities, and TLS helper.
- **FastRTC / faster-whisper / Kokoro / espeakng-loader** — local WebRTC audio streaming, speech-to-text, and text-to-speech.
- **Ollama** — local LLM runtime (runs user-installed local 4B model, e.g. `gemma3:4b` or `qwen3:4b`).
