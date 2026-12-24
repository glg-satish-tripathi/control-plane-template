# Control Plane Durable

The shared host provides Pi session checkpoints and a CLI for read-only investigations.

## Install

The template’s `cpt` script installs the shared dependencies here automatically. To set up an existing checkout by hand, use Node.js 24.13 or later and run from this package directory:

```bash
npm install
```

Pi follows the plane’s extension symlink to the template and loads this package directly. Start Pi in the plane, or run `/reload` after installing the extension. After each settled turn the extension uses the current Pi model to summarize recent activity and commits the briefing under `.cpd/checkpoints/<session-id>/checkpoint.sqlite`. At 50% context, or whenever you want a fresh session, use `/cpd-continue`. Reopening an empty Pi session lets you select a saved briefing. Existing Pi transcripts remain available for original evidence.

## Optional shell CLI

To expose `cpd` on PATH, run these commands once in this package directory:

```bash
npm link
cpd --help
```

Start in a plane containing `AGENTS.md` and `.pi/settings.json`. `cpd` uses Pi's saved provider, model, and credentials. If you have already signed in and selected a default model in Pi, run the commands below. For first-time setup, use `/login` for a subscription provider and `/model` to select your default in Pi. Each run remembers its provider and model when resumed.

```bash
cpd start "Which readiness checks does this control plane run? Cite the scripts."
cpd status
cpd resume
```

A start runs in the foreground. After an interruption, return to the same plane and run `cpd resume`. One unfinished run is selected automatically. With several, choose by number in a terminal or pass an ID from `cpd status` in a script. Use `cpd status <run-id>` to read a saved answer.

Each run stores its transcript and checkpoints in `.cpd/runs/<run-id>/session.sqlite`, alongside its summary and writer lock. The first run creates a local Git ignore file for the state directory.

The coordinator can delegate independent questions to a researcher. Both can search and read indexed Markdown and shell files under the plane's skills, conventions, guardrails and scripts, plus its README and AGENTS instructions. Only the coordinator can delegate. Model requests send instructions, questions and selected tool results to the run's configured provider. This CLI registers its own tools. MCP, shell execution, file editing and Orca integration are outside this version.

The host loads Loopcraft from `~/.agents/skills/loopcraft` when available. Set `CPD_LOOPCRAFT_DIR` to another skill directory containing `SKILL.md` and `references/research.md` if needed.

From this package directory, run `npm test` for the local run-management and file-access tests. To test live recovery, interrupt a running investigation with Ctrl-C, then run `cpd resume` and check its final status.
