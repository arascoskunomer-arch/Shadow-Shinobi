import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createOpenWorld } from './openworld.js';

// Lightweight mobile-first 3D prototype. All character/environment geometry is generated locally.
const $ = (s) => document.querySelector(s);
const host = $('#view');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fcbea);
scene.fog = new THREE.Fog(0xb5ddec, 220, 980);
const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 3000);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
host.appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  window.__gameReady = false;
  window.__startupError = 'WebGL görüntü bağlamı kayboldu. Uygulamayı kapatıp yeniden aç.';
  if (window.showStartupError) window.showStartupError(window.__startupError);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  window.__startupError = 'WebGL bağlantısı geri geldi. Oyunu yeniden başlat.';
  if (window.showStartupError) window.showStartupError(window.__startupError);
});

scene.add(new THREE.HemisphereLight(0xe8f7ff, 0x617e52, 2.25));
const sun = new THREE.DirectionalLight(0xffefcf, 3.15);
sun.position.set(-13, 24, 9); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -24;
scene.add(sun);

const material = (color, roughness = .78, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const mats = {
  ground: material(0x83ad72), path: material(0xb69a6a), bark: material(0x684635), leaf: material(0x3b9858), leaf2: material(0x73bd69),
  black: material(0x111923), cloth: material(0x202d3a), dark: material(0x10151c), white: material(0xe8edf0),
  red: material(0xa4384d), steel: material(0x8399a8, .3, .5), trim: material(0xc9a66c, .42, .45),
  teal: material(0x4b9a9a, .38, .25), mask: material(0x111821),
  oni: material(0x674354), shade: material(0x343e58), archer: material(0x52664a), mystic: material(0x64518a)
};
// Locally bundled 2K PBR textures: albedo, normal and roughness maps.
const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
function makeFallbackTexture(key, suffix, colorSpace = false) {
  const size=128, canvas=document.createElement('canvas'); canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'); const image=ctx.createImageData(size,size);
  let seed=0; for(let i=0;i<key.length;i++) seed=(seed*31+key.charCodeAt(i))>>>0;
  const noise=(x,y)=>{let v=(x*374761393+y*668265263+seed*69069)>>>0;v=(v^(v>>>13))*1274126177;v^=v>>>16;return (v>>>0)/4294967295;};
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const n=noise(x,y)-.5, wave=Math.sin((key.includes('bark')?x:y)*.34+Math.sin(y*.08)*2);
    let pattern=n*22;
    if(key.includes('bark')) pattern+=wave*17;
    else if(key.includes('ground')||key.includes('moss')) pattern+=(noise(Math.floor(x/5),Math.floor(y/5))-.5)*34;
    else if(key.includes('cloth')) pattern+=((x+y)%7<2?12:-5);
    else if(key.includes('wood')) pattern+=Math.sin(y*.22+Math.sin(x*.05))*15;
    else if(key.includes('water')) pattern+=Math.sin(x*.11+y*.05)*16;
    else if(key.includes('stone')) pattern+=((Math.floor(x/12)+Math.floor(y/12))%2)*8;
    const p=(y*size+x)*4;
    if(suffix==='normal'){
      image.data[p]=Math.max(112,Math.min(144,128+pattern*.22));
      image.data[p+1]=Math.max(112,Math.min(144,128-pattern*.18));
      image.data[p+2]=250; image.data[p+3]=255;
    } else {
      const value=suffix==='roughness'?Math.max(105,Math.min(245,198+pattern*1.7)):Math.max(150,Math.min(255,218+pattern));
      image.data[p]=value; image.data[p+1]=Math.max(0,Math.min(255,value-(key.includes('moss')?3:0)));
      image.data[p+2]=Math.max(0,Math.min(255,value-(key.includes('water')?6:2))); image.data[p+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(canvas); texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  if(colorSpace) texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return texture;
}
function applyPBR(mat, key, repeat = 3) {
  const assign=(suffix,property,color=false)=>{
    const fallback=makeFallbackTexture(key,suffix,color); fallback.repeat.set(repeat,repeat); mat[property]=fallback;
    texLoader.load(`assets/textures/${key}_${suffix}.jpg`, t=>{
      t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(repeat,repeat);
      if(color) t.colorSpace=THREE.SRGBColorSpace;
      t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      mat[property]=t; mat.needsUpdate=true;
    }, undefined, ()=>{ /* Keep the generated fallback if the optional texture file is absent. */ });
  };
  assign('albedo','map',true); assign('normal','normalMap'); assign('roughness','roughnessMap'); mat.needsUpdate=true;
}
applyPBR(mats.ground, 'forest_ground', 180); applyPBR(mats.path, 'sand_path', 8);
applyPBR(mats.bark, 'cedar_bark', 2); applyPBR(mats.leaf, 'moss', 2); applyPBR(mats.leaf2, 'moss', 2);
applyPBR(mats.cloth, 'dark_cloth', 2); applyPBR(mats.dark, 'dark_cloth', 2); applyPBR(mats.black, 'dark_cloth', 2); applyPBR(mats.red, 'red_cloth', 2);
const woodMat = material(0x785039, .72), waterMat = material(0x315d68, .22, .18); applyPBR(woodMat, 'temple_wood', 2); applyPBR(waterMat, 'water', 3);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), mats.ground);
floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.09, 0); floor.receiveShadow = true; scene.add(floor);
const path = new THREE.Mesh(new THREE.PlaneGeometry(9, 310), mats.path);
path.rotation.x = -Math.PI / 2; path.position.set(0, -.015, 130); scene.add(path);

