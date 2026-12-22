# Pepper’s Ghost Physics Lab

A local-first physics learning demo for students in tier 2 and tier 3 cities. Students explore a centred 3D model on a laptop or phone, control it by voice or buttons, and ask questions grounded in the current module. A single-sheet Pepper’s Ghost box can display the laptop’s hologram view.

## Project status

This repository currently contains planning and onboarding documents only. No application, models, or local AI services have been implemented yet. The first milestone is one complete, tested module.

## Demo scope

- Home page with a module list and a module viewer that loads a GLB.
- Screen mode with a black canvas and no camera preview. Pinch stops motion, open-palm movement rotates, and two hands moving apart or together zoom.
- Hologram mode with one centred view on black, an optional vertical flip, and voice control. Hand tracking is off in this mode. Screen mode provides backup buttons.
- Direct command matching for rotate left/right, zoom in/out, stop, start, and reset. Spoken questions use local Whisper, the user’s 4B Ollama model, a module knowledge graph, and local Kokoro speech.
- Push-to-talk, on-screen controls, and typed questions as fallbacks.
- English UI text in separate files, with room for Kannada and Hindi later.
- Offline operation after setup. Phones access the laptop over HTTPS.

## Proposed architecture

```text
Laptop or phone browser
  Home → module viewer → shared control state → Three.js GLB scene
                |                ↑
                |          buttons / direct voice commands
                └→ screen-only MediaPipe hand tracking
                └→ push-to-talk / typed question
                         ↓
                 Local Python service
                 Whisper → command matcher → control event
                          ↘ module knowledge graph + Ollama → Kokoro
```

The browser owns rendering, interaction state, and optional hand tracking. A local service owns speech transcription, question answering, and speech synthesis. The same module definition supplies the model path and knowledge graph. Use cannon-es only for modules that need a mechanics simulation. See [the detailed architecture](docs/architecture.md) for boundaries, data flow, and the first milestone.

## Start here

1. Clone the repository and read [AGENTS.md](AGENTS.md), [Context.md](Context.md), and [the original prompt](docs/PROJECT_PROMPT.md).
2. Review [the architecture](docs/architecture.md) and [skills.md](skills.md) before implementing a task.
3. Follow the first-module plan in the architecture document. Setup and run commands will be added when the application exists.
4. Record changes in [changes.md](changes.md) and keep the onboarding documents current.

## Reference projects

- [3D Hand Control Project](https://github.com/ghosheh33/3D-Hand-Control-Project) informs the GLB and gesture concepts. The user reports no license file. Write original implementation code and do not copy its code or assets.
- [fastRTC voice agent](https://github.com/enricollen/fastRTC-voice-agent) is the intended voice starting point. Check its license and retain required notices when reusing code. Remove weather and cloud integrations.
- [cannon-es](https://github.com/pmndrs/cannon-es) is the optional mechanics library.

Model files, the exact Ollama model tag, and device details are still needed. See [Context.md](Context.md).

