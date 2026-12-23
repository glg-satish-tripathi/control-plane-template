import { closeSync, existsSync, lstatSync, openSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context';
import { createSession, defineDoc } from '@earendil-works/pi-durable';
import { openNodeSqliteStorage } from '@earendil-works/pi-durable/storage/sqlite/node';
import { acquire, localDirectory, stateDirectory } from './runs.mjs';

const checkpoint = defineDoc({
  kind: 'cpd.checkpoint', version: 1, scope: 'session',
  initial: () => ({ briefing: '', leaf: '', title: '', source: '', updated: '' }),
  checkpointWhen: () => true,
});

function checkpointDirectory(plane, create = false) {
  return localDirectory(stateDirectory(plane, create), 'checkpoints', create);
}

export function checkpointIds(plane) {
  const base = checkpointDirectory(plane);
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(base, entry.name, 'checkpoint.sqlite')))
    .map(entry => entry.name);
}

async function withCheckpoint(plane, id, create, fn) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Error('Invalid checkpoint session ID.');
  const dir = localDirectory(checkpointDirectory(plane, create), id, create);
  const path = join(dir, 'checkpoint.sqlite');
  if (!create && !existsSync(path)) return;
  if (existsSync(path) && !lstatSync(path).isFile()) throw Error('Expected a local checkpoint database.');
  const release = create ? acquire(dir) : undefined;
  if (create && !release) throw Error('This Pi session is saving a checkpoint in another process.');
  try {
    if (create) closeSync(openSync(path, 'a', 0o600));
    const session = createSession(await openNodeSqliteStorage(path));
    try { return await fn(session); }
    finally { await session.close(context); }
  } finally { release?.(); }
}

export function readCheckpoint(plane, id) {
  return withCheckpoint(plane, id, false, session => session.snapshot(checkpoint, context));
}

export function writeCheckpoint(plane, id, previousLeaf, value) {
  return withCheckpoint(plane, id, true, session => session.commit(async tx => {
    const doc = await tx.doc(checkpoint);
    if (doc.leaf === value.leaf) return;
    if (doc.leaf !== previousLeaf) throw Error('Checkpoint changed in another process. Retry from the active session.');
    Object.assign(doc, value);
  }, context));
}
