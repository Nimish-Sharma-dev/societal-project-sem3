# Agent instructions

## Before working

Read [README.md](README.md), [Context.md](Context.md), [docs/PROJECT_PROMPT.md](docs/PROJECT_PROMPT.md), [docs/architecture.md](docs/architecture.md), and [skills.md](skills.md). Inspect the current tree and Git status before editing. Preserve unrelated work.

## Working rules

- Build and test one end-to-end module first. Keep the demo usable on laptop and phone.
- Write original GLB and gesture code. The hand-control reference has no license specified by the user. Check reuse terms and notices for other dependencies and assets.
- Keep speech, model inference, and learning data local after setup. Do not add cloud services or the weather tool.
- Keep voice command matching deterministic and separate from question answering. Disable hand tracking in hologram mode.
- Keep user-facing text in locale files. Preserve button and typed-question fallbacks.
- Treat the architecture as a proposal until implemented. Record decisions and update it when the design changes.
- Run relevant tests and report what was actually verified. Never claim hardware or offline validation without testing it.

## Documentation on every change

Every agent must review and update these files in the same change:

1. [README.md](README.md) for setup, status, and user-facing behavior.
2. [docs/PROJECT_PROMPT.md](docs/PROJECT_PROMPT.md) for the original brief. Preserve the original text and append dated clarifications when the user supplies them.
3. [Context.md](Context.md) for current state, decisions, blockers, and next steps.
4. [changes.md](changes.md) for a dated summary and verification results.
5. [skills.md](skills.md) for relevant workflow changes.
6. This file and [docs/architecture.md](docs/architecture.md) when agent rules or architecture change.

If a document has no substantive change, note that review in the change summary instead of adding filler. Keep paths and commands accurate. Commit coherent changes with descriptive messages when asked.
