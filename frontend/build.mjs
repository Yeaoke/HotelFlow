import { mkdir, copyFile, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const dist = new URL('./dist/', import.meta.url);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const file of ['index.html','config.js','agreement.html']) await copyFile(new URL(file, import.meta.url), new URL(file, dist));
await cp(new URL('./src/', import.meta.url), new URL('./src/', dist), { recursive: true });
console.log('Готовый frontend: ' + fileURLToPath(dist));
