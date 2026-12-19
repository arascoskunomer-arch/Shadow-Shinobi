(() => {
"use strict";
const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d", { alpha: false });
const $ = (id) => document.getElementById(id);

let W=0,H=0,DPR=1,lastTime=0,elapsed=0,gameTime=0;
let yaw=0,pitch=0,moveX=0,moveY=0,joyActive=false;
let dragActive=false,lastPointerX=0,lastPointerY=0;
let toastTimer=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const len=(x,z)=>Math.hypot(x,z);
const player={
  x:0,z:0,hp:100,maxHp:100,level:1,xp:0,nextXp:100,
  points:0,damageBonus:0,healthBonus:0,shurikenBonus:0,
  dodgeTime:0,dodgeCd:0,shurikenCd:0,attackTime:0,attackCooldown:0,weapon:"katana",kills:0
};
const weapons={
  katana:{name:"Katana",desc:"Dengeli hız ve menzil.",damage:24,range:3.4,cooldown:.48,style:"Keskin ve dengeli"},
  dual:{name:"Çift Katana",desc:"Hızlı saldırır, tek vuruşu daha hafiftir.",damage:15,range:2.8,cooldown:.28,style:"Hızlı kombolar"},
  odachi:{name:"Odachi",desc:"Yavaş ama ağır vuruş.",damage:42,range:3.8,cooldown:.85,style:"Ağır darbe"},
  spear:{name:"Naginata",desc:"Daha uzun erişim ve kontrollü vuruş.",damage:21,range:4.8,cooldown:.62,style:"Uzun menzil"},
  kusari:{name:"Kusarigama",desc:"Geniş menzilli zincir saldırısı.",damage:18,range:4.1,cooldown:.55,style:"Geniş yay"}
};
const enemyTypes={
  samurai:{name:"Samuray",hp:70,speed:1.55,damage:8,range:2.0,xp:25,color:"#91434a",behavior:"block"},
  assassin:{name:"Suikastçı",hp:48,speed:2.8,damage:7,range:1.6,xp:30,color:"#a65b45",behavior:"flank"},
  archer:{name:"Okçu",hp:42,speed:1.2,damage:6,range:8.0,xp:28,color:"#6b7e78",behavior:"ranged"},
  oni:{name:"Oni",hp:150,speed:.85,damage:17,range:2.5,xp:65,color:"#81503c",behavior:"heavy"},
  shade:{name:"Gölge ruhu",hp:58,speed:2.1,damage:10,range:2.0,xp:42,color:"#554d83",behavior:"phase"}
};
let enemies=[];
function spawnEnemy(type,x,z){
  const t=enemyTypes[type],n=enemies.filter(e=>e.type===type).length;
  enemies.push({id:Math.random().toString(36).slice(2),type,x,z,hp:t.hp,maxHp:t.hp,attackCd:1+Math.random(),think:0,phase:0,hit:0,dead:false,strafe:n%2?1:-1});
}
function populate(){
  enemies=[];
  spawnEnemy("samurai",-4,18);spawnEnemy("assassin",4,25);spawnEnemy("archer",-7,31);
  spawnEnemy("oni",7,47);spawnEnemy("shade",1,39);
}
populate();
let projectiles=[],particles=[];
let defeatedForQuest=0,questDone=false;
const trees=[];
let seed=9441;
function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<85;i++){let side=rand()<.5?-1:1;trees.push({x:side*(7+rand()*27),z:-32+rand()*125,size:1.1+rand()*1.5,kind:rand()<.22?"pine":"bamboo"})}
const lanterns=[{x:-5,z:23},{x:5,z:52},{x:0,z:76}];
function resize(){DPR=Math.min(window.devicePixelRatio||1,2);W=window.innerWidth;H=window.innerHeight;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0)}
window.addEventListener("resize",resize);resize();

