import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (selector) => document.querySelector(selector);
const worldHost = $('#world');
const state = {
  started:false, paused:false, grounded:true, moveX:0, moveY:0,
  cameraYaw:Math.PI/2, cameraPitch:0.24, restored:0, questGoal:7,
  questComplete:false, hookTarget:null, hookLength:0, hookTime:0,
  lastCheckpoint:new THREE.Vector3(0,0,0), time:0,
  settingsWasPaused:false
};
const settings = { moveSensitivity:1, cameraSensitivity:1, musicVolume:0.35, sfxVolume:0.7, motionBlur:false, graphicsQuality:'medium' };
let renderer,scene,camera,player,playerParts,ropeLine,clock,composer,afterimagePass,proceduralMaps,cubeCamera,cubeTarget,reflectionOrb,reflectionFrame=0,reflector,sunLight;
let platforms=[],anchors=[],worldObjects=[],ambientActors=[];
let toastTimer=0,audioContext=null,musicBus=null,musicTimer=null,musicStep=0;
const loader = new GLTFLoader();
const assetCache = new Map();
const velocity = new THREE.Vector3();
const palette=[0x7fc7b0,0xe6b66c,0x9c9de0,0xd78379,0x75b7d6,0xd8a6c8];

function showError(error){
  if($('#loading'))$('#loading').style.display='none';
  $('#error-detail').textContent=String(error&&(error.message||error.stack)||error).slice(0,500);
  $('#error-screen').classList.remove('hidden');
}
function toast(message){
  const el=$('#toast');el.textContent=message;el.classList.add('show');toastTimer=2.2;
}
function ensureAudio(){
  try{
    if(!audioContext)audioContext=new (window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended')audioContext.resume();
    if(!musicBus){musicBus=audioContext.createGain();musicBus.gain.value=settings.musicVolume;musicBus.connect(audioContext.destination);}
    return true;
  }catch(_){return false;}
}
function sound(frequency,length,type){
  try{
    if(!ensureAudio()||settings.sfxVolume<=0)return;
    const o=audioContext.createOscillator(),g=audioContext.createGain();
    o.type=type||'sine';o.frequency.setValueAtTime(frequency,audioContext.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(45,frequency*.66),audioContext.currentTime+length);
    g.gain.setValueAtTime(.0001,audioContext.currentTime);
    g.gain.exponentialRampToValueAtTime(.08*settings.sfxVolume,audioContext.currentTime+.025);
    g.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+length);
    o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+length+.03);
  }catch(_){}
}
function playMusicPhrase(){
  if(!ensureAudio()||settings.musicVolume<=0)return;
  const notes=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,587.33,698.46,587.33,493.88,587.33,783.99,659.25];
  const base=audioContext.currentTime+.08;
  notes.forEach((frequency,index)=>{
    const start=base+index*0.82;
    const osc=audioContext.createOscillator(),gain=audioContext.createGain(),filter=audioContext.createBiquadFilter();
    osc.type='sine';osc.frequency.setValueAtTime(frequency,start);
    filter.type='lowpass';filter.frequency.setValueAtTime(1250,start);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(.026*settings.musicVolume,start+.11);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.76);
    osc.connect(filter);filter.connect(gain);gain.connect(musicBus);
    osc.start(start);osc.stop(start+.8);
    if(index%4===0){
      const pad=audioContext.createOscillator(),pg=audioContext.createGain();
      pad.type='triangle';pad.frequency.setValueAtTime(frequency/2,start);
      pg.gain.setValueAtTime(.0001,start);pg.gain.exponentialRampToValueAtTime(.008*settings.musicVolume,start+.45);
      pg.gain.exponentialRampToValueAtTime(.0001,start+3.1);
      pad.connect(pg);pg.connect(musicBus);pad.start(start);pad.stop(start+3.2);
    }
  });
  musicTimer=window.setTimeout(playMusicPhrase,notes.length*820);
}
function startMusic(){
  if(!ensureAudio())return;
  if(musicTimer)window.clearTimeout(musicTimer);
  musicTimer=window.setTimeout(playMusicPhrase,140);
}
function applyAudioSettings(){
  if(ensureAudio()&&musicBus)musicBus.gain.setTargetAtTime(settings.musicVolume,audioContext.currentTime,.08);
  if(settings.musicVolume>0&&state.started&&!musicTimer)startMusic();
  if(settings.musicVolume===0&&musicTimer){window.clearTimeout(musicTimer);musicTimer=null;}
}
function saveSettings(){
  try{localStorage.setItem('sketchfall-settings-v2',JSON.stringify(settings));}catch(_){}
}
function loadSettings(){
  try{
    const saved=JSON.parse(localStorage.getItem('sketchfall-settings-v2')||'null');
    if(saved){for(const key of ['moveSensitivity','cameraSensitivity','musicVolume','sfxVolume'])if(Number.isFinite(Number(saved[key])))settings[key]=THREE.MathUtils.clamp(Number(saved[key]),key.includes('Sensitivity') ? 0.4 : 0,key.includes('Sensitivity') ? 2 : 1);settings.motionBlur=!!saved.motionBlur;if(['low','medium','high'].includes(saved.graphicsQuality))settings.graphicsQuality=saved.graphicsQuality;}
  }catch(_){}
  refreshSettingsUI();
}
function refreshSettingsUI(){
  const blurToggle=$('#motion-blur');if(blurToggle)blurToggle.checked=!!settings.motionBlur;
  const quality=$('#graphics-quality');if(quality)quality.value=settings.graphicsQuality;
  const pairs=[
    ['move-sensitivity','move-sensitivity-value','moveSensitivity',v=>v.toFixed(1)+'×'],
    ['camera-sensitivity','camera-sensitivity-value','cameraSensitivity',v=>v.toFixed(1)+'×'],
    ['music-volume','music-volume-value','musicVolume',v=>Math.round(v*100)+'%'],
    ['sfx-volume','sfx-volume-value','sfxVolume',v=>Math.round(v*100)+'%']
  ];
  for(const [inputId,outputId,key,format] of pairs){
    const input=$('#'+inputId),output=$('#'+outputId);
    if(input)input.value=String(settings[key]);
    if(output)output.textContent=format(settings[key]);
  }
}
function bindSettings(){
  const pairs=[
    ['move-sensitivity','moveSensitivity'],['camera-sensitivity','cameraSensitivity'],
    ['music-volume','musicVolume'],['sfx-volume','sfxVolume']
  ];
  for(const [id,key] of pairs){
    $('#'+id).addEventListener('input',event=>{
      settings[key]=Number(event.target.value);
      refreshSettingsUI();saveSettings();applyAudioSettings();
      if(key==='sfxVolume'&&settings.sfxVolume>0)sound(640,.08,'sine');
    });
  }
  const quality=$('#graphics-quality');if(quality)quality.addEventListener('change',()=>{settings.graphicsQuality=quality.value;saveSettings();applyGraphicsSettings();toast('Grafik seviyesi: '+({low:'Düşük',medium:'Orta',high:'Yüksek'}[settings.graphicsQuality]));});
  const blur=$('#motion-blur');if(blur)blur.addEventListener('change',()=>{settings.motionBlur=blur.checked;saveSettings();if(settings.motionBlur&&settings.graphicsQuality!=='low')setupMotionBlur();else clearMotionBlur();toast(settings.motionBlur&&settings.graphicsQuality!=='low'?'Hareket izi açıldı.':'Hareket izi kapatıldı.');});
  const open=()=>{state.settingsWasPaused=state.paused;state.paused=true;$('#pause-screen').classList.add('hidden');$('#settings-screen').classList.remove('hidden');refreshSettingsUI();};
  const close=()=>{$('#settings-screen').classList.add('hidden');state.paused=state.settingsWasPaused;if(state.paused&&state.started)$('#pause-screen').classList.remove('hidden');};
  $('#settings-button').addEventListener('click',open);
  $('#menu-settings-button').addEventListener('click',open);
  $('#pause-settings-button').addEventListener('click',open);
  $('#close-settings-button').addEventListener('click',close);
  $('#reset-settings-button').addEventListener('click',()=>{
    Object.assign(settings,{moveSensitivity:1,cameraSensitivity:1,musicVolume:.35,sfxVolume:.7,motionBlur:false,graphicsQuality:'medium'});
    refreshSettingsUI();saveSettings();applyAudioSettings();applyGraphicsSettings();clearMotionBlur();toast('Ayarlar sıfırlandı.');
  });
}
function makeDataTexture(data,size){
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate=true;return texture;
}
function createProceduralMaps(){
  const size=128,count=size*size,heights=new Float32Array(count),noiseData=new Uint8Array(count*4);
  const roughData=new Uint8Array(count*4),aoData=new Uint8Array(count*4),normalData=new Uint8Array(count*4);
  let seed=981723;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967295;};
  const coarse=new Float32Array(16*16);for(let i=0;i<coarse.length;i++)coarse[i]=random();
  const mid=new Float32Array(32*32);for(let i=0;i<mid.length;i++)mid[i]=random();
  const sample=(grid,n,x,y)=>{const gx=x*n,gy=y*n,ix=Math.floor(gx)%n,iy=Math.floor(gy)%n,fx=gx-Math.floor(gx),fy=gy-Math.floor(gy),smooth=t=>t*t*(3-2*t);
    const a=grid[iy*n+ix],b=grid[iy*n+(ix+1)%n],d=grid[((iy+1)%n)*n+ix],e=grid[((iy+1)%n)*n+(ix+1)%n];
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,smooth(fx)),THREE.MathUtils.lerp(d,e,smooth(fx)),smooth(fy));};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,u=x/size,v=y/size;
    const h=sample(coarse,16,u,v)*.52+sample(mid,32,u,v)*.28+random()*.20;heights[i]=h;
    const n=Math.round(h*255),edge=Math.min(x,y,size-1-x,size-1-y)/(size*.16);
    noiseData.set([n,n,n,255],i*4);
    const rough=Math.round(142+h*76);roughData.set([rough,rough,rough,255],i*4);
    const ao=Math.round(178+Math.min(1,edge)*65-h*18);aoData.set([ao,ao,ao,255],i*4);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,l=heights[y*size+(x+size-1)%size],r=heights[y*size+(x+1)%size],d=heights[((y+size-1)%size)*size+x],u=heights[((y+1)%size)*size+x];
    const nx=(l-r)*3.1,ny=(d-u)*3.1,nz=1,len=Math.hypot(nx,ny,nz);
    normalData.set([Math.round((nx/len*.5+.5)*255),Math.round((ny/len*.5+.5)*255),Math.round((nz/len*.5+.5)*255),255],i*4);
  }
  proceduralMaps={noise:makeDataTexture(noiseData,size),roughness:makeDataTexture(roughData,size),ao:makeDataTexture(aoData,size),normal:makeDataTexture(normalData,size)};
  for(const t of Object.values(proceduralMaps))t.repeat.set(2.5,2.5);
}
function pbrMaterial(color,roughness=.82,metalness=.03,extra={}){
  const material=new THREE.MeshPhysicalMaterial({color,roughness,metalness,normalMap:proceduralMaps?.normal||null,
    roughnessMap:proceduralMaps?.roughness||null,aoMap:proceduralMaps?.ao||null,aoMapIntensity:.65,
    bumpMap:proceduralMaps?.noise||null,bumpScale:.018,normalScale:new THREE.Vector2(.48,.48),
    clearcoat:.16,clearcoatRoughness:.48,...extra});
  return material;
}
function addSoftVolumetricFog(){
  const fogMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:{value:0},uTint:{value:new THREE.Color(0xcbdce0)},uOpacity:{value:.105}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec2 vUv;uniform float uTime;uniform vec3 uTint;uniform float uOpacity;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
      void main(){vec2 uv=vUv;float n=noise(uv*5.0+vec2(uTime*.012,-uTime*.006));n+=.45*noise(uv*11.0-vec2(uTime*.018,uTime*.009));
      float edge=smoothstep(0.0,.18,uv.y)*(1.0-smoothstep(.72,1.0,uv.y));
      float a=clamp((n-.42)*uOpacity*2.2*edge,0.0,.13);if(a<.004)discard;gl_FragColor=vec4(uTint,a);}`});
  for(let i=0;i<3;i++){const plane=new THREE.Mesh(new THREE.PlaneGeometry(125,78),fogMaterial);plane.rotation.x=-Math.PI/2;
    plane.position.set(42+i*9,-4+i*3,-2-i*8);plane.renderOrder=2+i;scene.add(plane);}
  worldObjects.push({fogMaterial});
}
function setupMotionBlur(){
  if(composer||!settings.motionBlur||!renderer)return;
  composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
  afterimagePass=new AfterimagePass(.88);composer.addPass(afterimagePass);composer.addPass(new OutputPass());
  composer.setSize(window.innerWidth,window.innerHeight);
}
function clearMotionBlur(){
  if(!composer)return;composer.passes.forEach(pass=>pass.dispose?.());composer.dispose();composer=null;afterimagePass=null;
}
function createReflectionFeatures(){
  const waterGeo=new THREE.PlaneGeometry(7.5,7.5);
  reflector=new Reflector(waterGeo,{clipBias:.003,textureWidth:256,textureHeight:256,color:0x718d94,multisample:0});
  reflector.rotation.x=-Math.PI/2;reflector.position.set(29.5,7.08,9.5);scene.add(reflector);
  const waterRimGeometry=new THREE.TorusGeometry(5.2,.16,8,48);waterRimGeometry.setAttribute('uv2',waterRimGeometry.attributes.uv);
  const waterRim=new THREE.Mesh(waterRimGeometry,pbrMaterial(0x8ca9a4,.34,.22,{clearcoat:.75,clearcoatRoughness:.18}));
  waterRim.rotation.x=Math.PI/2;waterRim.position.set(29.5,7.02,9.5);scene.add(waterRim);
  const orbGeo=new THREE.IcosahedronGeometry(.7,2);
  cubeTarget=new THREE.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  cubeTarget.texture.mapping=THREE.CubeReflectionMapping;
  cubeCamera=new THREE.CubeCamera(.1,100,cubeTarget);cubeCamera.position.set(47.6,14.4,2.8);scene.add(cubeCamera);
  const orbMat=new THREE.MeshPhysicalMaterial({color:0x9fd7e5,metalness:.55,roughness:.16,clearcoat:1,clearcoatRoughness:.08,envMap:cubeTarget.texture,envMapIntensity:1.15});
  reflectionOrb=new THREE.Mesh(orbGeo,orbMat);reflectionOrb.position.set(47.6,14.1,2.8);reflectionOrb.castShadow=true;scene.add(reflectionOrb);
}
function updateDynamicReflections(){
  if(!cubeCamera||!reflectionOrb)return;
  reflectionFrame=(reflectionFrame+1)%24;if(reflectionFrame!==0)return;
  const distance=camera.position.distanceTo(reflectionOrb.position);if(distance>45)return;
  reflectionOrb.visible=false;if(reflector)reflector.visible=false;cubeCamera.position.copy(reflectionOrb.position);cubeCamera.update(renderer,scene);if(reflector)reflector.visible=true;reflectionOrb.visible=true;
}
function applyGraphicsSettings(){
  if(!renderer)return;
  const quality=settings.graphicsQuality||'medium';
  const cap=quality==='high'?1.5:quality==='low'?1:1.2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,cap));
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.shadowMap.enabled=quality!=='low';
  if(sunLight){const resolution=quality==='high'?1536:quality==='low'?512:1024;sunLight.shadow.mapSize.set(resolution,resolution);sunLight.shadow.needsUpdate=true;}
  if(reflector)reflector.visible=quality!=='low';
  if(settings.motionBlur&&quality==='low')clearMotionBlur();
  if(settings.motionBlur&&quality!=='low'&&!composer)setupMotionBlur();
}
function createRenderer(){
  renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',depth:true,stencil:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.2));
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.10;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=true;
  renderer.domElement.setAttribute('aria-label','Sketchfall 3D oyun alanı');
  renderer.domElement.style.touchAction='none';
  worldHost.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();showError('Grafik bağlantısı kesildi. Oyunu yeniden başlat.');});
}
function createLighting(){
  scene.background=new THREE.Color(0xaebfc8);scene.fog=new THREE.FogExp2(0xb9cbd0,.0105);
  scene.add(new THREE.HemisphereLight(0xeaf4f4,0x53616b,1.25));
  const sun=new THREE.DirectionalLight(0xffc98f,3.35);sunLight=sun;sun.position.set(-34,10,28);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-48;sun.shadow.camera.right=48;sun.shadow.camera.top=48;sun.shadow.camera.bottom=-48;
  sun.shadow.camera.near=.5;sun.shadow.camera.far=130;sun.shadow.bias=-.00025;sun.shadow.normalBias=.035;sun.shadow.radius=4;scene.add(sun);
  const fill=new THREE.DirectionalLight(0x8bc7da,.38);fill.position.set(25,12,-18);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffe1b3,.55);rim.position.set(12,18,35);scene.add(rim);
}
function mat(color,roughness,metalness,extra){
  return new THREE.MeshStandardMaterial({color,roughness:roughness === undefined ? 0.78 : roughness,metalness:metalness === undefined ? 0.02 : metalness,...(extra||{})});
}
function pencilStrokes(parent,width,depth,count,seed){
  const pts=[];let s=seed||17;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967295;};
  for(let i=0;i<count;i++){const x=(rnd()-.5)*width*.92,z=(rnd()-.5)*depth*.92,dx=(rnd()-.5)*width*.32,dz=(rnd()-.5)*depth*.32;pts.push(x,.008,z,x+dx,.009,z+dz);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  const lines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x313945,transparent:true,opacity:.35}));parent.add(lines);return lines;
}
function createPlatform(spec,index){
  const group=new THREE.Group();group.position.set(spec.x,spec.y,spec.z);scene.add(group);
  const color=new THREE.Color(spec.color||palette[index%palette.length]),sketchColor=new THREE.Color(0xc7c7c0);
  const topMaterial=pbrMaterial(sketchColor,.92,.02),sideMaterial=pbrMaterial(0x7d858c,.88,.025);
  const boxGeometry=new THREE.BoxGeometry(spec.w,.62,spec.d);boxGeometry.setAttribute('uv2',boxGeometry.attributes.uv);
  const box=new THREE.Mesh(boxGeometry,[sideMaterial,sideMaterial,topMaterial,sideMaterial,sideMaterial,sideMaterial]);
  box.position.y=-.31;box.castShadow=true;box.receiveShadow=true;group.add(box);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(spec.w,.62,spec.d)),new THREE.LineBasicMaterial({color:0x333b47,transparent:true,opacity:.82}));
  edges.position.y=-.31;group.add(edges);
  const topGeometry=new THREE.PlaneGeometry(spec.w*.94,spec.d*.94);topGeometry.setAttribute('uv2',topGeometry.attributes.uv);
  const top=new THREE.Mesh(topGeometry,pbrMaterial(0xd2d0c9,.99,0,{transparent:true,opacity:.45,depthWrite:false}));
  top.rotation.x=-Math.PI/2;top.position.y=.006;group.add(top);
  const sketch=pencilStrokes(group,spec.w,spec.d,Math.floor(spec.w*spec.d*.45),index+91);
  const underGeo=new THREE.ConeGeometry(Math.max(spec.w,spec.d)*.43,2.8+(index%3)*.55,6);underGeo.setAttribute('uv2',underGeo.attributes.uv);
  const under=new THREE.Mesh(underGeo,pbrMaterial(0x7f858a,.9,.015));
  under.position.y=-1.75;under.rotation.y=index*.7;under.castShadow=true;group.add(under);
  const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.27+(index%3)*.07),new THREE.MeshPhysicalMaterial({color,roughness:.23,metalness:.32,clearcoat:1,clearcoatRoughness:.12,emissive:color,emissiveIntensity:.18}));
  crystal.position.set(0,-2.9,0);group.add(crystal);
  const p={group,x:spec.x,y:spec.y,z:spec.z,w:spec.w,d:spec.d,color,sketchColor,topMaterial,sideMaterial,edgeMaterial:edges.material,top,sketch,under,crystal,reveal:0,restored:false,checkpoint:!!spec.checkpoint,beacon:!!spec.beacon};
  platforms.push(p);return p;
}
function createAnchor(x,y,z,index){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);const color=new THREE.Color(0xf3d28d);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.22,1),mat(0xffefc0,.2,.2,{emissive:color,emissiveIntensity:1.5}));group.add(core);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.027,8,32),new THREE.MeshBasicMaterial({color:0xf3d28d}));ring.rotation.x=Math.PI/2;group.add(ring);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(.65,.012,6,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55}));ring2.rotation.y=index*.7;group.add(ring2);
  anchors.push({group,core,ring,ring2,used:false});
}
function createMonument(x,y,z,height,index){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const stone=mat(0xc7c8c1,.93,0),dark=mat(0x59616a,.9,0);
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(.82,height,.82),stone);pillar.position.y=height/2;pillar.castShadow=true;pillar.receiveShadow=true;group.add(pillar);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(1.2,.18,1.2),dark);cap.position.y=height;group.add(cap);
  const line=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.82,height,.82)),new THREE.LineBasicMaterial({color:0x343c49,transparent:true,opacity:.45}));line.position.y=height/2;group.add(line);
  const rune=new THREE.Mesh(new THREE.TorusGeometry(.3,.035,7,24),mat(palette[index%palette.length],.4,.1,{emissive:palette[index%palette.length],emissiveIntensity:.2}));
  rune.position.y=height+.2;rune.rotation.x=Math.PI/2;group.add(rune);worldObjects.push({group,rune});
}
function createClouds(){
  const cm=new THREE.MeshStandardMaterial({color:0xf1eee8,roughness:1,transparent:true,opacity:.24,depthWrite:false});
  for(let i=0;i<34;i++){const g=new THREE.Group();g.position.set((i*17%150)-55,-7-(i%4)*1.7,(i*29%100)-45);
    for(let j=0;j<3;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(2.2+((i+j)%3)*.6,8,6),cm);puff.position.set((j-1)*1.6,(j%2)*.35,(j-1)*.7);puff.scale.y=.45;g.add(puff);}scene.add(g);}
}
function createParticles(){
  const count=180,pos=new Float32Array(count*3);
  for(let i=0;i<count;i++){pos[i*3]=(Math.random()-.5)*90;pos[i*3+1]=Math.random()*24-3;pos[i*3+2]=(Math.random()-.5)*60;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xffe7b1,size:.075,transparent:true,opacity:.72,sizeAttenuation:true})));
}
function createCharacter(){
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
  const makeLimb=(x,y,isArm,side)=>{const pivot=new THREE.Group();pivot.position.set(x,y,0);const length = isArm ? 0.54 : 0.66;const m=new THREE.Mesh(new THREE.CapsuleGeometry(isArm ? 0.085 : 0.105,length,3,7),isArm?leather:darkCloth);m.position.y=-length*.48;m.castShadow=true;pivot.add(m);root.add(pivot);limbs.push({pivot,isArm,side});};
  makeLimb(-.37,1.38,true,-1);makeLimb(.37,1.38,true,1);makeLimb(-.16,.73,false,-1);makeLimb(.16,.73,false,1);
  scene.add(root);playerParts={root,body,scarf,scarfTip,limbs,glow,external:false,mixer:null,actions:{},activeAction:null};return root;
}
function createWorld(){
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
async function getAsset(pack,file){
  const key=pack+'/'+file;
  if(!assetCache.has(key))assetCache.set(key,loader.loadAsync('./assets/quaternius/'+key));
  return assetCache.get(key);
}
function fitModel(model,height){
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const factor=height/Math.max(.001,size.y);model.scale.multiplyScalar(factor);
  model.position.x-=center.x*factor;model.position.z-=center.z*factor;model.position.y-=box.min.y*factor;
}
async function loadHeroModel(){
  try{
    const gltf=await getAsset('platformer_game_pack','Character.glb');
    const model=gltf.scene.clone(true);fitModel(model,1.95);
    player.clear();player.add(model);playerParts.external=true;
    if(gltf.animations&&gltf.animations.length){
      playerParts.mixer=new THREE.AnimationMixer(model);
      const allowed=gltf.animations.filter(clip=>/(idle|stand|walk|run|jog|jump|fall|land|climb|sprint|move|vault|hop)/i.test(clip.name)&&!/(attack|shoot|gun|death|hit|punch|kick|fight|combat)/i.test(clip.name));
      const find=pattern=>allowed.find(clip=>pattern.test(clip.name));
      const clips={idle:find(/idle|stand/i),run:find(/run|jog|walk/i),jump:find(/jump|fall|hop/i),land:find(/land/i)};
      for(const [name,clip] of Object.entries(clips))if(clip)playerParts.actions[name]=playerParts.mixer.clipAction(clip);
      const initial=playerParts.actions.idle||playerParts.actions.run||playerParts.actions.jump;
      if(initial){initial.play();playerParts.activeAction=initial;}
    }
    toast('Yeni 3D karakter yüklendi.');
  }catch(error){console.warn('Hero model fallback:',error);}
}
function upgradeModelMaterials(model){
  model.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.receiveShadow=true;
    const upgrade=source=>{
      if(!source||source.isMeshPhysicalMaterial)return source;
      const material=new THREE.MeshPhysicalMaterial().copy(source);
      material.clearcoat=.12;material.clearcoatRoughness=.55;material.envMapIntensity=.75;
      if(!material.roughnessMap)material.roughnessMap=proceduralMaps.roughness;
      material.needsUpdate=true;return material;
    };
    node.material=Array.isArray(node.material)?node.material.map(upgrade):upgrade(node.material);
  });
}
async function placeModel(pack,file,x,y,z,height,rotation=0){
  try{
    const gltf=await getAsset(pack,file),model=gltf.scene.clone(true);
    upgradeModelMaterials(model);fitModel(model,height);model.position.add(new THREE.Vector3(x,y,z));model.rotation.y=rotation;scene.add(model);
    return model;
  }catch(error){console.warn('Optional model skipped:',pack+'/'+file,error);return null;}
}
async function loadEnvironmentModels(){
  const jobs=[];
  const trees=[[-3,0,-3],[3,0,3],[15,4.4,3.5],[19,4.4,-1.2],[34,8.6,-6.3],[38,9.7,1.6],[48,11.9,5],[57,14.3,-6],[84,17.5,2.8],[91,18.7,5.5]];
  trees.forEach((p,i)=>jobs.push(placeModel('platformer_game_pack','Tree.glb',p[0],p[1],p[2],3.2+(i%3)*.6,i*.7)));
  const bushes=[[-2.8,0,2.8],[2.8,0,-2.8],[17.6,4.4,4.8],[33,8.6,-2.5],[46,11.9,1.0],[59,14.3,-1.8]];
  bushes.forEach((p,i)=>jobs.push(placeModel('platformer_game_pack',i%2?'Bush_Fruit.glb':'Bush.glb',p[0],p[1],p[2],.9+i%3*.15,i*.5)));
  jobs.push(placeModel('platformer_game_pack','Bridge_Small.glb',11.4,2.75,-3.1,1.7,.45));
  jobs.push(placeModel('platformer_game_pack','Bridge_Modular.glb',31.9,8.1,-3.5,2.0,-.25));
  jobs.push(placeModel('platformer_game_pack','Tower.glb',57.5,14.3,-6.3,6.2,0));
  jobs.push(placeModel('platformer_game_pack','Goal_Flag.glb',59.3,14.3,-3.5,2.0,0));
  jobs.push(placeModel('platformer_game_pack','Cloud_1.glb',10,4.2,-12,2.6,0));
  jobs.push(placeModel('platformer_game_pack','Cloud_2.glb',39,10.5,-16,3.2,0));
  jobs.push(placeModel('platformer_game_pack','Plant_Large.glb',22,6.6,-10.5,1.2,1.2));
  jobs.push(placeModel('platformer_game_pack','RockPlatforms_1.glb',67,13.1,-4,2.8,.3));
  jobs.push(placeModel('platformer_game_pack','RockPlatforms_2.glb',78,16,-6,2.8,-.4));
  jobs.push(placeModel('real_time_strategy_pack','Market_FirstAge_Level1.glb',84,17.5,-5.4,3.1,Math.PI/2));
  jobs.push(placeModel('real_time_strategy_pack','Windmill_FirstAge.glb',94,18.7,6,4.8,.5));
  jobs.push(placeModel('medieval_village_pack','House_1.glb',43.1,10.8,6.4,3.1,Math.PI));
  jobs.push(placeModel('modular_medieval_buildings_pack','Tower.glb',25.7,6.5,4.2,4.0,0));
  const animals=[
    ['Deer.glb',31.5,7.6,0.5,1.4],['Fox.glb',75,16,0.4,1.0]
  ];
  for(const [file,x,y,z,h] of animals){
    try{
      const gltf=await getAsset('animals_pack',file),model=gltf.scene.clone(true);fitModel(model,h);model.position.add(new THREE.Vector3(x,y,z));scene.add(model);
      let mixer=null,action=null;
      const safe=gltf.animations?.filter(a=>/(idle|walk|run|graze|look|stand)/i.test(a.name)&&!/(attack|death|hit)/i.test(a.name))||[];
      if(safe.length){mixer=new THREE.AnimationMixer(model);action=mixer.clipAction(safe.find(a=>/idle|graze|stand/i.test(a.name))||safe[0]);action.play();}
      ambientActors.push({model,mixer,base:new THREE.Vector3(x,y,z),phase:Math.random()*Math.PI*2});
    }catch(error){console.warn('Animal model skipped',error);}
  }
  await Promise.allSettled(jobs);
}
function updateAmbient(dt){
  for(const actor of ambientActors){
    if(actor.mixer)actor.mixer.update(dt);
    actor.model.position.x=actor.base.x+Math.sin(state.time*.35+actor.phase)*.35;
    actor.model.position.z=actor.base.z+Math.cos(state.time*.28+actor.phase)*.3;
    actor.model.rotation.y=Math.sin(state.time*.35+actor.phase)*.2;
  }
}
function updateQuest(){
  const count=Math.min(state.restored,state.questGoal);
  $('#quest-count').textContent=state.questComplete?'İlk bölge tamamlandı · yeni yollar açıldı':'Renkleri uyandır: '+count+' / '+state.questGoal;
  $('#quest-progress').style.width=(count/state.questGoal*100)+'%';
  $('#quest-title').textContent=state.questComplete?'İlk ışığı buldun!':'İlk köprüyü canlandır';
}
function saveProgress(){
  try{localStorage.setItem('sketchfall-save-v1',JSON.stringify({restored:state.restored,questComplete:state.questComplete,checkpoint:state.lastCheckpoint.toArray()}));}catch(_){}
}
function loadProgress(){
  try{const s=JSON.parse(localStorage.getItem('sketchfall-save-v1')||'null');if(!s)return;state.restored=Math.max(0,Math.min(platforms.length,Number(s.restored)||0));state.questComplete=!!s.questComplete;if(Array.isArray(s.checkpoint)&&s.checkpoint.length===3)state.lastCheckpoint.fromArray(s.checkpoint);updateQuest();}catch(_){}
}
function revealWorld(dt){
  for(const p of platforms){
    const d=Math.hypot(player.position.x-p.x,player.position.z-p.z),target=d<8.5?1:0;p.reveal+=(target-p.reveal)*Math.min(1,dt*1.6);
    p.topMaterial.color.copy(p.sketchColor).lerp(p.color,p.reveal);
    p.sideMaterial.color.setHex(0x7d858c).lerp(p.color,p.reveal*.82);
    if(p.edgeMaterial)p.edgeMaterial.color.setHex(0x333b47).lerp(new THREE.Color(p.color).multiplyScalar(.72),p.reveal);
    p.top.material.color.setHex(0x718b5b).lerp(p.color,p.reveal*.22);
    p.sketch.material.opacity=.08*(1-p.reveal);p.under.material.color.setHex(0x555c56).lerp(p.color,p.reveal*.22);
    if(p.crystal)p.crystal.material.emissiveIntensity=.18+p.reveal*.65;
    if(!p.restored&&d<4.2){p.restored=true;state.restored++;if(p.checkpoint){state.lastCheckpoint.set(p.x,p.y,p.z);saveProgress();}
      sound(540+(state.restored%5)*75,.24,'sine');toast('Çizim canlandı · yeni renk bulundu!');updateQuest();saveProgress();}
  }
  for(const o of worldObjects){if(o.rune){const d=Math.hypot(player.position.x-o.group.position.x,player.position.z-o.group.position.z),r=d<13?1:0;o.rune.material.emissiveIntensity=.2+r;o.rune.scale.setScalar(1+Math.sin(state.time*2.2)*.06);}if(o.fogMaterial)o.fogMaterial.uniforms.uTime.value=state.time;}
}
function nearestAnchor(){let target=null,best=19;for(const a of anchors){const d=player.position.distanceTo(a.group.position);if(d<best){best=d;target=a;}}return target;}
function fireTether(){
  if(!state.started||state.paused)return;const target=nearestAnchor();if(!target){toast('Yankı noktası biraz daha uzakta.');return;}
  state.hookTarget=target;state.hookTime=1.55;sound(720,.18,'triangle');toast('Yankı bağlantısı kuruldu!');
}
function makeRope(){
  const geo=new THREE.BufferGeometry();geo.setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xf5d28e,transparent:true,opacity:0}));scene.add(line);return line;
}
function updateRope(dt){
  if(state.hookTarget&&state.hookTime>0){
    const anchor=state.hookTarget.group.position,origin=player.position.clone().add(new THREE.Vector3(0,1.25,0)),delta=anchor.clone().sub(origin),distance=delta.length();
    if(distance>.01){const pull=delta.normalize();velocity.addScaledVector(pull,dt*10.5);velocity.y+=dt*2;}
    state.hookTime-=dt;const pts=new Float32Array([origin.x,origin.y,origin.z,anchor.x,anchor.y,anchor.z]);
    ropeLine.geometry.setAttribute('position',new THREE.BufferAttribute(pts,3));ropeLine.geometry.attributes.position.needsUpdate=true;ropeLine.material.opacity=.9;
    if(distance<2.5||state.hookTime<=0){state.hookTarget=null;state.hookTime=0;}
  }else ropeLine.material.opacity=Math.max(0,ropeLine.material.opacity-dt*5);
  anchors.forEach((a,i)=>{a.group.rotation.y+=dt*(.45+i*.03);a.ring.rotation.z+=dt*.7;a.ring2.rotation.x-=dt*.35;a.core.scale.setScalar(1+Math.sin(state.time*3+i)*.08);});
}
function collide(previousY){
  let landing=null;
  for(const p of platforms){
    const insideX=Math.abs(player.position.x-p.x)<=p.w*.5-.22,insideZ=Math.abs(player.position.z-p.z)<=p.d*.5-.22;
    if(!insideX||!insideZ)continue;
    if(velocity.y<=0&&previousY>=p.y-.03&&player.position.y<=p.y+.18){if(!landing||p.y>landing.y)landing=p;}
    if(state.grounded&&Math.abs(player.position.y-p.y)<.08)landing=p;
  }
  if(landing){player.position.y=landing.y;velocity.y=0;state.grounded=true;if(landing.checkpoint)state.lastCheckpoint.set(landing.x,landing.y,landing.z);
    if(landing.beacon&&state.restored>=state.questGoal&&!state.questComplete){state.questComplete=true;toast('Bölge uyandı! Uzak adalar görünür oldu.');sound(880,.48,'sine');updateQuest();saveProgress();}
  }else state.grounded=false;
}
function updateCharacter(dt){
  const amount=Math.hypot(state.moveX,state.moveY);
  const forward=new THREE.Vector3(Math.sin(state.cameraYaw),0,-Math.cos(state.cameraYaw)),right=new THREE.Vector3(Math.cos(state.cameraYaw),0,Math.sin(state.cameraYaw));
  const move=new THREE.Vector3().addScaledVector(right,state.moveX).addScaledVector(forward,-state.moveY);if(move.lengthSq()>1)move.normalize();
  const speed=6.4,accel=amount>.05?9:7;velocity.x+=(move.x*speed-velocity.x)*Math.min(1,dt*accel);velocity.z+=(move.z*speed-velocity.z)*Math.min(1,dt*accel);
  if(amount<.04){velocity.x*=Math.pow(.04,dt);velocity.z*=Math.pow(.04,dt);}
  const before=player.position.y;velocity.y-=21.5*dt;player.position.addScaledVector(velocity,dt);collide(before);
  if(amount>.05)player.rotation.y=Math.atan2(move.x,move.z);
  if(player.position.y<-18){player.position.copy(state.lastCheckpoint);player.position.y+=.02;velocity.set(0,0,0);state.grounded=true;toast('Yankı noktasına döndün.');}
  if(playerParts.mixer){
    const desired=!state.grounded?(playerParts.actions.jump||playerParts.actions.land):(amount>.12?(playerParts.actions.run||playerParts.actions.idle):playerParts.actions.idle);
    if(desired&&desired!==playerParts.activeAction){if(playerParts.activeAction)playerParts.activeAction.fadeOut(.16);desired.reset().fadeIn(.16).play();playerParts.activeAction=desired;}
    playerParts.mixer.update(dt);
  }else{
    const stride=Math.sin(state.time*(amount>.1?11:2.2));
    playerParts.body.rotation.z=amount>.08?-.05:0;playerParts.scarf.rotation.x=-.22+Math.sin(state.time*7)*.18+Math.max(0,velocity.y)*.025;
    playerParts.scarfTip.rotation.y=Math.sin(state.time*8)*.3;playerParts.glow.material.emissiveIntensity=1.25+Math.sin(state.time*4)*.35;
    for(const limb of playerParts.limbs){limb.pivot.rotation.x=state.grounded?stride*(limb.isArm ? 0.55 : 0.72)*Math.min(1,amount):(limb.isArm?-.65:.45);limb.pivot.rotation.z=limb.side*(limb.isArm ? 0.06 : 0.025);}
  }
}
function updateCamera(dt){
  const focus=player.position.clone().add(new THREE.Vector3(0,1.2,0)),distance=8.5;
  const offset=new THREE.Vector3(-Math.sin(state.cameraYaw)*distance,3.6+state.cameraPitch*3.2,Math.cos(state.cameraYaw)*distance);
  camera.position.lerp(focus.add(offset),Math.min(1,dt*5.8));camera.lookAt(player.position.x,player.position.y+1.2,player.position.z);
}
function update(dt){
  if(state.paused||!state.started)return;state.time+=dt;
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}
  updateCharacter(dt);revealWorld(dt);updateRope(dt);updateCamera(dt);updateAmbient(dt);updateDynamicReflections();
}
function beginGame(){
  state.started=true;state.paused=false;$('#start-screen').classList.add('hidden');$('#pause-screen').classList.add('hidden');
  ensureAudio();startMusic();sound(520,.24,'sine');toast('Sol yarıda sürükle: hareket · sağ yarıda sürükle: kamera.');
}
function pauseGame(){if(!state.started)return;state.paused=true;$('#pause-screen').classList.remove('hidden');}
function resumeGame(){state.paused=false;$('#pause-screen').classList.add('hidden');ensureAudio();}
function restartGame(){player.position.copy(state.lastCheckpoint);velocity.set(0,0,0);state.grounded=true;state.paused=false;state.started=true;$('#pause-screen').classList.add('hidden');toast('Yolculuk yeniden başladı.');}
function bindControls(){
  const pointers=new Map(),canvas=renderer.domElement;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  canvas.addEventListener('pointerdown',event=>{
    if(state.paused||!state.started)return;
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left;
    const mode=x<rect.width*.54?'move':'camera';
    pointers.set(event.pointerId,{mode,startX:event.clientX,lastX:event.clientX,lastY:event.clientY,startY:event.clientY});
    try{canvas.setPointerCapture(event.pointerId);}catch(_){}
  });
  canvas.addEventListener('pointermove',event=>{
    const p=pointers.get(event.pointerId);if(!p||state.paused)return;
    if(p.mode==='move'){
      const range=78/settings.moveSensitivity;
      state.moveX=clamp((event.clientX-p.startX)/range,-1,1);
      state.moveY=clamp((event.clientY-p.startY)/range,-1,1);
    }else{
      const dx=event.clientX-p.lastX,dy=event.clientY-p.lastY;
      state.cameraYaw-=dx*.0042*settings.cameraSensitivity;
      state.cameraPitch=THREE.MathUtils.clamp(state.cameraPitch-dy*.0026*settings.cameraSensitivity,.03,.88);
      p.lastX=event.clientX;p.lastY=event.clientY;
    }
  });
  const endPointer=event=>{
    const p=pointers.get(event.pointerId);if(!p)return;
    pointers.delete(event.pointerId);
    if(p.mode==='move'&&![...pointers.values()].some(v=>v.mode==='move')){state.moveX=0;state.moveY=0;}
  };
  canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);canvas.addEventListener('lostpointercapture',endPointer);
  $('#jump-button').addEventListener('pointerdown',event=>{event.preventDefault();if(state.started&&!state.paused&&state.grounded){velocity.y=8.7;state.grounded=false;sound(390,.12,'triangle');}});
  $('#tether-button').addEventListener('pointerdown',event=>{event.preventDefault();fireTether();});
  $('#play-button').addEventListener('click',beginGame);$('#pause-button').addEventListener('click',pauseGame);
  $('#resume-button').addEventListener('click',resumeGame);$('#restart-button').addEventListener('click',restartGame);
  $('#reload-button').addEventListener('click',()=>window.location.reload());
  bindSettings();
  window.addEventListener('keydown',event=>{
    if(event.code==='Space'&&state.started&&!state.paused&&state.grounded){velocity.y=8.7;state.grounded=false;}
    if(event.code==='KeyE')fireTether();if(event.code==='Escape')state.paused?resumeGame():pauseGame();
    if(['KeyW','ArrowUp'].includes(event.code))state.moveY=-1;if(['KeyS','ArrowDown'].includes(event.code))state.moveY=1;
    if(['KeyA','ArrowLeft'].includes(event.code))state.moveX=-1;if(['KeyD','ArrowRight'].includes(event.code))state.moveX=1;
  });
  window.addEventListener('keyup',event=>{
    if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(event.code))state.moveY=0;
    if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(event.code))state.moveX=0;
  });
}
function resize(){
  if(!renderer||!camera)return;camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(window.innerWidth,window.innerHeight);if(composer)composer.setSize(window.innerWidth,window.innerHeight);
}
function boot(){
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,window.innerWidth/window.innerHeight,.1,600);
  createRenderer();createProceduralMaps();createLighting();createWorld();addSoftVolumetricFog();createReflectionFeatures();player=createCharacter();player.position.set(0,.02,0);state.lastCheckpoint.set(0,0,0);
  ropeLine=makeRope();clock=new THREE.Clock();loadSettings();applyGraphicsSettings();bindControls();loadProgress();updateQuest();
  renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.035);if(state.started&&!state.paused)update(dt);if(composer)composer.render(dt);else renderer.render(scene,camera);});
  updateCamera(1);$('#loading').style.opacity='0';window.setTimeout(()=>{$('#loading').style.display='none';},450);
  loadHeroModel();loadEnvironmentModels();
  window.addEventListener('resize',resize);
  if(settings.motionBlur&&settings.graphicsQuality!=='low')setupMotionBlur();
  try{if(screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(_){}
}
try{boot();}catch(error){showError(error);}
