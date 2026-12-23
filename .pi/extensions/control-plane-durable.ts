// Resolve the shared installation linked by cpt for this Node environment.
import { existsSync, realpathSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  const bin = (process.env.PATH ?? '').split(delimiter).filter(Boolean)
    .map(dir => join(dir, 'cpd')).find(path => existsSync(path));
  if (!bin) throw Error('cpd is missing from PATH. Run npm install and npm link in the template’s optional/durable directory.');
  const file = join(dirname(realpathSync(bin)), '../src/pi-extension.mjs');
  createRequire(realpathSync(bin))(file).registerCheckpoints(pi);
}
