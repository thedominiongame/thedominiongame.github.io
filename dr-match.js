/* Dominion Royale: the match. Players, bots, combat, controls, camera, rendering and HUD. */
'use strict';
let G=null,uid=0;
const PH=[{w:70,s:50,r:150,d:1},{w:50,s:40,r:95,d:1},{w:45,s:35,r:60,d:2},{w:35,s:30,r:36,d:4},{w:30,s:25,r:18,d:6},{w:20,s:25,r:8,d:8},{w:15,s:25,r:0,d:10}];
const BOTNAMES=['Raven','Kite','Ash','Bolt','Moss','Flint','Echo','Vale','Rook','Nova','Jinx','Drift','Pike','Sable','Tusk','Quill','Wren','Haze','Cinder','Lumen','Orbit','Gravel','Fable','Mako','Dune','Spruce','Volt','Briar','Talon','Cobalt','Pebble','Zephyr','Onyx','Juniper'];
const GRAV=24,WALK=5.6,SPRINT=8;
function mkEnt(name,bot,skin,glider,skill){
  return {id:++uid,name,bot,skill,skin,glider,x:0,y:0,h:SHIP_H,vh:0,onG:false,stand:null,a:0,pitch:0,hp:100,sh:0,alive:true,inBus:true,sky:false,glide:false,
    inv:[null,null,null,null,null,null],sel:0,mats:{wood:0,brick:0,metal:0},mat:'wood',fireT:0,reloadT:0,useT:0,useMax:0,spin:0,boostT:0,regen:0,regT:0,tankT:0,dash:3,dashT:0,
    kills:0,hurtT:0,walk:0,moving:false,openT:0,swingT:0,stepT:0,think:Math.random()*.3,tgt:null,goal:null,seeT:0,errA:0,errP:0,errT:0,strafe:1,strafeT:0,stuckT:0,lx:0,ly:0,buildCd:0,jumpAt:0,react:0,wantFire:false,aiming:false,smash:null,emote:null,emT:0,emBeat:0,emK:0};
}
function skillRoll(){const d=S().bots,r=Math.random();if(d==='easy')return rand(.02,.2);if(d==='hard')return r<.4?rand(.45,.65):r<.85?rand(.65,.82):rand(.82,.92);return r<.5?rand(.05,.25):r<.85?rand(.25,.45):r<.97?rand(.45,.65):rand(.65,.8)}
/* 1v1: small storm that closes fast */
const DUEL_PH=[{w:30,s:25,r:30,d:2},{w:12,s:15,r:14,d:4},{w:8,s:12,r:5,d:8},{w:6,s:10,r:0,d:12}];
function newMatch(){
  G=null;
  /* multiplayer: everyone uses the same seed, so the loot, bots and drop ship are identical for all players */
  const mp=MP.on?MP.match:null,mode=mp?(mp.mode||'br'):(typeof soloMode!=='undefined'?soloMode:'br'),R0=Math.random;
  if(mp)Math.random=mulberry(mp.seed>>>0);
  try{
  const w=genWorld();
  G={t:0,ents:[],houses:w.houses,props:w.props,chests:w.chests,drops:w.drops,proj:[],fx:[],nums:[],tracers:[],dirty:new Set(),growing:new Set(),
     alive:51,over:null,build:null,edit:null,feed:[],yaw:0,pitch:.12,center:{txt:'',t:0},cam:{x:0,y:0,z:0,dx:1,dy:0,dz:0},scope:false,mode};
  G.drops.forEach((d,i)=>d.id='w'+i);
  G.B=20;G.nb=Math.ceil(WS/G.B);G.bk=[];for(let i=0;i<G.nb*G.nb;i++)G.bk.push([]);
  G.props.forEach(p=>G.bk[Math.floor(p.y/G.B)*G.nb+Math.floor(p.x/G.B)].push(p));
  if(mp){for(const k of mp.keys){const m=(mp.mem||{})[k]||{};const e=mkEnt(m.n||'Player',false,SK[m.s]?m.s:'recruit',GL[m.g]?m.g:'standard',1);e.nk=k;G.ents.push(e);if(k===MP.key)G.me=e}}
  else{const me=mkEnt(P.name,false,P.skin,P.glider,1);G.me=me;G.ents.push(me)}
  const nBots=mode==='duel'?(G.ents.length>=2?0:1):Math.max(0,51-G.ents.length);
  const used=new Set(),pool=SKINS.map(s=>s.id);
  for(let i=0;i<nBots;i++){let n;do{n=pick(BOTNAMES)+ri(1,99)}while(used.has(n));used.add(n);G.ents.push(mkEnt(n,true,pick(pool),pick(GLIDERS).id,0))}
  const a=Math.random()*6.283,cx=WS/2+rand(-50,50),cy=WS/2+rand(-50,50);
  G.bus={sx:cx-Math.cos(a)*300,sy:cy-Math.sin(a)*300,dx:Math.cos(a),dy:Math.sin(a),len:600,d:0,sp:22,x:0,y:0};
  G.ents.forEach(e=>{if(e.bot){e.jumpAt=rand(.1,.9);const p=pick(POIS.concat(POIS.slice(0,4)));e.goal={x:clamp(p.x+rand(-30,30),20,WS-20),y:clamp(p.y+rand(-30,30),20,WS-20)}}});
  G.storm={cx:WS/2,cy:WS/2,r:300,tx:0,ty:0,tr:PH[0].r,ph:0,state:'wait',t:PH[0].w,sx:0,sy:0,sr:0,tick:0};
  pickStormTarget(WS/2,WS/2,300);
  G.yaw=a;
  if(mode==='duel')setupDuel();
  }finally{Math.random=R0}
  const ds={easy:.6,mixed:.84,hard:.96}[S().bots]||.84;
  for(const e of G.ents)if(e.bot)e.skill=mode==='duel'?ds:skillRoll();
  G.alive=G.ents.length;
}
/* 1v1: both players start on the ground facing each other with the same loadout */
function setupDuel(){
  const towns=POIS.filter(p=>p.type==='town'||p.type==='cabins'||p.type==='farm'),poi=pick(towns.length?towns:POIS);
  const open=(x,y)=>x>20&&y>20&&x<WS-20&&y<WS-20&&groundAt(x,y)!==0&&!colHas(Math.floor(x/BT),Math.floor(y/BT))&&!colHas(Math.floor(x/BT)+1,Math.floor(y/BT))&&!colHas(Math.floor(x/BT),Math.floor(y/BT)+1);
  let A=null,B=null;
  for(let k=0;k<200&&!A;k++){const ang=Math.random()*6.283,r=rand(13,20),ox=poi.x+rand(-12,12),oy=poi.y+rand(-12,12);
    const a={x:ox+Math.cos(ang)*r,y:oy+Math.sin(ang)*r},b={x:ox-Math.cos(ang)*r,y:oy-Math.sin(ang)*r};if(open(a.x,a.y)&&open(b.x,b.y)){A=a;B=b}}
  if(!A){A={x:poi.x+16,y:poi.y};B={x:poi.x-16,y:poi.y}}
  const cx=(A.x+B.x)/2,cy=(A.y+B.y)/2,spots=[A,B];
  G.ents.slice(0,2).forEach((e,i)=>{const s=spots[i],o=spots[1-i];
    e.inBus=false;e.sky=false;e.glide=false;e.onG=true;e.vh=0;e.x=s.x;e.y=s.y;e.h=surf(s.x,s.y,0).fl;e.a=Math.atan2(o.y-s.y,o.x-s.x);
    e.sh=100;e.mats={wood:400,brick:250,metal:150};
    e.inv[1]={k:'w',id:'pump',rar:'epic',ammo:W.pump.mag};e.inv[2]={k:'w',id:'swift',rar:'epic',ammo:W.swift.mag};e.inv[3]={k:'w',id:'buzz',rar:'rare',ammo:W.buzz.mag};
    const can=mkHeal('can');can.n=2;e.inv[4]=can;const med=mkHeal('med');med.n=2;e.inv[5]=med;e.sel=1;
    if(e.bot){e.goal={x:cx,y:cy};e.tgt=null}});
  G.bus.d=G.bus.len;G.bus.x=cx;G.bus.y=cy;
  G.PH=DUEL_PH;G.storm={cx,cy,r:60,tx:cx,ty:cy,tr:DUEL_PH[0].r,ph:0,state:'wait',t:DUEL_PH[0].w,sx:0,sy:0,sr:0,tick:0};
  G.yaw=G.me.a;G.duelAt={x:cx,y:cy};
}
function pickStormTarget(cx,cy,cr){
  const s=G.storm,nr=(G.PH||PH)[s.ph].r;
  for(let k=0;k<60;k++){const ang=Math.random()*6.283,d=Math.random()*(cr-nr)*.9;const x=clamp(cx+Math.cos(ang)*d,40,WS-40),y=clamp(cy+Math.sin(ang)*d,40,WS-40);if(groundAt(x,y)!==0){s.tx=x;s.ty=y;s.tr=nr;return}}
  s.tx=cx;s.ty=cy;s.tr=nr;
}
const live=o=>o.alive&&!o.inBus&&!o.sky;
const cur=e=>e.sel?e.inv[e.sel]:null;

/* ================= combat ================= */
function eye(e){return {x:e.x,y:e.y,h:e.h+1.55}}
function hurt(o,dmg,src,storm,head){
  if(!o.alive||dmg<=0||G.over&&o===G.me)return;
  /* someone else's character: tell their game, show the hit marker here */
  if(MP.on&&!own(o)){if(storm)return;netSend({t:'d',to:o.id,d:Math.round(dmg*10)/10,hd:head?1:0,s:src?src.id:0});
    if(src===G.me){hitMark(head);SFX.hit(head);if(S().dmgNums)G.nums.push({x:o.x,y:o.y,h:o.h+2.1+rand(0,.4),v:Math.round(dmg),c:head?'#ffd23f':'#ffffff',t:.9,big:head})}return}
  o.emote=null;
  let d=dmg,toSh=0;
  if(!storm&&o.sh>0){toSh=Math.min(o.sh,d);o.sh-=toSh;d-=toSh}
  o.hp-=d;o.hurtT=1.2;
  if(o.bot&&src&&src!==o){if(!o.tgt||Math.random()<.6)o.tgt=src;o.seeT=Math.max(o.seeT,o.react*.6)}
  if(src===G.me&&!storm){hitMark(head);SFX.hit(head);if(toSh>0)SFX.shieldHit();if(S().dmgNums)G.nums.push({x:o.x,y:o.y,h:o.h+2.1+rand(0,.4),v:Math.round(dmg),c:head?'#ffd23f':toSh>0?'#8fc3ff':'#ffffff',t:.9,big:head})}
  if(o===G.me&&!storm){$('#vig').style.opacity=.6;clearTimeout(o._vt);o._vt=setTimeout(()=>$('#vig').style.opacity=0,200);SFX.hurt();
    if(src){G.dmgDir={a:Math.atan2(src.y-o.y,src.x-o.x),t:1.2}}}
  if(o.hp<=0)kill(o,src,storm);
}
function kill(o,src,storm,remote,why){
  if(!o.alive)return;
  o.alive=false;o.hp=0;G.alive--;o.place=G.alive+1;
  if(own(o)){
    for(let i=1;i<6;i++)if(o.inv[i]){addDrop({x:o.x+rand(-1.3,1.3),y:o.y+rand(-1.3,1.3),h:o.h,it:o.inv[i]});o.inv[i]=null}
    for(const m of['wood','brick','metal'])if(o.mats[m]>=10)addDrop({x:o.x+rand(-1,1),y:o.y+rand(-1,1),h:o.h,it:{k:'m',id:m,n:Math.floor(Math.min(o.mats[m],200))}});
  }else o.inv=[null,null,null,null,null,null];
  if(MP.on&&!remote)netSend({t:'k',e:o.id,s:src&&src!==o?src.id:0,st:storm?1:0});
  if(src&&src!==o&&!storm){src.kills++;if(src.bot&&own(src)&&src.onG&&Math.random()<.35){src.emote=pick(EMOTES).id;src.emT=0}if(src===G.me){SFX.elim();G.center={txt:'Eliminated '+o.name,t:2.2}}}
  addFeed(why==='left'?`<b>${esc(o.name)}</b> left the match`:storm||!src?`<b>${esc(o.name)}</b> was taken by the storm`:`<b>${esc(src.name)}</b> eliminated ${esc(o.name)}`);
  G.fx.push({t:'poof',x:o.x,y:o.y,h:o.h+1,life:.7,max:.7});
  if(o.mesh)o.mesh.g.visible=false;
  if(o===G.me)endMatch(false);
  else if(G.alive<=1&&G.me.alive)endMatch(true);
}
function hitProp(p,d,harvester){
  if(p.dead||p.t==='crag')return;
  p.hp-=d;p.shake=.18;if(MP.on)netPropHp(p);
  if(harvester){const m=p.t==='tree'?'wood':p.t==='rock'?'brick':p.t==='car'?'metal':null;if(m)harvester.mats[m]=Math.min(999,harvester.mats[m]+(p.t==='car'?9:7))}
  if(p.hp<=0){p.dead=true;p.dirty=true;SFX.breakP(p.t==='tree'?'wood':p.t==='car'?'metal':'brick',{x:p.x,y:p.y,h:1})}
}
function applyHit(hit,dmg,src,w,ox,oy,oz,dx,dy,dz){
  if(hit.kind==='ent'){hurt(hit.obj,dmg*(hit.head?(w.head||1.5):1),src,false,hit.head)}
  else if(hit.kind==='piece'){hitPiece(hit.obj,dmg*(w.cls==='shotgun'?.85:1),src)}
  else if(hit.kind==='prop'&&hit.obj.t!=='crag')hitProp(hit.obj,dmg*.5,null);
  if(hit.kind&&hit.kind!=='ent'&&(src===G.me||Math.random()<.3))G.fx.push({t:'spark',x:ox+dx*hit.t,y:oy+dy*hit.t,h:oz+dz*hit.t,life:.18,max:.18});
}
/* where a shooter aims: the player follows the crosshair, bots aim at their target */
function aimInfo(e){
  const o=eye(e);
  if(e===G.me){
    const c=G.cam,rx=-Math.sin(G.yaw),ry=Math.cos(G.yaw);
    o.x+=rx*.32;o.y+=ry*.32;
    const st=G.camDist*.85,h=rayWorld(c.x+c.dx*st,c.y+c.dy*st,c.z+c.dz*st,c.dx,c.dy,c.dz,160,{ignore:e});
    const tx=c.x+c.dx*(st+h.t),ty=c.y+c.dy*(st+h.t),tz=c.z+c.dz*(st+h.t);
    let dx=tx-o.x,dy=ty-o.y,dz=tz-o.h,l=Math.hypot(dx,dy,dz);
    if(l<1.2){dx=c.dx;dy=c.dy;dz=c.dz;l=1}
    return {o,dx:dx/l,dy:dy/l,dz:dz/l};
  }
  const t=e.tgt;let dx,dy,dz;
  if(t&&t.alive){const th=t.h+(e.skill>.8&&Math.random()<.35?1.65:1.15);dx=t.x+(t.vx||0)*.08-o.x;dy=t.y+(t.vy||0)*.08-o.y;dz=th-o.h}
  else{dx=Math.cos(e.a);dy=Math.sin(e.a);dz=0}
  const hd=Math.hypot(dx,dy),yaw=Math.atan2(dy,dx)+e.errA,el=Math.atan2(dz,hd)+e.errP;
  return {o,dx:Math.cos(yaw)*Math.cos(el),dy:Math.sin(yaw)*Math.cos(el),dz:Math.sin(el)};
}
function spreadDir(a,spr){
  /* random cone around a direction */
  let ux=-a.dy,uy=a.dx,uz=0,ul=Math.hypot(ux,uy)||1;ux/=ul;uy/=ul;
  const vx=a.dy*uz-a.dz*uy,vy=a.dz*ux-a.dx*uz,vz=a.dx*uy-a.dy*ux;
  const r=Math.sqrt(Math.random())*spr,th=Math.random()*6.283,s1=Math.cos(th)*r,s2=Math.sin(th)*r;
  let dx=a.dx+ux*s1+vx*s2,dy=a.dy+uy*s1+vy*s2,dz=a.dz+uz*s1+vz*s2;const l=Math.hypot(dx,dy,dz);return {dx:dx/l,dy:dy/l,dz:dz/l};
}
function fireWeapon(e,it){
  const w=W[it.id],dmg=w.dmg*RM[it.rar]*(e.bot?.6:1),ai=aimInfo(e),o=ai.o;
  SFX.shot(w.cls,e===G.me?null:{x:e.x,y:e.y,h:e.h},e===G.me);
  if(e.mesh)e.mesh.flash=.06;
  if(w.proj){const R={t:'rocket',x:o.x+ai.dx*.9,y:o.y+ai.dy*.9,h:o.h+ai.dz*.9,vx:ai.dx*42,vy:ai.dy*42,vh:ai.dz*42,life:2.4,src:e,dmg};G.proj.push(R);
    if(MP.on)netSend({t:'r',s:e.id,x:r2(R.x),y:r2(R.y),h:r2(R.h),vx:r2(R.vx),vy:r2(R.vy),vh:r2(R.vh)});return}
  const net=MP.on&&(!e.bot||G.ents.some(q=>q.nk&&q!==G.me&&q.alive&&Math.hypot(q.x-e.x,q.y-e.y)<150))?[]:null;
  let spr=(e.aiming&&w.aspr!=null?w.aspr:w.spr)*(e.moving?1.35:1)*(e.onG?1:1.7)*(e.aiming&&w.cls!=='shotgun'?.6:1);
  if(e.bot)spr*=2.3-e.skill*.8;
  for(let k=0;k<w.pel;k++){
    const d=spreadDir(ai,w.pel>1?spr:spr*(.4+Math.random()*.6));
    const hit=rayWorld(o.x,o.y,o.h,d.dx,d.dy,d.dz,w.range*1.4,{ignore:e});
    let dm=dmg;if(w.fall)dm*=1-w.fall*Math.min(1,hit.t/w.range);
    if(hit.t>w.range*1.3)hit.kind=null;
    applyHit(hit,dm,e,w,o.x,o.y,o.h,d.dx,d.dy,d.dz);
    if(k<4){const T={x1:o.x+d.dx*.8,y1:o.y+d.dy*.8,h1:o.h+d.dz*.8,x2:o.x+d.dx*hit.t,y2:o.y+d.dy*hit.t,h2:o.h+d.dz*hit.t,life:.07,me:e===G.me};G.tracers.push(T);
      if(net)net.push(r2(T.x1),r2(T.y1),r2(T.h1),r2(T.x2),r2(T.y2),r2(T.h2))}
  }
  if(net)netSend({t:'sh',s:e.id,c:w.cls,l:net});
}
function explode(x,y,h,src,dmg,rad,vis){
  G.fx.push({t:'boom',x,y,h,life:.6,max:.6,r:rad});SFX.boom({x,y,h});
  if(vis)return;
  for(const o of G.ents){if(!live(o))continue;const d=Math.hypot(o.x-x,o.y-y,o.h+1-h);if(d<rad)hurt(o,dmg*(1-d/(rad*1.6)),o===src?null:src)}
  const c0=Math.floor((x-rad)/BT),c1=Math.floor((x+rad)/BT),r0=Math.floor((y-rad)/BT),r1=Math.floor((y+rad)/BT),L0=Math.max(0,Math.floor((h-rad)/LH)),L1=Math.min(MAXL,Math.floor((h+rad)/LH));
  for(let L=L0;L<=L1;L++)for(let cy=r0;cy<=r1+1;cy++)for(let cx=c0;cx<=c1+1;cx++)for(let k=0;k<4;k++){const p=pGet(L,k,cx,cy);if(p){const c=pieceCenter(p);if(Math.hypot(c.x-x,c.y-y,c.h-h)<rad+2)hitPiece(p,300,src)}}
  for(const p of propsNear(x,y,rad))if(Math.hypot(p.x-x,p.y-y)<rad)hitProp(p,150,null);
}
function melee(e,blade){
  const it=cur(e),dmg=blade?W.blade.dmg*RM[it.rar]:20,range=blade?W.blade.range:2.6;
  e.swingT=.3;
  const ai=aimInfo(e),o=ai.o;
  /* players get a little help: hit anyone inside a short cone */
  for(const t of G.ents){if(t===e||!live(t))continue;const d=Math.hypot(t.x-e.x,t.y-e.y);if(d<range+R&&Math.abs(t.h-e.h)<1.6&&Math.abs(angD(Math.atan2(ai.dy,ai.dx),Math.atan2(t.y-e.y,t.x-e.x)))<.6){hurt(t,dmg,e);if(blade)return;SFX.pick({x:e.x,y:e.y,h:e.h});return}}
  const hit=rayWorld(o.x,o.y,o.h,ai.dx,ai.dy,ai.dz,range+.6,{ignore:e,ents:false});
  if(hit.kind==='piece'){const p=hit.obj;hitPiece(p,blade?45:55,e);if(!blade&&p.owner===0)e.mats[p.mat]=Math.min(999,e.mats[p.mat]+5);SFX.pick({x:e.x,y:e.y,h:e.h});G.fx.push({t:'spark',x:o.x+ai.dx*hit.t,y:o.y+ai.dy*hit.t,h:o.h+ai.dz*hit.t,life:.2,max:.2})}
  else if(hit.kind==='prop'){hitProp(hit.obj,blade?30:40,blade?null:e);SFX.pick({x:e.x,y:e.y,h:e.h})}
}
function startReload(e){const it=cur(e);if(!it||it.k!=='w')return;const w=W[it.id];if(w.melee||it.ammo>=w.mag||e.reloadT>0)return;e.reloadT=w.rel*RRL[it.rar];e.useT=0;if(e===G.me)SFX.reload()}
function select(e,i){if(e.sel===i)return;e.sel=i;e.reloadT=0;e.useT=0;e.spin=0;e.fireT=Math.max(e.fireT,.15);if(e===G.me){G.build=null;G.edit=null}}

