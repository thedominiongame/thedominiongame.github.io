/* Dominion Royale: account, 3D lobby, shop, locker, battle pass, settings. */
'use strict';
const OFFLINE=new URLSearchParams(location.search).has('offline');
let ref=null,P=null,onlineMode=false,rebinding=null,tab='play',soloMode='br';
{const q=new URLSearchParams(location.search);if(q.get('mode')==='duel')soloMode='duel';if(['play','pass','locker','shop','party','settings'].includes(q.get('tab')))tab=q.get('tab');}
const DEF_PROFILE=()=>({name:'Player',coins:0,owned:['recruit'],skin:'recruit',gliders:['standard'],glider:'standard',stats:{matches:0,wins:0,kills:0},settings:{},bp:{xp:0,prem:false,cf:[],cp:[]}});
function normalize(d){
  d=d||{};const p=Object.assign(DEF_PROFILE(),d);
  p.coins=Math.max(0,Number(p.coins)||0);
  p.owned=(Array.isArray(p.owned)?p.owned:[]).filter(id=>SK[id]);if(!p.owned.includes('recruit'))p.owned.unshift('recruit');if(!p.owned.includes(p.skin))p.skin='recruit';
  p.gliders=(Array.isArray(p.gliders)?p.gliders:[]).filter(id=>GL[id]);if(!p.gliders.includes('standard'))p.gliders.unshift('standard');if(!p.gliders.includes(p.glider))p.glider='standard';
  p.emotes=(Array.isArray(p.emotes)?p.emotes:[]).filter(id=>EM[id]);for(const id of['cheer','wave'])if(!p.emotes.includes(id))p.emotes.unshift(id);
  p.wheel=(Array.isArray(d.wheel)?d.wheel:['wave','cheer',null,null]).slice(0,4).map(id=>id&&p.emotes.includes(id)?id:null);while(p.wheel.length<4)p.wheel.push(null);
  p.stats=Object.assign({matches:0,wins:0,kills:0},d.stats||{});
  p.bp=Object.assign({xp:0,prem:false,cf:[],cp:[]},d.bp||{});
  p.settings=Object.assign({},DEF_SET,d.settings||{});p.settings.binds=Object.assign({},DEF_BINDS,(d.settings&&d.settings.binds)||{});
  if(p.settings.binds.fort){delete p.settings.binds.fort}
  if(IS_TOUCH&&!(d.settings&&d.settings.quality))p.settings.quality='low';
  return p;
}
const S=()=>P.settings;
function localGet(){try{return JSON.parse(localStorage.getItem('dg.royale')||'null')}catch(e){return null}}
function localSet(){try{localStorage.setItem('dg.royale',JSON.stringify(P))}catch(e){}}
async function save(fields){
  Object.assign(P,fields);paintTop();
  if(onlineMode&&ref){try{await ref.set(JSON.parse(JSON.stringify(fields)),{merge:true})}catch(e){toast("Couldn't save to your account. Check your internet.")}}
  else localSet();
}
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
async function boot(){
  if(!HAS3){$('#boot').innerHTML="Couldn't load the 3D engine.<br>Check your internet and refresh.";return}
  if(OFFLINE||!window.FIREBASE_CONFIG){P=normalize(localGet());return showLobby()}
  try{
    const v='10.12.2';
    await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-app-compat.js`);
    await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-auth-compat.js`);
    await loadScript(`https://www.gstatic.com/firebasejs/${v}/firebase-firestore-compat.js`);
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    let first=true;
    firebase.auth().onAuthStateChanged(async u=>{
      if(!u){location.href='index.html';return}
      if(!first)return;first=false;
      ref=firebase.firestore().collection('players').doc(u.uid);
      let data=null;try{const snap=await ref.get();data=snap.exists?snap.data():{name:u.displayName||'Player'}}catch(e){data=localGet()||{name:u.displayName||'Player'};toast("Couldn't reach your account. Progress may not save.")}
      P=normalize(data);onlineMode=true;showLobby();netInit(u).then(()=>{if(tab==='party'&&$('#lobby')&&!$('#lobby').hidden)renderTab()});
    });
  }catch(e){P=normalize(localGet());showLobby();toast('Playing offline: progress saves in this browser only.')}
}

