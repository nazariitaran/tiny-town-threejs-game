// Renders the candidate pavement textures (materials.js) into tex/ with the kit's own generator, leaving the kit's
// library and its material table alone. Run: node proto/pavement/build.mjs [name ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = path.resolve(here, '../../kit/textures.mjs');
const candidates = fs.readFileSync(path.join(here, 'materials.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '').trim();

const source = fs.readFileSync(kit, 'utf8');
const swap = (text, from, to) => {
  if (!from.test(text)) throw new Error(`kit/textures.mjs no longer matches ${from}`);
  return text.replace(from, () => to);
};
let script = swap(source, /const MATERIALS = \{[\s\S]*?\n\};\n/, `const MATERIALS = ${candidates};\n`);
script = swap(script, /const outDir = .*;/, `const outDir = ${JSON.stringify(path.join(here, 'tex'))};`);
const names = process.argv.slice(2);
// Naming every material keeps the generator from writing its tables.
if (!names.length) names.push(...[...candidates.matchAll(/^ {2}(\w+): \{$/gm)].map((m) => m[1]));
const run = spawnSync(process.execPath, ['--input-type=module', '-', ...names], { input: script, stdio: ['pipe', 'inherit', 'inherit'] });
process.exit(run.status ?? 1);