/* ================= heals + inventory ================= */
function useful(e,h){if(h.hp)return e.hp<h.cap;if(h.sh)return e.sh<h.cap;return e.hp<100||e.sh<100||!!h.boost}
function giveAny(e,n){const a=Math.min(n,100-e.hp);e.hp+=a;n-=a;e.sh=Math.min(100,e.sh+n)}
function applyHeal(e,id){const h=HEAL[id];if(h.hp)e.hp=Math.min(h.cap,e.hp+h.hp);else if(h.sh)e.sh=Math.min(h.cap,e.sh+h.sh);else if(h.any)giveAny(e,h.any);if(h.boost)e.boostT=h.boost;if(h.regen)e.regen+=h.regen;if(e===G.me)SFX.healDone(!!h.sh)}
function consume(e,slot){const it=e.inv[slot];if(!it)return;it.n--;if(it.n<=0)e.inv[slot]=null}
function healTick(e,dt){
  const it=cur(e);
  if(e.useT>0){if(!it||it.k!=='h'){e.useT=0;return}e.useT-=dt;if(e.useT<=0){applyHeal(e,it.id);consume(e,e.sel);e.useT=0}return}
  if(!e.wantFire||!it||it.k!=='h')return;
  const h=HEAL[it.id];
  if(h.drink){if(e.hp>=100&&e.sh>=100){if(e===G.me&&e.fireT<=0){toast('Already full');e.fireT=1}return}
    e.tankT-=dt;if(e.tankT<=0){e.tankT=.12;const n=Math.min(6,it.pool);giveAny(e,n);it.pool-=n;if(it.pool<=0)e.inv[e.sel]=null}return}
  if(h.throw){if(e.fireT>0)return;e.fireT=.7;const ai=aimInfo(e),sp=e.bot?0:14;
    G.proj.push({t:'flask',x:e.x,y:e.y,h:e.h+1.5,vx:ai.dx*sp,vy:ai.dy*sp,vh:e.bot?0:ai.dz*sp+4,life:4,src:e});consume(e,e.sel);return}
  if(!useful(e,h)){if(e===G.me&&e.fireT<=0){toast(h.hp?'Your health is already full for this item':'Your shield is already full for this item');e.fireT=1}return}
  e.useT=e.useMax=h.use;
}
function giveItem(e,it){
  if(it.k==='m'){e.mats[it.id]=Math.min(999,e.mats[it.id]+it.n);return null}
  if(it.k==='h'){const h=HEAL[it.id];
    if(h.stack>1)for(let i=1;i<6&&it.n>0;i++){const s=e.inv[i];if(s&&s.k==='h'&&s.id===it.id&&s.n<h.stack){const m=Math.min(h.stack-s.n,it.n);s.n+=m;it.n-=m}}
    if(it.n<=0)return null}
  for(let i=1;i<6;i++)if(!e.inv[i]){e.inv[i]=it;if(e===G.me&&e.sel===0&&it.k==='w'&&!G.build&&!G.edit)select(e,i);return null}
  const slot=e.sel||1,old=e.inv[slot];e.inv[slot]=it;return old;
}
const hasRoom=(e,it)=>it.k==='m'||e.inv.slice(1).some(x=>!x)||(it.k==='h'&&e.inv.some(x=>x&&x.k==='h'&&x.id===it.id&&x.n<HEAL[it.id].stack));
function pickup(e,d,swap){
  if(!swap&&!hasRoom(e,d.it))return false;
  const left=giveItem(e,d.it);
  if(left){d.it=left;d.rebuild=true;d.h=e.h}else{G.drops.splice(G.drops.indexOf(d),1);if(d.mesh){G.scene.remove(d.mesh);d.mesh=null}}
  if(MP.on&&d.id)netSend({t:'dr',id:d.id,it:left||null,h:r2(d.h||0)});
  if(e===G.me)SFX.pickup();
  return true;
}
function nearChest(e,r){let b=null,bd=r;for(const c of G.chests){if(c.open||Math.abs(c.h-e.h)>1.6)continue;const d=Math.hypot(c.x-e.x,c.y-e.y);if(d<bd){bd=d;b=c}}return b}
function nearDrop(e,r){let b=null,bd=r;for(const d of G.drops){if(Math.abs((d.h||0)-e.h)>1.6)continue;const k=Math.hypot(d.x-e.x,d.y-e.y);if(k<bd){bd=k;b=d}}return b}
function openChest(c,remote){
  c.open=true;c.anim=0;SFX.chestOpen(c);
  if(remote)return;
  if(MP.on)netSend({t:'c',i:G.chests.indexOf(c)});
  const n=c.rare?2:1,out=[];
  for(let k=0;k<n;k++)out.push(rollWeapon(rollRar(c.rare?'rare':'chest')));
  out.push(rollHeal(c.rare));out.push({k:'m',id:pick(['wood','brick','metal']),n:30});
  out.forEach((it,i)=>{const a=i*1.6+rand(0,.4);addDrop({x:c.x+Math.cos(a)*1.2,y:c.y+Math.sin(a)*1.2,h:c.h,it,pop:0})});
}

/* ================= physics ================= */
function tryMove(e,dx,dy){
  const nx=clamp(e.x+dx,6,WS-6),ny=clamp(e.y+dy,6,WS-6),s=surf(nx,ny,e.h);
  if(s.ledge)return false;
  e.x=nx;e.y=ny;if(s.fl>e.h&&e.vh<=0)e.h=s.fl;return true;
}
function moveEnt(e,mx,my,dt){
  const l=Math.hypot(mx,my);e.moving=l>.01;
  if(e.moving){
    let sp=e.sprint&&!e.wantFire&&e.useT<=0?SPRINT:WALK;
    const it=cur(e);if(it&&it.k==='w'&&it.id==='blade')sp*=1.25;
    if(e.boostT>0)sp*=1.6;if(e.useT>0)sp*=.55;if(e.aiming)sp*=.7;
    if(e.h<.1&&groundAt(e.x,e.y)===0)sp*=.6;
    const n=Math.max(1,Math.ceil(sp*dt/.3)),sx=mx/l*sp*dt/n,sy=my/l*sp*dt/n;
    for(let i=0;i<n;i++){tryMove(e,sx,0);tryMove(e,0,sy)}
    e.walk+=sp*dt*1.25;
  }
  collideEnt(e);
}
function vertEnt(e,dt){
  const s=surf(e.x,e.y,e.h);
  if(e.onG&&e.vh<=0&&e.h-s.fl<.65&&e.h>=s.fl-.01){e.h=s.fl}
  else{
    e.vh-=GRAV*dt;const nh=e.h+e.vh*dt;
    if(e.vh>0&&nh+EH>s.ceil){e.vh=0;e.h=Math.max(e.h,Math.min(nh,s.ceil-EH))}else e.h=nh;
    if(e.h<=s.fl){if(e.vh<-17&&!e.justLanded)hurt(e,(-e.vh-17)*5,null,true);if(e===G.me&&e.vh<-6)SFX.land();e.h=s.fl;e.vh=0;e.onG=true}else e.onG=false;
  }
  e.justLanded=false;
  e.stand=null;const cx=Math.floor(e.x/BT),cy=Math.floor(e.y/BT);
  if(e.onG&&colHas(cx,cy)){const L=Math.floor((e.h-.05)/LH);for(const LL of[L,L-1]){const c=pGet(LL,3,cx,cy);if(c&&c.kind==='ramp'&&Math.abs(centerTop(c,e.x-cx*BT,e.y-cy*BT)-e.h)<.35){e.stand=c;break}}}
}

/* ================= per-frame: everyone ================= */
function entTick(e,dt){
  if(!e.alive)return;
  e.fireT-=dt;e.hurtT-=dt;e.buildCd-=dt;e.swingT-=dt;
  if(e.boostT>0)e.boostT-=dt;
  if(e.regen>0){e.regT-=dt;if(e.regT<=0){e.regT=.25;const n=Math.min(2,e.regen);e.regen-=n;giveAny(e,n);if(e.hp>=100&&e.sh>=100)e.regen=0}}
  if(e.dash<3){e.dashT+=dt;if(e.dashT>=4){e.dash++;e.dashT=0}}
  if(e.inBus||e.sky)return;
  vertEnt(e,dt);
  if(e.moving&&e.onG){e.stepT-=dt*(e.sprint?1.35:1);if(e.stepT<=0){e.stepT=.34;SFX.step(e===G.me?null:{x:e.x,y:e.y,h:e.h},e===G.me,e.h<.1&&groundAt(e.x,e.y)===0)}}
  healTick(e,dt);
  const it=cur(e);
  if(e.reloadT>0){e.reloadT-=dt;if(e.reloadT<=0&&it&&it.k==='w'){it.ammo=W[it.id].mag;if(e===G.me)SFX.reloadDone()}return}
  if(!e.wantFire){e.spin=Math.max(0,e.spin-dt*1.5);return}
  if(it&&it.k==='h')return;
  if(!it){if(e.fireT<=0){melee(e,false);e.fireT=.4}return}
  const w=W[it.id];
  if(w.melee){if(e.fireT<=0){melee(e,true);e.fireT=w.rate}return}
  if(w.spin){e.spin=Math.min(w.spin,e.spin+dt);if(e.spin<w.spin)return}
  if(e.fireT>0)return;
  if(it.ammo<=0){startReload(e);return}
  it.ammo--;e.fireT=w.rate*(e.bot?1.6-e.skill*.35:1);e.useT=0;
  fireWeapon(e,it);
  if(e===G.me)G.kick=Math.min(.06,(G.kick||0)+(w.cls==='shotgun'?.05:w.cls==='rifle'?.012:.008));
  if(it.ammo<=0)startReload(e);
}
function skyTick(e,dt,mx,my){
  const s=surf(e.x,e.y,e.h),above=e.h-s.fl;
  if(!e.glide&&above<38){e.glide=true;if(e===G.me)SFX.deploy()}
  const fall=e.glide?5.5:26,hs=e.glide?11:17;
  const l=Math.hypot(mx,my);if(l>.01){e.x+=mx/l*hs*dt;e.y+=my/l*hs*dt}
  e.h-=fall*dt;e.x=clamp(e.x,8,WS-8);e.y=clamp(e.y,8,WS-8);
  const s2=surf(e.x,e.y,e.h);
  if(e.h<=s2.fl){e.h=s2.fl;e.sky=false;e.glide=false;e.onG=true;e.vh=0;e.justLanded=true;collideEnt(e);if(e===G.me){SFX.land();banner('Landed. Grab a weapon!')}}
}
function meTick(dt){
  const e=G.me;if(!e.emote)e.a=G.yaw;e.pitch=G.pitch;
  if(!e.alive)return;
  let f=(act('up')?1:0)-(act('down')?1:0),s=(act('right')?1:0)-(act('left')?1:0);
  if(TOUCH.jx||TOUCH.jy){f=-TOUCH.jy;s=TOUCH.jx}
  const mx=Math.cos(e.a)*f-Math.sin(e.a)*s,my=Math.sin(e.a)*f+Math.cos(e.a)*s;
  if(e.inBus){if((tap('jump')||mlTap)&&G.bus.d>25)jumpOut(e);return}
  if(e.sky){if(tap('jump')&&!e.glide){e.glide=true;SFX.deploy()}skyTick(e,dt,mx,my);return}
  if(e.emote){
    if(f||s||tap('jump')||ml||mr||!e.onG)e.emote=null;
    else{const em=EM[e.emote];e.emT+=dt;if(!em.loop&&e.emT>em.dur)e.emote=null;
      if(em.cat==='dance'){e.emBeat-=dt;if(e.emBeat<=0){e.emBeat+=.46;SFX.beat(null,e.emK++)}}
      moveEnt(e,0,0,dt);e.wantFire=false;e.aiming=false;return}
  }
  for(let i=1;i<=5;i++)if(tap('s'+i))select(e,i);
  if(G.wheel){const order=[0,1,2,3,4,5];let i=e.sel;i=(i+G.wheel+6)%6;select(e,order[i]);G.wheel=0}
  if(tap('pickaxe'))select(e,0);
  for(const k of BUILD_KINDS)if(tap(k)){G.edit=null;G.build=G.build===k?null:k}
  if(tap('mat')){const m=['wood','brick','metal'];e.mat=m[(m.indexOf(e.mat)+1)%3];SFX.click()}
  if(tap('edit'))editKey();
  if(tap('reload')){if(G.edit)editReset();else startReload(e)}
  if(tap('jump')&&e.onG){e.vh=8.2;e.onG=false;SFX.jump()}
  /* chests: hold E. Loot: walk over to grab it if you have room, E swaps */
  const ch=nearChest(e,2.4),dr=nearDrop(e,2);
  if(ch&&act('use')){e.openT+=dt;if(e.openT>=.35){openChest(ch);e.openT=0}}else e.openT=0;
  if(dr){if(dr.it.k==='m'||(hasRoom(e,dr.it)&&!(dr.pop<.6)))pickup(e,dr,false);else if(!ch&&tap('use'))pickup(e,dr,true)}
  e.sprint=S().autoSprint||act('sprint');
  moveEnt(e,mx,my,dt);
  e.aiming=mr&&!G.build&&!G.edit;
  const it=cur(e);
  if(it&&it.k==='w'&&it.id==='blade'&&mr&&!e.dashLock&&e.dash>0){e.dash--;e.dashLock=true;SFX.dash();for(let k=0;k<14;k++){tryMove(e,Math.cos(e.a)*.5,Math.sin(e.a)*.5);collideEnt(e)}G.fx.push({t:'dash',x:e.x,y:e.y,h:e.h+1,life:.3,max:.3})}
  if(!mr)e.dashLock=false;
  if(G.build){e.wantFire=false;if(ml&&e.buildCd<=0){const r=placeBuild(e,G.build);if(r===true)e.buildCd=.09;else if(r==='nomats'){toast('Not enough materials. Hit trees, rocks and cars with your pickaxe.');e.buildCd=1.2}}}
  else if(G.edit){e.wantFire=false;if(mlTap)editClick()}
  else e.wantFire=ml;
}
function jumpOut(e){e.inBus=false;e.sky=true;e.glide=false;e.h=SHIP_H-4;e.x=G.bus.x+rand(-2,2);e.y=G.bus.y+rand(-2,2);if(e===G.me){G.center={txt:'',t:0};SFX.jump()}}

