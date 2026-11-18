import { readFile, writeFile } from 'node:fs/promises';

const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/import-omniroute-catalog.mjs <PROVIDER_REFERENCE.md>');

const markdown = await readFile(source, 'utf8');
let category = '';
const providers = [];
for (const line of markdown.split(/\r?\n/)) {
  const heading = /^##\s+(.+?)\s+\(\d+\)$/.exec(line);
  if (heading) {
    category = heading[1];
    continue;
  }
  if (!line.startsWith('| `')) continue;
  const cells = line.split('|').map((cell) => cell.trim());
  const id = cells[1]?.replaceAll('`', '');
  const name = cells[3];
  const website = /\((https?:\/\/[^)]+)\)/.exec(cells[5] ?? '')?.[1];
  const notes = (cells[6] ?? '').replaceAll('`', '');
  if (id && name && !providers.some((provider) => provider.id === id)) {
    providers.push({ id, name, category, website, notes });
  }
}

if (providers.length < 300) throw new Error(`Expected 300+ providers; parsed ${providers.length}.`);
providers.sort((a, b) => a.name.localeCompare(b.name));
const output = `/** Generated from OmniRoute's public PROVIDER_REFERENCE.md. Do not edit by hand. */\n` +
  `export interface CatalogProvider { id: string; name: string; category: string; website?: string; notes: string; }\n` +
  `export const OMNIROUTE_CATALOG: readonly CatalogProvider[] = ${JSON.stringify(providers)} as const;\n` +
  `export const OMNIROUTE_PROVIDER_IDS = new Set(OMNIROUTE_CATALOG.map((provider) => provider.id));\n` +
  `export function catalogProvider(id: string): CatalogProvider | undefined { return OMNIROUTE_CATALOG.find((provider) => provider.id === id); }\n`;
await writeFile('src/config/providers/omnirouteCatalog.ts', output);
console.log(`Wrote ${providers.length} catalog entries.`);
