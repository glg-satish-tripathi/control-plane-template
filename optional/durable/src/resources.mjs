import { existsSync, lstatSync, readFileSync, realpathSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

export function loadPlane(plane) {
  if (!existsSync(join(plane, 'AGENTS.md')) || !existsSync(join(plane, '.pi/settings.json')))
    throw Error('Run cpd from the control-plane directory containing AGENTS.md and .pi/settings.json.');
  const allowed = new Set();
  function inspect(name) {
    const path = join(plane, name);
    if (!existsSync(path) || realpathSync(path) !== path) return;
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const item of readdirSync(path)) if (!item.startsWith('.')) inspect(join(name, item));
    } else if (stat.isFile() && stat.size <= 256 * 1024 && /\.(md|bash|sh)$/i.test(name)) allowed.add(name);
  }
  for (const name of ['AGENTS.md', 'README.md', 'scripts', '.pi/skills', 'conventions', 'guardrails']) inspect(name);
  function read(name) {
    const path = join(plane, name);
    if (!allowed.has(name) || relative(plane, realpathSync(path)) !== name || lstatSync(path).size > 256 * 1024)
      throw Error('File unavailable in the pilot scope.');
    return readFileSync(path, 'utf8');
  }
  const skillDir = process.env.CPD_LOOPCRAFT_DIR || join(homedir(), '.agents/skills/loopcraft');
  const workflowPaths = ['SKILL.md', 'references/research.md'].map(file => join(skillDir, file));
  let workflow = [];
  if (workflowPaths.every(path => existsSync(path))) {
    workflow = workflowPaths.map(path => readFileSync(path, 'utf8'));
  } else {
    console.error('cpd: Loopcraft unavailable. Using plane instructions. Set CPD_LOOPCRAFT_DIR to the Loopcraft skill directory to enable it.');
  }
  const instructions = [read('AGENTS.md'), ...workflow,
    'Investigate and report sourced findings. File tools can access only the indexed plane documents and scripts. MCP, shell, and editing are unavailable. Report gaps. For independent questions you can delegate research if the research tool is enabled.'
  ].join('\n\n');
  return { instructions, read, names: [...allowed].sort() };
}