function cameraCoords(x,z){
  const dx=x-player.x,dz=z-player.z,c=Math.cos(yaw),s=Math.sin(yaw);
  return {side:dx*c-dz*s,forward:dx*s+dz*c};
}
function project(x,z,y=0){
  const q=cameraCoords(x,z),depth=q.forward+6.2;
  if(depth<1.4)return null;
  const focal=H*.92, horizon=H*(.405+pitch*.0017);
  const scale=focal/depth;
  return {x:W/2+q.side*scale,y:horizon+focal*2.0/depth-y*scale,scale,depth};
}
function polygon(points,fill,stroke=null){
  ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
}
function roundRect(x,y,w,h,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function blend(a,b,t){return a.map((v,i)=>Math.round(v+(b[i]-v)*t))}
function rgb(a){return `rgb(${a[0]},${a[1]},${a[2]})`}
function getLight(){
  const phase=(gameTime%240)/240;
  const sun=(Math.sin(phase*Math.PI*2-Math.PI/2)+1)/2;
  const daylight=clamp((sun-.08)/.72,0,1);
  return {daylight,phase};
}
function drawSky(){
  const L=getLight(),night=[13,22,37],day=[111,157,165],top=rgb(blend(night,day,L.daylight)),bottom=rgb(blend([35,42,62],[211,190,151],L.daylight));
  const g=ctx.createLinearGradient(0,0,0,H*.55);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fillRect(0,0,W,H*.58);
  const sunX=W*(.78-.55*L.phase),sunY=H*(.22+.05*Math.cos(L.phase*Math.PI*2));
  ctx.globalAlpha=.18+.65*L.daylight;ctx.fillStyle=L.daylight>.35?"#ffe4ad":"#d4ddf4";ctx.beginPath();ctx.arc(sunX,sunY,Math.max(13,W*.022),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  // Distant layered mountain silhouettes
  for(let layer=0;layer<3;layer++){
    const base=H*(.42+layer*.035),color=layer===0?"#293b42":layer===1?"#263a38":"#1c332d";
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,H*.58);
    for(let x=0;x<=W+20;x+=20){const yy=base-Math.sin((x+layer*140)*.009)*H*(.035+layer*.01)-Math.sin(x*.023+layer)*H*.012;ctx.lineTo(x,yy)}
    ctx.lineTo(W,H*.62);ctx.closePath();ctx.fill();
  }
  if(L.daylight<.35){ctx.fillStyle="#d7e5ee";for(let i=0;i<42;i++){let x=(i*173)%W,y=(i*67)%(H*.36);ctx.globalAlpha=.2+.5*((i%4)/4);ctx.fillRect(x,y,1.5,1.5)}ctx.globalAlpha=1}
}
function drawGround(){
  const horizon=H*(.405+pitch*.0017);
  ctx.fillStyle="#263d31";ctx.fillRect(0,horizon,W,H-horizon);
  // Central worn path, projected as a broad ribbon through the forest.
  const pathPts=[[-2.5,0],[2.5,0],[5,80],[-5,80]].map(([x,z])=>project(x,z));
  if(pathPts.every(Boolean))polygon(pathPts,"#6a5b43");
  for(let z=-10;z<130;z+=5){
    let a=project(-4.8,z),b=project(4.8,z);if(!a||!b)continue;
    ctx.strokeStyle="rgba(205,190,151,.08)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  for(let x=-45;x<=45;x+=5){let a=project(x,-12),b=project(x,125);if(!a||!b)continue;ctx.strokeStyle="rgba(170,195,158,.045)";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
  // Path stones
  for(let z=8;z<95;z+=9){const p=project(Math.sin(z*.3)*.65,z);if(!p)continue;ctx.fillStyle="#b8aa8b55";ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(1,p.scale*.42),Math.max(1,p.scale*.15),0,0,Math.PI*2);ctx.fill()}
}
function drawTree(t){
  const p=project(t.x,t.z);if(!p||p.depth<1)return;
  const s=p.scale*t.size,base=p.y;
  if(s<1)return;
  ctx.fillStyle="#211d1a";ctx.fillRect(p.x-s*.11,base-s*1.85,s*.22,s*1.85);
  if(t.kind==="pine"){
    for(let k=0;k<3;k++){ctx.fillStyle=["#16392e","#1d4937","#28543e"][k];polygon([{x:p.x,y:base-s*(3.7-k*.62)},{x:p.x-s*(.9-k*.12),y:base-s*(1.9-k*.35)},{x:p.x+s*(.9-k*.12),y:base-s*(1.9-k*.35)}],ctx.fillStyle)}
  }else{
    ctx.strokeStyle="#315b43";ctx.lineWidth=Math.max(1,s*.12);ctx.beginPath();ctx.moveTo(p.x,base);ctx.lineTo(p.x,base-s*3.5);ctx.stroke();
    for(let k=0;k<4;k++){const yy=base-s*(1.15+k*.67);ctx.strokeStyle=k%2?"#39704d":"#2d6043";ctx.lineWidth=Math.max(1,s*.10);ctx.beginPath();ctx.moveTo(p.x,yy);ctx.quadraticCurveTo(p.x-s*.8,yy-s*.55,p.x-s*.92,yy-s*.8);ctx.moveTo(p.x,yy-s*.2);ctx.quadraticCurveTo(p.x+s*.8,yy-s*.7,p.x+s*.98,yy-s*.88);ctx.stroke()}
  }
}
function drawLantern(l){
  const p=project(l.x,l.z);if(!p)return;const s=p.scale;
  if(s<2)return;
  ctx.strokeStyle="#30291f";ctx.lineWidth=Math.max(1,s*.08);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-s*1.35);ctx.stroke();
  roundRect(p.x-s*.24,p.y-s*1.55,s*.48,s*.55,s*.08,"#a94c37");
  const L=getLight().daylight;ctx.globalAlpha=.25+.7*(1-L);ctx.fillStyle="#ffd58a";ctx.beginPath();ctx.arc(p.x,p.y-s*1.28,s*.48,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
}
function drawTorii(){
  const a=project(-2,66),b=project(2,66);if(!a||!b)return;
  const s=a.scale;if(s<2)return;
  ctx.strokeStyle="#9b3d35";ctx.lineWidth=Math.max(2,s*.16);ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x,a.y-s*4);ctx.moveTo(b.x,b.y);ctx.lineTo(b.x,b.y-s*4);ctx.stroke();
  ctx.lineWidth=Math.max(3,s*.27);ctx.beginPath();ctx.moveTo(a.x-s*.6,a.y-s*3.6);ctx.lineTo(b.x+s*.6,b.y-s*3.6);ctx.stroke();
}
function drawActor(x,z,type,isPlayer=false,hit=0){
  const p=isPlayer?project(player.x,player.z-0.2):project(x,z);if(!p)return;
  const s=p.scale,body=s*(isPlayer?1.25:1.05);if(body<2)return;
  const base=p.y, bob=isPlayer?Math.sin(elapsed*9)*(Math.abs(moveX)+Math.abs(moveY)>.1?body*.035:body*.006):Math.sin(elapsed*4+x)*body*.012;
  const center=p.x,shade=body*.34;
  ctx.fillStyle="#07100d66";ctx.beginPath();ctx.ellipse(center,base+2,shade*1.15,shade*.28,0,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(center,base+bob);
  const w=body*(isPlayer?.36:.38),h=body*(isPlayer?1.05:1.0);
  if(isPlayer){
    // Rear-facing white-haired shinobi: hood, dark clothing, red scarf and katana.
    ctx.fillStyle="#111820";polygon([{x:-w*.55,y:-h*.08},{x:-w*.48,y:-h*.59},{x:-w*.25,y:-h*.78},{x:w*.25,y:-h*.78},{x:w*.48,y:-h*.59},{x:w*.55,y:-h*.08}],ctx.fillStyle);
    ctx.fillStyle="#171c24";ctx.fillRect(-w*.17,-h*.27,w*.34,h*.24);
    ctx.fillStyle="#aeb9c7";ctx.beginPath();ctx.arc(0,-h*.83,w*.34,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#e2e6e9";polygon([{x:-w*.36,y:-h*.91},{x:-w*.24,y:-h*1.13},{x:-w*.02,y:-h*.98},{x:w*.15,y:-h*1.12},{x:w*.38,y:-h*.88},{x:w*.25,y:-h*.75},{x:-w*.27,y:-h*.75}],ctx.fillStyle);
    ctx.fillStyle="#a83243";ctx.fillRect(-w*.46,-h*.58,w*.92,h*.075);
    ctx.strokeStyle="#c4ccd4";ctx.lineWidth=Math.max(1.4,s*.035);ctx.beginPath();ctx.moveTo(w*.42,-h*.45);ctx.lineTo(w*.85,-h*1.05);ctx.stroke();
    ctx.fillStyle="#252b33";ctx.fillRect(-w*.48,-h*.12,w*.28,h*.11);ctx.fillRect(w*.2,-h*.12,w*.28,h*.11);
  }else{
    const t=enemyTypes[type];ctx.fillStyle=hit>0?"#f4d6c7":t.color;
    if(type==="oni"){ctx.beginPath();ctx.ellipse(0,-h*.48,w*.66,h*.48,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#d6b36a";polygon([{x:-w*.36,y:-h*.82},{x:-w*.57,y:-h*1.1},{x:-w*.18,y:-h*.9}],ctx.fillStyle);polygon([{x:w*.36,y:-h*.82},{x:w*.57,y:-h*1.1},{x:w*.18,y:-h*.9}],ctx.fillStyle)}
    else{ctx.fillRect(-w*.44,-h*.67,w*.88,h*.61);ctx.fillStyle=type==="shade"?"#7770af":"#242832";ctx.beginPath();ctx.arc(0,-h*.78,w*.34,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle=type==="shade"?"#c7a8ff":"#ff6c62";ctx.fillRect(-w*.19,-h*.8,w*.10,Math.max(1,s*.025));ctx.fillRect(w*.08,-h*.8,w*.10,Math.max(1,s*.025));
  }
  ctx.restore();
  if(!isPlayer){
    const t=enemyTypes[type],barW=body*.8,barY=base-h*1.18;
    roundRect(center-barW/2,barY,barW,Math.max(2,s*.045),3,"#0b0d12cc");
    roundRect(center-barW/2,barY,barW*(Math.max(0,arguments[5]||1)),Math.max(2,s*.045),3,"#d94b56");
    if(p.depth<25){ctx.font=`bold ${Math.max(7,Math.min(11,s*.12))}px system-ui`;ctx.textAlign="center";ctx.fillStyle="#f5e9dc";ctx.fillText(t.name,center,barY-s*.13)}
  }
}
function drawProjectile(pr){
  const p=project(pr.x,pr.z,.9);if(!p)return;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(elapsed*12);ctx.fillStyle=pr.enemy?"#f0a06d":"#e5e9ef";ctx.beginPath();ctx.moveTo(0,-p.scale*.22);ctx.lineTo(p.scale*.18,0);ctx.lineTo(0,p.scale*.22);ctx.lineTo(-p.scale*.18,0);ctx.closePath();ctx.fill();ctx.restore();
}
function drawParticles(){
  for(const p of particles){const q=project(p.x,p.z,p.y);if(!q)continue;ctx.globalAlpha=clamp(p.life,0,1)*.7;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(1,q.scale*.035),0,Math.PI*2);ctx.fill()}
  ctx.globalAlpha=1;
}
function drawWorld(){
  drawSky();drawGround();drawTorii();
  const renderables=[];
  for(const t of trees){const p=project(t.x,t.z);if(p&&p.depth>1)renderables.push({depth:p.depth,draw:()=>drawTree(t)})}
  for(const l of lanterns){const p=project(l.x,l.z);if(p&&p.depth>1)renderables.push({depth:p.depth,draw:()=>drawLantern(l)})}
  for(const e of enemies){if(e.dead)continue;const p=project(e.x,e.z);if(p&&p.depth>1)renderables.push({depth:p.depth,draw:()=>drawActor(e.x,e.z,e.type,false,e.hit,e.hp/e.maxHp)})}
  renderables.sort((a,b)=>b.depth-a.depth);for(const o of renderables)o.draw();
  for(const p of projectiles)drawProjectile(p);
  drawParticles();drawActor(0,0,"",true);
  if(player.attackTime>0){ctx.strokeStyle="#f8dfad";ctx.lineWidth=4;ctx.globalAlpha=player.attackTime/.22;ctx.beginPath();ctx.arc(W/2,H*.73,Math.min(W,H)*.105,-1.2,.65);ctx.stroke();ctx.globalAlpha=1}
  const L=getLight();if(L.daylight<.42){ctx.fillStyle=`rgba(9,13,34,${(.42-L.daylight)*.48})`;ctx.fillRect(0,0,W,H)}
  // Subtle fog at horizon
  const fog=ctx.createLinearGradient(0,H*.34,0,H*.67);fog.addColorStop(0,"#bdc8be00");fog.addColorStop(1,"#c4cbbd22");ctx.fillStyle=fog;ctx.fillRect(0,H*.34,W,H*.33);
}
function toast(text){
  $("toast").textContent=text;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),1700);
}
function updateHud(){
  $("hp").style.width=`${100*player.hp/player.maxHp}%`;
  $("hpText").textContent=`${Math.ceil(player.hp)}/${player.maxHp}`;
  $("level").textContent=`SEV ${player.level}`;
  $("xp").style.width=`${100*player.xp/player.nextXp}%`;
  $("enemyCount").textContent=`Düşman: ${enemies.filter(e=>!e.dead).length}`;
  $("questText").textContent=questDone?"Tamamlandı! Ormanı keşfet.":`3 eğitim düşmanını yen: ${defeatedForQuest}/3`;
  $("time").textContent=getLight().daylight>.55?"GÜNDÜZ":getLight().daylight>.22?"AKŞAM":"GECE";
}
function addXP(value){
  player.xp+=value;
  while(player.xp>=player.nextXp){player.xp-=player.nextXp;player.level++;player.points++;player.nextXp=Math.round(player.nextXp*1.28);player.maxHp+=5+player.healthBonus;player.hp=player.maxHp;toast(`Seviye ${player.level}! +1 yetenek puanı`)}
}
function killEnemy(e){
  if(e.dead)return;e.dead=true;player.kills++;addXP(enemyTypes[e.type].xp);
  defeatedForQuest=Math.min(3,defeatedForQuest+1);if(defeatedForQuest>=3&&!questDone){questDone=true;addXP(50);toast("İlk sınav tamamlandı! +50 XP")}
  toast(`${enemyTypes[e.type].name} yenildi. +${enemyTypes[e.type].xp} XP`);
  for(let i=0;i<9;i++)particles.push({x:e.x+(rand()-.5)*.7,z:e.z+(rand()-.5)*.7,y:.4+rand(),life:.8,color:"#e9ba78"});
  setTimeout(()=>{const spots=[[-8,29],[8,34],[-11,52],[11,22],[0,61]];const s=spots[Math.floor(rand()*spots.length)];spawnEnemy(e.type,s[0],s[1])},6500);
}
function damageEnemy(e,damage){
  if(e.dead)return;e.hp-=damage;e.hit=.15;
  if(e.hp<=0)killEnemy(e);
}
function forwardVector(){return {x:Math.sin(yaw),z:Math.cos(yaw)}}
function doAttack(){
  if(player.attackCooldown>0)return;
  const w=weapons[player.weapon];player.attackCooldown=w.cooldown;player.attackTime=.22;
  const f=forwardVector();let targets=[];
  for(const e of enemies){if(e.dead)continue;const dx=e.x-player.x,dz=e.z-player.z,d=len(dx,dz);if(d>w.range)continue;const dot=(dx*f.x+dz*f.z)/(d||1);if(dot>-.15)targets.push({e,d,dot})}
  targets.sort((a,b)=>a.d-b.d);
  let count=0;
  for(const t of targets){if(count>=(player.weapon==="kusari"?3:player.weapon==="odachi"?2:1))break;damageEnemy(t.e,w.damage+player.damageBonus);count++}
  if(count===0)toast("Menzilde hedef yok.");
}
function fireShuriken(){
  if(player.shurikenCd>0)return;player.shurikenCd=1.0;
  const f=forwardVector();projectiles.push({x:player.x+f.x*.6,z:player.z+f.z*.6,vx:f.x*18,vz:f.z*18,life:1.5,damage:35+player.shurikenBonus,enemy:false});
}
function dodge(){
  if(player.dodgeCd>0)return;player.dodgeTime=.25;player.dodgeCd=1.4;
  const mag=len(moveX,moveY)||1,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const dx=(rx*moveX+fx*moveY)/mag,dz=(rz*moveX+fz*moveY)/mag;player.x+=dx*2.5;player.z+=dz*2.5;
}
function enemyAttack(e,dt){
  const t=enemyTypes[e.type];e.attackCd-=dt;
  const dx=player.x-e.x,dz=player.z-e.z,d=len(dx,dz);
  if(t.behavior==="ranged"){
    if(d<10&&d>4&&e.attackCd<=0){const inv=1/(d||1);projectiles.push({x:e.x,z:e.z,vx:dx*inv*8,vz:dz*inv*8,life:1.7,damage:t.damage,enemy:true});e.attackCd=2.2}
  }else if(d<t.range&&e.attackCd<=0){
    if(player.dodgeTime<=0){player.hp-=t.damage;if(player.hp<=0){player.hp=player.maxHp;player.x=-1;player.z=-2;toast("Yeniden toparlandın. Düşmanlar hâlâ burada.")}else toast(`${t.name} saldırdı!`)}
    e.attackCd=e.type==="oni"?2.0:e.type==="assassin"?.95:1.35;
  }
}
function updateEnemies(dt){
  for(const e of enemies){if(e.dead)continue;const t=enemyTypes[e.type],dx=player.x-e.x,dz=player.z-e.z,d=len(dx,dz);e.attackCd=Math.max(0,e.attackCd);e.hit=Math.max(0,e.hit-dt);
    if(t.behavior==="ranged"){
      if(d>7){e.x+=dx/(d||1)*t.speed*dt;e.z+=dz/(d||1)*t.speed*dt}
      else if(d<4){e.x-=dx/(d||1)*t.speed*dt;e.z-=dz/(d||1)*t.speed*dt}
    }else if(t.behavior==="flank"&&d<12){
      const side=e.strafe;e.x+=(dx/(d||1)*.55 + (-dz/(d||1))*side*.85)*t.speed*dt;e.z+=(dz/(d||1)*.55 + (dx/(d||1))*side*.85)*t.speed*dt;
    }else if(t.behavior==="phase"&&e.phase>3.5){
      e.x+=dx/(d||1)*t.speed*2.1*dt;e.z+=dz/(d||1)*t.speed*2.1*dt;e.phase=0;
    }else if(d>t.range*.8){
      e.x+=dx/(d||1)*t.speed*dt;e.z+=dz/(d||1)*t.speed*dt;
    }
    e.phase+=dt;enemyAttack(e,dt);
  }
}
function updateProjectiles(dt){
  for(const p of projectiles){p.x+=p.vx*dt;p.z+=p.vz*dt;p.life-=dt;
    if(p.enemy){if(len(p.x-player.x,p.z-player.z)<.8&&player.dodgeTime<=0){player.hp-=p.damage;p.life=0;toast("Menzilli saldırı isabet etti!")}}
    else{for(const e of enemies){if(!e.dead&&len(p.x-e.x,p.z-e.z)<1.05){damageEnemy(e,p.damage);p.life=0;break}}}
  }
  projectiles=projectiles.filter(p=>p.life>0);
}
function updateParticles(dt){for(const p of particles){p.life-=dt;p.y+=dt*.5}particles=particles.filter(p=>p.life>0)}
function update(dt){
  elapsed+=dt;gameTime+=dt;
  player.attackCooldown=Math.max(0,player.attackCooldown-dt);player.attackTime=Math.max(0,player.attackTime-dt);player.dodgeTime=Math.max(0,player.dodgeTime-dt);player.dodgeCd=Math.max(0,player.dodgeCd-dt);player.shurikenCd=Math.max(0,player.shurikenCd-dt);
  let ax=moveX,ay=moveY;const keys=window.keys||{};
  if(keys.a||keys.ArrowLeft)ax-=1;if(keys.d||keys.ArrowRight)ax+=1;if(keys.w||keys.ArrowUp)ay+=1;if(keys.s||keys.ArrowDown)ay-=1;
  const m=len(ax,ay);if(m>1){ax/=m;ay/=m}
  const speed=player.dodgeTime>0?13:5.1,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  player.x+=(rx*ax+fx*ay)*speed*dt;player.z+=(rz*ax+fz*ay)*speed*dt;
  player.x=clamp(player.x,-35,35);player.z=clamp(player.z,-22,92);
  updateEnemies(dt);updateProjectiles(dt);updateParticles(dt);updateHud();
}
function loop(now){
  const dt=Math.min(.04,(now-lastTime)/1000||0);lastTime=now;
  update(dt);drawWorld();requestAnimationFrame(loop)
}
requestAnimationFrame(loop);

// Touch joystick
const joy=$("joystick"),stick=$("stick");
function setJoy(e){
  const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;
  const max=35,L=Math.hypot(dx,dy)||1;if(L>max){dx=dx/L*max;dy=dy/L*max}
  stick.style.transform=`translate(${dx}px,${dy}px)`;moveX=dx/max;moveY=-dy/max;
}
joy.addEventListener("pointerdown",e=>{joyActive=true;joy.setPointerCapture(e.pointerId);setJoy(e)});
joy.addEventListener("pointermove",e=>{if(joyActive)setJoy(e)});
function endJoy(){joyActive=false;moveX=moveY=0;stick.style.transform="translate(0,0)"}
joy.addEventListener("pointerup",endJoy);joy.addEventListener("pointercancel",endJoy);

// Drag anywhere on the world canvas to manually turn and tilt the camera.
canvas.addEventListener("pointerdown",e=>{dragActive=true;lastPointerX=e.clientX;lastPointerY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{if(!dragActive)return;const dx=e.clientX-lastPointerX,dy=e.clientY-lastPointerY;yaw+=dx*.0052;pitch=clamp(pitch+dy*.22,-26,24);lastPointerX=e.clientX;lastPointerY=e.clientY});
canvas.addEventListener("pointerup",()=>dragActive=false);canvas.addEventListener("pointercancel",()=>dragActive=false);
$("attack").addEventListener("pointerdown",doAttack);
$("shuriken").addEventListener("pointerdown",fireShuriken);
$("dodge").addEventListener("pointerdown",dodge);
window.keys={};window.addEventListener("keydown",e=>{window.keys[e.key]=true});window.addEventListener("keyup",e=>{window.keys[e.key]=false});

// Character panel: weapon switching and skill upgrades.
const weaponList=$("weaponList"),weaponDetail=$("weaponDetail");
function renderWeapons(){
  weaponList.innerHTML="";
  for(const [id,w] of Object.entries(weapons)){
    const b=document.createElement("button");b.className="weapon-choice"+(player.weapon===id?" selected":"");
    b.innerHTML=`<b>${w.name}</b><span>${w.style} · Hasar ${w.damage+player.damageBonus}</span>`;
    b.addEventListener("click",()=>{player.weapon=id;renderWeapons();toast(`${w.name} kuşanıldı.`)});weaponList.appendChild(b);
  }
  const w=weapons[player.weapon];weaponDetail.textContent=`${w.desc} Hasar: ${w.damage+player.damageBonus} · Menzil: ${w.range.toFixed(1)} · Bekleme: ${w.cooldown.toFixed(2)} sn`;
}
const skillDefs=[
  {id:"damage",name:"Kılıç gücü",desc:"Tüm yakın dövüş hasarını artırır.",cost:1},
  {id:"health",name:"Dayanıklılık",desc:"Azami canı ve iyileşmeyi artırır.",cost:1},
  {id:"shuriken",name:"Keskin shuriken",desc:"Shuriken hasarını artırır.",cost:1}
];
function renderSkills(){
  $("points").textContent=player.points;$("skillList").innerHTML="";
  for(const s of skillDefs){
    const row=document.createElement("div");row.className="skill-row";
    const left=document.createElement("div");left.innerHTML=`<b>${s.name}</b><span>${s.desc}</span>`;
    const btn=document.createElement("button");btn.className="upgrade";btn.textContent="GELİŞTİR";btn.disabled=player.points<1;
    btn.addEventListener("click",()=>{if(player.points<1)return;player.points--;if(s.id==="damage")player.damageBonus+=5;if(s.id==="health"){player.healthBonus+=10;player.maxHp+=10;player.hp+=10}if(s.id==="shuriken")player.shurikenBonus+=12;renderSkills();renderWeapons();updateHud();toast(`${s.name} geliştirildi.`)});
    row.append(left,btn);$("skillList").appendChild(row);
  }
}
function showTab(which){
  $("weaponTab").classList.toggle("hidden",which!=="weapons");$("skillTab").classList.toggle("hidden",which!=="skills");
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.tab===which));
}
$("openPanel").addEventListener("click",()=>{$("panel").classList.remove("hidden");renderWeapons();renderSkills();showTab("weapons")});
$("closePanel").addEventListener("click",()=>$("panel").classList.add("hidden"));
$("panel").addEventListener("pointerdown",e=>{if(e.target===$("panel"))$("panel").classList.add("hidden")});
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>showTab(t.dataset.tab)));
})();
