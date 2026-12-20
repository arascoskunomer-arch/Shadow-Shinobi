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
  { id:'medieval-mmo-starter-realm', source:'https://3dassets.dev/packs/medieval-mmo-starter-realm', url:'https://cdn.3dassets.dev/assets/28840/v1/model.glb', output:'assets/models/regions/medieval-mmo-starter-realm.glb', description:'116 CC0 modular medieval village pieces packed as a 4.8 MB ready-placed scene; 219,108 triangles, metre units.', minBytes:1000000 },

  // Quaternius CC0 village architecture used to make each settlement look distinct.
  { id:'village-house-1', source:'https://quaternius.com/packs/medievalvillage.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/House_1.glb', output:'assets/models/architecture/quaternius-house-1.glb', description:'Quaternius Medieval Village Pack house variant 1; CC0 1.0.', minBytes:100000 },
  { id:'village-house-2', source:'https://quaternius.com/packs/medievalvillage.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/House_2.glb', output:'assets/models/architecture/quaternius-house-2.glb', description:'Quaternius Medieval Village Pack house variant 2; CC0 1.0.', minBytes:100000 },
  { id:'village-house-3', source:'https://quaternius.com/packs/medievalvillage.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/House_3.glb', output:'assets/models/architecture/quaternius-house-3.glb', description:'Quaternius Medieval Village Pack house variant 3; CC0 1.0.', minBytes:100000 },
  { id:'village-house-4', source:'https://quaternius.com/packs/medievalvillage.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/House_4.glb', output:'assets/models/architecture/quaternius-house-4.glb', description:'Quaternius Medieval Village Pack house variant 4; CC0 1.0.', minBytes:100000 },
  // Additional animated-animal pack meshes are used as wilderness set dressing.
  { id:'wild-deer', source:'https://quaternius.com/packs/ultimateanimatedanimals.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/animals_pack/Deer.glb', output:'assets/models/creatures/quaternius-deer.glb', description:'Quaternius Ultimate Animated Animal Pack deer; CC0 1.0.', minBytes:300000 },
  { id:'wild-wolf', source:'https://quaternius.com/packs/ultimateanimatedanimals.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/animals_pack/Wolf.glb', output:'assets/models/creatures/quaternius-wolf.glb', description:'Quaternius Ultimate Animated Animal Pack wolf; CC0 1.0.', minBytes:300000 },
  { id:'wild-fox', source:'https://quaternius.com/packs/ultimateanimatedanimals.html', url:'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/animals_pack/Fox.glb', output:'assets/models/creatures/quaternius-fox.glb', description:'Quaternius Ultimate Animated Animal Pack fox; CC0 1.0.', minBytes:300000 },
  // KayKit Dungeon Remastered CC0 scenery, selected for actual temple and vault dressing.
  { id:'dungeon-arched-wall', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/wall_arched.gltf.glb', output:'assets/models/dungeon/wall-arched.glb', description:'KayKit Dungeon Remastered arched wall; CC0 1.0.', minBytes:30000 },
  { id:'dungeon-broken-wall', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/wall_broken.gltf.glb', output:'assets/models/dungeon/wall-broken.glb', description:'KayKit Dungeon Remastered broken wall; CC0 1.0.', minBytes:30000 },
  { id:'dungeon-pillar', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/pillar_decorated.gltf.glb', output:'assets/models/dungeon/pillar-decorated.glb', description:'KayKit Dungeon Remastered decorated pillar; CC0 1.0.', minBytes:30000 },
  { id:'dungeon-stairs', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/stairs.gltf.glb', output:'assets/models/dungeon/stairs.glb', description:'KayKit Dungeon Remastered stone stairs; CC0 1.0.', minBytes:30000 },
  { id:'dungeon-torch', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/torch_lit.gltf.glb', output:'assets/models/dungeon/torch-lit.glb', description:'KayKit Dungeon Remastered lit torch; CC0 1.0.', minBytes:20000 },
  { id:'dungeon-chest', source:'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', url:'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf/chest_gold.glb', output:'assets/models/dungeon/chest-gold.glb', description:'KayKit Dungeon Remastered treasure chest; CC0 1.0.', minBytes:50000 },

];
for (const model of models) {
  const size = await download(model.url, model.output, model.minBytes || 1);
  manifest.assets.push({ ...model, license: 'CC0 1.0', bytes: size });
}
const licenses = [
  {
    url: 'https://raw.githubusercontent.com/UranusMinh/char-viewer/main/README.md',
    output: 'assets/models/licenses/char-02-source-README.md'
  },
  {
    url: 'https://raw.githubusercontent.com/kikoncuo/jevfire/main/web/public/assets/LICENSE-KayKit-Village.txt',
    output: 'assets/models/licenses/LICENSE-KayKit-Village.txt'
  },
  {
    url: 'https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt',
    output: 'assets/models/licenses/CC0-1.0.txt'
  },
  {
    url: 'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/LICENSE.txt',
    output: 'assets/models/licenses/LICENSE-KayKit-Dungeon-Remastered.txt'
  },
  {
    url: 'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/LICENSES.md',
    output: 'assets/models/licenses/Quaternius-CC0-Packs-LICENSES.md'
  }
];
for (const item of licenses) await download(item.url, item.output);
await writeFile(join(ROOT, 'assets/models/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Downloaded ${manifest.assets.length} CC0 models and saved a license manifest.`);
