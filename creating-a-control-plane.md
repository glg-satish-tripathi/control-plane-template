# Create a control plane with cpt

Run `cpt` once to create a project folder in an existing Git repository. It installs the shared Pi Durable command and enables automatic checkpoints in the new plane. For a plane that already has the Durable extension, go straight to [Start Pi](#start-pi).

## Create the plane

Use Node.js 24.13 or later with npm. From the workspace directory containing `control-plane-template/`, choose a fresh folder name:

```bash
./control-plane-template/scripts/cpt incident-triage --dry-run
./control-plane-template/scripts/cpt incident-triage
```

The dry run prints the destination, parent repository, and Durable package path. A bare name such as `incident-triage` uses the sibling `spacelift-test` repository if it exists. Otherwise, `cpt` prompts for a parent repository. To choose one explicitly, pass a destination such as `./my-repo/incident-triage`.

During creation, `cpt`:

1. Runs `npm install` followed by `npm link` in **`control-plane-template/optional/durable/`**. The link makes `cpd` available to planes using the same Node installation. If npm fails here, fix the error and rerun the creation command.
2. Copies the base files from the template’s committed revision into the destination. Commit base-template edits locally before generating a plane that needs them.
3. Sets the project titles in `AGENTS.md` and `README.md`, installs `.pi/extensions/control-plane-durable.ts` from the template checkout, and runs `scripts/is-it-ready.bash`.

## Start Pi

From the workspace, enter the destination printed by `cpt` and start a fresh Pi session:

```bash
cd spacelift-test/incident-triage
pi
```

Trust the project when Pi asks. Use Pi’s configured provider and model, and enter your task directly at the Pi prompt. **Checkpointing is on by default.** If Pi was already open when the extension was added, enter `/reload` in that session.

Customize the project scope in `AGENTS.md` and add the skills or MCP configuration the project needs. Run `scripts/is-it-ready.bash` from the plane root after customization. Install Loopcraft separately if you use its workflow.

## Continue a task with fresh context

After a turn settles with new activity, the extension makes one additional request to your current Pi model for a short briefing. It saves the briefing in `.cpd/checkpoints/<session-id>/checkpoint.sqlite` inside the plane. The briefing records the goal, findings, relevant files, verification, pending decisions, and next action. Pi retains the original transcript for checking evidence and approvals.

At **50% context usage or higher**, interactive Pi offers to continue in a fresh session after a checkpoint succeeds. You can keep working, or enter this command **at the Pi prompt**:

```text
/cpd-continue
```

- **During a task**, the command opens a fresh session with the briefing. Review it and continue the conversation. You can do this before the 50% reminder.
- **In a new, empty session**, the picker shows each task’s title, local save time, and a short progress preview when available. Highlight the task and press Enter to continue it. Press Escape to start unrelated work.

Routine continuation needs no run ID or manual handoff file. For Loopcraft delivery work, `work.md` still holds the agreed scope, approvals, and verification. Check the original approval before resuming an action that requires it.

## Run a separate investigation from the shell

For a standalone read-only investigation, use the linked CLI **from the plane root in your terminal**:

```bash
cpd start "Which readiness checks does this plane run?"
cpd status
```

Use `cpd resume` for an interrupted CLI investigation. Interactive Pi sessions use `/cpd-continue` for checkpoint recovery.

## Restore the shared command

If `command -v cpd` returns nothing on another machine or after switching Node versions, run this **from the workspace directory containing the template checkout**:

```bash
(cd control-plane-template/optional/durable && npm install && npm link)
command -v cpd
```

Return to your plane and start Pi, or enter `/reload` in the open Pi session.
