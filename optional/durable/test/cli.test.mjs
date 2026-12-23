import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadPlane } from '../src/resources.mjs';
import { acquire, choose, createRun, displayStatus, listRuns, save } from '../src/runs.mjs';

const cli = fileURLToPath(new URL('../bin/cpd.mjs', import.meta.url));
function temporary(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'cpd-test-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('empty status and resume leave the current directory untouched', t => {
  const cwd = temporary(t);
  for (const command of ['status', 'resume']) {
    assert.match(execFileSync(cli, [command], { cwd, encoding: 'utf8' }), /No .*runs/);
  }
  assert.equal(existsSync(join(cwd, '.cpd')), false);
});

test('resume selects unfinished runs from this plane and accepts an explicit ID', async t => {
  const plane = temporary(t);
  const one = createRun(plane, 'First question', 'model');
  assert.equal((await choose(listRuns(plane))).record.id, one.record.id);
  const two = createRun(plane, 'Second question', 'model');
  const runs = listRuns(plane);
  assert.deepEqual(await choose(runs, undefined, async () => '2', () => {}), runs[1]);
  assert.deepEqual((await choose(runs, two.record.id)).record, two.record);
  assert.equal(spawnSync(cli, ['resume'], { cwd: plane, stdio: 'pipe' }).status, 1);
  Object.assign(one.record, { status: 'completed', answer: 'Done' });
  save(one.dir, one.record);
  assert.equal((await choose(listRuns(plane))).record.id, two.record.id);
  assert.match(execFileSync(cli, ['resume', one.record.id], { cwd: plane, encoding: 'utf8' }), /Done/);
  assert.deepEqual(listRuns(temporary(t)), []);
  execFileSync('git', ['init', '-q'], { cwd: plane });
  execFileSync('git', ['check-ignore', join(two.dir, 'run.json')], { cwd: plane });
});

test('a second writer is excluded while the first holds the lock', t => {
  const run = createRun(temporary(t), 'Question', 'model');
  const release = acquire(run.dir);
  try {
    assert.equal(acquire(run.dir), null);
    assert.equal(displayStatus(run), 'running');
  } finally { release(); }
  assert.equal(displayStatus(run), 'interrupted');
});

test('file tools reject traversal and links to unlisted files', t => {
  const plane = temporary(t);
  mkdirSync(join(plane, '.pi'));
  mkdirSync(join(plane, 'scripts'));
  writeFileSync(join(plane, '.pi/settings.json'), '{}');
  writeFileSync(join(plane, 'AGENTS.md'), 'Plane instructions');
  writeFileSync(join(plane, '.env'), 'fixture');
  symlinkSync(join(plane, '.env'), join(plane, 'scripts/link.md'));
  const resources = loadPlane(plane);
  assert.match(resources.instructions, /Plane instructions/);
  assert.deepEqual(resources.names, ['AGENTS.md']);
  for (const path of ['scripts/link.md', '.env', '../AGENTS.md']) assert.throws(() => resources.read(path));
});
