import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function localDirectory(parent, name, create) {
  const dir = join(parent, name);
  if (create) mkdirSync(dir, { mode: 0o700, recursive: true });
  if (existsSync(dir) && !lstatSync(dir).isDirectory()) throw Error('Expected a local directory: ' + dir);
  return dir;
}

export function stateDirectory(plane, create) {
  const dir = localDirectory(plane, '.cpd', create);
  if (create) {
    try { writeFileSync(join(dir, '.gitignore'), '*\n', { flag: 'wx', mode: 0o600 }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  return dir;
}

export function runsDirectory(plane, create = false) {
  return localDirectory(stateDirectory(plane, create), 'runs', create);
}

export function save(dir, record) {
  record.updated = new Date().toISOString();
  const tmp = join(dir, 'run.json.tmp');
  writeFileSync(tmp, JSON.stringify(record) + '\n', { mode: 0o600 });
  renameSync(tmp, join(dir, 'run.json'));
}

export function createRun(plane, request, model) {
  const id = randomUUID();
  const dir = join(runsDirectory(plane, true), id);
  mkdirSync(dir, { mode: 0o700 });
  const record = { id, plane, request, model, status: 'unfinished' };
  save(dir, record);
  return { dir, record };
}

export function listRuns(plane) {
  const base = runsDirectory(plane);
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true }).filter(entry => entry.isDirectory())
    .flatMap(entry => {
      const dir = join(base, entry.name);
      const path = join(dir, 'run.json');
      if (!existsSync(path)) return [];
      const record = JSON.parse(readFileSync(path, 'utf8'));
      if (record.id !== entry.name) throw Error('Invalid run metadata: ' + path);
      return [{ dir, record }];
    }).sort((a, b) => b.record.updated.localeCompare(a.record.updated));
}

// The OS releases SQLite's write lock even after SIGKILL. Keep it separate
// from the harness database so its own checkpoint writes can proceed.
export function acquire(dir) {
  const lock = new DatabaseSync(join(dir, 'writer.sqlite'));
  try { lock.exec('BEGIN IMMEDIATE'); }
  catch (error) {
    lock.close();
    if (error.errcode === 5) return null;
    throw error;
  }
  return () => lock.close();
}

export function displayStatus(run) {
  if (run.record.status !== 'unfinished') return run.record.status;
  const release = acquire(run.dir);
  if (!release) return 'running';
  release();
  return 'interrupted';
}

export async function choose(runs, id, ask, print) {
  if (id) {
    const found = runs.find(run => run.record.id === id);
    if (!found) throw Error('Unknown run in this plane: ' + id);
    return found;
  }
  const pending = runs.filter(run => run.record.status === 'unfinished');
  if (pending.length < 2) return pending[0];
  pending.forEach((run, i) => print(`${i + 1}. ${run.record.request}  [${displayStatus(run)}; ${run.record.updated}]  ${run.record.id}`));
  if (!ask) throw Error('Multiple unfinished runs. Use cpd resume <run-id> or select one in a terminal.');
  const number = Number(await ask('Select a run: '));
  if (!Number.isInteger(number) || number < 1 || number > pending.length) throw Error('Invalid selection.');
  return pending[number - 1];
}
