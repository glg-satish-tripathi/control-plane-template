# Creating a control plane

This guide explains how to create a project-specific control plane from this template and add it to a parent repository such as `spacelift-test`.

The template provides the control-plane foundation. Loopcraft remains a separate installation and owns research, planning, task approval, implementation, verification, and handoff.

## Resulting structure

A control-plane repository normally looks like this:

```text
control-plane-example/
├── AGENTS.md
├── README.md
├── .pi/
│   ├── settings.json
│   └── skills/
├── conventions/
├── guardrails/
├── scripts/
└── templates/
```

A parent repository can contain the control plane as a submodule:

```text
spacelift-test/
├── control-plane-example/
├── .gitmodules
└── other-repositories/
```

## Prerequisites

Install and configure:

- Git.
- Node.js if the project uses Node-based checks.
- Pi.
- Loopcraft.
- Access to the GitHub repositories that will become submodules.

Do not place AWS credentials, tokens, `.env` files, or private configuration in the control plane.

## Create a new control plane from this template

Do not copy the template's `.git` directory into the new repository.

From the workspace that contains this template:

```bash
cd /path/to/acp-infra
rsync -a --exclude='.git' control-plane-template/ control-plane-example/
cd control-plane-example
git init -b main
```

Replace `control-plane-example` with the intended repository name.

Review and customize:

```text
AGENTS.md
README.md
.pi/settings.json
.pi/skills/
conventions/
guardrails/
templates/
```

Keep the template generic. Add AWS, OpenTofu, company, or application-specific rules only to the project-specific control plane.

## Validate the new control plane

Run:

```bash
scripts/is-it-ready.bash
```

Fix every failure before continuing. Review every warning.

Start Pi from the control-plane root:

```bash
pi
```

Trust the project when Pi asks. Run `/reload` after changing `AGENTS.md`, `.pi/settings.json`, or a skill.

## Add project-specific skills

Create a skill directory with a `SKILL.md` file:

```text
.pi/skills/<skill-name>/SKILL.md
```

Use the following frontmatter:

```markdown
---
name: <skill-name>
description: "Describe what the skill does and when to use it."
---
```

Use `/skill:<skill-name>` to load the skill explicitly.

Put permanent rules in `AGENTS.md`, detailed procedures in skills, and repeated mechanical checks in scripts. Do not use a skill when a test or validation script can enforce the rule more reliably.

## Add application repositories as submodules

Run these commands from the control-plane repository root:

```bash
git submodule add -b main <repository-url> <directory-name>
git config -f .gitmodules submodule.<directory-name>.ignore all
```

Use the repository's actual default branch when it is not `main`.

For example:

```bash
git submodule add -b master \
  https://github.com/glg/aws-infrastructure.git \
  aws-infrastructure

git config -f .gitmodules \
  submodule.aws-infrastructure.ignore all
```

Check the result:

```bash
git submodule status
git config -f .gitmodules --list
```

Every active entry should define:

```ini
path = <path>
url = <url>
branch = <branch>
ignore = all
```

Do not add nested submodules.

## Add the control plane to a parent repository

The new control-plane repository must have its own first commit and remote before it can become a submodule of a parent repository.

Inside the new control-plane repository:

```bash
git add -A
git diff --cached --check
git diff --cached --stat
git commit -m "Initial control-plane repository"
git remote add origin git@github.com:ORG/control-plane-example.git
git push -u origin main
```

Create the parent repository submodule from the parent repository root:

```bash
cd /path/to/spacelift-test
git submodule add -b main \
  git@github.com:ORG/control-plane-example.git \
  control-plane-example
git config -f .gitmodules \
  submodule.control-plane-example.ignore all
```

Review only the intended parent changes:

```bash
git status --short control-plane-example .gitmodules
git diff --cached --submodule=short
```

Commit the parent repository's submodule pointer:

```bash
git add .gitmodules control-plane-example
git commit -m "Add control-plane-example submodule"
git push
```

Do not use `git add -A` in a parent repository when it contains unrelated working-tree changes. Stage the intended paths explicitly.

## Clone and initialize the parent repository

Clone the parent repository recursively:

```bash
git clone --recurse-submodules \
  git@github.com:ORG/spacelift-test.git
```

If the parent repository is already cloned:

```bash
git submodule update --init --recursive
```

Start Pi from the control-plane directory when you want its project settings and skills:

```bash
cd spacelift-test/control-plane-example
pi
```

## Update submodules

From the control-plane root, inspect the submodules:

```bash
git submodule foreach --recursive 'git status --short --branch'
```

Update clean submodules with the supplied script:

```bash
scripts/update-submodules.bash
```

The script checks out each configured branch and performs a fast-forward-only pull. It skips dirty working trees and never commits or pushes.

## Git safety rules

- The agent does not commit, push, tag, merge, or delete remote refs.
- The user reviews and owns Git operations.
- Never commit secrets, credentials, private data, or `.env` files.
- Review `git status --short` before and after each operation.
- Never commit a submodule pointer update without reviewing the target commit.
- Keep control-plane changes separate from application repository changes.

## Final checks

Before reporting the control plane as ready:

```bash
scripts/is-it-ready.bash
git diff --check
git submodule status
```

Confirm that:

- Pi starts from the intended control-plane root.
- The project is trusted.
- Skills appear in Pi startup diagnostics.
- `/skill:<name>` loads each project-specific skill.
- All submodule working trees are clean or intentionally changed.
- No unrelated files are staged.