function mesh(geo, mat, parent, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function makeTree(x, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  mesh(new THREE.CylinderGeometry(.12 * scale, .23 * scale, 2.6 * scale, 8), mats.bark, g, 0, 1.3 * scale, 0);
  for (let i = 0; i < 4; i++) {
    const c = mesh(new THREE.ConeGeometry((1.35 - i * .17) * scale, 2.25 * scale, 8), i % 2 ? mats.leaf2 : mats.leaf, g, 0, (2.15 + i * .58) * scale, 0);
    c.rotation.y = (i % 2) * .3;
  }
  scene.add(g);
}
for (let i = 0; i < 62; i++) {
  const side = Math.random() < .5 ? -1 : 1;
  makeTree(side * (7.5 + Math.random() * 24), -24 + Math.random() * 105, .68 + Math.random() * .8);
}
function makeGate() {
  const g = new THREE.Group();
  for (const x of [-2.05, 2.05]) mesh(new THREE.BoxGeometry(.28, 4.5, .3), mats.red, g, x, 2.25, 0);
  mesh(new THREE.BoxGeometry(5.8, .32, .48), mats.red, g, 0, 4.25, 0);
  mesh(new THREE.BoxGeometry(4.8, .24, .38), mats.red, g, 0, 3.78, 0);
  g.position.z = 49; scene.add(g);
}
makeGate();
// More layered forest dressing: stones, low plants and distant ridge silhouettes.
const stoneMat = material(0x8b9991, .92), mossMat = material(0x78b76b, 1);
applyPBR(stoneMat, 'worn_stone', 2); applyPBR(mossMat, 'moss', 2);
for (let i = 0; i < 72; i++) {
  const side = Math.random() < .5 ? -1 : 1;
  const x = side * (5.2 + Math.random() * 18);
  const z = -18 + Math.random() * 108;
  const rock = mesh(new THREE.DodecahedronGeometry(.25 + Math.random() * .55, 0), stoneMat, scene, x, .12, z);
  rock.scale.y = .45 + Math.random() * .5;
  rock.rotation.set(Math.random(), Math.random() * 3, Math.random());
  if (i % 2 === 0) {
    const tuft = mesh(new THREE.ConeGeometry(.18 + Math.random() * .16, .5 + Math.random() * .45, 5), mossMat, scene, x + .35, .22, z + .2);
    tuft.rotation.z = (Math.random() - .5) * .5;
  }
}
// Subtle floating motes add depth without expensive post-processing.
const moteGeo = new THREE.BufferGeometry();
const motePositions = new Float32Array(180 * 3);
for (let i = 0; i < 180; i++) {
  motePositions[i * 3] = (Math.random() - .5) * 46;
  motePositions[i * 3 + 1] = .4 + Math.random() * 8;
  motePositions[i * 3 + 2] = -12 + Math.random() * 95;
}
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xd5d8b2, size: .055, transparent: true, opacity: .5, depthWrite: false }));
scene.add(motes);
function lantern(x, z) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(.045, .08, 1.5, 8), mats.bark, g, 0, .75, 0);
  mesh(new THREE.BoxGeometry(.58, .58, .58), mats.red, g, 0, 1.65, 0);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(.34, .36, .34), new THREE.MeshBasicMaterial({ color: 0xffcf86 }));
  glow.position.y = 1.65; g.add(glow);
  const light = new THREE.PointLight(0xffbd78, 1.1, 8); light.position.y = 1.65; g.add(light);
  g.position.set(x, 0, z); scene.add(g);
}
lantern(-5, 17); lantern(5, 38); lantern(-4, 64);
// Small shrine, stepping-stone bridge and a second landmark for exploration.
function shrine(x,z){const g=new THREE.Group();mesh(new THREE.BoxGeometry(3.8,.35,2.4),stoneMat,g,0,.18,0);mesh(new THREE.BoxGeometry(2.8,1.7,.28),woodMat,g,0,1.1,-.82);mesh(new THREE.ConeGeometry(2.1,.8,4),mats.red,g,0,2.25,-.82).rotation.y=Math.PI/4;mesh(new THREE.BoxGeometry(.55,.85,.18),mats.trim,g,0,.78,-.62);g.position.set(x,0,z);scene.add(g);}
shrine(-10,56); shrine(12,78);
const pond=mesh(new THREE.CircleGeometry(4.2,40),waterMat,scene,12,-.045,20); pond.rotation.x=-Math.PI/2;
waterMat.color.setHex(0x62b9ce);
for(let i=0;i<9;i++){const reed=mesh(new THREE.ConeGeometry(.08,.75,5),mossMat,scene,9+Math.random()*6,.35,18+Math.random()*4);reed.rotation.z=(Math.random()-.5)*.3;}
for(let i=0;i<12;i++){const stone=mesh(new THREE.BoxGeometry(1.15,.18,.72),stoneMat,scene,-3.2+(i%3)*2.5,.04,42+Math.floor(i/3)*1.5);stone.rotation.y=(Math.random()-.5)*.18;}
// Collectible spirit shards and shrine checkpoint positions.
const shards = [], collectedShards = new Set();
const shrinePoints = [new THREE.Vector3(-8,0,56), new THREE.Vector3(14,0,78)];
let checkpointIndex = -1, nearbyShrine = -1;
const shardMaterials = [
  new THREE.MeshStandardMaterial({color:0x8cecff,emissive:0x247da8,emissiveIntensity:1.2,metalness:.28,roughness:.22}),
  new THREE.MeshStandardMaterial({color:0xb8a0ff,emissive:0x6545b2,emissiveIntensity:1.1,metalness:.3,roughness:.2})
];
function makeSpiritShard(x,z,index){
  const group=new THREE.Group(); group.position.set(x,1.05,z);
  const crystal=mesh(new THREE.OctahedronGeometry(.34,1),shardMaterials[index%2],group,0,0,0,false); crystal.scale.set(.72,1.25,.72);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.018,5,20),new THREE.MeshBasicMaterial({color:index%2?0xc4aaff:0xa6ecff,transparent:true,opacity:.82})); ring.rotation.x=Math.PI/2; group.add(ring);
  const light=new THREE.PointLight(index%2?0x9f79ff:0x6edaff,.85,4); group.add(light);
  group.userData={baseY:1.05,crystal,ring,index}; scene.add(group); shards.push(group);
}
[[0,7],[2.5,19],[-2.5,36],[2.6,51],[-13,58],[10,77],[0,82],[9,43]].forEach((p,i)=>makeSpiritShard(p[0],p[1],i));

// Bright fantasy valley dressing: rounded hills, distant peaks, floating islets and flower patches.
const hillMat = material(0x78b875, 1), peakMat = material(0x91aeb3, 1), islandRock = material(0x827a70, 1);
for (const [x,z,sx,sy,sz] of [[-27,7,13,5,19],[29,27,15,6,22],[-25,63,14,6,18],[27,77,16,7,20]]) {
  const hill = mesh(new THREE.SphereGeometry(1,18,12), hillMat, scene, x, -1.6, z, false);
  hill.scale.set(sx, sy, sz);
}
for (let i=0;i<10;i++) {
  const x = (i%2 ? 1 : -1) * (42 + Math.random()*18), z = -6 + Math.random()*105;
  const peak = mesh(new THREE.ConeGeometry(5+Math.random()*5, 15+Math.random()*16, 7), peakMat, scene, x, 5, z, false);
  peak.rotation.z = (Math.random()-.5)*.14;
}
function floatingIslet(x,y,z,s) {
  const group = new THREE.Group(); group.position.set(x,y,z); group.scale.setScalar(s);
  const rock = mesh(new THREE.DodecahedronGeometry(2.5,1), islandRock, group, 0,0,0, false);
  rock.scale.set(1.35,.72,1.05);
  const turf = mesh(new THREE.SphereGeometry(1.65,16,10), hillMat, group, 0,.82,0, false);
  turf.scale.set(1.5,.3,1.18);
  for(let k=0;k<3;k++){
    const b = mesh(new THREE.SphereGeometry(.7,10,8), k%2?mats.leaf:mats.leaf2, group, (k-1)*.8,1.55,(k%2)*.45, false);
    b.scale.set(1,.8,1);
  }
  scene.add(group);
}
floatingIslet(-29,17,18,1.25); floatingIslet(31,21,52,1.45); floatingIslet(-35,25,79,.9);
const flowerMats = [material(0xffd56f,.55),material(0xff91b7,.55),material(0xd9d5ff,.55)];
for(let i=0;i<115;i++){
  const x = (Math.random()<.5?-1:1)*(6+Math.random()*19), z=-12+Math.random()*96;
  const stem = mesh(new THREE.CylinderGeometry(.018,.026,.24,5),mossMat,scene,x,.12,z,false);
  const petal = mesh(new THREE.SphereGeometry(.095,7,6),flowerMats[i%3],scene,x,.27,z,false);
  petal.scale.set(1,.55,1);
}


