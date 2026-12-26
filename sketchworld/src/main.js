import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const $ = selector => document.querySelector(selector);
const state = {
  started:false,worldReady:false,paused:false,grounded:false,
  moveX:0,moveY:0,cameraYaw:.15,cameraPitch:.38,
  jumpBuffer:0,coyote:0,climb:null,
  time:0,restored:0,restoreGoal:8,
  checkpoint:new THREE.Vector3(0,.02,0),
  lastGround:null
};
const settings={moveSensitivity:1,cameraSensitivity:1,musicVolume:.25,sfxVolume:.6,quality:'medium',sketchLines:true};
const velocity=new THREE.Vector3();
const loader=new GLTFLoader();
const assetCache=new Map();
const platforms=[],solidBlocks=[],worldModels=[],cameraOccluders=[],restoreMarks=[],checkpoints=[];
let renderer,scene,camera,player,playerModel,playerRig={},scarf,scarfGeometry,scarfBase,clock,toastTimer=0;
let audioCtx=null,ambienceBus=null,ambienceOscillators=[],ambienceNoise=null,sharedStoneTexture=null,sharedPaperTexture=null;
const cameraRaycaster=new THREE.Raycaster();
const tempV=new THREE.Vector3();
const STONE_PALETTE=[0x88877f,0x74736d,0x9c9a91,0x62625d,0xb5b2a8,0x7d7c75];

