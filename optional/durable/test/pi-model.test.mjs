import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openPiModel } from '../src/pi-model.mjs';

test('uses a saved Pi subscription and keeps the provider on resume', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cpd-login-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // Node's test runner isolates this file in its own process.
  process.env.PI_CODING_AGENT_DIR = dir;
  process.env.PI_OFFLINE = '1';
  delete process.env.OPENAI_API_KEY;
  delete process.env.CPD_MODEL;
  const plane = join(dir, 'plane');
  mkdirSync(plane);
  const provider = 'github-copilot';
  const modelId = 'claude-fable-5.1';
  const settings = join(dir, 'settings.json');
  writeFileSync(settings, JSON.stringify({ defaultProvider: provider, defaultModel: modelId }));
  writeFileSync(join(dir, 'auth.json'), JSON.stringify({
    [provider]: { type: 'oauth', access: 'fixture-access', refresh: 'fixture-refresh', expires: Date.now() + 3600000 },
  }));
  const runtime = await openPiModel(plane);
  assert.deepEqual(runtime.selection, { provider, modelId });
  assert.equal(runtime.models.isUsingOAuth(provider), true);
  const auth = await runtime.models.getAuth(runtime.models.getModel(provider, modelId));
  assert.equal(auth.auth.apiKey, 'fixture-access');
  await runtime.models.settleCredentialWrites();
  writeFileSync(settings, '{}');
  const resumed = await openPiModel(plane, runtime.selection);
  assert.deepEqual(resumed.selection, runtime.selection);
  await resumed.models.settleCredentialWrites();
  await assert.rejects(openPiModel(plane), /Select a default model in Pi/);
});
