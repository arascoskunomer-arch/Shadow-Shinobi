import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const OWNER_REPO = 'trebeljahr/quaternius-showcase';
const REF = 'main';
const ROOT = process.cwd();
const PUBLIC_ROOT = join(ROOT, 'public', 'assets', 'quaternius');

// This is a hand-curated set for the playable region. Only files used by
// the hero, village, forest, creatures, bridges and ruins are packaged.
const SELECTED = [
  'modular_men/Adventurer.glb',
  'nature_pack/CommonTree_1.glb','nature_pack/CommonTree_2.glb',
  'nature_pack/CommonTree_4.glb','nature_pack/CommonTree_Autumn_1.glb',
  'nature_pack/CommonTree_Autumn_4.glb','nature_pack/BirchTree_1.glb',
  'nature_pack/BirchTree_3.glb','nature_pack/Bush_1.glb','nature_pack/Bush_2.glb',
  'nature_pack/Flowers.glb','nature_pack/Grass.glb',
  'crops_pack/Grass_1.glb','crops_pack/Grass_2.glb','crops_pack/Grass_3.glb',
  'crops_pack/Grass_4.glb','crops_pack/Flower_1.glb','crops_pack/Flower_2.glb',
  'crops_pack/Flower_3.glb','crops_pack/Flower_4.glb','crops_pack/Mushroom_1.glb',
  'crops_pack/Apple_1.glb','crops_pack/BushBerries_1.glb','crops_pack/PalmTree_1.glb',
  'medieval_village_pack/Blacksmith.glb','medieval_village_pack/Bell_Tower.glb',
  'medieval_village_pack/House_1.glb','medieval_village_pack/House_2.glb',
  'medieval_village_pack/House_3.glb','medieval_village_pack/House_4.glb',
  'medieval_village_pack/Inn.glb','medieval_village_pack/MarketStand_1.glb',
  'medieval_village_pack/MarketStand_2.glb','medieval_village_pack/Mill.glb',
  'medieval_village_pack/Stable.glb','medieval_village_pack/Well.glb',
  'medieval_village_pack/Barrel.glb','medieval_village_pack/Cart.glb',
  'medieval_village_pack/Bonfire_Lit.glb','medieval_village_pack/Gazebo.glb',
  'medieval_village_pack/Fence.glb','medieval_village_pack/Bench_1.glb',
  'modular_medieval_buildings_pack/Bridge.glb','modular_medieval_buildings_pack/Tower.glb',
  'modular_medieval_buildings_pack/PointyTower.glb',
  'modular_medieval_buildings_pack/LargeSquareTowerBricks.glb',
  'modular_medieval_buildings_pack/WallEntranceBricks.glb',
  'modular_medieval_buildings_pack/Banner.glb',
  'modular_medieval_buildings_pack/WatchTowerWRoof.glb',
  'modular_dungeon_pack/Entrance2.glb','modular_dungeon_pack/WallRocks.glb',
  'modular_dungeon_pack/Torch.glb','modular_dungeon_pack/Chest.glb',
  'modular_dungeon_pack/Potion.glb',
  'animals_pack/Deer.glb','animals_pack/Fox.glb','animals_pack/Horse.glb',
  'animals_pack/Alpaca.glb',
  'easy_enemies_pack/Spider.glb','easy_enemies_pack/Wasp.glb',
  'easy_enemies_pack/Rat.glb','dinosaurs_pack/Velociraptor.glb',
  'real_time_strategy_pack/Mountain_Group_1.glb',
  'real_time_strategy_pack/Mountain_Group_2.glb',
  'real_time_strategy_pack/Windmill_FirstAge.glb',
  'real_time_strategy_pack/Market_FirstAge_Level1.glb',
  'real_time_strategy_pack/Farm_FirstAge_Level3_Wheat.glb'
];
const HEADERS = {
  'User-Agent': 'Sketchfall-Mobile-Asset-Sync/0.5',
  'Accept': 'application/vnd.github+json'
};

async function fetchBuffer(url, attempts = 10) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(90000) });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      last = new Error('HTTP ' + response.status + ' for ' + url);
      if (![408, 425, 429, 500, 502, 503, 504].includes(response.status)) throw last;
    } catch (error) {
      last = error;
      if (attempt === attempts) throw error;
    }
    if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, Math.min(30000, 1250 * 2 ** (attempt - 1))));
  }
  throw last || new Error('Download failed: ' + url);
}

const treeUrl = 'https://api.github.com/repos/' + OWNER_REPO + '/git/trees/' + REF + '?recursive=1';
const tree = JSON.parse((await fetchBuffer(treeUrl)).toString('utf8'));
if (!Array.isArray(tree.tree) || tree.truncated) throw new Error('The public CC0 asset index is incomplete.');

const entries = new Map(tree.tree
  .filter(entry => entry.type === 'blob' && entry.path.startsWith('public/glb/') && entry.path.toLowerCase().endsWith('.glb'))
  .map(entry => [entry.path.slice('public/glb/'.length), entry]));
const candidates = SELECTED.map(path => {
  const entry = entries.get(path);
  if (!entry) throw new Error('Curated model is missing from the source pack: ' + path);
  return { ...entry, relative: path };
});
if (candidates.length !== SELECTED.length || candidates.length < 60) {
  throw new Error('Curated model inventory count mismatch: ' + candidates.length);
}

await rm(PUBLIC_ROOT, { recursive: true, force: true });
await mkdir(PUBLIC_ROOT, { recursive: true });
const manifest = [];
let totalBytes = 0;
let cursor = 0;
const concurrency = 4;
const workers = Array.from({ length: concurrency }, async () => {
  while (true) {
    const index = cursor++;
    if (index >= candidates.length) return;
    const entry = candidates[index];
    const output = join(PUBLIC_ROOT, entry.relative);
    const url = 'https://raw.githubusercontent.com/' + OWNER_REPO + '/' + REF + '/' + entry.path;
    const data = await fetchBuffer(url);
    if (data.length < 1000 || (entry.size && data.length !== entry.size)) {
      throw new Error('Unexpected model size for ' + entry.path + ': ' + data.length + ' expected ' + entry.size);
    }
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, data);
    const sha256 = createHash('sha256').update(data).digest('hex');
    manifest[index] = {
      path: entry.relative,
      source: 'https://github.com/' + OWNER_REPO + '/blob/' + REF + '/' + entry.path,
      license: 'CC0-1.0',
      bytes: data.length,
      sha256
    };
    totalBytes += data.length;
    if ((index + 1) % 10 === 0 || index + 1 === candidates.length) {
      console.log('Installed ' + (index + 1) + '/' + candidates.length + ' selected models');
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
  license: 'CC0-1.0',
  modelCount: manifest.length,
  totalBytes,
  totalMiB: Number((totalBytes / 1048576).toFixed(2)),
  selectedModelsOnly: true,
  noUnusedModelFiles: true,
  previousUncuratedCountRemoved: 936,
  packageSizeGoalBytes: 104857600,
  packageSizeGoalReached: false,
  models: manifest
};
await writeFile(join(PUBLIC_ROOT, 'asset-manifest.json'), JSON.stringify(report, null, 2) + String.fromCharCode(10));
console.log('Curated content installed: ' + manifest.length + ' models, ' + report.totalMiB + ' MiB.');
if (totalBytes < 10 * 1048576) throw new Error('Curated model content unexpectedly small: ' + report.totalMiB + ' MiB.');
