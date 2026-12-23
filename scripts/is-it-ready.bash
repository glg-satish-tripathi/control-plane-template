#!/usr/bin/env bash
# Check the generic agent control-plane template.
# Exit 0 when no check fails. Exit 1 when a check fails. Exit 2 on usage error.

set -uo pipefail

script_directory=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
root=$(cd -- "$script_directory/.." && pwd)

fail_count=0
warn_count=0
pass_count=0

report() {
  local kind=$1
  local message=$2
  local fix=${3:-}
  case "$kind" in
    ok)
      pass_count=$((pass_count + 1))
      printf '  [ok]   %s\n' "$message"
      ;;
    warn)
      warn_count=$((warn_count + 1))
      printf '  [warn] %s\n' "$message"
      [[ -n "$fix" ]] && printf '         fix: %s\n' "$fix"
      ;;
    fail)
      fail_count=$((fail_count + 1))
      printf '  [fail] %s\n' "$message"
      [[ -n "$fix" ]] && printf '         fix: %s\n' "$fix"
      ;;
  esac
}

for arg in "$@"; do
  case "$arg" in
    -h|--help)
      printf 'Usage: %s\n' "$0"
      exit 0
      ;;
    *)
      printf 'Unknown option: %s\n' "$arg" >&2
      exit 2
      ;;
  esac
done

printf '%s\n' '== Environment'
if command -v git >/dev/null 2>&1; then
  report ok "git found"
else
  report fail "git not found" "install Git"
fi
if command -v node >/dev/null 2>&1; then
  report ok "node found ($(node -p 'process.versions.node' 2>/dev/null || printf 'unknown'))"
else
  report fail "node not found" "install Node.js"
fi

printf '%s\n' '== Required files'
required_files=(
  AGENTS.md
  README.md
  .gitignore
  .gitmodules
  .pi/settings.json
  .pi/focus-mode.json
  .pi/questions.json
  .pi/skills/control-plane-maintenance/SKILL.md
  .pi/skills/control-plane-submodules/SKILL.md
  .pi/skills/control-plane-ste100/SKILL.md
  scripts/is-it-ready.bash
  scripts/update-submodules.bash
  templates/README.md
)
for file in "${required_files[@]}"; do
  if [[ -f "$root/$file" ]]; then
    report ok "$file present"
  else
    report fail "$file missing" "restore $file"
  fi
done

printf '%s\n' '== Pi settings'
settings="$root/.pi/settings.json"
if [[ -f "$settings" ]]; then
  if node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$settings" 2>/dev/null; then
    report ok ".pi/settings.json is valid JSON"
  else
    report fail ".pi/settings.json is not valid JSON" "fix the JSON syntax"
  fi
  if node -e '
    const fs = require("fs");
    const settings = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const expected = ["read", "bash", "edit", "write", "grep", "find", "ls"];
    if (settings.enableSkillCommands !== true) process.exit(1);
    if (!Array.isArray(settings.defaultTools) || expected.some((tool) => !settings.defaultTools.includes(tool))) process.exit(2);
    if (!Array.isArray(settings.skills) || !settings.skills.includes("skills")) process.exit(3);
  ' "$settings" 2>/dev/null; then
    report ok ".pi/settings.json has the baseline project resources"
  else
    report fail ".pi/settings.json is missing baseline project resources" "restore enableSkillCommands, defaultTools, and skills"
  fi
fi

printf '%s\n' '== Git ignore rules'
for entry in .pi/npm/ .pi/git/ .env .env.*; do
  if grep -qxF "$entry" "$root/.gitignore" 2>/dev/null; then
    report ok ".gitignore ignores $entry"
  else
    report fail ".gitignore does not ignore $entry" "add '$entry' to .gitignore"
  fi
done
if grep -qxF '!.env.example' "$root/.gitignore" 2>/dev/null; then
  report ok ".gitignore keeps .env.example trackable"
else
  report fail ".gitignore does not keep .env.example trackable" "add '!.env.example' to .gitignore"
fi

printf '%s\n' '== Skills'
required_skills=(control-plane-maintenance control-plane-submodules control-plane-ste100)
for skill in "${required_skills[@]}"; do
  if [[ -f "$root/.pi/skills/$skill/SKILL.md" ]]; then
    report ok "skill $skill present"
  else
    report fail "skill $skill missing" "add .pi/skills/$skill/SKILL.md"
  fi
done

skill_count=0
while IFS= read -r skill_file; do
  [[ -z "$skill_file" ]] && continue
  skill_directory=$(basename "$(dirname "$skill_file")")
  skill_count=$((skill_count + 1))
  declared_name=$(sed -n 's/^name:[[:space:]]*//p' "$skill_file" | head -n 1 | tr -d '\r')
  if [[ "$declared_name" == "$skill_directory" ]]; then
    report ok "$skill_directory has matching frontmatter name"
  else
    report fail "$skill_directory has frontmatter name '${declared_name:-missing}'" "set name: $skill_directory"
  fi
  declared_description=$(awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit } NR > 1 && /^description:[[:space:]]*[^[:space:]]/ { print "yes"; exit }' "$skill_file")
  if [[ "$declared_description" == "yes" ]]; then
    report ok "$skill_directory has a frontmatter description"
  else
    report fail "$skill_directory has no frontmatter description" "add a description line"
  fi
done < <(find "$root/.pi/skills" -mindepth 2 -maxdepth 2 -name SKILL.md -print 2>/dev/null | sort)

if (( skill_count == 0 )); then
  report fail "no skills found" "add .pi/skills/<name>/SKILL.md"
fi

printf '%s\n' '== Scripts'
for script in scripts/is-it-ready.bash scripts/update-submodules.bash; do
  if [[ -x "$root/$script" ]]; then
    report ok "$script is executable"
  else
    report fail "$script is not executable" "run chmod +x $script"
  fi
done

printf '%s\n' '== Submodules'
gitmodules="$root/.gitmodules"
if git config --file "$gitmodules" --list >/dev/null 2>&1; then
  report ok ".gitmodules is valid"
  submodule_keys=$(git config --file "$gitmodules" --name-only --get-regexp '^submodule\..*\.path$' || true)
  if [[ -z "$submodule_keys" ]]; then
    report ok "no submodules configured in the template"
  else
    while IFS= read -r key; do
      [[ -z "$key" ]] && continue
      name=${key#submodule.}
      name=${name%.path}
      branch=$(git config --file "$gitmodules" --get "submodule.$name.branch" || true)
      ignore=$(git config --file "$gitmodules" --get "submodule.$name.ignore" || true)
      url=$(git config --file "$gitmodules" --get "submodule.$name.url" || true)
      [[ -n "$branch" ]] && report ok "submodule $name has branch $branch" || report fail "submodule $name has no branch" "set branch in .gitmodules"
      [[ "$ignore" == "all" ]] && report ok "submodule $name uses ignore = all" || report fail "submodule $name does not use ignore = all" "set ignore = all in .gitmodules"
      [[ -n "$url" ]] && report ok "submodule $name has a URL" || report fail "submodule $name has no URL" "set url in .gitmodules"
    done <<< "$submodule_keys"
  fi
else
  report fail ".gitmodules is invalid" "fix the .gitmodules syntax"
fi

printf '\nSummary: %d passed, %d warnings, %d failures\n' "$pass_count" "$warn_count" "$fail_count"
if (( fail_count > 0 )); then
  exit 1
fi
exit 0
