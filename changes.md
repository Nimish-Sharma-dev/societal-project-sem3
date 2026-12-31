# Changes

## 2026-12-26 — Larger tutor chat

- Enlarged the Screen Mode tutor panel on desktop and replaced the single-line question input with a resizable multiline field.
- Increased answer text size and spacing. Compact hologram voice controls remain unchanged.
- Typecheck, 29 tests and production build passed. Browser layout and physical phone testing remain pending. Reviewed skills.md and AGENTS.md.

## 2026-12-26 — Hologram setup guide

- Added a three-step laptop and sheet positioning guide with a side-view light-path diagram. Linked it from the lab guide and Screen Mode toolbar.
- Added route round-trip coverage. Physical box alignment remains unverified. Reviewed skills.md and AGENTS.md with no workflow changes.

## 2026-12-26 — Landing demonstration

- Added an interactive SVG pendulum with length, pause and reset controls and a short guide to the lab workflow.
- Typecheck, 29 tests and production build passed. Browser interaction remains unverified. Reviewed skills.md and AGENTS.md with no workflow changes.

## 2026-12-26 — Pendulum render accuracy

- Corrected inward-facing triangles on the bob and pivot pin, increased bob tessellation, and regenerated the GLB.
- Centred models through the offset group to preserve root transforms. Camera fitting now accounts for swing motion, perspective and user rotation.
- Added checks for GLB face orientation, transformed centring and projected bounds at laptop and phone aspect ratios.
- Frontend typecheck, 29 tests and production build passed. Vite reported its large-chunk warning.
- Reviewed AGENTS.md and skills.md. Browser rendering and physical hologram alignment remain unverified.

## 2026-12-26 — Project information and learning activity

- Added About the project and Learning activity pages to the workspace navigation and App routes.
- Activity shows saved and recently opened modules using existing local browser history. It does not track completion.
- Frontend typecheck, 27 tests and production build passed. Vite reported a large-chunk warning. Browser layouts were not tested in this change.
- Reviewed AGENTS.md and skills.md. Existing workflow and agent rules remain applicable.

## 2026-12-26 — Project landing page

- Added a responsive project introduction with an original SVG illustration, feature summaries and a direct dashboard link. No authentication was added.
- The root route opens the introduction and `#/dashboard` opens the workspace. Existing module and workspace routes remain available.
- Frontend typecheck, 27 Vitest tests and the production build passed. Vite reported its existing large-chunk warning. Browser and physical phone layouts were not tested in this change.
- Reviewed AGENTS.md and skills.md. Existing development and documentation workflows remain applicable.

## 2026-08-29 — Learning workspace

- Replaced the dark catalog shell with a white responsive workspace.
- Added dashboard, searchable module library, saved modules, guide and service status pages.
- Stored saved modules and recent visits in browser storage. Kept the black simulation canvas and full-display hologram mode.
- Verified desktop and phone browser layouts, library search, saving, simulation navigation and hologram mode. Frontend typecheck, tests and production build passed.
- Reviewed agent instructions and skills workflows. Existing guidance remains applicable.

## 2026-12-22 — Follow-up to merged PR #1

- Restricted manual simulation input to screen mode and moved hologram push-to-talk into the toolbar. Added tracker cancellation, recording and playback cleanup, and offline asset reporting with selective retries.
- Ran npm ci, typecheck, Vitest (21 passed), production build and backend .venv pytest -v (70 passed). Vite warned about bundle size. Starlette warned about TestClient deprecation.
- Headless Chromium at 1366×768 and 360×740 loaded the pendulum from home. Checked drag, touch events, wheel, keyboard, mode switching, flip, camera cancellation and restart, WAV requests, playback cleanup, typed request failure and microphone release on hide and exit. Used local MediaPipe, virtual devices and stubbed API responses. Gesture classification used synthetic landmarks. API tests used stubbed speech and Ollama for all seven commands and graph questions.
- Offline checks passed for MediaPipe and module files and returned failure for missing speech dependencies. The full requirements install hit DNS errors downloading the spaCy model. Live Whisper, Kokoro, FastRTC and Ollama, real gestures, mic, phone HTTPS, box alignment and physically disconnected operation remain unverified in this pass.
- Reviewed AGENTS.md. No agent rule changes were needed.

