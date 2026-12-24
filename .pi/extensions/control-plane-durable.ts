// Generated planes point to this file in the template checkout.
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  const requireFromTemplate = createRequire(realpathSync(fileURLToPath(import.meta.url)));
  requireFromTemplate('../../optional/durable/src/pi-extension.mjs').registerCheckpoints(pi);
}
