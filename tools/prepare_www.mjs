/** Build 4.1: Copies only runtime web files (index.html, manifest.json, src/) into www/ for Capacitor Android packaging. */
import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const www = join(root, 'www');
await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });
await cp(join(root, 'index.html'), join(www, 'index.html'));
await cp(join(root, 'manifest.json'), join(www, 'manifest.json'));
await cp(join(root, 'src'), join(www, 'src'), { recursive: true });
console.log('Prepared www/ for Capacitor Android sync.');