// A reusable articulated stylized humanoid rig made of small, mobile-friendly meshes.
function makeActor(role = 'player', kind = 'guard') {
  const root = new THREE.Group();
  const rig = new THREE.Group(); root.add(rig);
  const hairGroup = new THREE.Group(); root.add(hairGroup);
  const isPlayer = role === 'player';
  const palette = isPlayer ? { body: mats.black, cloth: mats.cloth, accent: mats.red, head: mats.white, eyes: mats.red } : {
    body: kind === 'oni' ? mats.oni : kind === 'shade' ? mats.shade : kind === 'mystic' ? mats.mystic : mats.archer,
    cloth: mats.dark, accent: kind === 'mystic' ? mats.teal : mats.trim,
    head: kind === 'oni' ? mats.oni : mats.mask, eyes: kind === 'mystic' ? mats.teal : mats.red
  };
  const bodyMaterial = palette.body.clone();
  const torso = mesh(new THREE.CapsuleGeometry(.34, .55, 5, 9), bodyMaterial, rig, 0, 1.35, 0);
  const chest = mesh(new THREE.BoxGeometry(.68, .42, .22), palette.cloth, rig, 0, 1.46, .19);
  chest.rotation.x = -.08;
  mesh(new THREE.BoxGeometry(.7, .08, .25), palette.accent, rig, 0, 1.67, .18);
  mesh(new THREE.SphereGeometry(.235, 16, 12), palette.head, rig, 0, 2.05, .02);
  // Face mask and luminous eyes, not a realistic human face.
  mesh(new THREE.BoxGeometry(.42, .19, .32), palette.cloth, rig, 0, 1.98, .235);
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(.038, 8, 8), palette.eyes, rig, s * .105, 2.08, .27);
    eye.scale.set(1.35, .65, .5);
  }
  // Hair / hood silhouette.
  if (isPlayer) {
    for (let i = 0; i < 7; i++) {
      const spike = mesh(new THREE.ConeGeometry(.105, .48 + (i % 3) * .08, 6), mats.white, hairGroup,
        (i - 3) * .09, 2.31 + (i % 2) * .04, -.12 - Math.abs(i - 3) * .025);
      spike.rotation.z = (i - 3) * -.16; spike.rotation.x = -.45;
    }
  } else {
    const hood = mesh(new THREE.SphereGeometry(.3, 12, 9), palette.body, rig, 0, 2.18, -.08);
    hood.scale.set(1.12, .66, 1.0);
    if (kind === 'oni') {
      for (const s of [-1, 1]) { const horn = mesh(new THREE.ConeGeometry(.1, .42, 7), mats.trim, rig, s * .19, 2.47, 0); horn.rotation.z = s * -.22; }
    }
    if (kind === 'mystic') {
      const crest = mesh(new THREE.TorusGeometry(.22, .045, 6, 16), mats.teal, rig, 0, 2.46, -.02); crest.rotation.x = .2;
    }
  }
  // Shoulder guards and belt details.
  for (const s of [-1, 1]) {
    const shoulder = mesh(new THREE.SphereGeometry(.19, 10, 8), palette.accent, rig, s * .43, 1.66, .02);
    shoulder.scale.set(1.2, .72, 1.0);
  }
  mesh(new THREE.BoxGeometry(.52, .1, .36), palette.accent, rig, 0, .98, .02);
  // Layered shinobi armor, flowing shoulder cape, headband and spirit ornaments.
  const armorMat = material(isPlayer ? 0x263d55 : 0x394556, .38, .42);
  const goldMat = material(0xe4bd70, .34, .58);
  const capeMat = new THREE.MeshStandardMaterial({ color: isPlayer ? 0xb52f4a : 0x30394d, roughness: .88, side: THREE.DoubleSide });
  const capeVertices = [];
  for(let row=0;row<=4;row++){
    const t=row/4, half=.28+t*.22;
    for(let col=0;col<=2;col++){
      const x=(col-1)*half, y=1.76-t*1.08, z=-.20-t*.28+Math.abs(col-1)*.04;
      capeVertices.push(x,y,z);
    }
  }
  const capeGeometry = new THREE.BufferGeometry();
  capeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(capeVertices,3));
  const capeIndices=[];
  for(let row=0;row<4;row++) for(let col=0;col<2;col++){
    const a=row*3+col,b=a+1,c=a+3,d=c+1; capeIndices.push(a,c,b,b,c,d);
  }
  capeGeometry.setIndex(capeIndices); capeGeometry.computeVertexNormals();
  const cape = mesh(capeGeometry,capeMat,rig,0,0,0,false);
  mesh(new THREE.SphereGeometry(.255,16,12),isPlayer?mats.white:palette.head,rig,0,2.18,-.035).scale.set(1.08,.78,1.05);
  const headband = mesh(new THREE.TorusGeometry(.238,.035,6,22),goldMat,rig,0,2.22,.015); headband.scale.set(1,.72,.72);
  const chestPlate = mesh(new THREE.SphereGeometry(.31,14,10),armorMat,rig,0,1.48,.245); chestPlate.scale.set(1.12,.74,.27);
  for(const side of [-1,1]){
    const ridge=mesh(new THREE.BoxGeometry(.12,.42,.07),goldMat,rig,side*.2,1.48,.30); ridge.rotation.z=side*.12;
    const bracer=mesh(new THREE.CylinderGeometry(.12,.145,.32,8),armorMat,rig,side*.48,1.27,.015); bracer.rotation.z=side*.12;
    const shin=mesh(new THREE.BoxGeometry(.22,.36,.12),armorMat,rig,side*.19,.40,.15); shin.rotation.x=-.08;
    const boot=mesh(new THREE.BoxGeometry(.31,.14,.47),mats.dark,rig,side*.19,.10,.13);
    boot.rotation.x=.04;
  }
  mesh(new THREE.BoxGeometry(.55,.11,.39),goldMat,rig,0,1.02,.03);
  const buckle=mesh(new THREE.OctahedronGeometry(.105,0),goldMat,rig,0,1.02,.25);
  const spiritCharm = mesh(new THREE.OctahedronGeometry(.13,1),new THREE.MeshStandardMaterial({color:0x8deaff,emissive:0x2879a8,emissiveIntensity:.8,metalness:.3,roughness:.2}),rig,0,1.04,.31);

  const arms = [], forearms = [], legs = [], knees = [], scarf = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .43, 1.65, .01); rig.add(arm);
    mesh(new THREE.CapsuleGeometry(.115, .36, 4, 7), palette.cloth, arm, 0, -.23, 0).rotation.z = side * -.08;
    const elbow = new THREE.Group(); elbow.position.y = -.43; arm.add(elbow);
    mesh(new THREE.CapsuleGeometry(.09, .33, 4, 7), palette.body, elbow, 0, -.19, 0);
    mesh(new THREE.SphereGeometry(.105, 8, 8), palette.accent, elbow, 0, -.38, .02);
    arms.push(arm); forearms.push(elbow);
    const leg = new THREE.Group(); leg.position.set(side * .19, .82, 0); rig.add(leg);
    mesh(new THREE.CapsuleGeometry(.14, .35, 4, 7), palette.body, leg, 0, -.23, 0);
    const knee = new THREE.Group(); knee.position.y = -.45; leg.add(knee);
    mesh(new THREE.CapsuleGeometry(.105, .3, 4, 7), palette.cloth, knee, 0, -.18, .025);
    mesh(new THREE.BoxGeometry(.26, .13, .42), mats.dark, knee, 0, -.39, .12);
    legs.push(leg); knees.push(knee);
  }
  // Two short cloth tails react to movement.
  for (const s of [-1, 1]) {
    const tail = mesh(new THREE.ConeGeometry(.12, .72, 5), palette.accent, rig, s * .2, 1.24, -.34);
    tail.rotation.x = -1.1; tail.rotation.z = s * -.12; scarf.push(tail);
  }
  // Left-palm energy focus replaces a physical weapon; it brightens during casting.
  const orb = new THREE.Group(); orb.position.set(-.02, -.42, .16); arms[0].add(orb);
  // A detailed, curved fantasy katana: one subdivided blade mesh plus a fitted guard and wrapped grip.
  const sword = new THREE.Group();
  sword.position.set(.015, -.49, .08); sword.rotation.set(-.18, 0, -.24); arms[1].add(sword);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-.055, 0); bladeShape.quadraticCurveTo(-.12, .48, -.015, 1.22);
  bladeShape.quadraticCurveTo(.055, 1.34, .12, 1.24);
  bladeShape.quadraticCurveTo(.07, .48, .055, 0); bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {depth:.045, bevelEnabled:true, bevelSegments:5, steps:64, bevelSize:.018, bevelThickness:.016, curveSegments:32});
  const bladeMat = new THREE.MeshStandardMaterial({color:0xd6e3e8,metalness:.88,roughness:.2});
  const blade = mesh(bladeGeo, bladeMat, sword, 0, 0, 0, true);
  const edge = mesh(new THREE.BoxGeometry(.018,1.12,.012), new THREE.MeshStandardMaterial({color:0xffffff,metalness:.95,roughness:.12}), sword, -.025,.61,.052,false);
  const guard = mesh(new THREE.TorusGeometry(.17,.035,12,40), goldMat, sword, 0, -.02,.02);
  guard.rotation.x=Math.PI/2; guard.scale.set(1,.72,1);
  const grip = mesh(new THREE.CylinderGeometry(.065,.075,.43,16), mats.dark, sword, 0,-.25,0);
  grip.rotation.x=.08;
  for(let n=0;n<7;n++){const wrap=mesh(new THREE.TorusGeometry(.071,.012,6,18),goldMat,sword,0,-.42+n*.052,.005);wrap.rotation.x=Math.PI/2;}
  const pommel=mesh(new THREE.SphereGeometry(.09,16,12),goldMat,sword,0,-.49,0);
  sword.visible=isPlayer;
  orb.visible=!isPlayer;
  const core = new THREE.Mesh(new THREE.SphereGeometry(.105, 12, 10), new THREE.MeshBasicMaterial({ color: isPlayer ? 0x83d7ff : 0xb58bff })); orb.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.17, .018, 6, 18), new THREE.MeshBasicMaterial({ color: isPlayer ? 0x95dfff : 0xc1a0ff })); halo.rotation.x = .5; orb.add(halo);
  const glow = new THREE.PointLight(isPlayer ? 0x58bfff : 0x9a77ff, .65, 2.8); orb.add(glow);

  const hp = isPlayer ? 100 : (kind === 'oni' ? 190 : kind === 'mystic' ? 95 : 75);
  const barGroup = new THREE.Group();
  const bg = mesh(new THREE.PlaneGeometry(1.05, .12), new THREE.MeshBasicMaterial({ color: 0x11151b, side: THREE.DoubleSide, depthTest: false }), barGroup, 0, 0, 0, false);
  const fill = mesh(new THREE.PlaneGeometry(1, .075), new THREE.MeshBasicMaterial({ color: isPlayer ? 0x5cc3ff : 0xe45269, side: THREE.DoubleSide, depthTest: false }), barGroup, 0, 0, .008, false);
  fill.position.x = -.5;
  if (!isPlayer) { barGroup.position.set(0, 2.92, 0); barGroup.renderOrder = 20; root.add(barGroup); }
  root.userData = {
    rig, hairGroup, torso, arms, forearms, legs, knees, scarf, orb, sword, blade, core, halo, glow, cape, chestPlate, spiritCharm, isPlayer, kind,
    hp, maxHp: hp, barGroup, fill, walk: Math.random() * 3, cast: 0, hit: 0, knock: new THREE.Vector3(),
    dead: false, death: 0, respawn: 0, spawnPosition: new THREE.Vector3(), leap: 0, wave: 0, aiClock: Math.random() * 1.4, strafe: Math.random() < .5 ? -1 : 1
  };
  return root;
}

