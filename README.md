# Control-plane template

This repository is a generic starting point for a project-local agent control plane. It is based on the generic control-plane foundation, but it does not bundle a delivery workflow. Install Loopcraft separately for substantive investigations and adaptive delivery. Investigations use Quick or Standard and end with findings; Deep is for delivery needing substantial design or coordination. Simple questions do not need workflow artifacts.

## What this repository owns

- `AGENTS.md` — permanent agent policy and skill routing.
- `.pi/settings.json` — project Pi settings and local skill discovery.
- `.pi/skills/` — reusable control-plane and project skills.
- `scripts/is-it-ready.bash` — deterministic control-plane checks.
- `scripts/update-submodules.bash` — fast-forward updates for clean submodules.
- `templates/` — optional project-specific templates.

## What this repository does not own

- Application source code.
- Loopcraft workflow skills.
- Loopcraft `specs/` state.
- AWS credentials or profile files.
- Agent-specific global configuration.

## Start

1. Create a plane in an existing repository with `cpt`. Follow the [creation guide](creating-a-control-plane.md).
2. Start Pi from the control-plane repository root.
3. Trust the project when Pi asks.
4. Review `AGENTS.md` and customize the project scope.
5. Run `scripts/is-it-ready.bash`.
6. Run `/reload` after changing project instructions or skills.
7. Install Loopcraft separately if it is not already available.

## Pi Durable checkpoints

Start `pi` in the plane root, trust the project when prompted, and enter your task. Checkpointing is enabled by default. During plane creation, `cpt` runs `npm install` in the template's `optional/durable/` directory. Pi loads the shared extension through a relative symlink in the plane’s `.pi/extensions/` directory.

After each completed turn with new activity, the extension makes one additional request to your selected Pi model. It updates a short briefing with the task, findings, relevant files, verification results, pending decisions, and next action. Each session saves its latest briefing to `.cpd/checkpoints/<session-id>/checkpoint.sqlite` inside the plane. If Pi closes mid-turn, you can recover through the last successful save.

**Continue inside Pi** by entering `/cpd-continue` at the Pi prompt.

- **During a task**, the command opens a fresh session with the briefing. At 50% context usage, Pi reminds you that you can switch. You can switch earlier or keep working. The original transcript remains available to check evidence and approvals.
- **When returning later**, open an empty Pi session in the same plane and enter the command. The picker shows the task title, local save time, and a progress preview when available. Select the work you want to continue.

**Optional shell CLI.** To enable the `cpd` command, run `npm link` from the template’s `optional/durable/` directory. Then, from the plane root, start a standalone investigation with `cpd start "Which readiness checks does this plane run?"`. Use `cpd status` to list investigation runs and `cpd resume` to continue an interrupted one.

See the [checkpoint workflow diagram](docs/README.md) or follow the [creation and recovery guide](creating-a-control-plane.md).

## Add a submodule

Add an existing application repository:

```bash
git submodule add -b main <repo-url> <path>
git config -f .gitmodules submodule.<path>.ignore all
```

Initialize submodules after cloning:

```bash
git submodule update --init --recursive
```

Update all clean submodules:

```bash
scripts/update-submodules.bash
```

The update script checks out the configured branch and performs a fast-forward pull. It skips dirty submodules and returns a non-zero status when attention is required.

## Skills

A skill is a directory containing `SKILL.md`:

```text
.pi/skills/<skill-name>/SKILL.md
```

Use the `control-plane-` prefix for skills maintained by this control plane. Keep project-specific skills separate from generic control-plane skills when that distinction helps maintenance.

Pi advertises skill names and descriptions at startup. It loads the full skill instructions only when the task calls for them. Use `/skill:<name>` when you need to force a skill.

## Git policy

The agent does not commit, push, tag, merge, or delete remote references. The user reviews and owns Git operations. The control plane must not contain credentials, `.env` files, or private application data.

## Validation

Run:

```bash
scripts/is-it-ready.bash
```

The check validates required files, JSON settings, skill frontmatter, Git ignore rules, and `.gitmodules` conventions. It checks the control plane only. It does not test application submodules.

## Customization guidance

Keep `AGENTS.md` short. Put durable cross-project rules there. Put detailed procedures in skills. Put repeated mechanical checks in scripts. Do not add a new skill when a repository test or validation script can enforce the rule more reliably.