/* ================= editing ================= */
function editTarget(){
  const c=G.cam,st=G.camDist*.85;
  const h=rayPieces(c.x+c.dx*st,c.y+c.dy*st,c.z+c.dz*st,c.dx,c.dy,c.dz,G.camDist+5,true);
  if(!h)return null;
  return {p:h.p,b:h.b,pt:{x:c.x+c.dx*(st+h.t),y:c.y+c.dy*(st+h.t),z:c.z+c.dz*(st+h.t)}};
}
function editKey(){
  if(G.edit){if(S().edit==='normal'&&G.edit.sel.size){const p=G.edit.p;if(!p.dead){for(const b of G.edit.sel)p.mask^=1<<b;G.dirty.add(p);netPieceEdit(p);SFX.edit()}}G.edit=null;return}
  const t=editTarget();
  if(!t||t.p.owner!==G.me.id){toast('Aim at one of your own builds to edit it');return}
  G.build=null;G.edit={p:t.p,sel:new Set()};SFX.edit();
}
function editClick(){
  const t=editTarget();if(!t||!G.edit||t.p!==G.edit.p)return;
  const p=t.p;
  if(p.kind==='ramp'){p.dir=(p.dir+1)%4;G.dirty.add(p);netPieceEdit(p);SFX.edit();return}
  if(p.kind==='cone')return;
  const b=tileAt(p,t.pt.x,t.pt.y,t.pt.z);
  if(S().edit==='simple'){
    if(p.kind==='wall'&&b<3){const both=(1<<b)|(1<<(b+3));p.mask=(p.mask&both)===both?p.mask&~both:p.mask|both}
    else p.mask^=1<<b;
    if(p.mask===511)p.mask^=1<<b;
    G.dirty.add(p);netPieceEdit(p);SFX.edit();
  }else{G.edit.sel.has(b)?G.edit.sel.delete(b):G.edit.sel.add(b);SFX.edit()}
}
function editReset(){const p=G.edit.p;p.mask=0;G.dirty.add(p);netPieceEdit(p);G.edit.sel.clear();SFX.edit()}

/* ================= bots ================= */
function botTick(b,dt){
  if(!b.alive)return;
  if(b.inBus){if(G.bus.d/G.bus.len>=b.jumpAt)jumpOut(b);return}
  if(b.emote){b.emT+=dt;const em=EM[b.emote];if(b.emT>(em.loop?3.5:em.dur)||!b.onG)b.emote=null;else{if(em.cat==='dance'){b.emBeat-=dt;if(b.emBeat<=0){b.emBeat+=.46;SFX.beat({x:b.x,y:b.y,h:b.h},b.emK++)}}moveEnt(b,0,0,dt);b.wantFire=false;return}}
  if(b.sky){const dx=b.goal.x-b.x,dy=b.goal.y-b.y,d=Math.hypot(dx,dy);b.a=Math.atan2(dy,dx);skyTick(b,dt,d>2?dx:0,d>2?dy:0);return}
  b.mats.wood=Math.min(300,b.mats.wood+dt*(1+b.skill*3));
  b.think-=dt;if(b.think<=0){b.think=.25+Math.random()*.1;botThink(b)}
  const t=b.tgt;let mx=0,my=0;b.wantFire=false;b.sprint=true;b.aiming=false;
  if(b.smash&&!b.smash.dead){
    const c=pieceCenter(b.smash);b.a=Math.atan2(c.y-b.y,c.x-b.x);if(b.sel!==0&&!(t&&live(t)))select(b,0);b.wantFire=true;
    if(Math.hypot(c.x-b.x,c.y-b.y)>3.2){mx=Math.cos(b.a);my=Math.sin(b.a)}
    if(t&&live(t))b.smash=null;
  }else if(t&&live(t)){
    b.smash=null;
    const dx=t.x-b.x,dy=t.y-b.y,d=Math.hypot(dx,dy);
    b.seeT+=dt;
    const it=cur(b),w=it&&it.k==='w'?W[it.id]:null,pref=w?w.pref:1.6;
    b.errT-=dt;if(b.errT<=0){b.errT=.3+Math.random()*.4;const e=(1-b.skill)*.32+.04;b.errA=(Math.random()-.5)*2*e;b.errP=(Math.random()-.5)*e}
    const want=Math.atan2(dy,dx),turn=(2.2+b.skill*6)*dt,da=angD(b.a,want);b.a+=clamp(da,-turn,turn);
    const range=w?(w.melee?3:w.range*(w.cls==='shotgun'?1:.9)):2.6;
    b.aiming=w&&w.cls==='rifle'&&d>15;
    if(b.seeT>b.react&&Math.abs(da)<(w&&w.cls==='shotgun'?.25:.12)&&d<range&&b.losOk)b.wantFire=true;
    if(it&&it.k==='w'&&!w.melee&&it.ammo<=0)b.wantFire=false;
    b.sprint=d>pref+8;
    b.strafeT-=dt;if(b.strafeT<=0){b.strafeT=.6+Math.random()*1.4;b.strafe=Math.random()<.5?-1:1;if(b.onG&&b.skill>.6&&Math.random()<.3)b.vh=8.2,b.onG=false}
    const f=d>pref+3?1:d<pref-3?-.7:0,sv=b.strafe*(.4+b.skill*.6);
    mx=Math.cos(b.a)*f-Math.sin(b.a)*sv;my=Math.sin(b.a)*f+Math.cos(b.a)*sv;
    if(G.mode==='duel'){
      duelBuild(b,t,d,want,dt);
      if(b.rampT>0){const ff=1;mx=Math.cos(b.a)*ff;my=Math.sin(b.a)*ff;b.sprint=true}
      if(b.boxT>0){mx=my=0;const hi=b.inv.findIndex(i=>i&&i.k==='h'&&useful(b,HEAL[i.id]));
        if(hi>0){if(b.sel!==hi)select(b,hi);b.wantFire=true}else{b.boxT=0;botBestSlot(b,d)}}
    }
    else if(b.hurtT>.9&&b.skill>.55&&b.buildCd<=0&&d>6&&b.mats.wood>=20&&Math.random()<b.skill*.45){
      const sa=b.a;b.a=want;b.pitch=0;placeBuild(b,'wall');if(b.skill>.78&&Math.random()<.4)placeBuild(b,'ramp');b.a=sa;b.buildCd=5-b.skill*2}
    if(b.skill>.7&&w&&w.id==='blade'&&b.dash>0&&d>4&&d<9&&Math.random()<dt*2){b.dash--;for(let k=0;k<12;k++){tryMove(b,Math.cos(b.a)*.55,Math.sin(b.a)*.55)}}
  }else{
    b.seeT=0;
    if(b.goal){const dx=b.goal.x-b.x,dy=b.goal.y-b.y,d=Math.hypot(dx,dy);
      if(d>1.3){b.a=lerpAng(b.a,Math.atan2(dy,dx),dt*6);mx=dx;my=dy}
      else{
        if(b.goal.chest&&!b.goal.chest.open){b.openT+=dt;if(b.openT>.5){openChest(b.goal.chest);b.openT=0;b.goal=null}}
        else if(b.goal.drop){const dd=b.goal.drop;if(G.drops.includes(dd))pickup(b,dd,!hasRoom(b,dd.it));b.goal=null}
        else b.goal=null}}
    const h=b.inv.findIndex(i=>i&&i.k==='h'&&(HEAL[i.id].drink||HEAL[i.id].throw||useful(b,HEAL[i.id])));
    if(h>0&&(b.hp<75||b.sh<50)){if(b.sel!==h)select(b,h);b.wantFire=true}
    else if(b.sel&&cur(b)&&cur(b).k==='h'&&b.useT<=0)botBestSlot(b,20);
    const it=cur(b);if(it&&it.k==='w'&&!W[it.id].melee&&it.ammo<W[it.id].mag&&b.reloadT<=0)startReload(b);
  }
  /* auto-grab loot we walk over */
  const dr=nearDrop(b,1.4);if(dr&&(dr.it.k==='m'||hasRoom(b,dr.it))&&dr.pop>=.6)pickup(b,dr,false);
  /* stuck: smash the wall in front, or wander */
  b.stuckT+=dt;
  if(b.stuckT>.8){
    if(Math.hypot(b.x-b.lx,b.y-b.ly)<.6&&(mx||my)&&!b.smash){
      const o=eye(b),hit=rayPieces(o.x,o.y,b.h+1,Math.cos(b.a),Math.sin(b.a),0,2.4,false);
      if(hit&&hit.p&&hit.p.kind==='wall')b.smash=hit.p;
      else{b.a+=rand(-2,2);if(b.onG)b.vh=8.2,b.onG=false;if(!b.tgt)b.goal={x:clamp(b.x+rand(-15,15),15,WS-15),y:clamp(b.y+rand(-15,15),15,WS-15)}}
    }
    b.stuckT=0;b.lx=b.x;b.ly=b.y;
  }
  if(b.useT>0){mx*=.5;my*=.5}
  moveEnt(b,mx,my,dt);
}
/* 1v1 bot building: walls when shot, ramp pushes, and boxing up to heal */
function duelBuild(b,t,d,want,dt){
  b.boxT=(b.boxT||0)-dt;b.rampT=(b.rampT||0)-dt;b.boxCd=(b.boxCd||0)-dt;
  const mats=b.mats.wood+b.mats.brick+b.mats.metal;
  if(b.buildCd>0||mats<20||!b.onG)return;
  const sa=b.a,sp=b.pitch,sk=b.skill,put=(a,p,k)=>{b.a=a;b.pitch=p;const r=placeBuild(b,k);return r===true};
  const done=cd=>{b.a=sa;b.pitch=sp;b.buildCd=cd};
  const healI=b.inv.findIndex(i=>i&&i.k==='h'&&useful(b,HEAL[i.id]));
  /* low health: box up (4 walls and a roof) and heal */
  if(b.hp+b.sh<110&&healI>0&&b.boxCd<=0&&mats>=60&&b.boxT<=0){
    for(let i=0;i<4;i++)put(want+i*Math.PI/2,0,'wall');put(want,1.2,'floor');
    b.boxT=6;b.boxCd=10-sk*3;b.rampT=0;done(.4);return}
  if(b.boxT>0)return;
  /* just got hit: throw a wall in their face, often a ramp too */
  if(b.hurtT>1.0&&d>3.5&&Math.random()<.55+sk*.4){
    put(want,0,'wall');if(Math.random()<sk*.7)put(want,0,'ramp');
    done(.9-sk*.45);return}
  /* they are above us, or a ramp push: build ramps toward them and run up */
  const high=t.h>b.h+1.5;
  if(d>5&&d<30&&(high||b.rampT>0||Math.random()<dt*sk*.9)){
    if(b.rampT<=0)b.rampT=1.4+Math.random()*1.6;
    put(want,0,'wall');put(want,0,'ramp');
    done(.32);return}
  /* no line of sight up close: ramp over their cover */
  if(!b.losOk&&d<9&&Math.random()<dt*2){put(want,0,'ramp');b.rampT=.9;done(.5)}
}
const lerpAng=(a,b,t)=>a+angD(a,b)*Math.min(1,t);
function botBestSlot(b,d){
  let best=0,bs=-1;
  for(let i=1;i<6;i++){const it=b.inv[i];if(!it||it.k!=='w')continue;const w=W[it.id];let s=RAR.indexOf(it.rar);
    if(w.cls==='shotgun')s+=d<10?8:d<16?3:-4;else if(w.cls==='blade')s+=d<4?9:-6;else if(w.cls==='rocket')s+=d>8&&d<40?5:-5;else if(w.cls==='smg')s+=d<18?5:1;else s+=d>12?6:2;
    if(s>bs){bs=s;best=i}}
  if(b.sel!==best&&!(cur(b)&&cur(b).k==='h'&&b.useT>0))select(b,best);
}
function seeLine(a,b){const o=eye(a),dx=b.x-o.x,dy=b.y-o.y,dz=b.h+1.2-o.h,l=Math.hypot(dx,dy,dz);return !rayPieces(o.x,o.y,o.h,dx/l,dy/l,dz/l,l,false)}
function botThink(b){
  const s=G.storm,armed=b.inv.some(i=>i&&i.k==='w'),sight=armed?18+b.skill*26:6;
  if(b.tgt&&(!live(b.tgt)||Math.hypot(b.tgt.x-b.x,b.tgt.y-b.y)>sight*1.5))b.tgt=null;
  /* 1v1: the bot always hunts you down */
  if(G.mode==='duel'){const o=G.ents.find(x=>x!==b&&live(x));if(o){if(b.tgt!==o){b.tgt=o;b.seeT=0;b.react=1.3-b.skill*.6}b.losOk=seeLine(b,o);botBestSlot(b,Math.hypot(o.x-b.x,o.y-b.y));if(!b.losOk)b.goal={x:o.x,y:o.y}}return}
  if(!b.tgt||Math.random()<.12){
    let best=null,bd=sight;
    for(const o of G.ents){if(o===b||!live(o))continue;const d=Math.hypot(o.x-b.x,o.y-b.y);if(d<bd&&seeLine(b,o)){bd=d;best=o}}
    if(best&&best!==b.tgt){b.tgt=best;b.seeT=0;b.react=1.75-b.skill*.8+Math.random()*.6}
  }
  if(b.tgt){b.losOk=seeLine(b,b.tgt);const d=Math.hypot(b.tgt.x-b.x,b.tgt.y-b.y);botBestSlot(b,d);if(!armed&&d>12)b.tgt=null}
  const ds=Math.hypot(b.x-s.tx,b.y-s.ty),dc=Math.hypot(b.x-s.cx,b.y-s.cy);
  if(dc>s.r-4||(ds>s.tr*.85&&s.state==='shrink')||(ds>s.tr&&s.t<20)){b.goal={x:s.tx+rand(-s.tr*.4,s.tr*.4),y:s.ty+rand(-s.tr*.4,s.tr*.4)};if(dc>s.r)b.tgt=null;return}
  if(b.tgt)return;
  if(b.goal&&(b.goal.chest||b.goal.drop||Math.random()<.9))return;
  const weapons=b.inv.filter(i=>i&&i.k==='w').length;let best=null,bd=weapons?40:70;
  for(const c of G.chests){if(c.open||c.h>.5)continue;const d=Math.hypot(c.x-b.x,c.y-b.y);if(d<bd){bd=d;best={x:c.x,y:c.y,chest:c}}}
  for(const dr of G.drops){if((dr.h||0)>.5)continue;const d=Math.hypot(dr.x-b.x,dr.y-b.y)+(dr.it.k==='w'?0:8);if(d<bd*.8&&wantsDrop(b,dr.it)){bd=d;best={x:dr.x,y:dr.y,drop:dr}}}
  if(best){b.goal=best;return}
  const p=pick(POIS);b.goal={x:clamp(lerp(s.tx,p.x,.3)+rand(-20,20),15,WS-15),y:clamp(lerp(s.ty,p.y,.3)+rand(-20,20),15,WS-15)};
}
function wantsDrop(b,it){if(it.k==='m')return false;if(b.inv.slice(1).some(x=>!x))return true;if(it.k!=='w')return false;return b.inv.slice(1).some(x=>x&&x.k==='w'&&RAR.indexOf(x.rar)<RAR.indexOf(it.rar))}

