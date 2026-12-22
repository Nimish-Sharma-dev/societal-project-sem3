# Project context

## Current state

The repository began empty. The initial documentation defines the intended demo and proposed architecture. There is no runnable application or test suite yet.

## Decisions

- First milestone is one module with a GLB, viewer controls, local voice, grounded questions, and mobile layout.
- Proposed first module is a pendulum. A simple visual animation can establish the flow, with cannon-es introduced if the chosen simulation needs it.
- Browser rendering and input are separate from local speech and language services.
- Screen mode supports hand tracking without showing the camera feed. Hologram mode uses a single centred view and optional vertical flip with gestures disabled.
- The command path bypasses the LLM. Question answering receives only the open module’s knowledge graph and relevant question context.
- All interface strings start in English in separate locale files.
- The laptop hosts the service for phones over HTTPS. Offline means required models, dependencies, and assets are installed locally first.

## Missing inputs

- Exact Ollama 4B model tag and whether it is already installed.
- Laptop OS, available RAM/GPU, and intended phone browsers.
- Any existing GLB assets or permission to create a simple original pendulum model.
- Desired curriculum level and preferred first module if pendulum is unsuitable.
- Physical box dimensions and phone/laptop arrangement for later hologram calibration.

## Next steps

1. Confirm missing inputs as needed; proceed with an original pendulum placeholder where practical.
2. Scaffold the browser app, module manifest, English strings, and centred GLB viewer.
3. Add shared controls, screen gestures, and hologram mode.
4. Integrate local Whisper, direct commands, Ollama graph-grounded answers, and Kokoro.
5. Test the full flow on laptop and phone, including offline operation and fallback controls.

## Handoff

Read the architecture for proposed directories and contracts. Update this file with actual implementation paths, run commands, tests, and unresolved issues as work progresses.
