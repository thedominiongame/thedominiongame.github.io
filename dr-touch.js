/* Dominion Royale: touch controls for phones and tablets.
   Left thumb: move stick. Right thumb: drag anywhere to look. Buttons for fire, aim, jump, build and edit. */
'use strict';
(function(){
if(!TOUCH.on)return;
document.body.classList.add('touch');
noLock=true;
const B=a=>S().binds[a];
const press=(a,on)=>{const c=B(a);if(!c)return;if(on){keys.add(c);taps.add(c)}else keys.delete(c)};
const tapKey=a=>{const c=B(a);if(c){taps.add(c)}};

const ui=document.createElement('div');ui.id='touch';
ui.innerHTML=`
<div class="tlook" data-look></div>
<div class="tstick" data-stick><div class="tbase"><div class="tknob"></div></div></div>
<button class="tb tfire" data-hold="fire" aria-label="Fire"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6" stroke="currentColor" stroke-width="2"/></svg></button>
<button class="tb tfire2" data-hold="fire" aria-label="Fire"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg></button>
<button class="tb taim" data-tog="aim" aria-label="Aim">AIM</button>
<button class="tb tjump" data-key="jump" aria-label="Jump"><svg viewBox="0 0 24 24"><path d="M12 4 4 13h5v7h6v-7h5z" fill="currentColor"/></svg></button>
<button class="tb trel" data-key="reload" aria-label="Reload"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></button>
<button class="tb tbld" data-key="wall" aria-label="Wall"><svg viewBox="0 0 46 30"><rect x="9" y="3" width="28" height="24" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
<button class="tb tbld" data-key="floor" aria-label="Floor"><svg viewBox="0 0 46 30"><path d="M4 22 16 10h26L30 22z" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
<button class="tb tbld" data-key="ramp" aria-label="Ramp"><svg viewBox="0 0 46 30"><path d="M6 26 40 4v22z" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
<button class="tb tbld" data-key="cone" aria-label="Cone"><svg viewBox="0 0 46 30"><path d="M4 26 23 4l19 22z" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
<button class="tb tedit" data-key="edit" aria-label="Edit">EDIT</button>
<div class="ttop"><button class="tb tsm" data-act="pause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor"/></svg></button><button class="tb tsm" data-act="map" aria-label="Map"><svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><button class="tb tsm" data-act="emote" aria-label="Emotes"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.4" fill="currentColor"/><circle cx="15" cy="10" r="1.4" fill="currentColor"/><path d="M8 14q4 4 8 0" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></div>
<div class="trot"><div><svg viewBox="0 0 24 24" width="64" height="64"><rect x="7" y="2" width="10" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(-90 12 12)"/></svg><b>Turn your phone sideways</b><span>Dominion Royale plays in landscape.</span></div></div>`;
$('#game').appendChild(ui);

/* ---- finger tracking ---- */
const fingers=new Map();/* pointerId -> {kind, x, y, ...} */
const stick=ui.querySelector('[data-stick]'),base=ui.querySelector('.tbase'),knob=ui.querySelector('.tknob');
const R=56;
function stickSet(f,x,y){let dx=x-f.ox,dy=y-f.oy;const l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l}
  knob.style.transform=`translate(${dx}px,${dy}px)`;
  const m=Math.min(1,l/R),dead=.12;
  if(m<dead){TOUCH.jx=TOUCH.jy=0}else{TOUCH.jx=dx/R;TOUCH.jy=dy/R}
  /* push the stick all the way to sprint */
  if(m>.92&&dy<-R*.6)press('sprint',true);else press('sprint',false)}
function stickEnd(){TOUCH.jx=TOUCH.jy=0;knob.style.transform='';base.classList.remove('on');base.style.left=base.style.top='';press('sprint',false)}
function look(f,x,y){
  const dx=x-f.x,dy=y-f.y;f.x=x;f.y=y;if(!G)return;
  if(G.ew){const w=G.ew;w.x+=dx;w.y+=dy;const l=Math.hypot(w.x,w.y);if(l>80){w.x*=80/l;w.y*=80/l}
    const sel=l>18?(Math.round(Math.atan2(w.y,w.x)/(Math.PI/2))+5)%4:w.sel;if(sel!==w.sel){w.sel=sel;drawWheel()}return}
  const s=S().sens*(G.scope?.35:mr?.6:1)*.0052;
  G.yaw+=dx*s;G.pitch=clamp(G.pitch+(S().invertY?-1:1)*dy*s,-1.35,1.35);
}
const vibe=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
let fsTried=false;
function goFull(){if(fsTried)return;fsTried=true;const d=document.documentElement;
  try{const p=(d.requestFullscreen||d.webkitRequestFullscreen||(()=>null)).call(d,{navigationUI:'hide'});if(p&&p.then)p.then(()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch(e){}}).catch(()=>{})}catch(e){}}