/* ================= battle pass ================= */
const tierOf=xp=>Math.min(BP_TIERS,Math.floor(xp/XP_TIER)+1);
function rewardName(r){return r.c?r.c+' coins':r.s?SK[r.s].name:r.e?EM[r.e].name+' emote':GL[r.g].name+' glider'}
function giveReward(r,patch){
  if(r.c)patch.coins=(patch.coins??P.coins)+r.c;
  if(r.s&&!P.owned.includes(r.s))patch.owned=[...(patch.owned||P.owned),r.s];
  if(r.g&&!P.gliders.includes(r.g))patch.gliders=[...(patch.gliders||P.gliders),r.g];
  if(r.e&&!P.emotes.includes(r.e)){patch.emotes=[...(patch.emotes||P.emotes),r.e];const w=[...(patch.wheel||P.wheel)],i=w.indexOf(null);if(i>=0){w[i]=r.e;patch.wheel=w}}
}
function claimAll(patch){
  const bp=Object.assign({},P.bp,patch.bp||{}),t=tierOf(bp.xp),got=[];bp.cf=[...bp.cf];bp.cp=[...bp.cp];
  for(let i=1;i<=t;i++){
    if(BP_FREE[i]&&!bp.cf.includes(i)){bp.cf.push(i);giveReward(BP_FREE[i],patch);got.push(rewardName(BP_FREE[i]))}
    if(bp.prem&&BP_PREM[i]&&!bp.cp.includes(i)){bp.cp.push(i);giveReward(BP_PREM[i],patch);got.push(rewardName(BP_PREM[i]))}
  }
  patch.bp=bp;return got;
}
async function grantXP(xp){const patch={bp:Object.assign({},P.bp,{xp:(P.bp.xp||0)+xp})};const got=claimAll(patch);await save(patch);return got}
function buyPass(){
  if(P.bp.prem)return;
  const can=P.coins>=BP_PRICE;
  openDlg(`<h2>Season 1 battle pass</h2><p class="muted">Unlock the premium track: 5 skins including Crimson Sovereign, 2 gliders and 475 coins. Rewards you've already reached unlock straight away.</p>
<p style="margin-top:14px">${can?`Buy for <b>${BP_PRICE} coins</b>? You'll have ${(P.coins-BP_PRICE).toLocaleString()} left.`:`You need <b>${BP_PRICE-P.coins} more coins</b>. Play matches to earn them: you get up to 100 for a win.`}</p>
<div class="row">${can?'<button class="btn" id="dOk">Buy battle pass</button>':''}<button class="btn dim" id="dNo">${can?'Cancel':'OK'}</button></div>`);
  $('#dNo').onclick=()=>{SFX.click();closeDlg()};
  if(can)$('#dOk').onclick=async()=>{closeDlg();SFX.buy();const patch={coins:P.coins-BP_PRICE,bp:Object.assign({},P.bp,{prem:true})};P.coins=patch.coins;const got=claimAll(patch);await save(patch);renderTab();toast('Battle pass unlocked!'+(got.length?' You got: '+got.join(', '):''))};
}

/* ================= thumbnails ================= */
let TR=null,TS=null,TC=null;const THUMB={};
function thumbSetup(){
  if(TR)return;TR=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});TR.setSize(240,300);
  TS=new THREE.Scene();TS.add(new THREE.HemisphereLight('#ffffff','#40303a',.75));const k=new THREE.DirectionalLight('#ffffff',1.4);k.position.set(3,4,4);TS.add(k);const rim=new THREE.DirectionalLight('#ff8080',.9);rim.position.set(-3,2,-3);TS.add(rim);
  TC=new THREE.PerspectiveCamera(26,240/300,.1,50);
}
function thumb(kind,id){
  const key=kind+id;if(THUMB[key])return THUMB[key];
  thumbSetup();
  let obj;
  if(kind==='e'){const m=makeCharacter(SK.recruit,true);poseChar(m,{mode:'emote',emote:id,et:EM[id].snap||.5,t:0});obj=m.g;obj.rotation.y=-Math.PI/2+.45;TC.position.set(0,1.05,5.4);TC.lookAt(0,1,0)}
  else if(kind==='s'){obj=makeCharacter(SK[id],true).g;obj.rotation.y=-Math.PI/2+.45;TC.position.set(0,1.05,4.6);TC.lookAt(0,.95,0)}
  else{obj=makeGlider(GL[id],true);obj.rotation.set(.5,.7,0);obj.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(obj),c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3());
    const d=Math.max(s.x,s.y*1.25,s.z)/(2*Math.tan(TC.fov*Math.PI/360))*1.25+s.z/2;
    TC.position.set(c.x,c.y+d*.18,c.z+d);TC.lookAt(c)}
  TS.add(obj);TR.render(TS,TC);TS.remove(obj);
  return THUMB[key]=TR.domElement.toDataURL();
}

/* ================= 3D lobby ================= */
let LR=null,LS=null,LCam=null,LChar=null,LRaf=0,LT=0,dragRot=0,dragging3=false,lastX=0,LCharId='',camT={x:1.2,y:1.15,z:5.2,lx:1.2,ly:1},camN={x:1.2,y:1.15,z:5.2,lx:1.2,ly:1},LParts=null,LShip=null,LGlider=null;
function initLobby3D(){
  if(LR)return;
  const c=$('#lcv');LR=new THREE.WebGLRenderer({canvas:c,antialias:true});LR.setPixelRatio(Math.min(devicePixelRatio||1,1.75));LR.shadowMap.enabled=true;LR.shadowMap.type=THREE.PCFSoftShadowMap;
  LS=new THREE.Scene();LS.background=new THREE.Color('#14080b');LS.fog=new THREE.Fog('#14080b',14,46);
  LCam=new THREE.PerspectiveCamera(32,1,.1,200);
  LS.add(new THREE.HemisphereLight('#ffe6e8','#2a1418',.6));
  const key=new THREE.SpotLight('#fff1e6',1.25,30,.55,.6,1);key.position.set(4,7,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);LS.add(key);LS.add(key.target);
  const rimR=new THREE.PointLight('#ff2a3a',2.2,10);rimR.position.set(-2.5,2.6,-2);LS.add(rimR);
  const rimB=new THREE.PointLight('#5aa0ff',1.6,10);rimB.position.set(2.8,2,-2.2);LS.add(rimB);
  /* platform */
  const plat=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.65,.32,48),new THREE.MeshStandardMaterial({color:'#1d1a20',metalness:.6,roughness:.35}));plat.position.y=-.16;plat.receiveShadow=true;LS.add(plat);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.52,.035,8,64),new THREE.MeshStandardMaterial({color:'#e5383b',emissive:'#e5383b',emissiveIntensity:.9}));ring.rotation.x=Math.PI/2;ring.position.y=.005;LS.add(ring);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(1.2,.012,6,64),new THREE.MeshStandardMaterial({color:'#ff8a8c',emissive:'#ff5a5d',emissiveIntensity:.6}));ring2.rotation.x=Math.PI/2;ring2.position.y=.01;LS.add(ring2);
  const floorT=new THREE.CanvasTexture((()=>{const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d');const g=x.createRadialGradient(256,256,20,256,256,256);g.addColorStop(0,'#3a1218');g.addColorStop(.5,'#1d0a0e');g.addColorStop(1,'#14080b');x.fillStyle=g;x.fillRect(0,0,512,512);x.strokeStyle='rgba(229,56,59,.12)';x.lineWidth=1;for(let i=0;i<=512;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(512,i);x.stroke()}return cv})());
  const floor=new THREE.Mesh(new THREE.CircleGeometry(30,64),new THREE.MeshStandardMaterial({map:floorT,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.32;floor.receiveShadow=true;LS.add(floor);
  /* mountains + sky glow */
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(120,40),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture((()=>{const cv=document.createElement('canvas');cv.width=8;cv.height=256;const x=cv.getContext('2d');const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#14080b');g.addColorStop(.55,'#3a0a10');g.addColorStop(1,'#9a1c24');x.fillStyle=g;x.fillRect(0,0,8,256);return cv})()),fog:false}));glow.position.set(0,6,-30);LS.add(glow);
  const mtnM=new THREE.MeshStandardMaterial({color:'#2a0d12',roughness:1,flatShading:true});
  for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.ConeGeometry(3+Math.random()*4,4+Math.random()*7,5),mtnM);m.position.set(-34+i*5.2+Math.random()*2,-.5,-22-Math.random()*6);LS.add(m)}
  /* floating embers */
  const pg=new THREE.BufferGeometry(),pp=[];for(let i=0;i<260;i++)pp.push((Math.random()-.5)*30,Math.random()*12,-Math.random()*20+3);pg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  LParts=new THREE.Points(pg,new THREE.PointsMaterial({color:'#ff6b6e',size:.06,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false}));LS.add(LParts);
  /* drop ship drifting in the distance */
  const ship=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),new THREE.MeshStandardMaterial({color:'#24242a',roughness:.6}));b.scale.set(3.4,1.1,1.1);ship.add(b);
  const st=new THREE.Mesh(new THREE.SphereGeometry(1.01,20,12,0,6.3,1.25,.5),new THREE.MeshStandardMaterial({color:'#e5383b',emissive:'#5a1018'}));st.scale.set(3.4,1.1,1.1);ship.add(st);
  const gd=new THREE.Mesh(new THREE.BoxGeometry(2.4,.6,.9),new THREE.MeshStandardMaterial({color:'#111'}));gd.position.y=-1.3;ship.add(gd);
  const lw=new THREE.Mesh(new THREE.BoxGeometry(2,.15,.95),new THREE.MeshBasicMaterial({color:'#ffd27a'}));lw.position.y=-1.2;ship.add(lw);
  ship.position.set(-20,9,-24);LS.add(ship);LShip=ship;
  c.addEventListener('pointerdown',e=>{dragging3=true;lastX=e.clientX;c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(dragging3){dragRot+=(e.clientX-lastX)*.01;lastX=e.clientX}});
  c.addEventListener('pointerup',()=>dragging3=false);
  addEventListener('resize',lobbyResize);lobbyResize();
}
function lobbyResize(){if(!LR)return;const w=innerWidth,h=innerHeight;LR.setSize(w,h,false);LCam.aspect=w/h;LCam.updateProjectionMatrix();setCamFor(tab)}
function setLobbyChar(id){
  if(LCharId===id&&LChar)return;LCharId=id;
  if(LChar)LS.remove(LChar.g);
  LChar=makeCharacter(SK[id],true);LChar.g.traverse(o=>{if(o.isMesh)o.castShadow=true});LS.add(LChar.g);
  const gun=gunModelL();LChar.gun.add(gun);
}
function gunModelL(){/* a pickaxe in the lobby */const g=new THREE.Group(),m=(geo,c,x)=>{const o=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c,metalness:.4,roughness:.4}));o.position.x=x;g.add(o)};m(new THREE.BoxGeometry(.85,.06,.06),'#8a6a46',.3);m(new THREE.BoxGeometry(.08,.1,.55),'#c9ccd3',.72);return g}
function setCamFor(t){
  const narrow=innerWidth<900;
  if(t==='play')camT=narrow?{x:0,y:1.6,z:6.6,lx:0,ly:1.6}:{x:0,y:1.3,z:5.4,lx:0,ly:1};
  else if(t==='locker')camT=narrow?{x:0,y:1.7,z:7,lx:0,ly:1.7}:{x:-1.5,y:1.1,z:5,lx:-1.5,ly:.95};
  else camT={x:0,y:1.6,z:8.5,lx:0,ly:1.3};
}
function lobbyLoop(t){
  const dt=Math.min(.05,(t-LT)/1000||0);LT=t;
  if(LChar){const g=LChar.g;g.rotation.y=-Math.PI/2+dragRot+Math.sin(t/2200)*.12;
    if(LEm){const et=(t-LEm.t0)/1000,em=EM[LEm.id];if(et>(em.loop?5:em.dur))LEm=null;else{poseChar(LChar,{mode:'emote',emote:LEm.id,et,t:t/1000});if(em.cat==='dance'&&et>=LEm.beat){LEm.beat+=.46;SFX.beat(null,LEm.k++)}}}
    if(!LEm)poseChar(LChar,{t:t/1000,walk:0,moving:false,aim:0,mode:'idle'});LChar.gun.visible=false;g.visible=tab==='play'||tab==='locker'}
  for(const k of['x','y','z','lx','ly'])camN[k]=lerp(camN[k],camT[k],Math.min(1,dt*4));
  LCam.position.set(camN.x,camN.y,camN.z);LCam.lookAt(camN.lx,camN.ly,0);
  if(LParts){LParts.rotation.y+=dt*.02;const a=LParts.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)+dt*.25;if(y>12)y=0;a.setY(i,y)}a.needsUpdate=true}
  if(LShip){LShip.position.x+=dt*.9;if(LShip.position.x>24)LShip.position.x=-24;LShip.position.y=9+Math.sin(t/1500)*.3}
  LR.render(LS,LCam);
  LRaf=requestAnimationFrame(lobbyLoop);
}
function stopLobby(){cancelAnimationFrame(LRaf);MUSIC.stop()}

/* ================= lobby UI ================= */
function paintTop(){
  if(!P)return;$('#coinN').textContent=Number(P.coins).toLocaleString();
  const t=tierOf(P.bp.xp||0);$('#tierN').textContent=t;
}
function showLobby(){
  $('#boot').hidden=true;$('#game').hidden=true;$('#lobby').hidden=false;
  initLobby3D();setLobbyChar(P.skin);paintTop();renderTab();
  cancelAnimationFrame(LRaf);LT=performance.now();LRaf=requestAnimationFrame(lobbyLoop);
  if(AU.ctx){AU.vol();MUSIC.start()}
}
document.addEventListener('pointerdown',()=>{if(!P)return;const first=!AU.ctx;AU.init();AU.vol();if(!$('#lobby').hidden&&(first||!MUSIC.on))MUSIC.start()},true);
const rtag=r=>`<span class="rtag" style="--rc:${RC[r]}">${RNAME[r]}</span>`;
const coinSvg=s=>`<svg width="${s}" height="${s}" aria-hidden="true"><use href="#coin"/></svg>`;
/* the shop changes every day at midnight: every section is reshuffled from the date */
function dailyShop(){
  const d=new Date(),r=mulberry(d.getFullYear()*1000+d.getMonth()*40+d.getDate());
  const sh=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const shop=SKINS.filter(s=>s.src==='shop');
  const featured=sh(shop.filter(s=>s.rar==='legendary'||s.rar==='epic')).slice(0,2),fid=featured.map(s=>s.id),not=s=>!fid.includes(s.id);
  return {featured,
    pro:sh(shop.filter(s=>s.cat==='pro'&&not(s))).slice(0,4),
    sweat:sh(shop.filter(s=>s.cat==='sweat'&&not(s))).slice(0,4),
    classic:sh(shop.filter(s=>s.cat==='classic'&&not(s))).slice(0,4),
    gliders:sh(GLIDERS.filter(g=>g.src==='shop')).slice(0,4),
    victory:sh(EMOTES.filter(e=>e.src==='shop'&&e.cat==='victory')).slice(0,4),
    dances:sh(EMOTES.filter(e=>e.src==='shop'&&e.cat==='dance')).slice(0,4)};
}
const ownsK=(kind,id)=>kind==='s'?P.owned.includes(id):kind==='e'?P.emotes.includes(id):P.gliders.includes(id);
const DATA=(kind,id)=>kind==='s'?SK[id]:kind==='e'?EM[id]:GL[id];
function itemCard(kind,o,mode,big){
  const own=ownsK(kind,o.id),eq=kind==='s'?P.skin===o.id:kind==='e'?P.wheel.includes(o.id):P.glider===o.id;
  let foot;
  if(mode==='shop')foot=own?'<span class="owned">Owned</span>':`<span class="price">${coinSvg(18)}${o.price.toLocaleString()}</span>`;
  else if(kind==='e')foot=eq?'<span class="eqd">In wheel</span>':'<span class="muted">Add to wheel</span>';
  else foot=eq?'<span class="eqd">Equipped</span>':'<span class="muted">Equip</span>';
  const tag=kind==='e'?(o.cat==='dance'?'Dance':'Emote'):kind==='g'?'Glider':o.cat==='pro'?'Pro':o.cat==='sweat'?'Sweat':'';
  return `<button class="card${big?' big':''}${eq&&mode!=='shop'?' eq':''}" data-${mode==='shop'?'buy':'equip'}="${kind}:${o.id}" style="--rc:${RC[o.rar]}">
<div class="pic"><img alt="" src="${thumb(kind,o.id)}">${tag?`<span class="tag">${tag}</span>`:''}</div>
<div class="meta"><h3>${esc(o.name)}</h3><div class="row">${rtag(o.rar)}${foot}</div></div></button>`;
}
let LEm=null;
function previewEmote(id){LEm={id,t0:performance.now(),beat:0,k:0};if(tab!=='locker'&&tab!=='play'){}}
function renderTab(){
  $$('#lnav button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  setCamFor(tab);
  const scr=$('#scr'),st=P.stats,t=tierOf(P.bp.xp||0),into=(P.bp.xp||0)%XP_TIER;
  $('#lobby').dataset.tab=tab;
  if(tab!=='party'&&typeof lobbyWatch==='function')lobbyWatch(false);
  if(tab==='play'){
    const sk=SK[P.skin],inP=!!(MP.code&&MP.party),ph=partyHost(),mode=inP?(MP.party.mode||'br'):soloMode,n=inP?Object.keys(MP.party.members||{}).length:1;
    scr.innerHTML=`<div class="playlay">
<div class="pcol">
  <div class="glass pcard"><p class="eyebrow">Season 1 · Crimson Dawn</p><h2>${esc(P.name)}</h2>
    <div class="tierrow"><div class="tier"><span>Tier</span><b>${t}</b></div><div class="xpb"><div class="xpbar"><i style="width:${t>=BP_TIERS?100:into/XP_TIER*100}%"></i></div><small>${t>=BP_TIERS?'Max tier!':into+' / '+XP_TIER+' XP to tier '+(t+1)}</small></div></div>
    <div class="stats"><div><b>${st.wins}</b><span>Wins</span></div><div><b>${st.matches}</b><span>Matches</span></div><div><b>${st.kills}</b><span>Eliminations</span></div></div>
    <button class="btn dim sm" data-go="pass">${P.bp.prem?'View battle pass':'Get the battle pass · '+BP_PRICE+' coins'}</button></div>
</div>
<div class="skinlabel"><span>${rtag(sk.rar)}</span><h2>${esc(sk.name)}</h2><p>Drag to spin</p></div>
<div class="modecol">
  <div class="glass mode"><div class="modeart"></div>
  <div class="seg modesel">${[['br','Battle royale'],['duel','1v1']].map(([v,l])=>`<button data-mode="${v}" aria-pressed="${mode===v}"${inP&&!ph?' disabled':''}>${l}</button>`).join('')}</div>
  <p class="eyebrow">${inP?'Party · '+n+' player'+(n>1?'s':''):'Solo'} · ${mode==='duel'?'1v1':'Battle royale'}</p><h2>${mode==='duel'?(inP&&n>1?'1v1 your friend':'1v1 vs a bot'):(inP&&n>1?'Your party vs '+(51-n)+' bots':'You vs 50 bots')}</h2>
  <p class="muted">${mode==='duel'?'Same loadout for both: pump shotgun, rifle, SMG, shields and lots of mats. No drop ship, small storm. Win for 50 coins.':'Drop in, loot chests, build and be the last one standing. Up to 100 coins and 700 battle pass XP a match.'}</p>
  <button class="btn huge" id="ready"${inP&&!ph?' disabled':''}>${inP&&!ph?'Waiting for the host':'Ready up'}</button>
  ${inP?'':`<button class="btn dim sm" data-go="party" style="width:100%;margin-top:8px">Play online with others</button>`}
  <p class="tiny">${onlineMode?'Signed in · progress saves to your account':'Offline · progress saves in this browser'} · Best with a mouse and keyboard</p></div>
</div></div>`;
    $('#ready').addEventListener('click',()=>{if(inP){if(ph)partyStart()}else readyUp()});
    $$('[data-mode]').forEach(b=>b.onclick=()=>{SFX.click();if(inP)partyMode(b.dataset.mode);else{soloMode=b.dataset.mode;renderTab()}});
  }else if(tab==='locker'){
    scr.innerHTML=`<div class="lockerlay"><div class="spacer"></div><div class="glass lpanel">
<div class="sechead"><div><h2>Locker</h2><p class="muted">Pick what you drop in with</p></div></div>
<h3 class="sub">Skins <span class="muted">${P.owned.length}/${SKINS.length}</span></h3><div class="cards">${SKINS.filter(s=>P.owned.includes(s.id)).map(s=>itemCard('s',s,'locker')).join('')}</div>
<h3 class="sub">Gliders <span class="muted">${P.gliders.length}/${GLIDERS.length}</span></h3><div class="cards">${GLIDERS.filter(g=>P.gliders.includes(g.id)).map(g=>itemCard('g',g,'locker')).join('')}</div>
<h3 class="sub">Emote wheel</h3><p class="hint" style="margin-bottom:8px">In a match, hold <b>${keyName(S().binds.emote)}</b> and move the mouse to pick, or press 1 to 4. Click a slot to empty it.</p>
<div class="wheelrow">${P.wheel.map((id,i)=>`<button class="wslot" data-wslot="${i}" style="--rc:${id?RC[EM[id].rar]:'#333'}"><small>${i+1}</small>${id?esc(EM[id].name):'Empty'}</button>`).join('')}</div>
<h3 class="sub">Emotes <span class="muted">${P.emotes.length}/${EMOTES.length}</span></h3><p class="hint" style="margin-bottom:8px">Click an emote to try it on your character and add it to your wheel.</p><div class="cards">${EMOTES.filter(e=>P.emotes.includes(e.id)).map(e=>itemCard('e',e,'locker')).join('')}</div>
<p class="muted" style="margin-top:14px">Get more in the Shop and from the battle pass.</p></div></div>`;
  }else if(tab==='shop'){
    const sh=dailyShop(),left=new Date();left.setHours(24,0,0,0);const mins=Math.ceil((left-new Date())/60000),hh=Math.floor(mins/60),mm=mins%60;
    const sec=(title,sub,kind,list)=>list.length?`<div class="shsec"><h3 class="sub">${title}</h3>${sub?`<p class="hint" style="margin:-4px 0 10px">${sub}</p>`:''}<div class="cards">${list.map(o=>itemCard(kind,o,'shop')).join('')}</div></div>`:'';
    scr.innerHTML=`<div class="wide"><div class="sechead"><div><h2>Item shop</h2><p class="muted">Shop resets in <b>${hh}h ${mm}m</b>. Everything changes every day.</p></div><span class="coins big">${coinSvg(24)}${P.coins.toLocaleString()}</span></div>
<h3 class="sub">Featured</h3><div class="cards feat">${sh.featured.map(s=>itemCard('s',s,'shop',true)).join('')}</div>
${sec('Pro skins','Headsets on. Jerseys on. Ready for the final circle.','s',sh.pro)}
${sec('Sweat skins','For players who build first and ask questions later.','s',sh.sweat)}
${sec('Classic skins','','s',sh.classic)}
${sec('Victory emotes','Show off after every elimination.','e',sh.victory)}
${sec('Dances','Comes with its own beat.','e',sh.dances)}
${sec('Gliders','','g',sh.gliders)}</div>`;
  }else if(tab==='pass'){
    const cell=(r,track,i)=>{if(!r)return `<div class="bpc empty"></div>`;const got=track==='f'?P.bp.cf.includes(i):P.bp.cp.includes(i),lockd=track==='p'&&!P.bp.prem;
      const rar=r.s?SK[r.s].rar:r.g?GL[r.g].rar:r.e?EM[r.e].rar:'common';
      const pic=r.c?`<div class="coinpic">${coinSvg(44)}<b>${r.c}</b></div>`:`<img alt="" src="${thumb(r.s?'s':r.e?'e':'g',r.s||r.e||r.g)}">`;
      return `<div class="bpc${got?' got':''}${lockd?' locked':''}" style="--rc:${RC[rar]}" title="${esc(rewardName(r))}">${pic}<span>${esc(rewardName(r))}</span>${got?'<i class="tick">✓</i>':lockd?'<i class="lk">🔒</i>':''}</div>`};
    let cols='';for(let i=1;i<=BP_TIERS;i++)cols+=`<div class="bpcol${i===t?' now':''}${i<=t?' reached':''}"><div class="tnum">${i}</div>${cell(BP_FREE[i],'f',i)}${cell(BP_PREM[i],'p',i)}</div>`;
    scr.innerHTML=`<div class="wide"><div class="bphead glass"><div><p class="eyebrow">Season 1</p><h1>Crimson Dawn</h1><p class="muted">Earn XP every match to unlock tiers. Free rewards for everyone, premium rewards with the pass.</p></div>
<div class="bpstat"><div class="tier big"><span>Tier</span><b>${t}</b></div><div><div class="xpbar"><i style="width:${t>=BP_TIERS?100:into/XP_TIER*100}%"></i></div><small class="muted">${t>=BP_TIERS?'All tiers complete!':into+' / '+XP_TIER+' XP to the next tier'}</small></div>
${P.bp.prem?'<span class="owned big">Battle pass owned</span>':`<button class="btn" id="buyPass">Buy battle pass · ${coinSvg(18)} ${BP_PRICE}</button>`}</div></div>
<div class="bptrack"><div class="bplabels"><div></div><div>Free</div><div>Premium</div></div><div class="bpscroll">${cols}</div></div></div>`;
    const bb=$('#buyPass');if(bb)bb.onclick=()=>{SFX.click();buyPass()};
    const sc=$('.bpscroll');sc.scrollLeft=Math.max(0,(t-3)*132);
  }else if(tab==='party'){
    if(!onlineMode||!netReady()){
      scr.innerHTML=`<div class="wide narrow"><div class="glass emptyp"><h2>Party up</h2><p class="muted">${onlineMode?'Connecting to the party server...':'Sign in to your Dominion Games account to play with friends. Offline mode is solo only.'}</p></div></div>`;
    }else if(!MP.code||!MP.party){
      lobbyWatch(true);
      const L=MP.list;
      scr.innerHTML=`<div class="wide narrow"><div class="glass emptyp party"><h2>Play online</h2>
<p class="muted">Join anyone's lobby, no code needed. Up to 8 players per lobby. Bots fill the rest of the match, or the host can pick 1v1.</p>
<div class="prow" style="margin:16px 0 6px"><button class="btn" id="pQuick">Quick join</button><button class="btn dim" id="pCreate">Host a lobby</button></div>
<h3 class="sub">Open lobbies <span class="muted">${L.length}</span></h3>
${MP.listErr?`<p class="muted">Couldn't load lobbies. Check your internet and open this tab again.</p>`:L.length?`<ul class="plist lobbies">${L.map(l=>`<li><img alt="" src="${thumb('s',SK[l.host.s]?l.host.s:'recruit')}"><div class="lmeta"><b>${esc(l.host.n||'Player')}'s lobby</b><small>${l.mode==='duel'?'1v1':'Battle royale'} · ${l.n}/8 players${l.state==='match'?' · in a match':''}</small></div><button class="btn sm${l.n>=8?' dim':''}" data-join="${esc(l.code)}"${l.n>=8?' disabled':''}>${l.n>=8?'Full':'Join'}</button></li>`).join('')}</ul>`:`<p class="muted">No one is hosting right now. Press Host a lobby and anyone who opens this tab can join you.</p>`}
</div></div>`;
      $('#pCreate').onclick=()=>{SFX.click();partyCreate()};
      $('#pQuick').onclick=()=>{SFX.click();quickJoin()};
      $$('[data-join]').forEach(b=>b.onclick=()=>{SFX.click();b.disabled=true;b.textContent='Joining...';partyJoin(b.dataset.join)});
    }else{
      lobbyWatch(false);
      const v=MP.party,mem=Object.entries(v.members||{}).sort((a,b)=>a[0]<b[0]?-1:1),host=partyHost(),mode=v.mode||'br';
      scr.innerHTML=`<div class="wide narrow"><div class="glass emptyp party">
<p class="eyebrow">${host?'Your lobby':'In a lobby'}</p><h2>${esc((mem.find(([k])=>k===v.hk)||[0,{}])[1].n||'Player')}'s lobby</h2><p class="muted">${host?'Your lobby is public. Anyone who opens Party can see it and join.':'You joined. The host starts the match.'}</p>
<h3 class="sub">Players <span class="muted">${mem.length}/8</span></h3>
<ul class="plist">${mem.map(([k,m])=>`<li><img alt="" src="${thumb('s',SK[m.s]?m.s:'recruit')}"><b>${esc(m.n||'Player')}</b>${k===v.hk?'<span class="ptag host">Host</span>':''}${k===MP.key?'<span class="ptag">You</span>':''}</li>`).join('')}</ul>
<h3 class="sub">Mode</h3><div class="seg modesel">${[['br','Battle royale'],['duel','1v1']].map(([m,l])=>`<button data-pmode="${m}" aria-pressed="${mode===m}"${host?'':' disabled'}>${l}</button>`).join('')}</div>
<p class="hint">${mode==='duel'?(mem.length>1?'You two fight each other with the same loadout.':'On your own, 1v1 puts you against a bot.'):'Everyone drops in together. Bots fill the rest of the 51 spots.'}</p>
<div class="prow">${host?'<button class="btn" id="pStart">Start match</button>':v.state==='match'?'<p class="muted">Your party is in a match. You\'ll be in the next one.</p>':'<p class="muted">Waiting for the host to start the match.</p>'}<button class="btn dim" id="pLeave">Leave lobby</button></div></div></div>`;
      $('#pLeave').onclick=()=>{SFX.click();partyLeave()};
      const st=$('#pStart');if(st)st.onclick=()=>{SFX.click();partyStart()};
      $$('[data-pmode]').forEach(b=>b.onclick=()=>{SFX.click();partyMode(b.dataset.pmode)});
    }
  }else{
    const s=S();
    const seg=(key,opts)=>`<div class="seg" data-opt="${key}">${opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(s[key])===String(v)}">${l}</button>`).join('')}</div>`;
    const sl=(key,label,min,max,step,fmt)=>`<div class="opt"><label for="sl-${key}">${label}: <span id="v-${key}">${fmt(s[key])}</span></label><input id="sl-${key}" data-sl="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}"></div>`;
    const pc=v=>Math.round(v*100)+'%';
    scr.innerHTML=`<div class="wide"><div class="sechead"><div><h2>Settings</h2><p class="muted">Saved to your account</p></div><button class="btn dim sm" id="resetSet">Reset to default</button></div>
<div class="set">
<div class="glass box"><h3>Gameplay</h3>
<div class="opt"><label>Edit mode</label>${seg('edit',[['simple','Simple edit'],['normal','Normal edit']])}<p class="hint">Simple: click a square and it's cut out straight away (bottom squares make a door). Normal: pick squares, then press Edit again.</p></div>
<div class="opt"><label>Auto-sprint</label>${seg('autoSprint',[['false','Off'],['true','On']])}</div>
<div class="opt"><label>Damage numbers</label>${seg('dmgNums',[['true','On'],['false','Off']])}</div>
<div class="opt"><label>Bot difficulty</label>${seg('bots',[['easy','Easy'],['mixed','Mixed'],['hard','Hard']])}<p class="hint">Mixed gives you easy, medium, good and elite bots in one match.</p></div>
${sl('sens','Mouse sensitivity',.2,3,.05,v=>(+v).toFixed(2))}
<div class="opt"><label>Invert look up/down</label>${seg('invertY',[['false','Off'],['true','On']])}</div>
${sl('fov','Field of view',65,100,1,v=>v)}
</div>
<div class="glass box"><h3>Graphics and sound</h3>
<div class="opt"><label>Graphics quality</label>${seg('quality',[['high','High'],['low','Low (faster)']])}<p class="hint">Use Low on slower computers. It turns off shadows and smoothing.</p></div>
${sl('vMaster','Master volume',0,1,.05,pc)}${sl('vMusic','Lobby music',0,1,.05,pc)}${sl('vSfx','Game sounds',0,1,.05,pc)}
</div>
<div class="glass box"><h3>Controls</h3><p class="hint">Click a key, then press the new key. Left mouse fires, builds and uses heals. Right mouse aims (and dashes with the Dash blade). The mouse wheel switches slots.</p>
${ACTIONS.map(([a,l])=>`<div class="bind"><span>${l}</span><button class="key" data-bind="${a}">${keyName(s.binds[a])}</button></div>`).join('')}</div>
</div></div>`;
    $$('[data-sl]').forEach(inp=>{const k=inp.dataset.sl,fmt=k==='sens'?v=>(+v).toFixed(2):k==='fov'?v=>v:pc;
      inp.addEventListener('input',e=>{$('#v-'+k).textContent=fmt(e.target.value);if(k.startsWith('v')){s[k]=+e.target.value;AU.vol()}});
      inp.addEventListener('change',e=>{s[k]=+e.target.value;save({settings:s})})});
    $('#resetSet').addEventListener('click',()=>{P.settings=normalize({}).settings;save({settings:P.settings});AU.vol();renderTab();toast('Settings reset')});
  }
}
$('#lobby').addEventListener('click',e=>{
  const t=e.target.closest('button[data-tab],[data-go]');if(t){SFX.click();tab=t.dataset.tab||t.dataset.go;renderTab();$('#scr').scrollTop=0;return}
  const ws=e.target.closest('[data-wslot]');if(ws){SFX.click();const w=[...P.wheel];w[+ws.dataset.wslot]=null;save({wheel:w});renderTab();return}
  const eq=e.target.closest('[data-equip]');if(eq){SFX.click();const[k,id]=eq.dataset.equip.split(':');
    if(k==='e'){previewEmote(id);const w=[...P.wheel];if(!w.includes(id)){let i=w.indexOf(null);if(i<0){w.shift();w.push(id)}else w[i]=id;save({wheel:w});toast(EM[id].name+' added to your emote wheel')}renderTab();return}
    if(k==='s'){save({skin:id});setLobbyChar(id);toast(SK[id].name+' equipped')}else{save({glider:id});toast(GL[id].name+' glider equipped')}renderTab();return}
  const by=e.target.closest('[data-buy]');if(by){SFX.click();const[k,id]=by.dataset.buy.split(':');buy(k,DATA(k,id));return}
  const sb=e.target.closest('.seg[data-opt] button');if(sb){SFX.click();const k=sb.parentElement.dataset.opt,v=sb.dataset.v,s=S();s[k]=v==='true'?true:v==='false'?false:v;save({settings:s});renderTab();return}
  const kb=e.target.closest('[data-bind]');if(kb){$$('.key.wait').forEach(x=>{x.classList.remove('wait');x.textContent=keyName(S().binds[x.dataset.bind])});rebinding=kb.dataset.bind;kb.classList.add('wait');kb.textContent='Press a key'}
});
$('#lobby').addEventListener('pointerover',e=>{if(e.target.closest('button,.card')&&!e.target.closest('button,.card').contains(e.relatedTarget))SFX.hover()});
addEventListener('keydown',e=>{
  if(!rebinding)return;e.preventDefault();
  if(e.code!=='Escape'){const s=S();for(const k in s.binds)if(s.binds[k]===e.code&&k!==rebinding)s.binds[k]=s.binds[rebinding];s.binds[rebinding]=e.code;save({settings:s})}
  rebinding=null;renderTab();
},true);
function buy(kind,o){
  const own=ownsK(kind,o.id);
  if(own){toast('You already own '+o.name);return}
  const can=P.coins>=o.price;
  openDlg(`<div class="dprev" style="--rc:${RC[o.rar]}"><img alt="" src="${thumb(kind,o.id)}"></div>
<div class="dbody2">${rtag(o.rar)}<h2>${esc(o.name)}${kind==='g'?' <span class="muted">glider</span>':''}</h2>${o.bio?`<p class="muted">${esc(o.bio)}</p>`:''}
<p style="margin-top:12px">${can?`Buy for <b>${o.price.toLocaleString()} coins</b>? You'll have ${(P.coins-o.price).toLocaleString()} left.`:`You need <b>${(o.price-P.coins).toLocaleString()} more coins</b>. Win matches to earn them.`}</p>
<div class="row">${can?'<button class="btn" id="dOk">Buy</button>':''}<button class="btn dim" id="dNo">${can?'Cancel':'OK'}</button></div></div>`);
  $('#dNo').onclick=()=>{SFX.click();closeDlg()};
  if(can)$('#dOk').onclick=async()=>{closeDlg();SFX.buy();
    if(kind==='e'){const w=[...P.wheel],i=w.indexOf(null);if(i>=0)w[i]=o.id;else{w.shift();w.push(o.id)}await save({coins:P.coins-o.price,emotes:[...P.emotes,o.id],wheel:w});previewEmote(o.id);tab='locker'}
    else if(kind==='s'){await save({coins:P.coins-o.price,owned:[...P.owned,o.id],skin:o.id});setLobbyChar(o.id)}else await save({coins:P.coins-o.price,gliders:[...P.gliders,o.id],glider:o.id});
    renderTab();toast(o.name+' unlocked and equipped')};
}
function openDlg(h){$('#dlgB').innerHTML=h.startsWith('<div class="dprev"')?h:'<div class="dbody">'+h+'</div>';const d=$('#dlg');try{d.showModal()}catch(e){d.setAttribute('open','')}}
function closeDlg(){const d=$('#dlg');try{d.close()}catch(e){d.removeAttribute('open')}}
function readyUp(){
  const b=$('#ready');b.disabled=true;b.textContent='Joining match...';SFX.ready();
  $('#loading').hidden=false;
  setTimeout(()=>{try{startMatch()}catch(e){console.error(e);toast('Something went wrong starting the match.');showLobby()}$('#loading').hidden=true},120);
}
