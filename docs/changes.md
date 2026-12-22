# Demo follow-up changes

The repository root [change log](../changes.md) contains the full project history.

## Follow-up to merged PR #2

- Added Windows Python 3.12 dependency constraints and a configurable local launcher. Existing model caches can be supplied explicitly. Offline startup preloads speech and the installed Ollama model.
- Health now checks speech, the selected voice and FastRTC readiness alongside Ollama.
- Added English narration for pendulum equations, preserving negative signs and square roots. Shortened graph context and requested concise answers.
- Framed the full pendulum swing at default zoom. Added portrait projection regression tests.
- Added mode-specific microphone guidance, playback recovery and readable answer fallback.
- Added tests for equations, readiness and framing. See [issues](issues.md) for background and remaining checks.

The local Windows test used existing cached Whisper, Kokoro and Gemma 3 4B. The machine reported Intel Arc 130V and Ollama reported zero GPU bytes. RTX 4050 acceleration remains unverified.

## Final verification

- Windows Python 3.12 ran 81 backend tests and 22 frontend tests successfully. Typecheck and production build passed. Vite reported a large bundle warning.
- The cached offline HTTPS launcher started Whisper, Kokoro and FastRTC with Gemma 3 4B installed. The seven synthetic commands returned the expected actions in 0.600–0.649 seconds and reported no LLM call.
- The four spoken questions returned grounded answers and 24 kHz WAV audio in 15.835, 15.960, 15.603 and 15.628 seconds. The off-topic question returned a local fallback in 3.851 seconds. A typed question played in Chromium after a 10.79-second response.
- Earlier browser checks confirmed zero edge contact in five extreme-swing checks at each of 320×640 and 390×844. Flip, mic denial and missing GLB messages passed. Physical devices and internet-disconnected startup remain pending.
- The test machine reported Intel Arc 130V and Ollama reported zero GPU bytes. RTX 4050 performance remains unverified.