ui.addEventListener('pointerdown',e=>{
  e.preventDefault();AU.init();goFull();
  const t=e.target.closest('[data-hold],[data-key],[data-tog],[data-act],[data-stick],[data-look]');if(!t)return;
  try{ui.setPointerCapture(e.pointerId)}catch(x){}
  const f={x:e.clientX,y:e.clientY,el:t};
  if(t.dataset.stick!==undefined){f.kind='stick';f.ox=e.clientX;f.oy=e.clientY;base.classList.add('on');
    const r=stick.getBoundingClientRect();base.style.left=(e.clientX-r.left)+'px';base.style.top=(e.clientY-r.top)+'px'}
  else if(t.dataset.look!==undefined)f.kind='look';
  else{t.classList.add('down');vibe(8);
    if(t.dataset.hold==='fire'){f.kind='fire';ml=true;mlTap=true}
    else if(t.dataset.hold){f.kind='hold';press(t.dataset.hold,true)}
    else if(t.dataset.tog==='aim'){f.kind='btn';mr=!mr;t.classList.toggle('lit',mr)}
    else if(t.dataset.key){f.kind='btn';tapKey(t.dataset.key)}
    else if(t.dataset.act){f.kind='btn';doAct(t.dataset.act)}}
  fingers.set(e.pointerId,f);
},{passive:false});
ui.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;e.preventDefault();
  if(f.kind==='stick')stickSet(f,e.clientX,e.clientY);
  else if(f.kind==='look'||f.kind==='fire')look(f,e.clientX,e.clientY);
},{passive:false});
function up(e){const f=fingers.get(e.pointerId);if(!f)return;fingers.delete(e.pointerId);
  if(f.kind==='stick')stickEnd();
  if(f.el&&f.el.classList)f.el.classList.remove('down');
  if(f.kind==='fire'&&![...fingers.values()].some(g=>g.kind==='fire'))ml=false;
  if(f.kind==='hold')press(f.el.dataset.hold,false);
  if(G&&G.ew&&f.kind==='look')closeWheel(true);
}
ui.addEventListener('pointerup',up);ui.addEventListener('pointercancel',up);
ui.addEventListener('contextmenu',e=>e.preventDefault());

function doAct(a){
  if(!G||G.over)return;
  if(a==='pause'){pause(true);release()}
  else if(a==='map')toggleMap();
  else if(a==='emote'){if(G.ew)closeWheel(false);else openWheel()}
}
function release(){fingers.clear();stickEnd();ml=false;mr=false;ui.querySelectorAll('.down,.lit').forEach(b=>b.classList.remove('down','lit'))}

/* tap a slot to hold it; tap the materials to swap */
$('#bar').addEventListener('pointerdown',e=>{const s=e.target.closest('.slot');if(!s||!G||!G.me)return;e.preventDefault();
  const i=[...s.parentNode.children].indexOf(s);G.build=null;if(i===0)select(G.me,0);else select(G.me,i);vibe(8)});
$('#mats').addEventListener('pointerdown',e=>{e.preventDefault();tapKey('mat')});
/* the pick-up prompt is a button too */
$('#prompt').addEventListener('pointerdown',e=>{e.preventDefault();press('use',true);vibe(8)});
const promptUp=()=>press('use',false);
$('#prompt').addEventListener('pointerup',promptUp);$('#prompt').addEventListener('pointercancel',promptUp);$('#prompt').addEventListener('pointerleave',promptUp);
/* emote wheel: tap an emote */
$('#ewheel').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-ew]');if(b){e.preventDefault();e.stopPropagation();playWheel(+b.dataset.ew)}});

/* keep buttons in step with the game each frame */
let lastK='';
(function sync(){requestAnimationFrame(sync);
  if(!G||$('#game').hidden){if(fingers.size)release();return}
  const me=G.me,live2=me&&me.alive&&!G.over;
  const k=[!!G.build,!!G.edit,me&&me.inBus,me&&me.sky,live2,!$('#pause').hidden,!$('#mapo').hidden].join();
  if(k!==lastK){lastK=k;ui.dataset.st=(me&&me.inBus)?'bus':(me&&me.sky)?'sky':G.build?'build':G.edit?'edit':'ground';
    ui.classList.toggle('off',!live2||!$('#pause').hidden||!$('#mapo').hidden);
    if(!$('#pause').hidden||!$('#mapo').hidden)release()}
  ui.querySelectorAll('.tbld').forEach(b=>b.classList.toggle('lit',G.build===b.dataset.key));
  ui.querySelector('.tedit').classList.toggle('lit',!!G.edit);
  const aim=ui.querySelector('.taim');if(aim.classList.contains('lit')!==mr)aim.classList.toggle('lit',mr);
})();
})();
