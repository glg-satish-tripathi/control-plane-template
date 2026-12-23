#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { loadPlane } from '../src/resources.mjs';
import { acquire, choose, createRun, displayStatus, listRuns, save } from '../src/runs.mjs';

const usage = 'cpd start "investigation question" | cpd status [run-id] | cpd resume [run-id]';
async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help' || command === '-h') return console.log(usage);
  const plane = realpathSync(process.cwd());
  if (command === 'status') {
    if (args.length > 1) throw Error(usage);
    const runs = listRuns(plane).filter(r => !args.length || r.record.id === args[0]);
    if (args.length && !runs.length) throw Error('Unknown run in this plane.');
    for (const r of runs) {
      console.log(r.record.id, displayStatus(r), r.record.updated, r.record.request);
      if (args.length && r.record.answer) console.log(r.record.answer);
    }
    if (!runs.length) console.log('No runs in this plane.');
    return;
  }
  let run;
  if (command === 'resume' && args.length <= 1) {
    const ask = process.stdin.isTTY ? async prompt => {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      try { return await rl.question(prompt); } finally { rl.close(); }
    } : undefined;
    run = await choose(listRuns(plane), args[0], ask, console.log);
    if (!run) return console.log('No unfinished runs in this plane.');
    if (run.record.status !== 'unfinished') {
      console.log(run.record.answer);
      if (run.record.status === 'failed') process.exitCode = 1;
      return;
    }
    if (run.record.plane !== plane) throw Error('This run belongs to ' + run.record.plane);
  } else if (command !== 'start' || !args.join(' ').trim()) throw Error(usage);

  const resources = loadPlane(plane);
  const { investigate, openPiModel } = await import('../src/durable.mjs').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      throw Error('Missing runtime dependency. Run npm install in ' + fileURLToPath(new URL('../', import.meta.url)) + '. ' + error.message);
    throw error;
  });
  const runtime = await openPiModel(plane, run?.record.model);
  let release;
  try {
    run ??= createRun(plane, args.join(' '), runtime.selection);
    release = acquire(run.dir);
    if (!release) throw Error('This run is active in another process.');
    console.log('Run', run.record.id, 'in', plane, 'using', runtime.selection.provider + '/' + runtime.selection.modelId);
    const result = await investigate(run.dir, run.record, resources, runtime);
    Object.assign(run.record, result);
    save(run.dir, run.record);
    console.log(result.answer);
    if (result.status === 'failed') process.exitCode = 1;
  } finally {
    release?.();
    await runtime.models.settleCredentialWrites();
  }
}

process.umask(0o077);
main().catch(error => {
  console.error('cpd:', error.message);
  process.exitCode = 1;
});