const player = makeActor('player'); scene.add(player);
player.position.set(0, 0, 0);
const enemies = [];
let openWorld = null;
const glbCache = new Map();
function fetchGLB(path) {
  if (!glbCache.has(path)) glbCache.set(path, new Promise((resolve, reject) => gltfLoader.load(path, resolve, undefined, reject)));
  return glbCache.get(path);
}
function addRiggedModel(actor, path, targetHeight = 2.7, yawOffset = 0) {
  fetchGLB(path).then(gltf => {
    const model = cloneSkeleton(gltf.scene);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    const scale = targetHeight / Math.max(.001, size.y);
    model.scale.setScalar(scale); model.position.y = -box.min.y * scale; model.rotation.y = yawOffset;
    actor.add(model); actor.userData.rig.visible = false;
    const mixer = new THREE.AnimationMixer(model), clips = gltf.animations || [];
    const clip = part => clips.find(c => c.name.toLowerCase().includes(part));
    const idle = clip('idle') || clip('stand') || clips[0];
    const run = clip('run') || clip('walk') || idle;
    const attack = clip('attack') || clip('hurt') || run;
    const actions = {idle: idle ? mixer.clipAction(idle) : null, run: run ? mixer.clipAction(run) : null, attack: attack ? mixer.clipAction(attack) : null};
    const initial = actions.idle || actions.run; if (initial) initial.play();
    actor.userData.modelMixer = mixer; actor.userData.modelActions = actions; actor.userData.modelAction = initial;
    actor.userData.modelReady = true;
  }).catch(error => console.warn('GLB load fallback:', path, error));
}
function addNatureModels(path, count, targetHeight) {
  fetchGLB(path).then(gltf => {
    const source = gltf.scene, bounds = new THREE.Box3().setFromObject(source);
    const scale = targetHeight / Math.max(.001, bounds.getSize(new THREE.Vector3()).y);
    source.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    for (let n = 0; n < count; n++) {
      const clone = source.clone(true);
      clone.scale.setScalar(scale * (.78 + Math.random() * .48));
      clone.position.set((Math.random() < .5 ? -1 : 1) * (7 + Math.random() * 22), -bounds.min.y * scale, -25 + Math.random() * 285);
      clone.rotation.y = Math.random() * Math.PI * 2; scene.add(clone);
    }
  }).catch(error => console.warn('Nature GLB fallback:', path, error));
}
let boarAssigned = false;
function addEnemy(kind, x, z) {
  const e = makeActor('enemy', kind);
  e.position.set(x, 0, z); e.userData.spawnPosition.set(x, 0, z);
  scene.add(e); enemies.push(e);
  if (kind === 'guard' && !boarAssigned) {
    addRiggedModel(e, 'assets/models/creatures/war-boar.glb', 1.65); boarAssigned = true;
  } else if (kind === 'oni') addRiggedModel(e, 'assets/models/creatures/orc-cook.glb', 2.8);
  else addRiggedModel(e, 'assets/models/characters/char-02.glb', 2.65);
  return e;
}
addEnemy('guard', -3, 10); addEnemy('shade', 3.8, 16); addEnemy('archer', -5.5, 23); addEnemy('oni', 5.2, 31); addEnemy('mystic', 1.3, 27); addEnemy('oni', 0, 69);
// The primary character and enemy models are attached in addEnemy; licensed nature GLBs dress every zone.
addRiggedModel(player, 'assets/models/characters/char-02.glb', 2.65);
addNatureModels('assets/models/environment/pine-tree.glb', 14, 7.2);
addNatureModels('assets/models/environment/old-oak-tree.glb', 10, 8.0);
addNatureModels('assets/models/environment/green-grass-clump.glb', 18, .8);
// The former chapter-one guardian is now an ordinary roaming enemy; world bosses live in the overworld. 
enemies[5].userData.maxHp = enemies[5].userData.hp = 420;
enemies[5].userData.boss = false; enemies[5].userData.respawn = 999999; enemies[5].scale.setScalar(1.2);

let yaw = 0, pitch = .17, moveX = 0, moveY = 0;
let attackCd = 0, swordCd = 0, dodgeCd = 0, waveCd = 0, health = 100, maxHealth = 100, xp = 0, level = 1, points = 0, kills = 0;
let playerMoveSpeed = 4.7, xpMultiplier = 1;
let normalDefeats = 0, bossUnlocked = false, campaignComplete = false;
let campaignChapter = 1, missionKills = 0, missionTarget = 5, restoreCampaignOnLoad = false;
const chapterStories = [
  {name:'Gölge Ormanı', intro:'Sisli ormanın muhafızları kadim mührü koruyor. Beş muhafızı bul ve ardından bölüm bekçisiyle yüzleş.', color:0x9bd9f4, fog:0xb5ddec},
  {name:'Batık Tapınak', intro:'Ormanın ardındaki su tapınağı çökmeye başladı. Yedi yozlaşmış nöbetçiyi bul; tapınağın bekçisi seni bekliyor.', color:0x76c8cf, fog:0x719ca6},
  {name:'Kızıl Sonbahar Geçidi', intro:'Kızıl yaprakların altında eski bir geçit açıldı. Sekiz gölge avcısını yen ve geçidin efendisini durdur.', color:0xe2a07e, fog:0x9b766b},
  {name:'Ayışığı Yaylası', intro:'Yaylanın ruh ışıkları sönüyor. On karanlık yaratığı alt ederek ay mührünü koru.', color:0x9eaddf, fog:0x68769a},
  {name:'Gökyüzü Kalesi', intro:'Son kale bulutların üzerinde yükseliyor. On iki muhafızı aş ve Gölge Hükümdarı ile yüzleş.', color:0x9e8acb, fog:0x51466d}
];
let pulseDamage = 44, pulseCooldownBonus = 0;
function saveProgress(){
  try { localStorage.setItem('shadow-shinobi-save', JSON.stringify({version:2,level,xp,points,kills,playerMoveSpeed,xpMultiplier,normalDefeats,bossUnlocked,campaignComplete,campaignChapter,missionKills,missionTarget,maxHealth,pulseDamage,pulseCooldownBonus,collectedShards:[...collectedShards],checkpointIndex})); } catch(_) {}
}
try {
  const save = JSON.parse(localStorage.getItem('shadow-shinobi-save') || 'null');
  if (save) {
    level=Math.max(1,save.level||1); xp=save.xp||0; points=save.points||0; kills=save.kills||0; playerMoveSpeed=save.playerMoveSpeed||4.7; xpMultiplier=save.xpMultiplier||1;
    maxHealth=save.maxHealth||100+(level-1)*8; pulseDamage=save.pulseDamage||44; pulseCooldownBonus=save.pulseCooldownBonus||0;
    health=maxHealth;
    for(const n of save.collectedShards||[]){const i=Number(n);if(Number.isInteger(i)&&shards[i]){collectedShards.add(i);shards[i].visible=false;}}
    checkpointIndex=Number.isInteger(save.checkpointIndex)?save.checkpointIndex:-1;
    if(shrinePoints[checkpointIndex]) player.position.copy(shrinePoints[checkpointIndex]);
    if(save.version===2){
      campaignChapter=THREE.MathUtils.clamp(save.campaignChapter||1,1,5);
      missionKills=save.missionKills||0; missionTarget=save.missionTarget||[5,7,8,10,12][campaignChapter-1];
      normalDefeats=missionKills; bossUnlocked=!!save.bossUnlocked; campaignComplete=!!save.campaignComplete; restoreCampaignOnLoad=true;
    } else {
      campaignChapter=1; missionKills=0; missionTarget=5; normalDefeats=0; bossUnlocked=false; campaignComplete=false;
    }
  }
} catch(_) {}
// Legacy chapter saves are kept for XP and level, but no longer force the old five-stage loop.
restoreCampaignOnLoad=false;
campaignComplete=false;
bossUnlocked=false;
if (bossUnlocked && enemies[5].userData.lockShield) enemies[5].userData.lockShield.visible=false;
if (campaignComplete) { enemies[5].userData.dead=true; enemies[5].userData.respawn=999999; enemies[5].visible=false; enemies[5].userData.barGroup.visible=false; }

