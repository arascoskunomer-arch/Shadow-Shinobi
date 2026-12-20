import * as THREE from 'three';

const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const dist2 = (a,b)=>{const x=a.x-b.x,z=a.z-b.z;return x*x+z*z;};
const style = `
.ow-tools{position:absolute;z-index:5;right:12px;top:calc(106px + env(safe-area-inset-top));display:flex;gap:6px;pointer-events:auto}
.ow-tools button,.ow-interact{border:1px solid #e5d1a0aa;background:#111c28eF;color:#fff;padding:8px 10px;border-radius:8px;font-size:9px;font-weight:900;letter-spacing:.5px;box-shadow:0 3px 12px #0008}
.ow-tools button:active,.ow-interact:active{transform:scale(.96)}
.ow-interact{display:none;position:absolute;z-index:7;left:50%;bottom:calc(146px + env(safe-area-inset-bottom));transform:translateX(-50%);border-color:#99e5e4;background:#123a45ee;padding:11px 18px;min-width:150px}
.ow-interact.show{display:block}
.ow-vehicle-exit{display:none;position:absolute;z-index:8;right:18px;bottom:calc(150px + env(safe-area-inset-bottom));border:1px solid #e8c88d;background:#392b22ed;color:#fff;padding:11px 14px;border-radius:9px;font-weight:900;font-size:10px}
.ow-vehicle-exit.show{display:block}
.ow-event-hud{position:absolute;z-index:3;left:12px;top:calc(160px + env(safe-area-inset-top));background:#1b2436db;color:#f8dfac;padding:6px 9px;border-radius:7px;font-size:9px;pointer-events:none}
@media(orientation:landscape) and (max-height:420px){.ow-vehicle-exit{bottom:108px}.ow-event-hud{top:126px}}
.ow-hud{position:absolute;z-index:3;left:12px;top:calc(112px + env(safe-area-inset-top));background:#09151bdc;padding:7px 10px;border-radius:8px;border-left:3px solid #72d5d2;font-size:9px;pointer-events:none}
.ow-hud b{color:#f5d18d}
.ow-modal{position:absolute;z-index:15;inset:0;background:#02070bd9;display:none;place-items:center;padding:14px}
.ow-modal.open{display:grid}
.ow-card{position:relative;width:min(720px,96vw);max-height:86vh;overflow:auto;background:linear-gradient(145deg,#1c3140,#0c1924);border:1px solid #ddc38a99;border-radius:15px;padding:18px;box-shadow:0 20px 70px #000b}
.ow-card h2{font-size:20px;margin:2px 0 8px;color:#f4dca8}
.ow-card p,.ow-card li{font-size:12px;line-height:1.5;color:#d6e0df}
.ow-card .muted{color:#9eb5ba;font-size:10px}
.ow-close{position:absolute;right:12px;top:10px;border:0;border-radius:8px;background:#ffffff1c;color:white;font-size:22px;padding:3px 10px}
.ow-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:13px}
.ow-actions button{border:1px solid #d8c28d88;background:#29445a;color:#fff;padding:10px 12px;border-radius:8px;font-weight:800;font-size:11px}
.ow-actions button.primary{background:linear-gradient(135deg,#865d31,#49301f);border-color:#f3cd87}
.ow-actions button:disabled{opacity:.4}
.ow-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.ow-tile{padding:10px;border:1px solid #ffffff22;background:#ffffff0b;border-radius:10px}
.ow-tile strong{display:block;color:#f2d49b;font-size:12px;margin-bottom:4px}
.ow-tile small{color:#b8cbd0;font-size:10px}
.ow-meter{height:6px;background:#101921;border-radius:9px;overflow:hidden;margin-top:8px}
.ow-meter i{display:block;height:100%;background:linear-gradient(90deg,#60bfb2,#d2d18d)}
#ow-map-canvas{width:100%;height:auto;aspect-ratio:1.42;display:block;background:#112b33;border:1px solid #ffffff33;border-radius:10px}
.ow-map-legend{display:flex;flex-wrap:wrap;gap:10px;margin:9px 0;color:#d5e3dd;font-size:10px}
.ow-map-legend span:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;background:var(--dot)}
.ow-notice{border-left:3px solid #d3b477;padding:8px 10px;background:#ffffff0b;font-size:11px;color:#d9e1dc;border-radius:0 7px 7px 0}
@media(orientation:landscape) and (max-height:420px){.ow-tools{top:80px}.ow-hud{top:80px}.ow-interact{bottom:105px}}
@media(max-width:560px){.ow-grid{grid-template-columns:1fr}.ow-card{padding:14px}}
`;

