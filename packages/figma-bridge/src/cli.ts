#!/usr/bin/env node
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { buildBundle } from './bundle.ts';
import { createBridgeServer, createPairingCode, DEFAULT_PORT } from './server.ts';

const { values } = parseArgs({
  options: {
    inbox: { type: 'string', default: 'design/inbox' },
    port: { type: 'string', default: String(DEFAULT_PORT) },
  },
});

const inboxDir = resolve(values.inbox);
const port = Number(values.port);
const code = process.env.FIGMA_BRIDGE_CODE ?? createPairingCode();
const server = createBridgeServer({ bundle: buildBundle(), inboxDir, code });

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(
    [
      `Figma bridge on http://localhost:${String(port)}`,
      `Pairing code: ${code}`,
      `Frames you send land in ${inboxDir}`,
      '',
    ].join('\n')
  );
});