let lastFacing = new THREE.Vector3(0, 0, 1);
const projectiles = [], waveEffects = [];
const clock = new THREE.Clock();
function swordStrike(){
  if(swordCd>0 || campaignComplete) return;
  swordCd=.48; player.userData.swordSwing=.34; sfx('sword');
  const forward=lastFacing.clone().normalize(); let struck=0;
  for(const e of enemies){const u=e.userData;if(u.dead||(u.boss&&!bossUnlocked))continue;
    const offset=e.position.clone().sub(player.position);offset.y=0;const d=offset.length();
    if(d>3.15||d<.01||offset.normalize().dot(forward)<.12)continue;
    hitEnemy(e,u.boss?58:76,forward);struck++;
  }
  const bladeFx=new THREE.Mesh(new THREE.TorusGeometry(1.65,.055,8,48,Math.PI*1.15),new THREE.MeshBasicMaterial({color:0xe4f4ff,transparent:true,opacity:.88,depthWrite:false}));
  bladeFx.rotation.x=Math.PI/2;bladeFx.rotation.y=player.rotation.y-.55;bladeFx.position.copy(player.position).add(new THREE.Vector3(0,1.15,0));scene.add(bladeFx);waveEffects.push({mesh:bladeFx,life:.22});
  toast(struck?`Kılıç darbesi · ${struck} hedef`:'Kılıç savuruşu');
}
function spiritWave(){
  if(waveCd>0 || campaignComplete) return;
  waveCd=.82; player.userData.wave=.36; sfx('wave'); voiceMurmur('wowo');
  const forward=lastFacing.clone().normalize();
  let struck=0;
  for(const e of enemies){
    const u=e.userData; if(u.dead || (u.boss && !bossUnlocked)) continue;
    const offset=e.position.clone().sub(player.position); offset.y=0;
    const distance=offset.length(); if(distance>3.25 || distance<.01) continue;
    if(offset.normalize().dot(forward)<.18) continue;
    hitEnemy(e,u.boss?30:42,forward); struck++;
  }
  const arc=new THREE.Mesh(new THREE.TorusGeometry(1.22,.07,7,28,Math.PI*1.35), new THREE.MeshBasicMaterial({color:0x91eaff,transparent:true,opacity:.9,depthWrite:false}));
  arc.rotation.x=Math.PI/2; arc.rotation.y=player.rotation.y-.68;
  arc.position.copy(player.position).add(new THREE.Vector3(0,1.28,0)); scene.add(arc);
  waveEffects.push({mesh:arc,life:.3});
  toast(struck ? ('Ruh dalgası · '+struck+' hedef') : 'Ruh enerjisi yayıldı');
}
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 1250); }
function hud() {
  $('#hpbar').style.width = `${Math.max(0, health / maxHealth * 100)}%`;
  $('#hptext').textContent = `${Math.ceil(health)}/${maxHealth}`;
  $('#level').textContent = `SEV ${level}`;
  $('#xpbar').style.width = `${xp}%`;
  const places=openWorld?.places||[];
  let closest=null,closestDistance=Infinity;
  for(const place of places){const d=Math.hypot(player.position.x-place.x,player.position.z-place.z);if(d<closestDistance){closest=place;closestDistance=d;}}
  const location=closest&&closestDistance<85?closest.name:'Keşif Yolları';
  $('#quest').textContent = `AÇIK DÜNYA · ${location} · Şehirlerde görev al, haritayı keşfet`;
}
function gainXP(amount) {
  xp += amount * xpMultiplier;
  while (xp >= 100) { xp -= 100; level++; points++; maxHealth += 8; health = maxHealth; toast('Seviye atladın · +1 yetenek puanı'); }
  saveProgress(); hud(); renderSkills();
}
function updateEnemyBar(e) {
  const u = e.userData;
  const ratio = THREE.MathUtils.clamp(u.hp / u.maxHp, 0, 1);
  u.fill.scale.x = ratio;
  u.fill.position.x = -.5 + (ratio * .5);
  u.barGroup.visible = !u.dead;
}
function nearestTarget(maxDistance = 18, arc = .38) {
  const f = lastFacing.clone().normalize();
  let best = null, score = Infinity;
  for (const e of enemies) {
    const u = e.userData; if (u.dead || u.hp <= 0 || (u.boss && !bossUnlocked)) continue;
    const d = player.position.distanceTo(e.position); if (d > maxDistance) continue;
    const to = e.position.clone().sub(player.position); to.y = 0;
    const dot = to.normalize().dot(f);
    if (dot < arc) continue;
    const candidate = d + (1 - dot) * 2.2;
    if (candidate < score) { score = candidate; best = e; }
  }
  return best;
}
function castPulse() {
  if (attackCd > 0) return;
  attackCd = Math.max(.28, .58 - pulseCooldownBonus); player.userData.cast = .48;
  sfx('cast'); voiceMurmur('vawa');
  const target = nearestTarget(19, -.12);
  const origin = player.position.clone().add(new THREE.Vector3(0, 1.45, 0));
  let direction = lastFacing.clone();
  if (target) direction = target.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 1), new THREE.MeshBasicMaterial({ color: 0x8ddcff }));
  core.position.copy(origin).add(direction.clone().multiplyScalar(.55)); scene.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.27, .025, 6, 18), new THREE.MeshBasicMaterial({ color: 0xd4f2ff }));
  ring.position.copy(core.position); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction); scene.add(ring);
  projectiles.push({ core, ring, dir: direction, life: 1.35, target, power: pulseDamage });
  toast(target ? 'Enerji odağı hedefe yöneldi' : 'Enerji atımı');
}
function hitEnemy(e, amount, direction) {
  const u = e.userData; if (u.dead || (u.boss && !bossUnlocked)) return;
  u.hp = Math.max(0, u.hp - amount); u.hit = .24;
  u.knock.add(direction.clone().setY(0).normalize().multiplyScalar(u.kind === 'oni' ? .5 : .85));
  updateEnemyBar(e);
  if (u.hp <= 0) {
    u.dead = true; u.death = .72; u.respawn = 999999; u.barGroup.visible = false;
    sfx('defeat'); voiceMurmur('wowo'); kills++;
    openWorld?.onEnemyDefeated(e);
    if (u.boss && u.chapterGuardian) completeChapter();
    else if (!u.miniBoss) {
      toast('Düşman yenildi · keşfe devam et');
      saveProgress(); hud();
    }
    gainXP(u.miniBoss ? 240 : u.kind === 'oni' ? 55 : 30);
  } else { sfx('hit'); toast(`İsabet · ${Math.round(amount)} hasar`); }
}
function startChapter(chapter) {
  for (const old of enemies) {
    old.userData.dead=true; old.userData.respawn=999999; old.userData.barGroup.visible=false; old.visible=false;
  }
  campaignChapter=chapter; missionKills=0; normalDefeats=0;
  missionTarget=[5,7,8,10,12][chapter-1]; bossUnlocked=false; campaignComplete=false;
  const zone=(chapter-1)*54, story=chapterStories[chapter-1];
  player.position.set(0,0,zone+2); lastFacing.set(0,0,1);
  scene.background.setHex(story.color); scene.fog.color.setHex(story.fog);
  const formations=[
    ['guard','shade','archer','guard','mystic','shade','guard','archer','oni','guard','shade','mystic'],
    ['shade','archer','mystic','oni','guard','shade','archer','mystic','guard','oni','shade','archer'],
    ['oni','shade','archer','mystic','guard','oni','shade','archer','mystic','guard','shade','oni'],
    ['mystic','archer','shade','oni','mystic','guard','archer','shade','oni','mystic','guard','archer'],
    ['oni','mystic','shade','archer','oni','guard','mystic','shade','archer','oni','guard','mystic']
  ][chapter-1];
  for(let i=0;i<missionTarget;i++){
    const angle=(i/missionTarget)*Math.PI*2, radius=8+(i%3)*2;
    addEnemy(formations[i%formations.length],Math.sin(angle)*radius,zone+14+Math.cos(angle)*radius);
  }
  const boss=addEnemy('oni',0,zone+31);
  boss.userData.boss=true; boss.userData.chapter=chapter;
  boss.userData.maxHp=boss.userData.hp=420+chapter*180; boss.scale.setScalar(1.35+chapter*.10);
  const shield=new THREE.Mesh(new THREE.SphereGeometry(1.9,24,18),new THREE.MeshBasicMaterial({color:0x71bfff,wireframe:true,transparent:true,opacity:.2,depthWrite:false}));
  shield.position.set(0,1.5,0); boss.add(shield); boss.userData.lockShield=shield;
  toast(`BÖLÜM ${chapter}: ${story.name}`);
  $('#detail').textContent=story.intro;
  saveProgress(); hud();
}
function completeChapter() {
  if(campaignChapter>=chapterStories.length){
    campaignComplete=true;
    for(const other of enemies){other.userData.dead=true;other.userData.respawn=999999;other.userData.barGroup.visible=false;other.visible=false;}
    toast('ANA HİKÂYE TAMAMLANDI · GÖLGE MÜHRÜ KIRILDI');
    $('#detail').textContent='Gölge Shinobi yolculuğunun son mührü de kapandı. Açık dünyada keşif devam ediyor.';
    saveProgress(); hud(); return;
  }
  toast(`BÖLÜM ${campaignChapter} TAMAMLANDI · YENİ BÖLGE AÇILIYOR`);
  startChapter(campaignChapter+1);
}
if (restoreCampaignOnLoad) {
  if (campaignComplete) {
    for (const e of enemies) { e.userData.dead=true; e.userData.respawn=999999; e.userData.barGroup.visible=false; e.visible=false; }
  } else {
    const savedKills=missionKills, savedBossUnlocked=bossUnlocked;
    startChapter(campaignChapter);
    missionKills=Math.min(savedKills,missionTarget); normalDefeats=missionKills;
    bossUnlocked=savedBossUnlocked;
    const activeBoss=enemies.find(e=>e.userData.boss&&e.userData.chapter===campaignChapter);
    if (bossUnlocked && activeBoss?.userData.lockShield) activeBoss.userData.lockShield.visible=false;
    saveProgress(); hud();
  }
}
openWorld = createOpenWorld({
  THREE, scene, player, fetchGLB, addEnemy, toast, gainXP, saveProgress,
  applyHairStyle(style,color) {
    const hair=player.userData.hairGroup;if(!hair)return;
    const scales=[1,1.16,.82,1.3];hair.scale.set(scales[(style||0)%scales.length],1,scales[(style||0)%scales.length]);
    hair.traverse(o=>{if(o.isMesh&&o.material?.color)o.material.color.setHex(color||0xe2bd8b);});
  },
  applyOutfitColor(color) {
    if(player.userData.cape?.material?.color)player.userData.cape.material.color.setHex(color);
    if(player.userData.chestPlate?.material?.color)player.userData.chestPlate.material.color.setHex(color);
  },
  heal(amount) { health = Math.min(maxHealth, health + amount); hud(); },
  damagePlayer(amount) {
    health = Math.max(0, health - amount); sfx('hurt');
    if (health <= 0) {
      health = maxHealth;
      if (checkpointIndex >= 0 && shrinePoints[checkpointIndex]) player.position.copy(shrinePoints[checkpointIndex]);
      else player.position.set(0, 0, 0);
      toast('Dinlendin · son kayıt noktasında yeniden başladın');
    }
    hud();
  }
});
if (checkpointIndex < 0) {
  // New and legacy saves enter the actual overworld at the capital plaza.
  player.position.set(-155,0,-150);
  lastFacing.set(0,0,1);
}
function leap() {
  if (dodgeCd > 0) return;
  dodgeCd = 1.0; player.userData.leap = .38;
  sfx('dodge'); voiceMurmur('hyaa');
  const dir = lastFacing.clone().normalize(); player.position.addScaledVector(dir, 1.65);
  toast('Hızlı sıçrama');
}
function updateActor(actor, dt, moving) {
  const u = actor.userData;
  if (u.modelMixer) {
    const desired = moving ? u.modelActions.run : u.modelActions.idle;
    if (desired && desired !== u.modelAction) { desired.reset().play(); if (u.modelAction) u.modelAction.crossFadeTo(desired, .18, false); u.modelAction = desired; }
    u.modelMixer.update(dt);
  }
  u.walk += dt * (moving ? 10 : 2.3);
  const swing = moving ? 1 : .08;
  const gait = Math.sin(u.walk);
  u.legs[0].rotation.x = gait * .72 * swing;
  u.legs[1].rotation.x = -gait * .72 * swing;
  u.knees[0].rotation.x = Math.max(0, -gait) * .75 * swing;
  u.knees[1].rotation.x = Math.max(0, gait) * .75 * swing;
  u.arms[0].rotation.x = -gait * .42 * swing;
  u.arms[1].rotation.x = gait * .42 * swing;
  u.forearms[0].rotation.x = -.12 + Math.max(0, gait) * .2 * swing;
  u.forearms[1].rotation.x = -.12 + Math.max(0, -gait) * .2 * swing;
  u.rig.position.y = moving ? Math.abs(Math.sin(u.walk * 2)) * .055 : Math.sin(u.walk) * .012;
  u.torso.rotation.z = THREE.MathUtils.damp(u.torso.rotation.z, moving ? -gait * .035 : 0, 8, dt);
  u.scarf.forEach((t, i) => { t.rotation.z = (i ? 1 : -1) * (.08 + gait * .12 * swing); t.rotation.x = -1.1 - gait * .1 * swing; });
  u.cape.rotation.x = -.08 - Math.abs(gait)*.12*swing; u.cape.rotation.z = Math.sin(u.walk*.7)*.045;
  u.swordSwing=Math.max(0,u.swordSwing||0); if(u.swordSwing>0){const p=1-u.swordSwing/.34;u.arms[1].rotation.x=-1.35*Math.sin(p*Math.PI);u.arms[1].rotation.z=.25*Math.sin(p*Math.PI);u.sword.rotation.z=-.95*Math.sin(p*Math.PI);u.sword.rotation.x=-.18-.35*Math.sin(p*Math.PI);}else{u.sword.rotation.z=THREE.MathUtils.damp(u.sword.rotation.z,0,12,dt);u.sword.rotation.x=THREE.MathUtils.damp(u.sword.rotation.x,-.18,12,dt);}
  u.cast = Math.max(0, u.cast - dt); u.wave = Math.max(0, (u.wave || 0) - dt);
  if(u.wave>0){ const p=1-u.wave/.36; const wave=Math.sin(p*Math.PI); u.arms[1].rotation.x=-.75*wave; u.arms[1].rotation.z=.32*wave; u.rig.rotation.y=-.18*wave; u.spiritCharm.rotation.y+=dt*4; }
  if (u.cast > 0) {
    const p = 1 - u.cast / .48;
    const wave = Math.sin(p * Math.PI);
    u.arms[0].rotation.x = -1.05 * wave;
    u.arms[0].rotation.z = .62 * wave;
    u.forearms[0].rotation.x = -1.15 * wave;
    u.rig.rotation.y = .22 * wave;
    u.core.scale.setScalar(1 + wave * 1.4);
    u.glow.intensity = 1.2 + wave * 2.8;
  } else { u.rig.rotation.y = THREE.MathUtils.damp(u.rig.rotation.y, 0, 10, dt); u.core.scale.setScalar(1); u.glow.intensity = .65; }
  u.hit = Math.max(0, u.hit - dt);
  u.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
  actor.position.addScaledVector(u.knock, dt * 5);
  if (u.dead) {
    u.death = Math.max(0, u.death - dt);
    actor.scale.setScalar(Math.max(.001, u.death / .72));
    if (u.death <= 0) actor.visible = false;
    u.respawn = Math.max(0, u.respawn - dt);
    if (u.respawn <= 0 && !campaignComplete) {
      actor.position.copy(u.spawnPosition);
      actor.scale.setScalar(1);
      actor.visible = true;
      u.hp = u.maxHp;
      u.dead = false;
      u.death = 0;
      u.hit = 0;
      u.knock.set(0, 0, 0);
      u.barGroup.visible = true;
      updateEnemyBar(actor);
    }
  } else if (u.hit > 0) {
    u.rig.position.x = Math.sin(u.hit * 38) * .045;
    u.rig.rotation.z = -.16;
    u.torso.material.emissive = new THREE.Color(0x7d1727);
    u.torso.material.emissiveIntensity = .55;
  } else {
    u.rig.position.x = THREE.MathUtils.damp(u.rig.position.x, 0, 12, dt);
    u.rig.rotation.z = THREE.MathUtils.damp(u.rig.rotation.z, 0, 10, dt);
    u.torso.material.emissiveIntensity = 0;
  }
}
function update(dt) {
  const moteAttr = moteGeo.attributes.position;
  for (let i = 0; i < moteAttr.count; i++) {
    const y = moteAttr.getY(i) + dt * (.12 + (i % 5) * .025);
    moteAttr.setY(i, y > 9 ? .4 : y);
  }
  moteAttr.needsUpdate = true;
  for(let i=0;i<shards.length;i++){const shard=shards[i];if(collectedShards.has(i))continue;shard.rotation.y+=dt*.9;shard.position.y=shard.userData.baseY+Math.sin(clock.elapsedTime*2.1+i)*.13;const dx=player.position.x-shard.position.x,dz=player.position.z-shard.position.z;if(dx*dx+dz*dz<2.55){collectedShards.add(i);shard.visible=false;health=Math.min(maxHealth,health+12);sfx('shard');voiceMurmur('wowo');gainXP(18);toast('Ruh kristali toplandı · +can ve deneyim');saveProgress();}}
  nearbyShrine=-1; for(let i=0;i<shrinePoints.length;i++){const dx=player.position.x-shrinePoints[i].x,dz=player.position.z-shrinePoints[i].z;if(dx*dx+dz*dz<18){nearbyShrine=i;break;}}
  const shrineButton=$('#shrine-action'); if(shrineButton) shrineButton.classList.toggle('show',nearbyShrine>=0);
  attackCd = Math.max(0, attackCd - dt); swordCd=Math.max(0,swordCd-dt); dodgeCd = Math.max(0, dodgeCd - dt); waveCd = Math.max(0, waveCd - dt);
  const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  // Camera is behind the character: this basis makes joystick-right move screen-right.
  const screenRight = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = screenRight.multiplyScalar(moveX).add(forward.clone().multiplyScalar(moveY));
  const moving = move.lengthSq() > .015;
  const driving = openWorld?.updateVehicleMotion(dt, moveX, moveY) || false;
  if (moving && !driving) {
    move.normalize(); lastFacing.copy(move);
    player.position.addScaledVector(move, playerMoveSpeed * dt);
    player.rotation.y = Math.atan2(move.x, move.z);
  }
  if (driving) {
    const vehicleYaw=openWorld?.getVehicleYaw?.();
    if(Number.isFinite(vehicleYaw)){yaw=vehicleYaw;lastFacing.set(Math.sin(yaw),0,Math.cos(yaw));}
  }
  const inDungeon = openWorld?.isInsideDungeon() || false;
  const room = inDungeon ? openWorld.getCurrentRoom() : null;
  player.position.x = inDungeon ? THREE.MathUtils.clamp(player.position.x, room.x - 31, room.x + 31) : THREE.MathUtils.clamp(player.position.x, -1320, 1320);
  player.position.z = inDungeon ? THREE.MathUtils.clamp(player.position.z, room.z - 28, room.z + 28) : THREE.MathUtils.clamp(player.position.z, -1320, 1320);
  player.userData.leap = Math.max(0, (player.userData.leap || 0) - dt);
  player.position.y = player.userData.leap > 0 ? Math.sin((1 - player.userData.leap / .38) * Math.PI) * .42 : 0;

  for (const e of enemies) {
    const u = e.userData; if (u.dead) { updateActor(e, dt, false); continue; }
    if (u.miniBoss && openWorld) { const movingBoss = openWorld.updateBoss(e, dt); updateEnemyBar(e); updateActor(e, dt, movingBoss); u.barGroup.quaternion.copy(camera.quaternion); continue; }
    if(u.boss && !bossUnlocked){ u.lockShield.rotation.y+=dt*.35; updateActor(e,dt,false); continue; }
    const toPlayer = player.position.clone().sub(e.position); toPlayer.y = 0;
    const d = toPlayer.length();
    if (d > 42) { updateActor(e,dt,false); updateEnemyBar(e); u.barGroup.quaternion.copy(camera.quaternion); continue; }
    u.aiClock -= dt;
    if (u.kind === 'archer' || u.kind === 'mystic') {
      if (d > 8) e.position.addScaledVector(toPlayer.clone().normalize(), (u.kind === 'mystic' ? 1.25 : 1.05) * dt);
      if (d < 5) e.position.addScaledVector(toPlayer.clone().normalize(), -1.1 * dt);
      e.position.x += Math.sin(clock.elapsedTime * 1.7 + e.id) * .28 * dt;
    } else if (u.kind === 'shade' && d < 12) {
      const tangent = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).normalize().multiplyScalar(u.strafe);
      e.position.addScaledVector(toPlayer.clone().normalize(), 1.9 * dt);
      e.position.addScaledVector(tangent, .95 * dt);
    } else if (d > 2.05) {
      e.position.addScaledVector(toPlayer.clone().normalize(), (u.kind === 'oni' ? .92 : 1.55) * dt);
    }
    e.lookAt(player.position.x, e.position.y, player.position.z);
    if (d < 2.15 && u.aiClock <= 0) {
      if ((player.userData.leap || 0) <= 0) {
        health = Math.max(0, health - (u.kind === 'oni' ? 13 : 7)); sfx('hurt');
        if (health <= 0) { health = maxHealth; if(checkpointIndex>=0 && shrinePoints[checkpointIndex]) player.position.copy(shrinePoints[checkpointIndex]); else player.position.set(0,0,0); toast('Dinlendin · kayıt noktasında yeniden başladın'); }
      }
      u.aiClock = u.kind === 'oni' ? 1.8 : 1.25;
    }
    updateEnemyBar(e);
    updateActor(e, dt, d > 2.2);
    u.barGroup.quaternion.copy(camera.quaternion);
  }
  updateActor(player, dt, moving && !driving);

  for(let i=waveEffects.length-1;i>=0;i--){const fx=waveEffects[i];fx.life-=dt;fx.mesh.material.opacity=Math.max(0,fx.life/.3);fx.mesh.scale.setScalar(1+(1-fx.life/.3)*.45);if(fx.life<=0){scene.remove(fx.mesh);fx.mesh.geometry.dispose();fx.mesh.material.dispose();waveEffects.splice(i,1);}}
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const speed = 20;
    p.core.position.addScaledVector(p.dir, speed * dt); p.ring.position.copy(p.core.position);
    p.ring.rotation.z += dt * 7; p.life -= dt;
    let remove = p.life <= 0;
    for (const e of enemies) {
      const u = e.userData; if (u.dead || (u.boss && !bossUnlocked)) continue;
      const center = e.position.clone().add(new THREE.Vector3(0, 1.25, 0));
      const weakPosition = u.weakPoint ? u.weakPoint.getWorldPosition(new THREE.Vector3()) : null;
      const weakHit = !!weakPosition && p.core.position.distanceTo(weakPosition) < .92;
      if (weakHit || p.core.position.distanceTo(center) < 1.15) {
        const knockDir = e.position.clone().sub(player.position);
        hitEnemy(e, p.power * (u.kind === 'oni' ? .88 : 1) * (weakHit ? 1.8 : 1), knockDir);
        if (weakHit) toast('Zayıf noktaya isabet!');
        remove = true; break;
      }
    }
    if (remove) { scene.remove(p.core, p.ring); p.core.geometry.dispose(); p.core.material.dispose(); p.ring.geometry.dispose(); p.ring.material.dispose(); projectiles.splice(i, 1); }
  }

  openWorld?.update(dt);

  // Gentle, readable fantasy daylight cycle; night remains moonlit rather than black.
  const cycle = (clock.elapsedTime / 300) * Math.PI * 2; const daylight = .55 + (Math.sin(cycle - Math.PI/2)+1)*.22;
  sun.intensity = .8 + daylight * 2.1; sun.position.set(Math.cos(cycle)*22, 9 + daylight*20, Math.sin(cycle)*18);
  const night = 1 - daylight; const sky = new THREE.Color(0x9bd9f4).lerp(new THREE.Color(0x405b7b), night*.62); if (!openWorld?.isInsideDungeon()) { scene.background.copy(sky); scene.fog.color.copy(sky); }
  const target = new THREE.Vector3(player.position.x, 1.2, player.position.z);
  const distance = 7.8;
  const desired = new THREE.Vector3(target.x - Math.sin(yaw) * distance, target.y + 2.3 + pitch * 7, target.z - Math.cos(yaw) * distance);
  if (openWorld?.isInsideDungeon()) {
    const room = openWorld.getCurrentRoom();
    const interior = new THREE.Vector3(room.x + Math.sin(yaw) * 10, 5.5 + pitch * 5, room.z + 20 - Math.cos(yaw) * 10);
    camera.position.lerp(interior, 1 - Math.exp(-dt * 6)); camera.lookAt(room.x, 1.2, room.z + 2);
  } else { camera.position.lerp(desired, 1 - Math.exp(-dt * 8)); camera.lookAt(target); }
  hud();
}

