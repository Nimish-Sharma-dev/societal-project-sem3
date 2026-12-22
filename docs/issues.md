# Demo issues

## Findings from the post-merge PR #2 review

| Issue | Impact | Resolution and verification |
| --- | --- | --- |
| Windows blocked native speech imports in the original virtual environment | Critical | Added Windows Python 3.12 constraints and selectable Python and cache paths. The separate environment loaded all speech assets. Windows policy still requires an approved installation. |
| Kokoro dropped the minus sign and spelled out sqrt | Critical | Expand graph equations into spoken English before synthesis. Unit tests cover ASCII, Unicode and LaTeX forms. Displayed equations remain unchanged. |
| Bob clipped at 390 × 844 | High | Fit the swing envelope including the bob ring. Five checks at 390 × 844 and 320 × 640 showed no edge contact at the tested extreme. Manual zoom can still crop the view. |
| Slow cold starts and lengthy responses | High | Offline startup warms installed Ollama, Whisper and Kokoro. Limit graph context and request concise answers. Startup takes longer while models load. Timings depend on hardware. |
| Hologram mic error pointed to hidden input and autoplay could be blocked | Medium | Show mode-specific recovery, replay and expandable text when speech synthesis fails. Browser autoplay policies still apply. |

## Earlier PR #1 review, merged in PR #2

- Hologram pointer, wheel and keyboard input remained active. Screen-only handlers and voice toolbar were added.
- Pending camera permission could activate after switching modes. Generation checks cancel late starts and release streams.
- Microphone and playback could survive panel unmount. Recorder and player cleanup were added.
- Hologram mode hid push-to-talk. The toolbar now exposes it.
- Offline setup could report success with missing assets. The readiness checker now verifies required files and caches and exits nonzero on failure.

## Remaining physical checks

- Verify the RTX 4050 is visible to Windows and Ollama reports GPU memory use. The test machine reported Intel Arc 130V and zero Ollama GPU bytes.
- Test the actual camera, microphone, speakers, phone HTTPS trust and acrylic reflection.
- Disconnect the internet while keeping the LAN connected and restart the demo. Offline flags and cached inference passed locally. Physical disconnection remains untested.
- A restrictive browser can require manual playback. Use Play Voice Answer.

See [changes.md](changes.md) for the implementation and test record.