/* ================= world tick ================= */
function stormTick(dt){
  const Q=G.PH||PH,s=G.storm,p=Q[Math.min(s.ph,Q.length-1)];
  if(s.state==='wait'){s.t-=dt;if(s.t<=0){s.state='shrink';s.t=p.s;s.sx=s.cx;s.sy=s.cy;s.sr=s.r;banner('The storm is closing in!')}}
  else if(s.state==='shrink'){s.t-=dt;const k=1-Math.max(0,s.t)/p.s;s.cx=lerp(s.sx,s.tx,k);s.cy=lerp(s.sy,s.ty,k);s.r=lerp(s.sr,s.tr,k);
    if(s.t<=0){s.ph++;if(s.ph<Q.length){s.state='wait';s.t=Q[s.ph].w;if(!(MP.on&&!MP.host))pickStormTarget(s.cx,s.cy,s.r)}else s.state='done'}}
  s.tick-=dt;if(s.tick<=0){s.tick=1;const dmg=Q[Math.min(s.ph,Q.length-1)].d;for(const e of G.ents)if(e.alive&&!e.inBus&&Math.hypot(e.x-s.cx,e.y-s.cy)>s.r)hurt(e,dmg,null,true)}
}
function projTick(dt){
  for(let i=G.proj.length-1;i>=0;i--){
    const p=G.proj[i];p.life-=dt;
    if(p.t==='flask'){p.vh-=GRAV*.6*dt;const nx=p.x+p.vx*dt,ny=p.y+p.vy*dt,nh=p.h+p.vh*dt;const s=surf(nx,ny,p.h);p.x=nx;p.y=ny;p.h=nh;
      if(p.h<=s.fl||p.life<=0){G.proj.splice(i,1);if(p.mesh)G.scene.remove(p.mesh);G.fx.push({t:'heal',x:p.x,y:p.y,h:s.fl,life:1,max:1});SFX.healDone(false);for(const e of G.ents)if(live(e)&&Math.hypot(e.x-p.x,e.y-p.y)<4.5&&Math.abs(e.h-s.fl)<3)giveAny(e,25)}continue}
    const sp=Math.hypot(p.vx,p.vy,p.vh),d={dx:p.vx/sp,dy:p.vy/sp,dz:p.vh/sp},hit=rayWorld(p.x,p.y,p.h,d.dx,d.dy,d.dz,sp*dt,{ignore:p.src});
    if(hit.kind||p.life<=0){const t=hit.kind?hit.t:0;explode(p.x+d.dx*t,p.y+d.dy*t,p.h+d.dz*t,p.src,p.dmg,4.8,p.vis);G.proj.splice(i,1);if(p.mesh)G.scene.remove(p.mesh);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;
    if(Math.random()<.6)G.fx.push({t:'smoke',x:p.x,y:p.y,h:p.h,life:.5,max:.5});
  }
}
function busTick(dt){
  const b=G.bus;if(b.d>=b.len)return;
  b.d=Math.min(b.len,b.d+b.sp*dt);b.x=b.sx+b.dx*b.d;b.y=b.sy+b.dy*b.d;
  for(const e of G.ents)if(e.inBus){e.x=b.x;e.y=b.y}
  if(b.d>=b.len)for(const e of G.ents)if(e.inBus)jumpOut(e);
}
function update(dt){
  G.t+=dt;
  for(const e of G.ents){if(e.alive&&!e.inBus){e.vx=(e.x-(e.px??e.x))/dt;e.vy=(e.y-(e.py??e.y))/dt}e.px=e.x;e.py=e.y}
  busTick(dt);
  meTick(dt);
  for(const e of G.ents)if(e.bot&&own(e))botTick(e,dt);
  for(const e of G.ents){if(own(e))entTick(e,dt);else netEntTick(e,dt)}
  projTick(dt);growPieces(dt);stormTick(dt);
  for(const p of G.props)if(p.shake>0)p.shake-=dt;
  for(const d of G.drops)if(d.pop!==undefined&&d.pop<1)d.pop+=dt;
  if(G.dmgDir)G.dmgDir.t-=dt;
  if(MP.on&&MP.mref)netTick(dt);
  taps.clear();mlTap=false;
}

/* ================= input ================= */
const TOUCH={on:IS_TOUCH,jx:0,jy:0};
const keys=new Set(),taps=new Set();let ml=false,mr=false,mlTap=false,locked=false,noLock=false,lockFails=0,dragging=false;
const act=a=>keys.has(S().binds[a]),tap=a=>taps.has(S().binds[a]);
const inMatch=()=>G&&!$('#game').hidden;
addEventListener('keydown',e=>{
  if(typeof rebinding!=='undefined'&&rebinding)return;
  if(!inMatch())return;
  if(['Space','Tab','KeyQ','KeyF','KeyG','KeyX','KeyC','KeyE','KeyV','KeyZ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)||e.code.startsWith('Digit'))e.preventDefault();
  if(e.code===S().binds.map&&!G.over){toggleMap();return}
  if(e.code==='Escape'&&noLock&&!G.over){pause($('#pause').hidden);return}
  if(e.code===S().binds.emote){e.preventDefault();if(!e.repeat&&!G.ew)openWheel();return}
  if(G.ew&&/^Digit[1-4]$/.test(e.code)){e.preventDefault();playWheel(+e.code.slice(5)-1);return}
  if(!e.repeat){keys.add(e.code);taps.add(e.code)}
});
addEventListener('keyup',e=>{keys.delete(e.code);if(G&&G.ew&&e.code===S().binds.emote)closeWheel(true)});
addEventListener('blur',()=>{keys.clear();ml=mr=false});
const cv=$('#cv');
cv.addEventListener('mousedown',e=>{
  AU.init();
  if(e.button===2){mr=true;dragging=true}
  if(e.button===0){
    if(!locked&&!noLock){lock();return}
    ml=true;mlTap=true;
  }
});
addEventListener('mouseup',e=>{if(e.button===0)ml=false;if(e.button===2){mr=false;dragging=false}});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{if(!G||G.build||G.edit)return;e.preventDefault();G.wheel=e.deltaY>0?1:-1},{passive:false});
addEventListener('mousemove',e=>{
  if(!G||!inMatch())return;
  if(G.ew){const w=G.ew;w.x+=e.movementX;w.y+=e.movementY;const l=Math.hypot(w.x,w.y);if(l>80){w.x*=80/l;w.y*=80/l}
    const sel=l>18?(Math.round(Math.atan2(w.y,w.x)/(Math.PI/2))+5)%4:w.sel;if(sel!==w.sel){w.sel=sel;drawWheel();SFX.hover()}return}
  if(!locked&&!(dragging||noLock&&ml))return;
  /* browsers sometimes report one giant fake jump while the mouse is locked: skip those */
  const mx=e.movementX,my=e.movementY,mag=Math.hypot(mx,my),now=performance.now();
  if(now-lockAt<150)return;
  if(mag>Math.max(350,mouseAvg*10)){mouseAvg=mouseAvg*.8+Math.min(mag,120)*.2;return}
  mouseAvg=mouseAvg*.8+mag*.2;
  const s=S().sens*(G.scope?.4:1)*.0021;
  G.yaw+=e.movementX*s;G.pitch=clamp(G.pitch+(S().invertY?-1:1)*e.movementY*s,-1.35,1.35);
});
/* emote wheel: hold B, move the mouse toward an emote, let go. Or press 1-4. */
function openWheel(){const me=G.me;if(!live(me)||me.inBus||me.sky||G.over)return;G.ew={x:0,y:0,sel:-1};drawWheel()}
function drawWheel(){const el=$('#ewheel'),w=G.ew,wh=(P.wheel||[]);el.hidden=false;
  el.innerHTML='<div class="ewc">'+['up','right','down','left'].map((d,i)=>{const id=wh[i],em=id&&EM[id];return '<button class="ews '+d+(w.sel===i?' on':'')+'" data-ew="'+i+'" style="--rc:'+(em?RC[em.rar]:'#555')+'"><kbd>'+(i+1)+'</kbd><b>'+(em?esc(em.name):'Empty')+'</b>'+(em?'<span>'+(em.cat==='dance'?'Dance':'Victory')+'</span>':'')+'</button>'}).join('')+'<div class="ewmid">Emotes</div></div>'}
function closeWheel(play){const w=G.ew;G.ew=null;$('#ewheel').hidden=true;if(play&&w&&w.sel>=0)playWheel(w.sel)}
function playWheel(i){G.ew=null;$('#ewheel').hidden=true;const id=(P.wheel||[])[i],me=G.me;
  if(!id){toast('That slot is empty. Add emotes to your wheel in the Locker.');return}
  if(!live(me)||!me.onG||me.sky||me.inBus)return;me.emote=id;me.emT=0;me.emBeat=0;me.emK=0;G.build=null;G.edit=null;ml=false}
$('#ewheel').addEventListener('mousedown',e=>{const b=e.target.closest('[data-ew]');if(b){e.stopPropagation();playWheel(+b.dataset.ew)}});
let lockAt=0,mouseAvg=10;
/* raw mouse input (no Windows acceleration) also stops most of the fake jumps; fall back if the browser can't do it */
function lock(){try{const p=cv.requestPointerLock({unadjustedMovement:true});if(p&&p.catch)p.catch(()=>{try{const q=cv.requestPointerLock();if(q&&q.catch)q.catch(()=>{})}catch(e){}})}catch(e){try{cv.requestPointerLock()}catch(e2){}}}
function lockFail(){lockFails++;if(lockFails>=3&&!noLock){noLock=true;toast('Mouse lock is blocked on this computer. Hold the right mouse button and drag to look around.')}}
document.addEventListener('pointerlockerror',lockFail);
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===cv;
  if(locked){lockFails=0;lockAt=performance.now();mouseAvg=10}
  if(!locked&&inMatch()&&!G.over&&$('#mapo').hidden&&!noLock)pause(true);
});
function pause(on){
  if(G&&G.ew){G.ew=null;$('#ewheel').hidden=true}
  $('#pause').hidden=!on;if(!on&&!noLock)lock();ml=mr=false;keys.clear();
  if(on)$('#ctrlList').innerHTML=ACTIONS.filter(([a])=>!a.startsWith('s')||a==='sprint').map(([a,l])=>`<b>${keyName(S().binds[a])}</b><span>${l}</span>`).join('')+'<b>Mouse</b><span>Look around</span><b>Left click</b><span>Fire / build / heal</span><b>Right click</b><span>Aim</span><b>Wheel</b><span>Switch slot</span>';
}
$('#resume').addEventListener('click',()=>{SFX.click();pause(false)});
$('#leave').addEventListener('click',()=>{pause(false);document.exitPointerLock&&document.exitPointerLock();if(G.me.alive){if(MP.on)kill(G.me,null,true,false,'left');else{G.me.alive=false;G.alive--;G.me.place=G.alive+1;endMatch(false)}}});
$('#clickplay').addEventListener('mousedown',e=>{e.stopPropagation();AU.init();if(e.button===0)lock()});
function toggleMap(){const m=$('#mapo');m.hidden=!m.hidden;if(!m.hidden){document.exitPointerLock&&document.exitPointerLock();drawMap($('#bigmap'),true)}else if(!noLock)lock()}
$('#mapo').addEventListener('click',toggleMap);
const curScope=()=>{const it=G&&G.me&&cur(G.me);return it&&it.k==='w'&&W[it.id].scope};