## 2026-12-22 — First module (Simple Pendulum), local voice/FastRTC/Ollama stack, and HTTPS demo

### Implemented
- Added original procedural glTF 2.0 binary generator (`scripts/generate_pendulum_glb.mjs`) and generated `frontend/public/modules/pendulum/model.glb` (45,144 bytes, 9 named nodes, 5 materials).
- Added module catalog (`frontend/public/modules/catalog.json`) and curated Simple Pendulum knowledge graph (`frontend/public/modules/pendulum/graph.json`, 13 nodes, 14 edges).
- Built responsive React/TypeScript/Vite frontend (`frontend/`) with:
  - Home page and hash-routed module viewer (`src/app/HomePage.tsx`, `src/app/ModulePage.tsx`, `src/app/App.tsx`).
  - Original Three.js `GLTFLoader` scene with fixed rest-pose `Box3` centring inside an outer pivot group (`src/viewer/centering.ts`, `src/viewer/ModuleViewer.tsx`).
  - `cannon-es` Simple Pendulum simulation (`src/modules/pendulumSimulation.ts`).
  - Unified `ControlStore` (`src/controls/controlStore.ts`) covering `rotateLeft`, `rotateRight`, `zoomIn`, `zoomOut`, `stop`, `start`, and `reset`.
  - Screen-mode offscreen MediaPipe hand tracking (`src/gestures/gestureClassifier.ts`, `src/gestures/HandTracker.ts`) using local `/mediapipe/` assets with no visible camera feed; fully disabled/stopped in hologram mode.
  - Hologram mode with a single centred view on pure `#000000` black and an on/off vertical flip toggle.
  - Push-to-talk 16 kHz mono PCM WAV recorder, base64 WAV playback, backup control buttons, and typed question fallback (`src/app/VoicePanel.tsx`, `src/services/`).
  - Locale isolation in `frontend/src/locales/en.json` and `src/locales/index.ts`.
- Built local-only FastAPI + FastRTC backend (`backend/`), adapting `enricollen/fastRTC-voice-agent` under Apache-2.0 (`backend/THIRD_PARTY_LICENSES/fastRTC-voice-agent.LICENSE`, `THIRD_PARTY_NOTICES.md`) with the weather tool and all cloud services removed:
  - Deterministic command matcher (`app/command_matcher.py`) bypassing the LLM and protecting physics questions from command hijacking.
  - Module repository and graph retriever (`app/modules_repo.py`, `app/knowledge_graph.py`).
  - Local Ollama client (`app/ollama_client.py`) defaulting to `gemma3:4b`, supporting `qwen3:4b` (`think: false` and orphan `</think>` stripping), and grounded QA service (`app/qa_service.py`).
  - Local `faster-whisper` (`base.en`, CPU `int8`) STT and `Kokoro-82M` (`af_heart`, 24 kHz WAV) TTS (`app/speech/`) with `threading.RLock()` serialization for thread-safe `espeak-ng`/PyTorch calls.
  - Local FastRTC `ReplyOnPause` WebRTC stream (`app/fastrtc_stream.py`) mounted at `/fastrtc/webrtc/offer`.
- Added scripts: `scripts/generate_cert.py`, `scripts/setup_offline_assets.py` (MediaPipe, Whisper, Kokoro, FastRTC Silero VAD), `scripts/run_demo.ps1`, `scripts/run_demo.sh`, `.gitignore`, `.gitattributes`, and `THIRD_PARTY_NOTICES.md`.

### Fixes made during live testing
- Handled orphan leading reasoning ending in `</think>` in `strip_think_tags()` after observing `qwen3:4b` emit closing-tag-only reasoning.
- Guarded default app creation behind `DISABLE_DEFAULT_APP` so `pytest` does not eagerly import `fastrtc`/`gradio`.
- Pinned `en-core-web-sm==3.8.0` in `backend/requirements.txt` after `misaki` attempted a runtime download hitting a broken chocolatey Python shim.
- Pinned `torch>=2.2.0,<2.9.0` (`torch==2.8.0`) after `torch==2.16.0` failed inside `curated_transformers` due to removed `torch.jit.script`.
- Added `--fastrtc` to `scripts/setup_offline_assets.py` to cache `freddyaboulton/silero-vad` so FastRTC mounts cleanly with `HF_HUB_OFFLINE=1`.
- Added `threading.RLock()` to `KokoroTTS` and `WhisperSTT` to serialize concurrent FastAPI worker / FastRTC calls.