export function createOpenWorld(api){
  const {THREE,scene,player,fetchGLB,addEnemy,toast,gainXP,saveProgress,heal,damagePlayer}=api;
  const root=new THREE.Group(); root.name='SHADOW_SHINOBI_OPEN_WORLD'; scene.add(root);
  const mat=(c,r=.85,m=0,extra={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra});
  const grass=mat(0x7cae70), deepGrass=mat(0x426e51), snow=mat(0xc4dce0), autumn=mat(0xb87645), ash=mat(0x554d4d), water=mat(0x3e9eac,.25,.1,{transparent:true,opacity:.83}), stone=mat(0x737f83), gold=mat(0xe9c77d,.34,.56), rune=mat(0x59dbef,.22,.25,{emissive:0x167f9a,emissiveIntensity:1.4}), portalMat=mat(0x9368df,.24,.35,{emissive:0x4c1e9b,emissiveIntensity:1.7});
  const box=(parent,x,y,z,sx,sy,sz,material,rot=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.rotation.y=rot;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
  const sphere=(parent,x,y,z,r,material,detail=1)=>{const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,detail),material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
  const floor=(x,z,r,c)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(r,56),mat(c,1));m.rotation.x=-Math.PI/2;m.position.set(x,-.055,z);root.add(m);return m;};
  const places=[
    {id:'capital',name:'Aydınlık Krallık',x:-155,z:-105,kind:'capital',color:0xc9b47a,desc:'Sur içindeki büyük başkent; pazar meydanı, han, atölyeler ve saray avlusu.'},
    {id:'lake',name:'Kristal Göl Kasabası',x:165,z:-145,kind:'lake',color:0x63c1ca,desc:'Su değirmeni, balıkçı iskelesi, şifalı bitki bahçeleri ve göl kıyısı evleri.'},
    {id:'harbor',name:'Yelkovan Limanı',x:-230,z:215,kind:'harbor',color:0xd99f74,desc:'Uçurum kıyısında rıhtım, fener kulesi, depolar ve ticaret meydanı.'},
    {id:'frost',name:'Buzdişi Köyü',x:220,z:275,kind:'frost',color:0xb6e2eb,desc:'Karlı dağ eteğinde küçük yerleşim, sıcak han ve dağ geçidi.'},
    {id:'mist-hamlet',name:'Sis Tepe Köyü',x:-390,z:-280,kind:'forest',color:0x8ba58b,desc:'Sisli orman yamacında gözlem kulesi, mantar bahçeleri ve taş çember.'},
    {id:'ember-hamlet',name:'Kor Vadisi',x:385,z:-350,kind:'ember',color:0xd68b68,desc:'Kızıl kayalıkların arasında sıcak su kaynakları, taş evler ve jeotermal teraslar.'},
    {id:'silver-grove',name:'Gümüşorman Şehri',x:-440,z:80,kind:'forest-city',color:0x9ac78f,desc:'Kadim ağaçların çevresinde yükselen büyük orman şehri; ahşap köprüler, pazar meydanı ve şifacı bahçeleri.'},
    {id:'moon-harbor',name:'Ayışığı Limanı',x:20,z:-440,kind:'moon',color:0x8c9ed8,desc:'Kıyı fenerleri, taş rıhtımlar, gözlemevi ve gece pazarıyla ünlü liman şehri.'},
    {id:'sunforge-city',name:'Güneşhisar',x:445,z:105,kind:'sun',color:0xe0a765,desc:'Geniş surlar, güneş meydanı, büyük han ve yüksek kulelerle dolu ticaret şehri.'},
    {id:'gearcity',name:'Dişliova',x:720,z:-155,kind:'industrial',color:0xb58a63,desc:'Buharlı atölyeleri, otomobil galerisi, tamirhaneleri, tramvay hattı ve geniş işçi meydanlarıyla büyük sanayi şehri.'},
    {id:'silvermarket',name:'Gümüşpazar',x:665,z:-625,kind:'market',color:0x9d8ac2,desc:'Kapalı çarşı, büyü kitapçıları, müzik salonu, terziler ve gece panayırıyla hareketli ticaret merkezi.'},
    {id:'windhaven',name:'Rüzgârtepe',x:-720,z:430,kind:'highland',color:0x8fae9d,desc:'Yüksek yayla kasabası; değirmenler, at çiftlikleri, kervansaray ve dağ gölleri.'},
    {id:'crownport',name:'Taçliman',x:-80,z:-790,kind:'port',color:0x84a9b5,desc:'Büyük liman, vapur iskelesi, deniz feneri, balık pazarı ve kıyı festivalleri.'},
    {id:'northwatch',name:'Kuzeyışık',x:80,z:-1120,kind:'frost-city',color:0xa4cbd8,desc:'Kuzey sınırında karla kaplı büyük kasaba; dağ hanı, gözlemevi ve kış panayırı.'},
    {id:'dunewell',name:'Kumsaati Vahası',x:1120,z:-80,kind:'desert',color:0xc79b68,desc:'Kervan yollarının kesiştiği çöl vahası; su pazarı, baharat meydanı ve gölgeli avlular.'},
    {id:'westmere',name:'Batıgöl',x:-1120,z:120,kind:'lake-town',color:0x6fa7a1,desc:'Batı kıyısında balıkçı kasabası, göl iskelesi ve taş köprüler.'},
    {id:'southreach',name:'Güneyyeli',x:160,z:1120,kind:'coastal',color:0x6e9d91,desc:'Güney sahilinde tersane, yelkenli limanı ve deniz feneri.'},
    {id:'oldrail',name:'Eski Raykent',x:1080,z:900,kind:'industrial-town',color:0x9a846c,desc:'Eski buharlı demiryolu istasyonu, tamir atölyeleri ve kervan pazarı.'}
  ];
  const biomes=[
    {name:'Sis Ormanı',x:0,z:55,r:150,c:0x4d8c62},
    {name:'Aydınlık Çayırlar',x:-160,z:-95,r:115,c:0x9dbd72},
    {name:'Kristal Göl Havzası',x:75,z:-80,r:100,c:0x6eaf9b},
    {name:'Kızıl Geçit',x:235,z:-240,r:125,c:0xb47751},
    {name:'Buzdişi Yaylası',x:235,z:270,r:130,c:0xb7d1d5},
    {name:'Kül Dağları',x:-255,z:-260,r:125,c:0x666367},
    {name:'Zümrüt Kıyıları',x:-235,z:215,r:116,c:0x71977c},
    {name:'Sisli Sırtlar',x:-390,z:-280,r:105,c:0x607b69},
    {name:'Kızıl Kül Havzası',x:385,z:-350,r:110,c:0x956b5b},
    {name:'Gümüşorman',x:-440,z:80,r:108,c:0x66916a},
    {name:'Ay Işığı Kıyısı',x:20,z:-440,r:112,c:0x5e709f},
    {name:'Güneş Ovası',x:445,z:105,r:112,c:0xc39a61},
    {name:'Buharlı Sanayi Kuşağı',x:720,z:-155,r:150,c:0x817a70},
    {name:'Gümüşpazar Bahçeleri',x:665,z:-625,r:135,c:0x80779b},
    {name:'Kuzey Rüzgâr Yaylası',x:-720,z:430,r:150,c:0x8ba69a},
    {name:'Taçliman Körfezi',x:-80,z:-790,r:155,c:0x577e94},
    {name:'Eski Kraliyet Ovası',x:-80,z:-545,r:120,c:0x9d9c68},
    {name:'Sisli Bataklık',x:480,z:650,r:145,c:0x586f5d},
    {name:'Kuzey Buz Ovaları',x:80,z:-1120,r:190,c:0x9abec9},
    {name:'Kumsaati Çölleri',x:1120,z:-80,r:195,c:0xb88b5e},
    {name:'Batıgöl Havzası',x:-1120,z:120,r:185,c:0x5e8c80},
    {name:'Güney Zümrüt Kıyısı',x:160,z:1120,r:195,c:0x5f967c},
    {name:'Eski Raykent Kuşağı',x:1080,z:900,r:180,c:0x887b70}
  ];
  for(const b of biomes)floor(b.x,b.z,b.r,b.c);
  // A wide river valley and a looping lake shoreline, all traversable except for the decorative water.
  const riverPoints=[[-350,-12],[-270,15],[-205,48],[-125,18],[-60,-18],[10,-45],[90,-10],[150,20],[215,80],[270,145],[325,195],[390,235],[500,285],[610,300],[690,250],[730,120],[700,-30]];
  const riverCurve=new THREE.CatmullRomCurve3(riverPoints.map(p=>new THREE.Vector3(p[0],-.025,p[1])));
  const riverMesh=new THREE.Mesh(new THREE.TubeGeometry(riverCurve,150,5.5,8,false),water);root.add(riverMesh);
  const lake=new THREE.Mesh(new THREE.CircleGeometry(45,64),water);lake.rotation.x=-Math.PI/2;lake.position.set(85,-.02,-85);root.add(lake);
  // A distant ocean and bay make the outer harbor feel like a coastal region.
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(2600,1700),water);sea.rotation.x=-Math.PI/2;sea.position.set(-80,-.16,-1110);root.add(sea);
  const seaBay=new THREE.Mesh(new THREE.CircleGeometry(175,64),water);seaBay.rotation.x=-Math.PI/2;seaBay.position.set(-80,-.14,-790);root.add(seaBay);
  // Larger mountain ridges frame the expanded world while leaving the road corridors open.
  const mountainMat=mat(0x667d83,1), snowMat=mat(0xe5eff0,1), lavaMat=mat(0x4e4141,1);
  for(let i=0;i<54;i++){
    const angle=i/54*Math.PI*2, radius=770+(i%5)*32, x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
    const h=32+(i%6)*10,r=32+(i%5)*7;
    const peak=new THREE.Mesh(new THREE.ConeGeometry(r,h,7),i%7===0?lavaMat:mountainMat);peak.position.set(x,h/2-3,z);peak.rotation.z=(i%3-1)*.08;peak.castShadow=true;root.add(peak);
    if(i%3===0){const cap=new THREE.Mesh(new THREE.ConeGeometry(r*.56,h*.32,7),snowMat);cap.position.set(x,h*.78-3,z);root.add(cap);}
  }
  // Hills, boulders, ancient pillars and roads keep the wilderness from becoming empty.
  const hillMat=mat(0x6d9d69,1), rockMat=mat(0x69787a,.98);
  for(let i=0;i<76;i++){
    const a=i*2.399,rad=280+(i%13)*39,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    const h=8+(i%7)*2.2, hill=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),hillMat);
    hill.position.set(x,h*.18,z);hill.scale.set(14+(i%5)*2,h,12+(i%4)*3);hill.rotation.y=a;root.add(hill);
    for(let k=0;k<2;k++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(2+(i%3),1),rockMat);rock.position.set(x+(k?1:-1)*8,.8,z+7*k);rock.scale.y=.65;root.add(rock);}
  }
  const pathMat=mat(0xb39a72,1);
  function road(a,b,w=3){
    const A=new THREE.Vector3(a[0],.015,a[1]),B=new THREE.Vector3(b[0],.015,b[1]),d=B.clone().sub(A),len=d.length();
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,.05,len),pathMat);m.position.copy(A).add(B).multiplyScalar(.5);m.rotation.y=Math.atan2(d.x,d.z);root.add(m);
  }
  const roadPoints=[[-155,-105],[-95,-45],[0,10],[85,-85],[165,-145],[200,-25],[120,115],[0,180],[-100,205],[-230,215],[-210,60],[-155,-105],[235,-240],[220,275],[-270,-190],[-390,-280],[0,-250],[210,-280],[385,-350],[540,-255],[720,-155],[665,-625],[240,-690],[-80,-790],[-430,-380],[-720,430],[-450,360],[-230,215],[80,540],[480,650],[80,-1120],[1120,-80],[-1120,120],[160,1120],[1080,900]];
  for(let i=0;i<roadPoints.length-1;i++)road(roadPoints[i],roadPoints[i+1],i===10?4:2.8);
  const cityRoads=[[[-390,-280],[-440,80]],[[-440,80],[-230,215]],[[-230,215],[-155,-105]],[[-155,-105],[20,-440]],[[20,-440],[165,-145]],[[165,-145],[445,105]],[[445,105],[385,-350]],[[385,-350],[220,275]],[[445,105],[720,-155]],[[720,-155],[665,-625]],[[665,-625],[-80,-790]],[[-80,-790],[-390,-280]],[[-720,430],[-440,80]],[[-720,430],[-230,215]],[[665,-625],[480,650]],[[80,-790],[80,-1120]],[[720,-155],[1120,-80]],[[-720,430],[-1120,120]],[[480,650],[160,1120]],[[480,650],[1080,900]]];
  for(const segment of cityRoads)road(segment[0],segment[1],3.6);
  // Asset loader with a procedural fallback to avoid a blank world when a file is unavailable.
  const modelCache=new Map();
  const worldStaticModels=[];
  let worldLodClock=0;
  function worldScene(path,x,z,desiredFootprint=128,yaw=0){
    if(!modelCache.has(path))modelCache.set(path,fetchGLB(path));
    modelCache.get(path).then(gltf=>{
      const clone=gltf.scene.clone(true);
      clone.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      const bounds=new THREE.Box3().setFromObject(clone),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      const scale=desiredFootprint/Math.max(.01,size.x,size.z);
      const offset=new THREE.Vector3(center.x,0,center.z).multiplyScalar(scale).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
      clone.scale.setScalar(scale);clone.rotation.y=yaw;
      clone.position.set(x-offset.x,-bounds.min.y*scale,z-offset.z);
      root.add(clone);worldStaticModels.push(clone);
      toast('Aydınlık Krallık · yeni kasaba yapıları yüklendi');
    }).catch(error=>console.warn('World scene asset fallback:',path,error));
  }
  function model(path,x,z,targetHeight=10,yaw=0,scaleExtra=1){
    if(!modelCache.has(path))modelCache.set(path,fetchGLB(path));
    modelCache.get(path).then(gltf=>{
      const clone=gltf.scene.clone(true);clone.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      const bounds=new THREE.Box3().setFromObject(clone),size=bounds.getSize(new THREE.Vector3()),s=targetHeight/Math.max(.01,size.y);
      clone.scale.setScalar(s*scaleExtra);clone.position.set(x,-bounds.min.y*s*scaleExtra,z);clone.rotation.y=yaw;root.add(clone);worldStaticModels.push(clone);
    }).catch(()=>{});
  }
  function fallbackHouse(x,z,color=0x9c7654){
    const g=new THREE.Group();box(g,0,1.8,0,9,3.6,8,mat(color));const roof=new THREE.Mesh(new THREE.ConeGeometry(7.4,3.4,4),mat(0x653b38));roof.position.y=5.2;roof.rotation.y=Math.PI/4;g.add(roof);box(g,0,1.25,4.06,1.4,2.5,.12,mat(0x4b3026));g.position.set(x,0,z);root.add(g);
  }
  function buildTown(place,index){
    const {x,z}=place,colors=[0x9e7655,0xb3875c,0x8a6555,0x9ca9a8];
    const houseVariants=[1,2,3,4].map(n=>'assets/models/architecture/quaternius-house-'+n+'.glb');
    const houseCount=index>=13?18:index>=10?38:index>=8?30:index>=5?24:index>=4?14:20;
    const wallCount=index>=13?18:index>=10?40:index>=8?32:index>=5?28:index>=4?16:22;
    for(let i=0;i<houseCount;i++){
      const a=i*Math.PI/10,rad=i<12?25:42,px=x+Math.cos(a)*rad,pz=z+Math.sin(a)*rad;
      const type=i%9;
      const housePath=index>=5?houseVariants[(i+index)%houseVariants.length]:'assets/models/architecture/house.glb';
      const urban=['2Story_Balcony_Mat','2Story_Columns_Mat','3Story_Balcony_Mat','3Story_Small_Mat','4Story_Center_Mat','4Story_Mat'];
      const urbanPath='assets/models/world-assets/buildings_pack_3/'+urban[(i+index)%urban.length]+'.glb';
      const buildingPath=index>=8&&type>=2?urbanPath:housePath;
      model(type===0?'assets/models/architecture/hall.glb':type===1?'assets/models/architecture/tower.glb':buildingPath,px,pz,type===0?19:type===1?24:index>=8?18:14,a+Math.PI/2,.9+(i%3)*.1);
      if(i%3===2)model('assets/models/architecture/tree.glb',px+8,pz+4,7,a,.9);
    }
    for(let i=0;i<wallCount;i++){
      const a=i*Math.PI/10,rad=index>=4?37:46;
      model('assets/models/architecture/wall.glb',x+Math.cos(a)*rad,z+Math.sin(a)*rad,5,a+Math.PI/2,1);
    }
    model('assets/models/architecture/tower.glb',x-4,z-46,28,0,1.1);
    // Four local service landmarks: market, inn, fountain and notice board.
    const fountain=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(7,7,.8,12),stone);base.position.y=.4;fountain.add(base);
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(4.5,5,.7,12),water);bowl.position.y=1;fountain.add(bowl);
    const jet=new THREE.Mesh(new THREE.CylinderGeometry(.25,.4,3,8),rune);jet.position.y=2.6;fountain.add(jet);
    fountain.position.set(x,z);root.add(fountain);
    box(root,x+10,.8,z-9,7,1.6,3,mat(0x80573b));
    for(let k=0;k<4;k++)box(root,x+7+k*2.1,2.0,z-9,.16,2.4,.16,mat(0x65432d));
    const board=new THREE.Group();box(board,0,2,0,3.5,2.6,.22,mat(0x583f30));box(board,0,2, .14,3,.11,.04,gold);board.position.set(x-12,0,z+9);root.add(board);
    // Market tents, lamps and benches.
    for(let k=0;k<3;k++){
      const px=x-18+k*18,pz=z+28;
      const tent=new THREE.Group();box(tent,0,1,0,6,1.8,4,mat([0x9b4e4e,0x4f7b87,0xb18a4d][k]));
      const canopy=new THREE.Mesh(new THREE.ConeGeometry(4.5,2.2,4),mat([0xc87166,0x639dac,0xd6b56c][k]));canopy.position.y=2.9;canopy.rotation.y=Math.PI/4;tent.add(canopy);
      for(const dx of [-2.5,2.5])box(tent,dx,1.3,1.7,.18,2.6,.18,mat(0x5b3e2b));
      tent.position.set(px,0,pz);root.add(tent);
    }
    for(let k=0;k<5;k++){
      const lamp=new THREE.Group();box(lamp,0,1.5,0,.22,3,.22,mat(0x543c2c));const orb=sphere(lamp,0,3.15,0,.32,gold,1);const light=new THREE.PointLight(0xffc77a,.8,13);light.position.y=3.1;lamp.add(light);lamp.position.set(x-38+k*18,0,z-35);root.add(lamp);
    }
    // Farmland and crop rows just outside town limits.
    for(let row=0;row<4;row++)for(let col=0;col<7;col++){
      const crop=sphere(root,x+50+col*2,.38,z+22+row*3,.32,mat(index%2?0x8bc15a:0x6cae50),1);crop.scale.set(.6,1.8,.6);
    }
  }
  places.slice(1).forEach((place,index)=>buildTown(place,index));
  // Distinct industrial and coastal skylines use the new city kit instead of repeating village houses.
  const cityAsset=(name,x,z,h=18,yaw=0)=>model('assets/models/world-assets/kaykit-city-builder-bits/'+name+'.glb',x,z,h,yaw,1);
  for(let i=0;i<9;i++){
    const a=i*Math.PI/4.5,r=38+(i%3)*18;
    cityAsset('building_'+String.fromCharCode(97+(i%8)),720+Math.cos(a)*r,-155+Math.sin(a)*r,22+(i%3)*4,a+Math.PI/2);
  }
  cityAsset('watertower',770,-90,17,0);
  cityAsset('building_a',665,-625,25,.2);cityAsset('building_b',690,-610,22,1.1);
  cityAsset('building_c',640,-640,21,2.1);cityAsset('building_d',680,-670,24,2.8);
  cityAsset('building_e',-80,-790,26,.1);cityAsset('building_f',-45,-805,24,1.3);
  cityAsset('building_g',-115,-815,22,2.2);cityAsset('building_h',-55,-760,23,3.1);
  for(const p of [[-90,-805],[10,-790],[720,-180],[710,-130],[670,-650]])model('assets/models/world-assets/real_time_strategy_pack/Market_FirstAge_Level1.glb',p[0],p[1],15,0,.9);
  const cityServiceProps=[
    ['assets/models/world-assets/medieval_village_pack/Blacksmith.glb',724,-104,9],
    ['assets/models/world-assets/medieval_village_pack/Inn.glb',682,-210,10],
    ['assets/models/world-assets/medieval_village_pack/Stable.glb',-690,448,9],
    ['assets/models/world-assets/medieval_village_pack/MarketStand_1.glb',650,-580,5],
    ['assets/models/world-assets/medieval_village_pack/MarketStand_2.glb',680,-580,5],
    ['assets/models/world-assets/house_interior_pack/Bookshelf.glb',625,-665,3],
    ['assets/models/world-assets/house_interior_pack/Fireplace.glb',650,-665,3],
    ['assets/models/world-assets/house_interior_pack/Light_Chandelier.glb',690,-680,4],
    ['assets/models/world-assets/ships_pack/Sail_ship.glb',-80,-880,14],
    ['assets/models/world-assets/ships_pack/BoatWSail.glb',-25,-850,7],
    ['assets/models/world-assets/real_time_strategy_pack/Windmill_FirstAge.glb',-760,470,15]
  ];
  for(const [path,x,z,h] of cityServiceProps)model(path,x,z,h,0,1);
  worldScene('assets/models/regions/medieval-mmo-starter-realm.glb',places[0].x,places[0].z,142,Math.PI*.08);
  // Each smaller settlement gets a recognizable landmark rather than another copy of the capital.
  function buildMistObservatory(x,z){
    const base=new THREE.Mesh(new THREE.CylinderGeometry(9,11,1.2,12),stone);base.position.set(x,.6,z);root.add(base);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,pillar=new THREE.Mesh(new THREE.CylinderGeometry(.65,.85,7,7),stone);pillar.position.set(x+Math.cos(a)*7,4,z+Math.sin(a)*7);root.add(pillar);}
    const ring=new THREE.Mesh(new THREE.TorusGeometry(7.3,.35,8,36),gold);ring.position.set(x,7.3,z);root.add(ring);
    const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(1.8,2),rune);orb.position.set(x,9,z);root.add(orb);
  }
  function buildEmberSprings(x,z){
    const pool=new THREE.Mesh(new THREE.CircleGeometry(10,40),water);pool.rotation.x=-Math.PI/2;pool.position.set(x,-.015,z);root.add(pool);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(10,.55,8,40),stone);rim.rotation.x=Math.PI/2;rim.position.set(x,.25,z);root.add(rim);
    for(let i=0;i<5;i++){const vent=sphere(root,x-9+i*4.5,.8,z-4+(i%2)*8,.8,mat(0x78645d),1);vent.scale.set(1,.6,1);}
    const steam=new THREE.Mesh(new THREE.CylinderGeometry(1,2.3,12,8,1,true),new THREE.MeshBasicMaterial({color:0xd6d0c2,transparent:true,opacity:.12,side:THREE.DoubleSide}));steam.position.set(x,6,z);root.add(steam);
  }
  buildMistObservatory(-390,-280);buildEmberSprings(385,-350);
  // Forest groves, orchards, crystal clusters, abandoned ruins and lookout posts.
  const forestTree='assets/models/architecture/tree.glb';
  for(let i=0;i<28;i++){
    const a=i*2.4,r=90+(i%7)*15,x=Math.cos(a)*r,z=70+Math.sin(a)*r;
    if(Math.hypot(x,z)<65)continue;
    model(forestTree,x,z,8+(i%5),a,.65+(i%3)*.13);
  }
  for(let i=0;i<28;i++){
    const a=i*2.1,r=24+(i%6)*8,x=85+Math.cos(a)*r,z=-85+Math.sin(a)*r;
    const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(2+(i%3),1),i%2?portalMat:rune);crystal.position.set(x,1.8+(i%3),z);crystal.scale.set(.7,1.8,.7);root.add(crystal);
  }
  for(let i=0;i<16;i++){
    const x=-300+(i%4)*18,z=205+Math.floor(i/4)*18;
    model('assets/models/architecture/rock.glb',x,z,4+i%3, i*.3,1.2);
  }
  // NPCs are original low-poly townsfolk silhouettes; no weapon props.
  const npcs=[];
  const npcMats=[mat(0x587c9a),mat(0x8b5c50),mat(0x6d8456),mat(0x9a8659),mat(0x5c647d),mat(0x8c6a93)];
  function nameSprite(label){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112;const ctx=canvas.getContext('2d');
    ctx.fillStyle='rgba(7,16,23,.82)';ctx.strokeStyle='rgba(238,211,153,.95)';ctx.lineWidth=5;
    ctx.beginPath();ctx.roundRect(5,5,502,102,20);ctx.fill();ctx.stroke();
    ctx.font='bold 40px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0cb';ctx.fillText(label,256,68);
    const tex=new THREE.CanvasTexture(canvas),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    sprite.scale.set(4.7,1.03,1);sprite.position.y=3.45;return sprite;
  }
  function addNPC(data){
    const group=new THREE.Group();group.position.set(data.x,0,data.z);group.userData={npc:true,data};
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.35,.7,4,8),npcMats[data.variant%npcMats.length]);body.position.y=1.08;body.castShadow=true;group.add(body);
    const head=sphere(group,0,2.0,0,.28,mat(0xe3bd9a),1);head.scale.set(.9,1.1,.9);
    const hood=new THREE.Mesh(new THREE.ConeGeometry(.35,.5,7),mat(data.variant%2?0x354b5f:0x664b39));hood.position.y=2.4;group.add(hood);
    box(group,0,.3,0,.62,.45,.48,mat(0x54483d));
    if(data.model){
      fetchGLB(data.model).then(gltf=>{
        const clone=gltf.scene.clone(true),bounds=new THREE.Box3().setFromObject(clone),size=bounds.getSize(new THREE.Vector3()),scale=2.35/Math.max(.01,size.y);
        clone.scale.setScalar(scale);clone.position.y=-bounds.min.y*scale;
        clone.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        body.visible=false;head.visible=false;hood.visible=false;group.add(clone);
      }).catch(()=>{});
    }
    const label=nameSprite(data.name);group.add(label);group.userData.home=new THREE.Vector3(data.x,0,data.z);group.userData.roaming=!!data.roaming;group.userData.roamPhase=Math.random()*6.28;
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.48,.045,7,22),gold);halo.rotation.x=Math.PI/2;halo.position.y=.09;group.add(halo);group.userData.halo=halo;
    root.add(group);npcs.push(group);return group;
  }
  const npcData=[
    {id:'elden',name:'Elden',role:'Şehir yöneticisi',place:0,x:-154,z:-75,variant:0,greeting:'Başkent yolları son günlerde tehlikeli. Haritacımız kuzey geçidinde kayboldu.',quest:'lost-map'},
    {id:'mira',name:'Mira',role:'Otacı',place:0,x:-128,z:-118,variant:2,greeting:'Bahçemdeki meyveleri toplarsan yolculuk için sana şifalı erzak hazırlayabilirim.',quest:'orchard'},
    {id:'taren',name:'Taren',role:'Demirci',place:0,x:-178,z:-100,variant:1,greeting:'Atölyemde gezgin kıyafetleri, dayanıklı zırh görünümleri ve yol ekipmanları hazırlıyorum.',shop:'smith'},
    {id:'lora',name:'Lora',role:'Han işletmecisi',place:0,x:-145,z:-145,variant:3,greeting:'Yolları bilen herkesin bir hikâyesi vardır. Dinlenmek ve erzak almak istersen buradayım.',shop:'inn'},
    {id:'orin',name:'Orin',role:'Göl araştırmacısı',place:1,x:156,z:-123,variant:4,greeting:'Gölün altında eski bir tapınak var. Üç ışık mührünü doğru sırayla uyandırmalısın.',quest:'sunken'},
    {id:'sela',name:'Sela',role:'Balıkçı',place:1,x:185,z:-160,variant:2,greeting:'Kıyı boyunca parlayan taşlar bulabilirsin. Bazıları eski mekanizmaların anahtarıdır.',quest:'crystals'},
    {id:'bora',name:'Bora',role:'Zanaatkâr',place:1,x:137,z:-175,variant:1,greeting:'Göl kasabasında gezginler için çanta ve kamp malzemeleri yapıyorum.',shop:'gear'},
    {id:'yaren',name:'Yaren',role:'Liman kaptanı',place:2,x:-214,z:230,variant:0,greeting:'Yüksek fenerin ötesinde taş bir bekçi dolaşıyor. Onu geçmeden dağ yoluna çıkma.',quest:'stone-guardian'},
    {id:'niko',name:'Niko',role:'Haritacı',place:2,x:-246,z:194,variant:4,greeting:'Uçurumların çevresinde eski geçitler ve kayıp işaretler var. Keşif notlarımı tamamlamama yardım et.',quest:'lookout'},
    {id:'suna',name:'Suna',role:'Şifacı',place:2,x:-252,z:235,variant:2,greeting:'Kış gelmeden kıyıdaki meyve bahçesinden erzak toplamalıyız.',quest:'berries'},
    {id:'kael',name:'Kael',role:'Dağ rehberi',place:3,x:216,z:287,variant:5,greeting:'Buz mahzeninin kapısı yalnızca üç eski rün doğru sırayla etkinleşirse açılır.',quest:'ice-crypt'},
    {id:'sera',name:'Sera',role:'Gözlemci',place:4,x:-390,z:-260,variant:2,greeting:'Sisli sırtlardaki eski gözlemevini yeniden açmak istiyorum. Kuleye kadar giden patikayı keşfet.',quest:'mist-observatory'},
    {id:'eren',name:'Eren',role:'Kaplıca bekçisi',place:5,x:385,z:-330,variant:3,greeting:'Kor Vadisi çevresindeki sıcak kaynakları haritaya işaretlememiz gerekiyor. Vadinin kuzey çıkıntısına git.',quest:'ember-springs'},
    {id:'yuki',name:'Yuki',role:'Kâşif',place:3,x:242,z:256,variant:3,greeting:'Kızıl geçitteki gölge bekçisi, efsanevi mahzenin anahtarlarından birini taşıyor.',quest:'keys'},
    {id:'rhea',name:'Rhea',role:'Gümüşorman kütüphanecisi',place:6,x:-448,z:100,variant:4,greeting:'Kökaltı Mabedi’nin eski haritasını buldum. Beş yaşam çekirdeğinin sırasını çözebilir misin?',quest:'rootbound'},
    {id:'miran',name:'Miran',role:'Ayışığı fener bekçisi',place:7,x:10,z:-420,variant:5,greeting:'Fırtına Kasası yalnızca rüzgâr işaretleri doğru sırayla izlenirse açılır.',quest:'stormvault'},
    {id:'solen',name:'Solen',role:'Güneşhisar keşifçisi',place:8,x:430,z:118,variant:1,greeting:'Kristal Kule’deki ışık düğümleri eski bir gökyüzü haritasını saklıyor.',quest:'crystalspire'},
    {id:'toma',name:'Toma',role:'Seyyah ve aşçı',place:6,x:-420,z:58,variant:2,greeting:'Gümüşorman çevresindeki meyve ve otlar uzun yolculuklar için çok değerli.',quest:'silver-provisions'},
    {id:'vela',name:'Vela',role:'Liman haritacısı',place:7,x:42,z:-458,variant:3,greeting:'Kıyıdaki eski seyir noktasını ziyaret edersen sana yeni rotalar gösterebilirim.',quest:'moon-route'},
    {id:'orhan',name:'Orhan',role:'Güneşhisar bahçıvanı',place:8,x:462,z:80,variant:2,greeting:'Ovanın meyve bahçelerinde bolca erzak var. Topladıklarını han mutfağında pişirebilirsin.',quest:'sun-orchard'},
    {id:'duru',name:'Duru',role:'Otomobil galerisi işletmecisi',place:9,x:700,z:-138,variant:3,model:'assets/models/world-assets/modular_women/Formal.glb',greeting:'Dişliova’da dört farklı gezgin aracı sergiliyoruz. Satın aldığın aracı meydandaki otoparktan alabilirsin.',shop:'vehicle'},
    {id:'koral',name:'Koral',role:'Usta tamirci',place:9,x:752,z:-184,variant:1,model:'assets/models/world-assets/modular_men/Worker.glb',greeting:'Araç bakımı, lastik kontrolü ve motor ayarı yaparım. Uzun yollar için aracını sağlam tut.',shop:'garage',job:'garage'},
    {id:'ekin',name:'Ekin',role:'Posta dağıtım sorumlusu',place:9,x:735,z:-122,variant:2,model:'assets/models/world-assets/modular_men/Casual.glb',greeting:'Şehirler arasında mektup ve paket taşıyan gezginlere ücret ödüyoruz.',job:'courier'},
    {id:'lalin',name:'Lalin',role:'Berber ve saç tasarımcısı',place:10,x:650,z:-606,variant:4,model:'assets/models/world-assets/modular_women/Casual.glb',greeting:'Yeni saç modelleri ve renkleriyle görünümünü değiştirebilirim.',shop:'barber'},
    {id:'mara',name:'Mara',role:'Terzi',place:10,x:685,z:-650,variant:5,model:'assets/models/world-assets/modular_women/Formal.glb',greeting:'Pelerin ve kıyafet renklerini seç. Her şehirde farklı kumaşlar bulabilirsin.',shop:'tailor'},
    {id:'elya',name:'Elya',role:'Büyü kitapçısı',place:10,x:630,z:-650,variant:4,model:'assets/models/world-assets/modular_women/Witch.glb',greeting:'Işık, şifa ve yol bulma üzerine eski kitaplar satıyorum. Kitapları öğrenince büyü menüsünden kullanabilirsin.',shop:'spell'},
    {id:'beril',name:'Beril',role:'Pazar yöneticisi',place:10,x:680,z:-590,variant:2,model:'assets/models/world-assets/modular_women/Worker.glb',greeting:'Panayır tezgâhları için meyve ve ot hazırlayan yardımcılar arıyorum.',job:'market'},
    {id:'tuna',name:'Tuna',role:'Ahır sorumlusu',place:11,x:-700,z:400,variant:1,model:'assets/models/world-assets/modular_men/Farmer.glb',greeting:'Atların yemlenmesine ve ahırın düzenlenmesine yardım edebilirsin.',job:'stable'},
    {id:'nare',name:'Nare',role:'Liman etkinlik düzenleyicisi',place:12,x:-100,z:-760,variant:3,model:'assets/models/world-assets/modular_women/Adventurer.glb',greeting:'Taçliman’da belirli saatlerde deniz feneri şenlikleri ve müzik geceleri düzenlenir.',job:'festival'},
    {id:'pamir',name:'Pamir',role:'Çiftlik sahibi',place:11,x:-748,z:418,variant:0,model:'assets/models/world-assets/modular_men/Farmer.glb',greeting:'Rüzgârtepe çiftliğinde atlara bakmak ve ürünleri pazara götürmek için yardımcı arıyorum.',job:'stable'},
    {id:'feray',name:'Feray',role:'Kıyı kitapçısı',place:12,x:-45,z:-760,variant:4,model:'assets/models/world-assets/modular_women/Worker.glb',greeting:'Fener çevresindeki eski kütüphanede ışık ve yön bulma kitapları bulabilirsin.',shop:'spell'},
    {id:'ayaz',name:'Ayaz',role:'Kuzey hanı işletmecisi',place:13,x:80,z:-1090,variant:0,greeting:'Kuzey yolları uzun ve soğuk. Sıcak yemek ve dinlenme için hana beklerim.',shop:'inn'},
    {id:'selin',name:'Selin',role:'Kış panayırı terzisi',place:13,x:115,z:-1145,variant:2,greeting:'Kuzey kumaşlarıyla yeni pelerin renkleri hazırlıyorum.',shop:'tailor'},
    {id:'sahir',name:'Sahir',role:'Vaha pazar sorumlusu',place:14,x:1090,z:-80,variant:1,greeting:'Kervanlar için erzak ve yol malzemesi satıyorum.',shop:'market',job:'market'},
    {id:'derya',name:'Derya',role:'Batıgöl balık pazarı',place:15,x:-1090,z:120,variant:3,greeting:'Pazar için meyve ve ot toplayan yardımcılar arıyorum.',job:'market'},
    {id:'mert',name:'Mert',role:'Güneyyeli liman ustası',place:16,x:160,z:1080,variant:1,greeting:'Liman çevresindeki işaretleri ziyaret eden kuryelere ödeme yapıyoruz.',job:'courier'},
    {id:'sena',name:'Sena',role:'Eski Raykent garaj işletmecisi',place:17,x:1080,z:860,variant:4,greeting:'Gezgin araçlarının bakımını yaparım. Parça ve servis için uğrayabilirsin.',shop:'garage'},
    {id:'nisa',name:'Nisa',role:'Gezgin berberi',place:10,x:642,z:-630,variant:4,greeting:'Berber dükkânında çıraklık yapmak istersen üç kasaba sakininin saç bakım randevusunu düzenlememe yardım et.',shop:'barber',job:'barber'}
  ];
  npcData.forEach(addNPC);
  // Wandering civilians and guards make town squares feel occupied.
  for(const place of places)for(let i=0;i<2;i++){
    const data={name:['Gezgin','Esnaf'][i%2],role:'Kasaba sakini',x:place.x+Math.cos(i*1.25)*15,z:place.z+Math.sin(i*1.25)*15,variant:i+1,roaming:true};
    const n=addNPC(data);n.userData.data.greeting='Kasaba meydanı bugün oldukça hareketli. Yeni görevler ilan panosunda seni bekliyor.';
  }
  // Mini-bosses use separate AI styles and carry one ancient key each.
  const miniBosses=[
    {id:'stone',name:'Taş Nöbetçi',kind:'oni',x:-315,z:115,style:'slam',hp:980,color:0x9ab7a9,keyRequired:true},
    {id:'ice',name:'Buz Hayaleti',kind:'mystic',x:305,z:155,style:'caster',hp:860,color:0x81e7ff,keyRequired:true},
    {id:'ember',name:'Kül Muhafızı',kind:'oni',x:305,z:-290,style:'charger',hp:1120,color:0xff9258,keyRequired:true},
    {id:'verdant',name:'Köklerin Bekçisi',kind:'shade',x:-465,z:125,style:'caster',hp:920,color:0x75d58d,keyRequired:false},
    {id:'moon',name:'Ay Feneri Muhafızı',kind:'mystic',x:20,z:-485,style:'charger',hp:1040,color:0x9b8cff,keyRequired:false},
    {id:'sun',name:'Güneşhisar Muhafızı',kind:'oni',x:465,z:155,style:'slam',hp:1320,color:0xffc15e,keyRequired:false}
  ];
  for(const b of miniBosses){
    const e=addEnemy(b.kind,b.x,b.z);const u=e.userData;
    u.miniBoss=true;u.miniBossId=b.id;u.aiStyle=b.style;u.keyRequired=b.keyRequired!==false;u.maxHp=u.hp=b.hp;u.specialTimer=2.2;u.phase=1;u.keyDropped=false;e.scale.setScalar(1.75);
    const aura=new THREE.Mesh(new THREE.TorusGeometry(1.7,.08,8,32),new THREE.MeshBasicMaterial({color:b.color,transparent:true,opacity:.72}));aura.rotation.x=Math.PI/2;aura.position.y=.12;e.add(aura);u.bossAura=aura;
    const weak=sphere(e,0,1.85,.32,.32,new THREE.MeshStandardMaterial({color:b.color,emissive:b.color,emissiveIntensity:1.8}),2);weak.userData.weakPoint=true;u.weakPoint=weak;
    const crown=sphere(e,0,3.0,0,.38,new THREE.MeshStandardMaterial({color:b.color,emissive:b.color,emissiveIntensity:.8}),1);u.crown=crown;
  }
  // Seven separately themed dungeon entrances; the final vault still requires all three guardian keys.
  const dungeons=[
    {id:'sunken',name:'Batık Tapınak',x:72,z:170,color:0x44d5de,seq:[1,0,2],kind:'water',hint:'Yankı aynalarının ışık sırasını çöz.'},
    {id:'ice',name:'Buz Mahzeni',x:345,z:250,color:0x8edfff,seq:[0,1,2],kind:'ice',puzzle:'reverse',hint:'Buz levhalarındaki işaretleri sondan başa izle.'},
    {id:'ember',name:'Kızıl Ocak',x:-340,z:-220,color:0xff9b51,seq:[0,2,3,1],kind:'fire',hint:'Dört ocak mührünü sırayla uyandır.'},
    {id:'rootbound',name:'Kökaltı Mabedi',x:-475,z:-115,color:0x77d18b,seq:[0,1,2,3,4],kind:'forest',puzzle:'outside-in',hint:'Dış köklerden merkeze doğru ilerle.'},
    {id:'stormvault',name:'Fırtına Kasası',x:35,z:-485,color:0xa0aaff,seq:[0,1,2,3,4],kind:'storm',puzzle:'wind-skip',hint:'Rüzgârın her ikinci sütununa basarak ilerle.'},
    {id:'crystalspire',name:'Kristal Kule',x:470,z:245,color:0xc49cff,seq:[0,1,2,3,4],kind:'crystal',puzzle:'spiral',hint:'Kristalleri ışık halkasının spiral sırasıyla eşleştir.'},
    {id:'legend',name:'Efsanevi Zindan',x:0,z:410,color:0xb28aff,seq:[2,0,3,1],kind:'void',hint:'Üç kadim anahtar olmadan son kapı açılmaz.',locked:true}
  ];
  const rooms=[];
  function buildPortal(d){
    const g=new THREE.Group();const arch=mat(0x697983,.6,.3);box(g,-3,3,0,.75,6,.8,arch);box(g,3,3,0,.75,6,.8,arch);box(g,0,6,0,6.8,.8,.8,arch);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.1,.16,9,44),new THREE.MeshStandardMaterial({color:d.color,emissive:d.color,emissiveIntensity:1.6,metalness:.4,roughness:.2}));ring.position.y=2.8;g.add(ring);
    const field=new THREE.Mesh(new THREE.CircleGeometry(1.9,40),new THREE.MeshBasicMaterial({color:d.color,transparent:true,opacity:.24,side:THREE.DoubleSide}));field.position.set(0,2.8,.05);g.add(field);
    for(let i=0;i<5;i++){const runeStone=sphere(g,Math.cos(i*1.256)*2.8,1.1+Math.sin(i*1.256)*.45,.35,.22,new THREE.MeshStandardMaterial({color:d.color,emissive:d.color,emissiveIntensity:.8}),1);runeStone.scale.set(.55,1.3,.55);}
    g.position.set(d.x,0,d.z);root.add(g);d.group=g;
  }
  dungeons.forEach((d,i)=>{
    buildPortal(d);
    const side=i%2?1:-1;
    model('assets/models/dungeon/wall-arched.glb',d.x,d.z-4,10,Math.PI,1.15);
    model('assets/models/dungeon/pillar-decorated.glb',d.x+side*5.8,d.z-1,8,0,1.05);
    model('assets/models/dungeon/torch-lit.glb',d.x-side*5.8,d.z-1,3,0,1);
    if(i%2===0)model('assets/models/dungeon/chest-gold.glb',d.x+side*8,d.z+5,2,0,.85);
  });
  // Key temples are self-contained 3D spaces with different materials, architecture and mechanics.
  const ROOM_ORIGIN=[780,760];
  let currentDungeon=null, returnPosition=null;
  const runeTargets=[];
  function createRoom(d,index){
    const room=new THREE.Group(),x=ROOM_ORIGIN[0]+index*170,z=ROOM_ORIGIN[1];
    const floorColors={water:0x355f67,ice:0x7899ad,fire:0x67433b,void:0x292b4f,forest:0x315b43,storm:0x333f65,crystal:0x3d386d};
    const floorMesh=new THREE.Mesh(new THREE.PlaneGeometry(74,62),mat(floorColors[d.kind],.8,.15));floorMesh.rotation.x=-Math.PI/2;floorMesh.position.set(x,-.04,z);room.add(floorMesh);
    const wallTones={ice:0x7295a8,fire:0x684c42,void:0x464067,forest:0x486b4f,storm:0x4e5878,crystal:0x6e6298};
    const wallColor=mat(wallTones[d.kind]||0x566d70,.72,.2);
    for(let side of [-1,1])for(let k=0;k<6;k++){const col=new THREE.Mesh(new THREE.BoxGeometry(1.8,8,1.8),wallColor);col.position.set(x+side*35,4,z-25+k*10);room.add(col);}
    for(let k=0;k<8;k++){const col=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.3,8,8),wallColor);col.position.set(x-28+k*8,4,z+29);room.add(col);}
    const dais=new THREE.Mesh(new THREE.CylinderGeometry(8,9,1.1,12),stone);dais.position.set(x,0.45,z+6);room.add(dais);
    const center=new THREE.Mesh(new THREE.OctahedronGeometry(2.1,2),new THREE.MeshStandardMaterial({color:d.color,emissive:d.color,emissiveIntensity:1.5,roughness:.2,metalness:.2}));center.position.set(x,4,z+6);room.add(center);
    // The light beam / frozen rune / fire ring motif differs per room.
    for(let i=0;i<d.seq.length;i++){
      const px=x+(i-(d.seq.length-1)/2)*10,pz=z-10;
      const runeGroup=new THREE.Group();
      const base=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.8,1.2,8),wallColor);base.position.y=.6;runeGroup.add(base);
      const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(1.15,1),new THREE.MeshStandardMaterial({color:d.color,emissive:d.color,emissiveIntensity:.38,metalness:.25,roughness:.22}));crystal.position.y=2;runeGroup.add(crystal);
      const halo=new THREE.Mesh(new THREE.TorusGeometry(1.55,.07,8,28),new THREE.MeshBasicMaterial({color:d.color,transparent:true,opacity:.58}));halo.rotation.x=Math.PI/2;halo.position.y=1.15;runeGroup.add(halo);
      runeGroup.position.set(px,0,pz);room.add(runeGroup);
      runeObjects.push({dungeonId:d.id,index:i,position:new THREE.Vector3(px,0,pz),group:runeGroup,crystal,halo,lit:false});
    }
    // Room-specific scenery.
    if(d.kind==='water'){
      const pools=[-23,23].map(px=>{const m=new THREE.Mesh(new THREE.CircleGeometry(7,32),water);m.rotation.x=-Math.PI/2;m.position.set(x+px,-.015,z+7);room.add(m);return m;});
      for(const px of [-30,30])box(room, x+px,2,z+6,1,4,1,gold);
    } else if(d.kind==='ice'){
      for(let i=0;i<16;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(1.2+(i%3),5+(i%4),6),snowMat);c.position.set(x-30+(i%8)*9,2,z-25+Math.floor(i/8)*47);room.add(c);}
    } else if(d.kind==='fire'){
      for(let i=0;i<8;i++){const flame=sphere(room,x-27+(i%4)*18,2,z-15+Math.floor(i/4)*30,1.15,new THREE.MeshStandardMaterial({color:0xff8b44,emissive:0xe54c19,emissiveIntensity:1.4}),1);flame.scale.y=1.8;}
    } else if(d.kind==='forest'){
      for(let i=0;i<7;i++){
        const a=i*Math.PI*2/7,rootBeam=new THREE.Mesh(new THREE.CylinderGeometry(.28,.8,10,7),mat(0x72543a));
        rootBeam.position.set(x+Math.cos(a)*21,3.8,z+Math.sin(a)*18);rootBeam.rotation.z=Math.cos(a)*.32;rootBeam.rotation.x=Math.sin(a)*.3;room.add(rootBeam);
        sphere(room,x+Math.cos(a)*18,1.3,z+Math.sin(a)*16,1.1,rune,1);
      }
      for(let i=0;i<10;i++){const mushroom=sphere(room,x-27+(i%5)*13,.8,z-20+Math.floor(i/5)*38,.85,mat(i%2?0x9b6bbd:0x6d9b72),1);mushroom.scale.y=1.5;}
    } else if(d.kind==='storm'){
      for(let i=0;i<5;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(7+i*3,.13,8,48),new THREE.MeshStandardMaterial({color:d.color,emissive:d.color,emissiveIntensity:.7,transparent:true,opacity:.72}));ring.position.set(x,2+i*2,z+4);ring.rotation.x=Math.PI/2;room.add(ring);}
      for(let i=0;i<6;i++){const p=sphere(room,x+Math.cos(i*Math.PI/3)*23,2+(i%3)*2,z+Math.sin(i*Math.PI/3)*20,1.1,portalMat,1);p.scale.y=2.4;}
    } else if(d.kind==='crystal'){
      for(let i=0;i<18;i++){const shard=new THREE.Mesh(new THREE.OctahedronGeometry(1.1+(i%4)*.35,1),new THREE.MeshStandardMaterial({color:i%2?d.color:0x75d9ef,emissive:i%2?d.color:0x75d9ef,emissiveIntensity:.85,metalness:.35,roughness:.2}));shard.position.set(x-29+(i%6)*11,1.6+(i%4),z-22+Math.floor(i/6)*22);shard.scale.y=2.1;room.add(shard);}
    } else {
      const orbit=new THREE.Mesh(new THREE.TorusGeometry(14,.18,8,64),portalMat);orbit.position.set(x,9,z+6);orbit.rotation.x=Math.PI/2;room.add(orbit);
      for(let i=0;i<10;i++){const star=sphere(room,x+Math.cos(i*.628)*23,4+(i%3)*3,z+6+Math.sin(i*.628)*23,.65,gold,1);}
    }
    const exit=new THREE.Group();const exRing=new THREE.Mesh(new THREE.TorusGeometry(2.1,.15,8,32),new THREE.MeshStandardMaterial({color:0xf1d594,emissive:0x98743a,emissiveIntensity:1.2}));exRing.position.y=2.6;exit.add(exRing);exit.position.set(x,0,z-26);room.add(exit);
    room.userData={dungeonId:d.id,x,z,exit};root.add(room);rooms.push(room);d.room=room;d.roomX=x;d.roomZ=z;
  }
  dungeons.forEach(createRoom);
  const state={coins:420,fruit:0,herbs:0,meals:0,keys:0,crystals:0,materials:0,cosmetics:0,
    vehicles:[],vehicleCondition:100,spells:[],activeJob:'',jobProgress:0,jobCompletions:0,jobVisited:[],
    hairStyle:0,hairColor:0xe2bd8b,outfitStyle:0,eventDay:0};
  const jobDefinitions={
    courier:{title:'Şehirler Arası Kurye',kind:'visit',steps:[{x:165,z:-145,name:'Kristal Göl'},{x:445,z:105,name:'Güneşhisar'},{x:720,z:-155,name:'Dişliova'}],reward:220,xp:55},
    market:{title:'Pazar Tezgâhı Yardımcısı',kind:'fruit',target:5,reward:100,xp:35},
    stable:{title:'Ahır Yardımcısı',kind:'herb',target:4,reward:135,xp:40},
    festival:{title:'Şenlik Hazırlığı',kind:'visit',steps:[{x:665,z:-625,name:'Gümüşpazar'},{x:-80,z:-790,name:'Taçliman'}],reward:175,xp:45},
    garage:{title:'Tamirhane Çırağı',kind:'visit',steps:[{x:700,z:-155,name:'Dişliova garajı'},{x:665,z:-625,name:'Gümüşpazar teslimatı'}],reward:160,xp:45},
    barber:{title:'Berber Çırağı',kind:'talk',target:3,reward:120,xp:40}
  };
  const vehicleInstances=[];
  let drivingVehicle=null;
  const vehicleAsset=name=>'assets/models/world-assets/kaykit-city-builder-bits/'+name+'.glb';
  function createVehicle(modelName,x,z,owned=false){
    const group=new THREE.Group();group.position.set(x,0,z);root.add(group);
    const item={modelName,group,owned,speed:0,yaw:0,condition:100};
    vehicleInstances.push(item);
    fetchGLB(vehicleAsset(modelName)).then(gltf=>{
      const clone=gltf.scene.clone(true),bounds=new THREE.Box3().setFromObject(gltf.scene),size=bounds.getSize(new THREE.Vector3()),scale=1.65/Math.max(.01,size.y);
      clone.scale.setScalar(scale);clone.position.y=-bounds.min.y*scale;
      clone.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      group.add(clone);
    }).catch(error=>console.warn('Vehicle model fallback:',modelName,error));
    return item;
  }
  createVehicle('car_sedan',735,-205,false);
  createVehicle('car_hatchback',765,-205,false);
  createVehicle('car_stationwagon',795,-205,false);
  createVehicle('car_taxi',825,-205,false);
  function addJobProgress(kind,amount=1,key=null){
    const def=jobDefinitions[state.activeJob];if(!def||def.kind!==kind||state.jobProgress>=(def.target||def.steps.length))return;
    if(key){state.jobVisited=state.jobVisited||[];if(state.jobVisited.includes(key))return;state.jobVisited.push(key);}
    state.jobProgress=Math.min(def.target||def.steps.length,state.jobProgress+amount);
    persist();
    const total=def.target||def.steps.length;
    toast(def.title+' · '+state.jobProgress+'/'+total);
  }
  function beginJob(id){
    const def=jobDefinitions[id];if(!def)return;
    if(state.activeJob&&state.activeJob!==id){toast('Önce mevcut işini tamamla.');return;}
    state.activeJob=id;state.jobProgress=0;state.jobVisited=[];persist();toast('İş başladı: '+def.title);
  }
  function collectJobReward(){
    const def=jobDefinitions[state.activeJob];if(!def)return;
    const total=def.target||def.steps.length;if(state.jobProgress<total){toast('İş henüz tamamlanmadı.');return;}
    state.coins+=def.reward;state.jobCompletions=(state.jobCompletions||0)+1;
    const xp=def.xp;state.activeJob='';state.jobProgress=0;persist();gainXP?.(xp);
    toast('İş ücreti alındı · +'+def.reward+' altın');journalModal();
  }
  function getJobPanel(npc){
    if(!npc.job)return '';
    const def=jobDefinitions[npc.job];if(!def)return '';
    if(state.activeJob===npc.job){
      const total=def.target||def.steps.length,complete=state.jobProgress>=total;
      return '<div class="ow-tile"><strong>'+def.title+'</strong><small>'+(complete?'Teslimata hazırsın.':'İlerleme: '+state.jobProgress+'/'+total)+'</small><div class="ow-actions">'+(complete?'<button class="primary" data-ow="job-claim">ÜCRETİ AL · '+def.reward+' ALTIN</button>':'<span class="muted">Görev sürüyor; işaretli durakları veya malzemeleri tamamla.</span>')+'</div></div>';
    }
    if(state.activeJob)return '<p class="muted">Önce açık işini tamamla: '+jobDefinitions[state.activeJob].title+'</p>';
    return '<div class="ow-tile"><strong>Günlük İş: '+def.title+'</strong><small>Ödeme: '+def.reward+' altın · Deneyim: '+def.xp+' XP</small><div class="ow-actions"><button class="primary" data-ow="job-start" data-id="'+npc.job+'">İŞE BAŞLA</button></div></div>';
  }
  function createOwnedVehicle(modelName){
    if(!state.vehicles.includes(modelName))state.vehicles.push(modelName);
    const x=735+(state.vehicles.length-1)*14,z=-245;
    const item=createVehicle(modelName,x,z,true);state.vehicleCondition=100;persist();
    toast('Aracın hazır · Dişliova otoparkında');
    return item;
  }
  function enterVehicle(item){
    if(!item.owned){toast('Bu araç galeride sergileniyor. Satın almak için Duru ile konuş.');return;}
    if(drivingVehicle){toast('Zaten bir araçtasın.');return;}
    if(state.vehicleCondition<=0){toast('Aracın bakım istiyor; Koral’ın tamirhanesine git.');return;}
    drivingVehicle=item;item.speed=0;item.yaw=item.group.rotation.y;
    player.visible=false;player.position.set(item.group.position.x,item.group.position.y,item.group.position.z);
    document.getElementById('ow-vehicle-exit')?.classList.add('show');
    toast('Araca bindin · joystick ile sür');
  }
  function exitVehicle(){
    if(!drivingVehicle)return;
    const item=drivingVehicle;item.speed=0;player.visible=true;
    const side=new THREE.Vector3(Math.cos(item.yaw),0,-Math.sin(item.yaw));
    player.position.copy(item.group.position).addScaledVector(side,2.7);
    drivingVehicle=null;document.getElementById('ow-vehicle-exit')?.classList.remove('show');
    toast('Araçtan indin');
  }
  function updateVehicleMotion(dt,moveX,moveY){
    if(!drivingVehicle)return false;
    const v=drivingVehicle,throttle=clamp(moveY,-1,1),steer=clamp(moveX,-1,1);
    v.speed=clamp(v.speed+throttle*dt*9,-5,18);
    if(Math.abs(throttle)<.08)v.speed*=Math.max(0,1-dt*1.15);
    if(Math.abs(v.speed)>.25)v.yaw-=steer*dt*1.05*Math.sign(v.speed)*(0.35+Math.abs(v.speed)/10);
    const forward=new THREE.Vector3(Math.sin(v.yaw),0,Math.cos(v.yaw));
    v.group.position.addScaledVector(forward,v.speed*dt);
    v.group.position.x=clamp(v.group.position.x,-940,940);v.group.position.z=clamp(v.group.position.z,-940,940);
    v.group.rotation.y=v.yaw;player.position.copy(v.group.position);player.rotation.y=v.yaw;
    state.vehicleCondition=Math.max(0,state.vehicleCondition-Math.abs(v.speed)*dt*.0007);
    return true;
  }

  const questList=[
    {id:'lost-map',title:'Kayıp Haritacı',desc:'Başkentten kuzeydoğuya uzanan eski gözetleme noktasını bul.',type:'visit',target:1,reward:110,giver:'elden',progress:0,accepted:false,claimed:false,mark:{x:-35,z:185}},
    {id:'orchard',title:'Şifalı Bahçe',desc:'Dört farklı meyve topla; Mira onları yol erzağına dönüştürecek.',type:'fruit',target:4,reward:80,giver:'mira',progress:0,accepted:false,claimed:false},
    {id:'sunken',title:'Batık Tapınağın Sırrı',desc:'Batık Tapınağa gir ve üç ışık mührünü doğru sırayla etkinleştir.',type:'puzzle',target:1,reward:180,giver:'orin',progress:0,accepted:false,claimed:false,dungeon:'sunken'},
    {id:'crystals',title:'Gölün Parıltısı',desc:'Kristal havzasındaki altı ruh kristalini keşfet.',type:'crystal',target:6,reward:140,giver:'sela',progress:0,accepted:false,claimed:false},
    {id:'stone-guardian',title:'Taş Nöbetçinin Anahtarı',desc:'Uçurumdaki Taş Nöbetçiyi alt et ve kadim anahtarını al.',type:'boss',target:1,reward:260,giver:'yaren',progress:0,accepted:false,claimed:false,boss:'stone'},
    {id:'lookout',title:'Fenerin Ardındaki Yol',desc:'Limanın yukarısındaki gözetleme noktasına ulaş.',type:'visit',target:1,reward:100,giver:'niko',progress:0,accepted:false,claimed:false,mark:{x:-310,z:290}},
    {id:'berries',title:'Kış Erzağı',desc:'Kıyı bahçesinden beş meyve topla.',type:'fruit',target:5,reward:100,giver:'suna',progress:0,accepted:false,claimed:false},
    {id:'ice-crypt',title:'Buz Mahzeninin Mührü',desc:'Buz Mahzenindeki üç rünü doğru sıraya diz.',type:'puzzle',target:1,reward:200,giver:'kael',progress:0,accepted:false,claimed:false,dungeon:'ice'},
    {id:'keys',title:'Üç Kadim Anahtar',desc:'Üç bölgenin mini-bosslarını yenerek anahtarları topla.',type:'keys',target:3,reward:400,giver:'yuki',progress:0,accepted:false,claimed:false},
    {id:'mist-observatory',title:'Sis Gözlemevi',desc:'Sis Tepe Köyü üzerindeki taş gözlemevini bul ve ışık küresini incele.',type:'visit',target:1,reward:120,giver:'sera',progress:0,accepted:false,claimed:false,mark:{x:-435,z:-340}},
    {id:'ember-springs',title:'Kor Vadisinin Kaynakları',desc:'Kor Vadisi kuzeyindeki sıcak su terasını keşfet.',type:'visit',target:1,reward:120,giver:'eren',progress:0,accepted:false,claimed:false,mark:{x:460,z:-430}},
    {id:'rootbound',title:'Kökaltı Mabedi',desc:'Gümüşorman’ın altındaki mabede gir ve beş yaşam çekirdeğini doğru sırayla uyandır.',type:'puzzle',target:1,reward:260,giver:'rhea',progress:0,accepted:false,claimed:false,dungeon:'rootbound'},
    {id:'stormvault',title:'Fırtına Kasası',desc:'Ayışığı kıyısındaki rüzgâr sütunlarının sırasını çöz.',type:'puzzle',target:1,reward:280,giver:'miran',progress:0,accepted:false,claimed:false,dungeon:'stormvault'},
    {id:'crystalspire',title:'Kristal Kule',desc:'Güneş Ovası’ndaki beş kristal düğümünü etkinleştir.',type:'puzzle',target:1,reward:300,giver:'solen',progress:0,accepted:false,claimed:false,dungeon:'crystalspire'},
    {id:'verdant-guardian',title:'Gümüşorman’ın Sükûneti',desc:'Orman sınırındaki Köklerin Bekçisi’ni alt et.',type:'boss',target:1,reward:210,giver:'rhea',progress:0,accepted:false,claimed:false,boss:'verdant'},
    {id:'moon-guardian',title:'Fenerin Muhafızı',desc:'Ayışığı Limanı’nın dışındaki fener muhafızını durdur.',type:'boss',target:1,reward:230,giver:'miran',progress:0,accepted:false,claimed:false,boss:'moon'},
    {id:'sun-guardian',title:'Güneşhisar Nöbeti',desc:'Güneş Ovası’ndaki taş muhafızı yen.',type:'boss',target:1,reward:250,giver:'solen',progress:0,accepted:false,claimed:false,boss:'sun'},
    {id:'silver-provisions',title:'Orman Erzakları',desc:'Gümüşorman çevresinden altı meyve topla.',type:'fruit',target:6,reward:130,giver:'toma',progress:0,accepted:false,claimed:false},
    {id:'moon-route',title:'Ayışığı Seyir Rotası',desc:'Limanın çevresindeki eski gözetleme noktasına ulaş.',type:'visit',target:1,reward:145,giver:'vela',progress:0,accepted:false,claimed:false,mark:{x:95,z:-470}},
    {id:'sun-orchard',title:'Güneş Ovası Bahçeleri',desc:'Güneşhisar çevresinden sekiz meyve topla.',type:'fruit',target:8,reward:160,giver:'orhan',progress:0,accepted:false,claimed:false}
  ];
  const solved=new Set();
  try{
    const saved=JSON.parse(localStorage.getItem('shadow-shinobi-world')||'null');
    if(saved){Object.assign(state,saved.state||{});for(const q of questList){const old=(saved.quests||[]).find(v=>v.id===q.id);if(old)Object.assign(q,old);if(q.type==='visit'&&q.progress>=q.target)q.mark=null;}for(const id of saved.solved||[])solved.add(id);}
  }catch(_){}
  for(let i=0;i<(state.vehicles||[]).length;i++){
    const modelName=state.vehicles[i];
    if(vehicleInstances.some(v=>v.owned&&v.modelName===modelName))continue;
    const item=createVehicle(modelName,735+i*14,-245,true);
    item.condition=state.vehicleCondition||100;
  }
  api.applyHairStyle?.(state.hairStyle||0,state.hairColor||0xe2bd8b);
  if(state.outfitStyle==='cape-blue')api.applyOutfitColor?.(0x356b93);
  else if(state.outfitStyle==='cape-green')api.applyOutfitColor?.(0x417b55);
  else if(state.outfitStyle==='cape-wine')api.applyOutfitColor?.(0x8a3f53);
  function persist(){
    try{localStorage.setItem('shadow-shinobi-world',JSON.stringify({state,quests:questList.map(({id,progress,accepted,claimed})=>({id,progress,accepted,claimed})),solved:[...solved]}));}catch(_){}
    saveProgress?.();
  }
  function questProgress(type,amount=1,extra=null){
    for(const q of questList){if(!q.accepted||q.claimed||q.type!==type)continue;if(extra&&q.id!==extra&&q.dungeon!==extra&&q.boss!==extra)continue;q.progress=clamp(q.progress+amount,0,q.target);}
    persist();refreshQuestHud();
  }
  const npcMap=new Map(npcs.map(n=>[n.userData.data.id,n]));
  const titleMap={visit:'Konum keşfi',fruit:'Meyve toplama',puzzle:'Zindan bulmacası',crystal:'Ruh kristali',boss:'Mini-boss',keys:'Kadim anahtar'};
  function objectiveText(q){
    if(q.type==='visit')return 'Haritadaki işaretli noktaya git.';
    if(q.type==='fruit')return `Meyve topla: ${q.progress}/${q.target}`;
    if(q.type==='puzzle')return `Bulmacayı tamamla: ${q.progress}/${q.target}`;
    if(q.type==='crystal')return `Ruh kristali bul: ${q.progress}/${q.target}`;
    if(q.type==='boss')return `Bekçiyi yen: ${q.progress}/${q.target}`;
    return `Anahtarları topla: ${state.keys}/${q.target}`;
  }
  function refreshQuestHud(){
    const active=questList.filter(q=>q.accepted&&!q.claimed);
    const el=document.getElementById('ow-quest-hud');
    if(el)el.innerHTML=active.length?'<b>GÖREVLER</b><br>'+active.slice(0,2).map(q=>`${q.title} · ${q.type==='keys'?state.keys:q.progress}/${q.target}`).join('<br>'):'<b>AÇIK DÜNYA</b><br>Şehirleri keşfet · görev al · zindanları çöz';
  }
  const ui=document.createElement('div');ui.innerHTML='<div id="ow-tools" class="ow-tools"><button id="ow-map-btn">HARİTA</button><button id="ow-journal-btn">GÖREVLER</button><button id="ow-bag-btn">ÇANTA</button><button id="ow-spell-btn">BÜYÜLER</button></div><div id="ow-quest-hud" class="ow-hud"></div><div id="ow-event-hud" class="ow-event-hud"></div><button id="ow-interact" class="ow-interact">ETKİLEŞİM</button><button id="ow-vehicle-exit" class="ow-vehicle-exit">ARAÇTAN İN</button><div id="ow-modal" class="ow-modal"><div class="ow-card"><button class="ow-close" id="ow-close">×</button><div id="ow-content"></div></div></div>';
  document.getElementById('game').appendChild(ui);
  const css=document.createElement('style');css.textContent=style;document.head.appendChild(css);
  const modal=document.getElementById('ow-modal'),content=document.getElementById('ow-content'),interactBtn=document.getElementById('ow-interact');
  function openModal(html){content.innerHTML=html;modal.classList.add('open');}
  function closeModal(){modal.classList.remove('open');currentTarget=null;}
  document.getElementById('ow-close').addEventListener('click',closeModal);
  modal.addEventListener('pointerdown',e=>{if(e.target===modal)closeModal();});
  // Map coordinates are scaled into the playable overworld; interiors are represented by their entrances.
  function drawMap(){
    const c=document.getElementById('ow-map-canvas');if(!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height;
    ctx.clearRect(0,0,w,h);const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#254c47');bg.addColorStop(.55,'#2b5b50');bg.addColorStop(1,'#223e49');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    const map=(x,z)=>({x:(x+1400)/2800*w,y:(z+1400)/2800*h});
    for(const b of biomes){const p=map(b.x,b.z);ctx.globalAlpha=.42;ctx.fillStyle='#'+b.c.toString(16).padStart(6,'0');ctx.beginPath();ctx.arc(p.x,p.y,b.r/2800*w*2,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    ctx.strokeStyle='#75c5cf';ctx.lineWidth=9;ctx.beginPath();riverPoints.forEach((p,i)=>{const v=map(p[0],p[1]);i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y);});ctx.stroke();
    let p=map(85,-85);ctx.fillStyle='#55b5c5';ctx.beginPath();ctx.arc(p.x,p.y,45/2800*w*2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#d0bc8c';ctx.lineWidth=3;ctx.setLineDash([7,7]);ctx.beginPath();places.forEach((a,i)=>{const v=map(a.x,a.z);i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y);});ctx.stroke();ctx.setLineDash([]);
    for(const a of places){p=map(a.x,a.z);ctx.fillStyle='#f1d48e';ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff3d2';ctx.font='bold 15px sans-serif';ctx.fillText(a.name,p.x+12,p.y-8);}
    for(const d of dungeons){p=map(d.x,d.z);ctx.fillStyle=d.color.toString(16).padStart(6,'0').startsWith('')?'#'+d.color.toString(16).padStart(6,'0'):'#fff';ctx.beginPath();ctx.moveTo(p.x,p.y-10);ctx.lineTo(p.x+9,p.y);ctx.lineTo(p.x,p.y+10);ctx.lineTo(p.x-9,p.y);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.fillText(d.name,p.x+12,p.y+5);}
    for(const b of miniBosses){p=map(b.x,b.z);ctx.fillStyle='#e76b66';ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fill();}
    for(const camp of enemyCamps){p=map(camp.x,camp.z);ctx.fillStyle='#f28a55';ctx.fillRect(p.x-5,p.y-5,10,10);}
    for(const q of questList){if(q.accepted&&!q.claimed&&q.mark){p=map(q.mark.x,q.mark.z);ctx.strokeStyle='#fff2a4';ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#fff2a4';ctx.font='bold 15px sans-serif';ctx.fillText('!',p.x-4,p.y+5);}}
    p=map(player.position.x,player.position.z);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#1e2632';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle='#e8e3cf';ctx.font='bold 15px sans-serif';ctx.fillText('GÜNEY ↑',16,h-18);
  }
  function mapModal(){
    openModal('<h2>Keşif Haritası</h2><p class="muted">Genişletilmiş kıta · '+places.length+' yerleşim · '+biomes.length+' biyom · '+dungeons.length+' zindan · '+miniBosses.length+' bölge bekçisi.</p><canvas id="ow-map-canvas" width="1200" height="900"></canvas><div class="ow-map-legend"><span style="--dot:#f1d48e">Şehir</span><span style="--dot:#a98ae8">Zindan</span><span style="--dot:#e76b66">Mini-boss</span><span style="--dot:#fff">Sen</span></div><p class="ow-notice">Mor işaretli son zindanın kapısı üç kadim anahtar ister. Anahtarları üç bölge bekçisinden bulabilirsin.</p>');drawMap();
  }
  function journalModal(){
    const html=questList.map(q=>`<div class="ow-tile"><strong>${q.title}</strong><small>${q.desc}</small><div class="ow-meter"><i style="width:${(q.progress/q.target)*100}%"></i></div><small>${q.claimed?'Tamamlandı':q.accepted?objectiveText(q):'Henüz alınmadı'} · Ödül ${q.reward} altın</small></div>`).join('');
    openModal('<h2>Görev Günlüğü</h2><p class="muted">Şehirlerdeki insanlarla konuşarak yeni görevler aç.</p><div class="ow-grid">'+html+'</div>');
  }
  function bagModal(){
    openModal(`<h2>Gezgin Çantası</h2><p>Altın: <b>${state.coins}</b> · Meyve: <b>${state.fruit}</b> · Ot: <b>${state.herbs}</b> · Yemek: <b>${state.meals||0}</b> · Ruh kristali: <b>${state.crystals}</b> · Kadim anahtar: <b>${state.keys}/3</b></p><div class="ow-grid"><div class="ow-tile"><strong>Yol Erzağı</strong><small>Meyveler ve otlar kamp mutfaklarında pişirilir.</small></div><div class="ow-tile"><strong>Araçlar</strong><small>Sahip olduğun araç: ${state.vehicles.length} · Bakım durumu: %${Math.round(state.vehicleCondition||100)}</small></div><div class="ow-tile"><strong>Büyü kitapları</strong><small>Öğrenilen destek büyüsü: ${state.spells.length}</small></div><div class="ow-tile"><strong>İşler</strong><small>Tamamlanan işler: ${state.jobCompletions||0}</small></div></div>`);
  }
  function spellBookModal(){
    const labels={light:'Işık Küresi',heal:'Şifa Işığı',wayfinder:'Yol Bulma'};
    const html=state.spells.length?state.spells.map(id=>`<div class="ow-tile"><strong>${labels[id]||id}</strong><small>${id==='light'?'Yakın çevreni aydınlatır.':id==='heal'?'Bir şifalı ot harcayarak canını yeniler.':'Keşif haritasını açar ve rotaları incelemene yardım eder.'}</small><div class="ow-actions"><button data-ow="cast" data-id="${id}">KULLAN</button></div></div>`).join(''):'<p class="muted">Henüz büyü öğrenmedin. Gümüşpazar veya Taçliman’daki kitapçıları ziyaret et.</p>';
    openModal('<h2>Büyü Kitabı</h2><p class="muted">Öğrendiğin keşif ve destek büyüleri.</p><div class="ow-grid">'+html+'</div>');
  }
  const utilityLight=new THREE.PointLight(0xffe7b2,1.4,24);utilityLight.position.set(0,2.4,0);utilityLight.visible=!!state.lightSpellOn;player.add(utilityLight);
  const cookStations=[];
  let activeCookStation=null;
  function openCooking(station){
    activeCookStation=station;
    openModal(`<p class="muted">${station.name}</p><h2>Kamp Mutfağı</h2><p>Meyve: <b>${state.fruit}</b> · Şifalı ot: <b>${state.herbs}</b></p><div class="ow-grid"><div class="ow-tile"><strong>Meyve tabağı</strong><small>1 meyve · +18 can</small><div class="ow-actions"><button data-ow="cook" data-id="fruit" ${state.fruit<1?'disabled':''}>HAZIRLA</button></div></div><div class="ow-tile"><strong>Şifalı bitki çayı</strong><small>1 ot · +24 can</small><div class="ow-actions"><button data-ow="cook" data-id="tea" ${state.herbs<1?'disabled':''}>DEMLE</button></div></div><div class="ow-tile"><strong>Gezgin yahnisi</strong><small>2 meyve + 1 ot · +46 can</small><div class="ow-actions"><button data-ow="cook" data-id="stew" ${state.fruit<2||state.herbs<1?'disabled':''}>PİŞİR</button></div></div></div>`);
  }
  function offerQuest(npc){
    const q=questList.find(v=>v.id===npc.quest);if(!q)return '<p class="muted">Şimdilik yeni bir görev yok. Çevredeki ilan panolarını incele.</p>';
    let status='';
    if(q.claimed)status='<p class="ow-notice">Bu görevi tamamladın. Teşekkür ederim!</p>';
    else if(!q.accepted)status=`<div class="ow-actions"><button class="primary" data-ow="accept" data-id="${q.id}">GÖREVİ KABUL ET</button></div>`;
    else if(q.progress>=q.target)status=`<div class="ow-actions"><button class="primary" data-ow="claim" data-id="${q.id}">ÖDÜLÜ AL · ${q.reward} ALTIN</button></div>`;
    else status=`<p class="muted">Durum: ${objectiveText(q)}</p>`;
    return `<div class="ow-tile"><strong>${q.title}</strong><small>${q.desc}</small>${status}</div>`;
  }
  function getJobPanel(npc){
    if(!npc.job)return '';
    const def=jobDefinitions[npc.job];if(!def)return '';
    if(state.activeJob===npc.job){
      const total=def.target||def.steps.length,complete=state.jobProgress>=total;
      return `<div class="ow-tile"><strong>${def.title}</strong><small>${complete?'İş tamamlandı. Ücretini alabilirsin.':'İlerleme: '+state.jobProgress+'/'+total}</small><div class="ow-actions">${complete?'<button class="primary" data-ow="job-claim">ÜCRETİ AL · '+def.reward+' ALTIN</button>':'<span class="muted">İşaretli duraklara git veya gereken ürünleri topla.</span>'}</div></div>`;
    }
    if(state.activeJob)return '<p class="muted">Önce açık işini tamamla: '+jobDefinitions[state.activeJob].title+'</p>';
    return `<div class="ow-tile"><strong>Günlük İş: ${def.title}</strong><small>Ödeme: ${def.reward} altın · Deneyim: ${def.xp} XP</small><div class="ow-actions"><button class="primary" data-ow="job-start" data-id="${npc.job}">İŞE BAŞLA</button></div></div>`;
  }
  function shopCatalog(kind){
    const catalogs={
      smith:[['Gezgin kıyafeti görünümü',65,'cosmetics'],['Kamp seti',40,'gear'],['Geliştirme malzemesi',55,'materials']],
      inn:[['Meyveli erzak',18,'food'],['Şifalı ot paketi',25,'herb']],
      gear:[['Meyveli erzak',18,'food'],['Şifalı ot paketi',25,'herb']],
      market:[['Meyve sepeti',18,'food'],['Şifalı ot paketi',25,'herb'],['Pazar malzemesi',30,'materials']],
      vehicle:[['Sedan gezgin aracı',280,'vehicle-sedan'],['Kompakt şehir aracı',230,'vehicle-hatchback'],['Geniş aile aracı',320,'vehicle-stationwagon'],['Taksi modeli',260,'vehicle-taxi']],
      garage:[['Araç bakım ve onarımı',45,'repair']],
      barber:[['Saç kesimi',12,'haircut'],['Saç rengi değişimi',20,'haircolor']],
      tailor:[['Deniz mavisi pelerin',40,'cape-blue'],['Orman yeşili pelerin',45,'cape-green'],['Şarap rengi pelerin',45,'cape-wine']],
      spell:[['Işık kitabı',70,'spell-light'],['Şifa kitabı',90,'spell-heal'],['Yol bulma kitabı',120,'spell-wayfinder']]
    };
    return catalogs[kind]||[];
  }
  function talk(npc){
    const d=npc.userData.data;addJobProgress('talk',1,d.id);let shop='';
    if(d.shop){
      const items=shopCatalog(d.shop);
      shop='<h3>Hizmetler</h3><div class="ow-actions">'+items.map(it=>`<button data-ow="buy" data-id="${it[2]}" data-cost="${it[1]}" ${it[2]==='repair'&&!state.vehicles.length?'disabled':''}>${it[0]} · ${it[1]} altın</button>`).join('')+'</div>';
      if(d.shop==='vehicle')shop+='<p class="muted">Satın aldığın araç galerinin arkasındaki otoparkta belirir. Yaklaşarak kullanabilirsin.</p>';
      if(d.shop==='spell')shop+='<p class="muted">Bunlar keşif ve destek büyüleridir; öğrendiklerini BÜYÜLER menüsünden kullanabilirsin.</p>';
    }
    openModal(`<p class="muted">${d.role}</p><h2>${d.name}</h2><p>${d.greeting}</p>${offerQuest(d)}${getJobPanel(d)}${shop}<p class="muted">Altın: <b>${state.coins}</b></p>`);
  }
  modal.addEventListener('click',e=>{
    const b=e.target.closest('[data-ow]');if(!b)return;const action=b.dataset.ow,id=b.dataset.id;
    if(action==='accept'){const q=questList.find(v=>v.id===id);if(q){q.accepted=true;toast('Görev günlüğe eklendi: '+q.title);persist();refreshQuestHud();if(currentTarget?.userData?.data)talk(currentTarget);}}
    if(action==='claim'){const q=questList.find(v=>v.id===id);if(q&&q.progress>=q.target&&!q.claimed){q.claimed=true;state.coins+=q.reward;gainXP?.(q.reward);persist();toast('Görev ödülü alındı · '+q.reward+' altın');journalModal();}}
    if(action==='buy'){
      const cost=Number(b.dataset.cost);if(state.coins<cost){toast('Yeterli altın yok');return;}
      if(id==='food'){state.coins-=cost;state.fruit+=2;heal(24);toast('Yol erzağı alındı · +can');}
      else if(id==='herb'){state.coins-=cost;state.herbs+=2;heal(35);toast('Şifalı ot paketi alındı');}
      else if(id==='cosmetics'){state.coins-=cost;state.cosmetics++;toast('Gezgin kıyafeti görünümü açıldı');}
      else if(id==='gear'){state.coins-=cost;state.materials+=3;toast('Kamp seti çantana eklendi');}
      else if(id==='materials'){state.coins-=cost;state.materials+=5;toast('Geliştirme malzemeleri alındı');}
      else if(id==='repair'){
        if(!state.vehicles.length){toast('Önce bir araç satın almalısın.');return;}
        state.coins-=cost;state.vehicleCondition=100;if(drivingVehicle)drivingVehicle.condition=100;toast('Araç bakımı tamamlandı · %100');
      }else if(id.startsWith('vehicle-')){
        const modelName=id==='vehicle-sedan'?'car_sedan':id==='vehicle-hatchback'?'car_hatchback':id==='vehicle-stationwagon'?'car_stationwagon':'car_taxi';
        if(state.vehicles.includes(modelName)){toast('Bu araca zaten sahipsin.');return;}
        state.coins-=cost;createOwnedVehicle(modelName);toast('Araç satın alındı · otoparkta seni bekliyor');
      }else if(id==='haircut'){state.coins-=cost;state.hairStyle=((state.hairStyle||0)+1)%4;api.applyHairStyle?.(state.hairStyle,state.hairColor);toast('Yeni saç modeli hazır');}
      else if(id==='haircolor'){state.coins-=cost;const colors=[0xe2bd8b,0x4a3326,0x9b623d,0x9aa6b4,0x624b82];state.hairColor=colors[((state.hairColorIndex||0)+1)%colors.length];state.hairColorIndex=((state.hairColorIndex||0)+1)%colors.length;api.applyHairStyle?.(state.hairStyle,state.hairColor);toast('Saç rengi değişti');}
      else if(id==='cape-blue'||id==='cape-green'||id==='cape-wine'){
        state.coins-=cost;state.outfitStyle=id;const colour=id==='cape-blue'?0x356b93:id==='cape-green'?0x417b55:0x8a3f53;api.applyOutfitColor?.(colour);toast('Yeni pelerin görünümü giyildi');
      }else if(id.startsWith('spell-')){
        const spell=id.replace('spell-','');
        if(state.spells.includes(spell)){toast('Bu büyü kitabını zaten öğrendin.');return;}
        state.coins-=cost;state.spells.push(spell);toast('Büyü öğrenildi · BÜYÜLER menüsünden kullan');
      }
      persist();const shopNpc=npcs.find(n=>n.userData.data.id===currentTarget?.userData?.data.id);if(shopNpc)talk(shopNpc);
    }
    if(action==='job-start'){beginJob(id);const jobNpc=npcs.find(n=>n.userData.data.job===id);if(jobNpc)talk(jobNpc);}
    if(action==='job-claim'){collectJobReward();}
    if(action==='cast'){
      if(id==='light'){state.lightSpellOn=!state.lightSpellOn;utilityLight.visible=!!state.lightSpellOn;toast(state.lightSpellOn?'Işık küresi etkin':'Işık küresi kapandı');persist();}
      else if(id==='heal'){
        if(state.herbs<1){toast('Şifa büyüsü için bir şifalı ot gerekli.');return;}
        state.herbs--;heal(32);toast('Şifa ışığı · +32 can');persist();spellBookModal();
      }else if(id==='wayfinder'){mapModal();toast('Yol bulma büyüsü · harita açıldı');}
    }
    if(action==='cook'){
      let restore=0;
      if(id==='fruit'&&state.fruit>=1){state.fruit--;restore=18;}
      else if(id==='tea'&&state.herbs>=1){state.herbs--;restore=24;}
      else if(id==='stew'&&state.fruit>=2&&state.herbs>=1){state.fruit-=2;state.herbs--;restore=46;}
      else{toast('Bu tarif için yeterli malzeme yok');return;}
      state.meals=(state.meals||0)+1;heal(restore);persist();toast('Yemek hazır · +'+restore+' can');
      if(activeCookStation)openCooking(activeCookStation);else bagModal();
    }
  });
  document.getElementById('ow-map-btn').addEventListener('click',mapModal);
  document.getElementById('ow-journal-btn').addEventListener('click',journalModal);
  document.getElementById('ow-bag-btn').addEventListener('click',bagModal);
  document.getElementById('ow-spell-btn').addEventListener('click',spellBookModal);
  document.getElementById('ow-vehicle-exit').addEventListener('click',exitVehicle);
  document.getElementById('ow-close').addEventListener('click',closeModal);
  // Fruit trees and herb patches are tangible, harvestable world objects with one-time collection.
  const harvestables=[];
  const fruitMat=[mat(0xd94b48,.45),mat(0x8fbb53,.5),mat(0x9c70d8,.4)];
  function addHarvest(x,z,type='fruit'){
    const g=new THREE.Group();g.position.set(x,0,z);
    if(type==='herb'){
      const leafMat=mat(0x78b978,.82);
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7,leaf=new THREE.Mesh(new THREE.ConeGeometry(.17,.95,5),leafMat);leaf.position.set(Math.cos(a)*.35,.55,Math.sin(a)*.35);leaf.rotation.z=Math.cos(a)*.48;leaf.rotation.x=Math.sin(a)*.35;g.add(leaf);}
      sphere(g,0,.95,0,.16,rune,1);
    }else{
      const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(1.1,1),deepGrass);bush.position.y=.95;bush.scale.set(1.2,.9,1.05);g.add(bush);
      for(let i=0;i<5;i++)sphere(g,Math.cos(i*1.256)*.85,1.2+(i%2)*.25,Math.sin(i*1.256)*.75,.23,fruitMat[i%3],1);
    }
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.05,.035,6,24),new THREE.MeshBasicMaterial({color:type==='herb'?0x7be0d5:0xe4d78c,transparent:true,opacity:.55}));ring.rotation.x=Math.PI/2;ring.position.y=.08;g.add(ring);
    root.add(g);harvestables.push({group:g,type,kind:'harvest',used:false});
  }
  for(let i=0;i<10;i++){
    const a=i*2.399,r=26+(i%8)*7,x=-140+Math.cos(a)*r,z=-105+Math.sin(a)*r;addHarvest(x,z);
  }
  for(let i=0;i<4;i++){const a=i*2.1,r=20+(i%6)*6;addHarvest(-230+Math.cos(a)*r,215+Math.sin(a)*r);}
  for(let i=0;i<4;i++){const a=i*2.3,r=26+(i%5)*5;addHarvest(165+Math.cos(a)*r,-145+Math.sin(a)*r);}
  for(const hub of [[-440,80],[20,-440],[445,105]])for(let i=0;i<12;i++){const a=i*2.399,r=22+(i%6)*8;addHarvest(hub[0]+Math.cos(a)*r,hub[1]+Math.sin(a)*r);}
  for(let i=0;i<24;i++){
    const a=i*2.399,r=18+(i%8)*10,hubs=[[-390,-280],[-230,215],[220,275],[385,-350]],hub=hubs[i%hubs.length];
    addHarvest(hub[0]+Math.cos(a)*r,hub[1]+Math.sin(a)*r,'herb');
  }
  function addCampfire(x,z,name='Kamp Ateşi'){
    const group=new THREE.Group();group.position.set(x,0,z);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,rock=sphere(group,Math.cos(a)*1.25,.2,Math.sin(a)*1.25,.32,stone,1);rock.scale.set(1,.72,1);}
    const logMat=mat(0x68462e,.95);
    for(let i=0;i<2;i++){const log=new THREE.Mesh(new THREE.CylinderGeometry(.16,.19,2.1,7),logMat);log.rotation.z=Math.PI/2;log.rotation.y=i*.75;log.position.y=.24;group.add(log);}
    const flameMat=new THREE.MeshBasicMaterial({color:0xff9a43,transparent:true,opacity:.78});
    const innerMat=new THREE.MeshBasicMaterial({color:0xffdf87,transparent:true,opacity:.82});
    const flame=new THREE.Mesh(new THREE.ConeGeometry(.42,1.35,7),flameMat);flame.position.y=.94;group.add(flame);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.22,.86,7),innerMat);inner.position.y=.72;group.add(inner);
    const light=new THREE.PointLight(0xffa55a,1.2,14);light.position.y=1.25;group.add(light);
    root.add(group);cookStations.push({group,flames:[flame,inner],light,name,position:new THREE.Vector3(x,0,z)});
  }
  for(const place of places)addCampfire(place.x+40,place.z+22,place.name+' mutfağı');
  for(const p of [[-65,220],[20,325],[320,100],[-305,-50],[420,-120]])addCampfire(p[0],p[1]);
  let currentTarget=null;
  let currentRoom=null;
  // Ambient wildlife wanders around the valley; it is scenery for exploration.
  const wildlife=[];
  const faunaMats={deer:mat(0x987046),rabbit:mat(0xd5c9b4),bird:mat(0x577b89),dark:mat(0x493a30)};
  function addWildlife(kind,x,z){
    const g=new THREE.Group(),fur=faunaMats[kind]||faunaMats.deer;
    if(kind==='deer'){
      const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.75,4,7),fur);body.rotation.z=Math.PI/2;body.position.y=.92;g.add(body);
      const neck=new THREE.Mesh(new THREE.CylinderGeometry(.12,.19,.62,7),fur);neck.position.set(0,1.42,.42);neck.rotation.x=-.35;g.add(neck);
      sphere(g,0,1.72,.67,.25,fur,1);
      for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,.72,6),faunaMats.dark);leg.position.set(side*.2,.38,side*.2);g.add(leg);}
    }else if(kind==='rabbit'){
      const body=sphere(g,0,.48,0,.42,fur,1);body.scale.set(1,.85,1.35);sphere(g,0,.75,.38,.23,fur,1);
      for(const side of [-1,1]){const ear=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.42,3,6),fur);ear.position.set(side*.12,1.13,.35);ear.rotation.z=side*.16;g.add(ear);}
      for(const side of [-1,1]){const foot=sphere(g,side*.2,.12,.23,.14,faunaMats.dark,1);foot.scale.set(1,.5,1.4);}
    }else if(kind==='bird'){
      sphere(g,0,.45,0,.33,fur,1).scale.set(1.3,.75,1);
      for(const side of [-1,1]){const wing=new THREE.Mesh(new THREE.BoxGeometry(.7,.07,.24),faunaMats.dark);wing.position.set(side*.35,.52,0);g.add(wing);}
      const beak=new THREE.Mesh(new THREE.ConeGeometry(.09,.24,5),gold);beak.rotation.x=Math.PI/2;beak.position.set(0,.46,.32);g.add(beak);
    }
    g.position.set(x,0,z);root.add(g);wildlife.push({group:g,kind,home:new THREE.Vector3(x,0,z),phase:Math.random()*Math.PI*2,radius:kind==='bird'?18:8,speed:kind==='bird'?.7:.34});
    if(kind==='deer'||kind==='wolf'||kind==='fox'){
      const assetPath=kind==='deer'?'assets/models/creatures/quaternius-deer.glb':kind==='wolf'?'assets/models/creatures/quaternius-wolf.glb':'assets/models/creatures/quaternius-fox.glb';
      fetchGLB(assetPath).then(gltf=>{
        const clone=gltf.scene.clone(true);const bounds=new THREE.Box3().setFromObject(clone),size=bounds.getSize(new THREE.Vector3());
        const targetHeight=kind==='deer'?2.4:kind==='wolf'?1.55:1.35,scale=targetHeight/Math.max(.01,size.y);
        clone.scale.setScalar(scale);clone.position.y=-bounds.min.y*scale;
        clone.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        g.add(clone);
      }).catch(()=>{});
    }
  }
  const faunaSpots=[['deer',-48,85],['deer',32,132],['deer',-205,-12],['deer',260,40],['rabbit',-80,40],['rabbit',-340,-190],['rabbit',150,205],['rabbit',410,-270],['bird',-110,-35],['bird',60,-160],['bird',270,210],['bird',-260,245],['wolf',-430,150],['wolf',-285,-330],['wolf',280,-350],['fox',-470,30],['fox',90,-430],['fox',420,210]];
  faunaSpots.forEach(([kind,x,z])=>addWildlife(kind,x,z));
  // Merchant carts travel along the road network between settlements.
  const caravans=[];
  function addCaravan(points,offset=0){
    const group=new THREE.Group(),wood=mat(0x805638),cloth=mat(0x9c7950);
    box(group,0,1.05,0,3.3,.42,2.2,wood);box(group,0,1.75,-.15,3.2,1.05,.14,cloth);
    for(const side of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.54,.54,.18,12),faunaMats.dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.7,.65,-.15);group.add(wheel);}
    const sack=sphere(group,.65,1.48,.25,.48,mat(0xb49a70),1);sack.scale.set(1.2,.8,1);
    const traveler=new THREE.Group(),torso=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.5,3,6),mat(0x5c7e7b));torso.position.set(0,1.08,1.4);traveler.add(torso);sphere(traveler,0,1.7,1.4,.2,mat(0xd6b99a),1);group.add(traveler);
    root.add(group);caravans.push({group,points:points.map(p=>new THREE.Vector3(p[0],0,p[1])),distance:offset,speed:1.25});
  }
  addCaravan([[-155,-105],[0,10],[165,-145],[220,275]],0);
  addCaravan([[220,275],[-230,215],[-155,-105]],80);
  addCaravan([[-390,-280],[-155,-105],[385,-350]],155);
  addCaravan([[-440,80],[-230,215],[20,-440],[445,105]],220);
  // Enemy camps create populated wilderness pockets rather than one empty corridor.
  const enemyCamps=[
    {name:'Kurt Geçidi',x:-90,z:310,types:['shade','archer']},
    {name:'Kızıl Kanyon Kampı',x:280,z:-365,types:['oni','shade']},
    {name:'Gümüşorman Dış Karakolu',x:-490,z:220,types:['archer','mystic']},
    {name:'Ayışığı Harabeleri',x:135,z:-470,types:['mystic','shade']},
    {name:'Güneş Ovası Gözcüleri',x:485,z:5,types:['guard','archer']},
    {name:'Kül Dağı Patikası',x:-300,z:-380,types:['oni','mystic']},
    {name:'Kristal Kıyı Kampı',x:390,z:330,types:['shade','archer']},
    {name:'Eski Taş Köprü',x:-45,z:250,types:['guard','shade']}
  ];
  for(const camp of enemyCamps){
    const marker=new THREE.Group();marker.position.set(camp.x,0,camp.z);
    box(marker,-2,.9,0,3.6,1.8,2.8,mat(0x6d4b36));
    box(marker,1.5,1.25,-2.1,2.4,2.5,.18,mat(0x7a5239),-.18);
    const flame=sphere(marker,0,1.2,2.3,.55,mat(0xf08740,.4,0,{emissive:0x9b3516,emissiveIntensity:.8}),1);flame.scale.y=1.6;
    root.add(marker);
    camp.types.forEach((type,i)=>{const enemy=addEnemy(type,camp.x+(i?3:-3),camp.z+4+(i*2));enemy.userData.campName=camp.name;enemy.userData.campId=camp.name;});
  }
  function updateAmbientLife(dt){
    const now=performance.now()*.001;
    for(const a of wildlife){
      a.phase+=dt*a.speed;
      a.group.position.x=a.home.x+Math.sin(a.phase)*a.radius;
      a.group.position.z=a.home.z+Math.cos(a.phase*.81)*a.radius;
      a.group.rotation.y=Math.atan2(Math.cos(a.phase),-Math.sin(a.phase*.81));
      if(a.kind==='bird')a.group.position.y=5.6+Math.sin(now*2+a.phase)*1.2;
      else a.group.position.y=a.kind==='rabbit'?Math.max(0,Math.sin(now*3+a.phase)*.13):0;
    }
    for(const cart of caravans){
      let total=0;const lengths=[];
      for(let i=0;i<cart.points.length-1;i++){const len=cart.points[i].distanceTo(cart.points[i+1]);lengths.push(len);total+=len;}
      cart.distance=(cart.distance+cart.speed*dt)%total;
      let remaining=cart.distance,seg=0;while(seg<lengths.length-1&&remaining>lengths[seg]){remaining-=lengths[seg];seg++;}
      const a=cart.points[seg],b=cart.points[seg+1],t=remaining/lengths[seg];
      cart.group.position.lerpVectors(a,b,t);cart.group.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
    }
  }

  function enterDungeon(d){
    if(d.locked&&state.keys<3){toast(`Kapı kilitli · ${3-state.keys} anahtar daha gerekli`);return;}
    if(!returnPosition)returnPosition=player.position.clone();
    currentDungeon=d;currentRoom={x:d.roomX,z:d.roomZ};player.position.set(d.roomX,0,d.roomZ+18);toast(d.name+' · '+d.hint);closeModal();
  }
  function exitDungeon(){
    if(!currentDungeon)return;player.position.copy(returnPosition||new THREE.Vector3(0,0,0));returnPosition=null;toast('Dış dünyaya döndün');currentDungeon=null;currentRoom=null;closeModal();
  }
  function interactTarget(target){
    if(!target)return;
    if(target.userData.npc){currentTarget=target;talk(target);return;}
    if(target.kind==='harvest'){
      if(target.used)return;target.used=true;target.group.visible=false;
      if(target.type==='herb'){state.herbs++;heal(8);addJobProgress('herb',1);toast('Şifalı ot toplandı · +8 can ve ot');}
      else{state.fruit++;heal(18);questProgress('fruit',1);addJobProgress('fruit',1);toast('Meyve toplandı · +18 can ve erzak');}
      persist();return;
    }
    if(target.kind==='cook'){openCooking(target.station);return;}
    if(target.kind==='vehicle'){enterVehicle(target.vehicle);return;}
    if(target.kind==='portal'){if(target.dungeon.id==='legend'&&state.keys<3){toast(`Efsanevi kapı için ${3-state.keys} kadim anahtar gerekli`);return;}enterDungeon(target.dungeon);return;}
    if(target.kind==='rune'){
      const r=target.rune,d=dungeons.find(v=>v.id===r.dungeonId),order=d.seq;
      if(solved.has(d.id)){toast('Bu zindan mührü zaten tamamlandı');return;}
      const progress=d.progress||0;
      let expected=order[progress];
      if(d.puzzle==='reverse')expected=order[order.length-1-progress];
      else if(d.puzzle==='outside-in')expected=order[progress%2===0?Math.floor(progress/2):order.length-1-Math.floor(progress/2)];
      else if(d.puzzle==='wind-skip')expected=order[(progress*2)%order.length];
      else if(d.puzzle==='spiral')expected=order[(progress*2+1)%order.length];
      if(r.index===expected){r.lit=true;r.crystal.material.emissiveIntensity=2.8;r.group.scale.setScalar(1.18);d.progress=progress+1;toast(`Mühür doğru · ${d.progress}/${order.length}`);if(d.progress>=order.length)completeDungeon(d);}
      else{d.progress=0;for(const rr of runeObjects.filter(v=>v.dungeonId===d.id)){rr.lit=false;rr.crystal.material.emissiveIntensity=.5;rr.group.scale.setScalar(1);}toast('Sıra yanlış · mühürler sıfırlandı');}
      return;
    }
    if(target.kind==='exit'){exitDungeon();return;}
  }
  function completeDungeon(d){
    if(solved.has(d.id))return;solved.add(d.id);d.progress=d.seq.length;state.coins+=150;state.crystals+=3;questProgress('puzzle',1,d.id);persist();toast(d.name+' tamamlandı · +150 altın · 3 ruh kristali');
    const q=questList.find(v=>v.type==='puzzle'&&v.dungeon===d.id);if(q&&q.accepted){q.progress=1;persist();}
    if(d.id==='legend')toast('EFSANEVİ ZİNDAN TAMAMLANDI · ANA MÜHÜR AÇILDI');
  }
  function getTargets(){
    const items=[];
    for(const n of npcs)items.push({kind:'npc',object:n,pos:n.position,label:n.userData.data.name,priority:1});
    for(const h of harvestables)if(!h.used)items.push({kind:'harvest',object:h,pos:h.group.position,label:'Meyve çalısı',priority:2});
    for(const st of cookStations)items.push({kind:'cook',object:{kind:'cook',station:st},pos:st.position,label:st.name,priority:1});
    for(const vehicle of vehicleInstances)items.push({kind:'vehicle',object:{kind:'vehicle',vehicle},pos:vehicle.group.position,label:vehicle.owned?'Aracına bin':'Sergilenen araç',priority:0});
    for(const d of dungeons)items.push({kind:'portal',object:{kind:'portal',dungeon:d},pos:new THREE.Vector3(d.x,0,d.z),label:d.name,priority:0});
    for(const r of runeObjects)if(currentDungeon?.id===r.dungeonId&&!r.lit)items.push({kind:'rune',object:{kind:'rune',rune:r},pos:r.group.position,label:'Rün mührü',priority:0});
    if(currentDungeon){items.push({kind:'exit',object:{kind:'exit'},pos:currentDungeon.room.userData.exit.position,label:'Dış dünyaya dön',priority:0});}
    return items;
  }
  function findTarget(){
    const items=getTargets();let best=null,score=Infinity;
    for(const item of items){
      const d2=dist2(player.position,item.pos),range=item.kind==='harvest'?10:item.kind==='npc'?24:item.kind==='vehicle'?13:55;
      if(d2>range)continue;
      const scoreNow=Math.sqrt(d2)+(item.priority||0)*.4;
      if(scoreNow<score){score=scoreNow;best=item;}
    }
    return best;
  }
  interactBtn.addEventListener('click',()=>{if(currentTarget)interactTarget(currentTarget.object);});
  document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='e'&&currentTarget)interactTarget(currentTarget.object);});
  function updateBoss(e,dt){
    const u=e.userData,to=player.position.clone().sub(e.position);to.y=0;const d=to.length();
    if(d>68){u.bossAura.rotation.z+=dt*.22;return false;}
    const phase=u.hp<u.maxHp*.28?3:u.hp<u.maxHp*.65?2:1;
    if(phase!==u.phase){u.phase=phase;u.specialTimer=Math.max(.8,u.specialTimer*.65);u.bossAura.material.opacity=.9;u.crown.material.emissiveIntensity=phase+0.6;toast(e.userData.miniBossId==='ice'?'Buz Hayaleti yeni faza geçti':phase===3?'Bekçi son fazda!':'Mini-boss güçlendi');}
    u.bossAura.rotation.z+=dt*(phase===3?2.2:1.1);u.crown.rotation.y+=dt*1.4;
    if(u.aiStyle==='charger'){
      u.specialTimer-=dt;
      const dashSpeed=u.miniBossId==='moon'?(phase===3?17:13):(phase===3?14:10);
      if(u.chargeTime>0){u.chargeTime-=dt;e.position.addScaledVector(u.chargeDir,dt*dashSpeed);if(d<3.3&&u.attackHit!==true){damagePlayer(phase===3?21:15);u.attackHit=true;}}
      else if(u.specialTimer<=0&&d<19){u.chargeTime=u.miniBossId==='moon'?.62:.85;u.chargeDir=to.clone().normalize();u.attackHit=false;u.specialTimer=phase===3?1.9:3.1;toast(u.miniBossId==='moon'?'Ay muhafızı ışık çizgisinde hızla ilerliyor!':'Kül Muhafızı hücuma hazırlanıyor!');}
      else if(d>3)e.position.addScaledVector(to.normalize(),dt*(u.miniBossId==='moon'?1.25:1.0));
    } else if(u.aiStyle==='caster'){
      u.specialTimer-=dt;
      if(d<8)e.position.addScaledVector(to.clone().normalize(),-dt*1.2);else if(d>15)e.position.addScaledVector(to.clone().normalize(),dt*.8);
      if(u.specialTimer<=0){
        const count=u.miniBossId==='verdant'?3:1;
        for(let k=0;k<count;k++){
          const angle=(k-(count-1)/2)*.24,dir=to.clone().normalize().applyAxisAngle(new THREE.Vector3(0,1,0),angle);
          const green=u.miniBossId==='verdant',colour=green?0x8ee59a:0x7bdcf5;
          const bolt=sphere(root,e.position.x,e.position.y+1.6,e.position.z,.34,mat(colour,.25,.25,{emissive:green?0x2e9b48:0x2e8db0,emissiveIntensity:1.8}),1);
          hostileBolts.push({mesh:bolt,dir,speed:phase===3?16:12,life:3,damage:phase===3?18:12});
        }
        u.specialTimer=phase===3?1.35:2.4;
        toast(u.miniBossId==='verdant'?'Köklerin Bekçisi üçlü filiz dalgası gönderiyor!':'Buz Hayaleti ruh atışı gönderiyor');
      }
    } else {
      u.specialTimer-=dt;
      if(d>4.5)e.position.addScaledVector(to.clone().normalize(),dt*.55);
      if(u.specialTimer<=0&&d<13){u.slamWindup=u.miniBossId==='sun'?1.0:.75;u.specialTimer=phase===3?2.1:3.3;const radius=u.miniBossId==='sun'?5.3:3.7;const warning=new THREE.Mesh(new THREE.RingGeometry(radius,radius+.4,40),new THREE.MeshBasicMaterial({color:u.miniBossId==='sun'?0xffe18b:0xffc36b,transparent:true,opacity:.8,side:THREE.DoubleSide}));warning.rotation.x=-Math.PI/2;warning.position.set(e.position.x,.08,e.position.z);root.add(warning);u.warning=warning;}
      if(u.slamWindup>0){u.slamWindup-=dt;if(u.warning){u.warning.scale.setScalar(1+(1-u.slamWindup/(u.miniBossId==='sun'?1.0:.75))*.45);}if(u.slamWindup<=0){if(d<(u.miniBossId==='sun'?7.2:5.5))damagePlayer(phase===3?24:17);if(u.warning){root.remove(u.warning);u.warning.geometry.dispose();u.warning.material.dispose();u.warning=null;}toast(u.miniBossId==='sun'?'Güneşhisar Muhafızı büyük alan sarsıntısı oluşturdu':'Taş Nöbetçi yer sarsıntısı oluşturdu');}}
    }
    e.lookAt(player.position.x,e.position.y,player.position.z);
    if(d<2.8&&u.contactCd<=0){damagePlayer(phase===3?14:10);u.contactCd=1.15;}u.contactCd=Math.max(0,(u.contactCd||0)-dt);
    return d>3.1;
  }
  const hostileBolts=[];
  const eventStages=[];
  const eventDefs=[
    {name:'Gümüşpazar Gece Fuarı',place:'Gümüşpazar',x:665,z:-625,colour:0xe8bf78},
    {name:'Taçliman Deniz Işıkları',place:'Taçliman',x:-80,z:-790,colour:0x75d3e5},
    {name:'Dişliova Buhar Şenliği',place:'Dişliova',x:720,z:-155,colour:0xd69b68},
    {name:'Kuzeyışık Kar Panayırı',place:'Kuzeyışık',x:80,z:-1120,colour:0x9bd7f0},
    {name:'Kumsaati Kervan Şenliği',place:'Kumsaati Vahası',x:1120,z:-80,colour:0xe4b36f},
    {name:'Güneyyeli Deniz Feneri Gecesi',place:'Güneyyeli',x:160,z:1120,colour:0x74c9b7}
  ];
  for(const ev of eventDefs){
    const stage=new THREE.Group();stage.position.set(ev.x,0,ev.z);
    for(let i=0;i<5;i++){
      const lantern=new THREE.Mesh(new THREE.SphereGeometry(.32,10,8),new THREE.MeshStandardMaterial({color:ev.colour,emissive:ev.colour,emissiveIntensity:1.15}));
      lantern.position.set(-10+i*5,4+(i%2)*.8,0);stage.add(lantern);
      const cord=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,4,5),mat(0x72583b));cord.position.set(-10+i*5,2,0);stage.add(cord);
    }
    for(let i=0;i<3;i++){
      const tent=box(stage,-7+i*7,1.1,-6,5,2.2,3,mat(i%2?0x5b7485:0x956b53));
      tent.material=tent.material.clone();tent.material.color.setHex(ev.colour);
    }
    const ring=new THREE.Mesh(new THREE.TorusGeometry(6,.12,7,36),new THREE.MeshStandardMaterial({color:ev.colour,emissive:ev.colour,emissiveIntensity:.6}));
    ring.rotation.x=Math.PI/2;ring.position.set(0,.2,5);stage.add(ring);
    const light=new THREE.PointLight(ev.colour,1.6,38);light.position.set(0,7,0);stage.add(light);
    stage.visible=false;root.add(stage);eventStages.push(stage);
  }
  let lastEventSlot=-1;
  function updateWorldEvent(){
    const slot=Math.floor(Date.now()/1000/180)%eventDefs.length;
    if(slot===lastEventSlot)return;lastEventSlot=slot;
    eventStages.forEach((stage,i)=>{stage.visible=i===slot;});
    const el=document.getElementById('ow-event-hud');if(el)el.textContent='DÜNYA ETKİNLİĞİ · '+eventDefs[slot].name;
  }
  function update(dt){
    updateWorldEvent();
    updateAmbientLife(dt);
    worldLodClock-=dt;
    if(worldLodClock<=0){
      worldLodClock=.65;
      const px=player.position.x,pz=player.position.z;
      for(const item of worldStaticModels){
        const dx=item.position.x-px,dz=item.position.z-pz;
        item.visible=dx*dx+dz*dz<560*560;
      }
    }
    for(const n of npcs){const d=n.userData.data;n.userData.halo.rotation.z+=dt*.65; if(n.userData.roaming){n.userData.roamPhase+=dt*.35;n.position.x=n.userData.home.x+Math.sin(n.userData.roamPhase)*3.2;n.position.z=n.userData.home.z+Math.cos(n.userData.roamPhase*.83)*2.6;} n.userData.halo.material.opacity=.45+Math.sin(performance.now()*.002+d.x)*.25;}
    const target=findTarget();currentTarget=target?target.object:null;
    for(const st of cookStations){st.flames.forEach((f,i)=>{f.scale.y=.85+Math.sin(performance.now()*.008+i)*.14;f.rotation.y+=dt*(i?1.3:.7);});st.light.intensity=1.0+Math.sin(performance.now()*.006)*.22;}
    interactBtn.classList.toggle('show',!!target);
    interactBtn.textContent=target?target.label.toLocaleUpperCase('tr-TR')+' · ETKİLEŞİM':'ETKİLEŞİM';
    for(const d of dungeons){if(d.group){d.group.children.forEach(c=>{if(c.geometry?.type==='TorusGeometry')c.rotation.z+=dt*.25;});}}
    const p=player.position;
    const activeDef=jobDefinitions[state.activeJob];
    if(activeDef?.kind==='visit'&&activeDef.steps&&state.jobProgress<activeDef.steps.length){
      const step=activeDef.steps[state.jobProgress];
      if(dist2(p,step)<28*28){addJobProgress('visit',1);toast(step.name+' teslimatı tamamlandı.');}
    }
    for(const q of questList){if(q.accepted&&!q.claimed&&q.type==='visit'&&q.mark&&dist2(p,q.mark)<22*22){q.progress=1;q.mark=null;persist();toast('Keşif noktası bulundu: '+q.title);}}
    for(const b of hostileBolts){
      b.mesh.position.addScaledVector(b.dir,b.speed*dt);b.life-=dt;
      if(b.mesh.position.distanceTo(player.position.clone().add(new THREE.Vector3(0,1,0)))<1.6){damagePlayer(b.damage);b.life=0;}
    }
    for(let i=hostileBolts.length-1;i>=0;i--)if(hostileBolts[i].life<=0){root.remove(hostileBolts[i].mesh);hostileBolts[i].mesh.geometry.dispose();hostileBolts[i].mesh.material.dispose();hostileBolts.splice(i,1);}
    refreshQuestHud();
  }
  function onEnemyDefeated(e){
    const u=e.userData;
    if(u.miniBoss&&!u.keyDropped){
      u.keyDropped=true;
      const grantsKey=u.keyRequired!==false;
      if(grantsKey)state.keys=Math.min(3,state.keys+1);
      state.coins+=grantsKey?125:75;
      questProgress('boss',1,u.miniBossId);
      if(grantsKey)questProgress('keys',1);
      const reward=sphere(root,e.position.x,1.5,e.position.z,.65,gold,2);reward.scale.y=1.5;
      setTimeout(()=>{root.remove(reward);reward.geometry.dispose();reward.material.dispose();},8000);
      toast(grantsKey?'Kadim anahtar bulundu · '+state.keys+'/3 · +125 altın':'Bölge bekçisi yenildi · +75 altın');
      persist();
    }else questProgress('kill',1);
  }
  function onCrystal(){state.crystals++;questProgress('crystal',1);persist();}
  refreshQuestHud();
  return {update,updateBoss,onEnemyDefeated,onCrystal,state,questList,dungeons,places,miniBosses,enterDungeon,closeModal,isInsideDungeon:()=>!!currentDungeon,getCurrentRoom:()=>currentRoom,
    updateVehicleMotion,exitVehicle,getVehicleYaw:()=>drivingVehicle?drivingVehicle.yaw:NaN,isDriving:()=>!!drivingVehicle};
}
