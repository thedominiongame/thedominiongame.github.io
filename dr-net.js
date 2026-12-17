/* Dominion Royale: multiplayer.
   Parties use a 4 character code. Matches sync through Firebase Realtime Database:
   one player (the host) runs the bots and the storm, everyone runs their own character
   and tells the others what it did (moves, shots, hits, builds, loot). */
'use strict';
const DB_URL='https://dominion-games-default-rtdb.asia-southeast1.firebasedatabase.app';
const MP={on:false,db:null,uid:null,key:null,off:0,code:null,pref:null,party:null,match:null,lastMatch:null,
  mref:null,host:false,hostKey:null,ht:0,hostSeen:0,t0:0,seen:{},byId:new Map(),byKey:new Map(),
  sendT:0,lastSend:0,botT:0,flushT:0,ph:new Map(),po:new Map(),dropN:0,hb:0};
/* who decides what happens to this character: me for myself, the host for bots */
const own=e=>!MP.on||e===G.me||(!!e.bot&&MP.host);
const r2=v=>Math.round((+v||0)*100)/100;
const NOW_TS=()=>firebase.database.ServerValue.TIMESTAMP;
const netReady=()=>!!(MP.db&&MP.uid);

async function netInit(u){
  try{
    if(!firebase.database)await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js');
    MP.db=firebase.app().database(DB_URL);MP.uid=u.uid;MP.key=u.uid+'_'+Math.random().toString(36).slice(2,6);
    MP.db.ref('.info/serverTimeOffset').on('value',s=>{MP.off=s.val()||0});
  }catch(e){console.error('multiplayer unavailable',e)}
}