function renderSkills() {
  const box = $('#skills'); if (!box) return; box.innerHTML = '';
  const skills = [
    ['Enerji odağı', 'Enerji atımının gücünü artırır.', () => { pulseDamage += 10; }],
    ['Dayanıklılık', 'Maksimum canı artırır.', () => { maxHealth += 15; health = Math.min(maxHealth, health + 15); }],
    ['Hızlı toparlanma', 'Enerji atımının bekleme süresini azaltır.', () => { pulseCooldownBonus = Math.min(.24, pulseCooldownBonus + .04); }],
    ['Gezgin adımı', 'Açık dünyada hareket hızını artırır.', () => { playerMoveSpeed = Math.min(6.2, playerMoveSpeed + .25); }],
    ['Hızlı öğrenme', 'Görevlerden ve keşiften kazanılan deneyimi artırır.', () => { xpMultiplier = Math.min(1.5, xpMultiplier + .1); }]
  ];
  for (const [name, desc, apply] of skills) {
    const b = document.createElement('button'); b.disabled = points < 1;
    b.textContent = `${name} · geliştir (puan ${points})`;
    b.onclick = () => { if (points < 1) return; wakeAudio(); sfx('level'); voiceMurmur('wowo'); points--; apply(); saveProgress(); $('#detail').textContent = desc; renderSkills(); hud(); toast(`${name} geliştirildi`); };
    box.append(b);
  }
}

