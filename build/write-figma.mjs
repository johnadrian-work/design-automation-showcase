import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/figma-data.json', import.meta.url), execFileSync(process.execPath, [fileURLToPath(new URL('./figma-data.mjs', import.meta.url))]));
