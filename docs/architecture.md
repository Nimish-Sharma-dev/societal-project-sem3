# Architecture

## Goal and status

Implemented for the first milestone (**Simple Pendulum** module) in PR #1. Additional modules, Kannada/Hindi translations, and physical hardware validation remain planned.

## Runtime boundaries

| Part | Responsibility |
| --- | --- |
| Browser app (`frontend/`) | Responsive home page, module viewer, Three.js rendering, shared controls, Screen/Hologram mode switching, offscreen MediaPipe hand tracking, Web Audio WAV capture, WAV playback |
| Module assets (`frontend/public/modules/`) | `catalog.json`, original GLB model (`pendulum/model.glb`), and curated JSON knowledge graph (`pendulum/graph.json`) — single source of truth shared with the backend |
| Local voice service (`backend/`) | FastAPI server receiving recorded WAV or typed questions, transcribing with local `faster-whisper`, matching commands deterministically, answering questions via module graph + local Ollama 4B (`gemma3:4b` default), synthesizing answers with local `Kokoro-82M`, and mounting an optional FastRTC `ReplyOnPause` WebRTC stream |
| Local host | Single-origin HTTPS server (`https://0.0.0.0:8443`, self-signed cert with SANs from `scripts/generate_cert.py`) serving both API and built `frontend/dist` |
| Mechanics (`cannon-es`) | Isolated in `frontend/src/modules/pendulumSimulation.ts` and enabled per module via `"usesMechanics": true` |

The speech layer (`backend/app/speech/`) and FastRTC stream adapter (`backend/app/fastrtc_stream.py`) are adapted from `enricollen/fastRTC-voice-agent` (Apache-2.0) with the weather tool, LiteLLM, LlamaIndex ReActAgent, Gradio `--phone`, and all cloud providers removed.

## Implemented repository layout

The root hash route renders `LandingPage.tsx` without the workspace shell. Its dashboard link opens `#/dashboard` directly with no authentication. The browser shell in `frontend/src/app/LabLayout.tsx` provides responsive navigation. `navigation.ts` maps hash routes, `LearningPages.tsx` renders the dashboard and learning pages, and `learningStorage.ts` stores saved modules and recent visits on the device. The simulation uses the existing viewer and voice controls. Hologram mode hides the workspace shell so the black display fills the screen.

`ProjectPages.tsx` provides the About and Learning Activity pages. Activity derives its counts from the current catalog and browser history and does not track completion.

```text
frontend/
  src/
    app/                 App.tsx, HomePage.tsx, ModulePage.tsx, ControlPad.tsx, VoicePanel.tsx
    viewer/              centering.ts, ModuleViewer.tsx
    controls/            controlStore.ts
    gestures/            gestureClassifier.ts, HandTracker.ts
    modules/             pendulumSimulation.ts (cannon-es)
    services/            api.ts, audioRecorder.ts, audioPlayer.ts
    locales/             en.json, index.ts
    types/               module.ts
  public/modules/        catalog.json, pendulum/model.glb, pendulum/graph.json
  public/mediapipe/      local wasm/ + hand_landmarker.task (gitignored, created by setup script)
  tests/                 controlStore, centering, gestureClassifier, pendulumSimulation, locales
backend/
  THIRD_PARTY_LICENSES/  fastRTC-voice-agent.LICENSE (Apache-2.0)
  app/
    config.py, models.py, command_matcher.py, modules_repo.py, knowledge_graph.py
    ollama_client.py, qa_service.py, audio_utils.py, fastrtc_stream.py, main.py
    speech/              provider.py, whisper_stt.py, kokoro_tts.py, speech_service.py
  tests/                 conftest.py, command matcher, graph, audio utils, Ollama/QA, API & FastRTC handler
scripts/
  generate_pendulum_glb.mjs, generate_cert.py, setup_offline_assets.py, run_demo.ps1, run_demo.sh
docs/
  PROJECT_PROMPT.md, architecture.md
```

## Module data

Each entry in `frontend/public/modules/catalog.json` defines `id`, `titleKey`, `descriptionKey`, `model`, `graph`, `usesMechanics`, `defaultMode`, and `ready`. Both browser and backend resolve `id` to the same module assets.

```json
{
  "id": "pendulum",
  "titleKey": "modules.pendulum.title",
  "descriptionKey": "modules.pendulum.description",
  "model": "/modules/pendulum/model.glb",
  "graph": "/modules/pendulum/graph.json",
  "usesMechanics": true,
  "defaultMode": "screen",
  "ready": true
}
```

