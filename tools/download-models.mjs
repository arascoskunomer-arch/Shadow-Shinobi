import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const headers = { 'User-Agent': 'ShadowShinobi/0.14 (CC0 game asset sync)' };
async function download(url, output, minBytes = 1) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Asset request ${response.status}: ${url}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < minBytes) throw new Error(`Asset unexpectedly small: ${url}`);
  await mkdir(dirname(join(ROOT, output)), { recursive: true });
  await writeFile(join(ROOT, output), data);
  console.log(`Saved ${output}: ${(data.length / 1048576).toFixed(2)} MiB`);
  return data.length;
}
const manifest = { license: 'CC0 1.0 unless noted', assets: [] };
const models = [
  {
    id: 'pine-tree',
    source: 'https://mint.gg/free-3d-models/pine-tree',
    url: 'https://cdn.mint.gg/owned-artifacts/5f06200f17281ac0475fd60fbad5f6baab6b8351a1c314726103f5cf27a1a034',
    output: 'assets/models/environment/pine-tree.glb',
    description: '19,446 triangles, 3 embedded textures, static realistic tree. CC0 1.0.',
    minBytes: 1000000
  },
  {
    id: 'old-oak-tree',
    source: 'https://mint.gg/free-3d-models/old-oak-tree',
    url: 'https://cdn.mint.gg/owned-artifacts/dc23d494e16be7bd24a4010be4a2c0d2c6d86efe483ed426f7488a080bd140b3',
    output: 'assets/models/environment/old-oak-tree.glb',
    description: '19,190 triangles, 3 embedded textures, static tree. CC0 1.0.',
    minBytes: 1000000
  },
  {
    id: 'green-grass-clump',
    source: 'https://mint.gg/free-3d-models/green-grass-clump',
    url: 'https://cdn.mint.gg/owned-artifacts/077be4bf3bd1b3c936def37ec4a62ba76c17f3af2a357c3fef8102ff7fa8a75f',
    output: 'assets/models/environment/green-grass-clump.glb',
    description: '18,910 triangles, 3 embedded textures, static ground cover. CC0 1.0.',
    minBytes: 1000000
  },
  {
    id: 'char-02',
    source: 'https://github.com/UranusMinh/char-viewer',
    url: 'https://raw.githubusercontent.com/UranusMinh/char-viewer/main/models/CHAR-02.glb',
    output: 'assets/models/characters/char-02.glb',
    description: 'Rigged game character; idle and run clips. CC0 base mesh; Mixamo royalty-free motion.', minBytes: 1000000
  },
  {
    id: 'orc-cook',
    source: 'https://github.com/founden-bot/free-rigged-game-characters',
    url: 'https://raw.githubusercontent.com/founden-bot/free-rigged-game-characters/main/orc-cook/orc-cook.glb',
    output: 'assets/models/creatures/orc-cook.glb',
    description: '8,660 triangles; 78-bone humanoid rig; idle, walk, run, attack and hurt animations; 2K PBR. CC0.',
    minBytes: 1000000
  },
  {
    id: 'war-boar',
    source: 'https://github.com/founden-bot/free-rigged-game-characters',
    url: 'https://raw.githubusercontent.com/founden-bot/free-rigged-game-characters/main/war-boar/war-boar.glb',
    output: 'assets/models/creatures/war-boar.glb',
    description: '7,316 triangles; 37-bone rig; walk animation; PBR 2K maps. CC0.', minBytes: 1000000
  },

  // KayKit / Quaternius CC0 models, repackaged in the Last Hearth open demo.
  { id:'town-hall', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/hall.glb', output:'assets/models/architecture/hall.glb', description:'KayKit Medieval Hexagon tavern/hall model; CC0 1.0.', minBytes:10000 },
  { id:'town-house', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/house.glb', output:'assets/models/architecture/house.glb', description:'KayKit Medieval Hexagon house model; CC0 1.0.', minBytes:10000 },
  { id:'town-tower', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/tower.glb', output:'assets/models/architecture/tower.glb', description:'KayKit Medieval Hexagon tower model; CC0 1.0.', minBytes:10000 },
  { id:'town-wall', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/wall.glb', output:'assets/models/architecture/wall.glb', description:'KayKit Medieval Hexagon wall segment; CC0 1.0.', minBytes:10000 },
  { id:'town-tree', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/tree.glb', output:'assets/models/architecture/tree.glb', description:'KayKit Medieval Hexagon decorative tree; CC0 1.0.', minBytes:10000 },
  { id:'town-rock', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/rock.glb', output:'assets/models/architecture/rock.glb', description:'KayKit Medieval Hexagon decorative rock; CC0 1.0.', minBytes:10000 },
  { id:'townsfolk-knight', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/knight.glb', output:'assets/models/people/knight.glb', description:'KayKit Character Pack Adventurers knight with original animation clips; CC0 1.0.', minBytes:100000 },
  { id:'townsfolk-rogue', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/rogue.glb', output:'assets/models/people/rogue.glb', description:'KayKit Character Pack Adventurers rogue with original animation clips; CC0 1.0.', minBytes:100000 },
  { id:'townsfolk-barbarian', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/barbarian.glb', output:'assets/models/people/barbarian.glb', description:'KayKit Character Pack Adventurers barbarian with original animation clips; CC0 1.0.', minBytes:100000 },
  { id:'mini-boss-orc', source:'https://github.com/kikoncuo/jevfire', url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/orc.glb', output:'assets/models/creatures/guardian-orc.glb', description:'Quaternius Ultimate Monsters orc with original animations; CC0 1.0.', minBytes:100000 }

];
for (const model of models) {
  const size = await download(model.url, model.output, model.minBytes || 1);
  manifest.assets.push({ ...model, license: 'CC0 1.0 (including noted royalty-free animation where applicable)', bytes: size });
}
const licenses = [
  {
    url: 'https://raw.githubusercontent.com/founden-bot/free-rigged-game-characters/main/LICENSE',
    output: 'assets/models/licenses/free-rigged-game-characters-LICENSE'
  },
  {
    url: 'https://raw.githubusercontent.com/UranusMinh/char-viewer/main/README.md',
    output: 'assets/models/licenses/char-02-source-README.md'
  }

  ,{ url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/LICENSE-KayKit-Characters.txt', output:'assets/models/licenses/LICENSE-KayKit-Characters.txt' }
  ,{ url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/LICENSE-KayKit-Village.txt', output:'assets/models/licenses/LICENSE-KayKit-Village.txt' }
  ,{ url:'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/LICENSE-Quaternius.txt', output:'assets/models/licenses/LICENSE-Quaternius.txt' }

];
for (const item of licenses) await download(item.url, item.output);
await writeFile(join(ROOT, 'assets/models/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

for (const id of ['tree_small_02', 'fern_02', 'shrub_03']) {
  const response = await fetch('https://api.polyhaven.com/files/' + id, { headers });
  if (!response.ok) throw new Error(`Poly Haven API ${response.status}: ${id}`);
  const tree = await response.json();
  const leaves = [];
  function walk(value, path=[]) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.url === 'string') {
      leaves.push({ path: path.join('/'), size: value.size || null, url: value.url, md5: value.md5 || null });
      return;
    }
    for (const [key, item] of Object.entries(value)) walk(item, [...path, key]);
  }
  walk(tree);
  console.log('POLYHAVEN FILE MAP ' + id + ': ' + JSON.stringify(leaves));
}
console.log('Downloaded CC0 rigged character and creature models.');