// Original synthesized anime-style voice murmurs and effects (no copyrighted voice samples).
let audioCtx = null, audioMaster = null, ambienceStarted = false;
function wakeAudio(){
  if(!audioCtx){
    const AudioCtor=window.AudioContext||window.webkitAudioContext;
    if(!AudioCtor) return;
    audioCtx=new AudioCtor(); audioMaster=audioCtx.createGain(); audioMaster.gain.value=.72; audioMaster.connect(audioCtx.destination);
  }
  if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
}
function voiceMurmur(kind='vawa'){
  wakeAudio(); if(!audioCtx) return;
  const forms = kind==='wowo' ? [{f:205,d:.16},{f:245,d:.2}] : kind==='hyaa' ? [{f:265,d:.24},{f:225,d:.16}] : [{f:185,d:.18},{f:205,d:.17}];
  let offset=0;
  for(const part of forms){
    const start=audioCtx.currentTime+offset, osc=audioCtx.createOscillator(), amp=audioCtx.createGain();
    const form1=audioCtx.createBiquadFilter(), form2=audioCtx.createBiquadFilter();
    osc.type='sawtooth'; osc.frequency.setValueAtTime(part.f,start); osc.frequency.exponentialRampToValueAtTime(part.f*.88,start+part.d);
    form1.type='bandpass'; form1.frequency.setValueAtTime(kind==='wowo'?720:580,start); form1.Q.value=2.2;
    form2.type='bandpass'; form2.frequency.setValueAtTime(kind==='wowo'?1280:1040,start); form2.Q.value=2.8;
    amp.gain.setValueAtTime(.0001,start); amp.gain.linearRampToValueAtTime(.075,start+.035);
    amp.gain.setValueAtTime(.055,start+part.d*.62); amp.gain.exponentialRampToValueAtTime(.0001,start+part.d);
    osc.connect(form1); form1.connect(form2); form2.connect(amp); amp.connect(audioMaster);
    osc.start(start); osc.stop(start+part.d+.02); offset+=part.d*.78;
  }
}
function sfx(name='cast'){
  wakeAudio(); if(!audioCtx) return;
  const now=audioCtx.currentTime, osc=audioCtx.createOscillator(), gain=audioCtx.createGain(), filter=audioCtx.createBiquadFilter();
  const presets={sword:[760,120,.19,'sawtooth'],cast:[520,180,.2,'sine'],hit:[170,68,.13,'triangle'],defeat:[420,95,.38,'sawtooth'],dodge:[300,760,.16,'sine'],level:[440,880,.34,'sine'],start:[260,520,.22,'triangle'],hurt:[135,75,.2,'triangle'],wave:[560,1080,.24,'sine'],shard:[660,1120,.28,'sine']};
  const p=presets[name]||presets.cast; osc.type=p[3]; osc.frequency.setValueAtTime(p[0],now); osc.frequency.exponentialRampToValueAtTime(Math.max(30,p[1]),now+p[2]);
  filter.type='lowpass'; filter.frequency.value=1800; gain.gain.setValueAtTime(.0001,now); gain.gain.linearRampToValueAtTime(name==='defeat'?.09:.055,now+.012); gain.gain.exponentialRampToValueAtTime(.0001,now+p[2]);
  osc.connect(filter); filter.connect(gain); gain.connect(audioMaster); osc.start(now); osc.stop(now+p[2]+.02);
}
function startAmbient(){
  wakeAudio(); if(!audioCtx||ambienceStarted) return; ambienceStarted=true;
  const buffer=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate), data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*.16;
  const noise=audioCtx.createBufferSource(), low=audioCtx.createBiquadFilter(), gain=audioCtx.createGain();
  noise.buffer=buffer; noise.loop=true; low.type='lowpass'; low.frequency.value=360; gain.gain.value=.018;
  noise.connect(low); low.connect(gain); gain.connect(audioMaster); noise.start();
}