### Verification results
- **Frontend**: `npm run typecheck` passed; `npm run test` passed (5 files, 15 tests); `npm run build` passed (includes `dist/mediapipe/` WASM + `hand_landmarker.task`).
- **GLB validation**: `model.glb` verified as valid glTF 2.0 binary (`magic=46546c67`, `ver=2`, exact length 45,144 bytes, 9 nodes, 5 materials).
- **Backend**: `pytest -v` passed (56 tests).
- **Ollama benchmarks**: `gemma3:4b` loaded 100% GPU (2.8 GB VRAM), cold 94.63s, warm 2.83s (`'Ready.'`); `qwen3:4b` loaded 100% GPU (3.9 GB VRAM), cold 83.77s (with orphan `</think>` tag).
- **Kokoro → Whisper round-trip**: synthesized `'Rotate left.'` (80,444 bytes, 24 kHz WAV) and transcribed back as `'Rotate left'`.
- **Live HTTPS offline-flag E2E** (`LOCAL_FILES_ONLY=1`, `HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`):
  - `GET /api/health` returned `status: "ok"`, `ollama_model: "gemma3:4b"`, `fastrtc_mounted: true`.
  - Static routes (`/`, `/modules/catalog.json`, `/modules/pendulum/model.glb`, `/modules/pendulum/graph.json`, `/mediapipe/hand_landmarker.task`) returned `200 OK`; OpenAPI confirmed `/fastrtc/webrtc/offer` and `/fastrtc/telephone/incoming`.
  - `POST /api/voice` on `"Rotate left."` returned `type: "command"`, `action: "rotateLeft"`, `llm_called: false` in 3.08s.
  - `POST /api/voice` on `"How does string length affect the time period?"` returned grounded `gemma3:4b` answer + 838,844 bytes Kokoro WAV.
  - `POST /api/ask` on `"Who won the football world cup?"` returned `grounded: false`, `llm_called: false`.
  - Warm `POST /api/ask` on `"Does a heavier bob swing faster?"` returned grounded `gemma3:4b` answer + Kokoro WAV in 13.30s; direct `httpx` `POST /api/ask` on gravity returned `200 OK` in 29.31s.
- **Headless Chromium (Playwright + SwiftShader)**:
  - Verified laptop (`1366×768`) and phone (`390×844`) layouts visually via screenshots: home page (`Local AI ready (gemma3:4b)`), centred swinging pendulum on `#000000`, zero `<video>` elements in Screen Mode, Stop/Start/Rotate/Zoom/Reset buttons, Hologram Mode vertical flip (`data-flipped` true/false) with gestures removed, and zero horizontal overflow on mobile.
  - Limitation: headless `POST /api/ask` in Playwright timed out under SwiftShader CPU contention; direct `httpx` `POST /api/ask` succeeded on the same server.
- **Not verified**: physical Pepper's Ghost box, physical phone over LAN HTTPS, live mic/webcam gesture accuracy, physically disconnected network test, and GitHub PR upload (`git push --dry-run` returned `403` for `og-omkar-alt`).

### Documentation review
- Updated `README.md`, `docs/PROJECT_PROMPT.md`, `Context.md`, `changes.md`, `skills.md`, and `docs/architecture.md`.
- Reviewed `AGENTS.md`: no rule changes needed.

## 2026-12-22 — Initial documentation

- Cloned the empty target repository and established the project README.
- Recorded the original brief, proposed architecture, agent instructions, current context, and reusable skill workflows.
- Reviewed the three reference repository pages. No reference implementation or assets were copied.
- Verification consisted of checking the repository state and reviewing the documentation. Application testing is pending implementation.

## 2026-12-22 — Offline demo follow-up

- Added Windows dependency constraints, configurable cached launcher, startup warm-up and full speech readiness checks.
- Added spoken equation expansion, shorter graph-grounded answers, full-swing framing and clearer voice recovery.
- See [docs/changes.md](docs/changes.md) for details and [docs/issues.md](docs/issues.md) for the review findings.
