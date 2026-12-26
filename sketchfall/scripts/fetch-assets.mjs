import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const OWNER_REPO = 'trebeljahr/quaternius-showcase';
const REF = 'main';
const ROOT = process.cwd();
const PUBLIC_ROOT = join(ROOT, 'public', 'assets', 'quaternius');
const PACKS = new Set([
  'platformer_game_pack',
  'platformer_pack',
  'nature_pack',
  'animals_pack',
  'cute_fish_pack',
  'fish_pack',
  'buildings_pack_2',
  'buildings_pack_3',
  'modular_medieval_buildings_pack',
  'medieval_village_pack',
  'house_interior_pack',
  'modular_dungeon_1',
  'modular_dungeon_pack',
  'real_time_strategy_pack',
  'modular_men',
  'modular_women',
  'street_pack',
  'crops_pack'
]);
const EXCLUDED = /(gun|bomb|cannon|weapon|sword|bow|arrow|archery|barracks|spike|skull|rifle|pistol|mech|tank|war|bullet|spear|axe|dagger|knife|enemy|combat|attack|death|fight|turret|rocket)/i;
const HEADERS = { 'User-Agent': 'Sketchfall-Mobile-Asset-Sync/0.2', 'Accept': 'application/vnd.github+json' };

async function fetchBuffer(url, attempts = 5) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      last = new Error('HTTP ' + response.status + ' for ' + url);
      if (![408, 425, 429, 500, 502, 503, 504].includes(response.status)) throw last;
    } catch (error) {
      last = error;
      if (attempt === attempts) throw error;
    }
    if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, Math.min(15000, 750 * 2 ** (attempt - 1))));
  }
  throw last || new Error('Download failed: ' + url);
}

const treeUrl = 'https://api.github.com/repos/' + OWNER_REPO + '/git/trees/' + REF + '?recursive=1';
const treeBuffer = await fetchBuffer(treeUrl);
const tree = JSON.parse(treeBuffer.toString('utf8'));
if (!Array.isArray(tree.tree) || tree.truncated) throw new Error('The public CC0 asset index is incomplete.');

const candidates = tree.tree.filter(entry => {
  if (entry.type !== 'blob' || !entry.path.startsWith('public/glb/') || !entry.path.toLowerCase().endsWith('.glb')) return false;
  const pieces = entry.path.split('/');
  const pack = pieces[2];
  const file = pieces[pieces.length - 1];
  return PACKS.has(pack) && !EXCLUDED.test(file);
}).sort((a, b) => a.path.localeCompare(b.path));

if (candidates.length < 850) throw new Error('CC0 model selection unexpectedly small: ' + candidates.length);

await mkdir(PUBLIC_ROOT, { recursive: true });
const manifest = [];
let totalBytes = 0;
let cursor = 0;
const concurrency = 14;
const workers = Array.from({ length: concurrency }, async () => {
  while (true) {
    const index = cursor++;
    if (index >= candidates.length) return;
    const entry = candidates[index];
    const relative = entry.path.replace(/^public\/glb\//, '');
    const output = join(PUBLIC_ROOT, relative);
    const url = 'https://raw.githubusercontent.com/' + OWNER_REPO + '/' + REF + '/' + entry.path;
    const data = await fetchBuffer(url);
    if (data.length < 1000 || (entry.size && data.length !== entry.size)) {
      throw new Error('Unexpected model size for ' + entry.path + ': ' + data.length + ' expected ' + entry.size);
    }
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, data);
    const sha256 = createHash('sha256').update(data).digest('hex');
    manifest[index] = {
      path: relative,
      source: 'https://github.com/' + OWNER_REPO + '/blob/' + REF + '/' + entry.path,
      license: 'CC0-1.0',
      bytes: data.length,
      sha256
    };
    totalBytes += data.length;
    if ((index + 1) % 75 === 0 || index + 1 === candidates.length) {
      console.log('Downloaded ' + (index + 1) + '/' + candidates.length + ' models');
    }
  }
});
await Promise.all(workers);

const licenseNotes = await fetchBuffer('https://raw.githubusercontent.com/' + OWNER_REPO + '/' + REF + '/LICENSES.md');
await writeFile(join(PUBLIC_ROOT, 'MODEL-LICENSES.md'), licenseNotes);
const report = {
  project: 'Sketchfall',
  sourceRepository: 'https://github.com/' + OWNER_REPO,
  sourceRef: REF,
  packLicenseEvidence: 'https://github.com/' + OWNER_REPO + '/blob/' + REF + '/LICENSES.md',
  selectedPackIds: [...PACKS],
  excludedNamePattern: EXCLUDED.source,
  license: 'CC0-1.0',
  modelCount: manifest.length,
  totalBytes,
  totalMiB: Number((totalBytes / 1048576).toFixed(2)),
  storageTargetBytes: 104857600,
  storageTargetReached: totalBytes >= 104857600,
  models: manifest
};
await writeFile(join(PUBLIC_ROOT, 'asset-manifest.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Installed ' + manifest.length + ' CC0 GLB models (' + report.totalMiB + ' MiB).');
if (totalBytes < 104857600) throw new Error('Real model payload is below 100 MiB; refusing to claim the target.');
