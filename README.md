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

1. Copy this template into a new control-plane repository.
2. Start Pi from the control-plane repository root.
3. Trust the project when Pi asks.
4. Review `AGENTS.md` and customize the project scope.
5. Run `scripts/is-it-ready.bash`.
6. Run `/reload` after changing project instructions or skills.
7. Install Loopcraft separately if it is not already available.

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
