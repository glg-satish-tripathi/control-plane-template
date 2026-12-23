---
name: control-plane-maintenance
description: "Maintain the agent control plane itself. Use before changing AGENTS.md, Pi settings, skills, scripts, conventions, guardrails, or templates."
license: MIT
---

# Control-plane maintenance

Use this skill before changing the control plane. The control plane changes how agents operate, so keep changes small and verifiable.

## Before editing

1. Read the root `AGENTS.md`.
2. Identify which files and skills consume the file you will change.
3. State the requested behavior and the smallest change that can provide it.
4. Check whether a repository test or script can enforce the rule instead of adding more prose.

## Editing rules

- Keep permanent policy in `AGENTS.md`.
- Keep detailed procedures in skills.
- Keep repeated mechanical checks in scripts.
- Keep Pi resource paths relative to the project `.pi/` directory.
- Do not add Loopcraft workflow skills. Loopcraft is installed separately.
- Do not edit application submodules during control-plane maintenance unless the user requests it.
- Do not commit, push, tag, or change remote references.

## Verification

After changing the control plane:

1. Run `scripts/is-it-ready.bash`.
2. Review every warning.
3. Start or reload Pi from the control-plane root.
4. Confirm the changed skill or setting is discoverable.
5. Report the exact verification commands and results.