/* ================= three.js ================= */
let renderer=null,scene,cam,O={},MATS={};
const tmpO=HAS3?new THREE.Object3D():null,tmpC=HAS3?new THREE.Color():null,V3=HAS3?new THREE.Vector3():null;
const LM=(c,o)=>{const k=c+(o?JSON.stringify(o):'');return MATS[k]||(MATS[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},o||{})))};
function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping}t.anisotropy=4;return t}
function matTex(kind){
  return canvasTex(128,128,(x)=>{
    if(kind==='wood'){x.fillStyle='#b5824c';x.fillRect(0,0,128,128);for(let y=0;y<128;y+=16){x.fillStyle=y%32?'#a8763f':'#b98a52';x.fillRect(0,y,128,15);x.fillStyle='#7a5128';x.fillRect(0,y+15,128,1);for(let i=0;i<5;i++){x.fillStyle='rgba(90,55,25,.35)';x.fillRect(Math.random()*128,y+2+Math.random()*11,20+Math.random()*30,1)}x.fillStyle='#6b4520';x.fillRect((y*37)%128,y,2,15)}}
    else if(kind==='brick'){x.fillStyle='#d9cfc2';x.fillRect(0,0,128,128);for(let y=0;y<128;y+=16)for(let i=-1;i<5;i++){const xx=i*32+((y/16)%2?16:0);x.fillStyle=`hsl(${8+Math.random()*10},${40+Math.random()*15}%,${36+Math.random()*10}%)`;x.fillRect(xx+2,y+2,28,12)}}
    else if(kind==='metal'){const g=x.createLinearGradient(0,0,128,128);g.addColorStop(0,'#a7b2bd');g.addColorStop(1,'#7f8b97');x.fillStyle=g;x.fillRect(0,0,128,128);x.strokeStyle='#5f6a75';x.lineWidth=3;x.strokeRect(3,3,122,122);for(let i=16;i<128;i+=24){x.fillStyle='#8d99a4';x.fillRect(i,8,8,112)}x.fillStyle='#d0d8e0';[[10,10],[118,10],[10,118],[118,118]].forEach(([a,b])=>{x.beginPath();x.arc(a,b,3,0,7);x.fill()})}
  });
}
function groundTexture(){
  const S1=1024,c=document.createElement('canvas');c.width=c.height=S1;const x=c.getContext('2d'),k=S1/WS;
  const img=x.createImageData(S1,S1),d=img.data;
  const COLS={0:[52,120,150],1:[222,203,150],2:[96,152,64],3:[128,122,112],4:[140,112,78],5:[198,170,82],6:[74,128,54]};
  for(let py=0;py<S1;py++)for(let px=0;px<S1;px++){const wx=(px+.5)/k,wy=(py+.5)/k,g=groundAt(wx,wy),c0=COLS[g];const n=(vnoise(wx*.07,wy*.07)-.5)*30+(vnoise(wx*.4,wy*.4)-.5)*14+(hash2(px,py)-.5)*12,j=(py*S1+px)*4;d[j]=clamp(c0[0]+n,0,255);d[j+1]=clamp(c0[1]+n*1.1,0,255);d[j+2]=clamp(c0[2]+n*.7,0,255);d[j+3]=255}
  x.putImageData(img,0,0);
  const big=document.createElement('canvas');big.width=big.height=2048;const b=big.getContext('2d'),K=2048/WS;b.imageSmoothingEnabled=true;b.drawImage(c,0,0,2048,2048);
  for(let i=0;i<60000;i++){const px=Math.random()*2048,py=Math.random()*2048,g=groundAt(px/K,py/K);if(g!==2&&g!==6)continue;b.fillStyle=Math.random()<.5?'rgba(40,80,25,.35)':'rgba(150,200,90,.25)';b.fillRect(px,py,1.5,3)}
  b.lineCap='round';
  for(const s of roads()){b.strokeStyle='rgba(150,130,100,.55)';b.lineWidth=9*K;b.beginPath();b.moveTo(s[0]*K,s[1]*K);b.lineTo(s[2]*K,s[3]*K);b.stroke();b.strokeStyle='#4b4b50';b.lineWidth=7*K;b.beginPath();b.moveTo(s[0]*K,s[1]*K);b.lineTo(s[2]*K,s[3]*K);b.stroke()}
  b.setLineDash([2.5*K,3*K]);for(const s of roads()){b.strokeStyle='#e8d47a';b.lineWidth=.35*K;b.beginPath();b.moveTo(s[0]*K,s[1]*K);b.lineTo(s[2]*K,s[3]*K);b.stroke()}b.setLineDash([]);
  b.strokeStyle='rgba(120,90,30,.5)';b.lineWidth=.5*K;for(const f of FIELDS)for(let yy=f[1]+1;yy<f[1]+f[3];yy+=1.6){b.beginPath();b.moveTo(f[0]*K,yy*K);b.lineTo((f[0]+f[2])*K,yy*K);b.stroke()}
  return big;
}
let GROUND_C=null;
function initThree(){
  const hi=S().quality!=='low';
  if(!renderer){renderer=new THREE.WebGLRenderer({canvas:cv,antialias:hi,powerPreference:'high-performance'});renderer.shadowMap.type=THREE.PCFSoftShadowMap}
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,hi?1.5:1));renderer.shadowMap.enabled=hi;
  scene=G.scene=new THREE.Scene();$('#game').classList.toggle('hq',hi);
  const SKY='#c3dcef';scene.fog=new THREE.Fog(SKY,80,470);
  cam=new THREE.PerspectiveCamera(S().fov,1,.1,2000);O={};
  /* sky dome */
  const skyG=new THREE.SphereGeometry(1400,32,16);const cols=[];const pos=skyG.attributes.position;
  const sH=new THREE.Color('#f3e6d2'),sM=new THREE.Color('#a9cdef'),sT=new THREE.Color('#3a74c2');for(let i=0;i<pos.count;i++){const y=pos.getY(i)/1400;const c=y<.12?new THREE.Color().lerpColors(sH,sM,clamp(y/.12,0,1)):new THREE.Color().lerpColors(sM,sT,clamp((y-.12)*1.5,0,1));cols.push(c.r,c.g,c.b)}
  skyG.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  O.sky=new THREE.Mesh(skyG,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));scene.add(O.sky);
  const sunS=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,(x)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fffdf0');g.addColorStop(.25,'#fff3c4');g.addColorStop(1,'rgba(255,240,200,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}),fog:false,depthWrite:false}));sunS.scale.set(220,220,1);O.sun=sunS;scene.add(sunS);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(128,128,(x)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,244,214,.55)');g.addColorStop(.35,'rgba(255,236,200,.18)');g.addColorStop(1,'rgba(255,230,190,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}),fog:false,depthWrite:false,blending:THREE.AdditiveBlending}));halo.scale.set(900,900,1);O.halo=halo;scene.add(halo);
  O.sunDir=new THREE.Vector3(.55,.62,.4).normalize();
  /* clouds */
  const cloudG=new THREE.SphereGeometry(1,10,8);O.clouds=new THREE.InstancedMesh(cloudG,new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#9aa8b5',fog:false}),90);
  for(let i=0;i<90;i++){const c=i/5|0,j=i%5;const cx=hash2(c,1)*900-250,cz=hash2(c,2)*900-250;tmpO.position.set(cx+j*14-28,190+hash2(c,3)*40+(j%2)*4,cz+(j%3)*9);tmpO.scale.set(18+hash2(i,4)*14,7+hash2(i,5)*4,12+hash2(i,6)*8);tmpO.rotation.set(0,0,0);tmpO.updateMatrix();O.clouds.setMatrixAt(i,tmpO.matrix)}
  scene.add(O.clouds);
  /* light */
  scene.add(new THREE.HemisphereLight('#d6e8ff','#6b7a4a',.62));scene.add(new THREE.AmbientLight('#fff4e6',.08));
  const sun=new THREE.DirectionalLight('#fff0d4',1.22);sun.position.set(60,120,40);O.sunL=sun;scene.add(sun);scene.add(sun.target);
  if(hi){sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-60;sc.right=60;sc.top=60;sc.bottom=-60;sc.near=1;sc.far=420;sun.shadow.bias=-.0006;sun.shadow.normalBias=.03}
  /* ground with sunken water */
  if(!GROUND_C)GROUND_C=groundTexture();
  const gt=new THREE.CanvasTexture(GROUND_C);gt.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const gg=new THREE.PlaneGeometry(WS,WS,160,160);gg.rotateX(-Math.PI/2);gg.translate(WS/2,0,WS/2);
  const gp=gg.attributes.position;for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getZ(i);if(groundAt(x,z)===0)gp.setY(i,-.9)}gg.computeVertexNormals();
  const ground=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({map:gt}));ground.receiveShadow=hi;scene.add(ground);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.MeshPhongMaterial({color:'#2d7fa8',transparent:true,opacity:.82,shininess:90,specular:'#cfe9ff'}));water.rotation.x=-Math.PI/2;water.position.set(WS/2,-.18,WS/2);scene.add(water);O.water=water;
  const seabed=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),LM('#1d5f7f'));seabed.rotation.x=-Math.PI/2;seabed.position.set(WS/2,-1.2,WS/2);scene.add(seabed);
  /* distant islands */
  const mtn=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7),new THREE.MeshLambertMaterial({color:'#6f8f74',flatShading:true}),40);
  for(let i=0;i<40;i++){const a=i/40*6.283+hash2(i,9)*.1,d=700+hash2(i,8)*250;tmpO.position.set(WS/2+Math.cos(a)*d,-5,WS/2+Math.sin(a)*d);tmpO.scale.set(80+hash2(i,7)*90,50+hash2(i,6)*90,80+hash2(i,5)*90);tmpO.rotation.set(0,hash2(i,4)*3,0);tmpO.updateMatrix();mtn.setMatrixAt(i,tmpO.matrix)}
  scene.add(mtn);
  buildPieceMeshes(hi);
  /* house roofs */
  /* shingle texture: rows of tiles with light/dark variation (tinted by each roof colour) */
  const shT=canvasTex(256,256,(x)=>{x.fillStyle='#d8d8d8';x.fillRect(0,0,256,256);for(let r=0;r<16;r++){const off=(r%2)*8;for(let k=-1;k<17;k++){const v=200+Math.floor(Math.random()*55);x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(k*16+off+1,r*16+1,14,13);x.fillStyle='rgba(0,0,0,.28)';x.fillRect(k*16+off,r*16+13,16,3)}}},true);shT.repeat.set(5,5);
  const eaveG=new THREE.BoxGeometry(1,1,1);
  O.roofs=G.houses.filter(h=>!h.flat).map(h=>{
    const g=new THREE.ConeGeometry(.7072,1,4,1);g.rotateY(Math.PI/4);g.translate(0,.5,0);
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:h.roof,map:shT,flatShading:true}));m.scale.set(h.w+1.4,h.tower?4:2.8,h.h+1.4);m.position.set(h.x+h.w/2,h.top+.12,h.y+h.h/2);m.castShadow=hi;m.receiveShadow=hi;scene.add(m);
    const grp=new THREE.Group();
    const eave=new THREE.Mesh(eaveG,LM(shade(h.roof,-.35)));eave.scale.set(h.w+1.5,.28,h.h+1.5);eave.position.set(h.x+h.w/2,h.top+.1,h.y+h.h/2);eave.castShadow=hi;grp.add(eave);
    if(!h.tower){const cx=h.x+h.w*.7,cz=h.y+h.h*.35;
      const ch=new THREE.Mesh(eaveG,LM('#8a5a48'));ch.scale.set(.9,2.6,.9);ch.position.set(cx,h.top+1.5,cz);ch.castShadow=hi;grp.add(ch);
      const cap=new THREE.Mesh(eaveG,LM('#4a4a4a'));cap.scale.set(1.15,.18,1.15);cap.position.set(cx,h.top+2.85,cz);grp.add(cap)}
    scene.add(grp);
    return {h,m,ch:grp};
  });
  /* street lamps along the roads (decoration) */
  {const spots=[];for(const s of roads()){const dx=s[2]-s[0],dy=s[3]-s[1],L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;for(let t=12;t<L-6;t+=26){const side=(spots.length%2)?1:-1,x=s[0]+dx*t/L+nx*4.6*side,y=s[1]+dy*t/L+ny*4.6*side;
      if(groundAt(x,y)===0)continue;const cx=Math.floor(x/BT),cy=Math.floor(y/BT);if(colHas(cx,cy)||colHas(cx+1,cy)||colHas(cx,cy+1))continue;spots.push([x,y,Math.atan2(-ny*side,-nx*side)])}}
    if(spots.length){const lampG=boxGeo([[.16,5.2,.16,0,2.6,0,'#2f3238'],[.36,.3,.36,0,.15,0,'#2f3238'],[1.3,.1,.1,.6,5.15,0,'#2f3238'],[.5,.16,.34,1.2,5.05,0,'#2f3238']]);
      const lim=new THREE.InstancedMesh(lampG,new THREE.MeshLambertMaterial({vertexColors:true}),spots.length);
      const bulb=new THREE.InstancedMesh(new THREE.BoxGeometry(.4,.06,.26),new THREE.MeshBasicMaterial({color:'#fff1c4'}),spots.length);
      spots.forEach(([x,y,a],i)=>{tmpO.position.set(x,0,y);tmpO.rotation.set(0,-a,0);tmpO.scale.set(1,1,1);tmpO.updateMatrix();lim.setMatrixAt(i,tmpO.matrix);
        tmpO.position.set(x+Math.cos(a)*1.2,4.95,y+Math.sin(a)*1.2);tmpO.updateMatrix();bulb.setMatrixAt(i,tmpO.matrix)});
      lim.castShadow=hi;scene.add(lim);scene.add(bulb)}}
  buildProps(hi);
  buildChests();
  /* storm */
  O.storm=new THREE.Mesh(new THREE.CylinderGeometry(1,1,400,96,1,true),new THREE.MeshBasicMaterial({map:canvasTex(256,256,(x)=>{for(let i=0;i<256;i++){x.fillStyle=`rgba(${120+Math.random()*60},${40+Math.random()*40},${220+Math.random()*35},${.25+Math.random()*.25})`;x.fillRect(i,0,1,256)}for(let i=0;i<400;i++){x.fillStyle='rgba(255,255,255,.12)';x.fillRect(Math.random()*256,Math.random()*256,2,30)}},true),transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false,fog:false}));
  O.storm.material.map.repeat.set(8,1);O.storm.position.y=150;scene.add(O.storm);
  /* drop ship */
  const ship=new THREE.Group();
  const bal=new THREE.Mesh(new THREE.SphereGeometry(1,24,14),new THREE.MeshLambertMaterial({color:'#2a2a31'}));bal.scale.set(13,4.2,4.2);bal.position.y=5;ship.add(bal);
  const str=new THREE.Mesh(new THREE.SphereGeometry(1.01,24,14,0,6.3,1.25,.5),LM('#e5383b'));str.scale.set(13,4.2,4.2);str.position.y=5;ship.add(str);
  const hull=new THREE.Mesh(new THREE.BoxGeometry(9,2.4,3.6),LM('#1b1b20'));ship.add(hull);
  const win=new THREE.Mesh(new THREE.BoxGeometry(7,.6,3.7),new THREE.MeshBasicMaterial({color:'#ffd27a'}));win.position.y=.3;ship.add(win);
  for(const z of[-1,1]){const fin=new THREE.Mesh(new THREE.BoxGeometry(3.5,.3,3.5),LM('#a4161a'));fin.position.set(-12,5,z*3);ship.add(fin)}
  O.props2=[];for(const z of[-2.6,2.6]){const pr=new THREE.Mesh(new THREE.BoxGeometry(.2,3.4,.3),LM('#888888'));pr.position.set(-5.2,0,z);ship.add(pr);O.props2.push(pr)}
  scene.add(ship);O.ship=ship;
  /* tracers + effects */
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(800*6),3));
  O.tr=new THREE.LineSegments(tg,new THREE.LineBasicMaterial({color:'#fff3b8',transparent:true,opacity:.9}));O.tr.frustumCulled=false;scene.add(O.tr);
  O.glowT=canvasTex(64,64,(x)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
  O.ringT=canvasTex(128,128,(x)=>{const g=x.createRadialGradient(64,64,10,64,64,64);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)});
  /* build ghost + edit grid */
  O.ghostM=new THREE.MeshBasicMaterial({color:'#5fb3ff',transparent:true,opacity:.38,depthWrite:false});
  O.ghost={};for(const k of BUILD_KINDS){const m=new THREE.Mesh(PGEO[k==='wall'?'W':k==='floor'?'F':k==='ramp'?'R':'C'],O.ghostM);m.visible=false;scene.add(m);O.ghost[k]=m}
  O.edit=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.35,depthWrite:false}),9);O.edit.count=0;O.edit.frustumCulled=false;scene.add(O.edit);
  for(let i=0;i<9;i++)O.edit.setColorAt(i,tmpC.set('#ffffff'));
  /* characters */
  G.ents.forEach(e=>{e.mesh=makeCharacter(SK[e.skin]||SKINS[0],false);e.mesh.g.traverse(o=>{if(o.isMesh)o.castShadow=hi});scene.add(e.mesh.g)});
  for(const p of PC.values())G.dirty.add(p);
  G.fxBreak=p=>{const c=pieceCenter(p);G.fx.push({t:'debris',x:c.x,y:c.y,h:c.h,life:.6,max:.6,col:p.mat==='wood'?'#a8743f':p.mat==='brick'?'#a5543f':'#8c98a4'})};
  resize();
}
/* ----- building piece meshes ----- */
let PGEO=null;
function pieceGeos(){
  if(PGEO)return PGEO;
  const hyp=Math.hypot(BT,LH),ang=Math.atan2(LH,BT);
  const ramp=new THREE.BoxGeometry(hyp,FT,BT);ramp.translate(0,-FT/2,0);ramp.rotateZ(ang);ramp.translate(0,LH/2,0);
  const cone=new THREE.ConeGeometry(BT/Math.SQRT2,1.7,4,1);cone.rotateY(Math.PI/4);cone.translate(0,.85,0);
  return PGEO={W:new THREE.BoxGeometry(WT,LH,BT).translate(0,LH/2,0),w:new THREE.BoxGeometry(WT,LH/3,BT/3).translate(0,LH/6,0),
    F:new THREE.BoxGeometry(BT,FT,BT).translate(0,-FT/2+.03,0),f:new THREE.BoxGeometry(BT/3,FT,BT/3).translate(0,-FT/2+.03,0),R:ramp,C:cone};
}
/* merge coloured boxes into one geometry: [w,h,d,x,y,z,colour] */
function boxGeo(list){
  const pos=[],nor=[],col=[],c=new THREE.Color();
  for(const[w,h,d,x,y,z,cl]of list){const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z).toNonIndexed();c.set(cl||'#ffffff');
    const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(c.r,c.g,c.b)}g.dispose()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;
}
/* window frame + flower boxes, glass pane, door frame + step. Local: wall runs along z, x is through the wall. Origin = bottom centre of the opening. */
function decoGeos(){
  const w=BT/3,h=LH/3,T=WT+.12,trim='#f4f1ea',box='#7a4a2a',fl=['#e5383b','#ff8fb1','#ffd23f','#b45cff'];
  const frame=[[T,.1,w+.22,0,h+.05,0,trim],[T+.22,.1,w+.34,0,-.05,0,trim],[T,h,.1,0,h/2,w/2+.05,trim],[T,h,.1,0,h/2,-w/2-.05,trim],[.06,h,.06,0,h/2,0,trim],[.06,.06,w,0,h/2,0,trim]];
  for(const s of[-1,1]){frame.push([.26,.22,w*.9,s*(WT/2+.15),-.2,0,box]);for(let i=0;i<5;i++)frame.push([.14,.14,.14,s*(WT/2+.15),-.02+(i%2)*.05,-w*.36+i*w*.18,fl[(i+(s>0?1:0))%4]]);
    frame.push([.03,.06,w*.86,s*(WT/2+.15),-.08,0,'#3f7a2e'])}
  const door=[[T,.12,w+.3,0,2*h+.06,0,trim],[T,2*h,.12,0,h,w/2+.06,trim],[T,2*h,.12,0,h,-w/2-.06,trim],[1.3,.12,w+.5,0,.06,0,'#9a8f84'],[T+.1,.14,.5,0,2*h+.3,0,'#3a3a3a']];
  for(const s of[-1,1])door.push([.14,.2,.14,s*(WT/2+.12),2*h+.45,w/2+.35,'#ffe9a8']);
  return {K:boxGeo(frame),Q:boxGeo(door),G:new THREE.BoxGeometry(.04,h*.94,w*.94).translate(0,h/2,0)};
}
function buildPieceMeshes(hi){
  pieceGeos();O.pm={};
  {const dg=decoGeos();let nW=0,nD=0;for(const p of PC.values())if(p.map&&p.kind==='wall'){if(p.mask===16)nW++;else if(p.mask===18)nD++}
    const mk=(geo,mat,cap)=>{const im=new THREE.InstancedMesh(geo,mat,Math.max(1,cap));im.frustumCulled=false;im.castShadow=hi&&mat!==O.glassM;im.receiveShadow=hi;tmpO.position.set(0,-500,0);tmpO.scale.set(0,0,0);tmpO.updateMatrix();for(let i=0;i<cap;i++){im.setMatrixAt(i,tmpO.matrix);im.setColorAt(i,tmpC.set('#ffffff'))}scene.add(im);return {im,free:Array.from({length:cap},(_,i)=>cap-1-i)}};
    O.glassM=new THREE.MeshPhongMaterial({color:'#a8d8ff',specular:'#ffffff',shininess:120,transparent:true,opacity:.42,depthWrite:false});
    const trimM=new THREE.MeshLambertMaterial({vertexColors:true});
    O.deco={dK:mk(dg.K,trimM,nW+20),dG:mk(dg.G,O.glassM,nW+20),dQ:mk(dg.Q,trimM,nD+10)}}
  const count={};for(const p of PC.values()){const k=p.mat+(p.kind==='wall'?'W':p.kind==='floor'?'F':p.kind==='ramp'?'R':'C');count[k]=(count[k]||0)+1}
  for(const m of['wood','brick','metal']){
    const tex=matTex(m);const mat=new THREE.MeshLambertMaterial({map:tex});O.pm[m]={};
    for(const t of['W','w','F','f','R','C']){
      const cap=(t==='w'||t==='f')?9*300:(count[m+t]||0)+(t==='W'?700:t==='F'?500:t==='R'?400:250);
      const im=new THREE.InstancedMesh(PGEO[t],mat,cap);im.frustumCulled=false;im.castShadow=hi;im.receiveShadow=hi;
      tmpO.position.set(0,-500,0);tmpO.scale.set(0,0,0);tmpO.updateMatrix();
      for(let i=0;i<cap;i++){im.setMatrixAt(i,tmpO.matrix);im.setColorAt(i,tmpC.set('#ffffff'))}
      scene.add(im);O.pm[m][t]={im,free:Array.from({length:cap},(_,i)=>cap-1-i)};
    }
  }
}
const ROTY=[0,-Math.PI/2,Math.PI,Math.PI/2];
function syncPiece(p){
  if(p.inst){for(const[t,i]of p.inst){const P2=t[0]==='d'?O.deco[t]:O.pm[p.mat][t];tmpO.position.set(0,-500,0);tmpO.scale.set(0,0,0);tmpO.rotation.set(0,0,0);tmpO.updateMatrix();P2.im.setMatrixAt(i,tmpO.matrix);P2.im.instanceMatrix.needsUpdate=true;P2.free.push(i)}p.inst=null}
  if(p.dead)return;
  const list=[],g=p.grow,base=p.L*LH,col=p.col||'#ffffff';
  const put=(t,x,y,z,ry,sx,sy,sz)=>{const P2=t[0]==='d'?O.deco[t]:O.pm[p.mat][t],i=P2.free.pop();if(i===undefined)return;tmpO.position.set(x,y,z);tmpO.rotation.set(0,ry,0);tmpO.scale.set(sx,sy,sz);tmpO.updateMatrix();P2.im.setMatrixAt(i,tmpO.matrix);P2.im.setColorAt(i,tmpC.set(t[0]==='d'?'#ffffff':col));P2.im.instanceMatrix.needsUpdate=true;if(P2.im.instanceColor)P2.im.instanceColor.needsUpdate=true;list.push([t,i])};
  if(p.kind==='wall'){
    const ry=p.k===0?0:Math.PI/2;
    if(!p.mask)put('W',p.k===0?p.cx*BT:(p.cx+.5)*BT,base,p.k===0?(p.cy+.5)*BT:p.cy*BT,ry,1,g,1);
    else for(let b=0;b<9;b++){if(tileOpen(p,b))continue;const c=b%3,r=b/3|0,u=(c+.5)*BT/3,y=base+r*LH/3*g;put('w',p.k===0?p.cx*BT:p.cx*BT+u,y,p.k===0?p.cy*BT+u:p.cy*BT,ry,1,g,1)}
    /* map houses: glass windows with frames and flower boxes, framed doors with a step and lamps */
    if(p.map&&g>=1&&(p.mask===16||p.mask===18)){const u=BT/2,x=p.k===0?p.cx*BT:p.cx*BT+u,z=p.k===0?p.cy*BT+u:p.cy*BT;
      if(p.mask===16){put('dK',x,base+LH/3,z,ry,1,1,1);put('dG',x,base+LH/3,z,ry,1,1,1)}else put('dQ',x,base,z,ry,1,1,1)}
  }else if(p.kind==='floor'){
    if(!p.mask)put('F',(p.cx+.5)*BT,base,(p.cy+.5)*BT,0,g,1,g);
    else for(let b=0;b<9;b++){if(tileOpen(p,b))continue;const i=b%3,j=b/3|0;put('f',p.cx*BT+(i+.5)*BT/3,base,p.cy*BT+(j+.5)*BT/3,0,1,1,1)}
  }else if(p.kind==='ramp')put('R',(p.cx+.5)*BT,base,(p.cy+.5)*BT,ROTY[p.dir],1,g,1);
  else put('C',(p.cx+.5)*BT,base,(p.cy+.5)*BT,0,1,g,1);
  p.inst=list;
}
/* ----- props ----- */
function buildProps(hi){
  const P2=G.props,by=t=>P2.filter(p=>p.t===t);
  const pines=P2.filter(p=>p.t==='tree'&&p.kind==='pine'),rounds=P2.filter(p=>p.t==='tree'&&p.kind==='round'),rocks=by('rock'),crags=by('crag'),bushes=by('bush'),cars=by('car');
  O.pr={};
  const mk=(name,geo,mat,list,fn)=>{const im=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));list.forEach((p,i)=>{p.ii=p.ii||{};p.ii[name]=i;fn(p,i,im)});im.count=list.length;im.castShadow=hi;im.receiveShadow=false;if(im.instanceColor)im.instanceColor.needsUpdate=true;scene.add(im);O.pr[name]=im;return im};
  const setM=(im,i,x,y,z,ry,sx,sy,sz)=>{tmpO.position.set(x,y,z);tmpO.rotation.set(0,ry||0,0);tmpO.scale.set(sx,sy,sz);tmpO.updateMatrix();im.setMatrixAt(i,tmpO.matrix)};
  const flat=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
  const trunk=new THREE.CylinderGeometry(.2,.32,2.6,7).translate(0,1.3,0);
  mk('ptrunk',trunk,flat('#6b4a2e'),pines,(p,i,im)=>setM(im,i,p.x,0,p.y,0,p.s,p.s,p.s));
  [[2,3.4,2.6],[1.6,2.8,4.4],[1.1,2.2,6]].forEach(([r,h,y],k)=>mk('pl'+k,new THREE.ConeGeometry(r,h,8).translate(0,y,0),flat('#ffffff'),pines,(p,i,im)=>{setM(im,i,p.x,0,p.y,p.c*6,p.s,p.s,p.s);im.setColorAt(i,tmpC.set('#2f6b34').offsetHSL((p.c-.5)*.05,0,(p.c-.5)*.08+k*.03))}));
  mk('rtrunk',trunk,flat('#7a5a3a'),rounds,(p,i,im)=>setM(im,i,p.x,0,p.y,0,p.s,p.s,p.s));
  [[2.2,0,4.1,0],[1.6,1,5.2,.6],[1.5,-.9,4.8,-.5]].forEach(([r,ox,y,oz],k)=>mk('rl'+k,new THREE.IcosahedronGeometry(r,1).translate(ox,y,oz),flat('#ffffff'),rounds,(p,i,im)=>{setM(im,i,p.x,0,p.y,p.c*6,p.s,p.s,p.s);im.setColorAt(i,tmpC.set('#4f8f3a').offsetHSL((p.c-.5)*.08,0,(p.c-.5)*.1-k*.02))}));
  mk('rock',new THREE.DodecahedronGeometry(1,1),flat('#ffffff'),rocks,(p,i,im)=>{setM(im,i,p.x,.25*p.s,p.y,p.c*6,p.s*1.15,p.s*.85,p.s*1.05);im.setColorAt(i,tmpC.set('#8d877e').offsetHSL(0,0,(p.c-.5)*.12))});
  mk('crag',new THREE.DodecahedronGeometry(1,1),flat('#ffffff'),crags,(p,i,im)=>{setM(im,i,p.x,p.s*.9,p.y,p.c*6,p.s,p.s*2.3,p.s);im.setColorAt(i,tmpC.set('#7f776b').offsetHSL(0,0,(p.c-.5)*.12))});
  mk('bush',new THREE.IcosahedronGeometry(1,1),flat('#ffffff'),bushes,(p,i,im)=>{setM(im,i,p.x,.5*p.s,p.y,p.c*6,p.s*1.2,p.s*.8,p.s*1.2);im.setColorAt(i,tmpC.set('#3f7a36').offsetHSL(0,0,(p.c-.5)*.1))});
  mk('carB',new THREE.BoxGeometry(4.3,1,1.95).translate(0,.75,0),new THREE.MeshPhongMaterial({color:'#ffffff',shininess:60}),cars,(p,i,im)=>{setM(im,i,p.x,0,p.y,-p.a,1,1,1);im.setColorAt(i,tmpC.set(p.col))});
  mk('carT',new THREE.BoxGeometry(2.3,.8,1.8).translate(-.2,1.65,0),LM('#20262e'),cars,(p,i,im)=>setM(im,i,p.x,0,p.y,-p.a,1,1,1));
  const wh=new THREE.CylinderGeometry(.42,.42,.3,12).rotateX(Math.PI/2);const wheels=[];cars.forEach(c=>{for(const[ox,oz]of[[1.4,.95],[1.4,-.95],[-1.4,.95],[-1.4,-.95]])wheels.push({c,ox,oz})});
  const wim=new THREE.InstancedMesh(wh,LM('#151515'),Math.max(1,wheels.length));wheels.forEach((w,i)=>{const ca=Math.cos(-w.c.a),sa=Math.sin(-w.c.a);tmpO.position.set(w.c.x+w.ox*ca+w.oz*sa,.42,w.c.y-w.ox*sa+w.oz*ca);tmpO.rotation.set(0,-w.c.a,0);tmpO.scale.set(1,1,1);tmpO.updateMatrix();wim.setMatrixAt(i,tmpO.matrix)});scene.add(wim);O.wheels=wim;O.wheelList=wheels;
  /* grass tufts + flowers (decoration only) */
  const tufts=[],fl=[];for(let i=0;i<7000;i++){const x=rand(20,WS-20),y=rand(20,WS-20),g=groundAt(x,y);if(g!==2&&g!==6&&g!==5)continue;const cx=Math.floor(x/BT),cy=Math.floor(y/BT);if(colHas(cx,cy))continue;if(roads().some(s=>distSeg(x,y,s)<4))continue;(Math.random()<.85?tufts:fl).push([x,y,g])}
  const tg=new THREE.ConeGeometry(.12,.6,3).translate(0,.3,0);const tim=new THREE.InstancedMesh(tg,flat('#ffffff'),tufts.length||1);
  tufts.forEach(([x,y,g],i)=>{tmpO.position.set(x,0,y);tmpO.rotation.set(rand(-.3,.3),rand(0,6),rand(-.3,.3));const s=rand(.7,1.4);tmpO.scale.set(s,s,s);tmpO.updateMatrix();tim.setMatrixAt(i,tmpO.matrix);tim.setColorAt(i,tmpC.set(g===5?'#c9a646':g===6?'#3d7a2e':'#5c9a3c').offsetHSL(0,0,rand(-.06,.06)))});scene.add(tim);
  const fim=new THREE.InstancedMesh(new THREE.SphereGeometry(.1,6,4).translate(0,.25,0),new THREE.MeshLambertMaterial({color:'#ffffff'}),fl.length||1);
  fl.forEach(([x,y],i)=>{tmpO.position.set(x,0,y);tmpO.rotation.set(0,0,0);tmpO.scale.set(1,1,1);tmpO.updateMatrix();fim.setMatrixAt(i,tmpO.matrix);fim.setColorAt(i,tmpC.set(pick(['#ffffff','#ffe14d','#ff8fb1','#c9a0ff'])))});scene.add(fim);
}
function syncProps(){
  for(const p of G.props){
    if(!p.dirty&&!(p.shake>0))continue;
    const s=p.dead?0:p.s,j=p.shake>0?Math.sin(G.t*70)*.08:0;
    const put=(name,y,sx,sy,sz,ry)=>{const im=O.pr[name];if(!im||!p.ii||p.ii[name]===undefined)return;tmpO.position.set(p.x+j,y,p.y);tmpO.rotation.set(0,ry||0,0);tmpO.scale.set(sx,sy,sz);tmpO.updateMatrix();im.setMatrixAt(p.ii[name],tmpO.matrix);im.instanceMatrix.needsUpdate=true};
    if(p.t==='tree'){const nm=p.kind==='pine'?['ptrunk','pl0','pl1','pl2']:['rtrunk','rl0','rl1','rl2'];nm.forEach((n,k)=>put(n,0,s,s,s,k?p.c*6:0))}
    else if(p.t==='rock')put('rock',.25*s,s*1.15,s*.85,s*1.05,p.c*6);
    else if(p.t==='bush')put('bush',.5*s,s*1.2,s*.8,s*1.2,p.c*6);
    else if(p.t==='car'){put('carB',0,s,s,s,-p.a);put('carT',0,s,s,s,-p.a);if(p.dead)O.wheelList.forEach((w,i)=>{if(w.c===p){tmpO.position.set(0,-50,0);tmpO.scale.set(0,0,0);tmpO.updateMatrix();O.wheels.setMatrixAt(i,tmpO.matrix);O.wheels.instanceMatrix.needsUpdate=true}})}
    if(p.dead)p.dirty=false;
  }
}
/* ----- chests ----- */
function buildChests(){
  const base=new THREE.BoxGeometry(1.1,.5,.7).translate(0,.25,0),lid=new THREE.CylinderGeometry(.35,.35,1.1,12,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2),trim=new THREE.BoxGeometry(1.14,.08,.74);
  for(const c of G.chests){
    const g=new THREE.Group(),wood=LM(c.rare?'#c99a1e':'#8a5a2b',{emissive:c.rare?'#4a3500':'#1a0e05'}),gold=LM(c.rare?'#fff0b0':'#e0b84a',{emissive:'#5a4000'});
    g.add(new THREE.Mesh(base,wood));const tr=new THREE.Mesh(trim,gold);tr.position.y=.48;g.add(tr);
    const lg=new THREE.Group();lg.position.set(0,.5,-.35);g.add(lg);const l=new THREE.Mesh(lid,wood);l.position.z=.35;lg.add(l);const lock=new THREE.Mesh(new THREE.BoxGeometry(.04,.16,.12),gold);lock.position.set(0,0,.72);lock.rotation.y=Math.PI/2;lg.add(lock);
    lock.position.set(.0,-.02,.7);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:O.glowT,color:c.rare?'#ffd36b':'#ffe9a8',transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(3,3,1);glow.position.y=.6;g.add(glow);
    g.position.set(c.x,c.h,c.y);g.rotation.y=hash2(c.x|0,c.y|0)*6.28;g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);c.mesh=g;c.lid=lg;c.glow=glow;
  }
}
/* ----- item models (in hand and on the floor) ----- */
function gunModel(it){
  const g=new THREE.Group(),add=(geo,c,x,y,z,o)=>{const m=new THREE.Mesh(geo,LM(c,o));m.position.set(x||0,y||0,z||0);g.add(m);return m};
  const B=(a,b,c)=>new THREE.BoxGeometry(a,b,c),rc=it&&it.k==='w'?RC[it.rar]:'#888888',dark='#2a2b30',mid='#4a4c54';
  if(!it){add(B(.85,.06,.06),'#8a6a46',.3);add(B(.08,.1,.55),'#c9ccd3',.72);add(B(.12,.12,.12),'#e5383b',.72);return g}
  if(it.k==='m'){add(B(.5,.3,.5),it.id==='wood'?'#a8743f':it.id==='brick'?'#a5543f':'#8c98a4',0,.15);return g}
  if(it.k==='h'){const id=it.id,h=HEAL[id];
    if(id==='bandage'){add(new THREE.CylinderGeometry(.13,.13,.18,12).rotateX(Math.PI/2),'#f2f0ee',0,.13);add(new THREE.CylinderGeometry(.05,.05,.19,8).rotateX(Math.PI/2),'#d0c8c0',0,.13)}
    else if(id==='med'){add(B(.42,.3,.16),'#f2f0ee',0,.15);add(B(.06,.18,.17),'#e5383b',0,.15);add(B(.18,.06,.17),'#e5383b',0,.15);add(B(.16,.04,.06),dark,0,.32)}
    else if(id==='tank'){add(new THREE.CylinderGeometry(.18,.18,.5,14),'#e0a43a',0,.25,0,{emissive:'#3a2000'});add(new THREE.CylinderGeometry(.08,.08,.1,10),'#dddddd',0,.55);add(B(.37,.1,.37),'#3fbf5a',0,.3)}
    else{const col=h.sh?'#3d8bff':id==='soda'?'#b45cff':id==='tonic'?'#f2a531':'#3fbf5a';const big=id==='can'?1.3:1;add(new THREE.CylinderGeometry(.09*big,.11*big,.3*big,12),col,0,.15*big,0,{emissive:shade(col,-.6)});add(new THREE.CylinderGeometry(.04,.04,.08,8),'#dddddd',0,.33*big)}
    return g}
  const w=W[it.id],c=w.cls;
  if(c==='shotgun'){add(B(.95,.09,.09),dark,.42,.03);add(B(.9,.06,.06),mid,.42,-.05);add(B(.22,.1,.1),rc,.2,-.06);add(B(.32,.14,.1),'#7a5a3a',-.16,-.02);add(B(.08,.16,.07),'#7a5a3a',.0,-.12)}
  else if(c==='rifle'){add(B(.6,.12,.09),dark,.25);add(B(.45,.05,.05),mid,.75,.02);add(B(.26,.12,.1),rc,.1,-.01);add(B(.07,.22,.06),dark,.22,-.15);add(B(.22,.14,.08),dark,-.18,-.03);add(B(.07,.14,.06),dark,.03,-.13);if(it.id==='reddot'){add(B(.22,.07,.07),'#111111',.2,.11);add(B(.02,.04,.04),'#ff3b3f',.31,.11,0,{emissive:'#ff3b3f'})}}
  else if(c==='smg'){add(B(.5,.13,.09),dark,.18);add(B(.22,.05,.05),mid,.5,.02);add(B(.2,.12,.1),rc,.08,-.01);add(B(.06,.24,.06),mid,.14,-.17);add(B(.06,.14,.06),dark,-.02,-.12)}
  else if(c==='minigun'){for(let k=0;k<6;k++){const a=k/6*6.28;add(new THREE.CylinderGeometry(.03,.03,1.1,6).rotateZ(Math.PI/2),'#5a5a5f',.55,Math.cos(a)*.08,Math.sin(a)*.08)}add(B(.4,.28,.24),rc,0);add(B(.2,.2,.2),dark,-.25)}
  else if(c==='rocket'){add(new THREE.CylinderGeometry(.13,.13,1.35,14).rotateZ(Math.PI/2),'#55663f',.3,.08);add(new THREE.CylinderGeometry(.16,.13,.2,14).rotateZ(Math.PI/2),dark,.95,.08);add(B(.22,.1,.28),rc,.15,-.08);add(B(.06,.18,.06),dark,.1,-.14)}
  else if(c==='blade'){add(B(1.1,.05,.12),'#e8eef3',.6,0,0,{emissive:'#334455'});add(B(.06,.08,.26),rc,.05);add(B(.26,.06,.07),'#222222',-.1);add(B(1,.012,.02),rc,.6,0,.07,{emissive:rc})}
  return g;
}
/* ----- per-frame ----- */
function syncDrops(dt){
  for(const d of G.drops){
    if(d.rebuild&&d.mesh){G.scene.remove(d.mesh);d.mesh=null;d.rebuild=false}
    if(!d.mesh){
      const rc=d.it.k==='m'?'#c9ccd3':RC[itemRar(d.it)];
      const g=new THREE.Group(),model=gunModel(d.it);model.scale.setScalar(d.it.k==='w'?1.15:1.6);
      const holder=new THREE.Group();holder.add(model);holder.position.y=.55;g.add(holder);
      const ring=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.2),new THREE.MeshBasicMaterial({map:O.ringT,color:rc,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;g.add(ring);
      if(d.it.k!=='m'&&RAR.indexOf(itemRar(d.it))>=2){const beam=new THREE.Mesh(new THREE.CylinderGeometry(.06,.25,5,8,1,true),new THREE.MeshBasicMaterial({color:rc,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));beam.position.y=2.5;g.add(beam)}
      const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:O.glowT,color:rc,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));sp.scale.set(1.6,1.6,1);sp.position.y=.6;g.add(sp);
      G.scene.add(g);d.mesh=g;d.holder=holder;
    }
    const pop=d.pop!==undefined?Math.min(1,d.pop/.4):1;
    d.mesh.position.set(d.x,(d.h||0)+(1-pop)*1.2,d.y);
    d.holder.rotation.y+=dt*1.6;d.holder.position.y=.55+Math.sin(G.t*2.5+d.x)*.08;
  }
}
function ensureGlider(e){
  const m=e.mesh;if(m.gliderId===e.glider)return;m.gliderId=e.glider;
  while(m.glider.children.length)m.glider.remove(m.glider.children[0]);
  m.glider.add(makeGlider(GL[e.glider]||GLIDERS[0],false));
}
function setGun(m,it){
  const id=!it?'pick':it.k+it.id+(it.rar||'');if(m.gunId===id)return;m.gunId=id;
  while(m.gun.children.length)m.gun.remove(m.gun.children[0]);
  m.gun.add(gunModel(it));
}
let FLASH=null;
function renderGame(dt){
  const me=G.me;
  for(const p of G.dirty)syncPiece(p);G.dirty.clear();
  syncProps();syncDrops(dt);
  const b=G.bus;O.ship.visible=b.d<b.len;O.ship.position.set(b.x,SHIP_H+6,b.y);O.ship.rotation.y=-Math.atan2(b.dy,b.dx);O.props2.forEach(p=>p.rotation.x+=dt*30);
  /* characters */
  for(const e of G.ents){
    const m=e.mesh;if(!m)continue;
    const far=Math.hypot(e.x-G.cam.x,e.y-G.cam.y)>200;
    m.g.visible=e.alive&&!e.inBus&&!far&&!(e===me&&G.scope);
    if(!m.g.visible)continue;
    m.g.position.set(e.x,e.h,e.y);m.g.rotation.y=-e.a;
    m.glider.visible=e.sky&&e.glide;if(m.glider.visible)ensureGlider(e);
    const it=cur(e);setGun(m,it);m.gun.visible=!e.sky&&!e.emote;
    const aim=e===me?Math.asin(clamp(G.cam.dz,-1,1)):0;
    const mode=e.emote?'emote':e.sky?(e.glide?'glide':'sky'):e.useT>0?'heal':e.swingT>0||!it||it.k==='w'&&W[it.id].melee?'melee':it.k==='w'?'gun':'idle';
    poseChar(m,{t:G.t,walk:e.walk,moving:e.moving&&e.onG,aim,mode,swing:Math.max(0,e.swingT),emote:e.emote,et:e.emT});
    if(e.mesh.flash>0)e.mesh.flash-=dt;
  }
  /* storm */
  const s=G.storm;O.storm.scale.set(Math.max(.1,s.r),1,Math.max(.1,s.r));O.storm.position.x=s.cx;O.storm.position.z=s.cy;O.storm.material.map.offset.x+=dt*.02;
  /* chests */
  for(const c of G.chests){if(c.open&&c.anim<1){c.anim=Math.min(1,c.anim+dt*4);c.lid.rotation.x=-c.anim*1.9;c.glow.material.opacity=.55*(1-c.anim)}else if(!c.open)c.glow.material.opacity=.4+Math.sin(G.t*4+c.x)*.15}
  /* build ghost */
  for(const k in O.ghost)O.ghost[k].visible=false;
  if(G.build&&me.alive&&!me.sky&&!me.inBus){const t=buildTarget(me,G.build);if(t){const gm=O.ghost[G.build];gm.visible=true;
    const base=t.L*LH;if(t.kind==='wall'){gm.position.set(t.k===0?t.cx*BT:(t.cx+.5)*BT,base,t.k===0?(t.cy+.5)*BT:t.cy*BT);gm.rotation.set(0,t.k===0?0:Math.PI/2,0)}
    else{gm.position.set((t.cx+.5)*BT,base,(t.cy+.5)*BT);gm.rotation.set(0,t.kind==='ramp'?ROTY[t.dir]:0,0)}
    const enough=['wood','brick','metal'].some(m=>me.mats[m]>=10);O.ghostM.color.set(t.taken?'#888888':enough?'#5fb3ff':'#ff5a5a')}}
  /* edit grid */
  O.edit.count=0;
  if(G.edit&&!G.edit.p.dead){const p=G.edit.p,t=editTarget(),hov=t&&t.p===p?tileAt(p,t.pt.x,t.pt.y,t.pt.z):-1;let n=0;
    if(p.kind==='wall'||p.kind==='floor')for(let bb=0;bb<9;bb++){const c=bb%3,r=bb/3|0,sel=G.edit.sel.has(bb),open=tileOpen(p,bb);
      if(p.kind==='wall'){const u=(c+.5)*BT/3,y=p.L*LH+(r+.5)*LH/3;tmpO.position.set(p.k===0?p.cx*BT:p.cx*BT+u,y,p.k===0?p.cy*BT+u:p.cy*BT);tmpO.rotation.set(0,p.k===0?0:Math.PI/2,0);tmpO.scale.set(WT+.08,LH/3-.08,BT/3-.08)}
      else{tmpO.position.set(p.cx*BT+(c+.5)*BT/3,p.L*LH+.04,p.cy*BT+(r+.5)*BT/3);tmpO.rotation.set(0,0,0);tmpO.scale.set(BT/3-.08,FT+.06,BT/3-.08)}
      tmpO.updateMatrix();O.edit.setMatrixAt(n,tmpO.matrix);O.edit.setColorAt(n,tmpC.set(sel?'#3d8bff':bb===hov?'#ffd23f':open?'#ff7070':'#ffffff'));n++}
    else{const c=pieceCenter(p);tmpO.position.set(c.x,c.h,c.y);tmpO.rotation.set(0,0,0);tmpO.scale.set(BT,.2,BT);tmpO.updateMatrix();O.edit.setMatrixAt(0,tmpO.matrix);O.edit.setColorAt(0,tmpC.set('#ffd23f'));n=1}
    O.edit.count=n;O.edit.instanceMatrix.needsUpdate=true;O.edit.instanceColor.needsUpdate=true}
  /* roofs: hide when you're inside that house, or its roof was broken */
  for(const r of O.roofs){const h=r.h,inside=me.x>h.x&&me.x<h.x+h.w&&me.y>h.y&&me.y<h.y+h.h&&me.h<h.top-.5;r.m.visible=!inside&&!h.broken;r.ch.visible=r.m.visible}
  /* tracers */
  const pa=O.tr.geometry.attributes.position.array;let n=0;
  for(let i=G.tracers.length-1;i>=0;i--){const t=G.tracers[i];t.life-=dt;if(t.life<=0||n>=790){G.tracers.splice(i,1);continue}const o=n*6;pa[o]=t.x1;pa[o+1]=t.h1;pa[o+2]=t.y1;pa[o+3]=t.x2;pa[o+4]=t.h2;pa[o+5]=t.y2;n++}
  O.tr.geometry.setDrawRange(0,n*2);O.tr.geometry.attributes.position.needsUpdate=true;
  /* effects */
  for(let i=G.fx.length-1;i>=0;i--){const f=G.fx[i];f.life-=dt;
    if(!f.mesh){const col=f.t==='boom'?'#ff9a3d':f.t==='heal'?'#5fe07a':f.t==='spark'?'#ffe9a8':f.t==='smoke'?'#bbbbbb':f.t==='debris'?f.col:f.t==='poof'?'#ffffff':'#ffffff';
      f.mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:O.glowT,color:col,transparent:true,depthWrite:false,blending:f.t==='smoke'||f.t==='debris'?THREE.NormalBlending:THREE.AdditiveBlending}));f.mesh.position.set(f.x,f.h,f.y);G.scene.add(f.mesh)}
    const k=1-f.life/f.max,sz=f.t==='boom'?f.r*2.4*(.3+k):f.t==='heal'?9*(.3+k*.7):f.t==='spark'?.7+k*.6:f.t==='smoke'?.8+k*1.5:f.t==='debris'?2.5+k*2:f.t==='poof'?1.5+k*3:1+k*2;
    f.mesh.scale.set(sz,sz,1);f.mesh.material.opacity=(f.t==='smoke'?.4:.9)*(1-k);
    if(f.life<=0){G.scene.remove(f.mesh);f.mesh.material.dispose();G.fx.splice(i,1)}}
  for(const p of G.proj){if(!p.mesh){p.mesh=p.t==='rocket'?new THREE.Mesh(new THREE.CylinderGeometry(.08,.12,.6,8).rotateZ(Math.PI/2),LM('#555555',{emissive:'#ff6a00'})):gunModel({k:'h',id:'flask'});G.scene.add(p.mesh)}p.mesh.position.set(p.x,p.h,p.y);if(p.t==='rocket')p.mesh.rotation.y=-Math.atan2(p.vy,p.vx)}
  /* camera */
  updateCam(dt);updateFlare(dt);
  {const d=O.sunDir,fx=G.cam.x+(G.cam.dx||0)*25,fy=G.cam.y+(G.cam.dy||0)*25;O.sunL.position.set(fx+d.x*200,d.y*200,fy+d.z*200);O.sunL.target.position.set(fx,0,fy);O.sun.position.set(G.cam.x+d.x*1100,d.y*1100,G.cam.y+d.z*1100);O.halo.position.copy(O.sun.position)}O.sky.position.set(G.cam.x,0,G.cam.y);
  const os=outsideStorm(me);scene.fog.color.set(os?'#6a3a9a':'#a9cbe8');scene.fog.near=os?20:90;scene.fog.far=os?160:420;
  /* sound beds */
  if(AU.ctx){EAR.x=G.cam.x;EAR.y=G.cam.y;EAR.h=G.cam.z;EAR.yaw=G.yaw;
    LOOP.set('ship',me.inBus?.25:0);LOOP.set('wind',me.sky?(me.glide?.18:.45):0);
    const ds=Math.hypot(me.x-s.cx,me.y-s.cy)-s.r;LOOP.set('storm',me.alive&&!me.inBus?(ds>0?.6:clamp(1+ds/25,0,1)*.3):0);
    let cd=99;for(const c of G.chests)if(!c.open){const d=Math.hypot(c.x-me.x,c.y-me.y,c.h-me.h);if(d<cd)cd=d}LOOP.set('chest',me.alive&&cd<14?(1-cd/14)*.09:0)}
  renderer.render(scene,cam);
}
/* sun glare + lens flare: bright when you look toward the sun, fades when something blocks it */
let flareVis=0,flareN=0,flareOcc=false;
function updateFlare(dt){
  const el=$('#flare');if(!el||!O.sun)return;
  const d=O.sunDir,vd=cam.getWorldDirection(tmpV3),dot=Math.max(0,vd.x*d.x+vd.y*d.y+vd.z*d.z);
  const v=O.sun.position.clone().project(cam),front=v.z<1&&Math.abs(v.x)<1.6&&Math.abs(v.y)<1.6;
  if(++flareN%5===0&&front&&G.cam){const h=rayWorld(G.cam.x,G.cam.y,G.cam.z,d.x,d.z,d.y,260,{ents:false});flareOcc=!!h.kind}
  const tgt=front&&!flareOcc&&!G.scope?Math.pow(dot,5):0;flareVis=lerp(flareVis,tgt,Math.min(1,dt*(tgt>flareVis?6:10)));
  if(flareVis<.01){el.style.opacity=0;return}
  const W=innerWidth,H=innerHeight,sx=(v.x+1)/2*W,sy=(1-v.y)/2*H,cx=W/2,cy=H/2;
  el.style.opacity=flareVis.toFixed(3);el.style.setProperty('--x',sx+'px');el.style.setProperty('--y',sy+'px');
  const gs=el.querySelectorAll('.fg');const ks=[0,.55,.95,1.35,1.75];gs.forEach((g,i)=>{g.style.left=(sx+(cx-sx)*ks[i]*2)+'px';g.style.top=(sy+(cy-sy)*ks[i]*2)+'px'});
}
const tmpV3=new THREE.Vector3();
/* ================= victory: cinematic camera, trophy + dance, fireworks, light beam, confetti ================= */
function startVictory(){
  const me=G.me;G.vic={t:0,fw:[],next:.15,face:me.a,beat:0,k:0};G.build=null;G.edit=null;G.scope=false;ml=mr=false;
  me.emote='trophy';me.emT=0;
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(1.1,2.6,80,24,1,true),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  beam.position.set(me.x,me.h+40,me.y);G.scene.add(beam);G.vic.beam=beam;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.6,2.4,40),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.set(me.x,me.h+.05,me.y);G.scene.add(ring);G.vic.ring=ring;
  $('#game').classList.add('vic');$('#vicSub').textContent=me.kills===1?'Last one standing · 1 elimination':'Last one standing · '+me.kills+' eliminations';
  const o=$('#vicO');o.hidden=true;void o.offsetWidth;o.hidden=false;startConfetti();
  SFX.play((o2,t)=>{nz(o2,t,1.8,{type:'lowpass',f:800,f2:120,v:.6,a:.01});tn(o2,t,1.4,{f:55,f2:35,v:.7})});
}
function fwPop(x,y,h){
  SFX.play((o,t)=>{tn(o,t,.35,{f:200,f2:55,v:.5});nz(o,t,.12,{type:'bandpass',f:1200,v:.7});nz(o,t+.05,1.2,{type:'highpass',f:3000,f2:7000,v:.2,a:.08})},{x,y,h},400,1);
}
function spawnFirework(){
  const v=G.vic,me=G.me,a=v.face+.15+v.t*.32+Math.PI+rand(-.9,.9),d=rand(16,28);
  const cx=me.x+Math.cos(a)*d,cy=me.y+Math.sin(a)*d,ch=me.h+rand(7,15),n=110;
  const pos=new Float32Array(n*3),vel=[];
  for(let i=0;i<n;i++){const u=Math.random()*2-1,th=Math.random()*6.283,r=Math.sqrt(1-u*u),s=rand(9,13);vel.push(Math.cos(th)*r*s,u*s,Math.sin(th)*r*s);pos[i*3]=cx;pos[i*3+1]=ch;pos[i*3+2]=cy}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const m=new THREE.PointsMaterial({map:O.glowT,color:pick(['#ffd23f','#ff3b3f','#5aa8ff','#5fe07a','#ff6bd6','#ffffff','#b45cff']),size:1.3,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  const p=new THREE.Points(g,m);p.frustumCulled=false;G.scene.add(p);v.fw.push({p,vel,life:1.9});fwPop(cx,cy,ch);
}
function victoryCam(dt){
  const v=G.vic,me=G.me;v.t+=dt;
  /* trophy lift first, then dance with a beat */
  me.emT+=dt;if(me.emote==='trophy'&&me.emT>2.8){me.emote='groove';me.emT=0}if(!me.emote){me.emote='groove';me.emT=0}
  if(me.emote==='groove'){v.beat-=dt;if(v.beat<=0){v.beat+=.46;SFX.beat(null,v.k++)}}
  me.a=v.face;
  /* camera: starts close on the face, pulls back and circles */
  const e=Math.min(1,v.t/3),ease=1-Math.pow(1-e,3),r=lerp(2.1,6.2,ease),ang=v.face+.15+v.t*.32,hh=me.h+lerp(1.45,2.6,ease);
  const cx=me.x+Math.cos(ang)*r,cy=me.y+Math.sin(ang)*r,tx=me.x,ty=me.y,tz=me.h+lerp(1.5,2.6,ease);
  cam.position.set(cx,hh,cy);cam.lookAt(tx,tz,ty);
  const fovT=58;if(Math.abs(cam.fov-fovT)>.1){cam.fov=lerp(cam.fov,fovT,Math.min(1,dt*3));cam.updateProjectionMatrix()}
  const dx=tx-cx,dy=ty-cy,dz=tz-hh,l=Math.hypot(dx,dy,dz);G.cam={x:cx,y:cy,z:hh,dx:dx/l,dy:dy/l,dz:dz/l};G.camDist=r;
  /* beam + ground ring */
  const bo=Math.min(.14,v.t*.3)*(v.t>7?Math.max(0,1-(v.t-7)/2):1);v.beam.material.opacity=bo*(.85+Math.sin(v.t*6)*.15);v.beam.scale.set(1+Math.sin(v.t*3)*.08,1,1+Math.sin(v.t*3)*.08);
  v.ring.material.opacity=Math.min(.7,v.t)*(.6+Math.sin(v.t*5)*.4);const rs=1+(v.t*1.5%1)*.6;v.ring.scale.set(rs,rs,rs);
  /* fireworks */
  v.next-=dt;if(v.t<10&&v.next<=0){v.next=v.t<1.5?.18:rand(.3,.7);spawnFirework()}
  for(let i=v.fw.length-1;i>=0;i--){const f=v.fw[i];f.life-=dt;const a=f.p.geometry.attributes.position;
    for(let j=0;j<a.count;j++){f.vel[j*3+1]-=9*dt;f.vel[j*3]*=.985;f.vel[j*3+1]*=.985;f.vel[j*3+2]*=.985;a.array[j*3]+=f.vel[j*3]*dt;a.array[j*3+1]+=f.vel[j*3+1]*dt;a.array[j*3+2]+=f.vel[j*3+2]*dt}
    a.needsUpdate=true;f.p.material.opacity=Math.max(0,f.life/1.9);f.p.material.size=1.3*(.5+f.life/1.9*.5);
    if(f.life<=0){G.scene.remove(f.p);f.p.geometry.dispose();f.p.material.dispose();v.fw.splice(i,1)}}
}
let confRaf=0;
function startConfetti(){
  const c=$('#confetti'),x=c.getContext('2d');c.hidden=false;const W=c.width=innerWidth,H=c.height=innerHeight,ps=[],cols=['#ffd23f','#e5383b','#ffffff','#5aa8ff','#5fe07a','#ff6bd6','#f2a531'];let t0=performance.now(),last=t0;
  const add=n=>{for(let i=0;i<n;i++)ps.push({x:Math.random()*W,y:-20-Math.random()*H*.3,vx:rand(-60,60),vy:rand(120,260),r:Math.random()*6.28,vr:rand(-8,8),w:rand(6,12),h:rand(10,18),c:pick(cols),sw:rand(0,6.28)})};
  /* two side cannons, then a steady fall */
  for(let i=0;i<90;i++)ps.push({x:i%2?0:W,y:H*.75,vx:(i%2?1:-1)*rand(250,700),vy:-rand(500,950),r:0,vr:rand(-10,10),w:rand(6,12),h:rand(10,18),c:pick(cols),sw:0});
  cancelAnimationFrame(confRaf);
  const step=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;const el=(now-t0)/1000;
    if(!G||$('#game').hidden){c.hidden=true;x.clearRect(0,0,W,H);return}
    if(el<9)add(Math.random()<.6?2:1);
    x.clearRect(0,0,W,H);
    for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.vy+=380*dt;p.vy=Math.min(p.vy,260);p.vx*=.985;p.sw+=dt*4;p.x+=(p.vx+Math.sin(p.sw)*40)*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;
      if(p.y>H+30){ps.splice(i,1);continue}
      x.save();x.translate(p.x,p.y);x.rotate(p.r);x.scale(1,Math.cos(p.sw*1.3));x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()}
    if(ps.length||el<9)confRaf=requestAnimationFrame(step);else c.hidden=true};
  confRaf=requestAnimationFrame(step);
}
function updateCam(dt){
  if(G.vic){victoryCam(dt);return}
  const me=G.me,b=G.bus;
  G.scope=!!(mr&&curScope()&&live(me)&&!G.build&&!G.edit);
  const cw=live(me)&&cur(me),sgun=cw&&cw.k==='w'&&W[cw.id].cls==='shotgun';
  const fovT=G.scope?32:mr&&live(me)&&!G.build&&!G.edit?S().fov-(sgun?20:14):S().fov;
  if(Math.abs(cam.fov-fovT)>.1){cam.fov=lerp(cam.fov,fovT,Math.min(1,dt*14));cam.updateProjectionMatrix()}
  let fx,fy,fz,dist,sh,up;
  if(me.inBus&&me.alive){fx=b.x;fy=b.y;fz=SHIP_H+4;dist=40;sh=0;up=4}
  else{const t=me.alive?me:(G.spec&&G.spec.alive?G.spec:me);fx=t.x;fy=t.y;fz=t.h+1.62;
    dist=t.sky?8:G.scope?1.6:(mr&&!G.build&&!G.edit)?2.6:3.9;sh=t.sky?0:G.scope?.25:.62;up=t.sky?1.5:.28}
  if(G.kick>0){G.pitch-=G.kick*dt*20;G.kick=Math.max(0,G.kick-dt*.4)}
  const cp=Math.cos(G.pitch),sp=Math.sin(G.pitch),dx=Math.cos(G.yaw)*cp,dy=Math.sin(G.yaw)*cp,dz=-sp;
  const rx=-Math.sin(G.yaw),ry=Math.cos(G.yaw);
  const px=fx+rx*sh,py=fy+ry*sh,pz=fz+up;
  /* keep the camera out of walls */
  const hit=rayPieces(px,py,pz,-dx,-dy,-dz,dist+.3,false);if(hit)dist=Math.max(.4,hit.t-.3);
  let cx=px-dx*dist,cy=py-dy*dist,cz=pz-dz*dist;if(cz<.3&&!(me.inBus))cz=Math.max(cz,.3);
  G.camDist=dist;
  cam.position.set(cx,cz,cy);cam.lookAt(px+dx*30,pz+dz*30,py+dy*30);
  G.cam={x:cx,y:cy,z:cz,dx,dy,dz};
}
function resize(){if(!renderer)return;const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);if(cam){cam.aspect=w/h;cam.updateProjectionMatrix()}}
addEventListener('resize',resize);
const outsideStorm=e=>!e.inBus&&Math.hypot(e.x-G.storm.cx,e.y-G.storm.cy)>G.storm.r;

