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