/* ================= party ================= */
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const meCard=()=>({n:String(P.name||'Player').slice(0,24),s:P.skin,g:P.glider,t:NOW_TS()});
async function partyCreate(){
  if(!netReady())return toast('Sign in to play with friends.');
  try{
    for(let i=0;i<8;i++){
      const code=Array.from({length:4},()=>CODE_CH[Math.floor(Math.random()*CODE_CH.length)]).join('');
      const ref=MP.db.ref('parties/'+code);const s=await ref.get();if(s.exists())continue;
      await ref.set({host:MP.uid,hk:MP.key,t:NOW_TS(),state:'lobby',mode:'br',members:{[MP.key]:meCard()}});
      ref.onDisconnect().remove();partyListen(code);SFX.ready();return;
    }
    toast("Couldn't make a party. Try again.");
  }catch(e){console.error(e);toast("Couldn't reach the party server. Check your internet.")}
}
async function partyJoin(code){
  if(!netReady())return toast('Sign in to play with friends.');
  code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(code.length!==4)return;
  try{
    const ref=MP.db.ref('parties/'+code),s=await ref.get();
    if(!s.exists())return toast('That lobby just closed. Pick another one.');
    const v=s.val();if(Object.keys(v.members||{}).length>=8)return toast('That lobby is full (8 players).');
    await ref.child('members/'+MP.key).set(meCard());ref.child('members/'+MP.key).onDisconnect().remove();
    partyListen(code);SFX.ready();
    if(v.state==='match')toast("They're in a match right now. You'll be in the next one.");
  }catch(e){console.error(e);toast("Couldn't join that lobby. Check your internet.")}
}
/* ---- public lobbies: anyone can see and join, no code needed ---- */
MP.list=[];MP.lref=null;MP.listErr=false;MP.hbP=0;
const srvNow=()=>Date.now()+(MP.off||0);
function lobbyWatch(on){
  if(!netReady())return;
  if(on&&!MP.lref){MP.lref=MP.db.ref('parties');MP.listErr=false;
    MP.lref.on('value',s=>{const v=s.val()||{},now=srvNow();
      MP.list=Object.entries(v).filter(([c,p])=>p&&p.members&&p.hk&&p.members[p.hk]&&(+p.t||0)>now-120000)
        .map(([c,p])=>({code:c,host:p.members[p.hk],n:Object.keys(p.members).length,mode:p.mode||'br',state:p.state||'lobby',t:+p.t||0}))
        .sort((a,b)=>(a.state==='lobby'?0:1)-(b.state==='lobby'?0:1)||b.n-a.n||b.t-a.t);
      if(!$('#lobby').hidden&&tab==='party'&&!MP.code)renderTab()},
    e=>{console.error(e);MP.listErr=true;MP.lref=null;if(!$('#lobby').hidden&&tab==='party')renderTab()})}
  if(!on&&MP.lref){MP.lref.off();MP.lref=null}
}
async function quickJoin(){
  if(!netReady())return toast('Sign in to play online.');
  const open=MP.list.filter(l=>l.n<8&&l.state==='lobby');
  if(open.length)return partyJoin(open[0].code);
  toast('No open lobbies yet, so you are hosting one. Others can join you now.');
  return partyCreate();
}
function partyBeat(on){clearInterval(MP.hbP);MP.hbP=0;if(on)MP.hbP=setInterval(()=>{if(MP.pref&&partyHost())MP.pref.update({t:NOW_TS()}).catch(()=>{})},30000)}
function partyListen(code){
  partyOff();MP.code=code;MP.pref=MP.db.ref('parties/'+code);partyBeat(true);
  MP.pref.on('value',s=>{
    const v=s.val();
    if(!v||!v.members||!v.members[MP.key]){const had=!!MP.code;partyOff();if(had)toast('The party was closed.');if(!$('#lobby').hidden)renderTab();return}
    MP.party=v;
    if(v.state==='match'&&v.m&&v.m.id!==MP.lastMatch&&(v.m.keys||[]).includes(MP.key)&&$('#game').hidden&&!$('#lobby').hidden){MP.lastMatch=v.m.id;netBegin(v);return}
    if(!$('#lobby').hidden&&(tab==='party'||tab==='play'))renderTab();
  });
}
function partyOff(){partyBeat(false);if(MP.pref){MP.pref.off();try{MP.pref.onDisconnect().cancel();MP.pref.child('members/'+MP.key).onDisconnect().cancel()}catch(e){}}MP.pref=null;MP.code=null;MP.party=null}
async function partyLeave(){
  const ref=MP.pref,host=MP.party&&MP.party.hk===MP.key;partyOff();renderTab();if(!ref)return;
  try{if(host)await ref.remove();else await ref.child('members/'+MP.key).remove()}catch(e){}
}
const partyHost=()=>!!(MP.party&&MP.party.hk===MP.key);
function partyMode(m){if(partyHost())MP.pref.update({mode:m}).catch(()=>{})}
async function partyStart(){
  const v=MP.party;if(!v||!partyHost())return;
  const keys=Object.keys(v.members||{}).sort(),mode=v.mode==='duel'?'duel':'br';
  if(mode==='duel'&&keys.length>2)return toast('1v1 is for 2 players. Switch to Battle royale, or have the others leave.');
  const b=$('#ready');if(b){b.disabled=true;b.textContent='Starting...'}
  try{
    await MP.db.ref('matches/'+MP.code).remove();
    await MP.pref.update({state:'match',m:{id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),seed:Math.floor(Math.random()*2e9),keys,mem:v.members,mode}});
  }catch(e){console.error(e);toast("Couldn't start the match.");if(b){b.disabled=false;b.textContent='Ready up'}}
}

