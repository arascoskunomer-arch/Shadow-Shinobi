import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (selector) => document.querySelector(selector);
const worldHost = $('#world');
const state = {
  started:false, paused:false, grounded:true, moveX:0, moveY:0,
  cameraYaw:0, cameraPitch:0.24, restored:0, questGoal:7,
  questComplete:false, hookTarget:null, hookLength:0, hookTime:0,
  lastCheckpoint:new THREE.Vector3(0,0,0), time:0,
  settingsWasPaused:false
};
const settings = { moveSensitivity:1, cameraSensitivity:1, musicVolume:0.35, sfxVolume:0.7, motionBlur:false, graphicsQuality:'medium' };
let renderer,scene,camera,player,playerParts,ropeLine,clock,composer,afterimagePass,proceduralMaps,cubeCamera,cubeTarget,reflectionOrb,reflectionFrame=0,reflector,sunLight;
let platforms=[],anchors=[],worldObjects=[],ambientActors=[],enemies=[];
let toastTimer=0,audioContext=null,musicBus=null,musicTimer=null,musicStep=0;
const loader = new GLTFLoader();
const assetCache = new Map();
const velocity = new THREE.Vector3();
const cameraRaycaster = new THREE.Raycaster();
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
  const waterGeo=new THREE.PlaneGeometry(5.8,4.8);
  reflector=new Reflector(waterGeo,{clipBias:.003,textureWidth:256,textureHeight:256,color:0x718d94,multisample:0});
  reflector.rotation.x=-Math.PI/2;reflector.position.set(106,7.86,5.7);scene.add(reflector);
  const waterRimGeometry=new THREE.TorusGeometry(2.85,.13,8,48);waterRimGeometry.setAttribute('uv2',waterRimGeometry.attributes.uv);
  const waterRim=new THREE.Mesh(waterRimGeometry,pbrMaterial(0x8ca9a4,.34,.22,{clearcoat:.75,clearcoatRoughness:.18}));
  waterRim.rotation.x=Math.PI/2;waterRim.position.set(106,7.83,5.7);scene.add(waterRim);
  const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.55,.76,.7,12),pbrMaterial(0x747b75,.62,.12,{clearcoat:.4}));
  pedestal.position.set(107.8,8.2,9.4);pedestal.castShadow=true;scene.add(pedestal);
  const orbGeo=new THREE.IcosahedronGeometry(.62,2);
  cubeTarget=new THREE.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  cubeTarget.texture.mapping=THREE.CubeReflectionMapping;
  cubeCamera=new THREE.CubeCamera(.1,100,cubeTarget);cubeCamera.position.set(107.8,9.05,9.4);scene.add(cubeCamera);
  const orbMat=new THREE.MeshPhysicalMaterial({color:0x9fd7e5,metalness:.48,roughness:.18,clearcoat:1,clearcoatRoughness:.08,envMap:cubeTarget.texture,envMapIntensity:1.1});
  reflectionOrb=new THREE.Mesh(orbGeo,orbMat);reflectionOrb.position.set(107.8,9.05,9.4);reflectionOrb.castShadow=true;scene.add(reflectionOrb);
}
function updateDynamicReflections(){
  if(!cubeCamera||!reflectionOrb||settings.graphicsQuality==='low')return;
  const interval=settings.graphicsQuality==='high'?12:24;
  reflectionFrame=(reflectionFrame+1)%interval;if(reflectionFrame!==0)return;
  const distance=camera.position.distanceTo(reflectionOrb.position);if(distance>55)return;
  const showReflector=settings.graphicsQuality!=='low';
  reflectionOrb.visible=false;if(reflector)reflector.visible=false;
  cubeCamera.position.copy(reflectionOrb.position);cubeCamera.update(renderer,scene);
  if(reflector)reflector.visible=showReflector;reflectionOrb.visible=true;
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
  const color=new THREE.Color(spec.color||0x76966c),sketchColor=new THREE.Color(0x8b8f88);
  const topMaterial=pbrMaterial(sketchColor,.94,.01),sideMaterial=pbrMaterial(0x5f625b,.91,.02);
  const boxGeometry=new THREE.BoxGeometry(spec.w,.9,spec.d);boxGeometry.setAttribute('uv2',boxGeometry.attributes.uv);
  const box=new THREE.Mesh(boxGeometry,[sideMaterial,sideMaterial,topMaterial,sideMaterial,sideMaterial,sideMaterial]);
  box.position.y=-.45;box.castShadow=true;box.receiveShadow=true;group.add(box);
  const topGeometry=new THREE.PlaneGeometry(spec.w*.97,spec.d*.97);topGeometry.setAttribute('uv2',topGeometry.attributes.uv);
  const top=new THREE.Mesh(topGeometry,pbrMaterial(0x718b5b,.93,.01,{depthWrite:false}));
  top.rotation.x=-Math.PI/2;top.position.y=.008;top.receiveShadow=true;group.add(top);
  const sketch=pencilStrokes(group,spec.w,spec.d,Math.floor(spec.w*spec.d*.07),index+91);sketch.material.opacity=.08;
  const underGeo=new THREE.IcosahedronGeometry(1,2),pos=underGeo.attributes.position;underGeo.setAttribute('uv2',underGeo.attributes.uv);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),wave=1+.055*Math.sin(x*4.1+index)*Math.cos(z*3.7-index);pos.setXYZ(i,x*wave,y*(1+.07*Math.sin(y*5+index)),z*wave);}
  underGeo.computeVertexNormals();
  const under=new THREE.Mesh(underGeo,pbrMaterial(0x555c56,.94,.015));
  under.scale.set(spec.w*.58,1.9+(index%4)*.32,spec.d*.58);under.position.y=-1.45;under.rotation.y=index*.41;under.castShadow=true;under.receiveShadow=true;group.add(under);
  const p={group,x:spec.x,y:spec.y,z:spec.z,w:spec.w,d:spec.d,color,sketchColor,topMaterial,sideMaterial,edgeMaterial:null,top,sketch,under,crystal:null,reveal:0,restored:false,checkpoint:!!spec.checkpoint,beacon:!!spec.beacon};
  platforms.push(p);return p;
}
function createAnchor(x,y,z,index){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);const color=new THREE.Color(0x8fe7ea);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.25,1),new THREE.MeshPhysicalMaterial({color:0xd7ffff,roughness:.2,metalness:.28,clearcoat:1,emissive:color,emissiveIntensity:1.1}));
  core.castShadow=true;group.add(core);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.78,.055,10,40),new THREE.MeshBasicMaterial({color:0x8fe7ea}));
  ring.rotation.x=Math.PI/2;group.add(ring);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(.98,.022,8,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.68}));
  ring2.rotation.y=index*.7;group.add(ring2);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,2.3,8),new THREE.MeshBasicMaterial({color:0x9be8e6,transparent:true,opacity:.36}));
  beam.position.y=-1.35;group.add(beam);
  anchors.push({group,core,ring,ring2,beam,used:false});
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
    {x:0,y:0,z:0,w:11,d:11,checkpoint:true},
    {x:10,y:.8,z:-3,w:9,d:9},{x:20,y:1.6,z:-6,w:9,d:9},
    {x:30,y:2.4,z:-3,w:10,d:10},{x:40,y:3.2,z:3,w:10,d:10,checkpoint:true},
    {x:50,y:4,z:4,w:10,d:10},{x:60,y:4.8,z:0,w:10,d:10},
    {x:70,y:5.6,z:-6,w:10,d:10},{x:80,y:6.4,z:-6,w:12,d:12,checkpoint:true},
    {x:91,y:7.1,z:0,w:14,d:14},{x:103,y:7.8,z:6,w:17,d:17,checkpoint:true,beacon:true}
  ];
  route.forEach((s,i)=>createPlatform({...s,color:palette[i%palette.length]},i));
  const side=[
    {x:22,y:1.9,z:-18,w:7,d:7},{x:31,y:2.6,z:-20,w:7,d:7},
    {x:43,y:3.7,z:-14,w:8,d:8},{x:57,y:4.5,z:15,w:8,d:8},
    {x:69,y:5.3,z:13,w:8,d:8},{x:81,y:6.2,z:13,w:9,d:9}
  ];
  side.forEach((s,i)=>createPlatform({...s,color:palette[(i+2)%palette.length]},i+route.length));
  [[8,6,-3],[21,7,-8],[38,8,4],[56,9,0],[74,11,-8],[94,13,1]].forEach((p,i)=>createAnchor(p[0],p[1],p[2],i));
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
    const gltf=await getAsset('modular_men','Adventurer.glb');
    const model=gltf.scene;
    fitModel(model,1.86);
    const bones={};
    model.traverse(node=>{
      if(node.isBone)bones[node.name]={bone:node,rest:node.quaternion.clone(),position:node.position.clone()};
      if(node.isMesh){
        node.castShadow=true;node.receiveShadow=true;
        const materials=Array.isArray(node.material)?node.material:[node.material];
        for(const material of materials){if(!material)continue;material.roughness=Math.max(.42,material.roughness??.78);material.metalness=Math.min(.16,material.metalness??0);material.needsUpdate=true;}
      }
    });
    player.clear();player.add(model);
    playerParts.external=true;playerParts.rig=bones;playerParts.mixer=null;playerParts.activeAction=null;
    toast('Maceracı karakter yüklendi.');
  }catch(error){console.warn('Hero model fallback:',error);toast('Yedek karakter kullanılıyor.');}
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
  const treeSpawns=[
    ['CommonTree_1.glb',-5,0,-5,6.5],['BirchTree_1.glb',-5,0,4.5,6],
    ['CommonTree_2.glb',7,.8,-6.4,6.6],['CommonTree_Autumn_1.glb',13,.8,0,6],
    ['CommonTree_4.glb',17,1.6,-9.5,5.5],['BirchTree_3.glb',23,1.6,-2,5.7],
    ['CommonTree_2.glb',28,2.4,-7.3,6.2],['CommonTree_Autumn_4.glb',34,2.4,1.5,5.8],
    ['CommonTree_1.glb',38,3.2,6.5,6.8],['CommonTree_4.glb',45,3.2,-.8,6],
    ['BirchTree_1.glb',56,4,7.5,6.1],['CommonTree_Autumn_1.glb',64,4.8,-3.8,6.7],
    ['CommonTree_2.glb',68,5.6,-10,6.2],['BirchTree_3.glb',76,6.4,-10,6],
    ['CommonTree_1.glb',82,6.4,-1,6.3],['CommonTree_Autumn_4.glb',89,7.1,5.5,6.4]
  ];
  treeSpawns.forEach(([file,x,y,z,h],i)=>jobs.push(placeModel('nature_pack',file,x,y,z,h,i*.55)));
  const undergrowth=[
    ['Bush_1.glb',-2,0,2,1.5],['Bush_2.glb',4,0,-4,1.2],
    ['Grass.glb',10,.8,-6,1.6],['Flowers.glb',15,.8,-.5,1.3],
    ['Bush_1.glb',23,1.6,-10,1.6],['Bush_2.glb',29,2.4,0,1.5],
    ['Grass_1.glb',38,3.2,6,1.3],['Flower_2.glb',42,3.2,-1,1.2],
    ['Flower_3.glb',53,4,5,1.25],['Mushroom_1.glb',58,4,-3,1.1],
    ['BushBerries_1.glb',64,4.8,2,1.5],['Grass_3.glb',70,5.6,-7,1.25],
    ['Flower_4.glb',75,5.6,-1,1.15],['Bush_2.glb',82,6.4,-8,1.6],
    ['Apple_1.glb',86,7.1,2,1.25],['Grass_4.glb',92,7.1,7,1.4]
  ];
  undergrowth.forEach(([file,x,y,z,h],i)=>{
    const pack=file.endsWith('.glb')&&['Grass.glb','Flowers.glb','Bush_1.glb','Bush_2.glb'].includes(file)?'nature_pack':'crops_pack';
    jobs.push(placeModel(pack,file,x,y,z,h,i*.7));
  });
  jobs.push(placeModel('medieval_village_pack','House_1.glb',94,7.8,1,8.2,Math.PI));
  jobs.push(placeModel('medieval_village_pack','House_2.glb',103,7.8,-1,8.5,.6));
  jobs.push(placeModel('medieval_village_pack','House_3.glb',110,7.8,7,7.6,Math.PI));
  jobs.push(placeModel('medieval_village_pack','Inn.glb',96,7.8,10,9.4,-.3));
  jobs.push(placeModel('medieval_village_pack','Blacksmith.glb',108,7.8,0,7.4,Math.PI/2));
  jobs.push(placeModel('medieval_village_pack','Stable.glb',91,7.8,-7,7.8,0));
  jobs.push(placeModel('medieval_village_pack','Bell_Tower.glb',104,7.8,6,13,0));
  jobs.push(placeModel('medieval_village_pack','MarketStand_1.glb',101,7.8,11,3.3,Math.PI));
  jobs.push(placeModel('medieval_village_pack','MarketStand_2.glb',105,7.8,12,3.3,0));
  jobs.push(placeModel('medieval_village_pack','Mill.glb',88,7.8,5,8.2,.4));
  jobs.push(placeModel('medieval_village_pack','Well.glb',98,7.8,5,2.3,0));
  jobs.push(placeModel('medieval_village_pack','Gazebo.glb',112,7.8,10,4.2,0));
  jobs.push(placeModel('medieval_village_pack','Cart.glb',92,7.8,11,2.3,.8));
  jobs.push(placeModel('medieval_village_pack','Barrel.glb',106,7.8,2,1.2,.4));
  jobs.push(placeModel('medieval_village_pack','Bonfire_Lit.glb',112,7.8,3,1.5,0));
  jobs.push(placeModel('modular_medieval_buildings_pack','PointyTower.glb',79,6.4,-10,9,0));
  jobs.push(placeModel('modular_medieval_buildings_pack','WatchTowerWRoof.glb',83,6.4,8,7.5,.7));
  jobs.push(placeModel('modular_medieval_buildings_pack','Bridge.glb',15,.8,-5,2.5,.35));
  jobs.push(placeModel('modular_medieval_buildings_pack','Banner.glb',100,7.8,-5,3,0));
  jobs.push(placeModel('modular_dungeon_pack','Entrance2.glb',48,4,-15,8,0));
  jobs.push(placeModel('modular_dungeon_pack','WallRocks.glb',47,4,-18,9,0));
  jobs.push(placeModel('modular_dungeon_pack','Torch.glb',46,4,-14,2.2,0));
  jobs.push(placeModel('modular_dungeon_pack','Chest.glb',52,4,-14,1.2,.3));
  jobs.push(placeModel('modular_dungeon_pack','Potion.glb',54,4,-13,0.6,0));
  jobs.push(placeModel('real_time_strategy_pack','Mountain_Group_1.glb',28,-3,-28,19,.3));
  jobs.push(placeModel('real_time_strategy_pack','Mountain_Group_2.glb',65,-2,-30,16,-.2));
  jobs.push(placeModel('real_time_strategy_pack','Windmill_FirstAge.glb',117,7.8,-5,10,.3));
  jobs.push(placeModel('real_time_strategy_pack','Farm_FirstAge_Level3_Wheat.glb',71,5.6,10,4,0));
  jobs.push(placeModel('real_time_strategy_pack','Market_FirstAge_Level1.glb',110,7.8,0,6.2,Math.PI/2));
  jobs.push(placeModel('medieval_village_pack','House_4.glb',87,7.1,-4,7.5,-.45));
  jobs.push(placeModel('medieval_village_pack','Fence.glb',96,7.8,13,2.8,Math.PI/2));
  jobs.push(placeModel('medieval_village_pack','Bench_1.glb',103,7.8,3.5,1.1,.3));
  jobs.push(placeModel('modular_medieval_buildings_pack','Tower.glb',22,1.9,-18,7.2,0));
  jobs.push(placeModel('modular_medieval_buildings_pack','LargeSquareTowerBricks.glb',81,6.2,13,8.4,Math.PI/2));
  jobs.push(placeModel('modular_medieval_buildings_pack','WallEntranceBricks.glb',48,4,-18,6.8,0));
  jobs.push(placeModel('crops_pack','Grass_2.glb',61,4.8,2,1.3,.4));
  jobs.push(placeModel('crops_pack','Flower_1.glb',83,6.4,-9,1.1,.9));
  jobs.push(placeModel('crops_pack','PalmTree_1.glb',31,2.6,-20,5.4,.6));
  const animals=[
    ['Deer.glb',39,3.2,-.6,1.8],['Fox.glb',61,4.8,-2,1.1],
    ['Horse.glb',93,7.8,8,1.9],['Alpaca.glb',87,6.4,-2,1.7]
  ];
  for(const [file,x,y,z,h] of animals){
    try{
      const gltf=await getAsset('animals_pack',file),model=cloneSkeleton(gltf.scene);
      fitModel(model,h);model.position.add(new THREE.Vector3(x,y,z));scene.add(model);
      let mixer=null,action=null;
      const safe=gltf.animations?.filter(a=>/(idle|walk|run|graze|eat|look|stand|gallop)/i.test(a.name)&&!/(attack|death|hit)/i.test(a.name))||[];
      if(safe.length){mixer=new THREE.AnimationMixer(model);action=mixer.clipAction(safe.find(a=>/idle|eating|eat|stand/i.test(a.name))||safe[0]);action.play();}
      ambientActors.push({model,mixer,base:model.position.clone(),phase:Math.random()*Math.PI*2});
    }catch(error){console.warn('Animal model skipped',error);}
  }
  await Promise.allSettled(jobs);
  await loadEnemyModels();
}
async function loadEnemyModels(){
  const definitions=[
    {pack:'easy_enemies_pack',file:'Spider.glb',x:29,y:2.4,z:-3.8,height:1.65,range:2.6,speed:1.35},
    {pack:'easy_enemies_pack',file:'Rat.glb',x:49,y:4,z:4.8,height:1.05,range:3.2,speed:1.55},
    {pack:'dinosaurs_pack',file:'Velociraptor.glb',x:83,y:6.4,z:-6.3,height:2.15,range:3.8,speed:1.75},
    {pack:'easy_enemies_pack',file:'Wasp.glb',x:68,y:6.8,z:-6,height:1.45,range:4.2,speed:1.9,flying:true}
  ];
  const loaded=await Promise.allSettled(definitions.map(async definition=>{
    const gltf=await getAsset(definition.pack,definition.file);
    const model=cloneSkeleton(gltf.scene);
    fitModel(model,definition.height);
    model.position.set(definition.x,definition.y,definition.z);
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=true;node.receiveShadow=true;
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for(const material of materials)if(material){material.roughness=Math.max(.38,material.roughness??.72);material.metalness=Math.min(.2,material.metalness??0);}
    });
    scene.add(model);
    const mixer=new THREE.AnimationMixer(model);
    const clips=gltf.animations||[];
    const find=pattern=>clips.find(clip=>pattern.test(clip.name));
    const idleClip=find(/idle|flying/i);
    const moveClip=find(/walk|run|flying/i);
    const attackClip=find(/attack/i);
    const actions={
      idle:idleClip?mixer.clipAction(idleClip):null,
      move:moveClip?mixer.clipAction(moveClip):null,
      attack:attackClip?mixer.clipAction(attackClip):null
    };
    const initial=actions.idle||actions.move;
    if(initial)initial.play();
    enemies.push({
      model,mixer,actions,active:initial,base:new THREE.Vector3(definition.x,definition.y,definition.z),
      range:definition.range,speed:definition.speed,flying:!!definition.flying,
      phase:enemies.length*1.7,cooldown:0,attackUntil:0
    });
  }));
  for(const result of loaded)if(result.status==='rejected')console.warn('Enemy asset skipped:',result.reason);
  console.info('Animated enemies loaded:',enemies.length);
}
function setEnemyAction(enemy,name){
  const action=enemy.actions[name]||enemy.actions.idle||enemy.actions.move;
  if(!action||action===enemy.active)return;
  if(enemy.active)enemy.active.fadeOut(.18);
  action.enabled=true;action.reset().fadeIn(.18).play();
  if(name==='attack'){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;enemy.attackUntil=state.time+Math.max(.3,action.getClip().duration);}
  else action.setLoop(THREE.LoopRepeat,Infinity);
  enemy.active=action;
}
function updateEnemies(dt){
  for(const enemy of enemies){
    enemy.cooldown=Math.max(0,enemy.cooldown-dt);
    const dx=player.position.x-enemy.model.position.x,dz=player.position.z-enemy.model.position.z;
    const distance=Math.hypot(dx,dz);
    let targetX,targetZ,mode='idle',speed=0;
    if(distance<enemy.range*3.2){
      targetX=player.position.x;targetZ=player.position.z;mode='move';speed=enemy.speed;
    }else{
      const orbit=state.time*.42+enemy.phase;
      targetX=enemy.base.x+Math.cos(orbit)*enemy.range;
      targetZ=enemy.base.z+Math.sin(orbit)*enemy.range;
      mode='move';speed=enemy.speed*.45;
    }
    if(distance<2.1&&enemy.cooldown<=0){
      mode='attack';enemy.cooldown=2.8;
      const away=new THREE.Vector3(dx,0,dz);
      if(away.lengthSq()<.001)away.set(0,0,1);away.normalize();
      velocity.x+=away.x*4.3;velocity.z+=away.z*4.3;
      if(state.grounded){velocity.y=4.4;state.grounded=false;}
      if(state.hookTarget){state.hookTarget=null;state.hookLength=0;$('#tether-button').querySelector('small').textContent='AĞ AT';}
      toast('Muhafız yaklaştı! Mesafeni koru.');
    }
    if(mode==='attack'){
      setEnemyAction(enemy,'attack');
    }else if(enemy.attackUntil>0&&state.time<enemy.attackUntil){
      // Let the short contact animation finish before returning to patrol.
    }else{
      setEnemyAction(enemy,mode);
    }
    const tx=targetX-enemy.model.position.x,tz=targetZ-enemy.model.position.z,moveDistance=Math.hypot(tx,tz);
    if(mode==='move'&&moveDistance>.08){
      const step=Math.min(moveDistance,speed*dt);
      enemy.model.position.x+=tx/moveDistance*step;
      enemy.model.position.z+=tz/moveDistance*step;
      enemy.model.rotation.y=Math.atan2(tx,tz);
    }
    if(enemy.flying)enemy.model.position.y=enemy.base.y+Math.sin(state.time*2.4+enemy.phase)*.22;
    enemy.mixer.update(dt);
  }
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
  try{localStorage.setItem('sketchfall-save-v2',JSON.stringify({restored:state.restored,questComplete:state.questComplete,checkpoint:state.lastCheckpoint.toArray()}));}catch(_){}
}
function loadProgress(){
  try{const s=JSON.parse(localStorage.getItem('sketchfall-save-v2')||'null');if(!s)return;state.restored=Math.max(0,Math.min(platforms.length,Number(s.restored)||0));state.questComplete=!!s.questComplete;if(Array.isArray(s.checkpoint)&&s.checkpoint.length===3)state.lastCheckpoint.fromArray(s.checkpoint);updateQuest();}catch(_){}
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
function nearestAnchor(){
  let target=null,best=Infinity;
  const origin=player.position.clone().add(new THREE.Vector3(0,1.15,0));
  const forward=new THREE.Vector3(Math.sin(state.cameraYaw),0,-Math.cos(state.cameraYaw));
  for(const a of anchors){
    const delta=a.group.position.clone().sub(origin),distance=delta.length();
    if(distance>27||distance<2)continue;
    const facing=forward.dot(delta.normalize());
    if(facing<-.25)continue;
    const score=distance+(1-facing)*4;
    if(score<best){best=score;target=a;}
  }
  return target;
}
function fireTether(){
  if(!state.started||state.paused)return;
  if(state.hookTarget){
    state.hookTarget=null;state.hookLength=0;
    velocity.y+=1.6;
    $('#tether-button').querySelector('small').textContent='AĞ AT';
    sound(580,.16,'triangle');toast('İp bırakıldı.');
    return;
  }
  const target=nearestAnchor();
  if(!target){toast('Yakındaki ışıklı halkaya bak ve tekrar dene.');return;}
  const origin=player.position.clone().add(new THREE.Vector3(0,1.15,0));
  state.hookTarget=target;state.hookLength=origin.distanceTo(target.group.position);
  if(state.grounded){velocity.y=4.1;state.grounded=false;}
  $('#tether-button').querySelector('small').textContent='BIRAK';
  sound(760,.2,'triangle');toast('İp bağlandı · salınmak için hareket et, bırakmak için tekrar dokun.');
}
function makeRope(){
  const points=Array.from({length:13},()=>new THREE.Vector3());
  const geo=new THREE.BufferGeometry().setFromPoints(points);
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xc8f6f0,transparent:true,opacity:0}));
  line.frustumCulled=false;scene.add(line);return line;
}
function updateRope(dt){
  if(state.hookTarget){
    const anchor=state.hookTarget.group.position;
    const origin=player.position.clone().add(new THREE.Vector3(0,1.15,0));
    const points=[];
    for(let i=0;i<=12;i++){
      const t=i/12,p=origin.clone().lerp(anchor,t);
      p.y-=Math.sin(Math.PI*t)*.20;
      points.push(p);
    }
    ropeLine.geometry.setFromPoints(points);ropeLine.material.opacity=.96;
  }else ropeLine.material.opacity=Math.max(0,ropeLine.material.opacity-dt*5);
  anchors.forEach((a,i)=>{
    a.group.rotation.y+=dt*(.45+i*.03);a.ring.rotation.z+=dt*.7;a.ring2.rotation.x-=dt*.35;
    a.core.scale.setScalar(1+Math.sin(state.time*3+i)*.08);
    if(a.beam)a.beam.material.opacity=.25+Math.sin(state.time*2+i)*.09;
  });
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
function animateHeroRig(amount){
  const rig=playerParts.rig;if(!rig)return;
  const step=Math.sin(state.time*(amount>.12?10.5:2.3));
  const active=!!state.hookTarget,airborne=!state.grounded;
  const q=new THREE.Quaternion(),axis=new THREE.Vector3(1,0,0);
  const rotate=(name,angle)=>{
    const entry=rig[name];if(!entry)return;
    q.setFromAxisAngle(axis,angle);entry.bone.quaternion.copy(entry.rest).multiply(q);
  };
  const legSwing=state.grounded&&amount>.08?step*.42:airborne?-.12:step*.025;
  rotate('UpperLeg.L',legSwing);rotate('UpperLeg.R',-legSwing);
  rotate('LowerLeg.L',Math.max(0,-legSwing)*.55);rotate('LowerLeg.R',Math.max(0,legSwing)*.55);
  const armSwing=state.grounded&&amount>.08?step*.28:step*.035;
  rotate('UpperArm.L',active?-.98:airborne?-.48:armSwing);
  rotate('UpperArm.R',active?-1.15:airborne?-.62:-armSwing);
  rotate('LowerArm.L',active?-.22:airborne?-.18:0);
  rotate('LowerArm.R',active?-.28:airborne?-.18:0);
  rotate('Torso',state.grounded&&amount>.12?-.045:active?-.08:0);
  const hips=rig.Hips;
  if(hips)hips.bone.position.y=hips.position.y+(state.grounded&&amount>.1?Math.abs(step)*.00010:Math.sin(state.time*2.2)*.000025);
}
function updateCharacter(dt){
  const amount=Math.hypot(state.moveX,state.moveY);
  const forward=new THREE.Vector3(Math.sin(state.cameraYaw),0,-Math.cos(state.cameraYaw));
  const right=new THREE.Vector3(Math.cos(state.cameraYaw),0,Math.sin(state.cameraYaw));
  const move=new THREE.Vector3().addScaledVector(right,state.moveX).addScaledVector(forward,-state.moveY);
  if(move.lengthSq()>1)move.normalize();
  const before=player.position.y;
  if(state.hookTarget){
    const anchor=state.hookTarget.group.position;
    const origin=player.position.clone().add(new THREE.Vector3(0,1.15,0));
    const radial=origin.sub(anchor),length=Math.max(.001,radial.length());radial.multiplyScalar(1/length);
    const gravity=new THREE.Vector3(0,-14.5,0);
    const tangentGravity=gravity.clone().addScaledVector(radial,-gravity.dot(radial));
    velocity.addScaledVector(tangentGravity,dt);
    velocity.addScaledVector(move,dt*(amount>.05?8.5:0));
    velocity.multiplyScalar(Math.pow(.998,dt*60));
    player.position.addScaledVector(velocity,dt);
    const nextOrigin=player.position.clone().add(new THREE.Vector3(0,1.15,0));
    const nextRadial=nextOrigin.sub(anchor),nextLength=Math.max(.001,nextRadial.length());
    nextRadial.multiplyScalar(1/nextLength);
    player.position.addScaledVector(nextRadial,state.hookLength-nextLength);
    velocity.addScaledVector(nextRadial,-velocity.dot(nextRadial));
    state.grounded=false;
    collide(before);
    if(state.grounded){
      state.hookTarget=null;state.hookLength=0;
      $('#tether-button').querySelector('small').textContent='AĞ AT';
    }
  }else{
    const speed=5.2,accel=amount>.05?10.5:9;
    velocity.x+=(move.x*speed-velocity.x)*Math.min(1,dt*accel);
    velocity.z+=(move.z*speed-velocity.z)*Math.min(1,dt*accel);
    if(amount<.04){velocity.x*=Math.pow(.035,dt);velocity.z*=Math.pow(.035,dt);}
    velocity.y-=18.5*dt;
    player.position.addScaledVector(velocity,dt);
    collide(before);
  }
  if(amount>.05)player.rotation.y=Math.atan2(move.x,move.z);
  if(player.position.y<-18){
    player.position.copy(state.lastCheckpoint);player.position.y+=.02;velocity.set(0,0,0);
    state.grounded=true;state.hookTarget=null;state.hookLength=0;
    $('#tether-button').querySelector('small').textContent='AĞ AT';
    toast('Kontrol noktasına döndün.');
  }
  if(playerParts.mixer){
    const desired=!state.grounded?(playerParts.actions.jump||playerParts.actions.land):(amount>.12?(playerParts.actions.run||playerParts.actions.idle):playerParts.actions.idle);
    if(desired&&desired!==playerParts.activeAction){if(playerParts.activeAction)playerParts.activeAction.fadeOut(.16);desired.reset().fadeIn(.16).play();playerParts.activeAction=desired;}
    playerParts.mixer.update(dt);
  }else if(playerParts.rig){
    animateHeroRig(amount);
  }else{
    const stride=Math.sin(state.time*(amount>.1?11:2.2));
    playerParts.body.rotation.z=amount>.08?-.05:0;playerParts.scarf.rotation.x=-.22+Math.sin(state.time*7)*.18+Math.max(0,velocity.y)*.025;
    playerParts.scarfTip.rotation.y=Math.sin(state.time*8)*.3;playerParts.glow.material.emissiveIntensity=1.25+Math.sin(state.time*4)*.35;
    for(const limb of playerParts.limbs){limb.pivot.rotation.x=state.grounded?stride*(limb.isArm ? 0.55 : 0.72)*Math.min(1,amount):(limb.isArm?-.65:.45);limb.pivot.rotation.z=limb.side*(limb.isArm ? 0.06 : 0.025);}
  }
}
function updateCamera(dt){
  const focus=player.position.clone().add(new THREE.Vector3(0,1.08,0)),distance=6.4;
  const offset=new THREE.Vector3(-Math.sin(state.cameraYaw)*distance,2.5+state.cameraPitch*2.8,Math.cos(state.cameraYaw)*distance);
  const desired=focus.clone().add(offset),ray=desired.clone().sub(focus),rayDistance=ray.length();
  cameraRaycaster.set(focus,ray.normalize());
  const hits=cameraRaycaster.intersectObjects(platforms.map(p=>p.group),true);
  const safeDistance=hits.length?Math.max(2.4,Math.min(rayDistance,hits[0].distance-.35)):rayDistance;
  desired.copy(focus).addScaledVector(ray.normalize(),safeDistance);
  camera.position.lerp(desired,1-Math.exp(-dt*11));
  camera.lookAt(focus);
}
function update(dt){
  if(state.paused||!state.started)return;state.time+=dt;
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}
  updateCharacter(dt);revealWorld(dt);updateRope(dt);updateCamera(dt);updateAmbient(dt);updateEnemies(dt);updateDynamicReflections();
}
function beginGame(){
  state.started=true;state.paused=false;$('#start-screen').classList.add('hidden');$('#pause-screen').classList.add('hidden');
  ensureAudio();startMusic();sound(520,.24,'sine');toast('Sol joystick: hareket · sağa/sola/yukarı/aşağı sürükle: kamera · AĞ AT: salın.');
}
function pauseGame(){if(!state.started)return;state.paused=true;$('#pause-screen').classList.remove('hidden');}
function resumeGame(){state.paused=false;$('#pause-screen').classList.add('hidden');ensureAudio();}
function restartGame(){player.position.copy(state.lastCheckpoint);velocity.set(0,0,0);state.grounded=true;state.hookTarget=null;state.hookLength=0;$('#tether-button').querySelector('small').textContent='AĞ AT';state.paused=false;state.started=true;$('#pause-screen').classList.add('hidden');toast('Yolculuk yeniden başladı.');}
function bindControls(){
  const pointers=new Map(),canvas=renderer.domElement;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const stick=$('#move-stick'),knob=$('#joy-knob');
  let stickPointer=null;
  const resetStick=()=>{
    stickPointer=null;state.moveX=0;state.moveY=0;
    if(knob)knob.style.transform='translate(0px,0px)';
  };
  const moveStick=event=>{
    if(!stick||!knob)return;
    const rect=stick.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const dx=event.clientX-cx,dy=event.clientY-cy;
    const radius=rect.width*.29,maximum=radius/settings.moveSensitivity;
    const distance=Math.min(maximum,Math.hypot(dx,dy)),angle=Math.atan2(dy,dx);
    const nx=Math.cos(angle)*(distance/maximum),ny=Math.sin(angle)*(distance/maximum);
    state.moveX=clamp(nx,-1,1);state.moveY=clamp(ny,-1,1);
    knob.style.transform='translate('+Math.cos(angle)*distance+'px,'+Math.sin(angle)*distance+'px)';
  };
  if(stick){
    stick.addEventListener('pointerdown',event=>{
      if(state.paused||!state.started)return;
      event.preventDefault();stickPointer=event.pointerId;
      try{stick.setPointerCapture(event.pointerId);}catch(_){}
      moveStick(event);
    });
    stick.addEventListener('pointermove',event=>{if(event.pointerId===stickPointer){event.preventDefault();moveStick(event);}});
    stick.addEventListener('pointerup',event=>{if(event.pointerId===stickPointer)resetStick();});
    stick.addEventListener('pointercancel',event=>{if(event.pointerId===stickPointer)resetStick();});
    stick.addEventListener('lostpointercapture',event=>{if(event.pointerId===stickPointer)resetStick();});
  }
  canvas.addEventListener('pointerdown',event=>{
    if(state.paused||!state.started)return;
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left;
    if(x<rect.width*.48)return;
    event.preventDefault();
    pointers.set(event.pointerId,{lastX:event.clientX,lastY:event.clientY});
    try{canvas.setPointerCapture(event.pointerId);}catch(_){}
  });
  canvas.addEventListener('pointermove',event=>{
    const pointer=pointers.get(event.pointerId);if(!pointer||state.paused)return;
    const dx=event.clientX-pointer.lastX,dy=event.clientY-pointer.lastY;
    state.cameraYaw-=dx*.0052*settings.cameraSensitivity;
    state.cameraPitch=THREE.MathUtils.clamp(state.cameraPitch-dy*.0038*settings.cameraSensitivity,.03,.92);
    pointer.lastX=event.clientX;pointer.lastY=event.clientY;
  });
  const endCameraPointer=event=>{pointers.delete(event.pointerId);};
  canvas.addEventListener('pointerup',endCameraPointer);
  canvas.addEventListener('pointercancel',endCameraPointer);
  canvas.addEventListener('lostpointercapture',endCameraPointer);
  $('#jump-button').addEventListener('pointerdown',event=>{
    event.preventDefault();if(state.started&&!state.paused&&state.grounded){
      velocity.y=8.2;state.grounded=false;sound(390,.12,'triangle');
    }
  });
  $('#tether-button').addEventListener('pointerdown',event=>{event.preventDefault();fireTether();});
  $('#play-button').addEventListener('click',beginGame);$('#pause-button').addEventListener('click',pauseGame);
  $('#resume-button').addEventListener('click',resumeGame);$('#restart-button').addEventListener('click',restartGame);
  $('#reload-button').addEventListener('click',()=>window.location.reload());
  bindSettings();
  window.addEventListener('keydown',event=>{
    if(event.code==='Space'&&state.started&&!state.paused&&state.grounded){velocity.y=8.2;state.grounded=false;}
    if(event.code==='KeyE')fireTether();if(event.code==='Escape')state.paused?resumeGame():pauseGame();
    if(['KeyW','ArrowUp'].includes(event.code))state.moveY=-1;
    if(['KeyS','ArrowDown'].includes(event.code))state.moveY=1;
    if(['KeyA','ArrowLeft'].includes(event.code))state.moveX=-1;
    if(['KeyD','ArrowRight'].includes(event.code))state.moveX=1;
  });
  window.addEventListener('keyup',event=>{
    if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(event.code))state.moveY=0;
    if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(event.code))state.moveX=0;
  });
}
function resize(){
  if(!renderer||!camera)return;
  camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();
  applyGraphicsSettings();if(composer)composer.setSize(window.innerWidth,window.innerHeight);
}
async function boot(){
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,window.innerWidth/window.innerHeight,.1,600);
  createRenderer();createProceduralMaps();createLighting();createWorld();addSoftVolumetricFog();createReflectionFeatures();
  player=createCharacter();player.position.set(0,.02,0);state.lastCheckpoint.set(0,0,0);
  ropeLine=makeRope();clock=new THREE.Clock();loadSettings();applyGraphicsSettings();bindControls();loadProgress();updateQuest();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.035);
    if(state.started&&!state.paused)update(dt);
    if(composer)composer.render(dt);else renderer.render(scene,camera);
  });
  window.addEventListener('resize',resize);
  try{if(screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(_){}
  if(settings.motionBlur&&settings.graphicsQuality!=='low')setupMotionBlur();
  updateCamera(1);
  await Promise.allSettled([loadHeroModel(),loadEnvironmentModels()]);
  updateCamera(1);
  $('#loading').style.opacity='0';
  window.setTimeout(()=>{$('#loading').style.display='none';},450);
}
try{boot().catch(showError);}catch(error){showError(error);}
