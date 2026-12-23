import { join } from 'node:path';
import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/chord/context';
export { openPiModel } from './pi-model.mjs';
import { AssistantEntry, Harness, configure, createRegistry, defineExtension, defineTool } from '@earendil-works/pi-durable';
import { openNodeSqliteStorage } from '@earendil-works/pi-durable/storage/sqlite/node';
import { obj, str } from '@earendil-works/pi-schema';

const output = text => ({ output: [{ type: 'text', text }] });

export async function investigate(dir, record, plane, { models, selection }) {
  const read = defineTool({
    name: 'read_plane_file', description: 'Read a scoped control-plane file by relative path.',
    parameters: obj({ path: str() }), replay: 'safe',
    execute: async ({ path }) => output(plane.read(path)),
  });
  const search = defineTool({
    name: 'search_plane', description: 'Search plane documents and scripts for literal text. Empty query lists paths.',
    parameters: obj({ query: str() }), replay: 'safe',
    execute: async ({ query }) => {
      if (!query) return output(plane.names.join('\n'));
      const hits = [];
      for (const name of plane.names) {
        const lines = plane.read(name).split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].toLowerCase().includes(query.toLowerCase())) hits.push(`${name}:${i + 1}: ${lines[i].slice(0, 300)}`);
          if (hits.length >= 80) return output(hits.join('\n'));
        }
      }
      return output(hits.join('\n') || 'No matches.');
    },
  });
  const research = defineTool({
    name: 'research', description: 'Ask a separate read-only researcher to investigate one independent question.',
    parameters: obj({ question: str() }), replay: 'safe',
    execute: async ({ question }, api, context) => {
      const id = await api.commit(async tx => {
        const owned = await tx.scanConversations({ ownerTaskId: api.taskId }, 1);
        if (owned.items.length) return owned.items[0].id;
        const worker = await tx.createConversation({ ownership: { kind: 'task', taskId: api.taskId } });
        await configure(tx, worker.id, { tools: [read, search] });
        return worker.id;
      }, context);
      const worker = await api.conversation(id, context);
      const job = await worker.submit({ type: 'input', content: question, requestId: String(api.taskId) }, context);
      const result = await job.wait(context);
      if (result.status !== 'done' || result.type !== 'input') throw Error('Researcher did not produce findings.');
      const answer = await worker.commit(tx => tx.entry(AssistantEntry, result.answer), context);
      return output(answerText(answer));
    },
  });

  const registry = createRegistry();
  registry.install(defineExtension({ name: 'plane_investigation', tools: [read, search, research] }));
  const store = await openNodeSqliteStorage(join(dir, 'session.sqlite'));
  const harness = await Harness.open(store, { models, registry }, ctx);
  try {
    const root = await harness.root(ctx, { agent: {
      model: selection, instructions: plane.instructions,
      cwd: record.plane, tools: [read, search, research],
    } });
    // Stable across a crash between admission and recording the final answer.
    const submission = await root.submit({ type: 'input', content: record.request, requestId: record.id }, ctx);
    harness.resume();
    const settled = await submission.wait(ctx);
    if (settled.status !== 'done' || settled.type !== 'input')
      return { status: 'failed', answer: JSON.stringify(settled) };
    const answer = await root.commit(tx => tx.entry(AssistantEntry, settled.answer), ctx);
    return { status: 'completed', answer: answerText(answer) };
  } finally {
    await harness.close(ctx);
  }
}

function answerText(entry) {
  const message = entry?.model?.[0];
  const text = message?.content?.filter(block => block.type === 'text').map(block => block.text).join('');
  if (!text) throw Error('The assistant entry contained no text.');
  return text;
}
