import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const OWNER_REPO='trebeljahr/quaternius-showcase';
const REF='main';
const ROOT=process.cwd();
const ROOT_OUT=join(ROOT,'public','assets','quaternius');
const SELECTED=[
  'modular_men/Casual.glb',
  'modular_dungeon_1/Arch.glb',
  'modular_dungeon_1/Arch_Door.glb',
  'modular_dungeon_1/Column.glb',
  'modular_dungeon_1/Column2.glb',
  'modular_dungeon_1/Decorative_Wall.glb',
  'modular_dungeon_1/Floor_BricksSeparate.glb',
  'modular_dungeon_1/Floor_BricksSeparate2.glb',
  'modular_dungeon_1/Stairs_Modular.glb',
  'modular_dungeon_1/Statue_Horse.glb',
  'modular_dungeon_1/Wall_Modular.glb',
  'modular_dungeon_pack/Column.glb',
  'modular_dungeon_pack/Column_Broken.glb',
  'modular_dungeon_pack/Column_Broken2.glb',
  'modular_dungeon_pack/WallRocks.glb',
  'modular_dungeon_pack/Stairs.glb',
  'modular_dungeon_pack/Rock1.glb',
  'modular_dungeon_pack/Rock3.glb',
  'real_time_strategy_pack/Temple_FirstAge_Level1.glb'
];
const HEADERS={'User-Agent':'SketchWorld-Mobile-Asset-Sync/0.1','Accept':'application/vnd.github+json'};

async function fetchBuffer(url,attempts=10){
  let lastError;
  for(let attempt=1;attempt<=attempts;attempt++){
    try{
      const response=await fetch(url,{headers:HEADERS,signal:AbortSignal.timeout(90000)});
      if(response.ok)return Buffer.from(await response.arrayBuffer());
      lastError=new Error('HTTP '+response.status+' for '+url);
      if(![408,425,429,500,502,503,504].includes(response.status))throw lastError;
    }catch(error){
      lastError=error;
      if(attempt===attempts)throw error;
    }
    if(attempt<attempts)await new Promise(resolve=>setTimeout(resolve,Math.min(30000,1000*2**(attempt-1))));
  }
  throw lastError||new Error('Asset download failed');
}

const tree=JSON.parse((await fetchBuffer('https://api.github.com/repos/'+OWNER_REPO+'/git/trees/'+REF+'?recursive=1')).toString('utf8'));
if(!Array.isArray(tree.tree)||tree.truncated)throw new Error('The selected asset index is incomplete.');
const available=new Map(tree.tree.filter(e=>e.type==='blob'&&e.path.startsWith('public/glb/')&&e.path.toLowerCase().endsWith('.glb')).map(e=>[e.path.slice('public/glb/'.length),e]));
const entries=SELECTED.map(path=>{
  const entry=available.get(path);
  if(!entry)throw new Error('Selected model missing: '+path);
  return {...entry,relative:path};
});
await rm(ROOT_OUT,{recursive:true,force:true});
await mkdir(ROOT_OUT,{recursive:true});
const manifest=new Array(entries.length);
let cursor=0;
let totalBytes=0;
const workers=Array.from({length:4},async()=>{
  while(true){
    const index=cursor++;
    if(index>=entries.length)return;
    const entry=entries[index];
    const url='https://raw.githubusercontent.com/'+OWNER_REPO+'/'+REF+'/'+entry.path;
    const data=await fetchBuffer(url);
    if(data.length<1000||(entry.size&&data.length!==entry.size))throw new Error('Invalid asset size for '+entry.path+': '+data.length);
    const output=join(ROOT_OUT,entry.relative);
    await mkdir(dirname(output),{recursive:true});
    await writeFile(output,data);
    manifest[index]={path:entry.relative,source:'https://github.com/'+OWNER_REPO+'/blob/'+REF+'/'+entry.path,license:'CC0-1.0',bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
    totalBytes+=data.length;
    console.log('Fetched '+(index+1)+'/'+entries.length+': '+entry.relative);
  }
});
await Promise.all(workers);
const license=await fetchBuffer('https://raw.githubusercontent.com/'+OWNER_REPO+'/'+REF+'/LICENSES.md');
await writeFile(join(ROOT_OUT,'MODEL-LICENSES.md'),license);
const report={
  project:'Sketch World',
  version:'0.1.0',
  sourceRepository:'https://github.com/'+OWNER_REPO,
  sourceLicenseInventory:'https://github.com/'+OWNER_REPO+'/blob/'+REF+'/LICENSES.md',
  license:'CC0-1.0',
  modelCount:manifest.length,
  totalBytes,
  totalMiB:Number((totalBytes/1048576).toFixed(2)),
  unusedAssetsExcluded:true,
  models:manifest
};
await writeFile(join(ROOT_OUT,'asset-manifest.json'),JSON.stringify(report,null,2)+'\n');
console.log('Selected monochrome world pack: '+manifest.length+' models, '+report.totalMiB+' MiB.');