// Event wiring is kept separate from the frame loop for reliable mobile taps.
$('#startgame').addEventListener('click', async () => {
  wakeAudio(); startAmbient(); sfx('start'); voiceMurmur('vawa');
  $('#mainmenu').classList.add('off');
  try { if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); } catch (_) {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (_) {}
});
$('#attack').addEventListener('pointerdown', (e) => { e.preventDefault(); castPulse(); });
$('#sword').addEventListener('pointerdown', (e) => { e.preventDefault(); swordStrike(); });
$('#wave').addEventListener('pointerdown', (e) => { e.preventDefault(); spiritWave(); });
$('#shrine-action').addEventListener('click', () => { if(nearbyShrine<0) return; checkpointIndex=nearbyShrine; health=maxHealth; saveProgress(); sfx('level'); toast('Tapınak etkin · ilerlemen kaydedildi'); hud(); });
$('#dodge').addEventListener('pointerdown', (e) => { e.preventDefault(); leap(); });
$('#menu').addEventListener('click', () => $('#panel').classList.remove('hidden'));
$('#close').addEventListener('click', () => $('#panel').classList.add('hidden'));
renderSkills(); $('#detail').textContent = `Yetenek puanı: ${points}`;

// Joystick: screen-right is mapped through the camera-relative right vector above.
const joy = $('#joy'), stick = $('#stick'); let joyOn = false, joyPointer = null;
function moveJoy(e) {
  const r = joy.getBoundingClientRect(); let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  const len = Math.hypot(x, y) || 1; if (len > 38) { x = x / len * 38; y = y / len * 38; }
  moveX = -x / 38; moveY = -y / 38;
  stick.style.transform = `translate(${x}px,${y}px)`;
}
joy.addEventListener('pointerdown', (e) => { e.preventDefault(); joyOn = true; joyPointer = e.pointerId; joy.setPointerCapture(e.pointerId); moveJoy(e); });
joy.addEventListener('pointermove', (e) => { if (joyOn && e.pointerId === joyPointer) moveJoy(e); });
function joyEnd(e) { if (e && joyPointer !== null && e.pointerId !== joyPointer) return; joyOn = false; joyPointer = null; moveX = 0; moveY = 0; stick.style.transform = ''; }
joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd); joy.addEventListener('lostpointercapture', joyEnd);

// Drag only the empty 3D viewport to orbit the camera. UI controls do not start a drag.
let dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw -= (e.clientX - lastX) * .006;
  pitch = THREE.MathUtils.clamp(pitch - (e.clientY - lastY) * .003, -.12, .42);
  lastX = e.clientX; lastY = e.clientY;
});
renderer.domElement.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('pointercancel', () => { dragging = false; });

function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35)); renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
let started = false;
renderer.setAnimationLoop(() => {
  try {
    const dt = Math.min(clock.getDelta(), .04);
    update(dt);
    renderer.render(scene, camera);
    if (!started) {
      started = true;
      window.__gameReady = true;
      window.__startupError = '';
      const el = $('#loading');
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 450);
    }
  } catch (error) {
    renderer.setAnimationLoop(null);
    window.__gameReady = false;
    window.__startupError = 'Sahne çizim hatası: ' + (error && (error.stack || error.message) || String(error));
    if (window.showStartupError) window.showStartupError(window.__startupError);
    else console.error(window.__startupError);
  }
});
hud();

