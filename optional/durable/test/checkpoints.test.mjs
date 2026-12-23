import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkpointIds, readCheckpoint, writeCheckpoint } from '../src/checkpoints.mjs';
import { registerCheckpoints } from '../src/pi-extension.mjs';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'cpd-session-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const entries = [
    { type: 'message', id: 'u1', message: { role: 'user', content: 'Investigate. Ask before editing.' } },
    { type: 'message', id: 'a1', message: { role: 'assistant', content: [{ type: 'text', text: 'Cause found. Fix pending approval.' }] } },
  ];
  const events = {}, commands = {}, notices = [], seeded = [];
  let calls = 0;
  const ctx = {
    cwd, mode: 'tui', model: { id: 'fixture' }, sessionManager: {
      getSessionId: () => 'session1', getSessionFile: () => '/fixture/session1.jsonl',
      getLeafId: () => entries.at(-1)?.id, getBranch: () => entries,
    },
    modelRegistry: { complete: async (_model, request) => {
      calls++;
      assert.match(request.messages[0].content, /u1 user Investigate/);
      return { stopReason: 'stop', content: [{ type: 'text', text: 'Cause found. Editing still needs approval.' }] };
    } },
    getContextUsage: () => ({ percent: 50 }), waitForIdle: async () => {},
    ui: { notify: msg => notices.push(msg), select: async (_prompt, labels) => labels[0] },
    newSession: async options => {
      await options.setup({ appendCustomMessageEntry: (...args) => seeded.push(args) });
      return { cancelled: false };
    },
  };
  registerCheckpoints({ on: (name, fn) => { events[name] = fn; },
    registerCommand: (name, command) => { commands[name] = command.handler; },
    sendMessage: message => seeded.push([message.customType, message.content]),
  });
  return { ctx, events, commands, entries, notices, seeded, calls: () => calls };
}

test('ordinary turns persist in Durable and a fresh session receives only the saved briefing', async t => {
  const f = fixture(t);
  const roll = () => f.commands['cpd-continue']('', f.ctx);
  await f.events.agent_settled({}, f.ctx);
  assert.match(f.notices[0], /Checkpoint saved/);
  assert.equal((await readCheckpoint(f.ctx.cwd, 'session1')).leaf, 'a1');
  await f.events.agent_settled({}, f.ctx);
  assert.equal(f.calls(), 1);
  assert.equal(f.notices.length, 1);
  await roll();
  assert.equal(f.seeded.length, 1);
  assert.match(f.seeded[0][1], /Editing still needs approval/);
  assert.doesNotMatch(f.seeded[0][1], /Fix pending approval\./);
  f.entries.length = 0;
  await roll();
  assert.equal(f.seeded[1][1], f.seeded[0][1]);
  assert.deepEqual(checkpointIds(f.ctx.cwd), ['session1']);
});

test('failed updates preserve the previous checkpoint and do not offer to switch', async t => {
  const f = fixture(t);
  f.ctx.getContextUsage = () => ({ percent: 25 });
  await f.events.agent_settled({}, f.ctx);
  assert.equal(f.notices.length, 0);
  f.entries.push({ type: 'message', id: 'u2', message: { role: 'user', content: 'More evidence.' } });
  f.ctx.getContextUsage = () => ({ percent: 60 });
  f.ctx.modelRegistry.complete = async () => { throw Error('offline'); };
  await f.events.agent_settled({}, f.ctx);
  assert.deepEqual(f.notices, ['Durable checkpoint failed: offline']);
  assert.equal((await readCheckpoint(f.ctx.cwd, 'session1')).leaf, 'a1');
});

test('the picker describes old checkpoints and selects the intended task before restoring it', async t => {
  const f = fixture(t);
  f.entries.length = 0;
  const record = { source: '', title: 'Pi session', updated: new Date().toISOString(), leaf: 'a1' };
  await writeCheckpoint(f.ctx.cwd, 'shell', '', { ...record, briefing:
    '## Continuation Briefing\n- **Goal:** Pi session.\n- **Current branch evidence:** 7e6270e9 — shell exit 0.' });
  await writeCheckpoint(f.ctx.cwd, 'review', '', { ...record, briefing:
    '**Goal:** Review retry handling\n**Next action:** Re-run the failing check.' });
  let choice;
  f.ctx.ui.select = async (_prompt, labels) => {
    assert.ok(labels.some(label => /Shell command \(exit 0\)/.test(label) && label.includes('Task description was not recorded.')));
    const task = labels.find(label => label.includes('Review retry handling'));
    assert.match(task, /Re-run the failing check/);
    return choice ? task : undefined;
  };
  await f.commands['cpd-continue']('', f.ctx);
  assert.equal(f.seeded.length, 0);
  choice = true;
  await f.commands['cpd-continue']('', f.ctx);
  assert.match(f.seeded[0][1], /^Checkpoint: Review retry handling/);
  assert.equal(f.calls(), 0);
});

test('a vague first prompt gets a task-specific title and progress in the same model call', async t => {
  const f = fixture(t);
  f.entries[0].message.content = 'continue';
  f.ctx.modelRegistry.complete = async () => ({ stopReason: 'stop', content: [
    { type: 'text', text: 'Topic: Investigate retry delays\nProgress: Timed out during backoff.' },
  ] });
  await f.events.agent_settled({}, f.ctx);
  assert.equal((await readCheckpoint(f.ctx.cwd, 'session1')).title, 'Investigate retry delays');
  f.entries.length = 0;
  f.ctx.ui.select = async (_prompt, labels) => {
    assert.match(labels[0], /Investigate retry delays.*\n\s+Timed out during backoff\./);
  };
  await f.commands['cpd-continue']('', f.ctx);
});