function showError(error){
  $('#loading').style.display='none';
  $('#error-detail').textContent=String(error&&(error.message||error.stack)||error).slice(0,450);
  $('#error-screen').classList.remove('hidden');
}
function toast(message){
  const el=$('#toast');el.textContent=message;el.classList.add('show');toastTimer=2.1;
}
function seededRandom(seed){
  let value=seed>>>0;
  return ()=>{value=(value*1664525+1013904223)>>>0;return value/4294967296;};
}
function makePaperTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#d9d6cd';ctx.fillRect(0,0,512,512);
  const rnd=seededRandom(4812);
  for(let i=0;i<18000;i++){
    const x=rnd()*512,y=rnd()*512,a=.015+rnd()*.045;
    ctx.fillStyle='rgba(44,43,38,'+a+')';ctx.fillRect(x,y,1+rnd()*2,1+rnd()*2);
  }
  ctx.strokeStyle='rgba(63,62,57,.17)';ctx.lineWidth=1;
  for(let y=0;y<=512;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
  for(let x=0;x<=512;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}
  ctx.strokeStyle='rgba(55,54,50,.23)';
  for(let i=0;i<110;i++){
    const x=rnd()*512,y=rnd()*512,len=8+rnd()*45;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len,y+(rnd()-.5)*2.8);ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(32,12);
  texture.anisotropy=4;return texture;
}
function makeStoneTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#89877f';ctx.fillRect(0,0,256,256);
  const rnd=seededRandom(9281);
  for(let i=0;i<6800;i++){
    const value=Math.floor(85+rnd()*100),alpha=.04+rnd()*.15;
    ctx.fillStyle='rgba('+value+','+value+','+(value-2)+','+alpha+')';
    const x=rnd()*256,y=rnd()*256;
    ctx.fillRect(x,y,1+rnd()*3,1+rnd()*2);
  }
  ctx.strokeStyle='rgba(39,39,36,.2)';ctx.lineWidth=1;
  for(let i=0;i<36;i++){
    const x=rnd()*256,y=rnd()*256;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rnd()-.5)*24,y+8+rnd()*25);ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1.6,1.6);
  texture.anisotropy=4;return texture;
}
function makeRoughnessTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),rnd=seededRandom(1701);
  ctx.fillStyle='#dadada';ctx.fillRect(0,0,128,128);
  for(let i=0;i<2200;i++){
    const g=Math.floor(130+rnd()*120);ctx.fillStyle='rgb('+g+','+g+','+g+')';
    ctx.fillRect(rnd()*128,rnd()*128,1+rnd()*2,1+rnd()*2);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(2,2);return texture;
}
function makeNormalTexture(){
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),rnd=seededRandom(6219),height=new Float32Array(size*size);
  for(let i=0;i<height.length;i++)height[i]=rnd();
  const image=ctx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const at=y*size+x,left=height[y*size+(x+size-1)%size],right=height[y*size+(x+1)%size];
    const up=height[((y+size-1)%size)*size+x],down=height[((y+1)%size)*size+x];
    const nx=(left-right)*1.8,ny=(up-down)*1.8,nz=1,len=Math.hypot(nx,ny,nz),i=at*4;
    image.data[i]=Math.round((nx/len*.5+.5)*255);image.data[i+1]=Math.round((ny/len*.5+.5)*255);
    image.data[i+2]=Math.round((nz/len*.5+.5)*255);image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);const t=new THREE.CanvasTexture(canvas);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1.6,1.6);t.anisotropy=4;return t;
}
function makeAOTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,18,64,64,88);
  g.addColorStop(0,'#f5f5f5');g.addColorStop(.72,'#d8d8d8');g.addColorStop(1,'#777777');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t;
}
let sharedNormalTexture=null,sharedAOTexture=null,sharedRoughnessTexture=null;
function stoneMaterial(color=0x89877f){
  if(!sharedStoneTexture)sharedStoneTexture=makeStoneTexture();
  if(!sharedNormalTexture)sharedNormalTexture=makeNormalTexture();
  if(!sharedAOTexture)sharedAOTexture=makeAOTexture();
  if(!sharedRoughnessTexture)sharedRoughnessTexture=makeRoughnessTexture();
  return new THREE.MeshPhysicalMaterial({color,map:sharedStoneTexture,normalMap:sharedNormalTexture,normalScale:new THREE.Vector2(.34,.34),roughnessMap:sharedRoughnessTexture,aoMap:sharedAOTexture,aoMapIntensity:.48,roughness:.92,metalness:0,clearcoat:.08,clearcoatRoughness:.82});
}
function lineMaterial(opacity=.52){return new THREE.LineBasicMaterial({color:0x343430,transparent:true,opacity,depthWrite:false});}
function createRenderer(){
  renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',depth:true,stencil:false});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.15));
  const {width,height}=getViewportSize();
  renderer.setSize(width,height);
  worldHost.appendChild(renderer.domElement);
}
const worldHost=$('#world');
function getViewportSize(){
  const rect=worldHost.getBoundingClientRect();
  return {width:Math.max(1,Math.round(rect.width||window.innerWidth||1)),height:Math.max(1,Math.round(rect.height||window.innerHeight||1))};
}
function createLighting(){
  scene.background=new THREE.Color(0xe5e1d8);
  scene.fog=new THREE.FogExp2(0xe5e1d8,.0022);
  scene.add(new THREE.HemisphereLight(0xf5f2e9,0x77766e,1.18));
  const sun=new THREE.DirectionalLight(0xfff5e5,2.55);
  sun.position.set(-55,17,34);sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.camera.left=-115;sun.shadow.camera.right=115;
  sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;
  sun.shadow.camera.near=.5;sun.shadow.camera.far=260;
  sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;sun.shadow.radius=5;sun.shadow.blurSamples=8;
  scene.add(sun);
  const fill=new THREE.DirectionalLight(0xb9b7b0,.32);fill.position.set(40,18,-32);scene.add(fill);
}
function addPaperGround(){
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,270),new THREE.MeshStandardMaterial({color:0xe2ded4,map:makePaperTexture(),roughness:1,metalness:0}));
  ground.rotation.x=-Math.PI/2;ground.position.set(300,-.95,0);ground.receiveShadow=true;scene.add(ground);
}
function addPlatform(x,y,z,w,d,options={}){
  const thickness=options.thickness??.9;
  const material=stoneMaterial(options.color??STONE_PALETTE[options.variant??0]);
  const side=stoneMaterial(options.sideColor??0x686760);
  const geometry=new THREE.BoxGeometry(w,thickness,d);
  geometry.setAttribute('uv2',geometry.attributes.uv);
  const mesh=new THREE.Mesh(geometry,[side,side,material,side,side,side]);
  mesh.position.set(x,y-thickness/2,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  platforms.push({x,y,z,w,d,mesh,checkpoint:!!options.checkpoint,restoreId:options.restoreId??null});
  cameraOccluders.push(mesh);
  if(settings.sketchLines&&options.lines!==false){
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),lineMaterial(.38));
    edges.position.copy(mesh.position);scene.add(edges);worldModels.push(edges);
  }
  return mesh;
}
function addBlock(x,y,z,w,h,d,options={}){
  const material=stoneMaterial(options.color??0x787770);
  const geometry=new THREE.BoxGeometry(w,h,d);geometry.setAttribute('uv2',geometry.attributes.uv);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y+h/2,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  solidBlocks.push({x,y:y+h/2,z,w,h,d});
  cameraOccluders.push(mesh);
  if(options.outline!==false&&settings.sketchLines){
    const lines=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),lineMaterial(.42));
    lines.position.copy(mesh.position);scene.add(lines);worldModels.push(lines);
  }
  return mesh;
}
function addStepRun(startX,startY,z,count,stepWidth=2.1,stepHeight=.28,depth=5){
  for(let i=0;i<count;i++){
    const x=startX+i*stepWidth,y=startY+i*stepHeight;
    addPlatform(x,y,z,stepWidth+.06,depth,{color:0x99978e,sideColor:0x66655e,thickness:.55});
  }
}
function addBeam(x1,y1,z1,x2,y2,z2,width=.7,depth=.7){
  const a=new THREE.Vector3(x1,y1,z1),b=new THREE.Vector3(x2,y2,z2);
  const delta=b.clone().sub(a),beamLength=delta.length();
  const beamGeometry=new THREE.BoxGeometry(width,beamLength,depth);beamGeometry.setAttribute('uv2',beamGeometry.attributes.uv);
  const mesh=new THREE.Mesh(beamGeometry,stoneMaterial(0x77766f));
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  cameraOccluders.push(mesh);solidBlocks.push({x:(x1+x2)/2,y:(y1+y2)/2,z:(z1+z2)/2,w:width,h:beamLength,d:depth});
  if(settings.sketchLines){const outline=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),lineMaterial(.42));outline.position.copy(mesh.position);outline.quaternion.copy(mesh.quaternion);scene.add(outline);}
  return mesh;
}
async function getAsset(pack,file){
  const key=pack+'/'+file;
  if(!assetCache.has(key))assetCache.set(key,loader.loadAsync('./assets/quaternius/'+key));
  return assetCache.get(key);
}
async function getEnvironmentAsset(file){
  const key=file;
  if(!assetCache.has(key))assetCache.set(key,loader.loadAsync('./assets/'+key));
  return assetCache.get(key);
}
async function placeEnvironmentModel(file,x,y,z,height,rotation=0,shade=0x85837b){
  const gltf=await getEnvironmentAsset('environment/vegetation/polypizza-stylized-nature-gltf/'+file);
  const model=gltf.scene.clone(true);
  normalizeModel(model,height);
  applyStoneOverride(model,shade,true);
  model.position.add(new THREE.Vector3(x,y,z));model.rotation.y=rotation;
  scene.add(model);worldModels.push(model);
  return model;
}
async function loadPbrStoneMaps(){
  const tex=new THREE.TextureLoader();
  const base='./assets/environment/ground-textures/ambientcg/Bricks066_2K-JPG/Bricks066_2K-JPG_';
  try{
    const [color,normal,roughness,ao]=await Promise.all([
      tex.loadAsync(base+'Color.jpg'),
      tex.loadAsync(base+'NormalGL.jpg'),
      tex.loadAsync(base+'Roughness.jpg'),
      tex.loadAsync(base+'AmbientOcclusion.jpg')
    ]);
    color.colorSpace=THREE.SRGBColorSpace;
    for(const map of [normal,roughness,ao])map.colorSpace=THREE.NoColorSpace;
    for(const map of [color,normal,roughness,ao]){
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.repeat.set(2.2,2.2);map.anisotropy=4;
    }
    sharedStoneTexture=color;sharedNormalTexture=normal;
    sharedRoughnessTexture=roughness;sharedAOTexture=ao;
  }catch(error){
    console.warn('PBR texture fallback:',error);
  }
}
function normalizeModel(model,targetHeight){
  model.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const factor=targetHeight/Math.max(.001,size.y);
  model.scale.multiplyScalar(factor);
  model.position.x-=center.x*factor;model.position.z-=center.z*factor;model.position.y-=box.min.y*factor;
}
function applyStoneOverride(model,shade=0x85837b,outline=true){
  model.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.receiveShadow=true;
    node.material=stoneMaterial(shade);
    if(node.geometry&&!node.geometry.attributes.uv2)node.geometry.setAttribute('uv2',node.geometry.attributes.uv);
  });
  if(outline&&settings.sketchLines){
    const edges=new THREE.Group();
    model.traverse(node=>{
      if(!node.isMesh||!node.geometry)return;
      const lines=new THREE.LineSegments(new THREE.EdgesGeometry(node.geometry,38),lineMaterial(.25));
      lines.position.set(0,0,0);lines.quaternion.identity();lines.scale.set(1,1,1);
      node.add(lines);
    });
  }
}
async function placeModel(pack,file,x,y,z,height,rotation=0,shade=0x85837b,outline=true){
  const gltf=await getAsset(pack,file);
  const model=gltf.scene.clone(true);
  normalizeModel(model,height);
  applyStoneOverride(model,shade,outline);
  model.position.add(new THREE.Vector3(x,y,z));model.rotation.y=rotation;
  scene.add(model);worldModels.push(model);
  return model;
}
function createPortal(x,y,z,radius=6){
  const ringGeometry=new THREE.TorusGeometry(radius,.55,14,64);ringGeometry.setAttribute('uv2',ringGeometry.attributes.uv);
  const ring=new THREE.Mesh(ringGeometry,stoneMaterial(0x62615b));
  ring.rotation.y=Math.PI/2;ring.position.set(x,y+radius,z);ring.castShadow=true;ring.receiveShadow=true;scene.add(ring);
  const inner=new THREE.Mesh(new THREE.TorusGeometry(radius-.7,.12,8,64),new THREE.MeshStandardMaterial({color:0xb9b6ae,roughness:1}));
  inner.rotation.y=Math.PI/2;inner.position.copy(ring.position);scene.add(inner);
  const base=addBlock(x,y,z,radius*2,.8,2,{color:0x55544f});
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/2;
    const pillar=addBlock(x+Math.cos(angle)*(radius+.8),y,z+Math.sin(angle)*(radius+.8),.65,3.2,.65,{color:0x74736b});
    pillar.rotation.y=angle;
  }
  return ring;
}
function addRestoreMark(x,y,z,index){
  const group=new THREE.Group();group.position.set(x,y+.05,z);scene.add(group);
  const stone=new THREE.Mesh(new THREE.CircleGeometry(.95,32),new THREE.MeshBasicMaterial({color:0x807e76,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false}));
  stone.rotation.x=-Math.PI/2;group.add(stone);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.62,.025,6,40),new THREE.MeshBasicMaterial({color:0x68675f,transparent:true,opacity:.55}));
  ring.rotation.x=Math.PI/2;group.add(ring);
  restoreMarks.push({group,stone,ring,index,done:false,x,y,z});
}
function createOpeningCourtyardLandmarks(){
  const mat=stoneMaterial(0x6d6b64);
  const addBox=(w,h,d,x,y,z)=>{
    const geo=new THREE.BoxGeometry(w,h,d);geo.setAttribute('uv2',geo.attributes.uv);
    const mesh=new THREE.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
    const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geo),lineMaterial(.55));edge.position.copy(mesh.position);scene.add(edge);
  };
  // A guaranteed, readable silhouette near spawn while detailed GLB scenery loads.
  addBox(1.45,7.8,1.5,-6.4,3.9,-8.5);
  addBox(1.45,7.8,1.5,6.4,3.9,-8.5);
  addBox(14.2,1.35,1.7,0,7.1,-8.5);
  addBox(17,.55,7,0,.15,-8.3);
  for(let i=0;i<4;i++)addBox(8-i*.65,.32,3.6,0,.45+i*.32,-4.8-i*1.55);
  addBox(2.8,2.2,2.8,9,1.1,-5.5);
  addBox(3.8,.65,3.8,9,2.5,-5.5);
}
function createZoneFloor(x,z,w,d,shade=0xe0ddd4){
  if(!sharedPaperTexture)sharedPaperTexture=makePaperTexture();
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color:shade,map:sharedPaperTexture,roughness:1}));
  plane.rotation.x=-Math.PI/2;plane.position.set(x,-.82,z);plane.receiveShadow=true;scene.add(plane);
  const border=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w,.08,d)),lineMaterial(.23));
  border.position.set(x,-.8,z);scene.add(border);
}
async function buildWorld(){
  // Zone 1: the silent courtyard.
  addPlatform(0,0,0,76,56,{checkpoint:true,variant:3});
  createOpeningCourtyardLandmarks();
  createZoneFloor(0,0,76,56);
  await Promise.all([
    placeEnvironmentModel('Dead Tree.glb',-24,0,-19,8,.18,0x77756e),
    placeEnvironmentModel('Tree.glb',25,0,20,11,-.22,0x85837b),
    placeEnvironmentModel('Bush.glb',-31,0,13,2.7,.1,0x74726b),
    placeEnvironmentModel('Rock Medium.glb',31,0,10,3.2,.42,0x77756e),
    placeEnvironmentModel('Twisted Tree.glb',19,0,-21,10,.1,0x6f6e67),
    placeEnvironmentModel('Fern.glb',-13,0,20,2.4,0,0x88867e)
  ]);
  for(const x of [-29,-17,17,29]){
    await placeModel('modular_dungeon_1','Column.glb',x,0,-17,8.2,0,0x83817a);
    await placeModel('modular_dungeon_1','Column2.glb',x,0,17,6.2,.15,0x77766f);
  }
  await placeModel('modular_dungeon_1','Statue_Horse.glb',8,0,-3,7.5,Math.PI/2,0x77766e);
  await placeModel('modular_dungeon_1','Arch.glb',-8,0,0,13,Math.PI/2,0x77766f);
  await placeModel('modular_dungeon_1','Decorative_Wall.glb',-29,0,0,7,Math.PI/2,0x8b8980);
  await placeModel('modular_dungeon_1','Arch_Door.glb',31,0,-1,10,Math.PI/2,0x77766f);
  addRestoreMark(-22,0,-9,0);addRestoreMark(18,0,8,1);
  addStepRun(30,0,9,6,2.05,.28,4);

  // Zone 2: the broken aqueduct and its side routes.
  const aqueduct=[
    [47,.8,6,7,7],[56,1.7,2,7,7],[65,2.6,-3,7,7],[74,3.5,-8,7,7],
    [83,4.4,-5,7,7],[92,5.3,1,8,8],[102,6.2,8,7,7],[112,7.1,4,8,8],
    [122,8.0,-3,7,7],[132,8.9,-9,8,8],[142,9.8,-5,8,8]
  ];
  aqueduct.forEach(([x,y,z,w,d],i)=>addPlatform(x,y,z,w,d,{checkpoint:i===5,variant:i%5}));
  await placeModel('modular_dungeon_1','Arch.glb',62,0,-11,12,Math.PI/2,0x797870);
  await placeModel('modular_dungeon_1','Arch.glb',92,0,-11,13,Math.PI/2,0x6b6a64);
  await placeModel('modular_dungeon_1','Wall_Modular.glb',75,3.5,-15,6,0,0x77766e);
  await placeModel('modular_dungeon_1','Floor_BricksSeparate.glb',90,5.3,1,7,0,0x99978d);
  await placeModel('modular_dungeon_1','Stairs_Modular.glb',105,6.2,11,6,Math.PI/2,0x787770);
  await placeModel('modular_dungeon_pack','Column_Broken.glb',57,1.7,-1,4,.15,0x6c6b65);
  await placeModel('modular_dungeon_pack','Column_Broken2.glb',119,8,-3,5,.35,0x6b6a64);
  addBeam(65,4,-3,74,4.8,-8,.48,.48);
  addRestoreMark(82,4.4,-5,2);addRestoreMark(132,8.9,-9,3);

  // Zone 3: monument field, long stone walkways and statue platforms.
  addPlatform(169,9.8,0,34,32,{checkpoint:true,variant:4});
  for(const x of [154,169,184]){
    await placeModel('modular_dungeon_1','Column2.glb',x,9.8,-13,8,.1,0x88867e);
    await placeModel('modular_dungeon_1','Column.glb',x,9.8,13,9,0,0x74736c);
  }
  await placeModel('modular_dungeon_1','Statue_Horse.glb',169,9.8,-2,10,Math.PI,0x686760);
  await placeModel('modular_dungeon_1','Decorative_Wall.glb',185,9.8,0,8,-Math.PI/2,0x8b8981);
  const fieldPath=[
    [194,10.7,0,7,8],[203,11.6,5,7,7],[212,12.5,10,7,7],[221,13.4,5,7,7],
    [230,14.3,-1,8,8],[240,15.2,-7,7,7],[250,16.1,-3,7,7],[260,17,4,8,8],
    [270,17.9,10,8,8]
  ];
  fieldPath.forEach(([x,y,z,w,d],i)=>addPlatform(x,y,z,w,d,{checkpoint:i===4,variant:(i+1)%5}));
  await placeModel('modular_dungeon_1','Arch_Door.glb',235,14.3,-9,10,Math.PI/2,0x77766e);
  await placeModel('modular_dungeon_pack','WallRocks.glb',222,13.4,11,5,Math.PI/2,0x797870);
  await placeModel('modular_dungeon_pack','Rock1.glb',247,16.1,0,3,.5,0x77766f);
  addRestoreMark(170,9.8,-2,4);addRestoreMark(260,17,4,5);

  // Zone 4: vertical tower route and narrow ledges.
  addPlatform(288,18.8,6,20,20,{checkpoint:true,variant:2});
  await placeModel('real_time_strategy_pack','Temple_FirstAge_Level1.glb',291,18.8,6,19,Math.PI/2,0x74736c);
  const towerPath=[
    [306,19.7,0,7,7],[314,20.9,-5,6,6],[322,22.1,-10,6,6],
    [330,23.3,-5,6,6],[338,24.5,0,6,6],[346,25.7,5,6,6],
    [354,26.9,0,6,6],[362,28.1,-5,6,6],[370,29.3,-10,7,7],
    [379,30.5,-4,7,7],[388,31.7,2,8,8]
  ];
  towerPath.forEach(([x,y,z,w,d],i)=>addPlatform(x,y,z,w,d,{checkpoint:i===5,variant:(i+2)%5}));
  for(const [x,y,z] of [[316,20.9,-5],[332,23.3,-5],[350,26.9,0],[366,28.1,-5],[381,30.5,-4]]){
    await placeModel('modular_dungeon_1','Column.glb',x,y,z,7,.2,0x77766e);
  }
  await placeModel('modular_dungeon_1','Stairs_Modular.glb',324,22.1,-12,7,Math.PI/2,0x8a8880);
  await placeModel('modular_dungeon_pack','Column_Broken2.glb',355,26.9,1,6,.2,0x6a6963);
  addBeam(346,27.6,5,354,28.7,0,.5,.5);
  addRestoreMark(330,23.3,-5,6);

  // Zone 5: long causeway and the quiet gate.
  addPlatform(406,31.7,4,24,24,{checkpoint:true,variant:4});
  const finalPath=[
    [423,32.6,8,8,8],[434,33.5,12,8,8],[445,34.4,8,8,8],
    [456,35.3,2,8,8],[467,36.2,-4,8,8],[478,37.1,-8,9,9],
    [489,38,-4,9,9],[500,38.9,3,9,9],[511,39.8,9,9,9],
    [522,40.7,4,10,10],[535,41.6,-2,10,10]
  ];
  finalPath.forEach(([x,y,z,w,d],i)=>addPlatform(x,y,z,w,d,{checkpoint:i===5,variant:i%4}));
  await placeModel('modular_dungeon_1','Arch.glb',456,35.3,-4,16,Math.PI/2,0x6f6e67);
  await placeModel('modular_dungeon_1','Arch_Door.glb',511,39.8,14,13,Math.PI/2,0x6a6962);
  await placeModel('modular_dungeon_pack','Column_Broken.glb',483,37.1,-13,5,.3,0x77766d);
  await placeModel('modular_dungeon_pack','WallRocks.glb',527,40.7,-7,5,0,0x8a8880);
  createPortal(545,41.6,-2,5.4);
  addRestoreMark(457,35.3,2,7);

  // Optional side route: a lower, safer loop that reconnects to the upper path.
  const side=[
    [108,5.9,14,8,8],[116,6.3,17,8,8],
    [124,6.9,12,8,8],[132,7.7,6,8,8],[141,8.6,0,8,8],[149,9.5,0,8,8]
  ];
  side.forEach(([x,y,z,w,d],i)=>addPlatform(x,y,z,w,d,{variant:(i+3)%5}));
  await placeModel('modular_dungeon_pack','Stairs.glb',104,3.8,23,5,Math.PI/2,0x8b8981);
  addRestoreMark(113,4.5,15,8);

  // Quiet skyline silhouettes deepen the vista without filling the map with clutter.
  for(const [x,z,h] of [[44,-32,18],[145,31,22],[275,-32,24],[390,30,20],[515,-30,26]]){
    addBlock(x,-.6,z,3,h,3,{color:0x85837c});
    addBlock(x,h-.6,z,7,1,7,{color:0x6d6c66});
  }
}
function createScarf(chestBone){
  const group=new THREE.Group();
  group.position.set(0,.17,-.22);group.rotation.x=-.16;
  const rows=14,positions=[],uvs=[],indices=[];
  const base=[];
  for(let i=0;i<=rows;i++){
    const t=i/rows,y=-t*1.5,width=.25*(1-t*.48);
    for(let side=0;side<2;side++){
      const x=(side?1:-1)*width;
      positions.push(x,y,-t*.16);uvs.push(side,t);base.push({x,y,z:-t*.16,t,side});
    }
  }
  for(let i=0;i<rows;i++){
    const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  scarfGeometry=new THREE.BufferGeometry();
  scarfGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  scarfGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));scarfGeometry.setIndex(indices);
  scarfBase=base;
  const material=new THREE.MeshStandardMaterial({color:0x8e171d,roughness:.92,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(scarfGeometry,material);mesh.castShadow=true;mesh.frustumCulled=false;
  group.add(mesh);
  const knot=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),material);knot.position.set(0,.02,.02);group.add(knot);
  (chestBone||playerModel).add(group);scarf=mesh;
}
function updateScarf(){
  if(!scarfGeometry)return;
  const attr=scarfGeometry.attributes.position;
  for(let i=0;i<scarfBase.length;i++){
    const p=scarfBase[i],wave=Math.sin(state.time*7-p.t*7)*.08*p.t+(state.grounded?0:Math.sin(state.time*3)*.07*p.t);
    attr.setXYZ(i,p.x+wave,p.y,p.z-p.t*.06+Math.cos(state.time*4-p.t*5)*.06*p.t);
  }
  attr.needsUpdate=true;scarfGeometry.computeVertexNormals();
}
async function loadPlayer(){
  const gltf=await getAsset('modular_men','Casual.glb');
  playerModel=cloneSkeleton(gltf.scene);
  normalizeModel(playerModel,1.82);
  playerModel.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.receiveShadow=true;
    node.material=new THREE.MeshStandardMaterial({color:0x11110f,roughness:.94,metalness:0});
  });
  player=new THREE.Group();player.add(playerModel);player.position.set(0,.03,0);player.rotation.y=Math.PI/2;scene.add(player);
  playerRig={};
  playerModel.traverse(node=>{
    if(node.isBone)playerRig[node.name]={bone:node,rest:node.quaternion.clone(),restPosition:node.position.clone()};
  });
  createScarf(playerRig.Chest?.bone||playerRig.Torso?.bone);
  camera.position.set(0,8,14);
}
function rotateBone(name,angle){
  const entry=playerRig[name];if(!entry)return;
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),angle);
  entry.bone.quaternion.copy(entry.rest).multiply(q);
}
function animatePlayer(amount){
  if(!playerRig||!Object.keys(playerRig).length)return;
  const step=Math.sin(state.time*(amount>.12?10.5:2.1));
  const moving=amount>.09;
  const jumping=!state.grounded&&!state.climb;
  const climbing=!!state.climb;
  const leg=moving&&state.grounded?step*.48:jumping?-.3:climbing?-.18:step*.018;
  rotateBone('UpperLeg.L',leg);rotateBone('UpperLeg.R',-leg);
  rotateBone('LowerLeg.L',Math.max(0,-leg)*.7+(jumping?.5:climbing?.25:0));
  rotateBone('LowerLeg.R',Math.max(0,leg)*.7+(jumping?.5:climbing?.25:0));
  const arm=moving&&state.grounded?step*.3:0;
  rotateBone('UpperArm.L',climbing?-1.35:jumping?-.95:arm);
  rotateBone('UpperArm.R',climbing?-1.15:jumping?-.82:-arm);
  rotateBone('LowerArm.L',climbing?-.35:jumping?-.2:0);
  rotateBone('LowerArm.R',climbing?-.32:jumping?-.2:0);
  rotateBone('Torso',climbing?-.12:jumping?-.16:moving?-.055:Math.sin(state.time*1.7)*.018);
  updateScarf();
}
function updateRestoreMarks(dt){
  for(const mark of restoreMarks){
    const distance=Math.hypot(player.position.x-mark.x,player.position.z-mark.z);
    if(!mark.done&&distance<2.4&&Math.abs(player.position.y-mark.y)<2.5){
      mark.done=true;state.restored++;
      mark.stone.material.color.setHex(0xa4a092);
      mark.ring.material.color.setHex(0x8e171d);
      mark.ring.material.opacity=.9;
      toast('Çizgi uyandı · dünya küçük bir parça hatırladı.');
      updateObjective();
      if(state.restored===state.restoreGoal)toast('İlk yol açıldı. Uzak geçit artık görünür.');
    }
    mark.group.rotation.y+=dt*.42;
    mark.ring.scale.setScalar(mark.done?1.1:1+Math.sin(state.time*2+mark.index)*.045);
  }
}
function updateObjective(){
  const zone=player?player.position.x:0;
  let title='Sessiz Avlu',detail='İlk taş kemere ulaş';
  if(zone>45){title='Kırık Su Kemeri';detail='Taş basamakları takip et';}
  if(zone>160){title='Anıtlar Alanı';detail='Heykellerin arasından ilerle';}
  if(zone>285){title='Dikey Kule';detail='Üst platformlara tırman';}
  if(zone>405){title='Son Geçit';detail='Büyük kemere ulaş';}
  $('#objective-title').textContent=title;
  $('#objective-progress').textContent=detail+' · '+Math.min(state.restored,state.restoreGoal)+' / '+state.restoreGoal;
}
function nearestLedge(){
  let best=null,bestDistance=1.35;
  for(const p of platforms){
    const rise=p.y-player.position.y;
    if(rise<.25||rise>1.9)continue;
    const minX=p.x-p.w/2+.7,maxX=p.x+p.w/2-.7;
    const minZ=p.z-p.d/2+.7,maxZ=p.z+p.d/2-.7;
    const tx=THREE.MathUtils.clamp(player.position.x,minX,maxX);
    const tz=THREE.MathUtils.clamp(player.position.z,minZ,maxZ);
    const distance=Math.hypot(player.position.x-tx,player.position.z-tz);
    if(distance<bestDistance){bestDistance=distance;best={platform:p,x:tx,y:p.y,z:tz};}
  }
  return best;
}
function startClimb(){
  if(!state.started||state.paused||state.climb)return;
  const ledge=nearestLedge();
  if(!ledge){toast('Yakınında tutunabileceğin bir kenar yok.');return;}
  state.climb={start:player.position.clone(),target:new THREE.Vector3(ledge.x,ledge.y+.02,ledge.z),elapsed:0,duration:.62,platform:ledge.platform};
  velocity.set(0,0,0);state.grounded=false;
  toast('Kenara tutundun · tırmanış sürüyor.');
}
function jump(){
  if(!state.started||state.paused)return;
  if(state.climb){state.climb=null;velocity.y=8.6;return;}
  state.jumpBuffer=.16;
}
function insidePlatform(x,z,p){
  return Math.abs(x-p.x)<=p.w/2-.12&&Math.abs(z-p.z)<=p.d/2-.12;
}
function blockedAt(x,y,z){
  for(const b of solidBlocks){
    const vertical=y<b.y+b.h/2+.05&&y+1.72>b.y-b.h/2;
    if(!vertical)continue;
    if(Math.abs(x-b.x)<b.w/2+.32&&Math.abs(z-b.z)<b.d/2+.32)return true;
  }
  return false;
}
function landOnPlatforms(previousY,nextY){
  let landing=null;
  for(const p of platforms){
    if(!insidePlatform(player.position.x,player.position.z,p))continue;
    if(velocity.y<=0&&previousY>=p.y-.04&&nextY<=p.y+.08){
      if(!landing||p.y>landing.y)landing=p;
    }
    if(state.grounded&&Math.abs(player.position.y-p.y)<.09)landing=p;
  }
  return landing;
}
function resetToCheckpoint(){
  player.position.copy(state.checkpoint);velocity.set(0,0,0);
  state.grounded=true;state.climb=null;state.coyote=.12;
  toast('Kontrol noktasına dönüldü.');
}
function updatePlayer(dt){
  const amount=Math.hypot(state.moveX,state.moveY);
  if(state.climb){
    state.climb.elapsed+=dt;
    const t=THREE.MathUtils.clamp(state.climb.elapsed/state.climb.duration,0,1);
    const eased=t*t*(3-2*t);
    player.position.lerpVectors(state.climb.start,state.climb.target,eased);
    if(t>=1){
      const climbedPlatform=state.climb.platform;
      player.position.copy(state.climb.target);state.climb=null;state.grounded=true;
      state.lastGround=climbedPlatform||null;
    }
    animatePlayer(amount);return;
  }
  const forward=new THREE.Vector3(Math.sin(state.cameraYaw),0,-Math.cos(state.cameraYaw));
  const right=new THREE.Vector3(Math.cos(state.cameraYaw),0,Math.sin(state.cameraYaw));
  const move=forward.multiplyScalar(-state.moveY).addScaledVector(right,state.moveX);
  if(move.lengthSq()>1)move.normalize();
  const speed=state.grounded?6.5:5.25,accel=state.grounded?13:4.8;
  velocity.x+=(move.x*speed-velocity.x)*Math.min(1,dt*accel);
  velocity.z+=(move.z*speed-velocity.z)*Math.min(1,dt*accel);
  if(amount<.035&&state.grounded){velocity.x*=Math.pow(.025,dt);velocity.z*=Math.pow(.025,dt);}
  if(state.grounded)state.coyote=.13;else state.coyote=Math.max(0,state.coyote-dt);
  state.jumpBuffer=Math.max(0,state.jumpBuffer-dt);
  if(state.jumpBuffer>0&&state.coyote>0){
    velocity.y=9.2;state.grounded=false;state.coyote=0;state.jumpBuffer=0;
    playTone(470,.13,'triangle');
  }
  const previousY=player.position.y;
  velocity.y-=23*dt;
  const nextX=player.position.x+velocity.x*dt,nextZ=player.position.z+velocity.z*dt;
  if(!blockedAt(nextX,player.position.y,nextZ)){player.position.x=nextX;player.position.z=nextZ;}
  else{
    if(!blockedAt(nextX,player.position.y,player.position.z))player.position.x=nextX;
    if(!blockedAt(player.position.x,player.position.y,nextZ))player.position.z=nextZ;
  }
  const nextY=player.position.y+velocity.y*dt;
  player.position.y=nextY;
  const landing=landOnPlatforms(previousY,nextY);
  if(landing){
    player.position.y=landing.y;velocity.y=0;state.grounded=true;state.lastGround=landing;
    if(landing.checkpoint){
      state.checkpoint.set(landing.x,landing.y+.03,landing.z);
    }
  }else state.grounded=false;
  if(player.position.y<-28)resetToCheckpoint();
  if(amount>.06)player.rotation.y=Math.atan2(move.x,move.z);
  if(player.position.x>548&&state.restored>=state.restoreGoal)toast('Geçit açıldı · ilk bölüm tamamlandı.');
  animatePlayer(amount);
}
function updateCamera(dt){
  const focus=player.position.clone().add(new THREE.Vector3(0,1.15,0));
  const distance=camera.fov>60?8.6:10.5;
  const horizontal=Math.cos(state.cameraPitch)*distance;
  const offset=new THREE.Vector3(-Math.sin(state.cameraYaw)*horizontal,1.65+Math.sin(state.cameraPitch)*distance,Math.cos(state.cameraYaw)*horizontal);
  const desired=focus.clone().add(offset);
  const ray=desired.clone().sub(focus),length=ray.length();
  // Keep the opening camera outside the courtyard meshes; the previous ray clamp
  // could pull the camera almost inside a wall on narrow mobile scenes.
  desired.copy(focus).addScaledVector(ray.normalize(),length);
  camera.position.lerp(desired,1-Math.exp(-dt*9.5));
  camera.lookAt(focus);
}
function updateWorld(dt){
  state.time+=dt;
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}
  updatePlayer(dt);updateCamera(dt);updateRestoreMarks(dt);updateObjective();
  const distance=player.position.x;
  scene.fog.density=THREE.MathUtils.lerp(.0022,.0034,THREE.MathUtils.clamp(distance/560,0,1));
}
function beginAudio(){
  try{
    if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended')audioCtx.resume();
    if(!ambienceBus){
      ambienceBus=audioCtx.createGain();ambienceBus.gain.value=settings.musicVolume;ambienceBus.connect(audioCtx.destination);
      const base=audioCtx.createOscillator(),overtone=audioCtx.createOscillator(),g1=audioCtx.createGain(),g2=audioCtx.createGain();
      base.type='sine';base.frequency.value=82.4;overtone.type='sine';overtone.frequency.value=123.5;
      g1.gain.value=.014;g2.gain.value=.006;base.connect(g1);overtone.connect(g2);g1.connect(ambienceBus);g2.connect(ambienceBus);
      base.start();overtone.start();ambienceOscillators=[base,overtone];
    }
  }catch(_){}
}
function playTone(freq,duration,type='sine'){
  try{
    if(!audioCtx||settings.sfxVolume<=0)return;
    const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);
    gain.gain.setValueAtTime(.0001,audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.06*settings.sfxVolume,audioCtx.currentTime+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+duration);
    osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration+.02);
  }catch(_){}
}
function updateAudio(){
  if(ambienceBus)ambienceBus.gain.setTargetAtTime(settings.musicVolume,audioCtx.currentTime,.08);
}
function loadSettings(){
  try{
    const saved=JSON.parse(localStorage.getItem('sketchworld-settings-v1')||'null');
    if(saved){
      for(const key of ['moveSensitivity','cameraSensitivity','musicVolume','sfxVolume']){
        if(Number.isFinite(Number(saved[key])))settings[key]=THREE.MathUtils.clamp(Number(saved[key]),0,1);
      }
      if(['low','medium','high'].includes(saved.quality))settings.quality=saved.quality;
      settings.sketchLines=saved.sketchLines!==false;
    }
  }catch(_){}
}
function saveSettings(){try{localStorage.setItem('sketchworld-settings-v1',JSON.stringify(settings));}catch(_){}}
function refreshSettings(){
  const pairs=[
    ['move-sensitivity','move-value','moveSensitivity',v=>v.toFixed(1)+'×'],
    ['camera-sensitivity','camera-value','cameraSensitivity',v=>v.toFixed(1)+'×'],
    ['music-volume','music-value','musicVolume',v=>Math.round(v*100)+'%'],
    ['sfx-volume','sfx-value','sfxVolume',v=>Math.round(v*100)+'%']
  ];
  for(const [id,out,key,format] of pairs){
    const input=$('#'+id),output=$('#'+out);input.value=String(settings[key]);output.textContent=format(settings[key]);
  }
  $('#quality').value=settings.quality;$('#sketch-lines').checked=settings.sketchLines;
}
function applyQuality(){
  if(!renderer)return;
  const quality=settings.quality;
  const ratio=quality==='high'?1.35:quality==='low'?.85:1.05;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,ratio));
  const {width,height}=getViewportSize();
  renderer.setSize(width,height);
  renderer.shadowMap.enabled=quality!=='low';
  renderer.shadowMap.autoUpdate=true;
}
function bindSettings(){
  const open=()=>{
    state.settingsWasPaused=state.paused;state.paused=true;
    $('#pause-screen').classList.add('hidden');$('#settings-screen').classList.remove('hidden');refreshSettings();
  };
  const close=()=>{
    $('#settings-screen').classList.add('hidden');state.paused=state.settingsWasPaused;
    if(state.paused&&state.started)$('#pause-screen').classList.remove('hidden');
  };
  $('#settings-open').addEventListener('click',open);$('#start-settings').addEventListener('click',open);$('#pause-settings').addEventListener('click',open);
  $('#settings-close').addEventListener('click',close);
  for(const [id,key] of [['move-sensitivity','moveSensitivity'],['camera-sensitivity','cameraSensitivity'],['music-volume','musicVolume'],['sfx-volume','sfxVolume']]){
    $('#'+id).addEventListener('input',e=>{settings[key]=Number(e.target.value);saveSettings();refreshSettings();updateAudio();});
  }
  $('#quality').addEventListener('change',e=>{settings.quality=e.target.value;saveSettings();applyQuality();});
  $('#sketch-lines').addEventListener('change',e=>{settings.sketchLines=e.target.checked;saveSettings();toast('Çizgi tercihi kaydedildi. Yeni sahne yüklemesinde tamamen uygulanır.');});
  $('#settings-reset').addEventListener('click',()=>{
    Object.assign(settings,{moveSensitivity:1,cameraSensitivity:1,musicVolume:.25,sfxVolume:.6,quality:'medium',sketchLines:true});
    refreshSettings();saveSettings();updateAudio();applyQuality();
  });
}
function bindControls(){
  const canvas=renderer.domElement,pointers=new Map(),stick=$('#move-stick'),knob=$('#joy-knob');
  let stickPointer=null;
  const resetStick=()=>{stickPointer=null;state.moveX=0;state.moveY=0;knob.style.transform='translate(0px,0px)';};
  const moveStick=e=>{
    const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    const max=r.width*.31/settings.moveSensitivity,dist=Math.min(max,Math.hypot(dx,dy)),angle=Math.atan2(dy,dx);
    state.moveX=THREE.MathUtils.clamp(Math.cos(angle)*dist/max,-1,1);
    state.moveY=THREE.MathUtils.clamp(Math.sin(angle)*dist/max,-1,1);
    knob.style.transform='translate('+Math.cos(angle)*dist+'px,'+Math.sin(angle)*dist+'px)';
  };
  stick.addEventListener('pointerdown',e=>{
    if(!state.started||state.paused)return;e.preventDefault();stickPointer=e.pointerId;
    try{stick.setPointerCapture(e.pointerId);}catch(_){}moveStick(e);
  });
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer){e.preventDefault();moveStick(e);}});
  stick.addEventListener('pointerup',e=>{if(e.pointerId===stickPointer)resetStick();});
  stick.addEventListener('pointercancel',e=>{if(e.pointerId===stickPointer)resetStick();});
  canvas.addEventListener('pointerdown',e=>{
    if(!state.started||state.paused)return;
    const r=canvas.getBoundingClientRect(),localX=e.clientX-r.left;
    if(localX<r.width*.47)return;
    e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  });
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p||state.paused)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    state.cameraYaw-=dx*.0048*settings.cameraSensitivity;
    state.cameraPitch=THREE.MathUtils.clamp(state.cameraPitch-dy*.0036*settings.cameraSensitivity,.08,.88);
    p.x=e.clientX;p.y=e.clientY;
  });
  const end=e=>pointers.delete(e.pointerId);
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  $('#jump-button').addEventListener('pointerdown',e=>{e.preventDefault();jump();});
  $('#climb-button').addEventListener('pointerdown',e=>{e.preventDefault();startClimb();});
  $('#start-button').addEventListener('click',()=>{
    if(!state.worldReady){toast('Dünya henüz hazır değil.');return;}
    state.started=true;$('#start-screen').classList.add('hidden');beginAudio();
    playTone(350,.18,'sine');toast('Sol joystick: hareket · sağ yarı: kamera · ZIPLA ve TUTUN: parkur.');
  });
  $('#pause-open').addEventListener('click',()=>{if(state.started){state.paused=true;$('#pause-screen').classList.remove('hidden');}});
  $('#resume-button').addEventListener('click',()=>{state.paused=false;$('#pause-screen').classList.add('hidden');beginAudio();});
  $('#restart-button').addEventListener('click',()=>{resetToCheckpoint();state.paused=false;$('#pause-screen').classList.add('hidden');});
  $('#reload-button').addEventListener('click',()=>window.location.reload());
  window.addEventListener('keydown',e=>{
    if(e.code==='Space')jump();
    if(e.code==='KeyE')startClimb();
    if(e.code==='Escape'){
      if(!$('#settings-screen').classList.contains('hidden'))$('#settings-close').click();
      else if(state.paused){state.paused=false;$('#pause-screen').classList.add('hidden');}
      else if(state.started){state.paused=true;$('#pause-screen').classList.remove('hidden');}
    }
    if(['KeyW','ArrowUp'].includes(e.code))state.moveY=-1;
    if(['KeyS','ArrowDown'].includes(e.code))state.moveY=1;
    if(['KeyA','ArrowLeft'].includes(e.code))state.moveX=-1;
    if(['KeyD','ArrowRight'].includes(e.code))state.moveX=1;
  });
  window.addEventListener('keyup',e=>{
    if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))state.moveY=0;
    if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code))state.moveX=0;
  });
}
function resize(){
  if(!renderer||!camera)return;
  const {width,height}=getViewportSize();
  camera.aspect=width/height;
  camera.fov=height>width?72:54;
  camera.updateProjectionMatrix();
  applyQuality();
}
function boot(){
  const {width,height}=getViewportSize();
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(height>width?72:54,width/height,.1,900);
  createRenderer();createLighting();addPaperGround();
  loadSettings();applyQuality();
  const quality=settings.quality;
  bindControls();bindSettings();
  clock=new THREE.Clock();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.032);
    if(state.started&&!state.paused)updateWorld(dt);
    else if(player)updateCamera(dt);
    renderer.render(scene,camera);
  });
  window.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&renderer){resize();renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.032);if(state.started&&!state.paused)updateWorld(dt);else if(player)updateCamera(dt);renderer.render(scene,camera);});}});
  Promise.all([(async()=>{await loadPbrStoneMaps();await buildWorld();})(),loadPlayer()]).then(()=>{
    state.worldReady=true;
    const startButton=$('#start-button');startButton.disabled=false;startButton.innerHTML='DÜNYAYA GİR <span>→</span>';
    updateCamera(1);updateObjective();
    $('#loading').style.opacity='0';window.setTimeout(()=>$('#loading').style.display='none',400);
  }).catch(showError);
}
try{boot();}catch(error){showError(error);}
