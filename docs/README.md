# How Pi Durable works in a control plane

Run `cpt` once to create a plane. It installs the shared Durable dependencies in the template checkout and adds a relative symlink in the new plane’s `.pi/extensions/` directory. Start `pi` in that plane and trust the project when prompted. Pi loads the extension through the symlink and saves checkpoints inside the plane where you work.

```mermaid
flowchart TD
    start["Start Pi in the plane"] --> load["Pi loads the shared Durable extension"]
    load --> turn["Work on a task"]
    turn -->|"Turn finishes with new activity"| brief["The current Pi model updates the briefing"]
    brief --> save[("Save the session checkpoint in the plane")]
    save -->|"Keep working"| turn
    save -->|"Enter /cpd-continue now"| fresh["Pi opens a fresh session with the briefing"]
    save -->|"Return later"| empty["Start an empty Pi session in the same plane"]
    empty --> pick["Enter /cpd-continue and choose a saved task"]
    pick --> restore["Pi loads the selected briefing into the empty session"]
```

Each session saves its briefing in `.cpd/checkpoints/<session-id>/checkpoint.sqlite`. Once context usage reaches 50%, interactive Pi reminds you that you can switch after a successful save. You choose when to switch. When you return later, the picker shows the task title, save time, and a progress preview when available.

**Optional shell workflow.** Run `npm link` in the template’s `optional/durable/` directory if you want the standalone `cpd` command. From a plane, `cpd start` takes a question and starts a read-only investigation, `cpd status` lists runs, and `cpd resume` continues an interrupted run. These runs use `.cpd/runs/`. Checkpointing inside Pi works with the default `cpt` setup.

For setup commands, see the [creation guide](../creating-a-control-plane.md).
