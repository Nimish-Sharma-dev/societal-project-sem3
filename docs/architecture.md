# Architecture

## Goal and status

This is the proposed design for the first working demo. The directory names and interfaces below are implementation targets. No application code exists yet.

## Runtime boundaries

| Part | Responsibility |
| --- | --- |
| Browser app | Responsive home page, module viewer, rendering, controls, mode selection, hand tracking and audio capture/playback |
| Module assets | GLB model, module metadata, English labels and a small JSON knowledge graph |
| Local voice service | Receive recorded speech, transcribe with local Whisper, match commands, answer questions through Ollama, synthesize answers with local Kokoro |
| Local host | Serve the browser app and assets to the laptop and phones over HTTPS after setup |
| Optional mechanics | Use cannon-es where physical interactions are needed, such as collisions or a simulated pendulum |

Use a browser-based Three.js viewer and MediaPipe hand tracking. A Python service is the proposed home for speech and Ollama integration. Evaluate the fastRTC reference for reusable voice flow and its license before adopting code. Remove weather and cloud integrations. Keep the service boundary small enough to replace the audio transport if needed.

## Proposed repository layout

```text
frontend/
  src/
    app/                 home, viewer, navigation
    viewer/              scene, GLB loading, centring, camera
    controls/            shared actions and input adapters
    gestures/            screen-only hand tracking
    locales/en.json      interface strings
  public/modules/        module manifests, GLBs, graphs
backend/
  app/                   local HTTP endpoints and voice pipeline
  tests/                 command and question pipeline tests
frontend/tests/          controls and viewer tests
docs/                    brief and design
```

These paths may change during scaffolding. Record actual commands and paths in README.md and Context.md.

## Module data

Each module has a stable ID, title and description keys, a GLB path, graph path, and optional simulation settings. Keep paths relative to the served asset root. The home page reads the module catalog and opens the viewer by ID. The viewer and question service resolve the same ID to the same module data.

Example proposed manifest entry

```json
{
  "id": "pendulum",
  "titleKey": "modules.pendulum.title",
  "descriptionKey": "modules.pendulum.description",
  "model": "/modules/pendulum/model.glb",
  "graph": "/modules/pendulum/graph.json"
}
```

The graph contains concise concepts and relationships, such as length, period and gravity, with short explanations. Validate IDs and references in tests. The service loads the graph for the selected module and supplies relevant facts to the model. If the graph cannot answer a question, the response should say so. Curriculum accuracy and broader coverage can improve after the demo.

## Rendering and interaction

Load the GLB with Three.js. Compute its world-space bounding box after loading, offset the model using the box centre, and fit the camera to its size. Use a parent transform for viewer rotation and scale so centring remains stable. Handle empty bounds and loading failures. Resize the renderer and camera for the available viewport and dispose of scene resources when leaving a module.

Use one control state for all input sources. Proposed actions are `rotateLeft`, `rotateRight`, `zoomIn`, `zoomOut`, `stop`, `start`, and `reset`. Define consistent rotation and zoom increments, limits, and reset defaults. Stop pauses ongoing motion and clears active gesture movement. Start resumes the module’s motion where applicable. Buttons and recognized commands dispatch the same actions.

Screen mode renders on black without a camera preview. Feed camera frames to MediaPipe only while screen gestures are enabled. A pinch stops motion, open-palm movement rotates, and changing distance between two hands zooms. Smooth noisy measurements and release gesture state when hands disappear. Provide a visible camera toggle and keep touch buttons usable when permission is denied.

Hologram mode renders one centred view on black. Provide an on/off vertical flip setting for the physical reflection. Stop the camera stream and disable gesture processing when entering this mode. Use voice for simulation control in this mode. Keep mode and flip settings accessible by touch, and provide backup simulation buttons in screen mode. Physical alignment and flip behavior need testing with the actual box.

## Voice and questions

1. Push-to-talk captures a short recording in the browser and submits it to the local service. Typed questions use the question endpoint directly.
2. Whisper transcribes the recording locally. Normalize casing, whitespace and punctuation, then match the supported command phrases directly.
3. Return a control action for a command. Unmatched speech becomes a question for the active module.
4. The service loads the module graph and calls the configured local Ollama model with the question and relevant facts.
5. Kokoro synthesizes the answer locally. The browser plays the returned audio and displays the answer text.

Proposed service operations include listing modules, transcribing a recording, and answering a question by module ID. The transcription response can carry the transcript and a matched action or question. Keep model names, local service addresses, and model paths configurable. Handle missing models, failed audio, and timeouts with visible messages and usable fallbacks.

## Device and offline behavior

Use a responsive layout with a large canvas, touch-sized controls, and a compact control panel on narrow screens. The laptop hosts the app and local services. Phone access requires HTTPS and a reachable laptop address. Browser microphone and camera permissions depend on the device and origin.

Install all packages, model weights, MediaPipe runtime assets and GLBs before offline use. Serve runtime assets locally and avoid remote fonts or CDN dependencies. Document the actual setup and certificate procedure once selected and tested. Validate with internet disconnected while the phone remains connected to the laptop’s local network.

## First milestone and acceptance

Start with a pendulum module and an original simple GLB unless the user supplies an asset or chooses another topic. Implement the browser viewer and controls first, then voice and questions, then gestures and the hologram view. Add cannon-es if the chosen behavior needs a mechanics solver.

- Home opens the module and its model is centred at different viewport sizes.
- Buttons and every direct voice command produce the expected state without an LLM call.
- Screen gestures work without a visible camera feed. Hologram mode stops camera use and offers vertical flip.
- A spoken or typed question receives a graph-grounded answer, with local speech playback for voice answers.
- Missing microphone, camera or model services leave clear feedback and available fallback controls.
- Laptop and phone layouts are checked, phone HTTPS access is verified, and the installed demo is exercised offline.

## Outside the first demo

Defer additional modules, curriculum expansion, Kannada and Hindi translations, advanced physics accuracy, accounts, cloud hosting, analytics, and production deployment. Preserve extension points for new modules and locale files.