/* ================= match ================= */
function netBegin(v){
  MP.match=v.m;MP.on=true;MP.host=v.hk===MP.key;MP.hostKey=v.hk;MP.ht=0;
  const b=$('#ready');if(b){b.disabled=true;b.textContent='Joining match...'}SFX.ready();$('#loading').hidden=false;
  setTimeout(()=>{try{startMatch();netStartMatch()}catch(e){console.error(e);netLeaveMatch();toast('Something went wrong starting the match.');showLobby()}$('#loading').hidden=true},150);
}
function packE(e){
  const it=cur(e);let f=0;
  if(e.inBus)f|=1;if(e.sky)f|=2;if(e.glide)f|=4;if(e.moving)f|=8;if(e.onG)f|=16;if(e.useT>0)f|=32;if(e.swingT>0)f|=64;if(e.alive)f|=128;if(e.aiming)f|=256;
  return [e.id,r2(e.x),r2(e.y),r2(e.h),r2(e.a),f,it?it.id:0,it?(it.k==='h'?'h':(it.rar||'common')):0,e.emote||0,r2(e.pitch)];
}
const unpackE=a=>({x:a[1],y:a[2],h:a[3],a:a[4],f:a[5]|0,it:a[6]||0,r:a[7]||0,em:a[8]||0,pi:a[9]||0});
function netStartMatch(){
  const r=MP.db.ref('matches/'+MP.code),now=performance.now();
  MP.mref=r;MP.seen={};MP.hostSeen=now;MP.t0=now;MP.dropN=0;MP.ph.clear();MP.po.clear();MP.sendT=0;MP.botT=0;
  MP.byId=new Map(G.ents.map(e=>[e.id,e]));MP.byKey=new Map(G.ents.filter(e=>e.nk).map(e=>[e.nk,e]));
  for(const e of G.ents)if(e.nk)MP.seen[e.nk]=now;
  r.child('p/'+MP.key).onDisconnect().remove();
  const onP=s=>{if(s.key===MP.key||!G)return;const e=MP.byKey.get(s.key),v=s.val();if(!e||!v)return;MP.seen[s.key]=performance.now();e.net=unpackE(v)};
  r.child('p').on('child_added',onP);r.child('p').on('child_changed',onP);
  r.child('p').on('child_removed',s=>{if(!G)return;const e=MP.byKey.get(s.key);if(e&&e!==G.me&&e.alive&&performance.now()-MP.t0>4000)kill(e,null,true,true,'left')});
  r.child('b').on('value',s=>{
    const v=s.val();if(!v||!G||v.hk===MP.key)return;
    if(MP.host){if((v.ht||0)>MP.ht||((v.ht||0)===MP.ht&&v.hk<MP.key)){MP.host=false}else return}
    MP.hostKey=v.hk;MP.hostSeen=performance.now();
    if(v.s){const S2=G.storm,a=v.s,was=S2.state;Object.assign(S2,{cx:a[0],cy:a[1],r:a[2],tx:a[3],ty:a[4],tr:a[5],ph:a[6],state:['wait','shrink','done'][a[7]]||'wait',t:a[8],sx:a[9],sy:a[10],sr:a[11]});if(was==='wait'&&S2.state==='shrink')banner('The storm is closing in!')}
    for(const a of v.e||[]){const e=MP.byId.get(a[0]);if(e&&e.bot)e.net=unpackE(a)}
  });
  r.child('ev').on('child_added',s=>{const v=s.val();if(!v||v.f===MP.key)return;try{netEvent(v)}catch(err){console.error(err)}});
  clearInterval(MP.hb);
  /* heartbeat: keeps you in the match even if the tab is in the background for a bit */
  MP.hb=setInterval(()=>{if(MP.on&&MP.mref&&G&&G.me&&performance.now()-MP.lastSend>900){MP.lastSend=performance.now();MP.mref.child('p/'+MP.key).set(packE(G.me)).catch(()=>{})}},1000);
  netTags();
}
function netLeaveMatch(){
  clearInterval(MP.hb);
  const r=MP.mref;MP.mref=null;MP.on=false;MP.host=false;
  if(r){r.child('p').off();r.child('b').off();r.child('ev').off();r.child('p/'+MP.key).remove().catch(()=>{});try{r.child('p/'+MP.key).onDisconnect().cancel()}catch(e){}}
  if(partyHost()&&MP.pref)MP.pref.update({state:'lobby',m:null}).catch(()=>{});
}
function netSend(o){
  if(!MP.on||!MP.mref)return;o.f=MP.key;
  MP.mref.child('ev').push(JSON.parse(JSON.stringify(o))).catch(e=>console.warn('net',e));
}
/* other people's characters move smoothly toward where they last said they were */
function netEntTick(e,dt){
  const s=e.net;if(!s||!e.alive)return;
  const f=s.f;e.inBus=!!(f&1);e.sky=!!(f&2);e.glide=!!(f&4);e.moving=!!(f&8);e.onG=!!(f&16);e.useT=f&32?1:0;e.aiming=!!(f&256);
  if(f&64){if(e.swingT<=0)e.swingT=.3}else e.swingT-=dt;
  const d=Math.hypot(s.x-e.x,s.y-e.y,s.h-e.h);
  if(d>12){e.x=s.x;e.y=s.y;e.h=s.h}else{const k=Math.min(1,dt*10);e.x+=(s.x-e.x)*k;e.y+=(s.y-e.y)*k;e.h+=(s.h-e.h)*k}
  if(e.moving)e.walk+=Math.hypot(e.x-(e.px??e.x),e.y-(e.py??e.y))*1.25;
  e.a=lerpAng(e.a,s.a,dt*14);e.pitch=s.pi;
  if((s.em||0)!==(e.emote||0)){e.emote=s.em||null;e.emT=0}else if(e.emote)e.emT+=dt;
  if(s.it){const heal=s.r==='h',c=e.inv[1];if(!c||c.id!==s.it||(!heal&&c.rar!==s.r))e.inv[1]=heal?{k:'h',id:s.it,n:1}:{k:'w',id:s.it,rar:s.r,ammo:1};e.sel=1}else e.sel=0;
}
function netTick(dt){
  const now=performance.now();
  MP.sendT-=dt;if(MP.sendT<=0){MP.sendT=.1;MP.lastSend=now;MP.mref.child('p/'+MP.key).set(packE(G.me)).catch(()=>{})}
  if(MP.host){MP.botT-=dt;if(MP.botT<=0){MP.botT=.2;const s=G.storm,e=[];for(const b of G.ents)if(b.bot&&b.alive)e.push(packE(b));
    MP.mref.child('b').set({hk:MP.key,ht:MP.ht,s:[r2(s.cx),r2(s.cy),r2(s.r),r2(s.tx),r2(s.ty),r2(s.tr),s.ph,s.state==='wait'?0:s.state==='shrink'?1:2,r2(s.t),r2(s.sx),r2(s.sy),r2(s.sr)],e}).catch(()=>{})}}
  MP.flushT-=dt;if(MP.flushT<=0){MP.flushT=.1;
    if(MP.ph.size){netSend({t:'ph',l:[...MP.ph]});MP.ph.clear()}
    if(MP.po.size){netSend({t:'po',l:[...MP.po]});MP.po.clear()}}
  /* someone closed the game: after 20 quiet seconds they're out */
  for(const e of G.ents){if(!e.nk||e===G.me||!e.alive)continue;if(now-(MP.seen[e.nk]||0)>20000)kill(e,null,true,true,'left')}
  /* the host left: the next player in line runs the bots */
  if(!MP.host&&now-MP.hostSeen>6000&&now-MP.t0>8000){
    const line=MP.match.keys.filter(k=>k!==MP.hostKey&&(k===MP.key||now-(MP.seen[k]||0)<4000));
    if(line[0]===MP.key){MP.host=true;MP.hostKey=MP.key;MP.ht=Date.now()+MP.off;toast('The host left. Your game is running the bots now.')}
    else MP.hostSeen=now-3000;
  }
}
function netEvent(v){
  if(!G)return;const E=id=>MP.byId.get(id)||null;
  switch(v.t){
    case 'd':{const o=E(v.to);if(o&&o.alive&&own(o))hurt(o,+v.d||0,E(v.s),false,!!v.hd);break}
    case 'k':{const o=E(v.e);if(o&&o.alive&&!own(o))kill(o,E(v.s),!!v.st,true);break}
    case 'sh':{const s=E(v.s);if(!s||own(s))break;const l=v.l||[];
      for(let i=0;i+5<l.length;i+=6)G.tracers.push({x1:l[i],y1:l[i+1],h1:l[i+2],x2:l[i+3],y2:l[i+4],h2:l[i+5],life:.07});
      SFX.shot(v.c,{x:s.x,y:s.y,h:s.h},false);if(s.mesh)s.mesh.flash=.06;break}
    case 'r':{G.proj.push({t:'rocket',x:v.x,y:v.y,h:v.h,vx:v.vx,vy:v.vy,vh:v.vh,life:2.4,src:E(v.s),dmg:0,vis:true});break}
    case 'pa':{if(pGet(v.L,v.k,v.cx,v.cy))break;
      const p=addPiece({kind:v.kd,k:v.k,L:v.L,cx:v.cx,cy:v.cy,dir:v.dir||0,mat:v.m,hp:v.hp,max:v.mx,owner:v.o,grow:v.g,growR:v.gr});
      if(p){G.growing.add(p);SFX.build(v.m,{x:(v.cx+.5)*BT,y:(v.cy+.5)*BT,h:v.L*LH})}break}
    case 'ph':for(const[key,hp]of v.l||[]){const p=PC.get(+key);if(!p)continue;p.hp=hp;if(hp<=0){SFX.breakP(p.mat,pieceCenter(p));delPiece(p);if(G.fxBreak)G.fxBreak(p)}}break;
    case 'pm':{const p=PC.get(+v.key);if(p){p.mask=v.m|0;p.dir=v.dir|0;G.dirty.add(p)}break}
    case 'po':for(const[i,hp]of v.l||[]){const p=G.props[i];if(!p||p.dead)continue;p.hp=hp;p.shake=.18;if(hp<=0){p.dead=true;p.dirty=true;SFX.breakP(p.t==='tree'?'wood':p.t==='car'?'metal':'brick',{x:p.x,y:p.y,h:1})}}break;
    case 'c':{const c=G.chests[v.i];if(c&&!c.open)openChest(c,true);break}
    case 'da':if(!G.drops.some(d=>d.id===v.id))G.drops.push({id:v.id,x:v.x,y:v.y,h:v.h||0,it:v.it,pop:0});break;
    case 'dr':{const d=G.drops.find(d=>d.id===v.id);if(!d)break;
      if(v.it){d.it=v.it;d.h=v.h||0;d.rebuild=true}else{G.drops.splice(G.drops.indexOf(d),1);if(d.mesh){G.scene.remove(d.mesh);d.mesh=null}}break}
  }
}
/* hooks the game calls when something changes */
function addDrop(d){if(MP.on){d.id=d.id||MP.key.slice(-4)+'-'+(++MP.dropN);netSend({t:'da',id:d.id,x:r2(d.x),y:r2(d.y),h:r2(d.h||0),it:d.it})}G.drops.push(d);return d}
function netPieceAdd(p){if(MP.on)netSend({t:'pa',L:p.L,k:p.k,cx:p.cx,cy:p.cy,kd:p.kind,m:p.mat,dir:p.dir||0,hp:r2(p.hp),mx:p.max,o:p.owner,g:r2(p.grow),gr:p.growR})}
function netPieceHp(p){if(MP.on)MP.ph.set(p.key,Math.max(0,r2(p.hp)))}
function netPieceEdit(p){if(MP.on)netSend({t:'pm',key:p.key,m:p.mask,dir:p.dir||0})}
function netPropHp(p){if(MP.on){const i=G.props.indexOf(p);if(i>=0)MP.po.set(i,Math.max(0,r2(p.hp)))}}
/* name tags over your friends */
function netTags(){
  for(const e of G.ents){if(!e.nk||e===G.me||!e.mesh)continue;
    const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');
    x.font='700 30px Inter,sans-serif';const w=Math.min(240,x.measureText(e.name).width+28);
    x.fillStyle='rgba(0,0,0,.55)';x.fillRect(128-w/2,10,w,44);x.fillStyle='#5fe07a';x.fillRect(128-w/2,10,4,44);
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.fillText(e.name,128,33);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,transparent:true}));
    s.scale.set(2.4,.6,1);s.position.y=2.6;e.mesh.g.add(s)}
}