/* ================= HUD ================= */
let hudT=0,lastBar='';
function banner(t){G.center={txt:t,t:3}}
function addFeed(h){G.feed.unshift({h,t:6});G.feed=G.feed.slice(0,5)}
function hitMark(head){const h=$('#hitm');h.classList.toggle('head',!!head);h.classList.add('on');clearTimeout(h._t);h._t=setTimeout(()=>h.classList.remove('on'),110)}
function hud(dt){
  const me=G.me;
  $('#shB i').style.width=me.sh+'%';$('#shB span').textContent=Math.ceil(me.sh);
  $('#hpB i').style.width=me.hp+'%';$('#hpB span').textContent=Math.ceil(me.hp);
  $('#storm-vig').style.opacity=outsideStorm(me)&&me.alive?.75:0;
  $('#scopeO').hidden=!G.scope;$('#xh').hidden=G.scope||me.inBus;
  const it=cur(me);
  /* crosshair: lines for guns, a spread circle for shotguns, a dot for the pickaxe, red over an enemy */
  const xw=it&&it.k==='w'?W[it.id]:null,xh=$('#xh');
  let kind=G.build||G.edit?'build':!xw||xw.melee?'dot':xw.cls==='shotgun'?'ring':'cross',spr=0;
  if(xw&&!xw.melee)spr=(me.aiming&&xw.aspr!=null?xw.aspr:xw.spr)*(me.moving?1.35:1)*(me.onG?1:1.7)*(me.aiming&&xw.cls!=='shotgun'?.6:1);
  const px=spr/Math.tan(cam.fov*Math.PI/360)*innerHeight/2;
  xh.dataset.k=kind;xh.style.setProperty('--g',clamp(px+3,3,90)+'px');xh.style.setProperty('--r',clamp(px,10,140)+'px');
  G.xhT=(G.xhT||0)-1;if(G.xhT<=0&&me.alive&&!me.inBus){G.xhT=4;const c=G.cam,st=G.camDist*.85,h=rayWorld(c.x+c.dx*st,c.y+c.dy*st,c.z+c.dz*st,c.dx,c.dy,c.dz,xw&&!xw.melee?xw.range*1.3:4,{ignore:me});G.xhE=h.kind==='ent'}
  xh.classList.toggle('enemy',!!G.xhE);
  $('#adsO').hidden=!(me.aiming&&xw&&!xw.melee&&!G.scope&&me.alive);$('#adsO').classList.toggle('sg',!!(xw&&xw.cls==='shotgun'));
  $('#clickplay').hidden=locked||noLock||!$('#pause').hidden||!!G.over||!$('#mapo').hidden;
  /* damage direction */
  const dd=$('#dmgdir');if(G.dmgDir&&G.dmgDir.t>0){dd.hidden=false;dd.style.opacity=Math.min(1,G.dmgDir.t);dd.style.transform=`translate(-50%,-50%) rotate(${angD(G.yaw,G.dmgDir.a)}rad)`}else dd.hidden=true;
  const ub=$('#usebar');
  if(me.useT>0){ub.hidden=false;$('#useTxt').textContent=HEAL[cur(me).id].name+' '+me.useT.toFixed(1)+'s';$('#useI').style.width=(100*(1-me.useT/me.useMax))+'%'}
  else if(me.openT>0){ub.hidden=false;$('#useTxt').textContent='Opening';$('#useI').style.width=(me.openT/.35*100)+'%'}
  else if(me.reloadT>0&&it&&it.k==='w'){ub.hidden=false;$('#useTxt').textContent='Reloading';$('#useI').style.width=(100*(1-me.reloadT/(W[it.id].rel*RRL[it.rar])))+'%'}
  else ub.hidden=true;
  const c=$('#center'),B=S().binds;
  if(me.inBus&&me.alive&&TOUCH.on)c.innerHTML=`<b>Tap Jump to drop</b><small>${G.bus.d<25?'Get ready...':'Tap Map to pick where to land'}</small>`;
  else if(me.inBus&&me.alive)c.innerHTML=`<b>Press ${keyName(B.jump)} or click to jump</b><small>${G.bus.d<25?'Get ready...':'Open the map with '+keyName(B.map)+' to pick where to land'}</small>`;
  else if(me.sky)c.innerHTML=me.glide?'<small>Gliding · steer with '+keyName(B.up)+keyName(B.left)+keyName(B.down)+keyName(B.right)+'</small>':`<small>Skydiving · glider opens near the ground, or press ${keyName(B.jump)}</small>`;
  else if(G.edit)c.innerHTML=`<small>${G.edit.p.kind==='ramp'?'Click to turn the ramp':S().edit==='simple'?'Click a square to cut it out (bottom squares make a door)':'Click squares to pick them, then '+keyName(B.edit)+' to confirm'} · ${keyName(B.reload)} reset · ${keyName(B.edit)} done</small>`;
  else if(G.center.t>0){G.center.t-=dt;c.innerHTML=`<b>${esc(G.center.txt)}</b>`}
  else c.innerHTML='';
  const pr=$('#prompt'),grounded=!me.inBus&&!me.sky,ch=grounded&&nearChest(me,2.4),dr=!ch&&grounded&&nearDrop(me,2);
  if(ch){pr.hidden=false;pr.innerHTML=`<kbd>${keyName(B.use)}</kbd>Hold to open ${ch.rare?'<span style="color:var(--legendary)">rare chest</span>':'chest'}`}
  else if(dr&&dr.it.k!=='m'){pr.hidden=false;const ri2=itemRar(dr.it);pr.innerHTML=`<div class="icard" style="--rc:${RC[ri2]}">${itemIcon(dr.it)}<div><b>${esc(itemName(dr.it))}${dr.it.k==='h'&&dr.it.n>1?' x'+dr.it.n:''}</b><span>${RNAME[ri2]}${dr.it.k==='w'?' · '+W[dr.it.id].cls:''}</span></div></div><kbd>${keyName(B.use)}</kbd>${hasRoom(me,dr.it)?'Pick up':'Swap'}`}
  else pr.hidden=true;
  const sig=me.sel+'|'+me.inv.map(i=>i?i.id+i.rar+(i.n||'')+(i.pool!==undefined?Math.ceil(i.pool):''):'-').join(',')+'|'+G.build;
  if(sig!==lastBar){lastBar=sig;$('#bar').innerHTML=[0,1,2,3,4,5].map(i=>{const x=i?me.inv[i]:null;if(i&&!x)return `<div class="slot${me.sel===i&&!G.build?' on':''}"><span class="n">${i}</span></div>`;const rc=RC[itemRar(x)];return `<div class="slot${me.sel===i&&!G.build?' on':''}" style="--rc:${rc}"><span class="n">${i||keyName(B.pickaxe)}</span>${itemIcon(x)}${x&&x.k==='h'?`<span class="c">${x.id==='tank'?Math.ceil(x.pool):x.n}</span>`:''}</div>`}).join('')}
  $('#ammo').innerHTML=G.build?'':it&&it.k==='w'&&!W[it.id].melee?`<b>${it.ammo}</b><span>/${W[it.id].mag}</span><em style="color:${RC[it.rar]}">${W[it.id].name}</em>`:it&&it.k==='w'?`<em style="color:${RC[it.rar]}">${W[it.id].name}</em><span>dashes ${me.dash}</span>`:it?`<em>${HEAL[it.id].name}</em>`:'';
  $('#builds').innerHTML=BUILD_KINDS.map(k=>`<div class="${G.build===k?'on':''}"><svg viewBox="0 0 46 30">${ICON[k]}</svg><kbd>${keyName(B[k])}</kbd></div>`).join('');
  $('#mats').innerHTML=['wood','brick','metal'].map(m=>`<div class="${me.mat===m?'on':''}"><span class="sw sw-${m}"></span><b>${Math.floor(me.mats[m])}</b></div>`).join('')+`<small>${keyName(B.mat)} swap</small>`;
  hudT-=dt;if(hudT<=0){hudT=.15;
    $('#aliveN').textContent=G.alive;$('#killN').textContent=me.kills;
    const s=G.storm,mm=Math.floor(Math.max(0,s.t)/60),ss=String(Math.floor(Math.max(0,s.t)%60)).padStart(2,'0');
    $('#stormT').innerHTML=s.state==='wait'?`Storm closes in <b>${mm}:${ss}</b>`:s.state==='shrink'?`<b style="color:#c58bff">Storm closing ${mm}:${ss}</b>`:'Final circle';
    G.feed.forEach(f=>f.t-=.15);G.feed=G.feed.filter(f=>f.t>0);$('#feed').innerHTML=G.feed.map(f=>`<div>${f.h}</div>`).join('');
    drawMap($('#mini'),false);
    $('#modeTag').textContent=G.edit?'Editing':G.build?'Building: '+G.build+' · '+me.mat:'';$('#modeTag').hidden=!G.edit&&!G.build;
    const dirs=['E','SE','S','SW','W','NW','N','NE'];const deg=((G.yaw*180/Math.PI)%360+360)%360;$('#compass').textContent=dirs[Math.round(deg/45)%8]+' '+Math.round((deg+90)%360)+'°';
  }
  const box=$('#nums');let h='';
  for(let i=G.nums.length-1;i>=0;i--){const n=G.nums[i];n.t-=dt;n.h+=dt*1.4;if(n.t<=0){G.nums.splice(i,1);continue}V3.set(n.x,n.h,n.y).project(cam);if(V3.z>1)continue;h+=`<div class="dmg${n.big?' big':''}" style="left:${(V3.x+1)/2*innerWidth}px;top:${(1-V3.y)/2*innerHeight}px;color:${n.c};opacity:${Math.min(1,n.t*2)}">${n.v}</div>`}
  box.innerHTML=h;
}
function drawMap(c,big){
  const x=c.getContext('2d'),S2=c.width,k=S2/WS,me=G.me;
  if(big)x.drawImage(GROUND_C,0,0,S2,S2);
  else{const zoom=3,vw=WS/zoom,cx=clamp(me.x,vw/2,WS-vw/2),cy=clamp(me.y,vw/2,WS-vw/2),gk=2048/WS;x.drawImage(GROUND_C,(cx-vw/2)*gk,(cy-vw/2)*gk,vw*gk,vw*gk,0,0,S2,S2);x.save();x.scale(zoom,zoom);x.translate(-(cx-vw/2)*k,-(cy-vw/2)*k)}
  for(const h of G.houses){x.fillStyle=h.roof||'#555';x.fillRect(h.x*k,h.y*k,h.w*k,h.h*k)}
  const s=G.storm;
  x.save();x.beginPath();x.rect(-10,-10,S2*4,S2*4);x.arc(s.cx*k,s.cy*k,Math.max(0,s.r)*k,0,7,true);x.fillStyle='#7a2bd660';x.fill('evenodd');x.restore();
  x.strokeStyle='#fff';x.lineWidth=big?2:1;x.beginPath();x.arc(s.tx*k,s.ty*k,s.tr*k,0,7);x.stroke();
  if(G.bus.d<G.bus.len){x.strokeStyle='#e5383b';x.lineWidth=big?3:1.5;x.setLineDash([6,5]);x.beginPath();x.moveTo(G.bus.sx*k,G.bus.sy*k);x.lineTo((G.bus.sx+G.bus.dx*G.bus.len)*k,(G.bus.sy+G.bus.dy*G.bus.len)*k);x.stroke();x.setLineDash([]);x.fillStyle='#e5383b';x.beginPath();x.arc(G.bus.x*k,G.bus.y*k,big?6:3,0,7);x.fill()}
  if(big){x.font='700 16px "Chakra Petch",sans-serif';x.textAlign='center';for(const p of POIS){x.fillStyle='#000b';x.fillText(p.name,p.x*k+1,p.y*k+1);x.fillStyle='#fff';x.fillText(p.name,p.x*k,p.y*k)}}
  const px=me.x*k,py=me.y*k,a=G.yaw;x.save();x.translate(px,py);x.rotate(a);x.fillStyle='#ffd23f';x.strokeStyle='#000';x.lineWidth=1;x.beginPath();x.moveTo(big?10:5,0);x.lineTo(big?-6:-4,big?6:4);x.lineTo(big?-6:-4,big?-6:-4);x.closePath();x.fill();x.stroke();x.restore();
  if(!big)x.restore();
}

