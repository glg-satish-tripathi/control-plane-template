# Agent control plane template

This repository is a generic control plane for AI coding agents. It holds agent instructions, Pi resources, reusable skills, shared conventions, and validation scripts. Application code belongs in Git submodules or in separate repositories.

## Workflow

- Use separately installed Loopcraft for substantive investigations and delivery work; use Quick or Standard for investigations and reserve Deep for delivery needing substantial design or coordination. Answer simple questions directly. Respect explicit research-only or plan-only requests.
- If Loopcraft is unavailable, say so and follow the user request and repository guardrails; do not invent its workflow.
- Do not add a second planning or handoff workflow to this repository.
- Keep Loopcraft work artifacts under `specs/` in the repository that owns the work.
- Do not treat an instruction as proof. Run the required check and report its result.

## Operating principles

- State assumptions before editing.
- Ask when the request has more than one material interpretation.
- Prefer the smallest change that satisfies the request.
- Do not refactor unrelated code.
- Define an observable success condition before major work.
- Keep credentials, tokens, private data, and `.env` files out of Git.
- Stop when a repository or tool guardrail blocks an action. Do not work around it.

## Super-repository and submodules

- Application repositories may live as submodules at the repository root.
- Each submodule is an independent repository with its own remote, branch, and validation.
- Each active `.gitmodules` entry must define `branch = main` or its intended branch and `ignore = all`.
- Do not add nested submodules.
- Initialize submodules with `git submodule update --init --recursive`.
- Update clean submodules with `scripts/update-submodules.bash`.
- Never commit submodule pointer updates from the control plane unless the user explicitly requests that repository change.

## Git rules

- The agent does not commit, push, tag, merge, or delete remote refs.
- The user owns Git history and remote operations.
- Never commit secrets, credentials, or private data.
- Review `git status --short` before and after changes.
- Leave changes in the working tree for the user to review.

## Pi configuration

- Start Pi in this repository's root so project resources load.
- Trust the project when Pi asks.
- Project settings are stored in `.pi/settings.json`.
- Run `/reload` after changing `AGENTS.md`, `.pi/settings.json`, or a skill.
- Skills owned by this control plane live under `.pi/skills/<name>/SKILL.md`.
- Control-plane-owned skills use the `control-plane-` prefix. Domain or project skills may use another name when they are clearly project-owned.

## Skill routing

Load the matching skill before specialized work:

- `control-plane-maintenance` before changing this control plane.
- `control-plane-submodules` before adding, initializing, updating, or troubleshooting submodules.
- `control-plane-ste100` before writing agent-authored repository text when the project adopts that standard.

Add a project-specific routing rule here when you add a new skill. Keep detailed procedures in the skill, not in this file.

## Shared files

Before changing `AGENTS.md`, a skill, a script, or a template, identify its consumers. After a control-plane change, run `scripts/is-it-ready.bash` and review every warning.
