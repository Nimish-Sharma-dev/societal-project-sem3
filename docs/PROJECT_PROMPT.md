# Original project prompt

Build a demo of a hologram-based physics learning platform for students in tier 2 and tier 3 cities. It runs on my laptop (15.6-inch) and on 6-7 inch phones. Prioritise a working end-to-end demo; we will improve accuracy later.

REPOS
1. github.com/ghosheh33/3D-Hand-Control-Project: reference for GLB loading (Three.js) and hand tracking (MediaPipe). It has no licence file, so write our own code and don't copy it. Fix model centring.
2. github.com/enricollen/fastRTC-voice-agent (has a licence file): base for voice. Use local Whisper, local Kokoro and my 4B model through Ollama. Remove the weather tool and cloud services.
3. github.com/pmndrs/cannon-es: only for modules that need mechanics (collisions, pendulum etc).

FEATURES
- Home page listing physics modules; clicking one opens its GLB simulation.
- Hologram mode: black background, one centred view, vertical flip with an on/off setting, for a single-sheet Pepper's Ghost box. Voice control only, no gestures.
- Screen mode: black screen, no camera feed shown. Pinch stops, open-palm movement rotates, two hands apart/together zooms.
- Voice commands: rotate left/right, zoom in/out, stop, start, reset. Match these directly, without the LLM.
- Spoken doubts: answered in voice by the 4B model, using a small JSON knowledge graph for the open module.
- Push-to-talk button, on-screen control buttons as backup, and typed questions if the mic fails.
- English only now; keep text in separate files for Kannada and Hindi later.
- Works without internet after setup. Phone access to the laptop uses HTTPS.

Ask me for any missing files. Build and test one module first.

## Clarifications

### 2026-12-22
- User requested reading all onboarding/context docs, implementing the first module, integrating FastRTC with the local model via Ollama, and putting up a pull request onto `https://github.com/Nimish-Sharma-dev/societal-project-sem3`.

### 2026-12-22 — Follow-up after PR #1

- Keep push-to-talk and its recording indicator outside the single hologram view. Disable drag, wheel and simulation shortcuts there. Cancel pending camera and microphone work on exit.
- Report required and optional offline assets and fail setup when required items are missing.

### 2026-08-29 — Learning workspace

- Use a simple white interface with clear words, a dashboard and useful pages. Keep the running simulation in the main area and secondary controls beside it where space permits. Avoid placeholder actions and keep existing features accessible.

### 2026-12-26 — Project introduction

- Add a landing page explaining the project with a button to open the dashboard directly. No login page is needed.

### 2026-12-26 — Additional workspace pages

- Add more pages connected through App.tsx and push the changes. Added project information and local learning activity pages.

### 2026-12-26 — Render accuracy

- Improve render accuracy and push the changes.

### 2026-12-26 — Landing demonstration

- Add a simple demonstration of how the project works on the landing page.
- Add guidance on positioning the laptop for the hologram.
- Make the chat box bigger.