/* ================= match flow ================= */
let raf=0,last=0;
function startMatch(){
  uid=0;newMatch();
  if(window.dgCount&&!OFFLINE){const u=window.firebase&&firebase.apps.length&&firebase.auth().currentUser;dgCount('royale',u&&u.uid)}
  $('#lobby').hidden=true;$('#game').hidden=false;$('#end').hidden=true;$('#pause').hidden=true;$('#mapo').hidden=true;
  lastBar='';initThree();
  if(typeof stopLobby==='function')stopLobby();
  banner(G.mode==='duel'?'1v1 · Last one standing wins!':'Drop ship launched');
  last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
function loop(t){
  const dt=Math.min(.05,(t-last)/1000);last=t;
  try{
    if(G&&(MP.on||$('#pause').hidden&&$('#mapo').hidden)&&!G.frozen)update(dt);
    if(G){renderGame(dt);hud(dt)}
  }catch(err){console.error(err)}
  raf=requestAnimationFrame(loop);
}
async function endMatch(win){
  if(G.over)return;
  const me=G.me,place=win?1:(me.place||G.alive+1);
  const duel=G.mode==='duel',coins=duel?(win?50:10):Math.round(100*(51-place)/50);
  const xp=duel?(win?300:100):100+me.kills*60+(place<=25?50:0)+(place<=10?100:0)+(win?300:0);
  G.over={win,place,coins,xp};
  if(!win)G.spec=G.ents.find(o=>o.alive&&o.nk)||G.ents.find(o=>o.alive&&o.bot)||null;
  if(win){SFX.victory();G.frozen=true;try{startVictory()}catch(err){console.error(err)}}else SFX.lose();
  setTimeout(async()=>{
    if(!MP.on||win)G.frozen=true;LOOP.stopAll();
    document.exitPointerLock&&document.exitPointerLock();
    const before=Math.floor((P.bp.xp||0)/XP_TIER)+1;
    const res=await grantXP(xp);
    const after=Math.floor((P.bp.xp||0)/XP_TIER)+1;
    $('#endP').innerHTML=`<p class="eyebrow">${win?'#1 · Last one standing':'Eliminated'}</p>
<div class="endbig${win?' win':''}">${win?'Victory!':'#'+place}</div>
<div class="endgrid"><div><b>#${place}</b><span>Place</span></div><div><b>${me.kills}</b><span>Eliminations</span></div><div><b>+${coins}</b><span>Coins</span></div><div><b>+${xp}</b><span>Battle pass XP</span></div></div>
${after>before?`<p class="lvlup">Battle pass tier ${Math.min(BP_TIERS,after)} reached!${res.length?' Unlocked: '+res.map(esc).join(', '):''}</p>`:''}
<button class="btn" id="toLobby">Back to lobby</button>`;
    $('#end').hidden=false;
    $('#toLobby').onclick=()=>{SFX.click();if(MP.on)netLeaveMatch();cancelAnimationFrame(raf);cancelAnimationFrame(confRaf);$('#confetti').hidden=true;$('#vicO').hidden=true;$('#game').classList.remove('vic');G=null;showLobby()};
    const st=P.stats;await save({coins:P.coins+coins,stats:{matches:st.matches+1,wins:st.wins+(win?1:0),kills:st.kills+me.kills}});
  },win?7500:2200);
}
window.DR={get G(){return G},mouse(l,r){ml=!!l;mr=!!r;if(l)mlTap=true},key(c,on){on?(keys.add(c),taps.add(c)):keys.delete(c)},look(dy,dp){G.yaw+=dy;G.pitch=clamp(G.pitch+dp,-1.35,1.35)}};