Knowledge graphs contain `nodes` (`id`, `label`, `keywords`, `summary`, optional `formula`) and directed `edges` (`from`, `to`, `relation`, optional `note`). `backend/app/knowledge_graph.py` validates references and performs deterministic keyword/token retrieval with 1-hop edge expansion. Questions below threshold return an out-of-scope message without calling Ollama.

## Rendering and interaction

The `HologramSetup.tsx` route provides a step-by-step side-view setup guide. The simulation links to it with the module ID so users can return to the module.

The Screen Mode voice panel includes a resizable multiline question field. The compact hologram toolbar continues to use voice controls only.

The landing demonstration uses a lightweight SVG and a small-angle pendulum illustration. It runs independently of the full Three.js module and respects the reduced-motion preference on entry.

- `centerModelAtOrigin()` computes precise world-space `Box3` bounds at rest, validates dimensions, and offsets the inner `ModelCenterOffset` group by `-center`. The outer `ModelPivotRoot` group handles user rotation and scale.
- `computeSwingRadius()` samples the pivot motion and adds a margin for motion between samples. `computeSphereFitDistance()` fits that radius against the narrower camera field of view, keeping the default view stable during rotation on laptop and portrait screens.
- `ControlStore` provides unified actions: `rotateLeft`, `rotateRight`, `zoomIn`, `zoomOut`, `stop`, `start`, and `reset`, plus continuous clamped deltas for touch drag and hand gestures.
- **Screen mode**: pure `#000000` canvas, no visible `<video>` element. Offscreen MediaPipe `HandLandmarker` runs only while toggled on; pinch edge-triggers `stop`, single open-palm movement rotates, two hands apart/together zoom. Assets load strictly from `/mediapipe/`.
- **Hologram mode**: single centred view on pure `#000000` canvas with vertical flip toggle (`scaleY(-1)` on canvas wrapper so HUD stays upright). The toolbar hosts push-to-talk and playback controls. Only screen mode binds drag, wheel and simulation shortcuts. Mode changes leave the Three.js scene mounted.
- Each tracker start has a generation number. Stopping invalidates pending work, releases video and cancels the frame loop. Late models and streams are closed. Unmounting the voice controls invalidates pending microphone capture, stops audio and suppresses stale responses.

## Voice and question endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /api/health` | Ollama connectivity/model status, Whisper/Kokoro load state, FastRTC mount status |
| `GET /api/modules` | List modules from `catalog.json` |
| `GET /api/modules/{id}/graph` | Fetch module knowledge graph and update active FastRTC module ID |
| `POST /api/voice` | Upload push-to-talk audio → Whisper STT → `match_command()` (no LLM) OR graph-grounded Ollama → optional Kokoro WAV |
| `POST /api/ask` | Typed question → graph-grounded Ollama → optional Kokoro WAV |
| `POST /api/tts` | Synthesize text to 24 kHz mono PCM16 WAV via Kokoro |
| `WS /api/events` | Broadcast channel for FastRTC voice command/answer events and active module updates |
| `POST /fastrtc/webrtc/offer` | Optional FastRTC WebRTC hands-free audio stream (requires pre-cached Silero VAD) |

## Device and offline behavior

Run `scripts/setup_offline_assets.py` while online to cache MediaPipe WASM + `hand_landmarker.task`, `faster-whisper` `base.en`, `Kokoro-82M` + `af_heart`, and FastRTC's `silero-vad`. No remote fonts or CDN scripts are referenced. Run `scripts/run_demo.ps1 -Offline` (or `run_demo.sh --offline`) to launch with `LOCAL_FILES_ONLY=1`, `HF_HUB_OFFLINE=1`, and `TRANSFORMERS_OFFLINE=1`. Phones connect to `https://<laptop-ip>:8443` over the local network using the generated self-signed TLS cert.

## Outside the first demo

Deferred: additional physics modules, Kannada and Hindi translation files (`kn.json`, `hi.json`), physical Pepper's Ghost box calibration, curriculum expansion, accounts, analytics, and cloud deployment.

## Offline verification

The setup script compares the six MediaPipe files with the installed package and reads both TFLite entries in the hand model archive before replacement. Speech checks run in isolated processes with offline flags set before imports. A failed probe can trigger online setup followed by a fresh offline probe. The catalog selects required GLBs and graphs. These checks cover assets, while the Ollama server, HTTPS and hardware need separate runtime checks.

## Offline demo follow-up

The Windows launcher accepts explicit Python, cache and Ollama model-store paths. It starts or reuses a loopback Ollama service and stops a service it owns on exit. Offline startup warms installed models. Health includes speech and FastRTC readiness. The viewer fits the full pendulum swing at default zoom. Supported equations are expanded for speech while display notation is preserved.

See [changes](changes.md) and [issues](issues.md).
