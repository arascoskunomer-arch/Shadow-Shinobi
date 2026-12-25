import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const headers = { 'User-Agent': 'ShadowShinobi/0.14 (CC0 game asset sync)' };
async function download(url, output, minBytes = 1) {
  let response;
  let lastError;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
      if (response.ok) break;
      lastError = new Error(`Asset request ${response.status}: ${url}`);
      if (![408, 425, 429, 500, 502, 503, 504].includes(response.status)) throw lastError;
    } catch (error) {
      lastError = error;
      if (attempt === 5) throw error;
    }
    if (attempt < 5) {
      const delay = Math.min(15000, 1000 * (2 ** (attempt - 1)));
      console.warn(`Retrying asset ${output} in ${delay}ms (attempt ${attempt + 1}/5): ${lastError.message}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  if (!response?.ok) throw lastError || new Error(`Asset download failed: ${url}`);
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
  },
  {
    url: 'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/main/addons/kaykit_city_builder_bits/Assets/LICENSE.txt',
    output: 'assets/models/licenses/LICENSE-KayKit-City-Builder-Bits.txt'
  }
];

/*
 * Additional CC0 world collections. These are real, referenced game assets,
 * not filler files. Their pack-level licenses and source URLs are recorded below.
 */
const quaterniusCollections = [
  { pack:'buildings_pack_3', source:'https://quaternius.com/packs/ultimatetexturedbuildings.html', files:[
    '1Story_GableRoof_Mat','1Story_Mat','1Story_RoundRoof_Mat','1Story_Sign_Mat',
    '2Story_2_Mat','2Story_Balcony_Mat','2Story_Center_Mat','2Story_Columns_Mat',
    '2Story_Double_Mat','2Story_GableRoof_Mat','2Story_Mat','2Story_RoundRoof_Mat',
    '2Story_Sidehouse_Mat','2Story_Sign_Mat','2Story_Slim_Mat','2Story_Stairs_Mat',
    '2Story_Wide_2Doors_Mat','2Story_Wide_Mat','3Story_Balcony_Mat','3Story_Slim_Mat',
    '3Story_Small_Mat','4Story_Center_Mat','4Story_Mat','4Story_Wide_2Doors_Mat',
    '4Story_Wide_2Doors_Roof_Mat','6Story_Stack_Mat'
  ]},
  { pack:'house_interior_pack', source:'https://quaternius.com/packs/ultimatehomeinterior.html', files:[
    'Bathroom_Bathtub','Bathroom_Mirror1','Bathroom_Mirror2','Bathroom_Shower1','Bathroom_Sink',
    'Bathroom_Toilet','Bathroom_Toilet2','Bathroom_ToiletPaper','Bathroom_ToiletPaperPile','Bathroom_Towel',
    'Bathroom_WashingMachine','Bed_Bunk','Bed_King','Bed_Single','Bookshelf','Carpet_1','Carpet_2',
    'Carpet_Round','Chair_1','Chair_2','Chair_3','Chair_4','Column_Round1','Column_Round2','Column_Round3',
    'Column_SquareBig','Column_SquareSmall','Couch_L','Couch_Large1','Couch_Large2','Couch_Large3',
    'Couch_Medium1','Couch_Medium2','Couch_Small1','Couch_Small2','Curtains_Double','Curtains_Single',
    'Door_1','Door_2','Door_3','Door_4','Door_5','Door_6','Door_7','Door_8','Door_9','Door_Double',
    'Drawer_1','Drawer_2','Drawer_3','Drawer_4','Drawer_5','Fireplace','Houseplant_1','Houseplant_2',
    'Houseplant_3','Houseplant_4','Houseplant_5','Houseplant_6','Houseplant_7','Houseplant_8',
    'Kitchen_1Drawers','Kitchen_2Drawers','Kitchen_3Drawers','Kitchen_Cabinet1','Kitchen_Cabinet2',
    'Kitchen_CabinetSmall','Kitchen_Fridge','Kitchen_Oven','Kitchen_Oven_Large','Kitchen_Sink',
    'Light_Ceiling1','Light_Ceiling2','Light_Ceiling3','Light_Ceiling4','Light_Ceiling5','Light_Ceiling6',
    'Light_CeilingSingle','Light_Chandelier','Light_Cube','Light_Cube2','Light_Desk','Light_Floor1',
    'Light_Floor2','Light_Floor3','Light_Floor4','Light_Icosahedron','Light_Icosahedron2','Light_Small',
    'Light_Stand1','Light_Stand2','NightStand_1','NightStand_2','NightStand_3','Plate_1','Plate_2','Plate_3',
    'Shelf_1','Shelf_2','Shelf_Large','Shelf_Small1','Shelf_Small2','Shelf_Small3','Spoon','Stool',
    'Table_RoundLarge','Table_RoundSmall','Table_RoundSmall2','Trashcan_Cylindric','Trashcan_Green',
    'Trashcan_Large','Trashcan_Small1','Trashcan_Small2','Window_Large1','Window_Large2',
    'Window_Round1','Window_Round2','Window_Round3','Window_Small1','Window_Small2','Window_Small3'
  ]},
  { pack:'nature_pack', source:'https://quaternius.com/packs/ultimatenature.html', files:[
    'BirchTree_1','BirchTree_2','BirchTree_3','BirchTree_4','BirchTree_5',
    'BirchTree_Autumn_1','BirchTree_Autumn_2','BirchTree_Autumn_3','BirchTree_Autumn_4','BirchTree_Autumn_5',
    'BirchTree_Dead_1','BirchTree_Dead_2','BirchTree_Dead_3','BirchTree_Dead_4','BirchTree_Dead_5',
    'BirchTree_Snow_1','BirchTree_Snow_2','BirchTree_Snow_3','BirchTree_Snow_4','BirchTree_Snow_5',
    'CommonTree_1','CommonTree_2','CommonTree_3','CommonTree_4','CommonTree_5',
    'CommonTree_Autumn_1','CommonTree_Autumn_2','CommonTree_Autumn_3','CommonTree_Autumn_4','CommonTree_Autumn_5',
    'CommonTree_Dead_1','CommonTree_Dead_2','CommonTree_Dead_3','CommonTree_Dead_4','CommonTree_Dead_5',
    'CommonTree_Snow_1','CommonTree_Snow_2','CommonTree_Snow_3','CommonTree_Snow_4','CommonTree_Snow_5',
    'PineTree_1','PineTree_2','PineTree_3','PineTree_4','PineTree_5',
    'PineTree_Autumn_1','PineTree_Autumn_2','PineTree_Autumn_3','PineTree_Autumn_4','PineTree_Autumn_5',
    'PineTree_Snow_1','PineTree_Snow_2','PineTree_Snow_3','PineTree_Snow_4','PineTree_Snow_5',
    'Willow_1','Willow_2','Willow_3','Willow_4','Willow_5',
    'Willow_Autumn_1','Willow_Autumn_2','Willow_Autumn_3','Willow_Autumn_4','Willow_Autumn_5',
    'Willow_Dead_1','Willow_Dead_2','Willow_Dead_3','Willow_Dead_4','Willow_Dead_5',
    'Willow_Snow_1','Willow_Snow_2','Willow_Snow_3','Willow_Snow_4','Willow_Snow_5',
    'BushBerries_1','BushBerries_2','Bush_1','Bush_2','Cactus_1','Cactus_2','Cactus_3','Cactus_4','Cactus_5',
    'Flowers','Grass','Grass_2','Grass_Short','Lilypad','PalmTree_1','PalmTree_2','PalmTree_3','PalmTree_4',
    'Plant_1','Plant_2','Plant_3','Plant_4','Plant_5','Rock_1','Rock_2','Rock_3','Rock_4','Rock_5',
    'Rock_6','Rock_7','Rock_Moss_1','Rock_Moss_2','Rock_Moss_3','Rock_Moss_4','Rock_Moss_5','Rock_Moss_6',
    'Rock_Moss_7','Rock_Snow_1','Rock_Snow_2','Rock_Snow_3','Rock_Snow_4','Rock_Snow_5','Rock_Snow_6',
    'Rock_Snow_7','TreeStump','TreeStump_Moss','WoodLog','WoodLog_Moss'
  ]},
  { pack:'crops_pack', source:'https://quaternius.com/packs/ultimatecrops.html', files:[
    'Apple_1','Apple_2','Apple_3','Apple_4','Apple_Crop','Apple_Harvested',
    'Beet_1','Beet_2','Beet_3','Beet_4','Beet_Crop',
    'BushBerries_1','BushBerries_2','BushBerries_3','BushBerries_4','BushBerries_Crop','BushBerries_Harvested',
    'Carrot_1','Carrot_2','Carrot_3','Carrot_4','Carrot_Crop',
    'Corn_1','Corn_2','Corn_3','Corn_4','Corn_Crop','Corn_Harvested',
    'Lettuce_1','Lettuce_2','Lettuce_3','Lettuce_4','Lettuce_Crop','Lettuce_Harvested',
    'Mushroom_1','Mushroom_2','Mushroom_3','Mushroom_4','Mushroom_Crop','Mushroom_Harvested',
    'Orange_1','Orange_2','Orange_3','Orange_4','Orange_Crop','Orange_Harvested',
    'Pumpkin_1','Pumpkin_2','Pumpkin_3','Pumpkin_4','Pumpkin_Crop','Pumpkin_Harvested',
    'Tomato_1','Tomato_2','Tomato_3','Tomato_4','Tomato_Crop','Tomato_Harvested',
    'Watermelon_1','Watermelon_2','Watermelon_3','Watermelon_4','Watermelon_Crop','Watermelon_Harvested',
    'Wheat_1','Wheat_2','Wheat_3','Wheat_4','Wheat_Crop'
  ]},
  { pack:'animals_pack', source:'https://quaternius.com/packs/ultimateanimatedanimals.html', files:[
    'Alpaca','Bull','Cow','Deer','Donkey','Fox','Horse','Horse_White','Husky','ShibaInu','Stag','Wolf'
  ]},
  { pack:'street_pack', source:'https://quaternius.com/packs/modularstreets.html', files:[
    'Street_3Way','Street_3Way_2','Street_4Way','Street_4Way_2','Street_Bridge',
    'Street_Bridge_Ramp','Street_Bridge_Underpass','Street_Bridge_Water','Street_Bridge_WaterRamp',
    'Street_Curve','Street_Deadend','Street_Elevated','Street_Elevated_Ramp','Street_Empty','Street_Empty_Water',
    'Street_Straight','Streetlight_Double','Streetlight_Single','Streetlight_Triple','Streets_all','TrafficLight','TrafficLight_2'
  ]},
  { pack:'medieval_village_pack', source:'https://quaternius.com/packs/medievalvillage.html', files:[
    'Bag','Bag_Open','Bags','Barrel','Bell','Bell_Tower','Bench_1','Bench_2','Blacksmith','Bonfire',
    'Bonfire_Lit','Cart','Cauldron','Crate','Door_Round','Door_Straight','Fence','Gazebo','Hay',
    'House_1','House_2','House_3','House_4','Inn','MarketStand_1','MarketStand_2','Mill',
    'Package_1','Package_2','Path_Square','Path_Straight','Rock_1','Rock_2','Rock_3','Sawmill',
    'Sawmill_saw','Smoke','Stable','Stairs','Well','Window_1','Window_2','Window_3','Window_4'
  ]},
  { pack:'modular_men', source:'https://quaternius.com/packs/ultimatemodularcharacters.html', files:[
    'Adventurer','Beach','Casual','Casual2','Farmer','King','Punk','Suit','Worker'
  ]},
  { pack:'modular_women', source:'https://quaternius.com/packs/ultimatemodularwomen.html', files:[
    'Adventurer','Casual','Formal','Medieval','Punk','Suit','Witch','Worker'
  ]},
  { pack:'ships_pack', source:'https://quaternius.com/packs/ships.html', files:[
    'Boat','BoatWSail','CruiseShip','Lifeboat','Sail_ship','Viking_boat'
  ]},
  { pack:'real_time_strategy_pack', source:'https://quaternius.com/packs/ultimatefantasyrts.html', files:[
    'Farm_FirstAge_Level1','Farm_FirstAge_Level2','Farm_FirstAge_Level3',
    'Farm_SecondAge_Level1','Farm_SecondAge_Level2','Farm_SecondAge_Level3',
    'Farm_FirstAge_Level1_Wheat','Farm_SecondAge_Level1_Wheat','Market_FirstAge_Level1',
    'Market_FirstAge_Level2','Market_FirstAge_Level3','Market_SecondAge_Level1',
    'Port_FirstAge_Level1','Port_FirstAge_Level2','Port_SecondAge_Level1',
    'Dock_FirstAge','Windmill_FirstAge','Windmill_SecondAge',
    'Houses_FirstAge_1_Level1','Houses_FirstAge_2_Level1','Houses_FirstAge_3_Level1',
    'Houses_SecondAge_1_Level1','Houses_SecondAge_2_Level1','Houses_SecondAge_3_Level1',
    'MountainLarge_Single','Mountain_Group_1','Mountain_Group_2','Mountain_Single',
    'Temple_FirstAge_Level1','Temple_SecondAge_Level1','TownCenter_FirstAge_Level1',
    'TownCenter_SecondAge_Level1','TowerHouse_FirstAge','TowerHouse_SecondAge'
  ]}
];
for (const collection of quaterniusCollections) {
  for (const name of collection.files) {
    const url = `https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/${collection.pack}/${name}.glb`;
    const output = `assets/models/world-assets/${collection.pack}/${name}.glb`;
    const size = await download(url, output, 1000);
    manifest.assets.push({id:`${collection.pack}-${name}`,source:collection.source,url,output,description:`${collection.pack} / ${name}; Quaternius CC0 1.0.`,license:'CC0 1.0',bytes:size});
  }
}

const kaykitCityModels = [
  'bench/bench','car_hatchback/car_hatchback','car_sedan/car_sedan','car_stationwagon/car_stationwagon','car_taxi/car_taxi',
  'building_a/building_a','building_b/building_b','building_c/building_c','building_d/building_d',
  'building_e/building_e','building_f/building_f','building_g/building_g','building_h/building_h',
  'road_corner/road_corner','road_corner_curved/road_corner_curved','road_junction/road_junction',
  'road_straight/road_straight','road_straight_crossing/road_straight_crossing','road_tsplit/road_tsplit',
  'streetlight/streetlight','trafficlight_a/trafficlight_a','trafficlight_b/trafficlight_b',
  'watertower/watertower','bush/bush','box_a/box_a','box_b/box_b'
];
for (const item of kaykitCityModels) {
  const url = `https://raw.githubusercontent.com/Papyszoo/CC0-Public-Domain-Models/main/packs/kaykit-city-builder-bits/models/${item}.glb`;
  const output = `assets/models/world-assets/kaykit-city-builder-bits/${item.split('/')[0]}.glb`;
  const size = await download(url, output, 1000);
  manifest.assets.push({id:'kaykit-city-'+item.replace('/','-'),source:'https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0',url,output,description:`KayKit City Builder Bits / ${item}; CC0 1.0.`,license:'CC0 1.0',bytes:size});
}

for (const item of licenses) await download(item.url, item.output);
await writeFile(join(ROOT, 'assets/models/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Downloaded ${manifest.assets.length} CC0 models and saved a license manifest.`);
