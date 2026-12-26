import * as THREE from 'three';

const $ = (selector) => document.querySelector(selector);
const worldHost = $('#world');
const state = {
  started: false, paused: false, grounded: true, moveX: 0, moveY: 0,
  cameraYaw: Math.PI * 0.5, cameraPitch: 0.30, restored: 0, questGoal: 7,
  questComplete: false, hookTarget: null, hookTime: 0,
  lastCheckpoint: new THREE.Vector3(0, 0, 0), time: 0
};
let renderer, scene, camera, player, playerParts, ropeLine, clock;
let platforms = [], anchors = [], worldObjects = [];
let toastTimer = 0, audioContext = null;
const velocity = new THREE.Vector3();
const palette = [0x7fc7b0,0xe6b66c,0x9c9de0,0xd78379,0x75b7d6,0xd8a6c8];

function showError(error) {
  if ($('#loading')) $('#loading').style.display = 'none';
  $('#error-detail').textContent = String(error && (error.message || error.stack) || error).slice(0,500);
  $('#error-screen').classList.remove('hidden');
}
function toast(message) {
  const el=$('#toast'); el.textContent=message; el.classList.add('show'); toastTimer=2.2;
}
function sound(frequency,length,type) {
  try {
    if(!audioContext) audioContext=new (window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended') audioContext.resume();
    const o=audioContext.createOscillator(),g=audioContext.createGain();
    o.type=type||'sine'; o.frequency.setValueAtTime(frequency,audioContext.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(45,frequency*.66),audioContext.currentTime+length);
    g.gain.setValueAtTime(.0001,audioContext.currentTime);
    g.gain.exponentialRampToValueAtTime(.08,audioContext.currentTime+.025);
    g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+length);
    o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+length+.03);
  } catch(_) {}
}
function createRenderer() {
  renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',depth:true,stencil:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.10;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label','Sketchfall 3D oyun alanı');
  worldHost.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',(event)=>{event.preventDefault();showError('Grafik bağlantısı kesildi. Oyunu yeniden başlat.');});
}
function createLighting() {
  scene.background=new THREE.Color(0xb9c9d0);
  scene.fog=new THREE.FogExp2(0xc7d3d0,.012);
  scene.add(new THREE.HemisphereLight(0xeaf4f4,0x6c7884,2.0));
  const sun=new THREE.DirectionalLight(0xffe2b8,3.0);
  sun.position.set(-18,32,24);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;scene.add(sun);
  const fill=new THREE.DirectionalLight(0x8bc7da,.65);fill.position.set(25,12,-18);scene.add(fill);
}
function mat(color,roughness,metalness,extra) {
  return new THREE.MeshStandardMaterial({color,roughness:roughness === undefined ? 0.78 : roughness,metalness:metalness === undefined ? 0.02 : metalness,...(extra||{})});
}
function pencilStrokes(parent,width,depth,count,seed) {
  const pts=[];let s=seed||17;
  const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967295;};
  for(let i=0;i<count;i++){
    const x=(rnd()-.5)*width*.92,z=(rnd()-.5)*depth*.92;
    const dx=(rnd()-.5)*width*.32,dz=(rnd()-.5)*depth*.32;
    pts.push(x,.008,z,x+dx,.009,z+dz);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  const lines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x313945,transparent:true,opacity:.35}));
  parent.add(lines);return lines;
}
function createPlatform(spec,index) {
  const group=new THREE.Group();group.position.set(spec.x,spec.y,spec.z);scene.add(group);
  const color=new THREE.Color(spec.color||palette[index%palette.length]);
  const sketchColor=new THREE.Color(0xc7c7c0);
  const topMaterial=mat(sketchColor,.95,0),sideMaterial=mat(0x7d858c,.9,0);
  const box=new THREE.Mesh(new THREE.BoxGeometry(spec.w,.62,spec.d),[sideMaterial,sideMaterial,topMaterial,sideMaterial,sideMaterial,sideMaterial]);
  box.position.y=-.31;box.castShadow=true;box.receiveShadow=true;group.add(box);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(spec.w,.62,spec.d)),new THREE.LineBasicMaterial({color:0x333b47,transparent:true,opacity:.82}));
  edges.position.y=-.31;group.add(edges);
  const top=new THREE.Mesh(new THREE.PlaneGeometry(spec.w*.94,spec.d*.94),mat(0xd2d0c9,.99,0,{transparent:true,opacity:.45}));
  top.rotation.x=-Math.PI/2;top.position.y=.006;group.add(top);
  const sketch=pencilStrokes(group,spec.w,spec.d,Math.floor(spec.w*spec.d*.45),index+91);
  const under=new THREE.Mesh(new THREE.ConeGeometry(Math.max(spec.w,spec.d)*.43,2.8+(index%3)*.55,6),mat(0x7f858a,.9,0));
  under.position.y=-1.75;under.rotation.y=index*.7;under.castShadow=true;group.add(under);
  const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.27+(index%3)*.07),mat(color,.4,.25,{emissive:color,emissiveIntensity:.18}));
  crystal.position.set(0,-2.9,0);group.add(crystal);
  const p={group,x:spec.x,y:spec.y,z:spec.z,w:spec.w,d:spec.d,color,sketchColor,topMaterial,sideMaterial,edgeMaterial:edges.material,top,sketch,under,crystal,reveal:0,restored:false,checkpoint:!!spec.checkpoint,beacon:!!spec.beacon};
  platforms.push(p);return p;
}
function createAnchor(x,y,z,index) {
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const color=new THREE.Color(0xf3d28d);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.22,1),mat(0xffefc0,.2,.2,{emissive:color,emissiveIntensity:1.5}));group.add(core);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.027,8,32),new THREE.MeshBasicMaterial({color:0xf3d28d}));ring.rotation.x=Math.PI/2;group.add(ring);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(.65,.012,6,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55}));ring2.rotation.y=index*.7;group.add(ring2);
  anchors.push({group,core,ring,ring2,used:false});return group;
}
function createMonument(x,y,z,height,index) {
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const stone=mat(0xc7c8c1,.93,0),dark=mat(0x59616a,.9,0);
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(.82,height,.82),stone);pillar.position.y=height/2;pillar.castShadow=true;pillar.receiveShadow=true;group.add(pillar);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(1.2,.18,1.2),dark);cap.position.y=height;group.add(cap);
  const line=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.82,height,.82)),new THREE.LineBasicMaterial({color:0x343c49,transparent:true,opacity:.45}));line.position.y=height/2;group.add(line);
  const rune=new THREE.Mesh(new THREE.TorusGeometry(.3,.035,7,24),mat(palette[index%palette.length],.4,.1,{emissive:palette[index%palette.length],emissiveIntensity:.2}));
  rune.position.y=height+.2;rune.rotation.x=Math.PI/2;group.add(rune);worldObjects.push({group,rune});
}
function createClouds() {
  const cm=new THREE.MeshStandardMaterial({color:0xf1eee8,roughness:1,transparent:true,opacity:.24,depthWrite:false});
  for(let i=0;i<34;i++){
    const g=new THREE.Group();g.position.set((i*17%150)-55,-7-(i%4)*1.7,(i*29%100)-45);
    for(let j=0;j<3;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(2.2+((i+j)%3)*.6,8,6),cm);puff.position.set((j-1)*1.6,(j%2)*.35,(j-1)*.7);puff.scale.y=.45;g.add(puff);}
    scene.add(g);
  }
}
function createParticles() {
  const count=180,pos=new Float32Array(count*3);
  for(let i=0;i<count;i++){pos[i*3]=(Math.random()-.5)*90;pos[i*3+1]=Math.random()*24-3;pos[i*3+2]=(Math.random()-.5)*60;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xffe7b1,size:.075,transparent:true,opacity:.72,sizeAttenuation:true})));
}
function createCharacter() {
  const root=new THREE.Group();
  const darkCloth=mat(0x202934,.82,.04),redCloth=mat(0xb9414e,.7,.02),leather=mat(0x634537,.88,.02),metal=mat(0xe7b86d,.38,.55),skin=mat(0xd1a27e,.9,0),hair=mat(0x24212a,.95,0);
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.58,4,8),darkCloth);body.position.y=1.06;body.castShadow=true;root.add(body);
  const chest=new THREE.Mesh(new THREE.BoxGeometry(.58,.32,.34),leather);chest.position.set(0,1.25,.02);root.add(chest);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.245,14,12),skin);head.position.y=1.82;head.castShadow=true;root.add(head);
  const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10,0,Math.PI*2,0,Math.PI*.62),hair);hairCap.position.set(0,1.91,-.035);root.add(hairCap);
  const scarf=new THREE.Mesh(new THREE.BoxGeometry(.12,.14,.95),redCloth);scarf.position.set(0,1.46,-.58);scarf.rotation.x=-.22;root.add(scarf);
  const scarfTip=new THREE.Mesh(new THREE.ConeGeometry(.09,.35,4),redCloth);scarfTip.position.set(0,1.43,-1.07);scarfTip.rotation.x=-Math.PI/2;root.add(scarfTip);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(.27,.055,6,18),metal);belt.position.y=.86;belt.rotation.x=Math.PI/2;root.add(belt);
  const bag=new THREE.Mesh(new THREE.BoxGeometry(.28,.34,.23),leather);bag.position.set(.38,.95,-.22);bag.rotation.z=-.25;root.add(bag);
  const glow=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),mat(0xffcf77,.3,.2,{emissive:0xffb85e,emissiveIntensity:1.5}));glow.position.set(.38,1.12,-.37);root.add(glow);
  const limbs=[];
  const makeLimb=(x,y,isArm,side)=>{const pivot=new THREE.Group();pivot.position.set(x,y,0);const length=isArm ? 0.54 : 0.66;const m=new THREE.Mesh(new THREE.CapsuleGeometry(isArm ? 0.085 : 0.105,length,3,7),isArm?leather:darkCloth);m.position.y=-length*.48;m.castShadow=true;pivot.add(m);root.add(pivot);limbs.push({pivot,isArm,side});};
  makeLimb(-.37,1.38,true,-1);makeLimb(.37,1.38,true,1);makeLimb(-.16,.73,false,-1);makeLimb(.16,.73,false,1);
  scene.add(root);playerParts={root,body,scarf,scarfTip,limbs,glow};return root;
}
function createWorld() {
  const route=[
    {x:0,y:0,z:0,w:9.5,d:9.5,checkpoint:true},{x:5,y:1.2,z:-2.4,w:3.4,d:3.4},{x:9.4,y:2.3,z:-4.2,w:3.2,d:3.2},
    {x:13.5,y:3.4,z:-1.7,w:3.2,d:3.2},{x:17.6,y:4.4,z:2.5,w:3.4,d:3.4,checkpoint:true},{x:21.6,y:5.5,z:4.2,w:3.2,d:3.2},
    {x:25.7,y:6.5,z:1.4,w:3.2,d:3.2},{x:29.8,y:7.6,z:-2.6,w:3.5,d:3.5},{x:34.2,y:8.6,z:-4,w:3.2,d:3.2},
    {x:38.8,y:9.7,z:-1,w:3.2,d:3.2,checkpoint:true},{x:43.1,y:10.8,z:3.3,w:3.4,d:3.4},{x:47.6,y:11.9,z:2.8,w:3.2,d:3.2},
    {x:52.1,y:13,z:-1,w:3.6,d:3.6},{x:57.5,y:14.3,z:-4.2,w:6.8,d:6.8,checkpoint:true,beacon:true}
  ];
  route.forEach((s,i)=>createPlatform({...s,color:palette[i%palette.length]},i));
  const side=[
    {x:16,y:5.1,z:-9.4,w:3.5,d:3.5},{x:20.4,y:6.6,z:-12.3,w:3.1,d:3.1},{x:25.1,y:8,z:-11.3,w:3.1,d:3.1},
    {x:29.7,y:9.5,z:-8.1,w:3.8,d:3.8},{x:35,y:10.5,z:-10.4,w:3.2,d:3.2},{x:40,y:11.6,z:-12.3,w:3.8,d:3.8,checkpoint:true},
    {x:46,y:13.1,z:-10.2,w:3.4,d:3.4},{x:51,y:14.5,z:-7.3,w:4.2,d:4.2}
  ];
  side.forEach((s,i)=>createPlatform({...s,color:palette[(i+2)%palette.length]},i+route.length));
  const far=[{x:66,y:13.2,z:-4,w:5,d:5},{x:72,y:14.4,z:-9,w:3.3,d:3.3},{x:78,y:16,z:-6,w:3.4,d:3.4},{x:84,y:17.5,z:-1,w:6,d:6,checkpoint:true},{x:92,y:18.7,z:4,w:3.5,d:3.5},{x:98,y:20,z:0,w:4,d:4}];
  far.forEach((s,i)=>createPlatform({...s,color:palette[(i+3)%palette.length]},i+route.length+side.length));
  [[10,8.5,-4.5],[24,11.8,2.2],[37,14.8,-3.2],[51,18.5,-2],[72,20.5,-8.5],[88,23,0]].forEach((p,i)=>createAnchor(p[0],p[1],p[2],i));
  createMonument(18,4.4,2.5,5.2,0);createMonument(34.2,8.6,-4,4.6,1);createMonument(47.6,11.9,2.8,6.5,2);createMonument(84,17.5,-1,8.5,3);
  createClouds();createParticles();
}
function updateQuest() {
  const count=Math.min(state.restored,state.questGoal);
  $('#quest-count').textContent=state.questComplete?'İlk bölge tamamlandı · yeni yollar açıldı':'Renkleri uyandır: '+count+' / '+state.questGoal;
  $('#quest-progress').style.width=(count/state.questGoal*100)+'%';
  $('#quest-title').textContent=state.questComplete?'İlk ışığı buldun!':'İlk köprüyü canlandır';
}
function saveProgress() {
  try{localStorage.setItem('sketchfall-save-v1',JSON.stringify({restored:state.restored,questComplete:state.questComplete,checkpoint:state.lastCheckpoint.toArray()}));}catch(_){}
}
function loadProgress() {
  try{const s=JSON.parse(localStorage.getItem('sketchfall-save-v1')||'null');if(!s)return;state.restored=Math.max(0,Math.min(platforms.length,Number(s.restored)||0));state.questComplete=!!s.questComplete;if(Array.isArray(s.checkpoint)&&s.checkpoint.length===3)state.lastCheckpoint.fromArray(s.checkpoint);updateQuest();}catch(_){}
}
function revealWorld(dt) {
  for(const p of platforms) {
    const d=Math.hypot(player.position.x-p.x,player.position.z-p.z),target=d<8.5?1:0;
    p.reveal+=(target-p.reveal)*Math.min(1,dt*1.6);
    p.topMaterial.color.copy(p.sketchColor).lerp(p.color,p.reveal);
    p.sideMaterial.color.setHex(0x7d858c).lerp(p.color,p.reveal*.82);
    p.edgeMaterial.color.setHex(0x333b47).lerp(new THREE.Color(p.color).multiplyScalar(.72),p.reveal);
    p.top.material.color.setHex(0xd2d0c9).lerp(p.color,p.reveal);
    p.sketch.material.opacity=.35*(1-p.reveal);
    p.under.material.color.setHex(0x7f858a).lerp(p.color,p.reveal*.48);
    p.crystal.material.emissiveIntensity=.18+p.reveal*.65;
    if(!p.restored&&d<4.2) {
      p.restored=true;state.restored++;
      if(p.checkpoint){state.lastCheckpoint.set(p.x,p.y,p.z);saveProgress();}
      sound(540+(state.restored%5)*75,.24,'sine');toast('Çizim canlandı · yeni renk bulundu!');updateQuest();saveProgress();
    }
  }
  for(const o of worldObjects){const d=Math.hypot(player.position.x-o.group.position.x,player.position.z-o.group.position.z);const r=d<13?1:0;o.rune.material.emissiveIntensity=.2+r; o.rune.scale.setScalar(1+Math.sin(state.time*2.2)*.06);}
}
function nearestAnchor() {let target=null,best=19;for(const a of anchors){const d=player.position.distanceTo(a.group.position);if(d<best){best=d;target=a;}}return target;}
function fireTether() {
  if(!state.started||state.paused)return;
  const target=nearestAnchor();if(!target){toast('Yankı noktası biraz daha uzakta.');return;}
  state.hookTarget=target;state.hookTime=1.55;sound(720,.18,'triangle');toast('Yankı bağlantısı kuruldu!');
}
function makeRope() {
  const geo=new THREE.BufferGeometry();geo.setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xf5d28e,transparent:true,opacity:0}));scene.add(line);return line;
}
function updateRope(dt) {
  if(state.hookTarget&&state.hookTime>0) {
    const anchor=state.hookTarget.group.position,origin=player.position.clone().add(new THREE.Vector3(0,1.25,0));
    const delta=anchor.clone().sub(origin),distance=delta.length();
    if(distance>.01){const pull=delta.normalize();velocity.addScaledVector(pull,dt*10.5);velocity.y+=dt*2;}
    state.hookTime-=dt;
    const pts=new Float32Array([origin.x,origin.y,origin.z,anchor.x,anchor.y,anchor.z]);
    ropeLine.geometry.setAttribute('position',new THREE.BufferAttribute(pts,3));ropeLine.geometry.attributes.position.needsUpdate=true;ropeLine.material.opacity=.9;
    if(distance<2.5||state.hookTime<=0){state.hookTarget=null;state.hookTime=0;}
  } else ropeLine.material.opacity=Math.max(0,ropeLine.material.opacity-dt*5);
  anchors.forEach((a,i)=>{a.group.rotation.y+=dt*(.45+i*.03);a.ring.rotation.z+=dt*.7;a.ring2.rotation.x-=dt*.35;a.core.scale.setScalar(1+Math.sin(state.time*3+i)*.08);});
}
function collide(previousY) {
  let landing=null;
  for(const p of platforms) {
    const insideX=Math.abs(player.position.x-p.x)<=p.w*.5-.22,insideZ=Math.abs(player.position.z-p.z)<=p.d*.5-.22;
    if(!insideX||!insideZ)continue;
    if(velocity.y<=0&&previousY>=p.y-.03&&player.position.y<=p.y+.18){if(!landing||p.y>landing.y)landing=p;}
    if(state.grounded&&Math.abs(player.position.y-p.y)<.08)landing=p;
  }
  if(landing){player.position.y=landing.y;velocity.y=0;state.grounded=true;if(landing.checkpoint)state.lastCheckpoint.set(landing.x,landing.y,landing.z);
    if(landing.beacon&&state.restored>=state.questGoal&&!state.questComplete){state.questComplete=true;toast('Bölge uyandı! Uzak adalar görünür oldu.');sound(880,.48,'sine');updateQuest();saveProgress();}
  } else state.grounded=false;
}
function updateCharacter(dt) {
  const amount=Math.hypot(state.moveX,state.moveY);
  const forward=new THREE.Vector3(Math.sin(state.cameraYaw),0,-Math.cos(state.cameraYaw));
  const right=new THREE.Vector3(Math.cos(state.cameraYaw),0,Math.sin(state.cameraYaw));
  const move=new THREE.Vector3().addScaledVector(right,state.moveX).addScaledVector(forward,-state.moveY);if(move.lengthSq()>1)move.normalize();
  const speed=6.4,accel=amount>.05?9:7;
  velocity.x+=(move.x*speed-velocity.x)*Math.min(1,dt*accel);velocity.z+=(move.z*speed-velocity.z)*Math.min(1,dt*accel);
  if(amount<.04){velocity.x*=Math.pow(.04,dt);velocity.z*=Math.pow(.04,dt);}
  const before=player.position.y;velocity.y-=21.5*dt;player.position.addScaledVector(velocity,dt);collide(before);
  if(amount>.05)player.rotation.y=Math.atan2(move.x,move.z);
  if(player.position.y<-18){player.position.copy(state.lastCheckpoint);player.position.y+=.02;velocity.set(0,0,0);state.grounded=true;toast('Yankı noktasına döndün.');}
  const stride=Math.sin(state.time*(amount>.1?11:2.2));
  playerParts.body.rotation.z=amount>.08?-.05:0;
  playerParts.scarf.rotation.x=-.22+Math.sin(state.time*7)*.18+Math.max(0,velocity.y)*.025;
  playerParts.scarfTip.rotation.y=Math.sin(state.time*8)*.3;
  playerParts.glow.material.emissiveIntensity=1.25+Math.sin(state.time*4)*.35;
  for(const limb of playerParts.limbs){limb.pivot.rotation.x=state.grounded?stride*(limb.isArm ? 0.55 : 0.72)*Math.min(1,amount):(limb.isArm?-.65:.45);limb.pivot.rotation.z=limb.side*(limb.isArm ? 0.06 : 0.025);}
}
function updateCamera(dt) {
  const focus=player.position.clone().add(new THREE.Vector3(0,1.2,0)),distance=8.5;
  const offset=new THREE.Vector3(-Math.sin(state.cameraYaw)*distance,3.6+state.cameraPitch*3.2,Math.cos(state.cameraYaw)*distance);
  camera.position.lerp(focus.add(offset),Math.min(1,dt*4.8));camera.lookAt(player.position.x,player.position.y+1.2,player.position.z);
}
function update(dt) {
  if(state.paused||!state.started)return;
  state.time+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}
  updateCharacter(dt);revealWorld(dt);updateRope(dt);updateCamera(dt);
}
function beginGame(){state.started=true;state.paused=false;$('#start-screen').classList.add('hidden');$('#pause-screen').classList.add('hidden');sound(520,.24,'sine');toast('Hareket için sol kontrolü kullan.');}
function pauseGame(){if(!state.started)return;state.paused=true;$('#pause-screen').classList.remove('hidden');}
function resumeGame(){state.paused=false;$('#pause-screen').classList.add('hidden');}
function restartGame(){player.position.copy(state.lastCheckpoint);velocity.set(0,0,0);state.grounded=true;state.paused=false;state.started=true;$('#pause-screen').classList.add('hidden');toast('Yolculuk yeniden başladı.');}
function bindControls() {
  const joy=$('#joystick'),knob=$('#joy-knob');let pointer=null;const radius=38;
  const setJoy=(e)=>{const r=joy.getBoundingClientRect();let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.hypot(x,y)||1;if(l>radius){x=x/l*radius;y=y/l*radius;}state.moveX=x/radius;state.moveY=y/radius;knob.style.transform='translate('+x+'px,'+y+'px)';};
  joy.addEventListener('pointerdown',(e)=>{e.preventDefault();pointer=e.pointerId;joy.setPointerCapture(pointer);setJoy(e);});
  joy.addEventListener('pointermove',(e)=>{if(e.pointerId===pointer)setJoy(e);});
  const endJoy=(e)=>{if(pointer!==null&&e&&e.pointerId!==pointer)return;pointer=null;state.moveX=0;state.moveY=0;knob.style.transform='translate(0,0)';};
  joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);joy.addEventListener('lostpointercapture',endJoy);
  $('#jump-button').addEventListener('pointerdown',(e)=>{e.preventDefault();if(state.started&&!state.paused&&state.grounded){velocity.y=8.7;state.grounded=false;sound(390,.12,'triangle');}});
  $('#tether-button').addEventListener('pointerdown',(e)=>{e.preventDefault();fireTether();});
  $('#play-button').addEventListener('click',beginGame);$('#pause-button').addEventListener('click',pauseGame);
  $('#resume-button').addEventListener('click',resumeGame);$('#restart-button').addEventListener('click',restartGame);$('#reload-button').addEventListener('click',()=>window.location.reload());
  let camPointer=null,lastX=0,lastY=0;
  renderer.domElement.addEventListener('pointerdown',(e)=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;camPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
  renderer.domElement.addEventListener('pointermove',(e)=>{if(e.pointerId!==camPointer||state.paused)return;state.cameraYaw-=(e.clientX-lastX)*.0045;state.cameraPitch=THREE.MathUtils.clamp(state.cameraPitch-(e.clientY-lastY)*.0025,.05,.75);lastX=e.clientX;lastY=e.clientY;});
  const endCam=(e)=>{if(e.pointerId===camPointer)camPointer=null;};renderer.domElement.addEventListener('pointerup',endCam);renderer.domElement.addEventListener('pointercancel',endCam);
  window.addEventListener('keydown',(e)=>{if(e.code==='Space'&&state.started&&!state.paused&&state.grounded){velocity.y=8.7;state.grounded=false;}if(e.code==='KeyE')fireTether();if(e.code==='Escape')state.paused?resumeGame():pauseGame();if(['KeyW','ArrowUp'].includes(e.code))state.moveY=-1;if(['KeyS','ArrowDown'].includes(e.code))state.moveY=1;if(['KeyA','ArrowLeft'].includes(e.code))state.moveX=-1;if(['KeyD','ArrowRight'].includes(e.code))state.moveX=1;});
  window.addEventListener('keyup',(e)=>{if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))state.moveY=0;if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code))state.moveX=0;});
}
function resize(){if(!renderer||!camera)return;camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(window.innerWidth,window.innerHeight);}
function boot() {
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(54,window.innerWidth/window.innerHeight,.1,600);
  createRenderer();createLighting();createWorld();player=createCharacter();player.position.set(0,.02,0);state.lastCheckpoint.set(0,0,0);
  ropeLine=makeRope();clock=new THREE.Clock();bindControls();loadProgress();updateQuest();
  renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.035);if(state.started&&!state.paused)update(dt);renderer.render(scene,camera);});
  updateCamera(1);$('#loading').style.opacity='0';window.setTimeout(()=>{$('#loading').style.display='none';},450);
}
try{boot();}catch(error){showError(error);}
