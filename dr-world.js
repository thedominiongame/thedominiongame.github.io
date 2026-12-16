/* Dominion Royale: the island, 3D building pieces, physics and ray casting. */
'use strict';
const BT=5, NB=80, NB1=NB+1, WS=BT*NB, LH=3.6, WT=.24, FT=.22, MAXL=24, STEP=.7, EH=1.85, R=.42, SHIP_H=110;
const POIS=[
  {name:'Mountain Heist',x:312,y:82,type:'heist'},
  {name:'Pine Hollow',x:80,y:78,type:'cabins'},
  {name:'Cedar Row',x:190,y:72,type:'town'},
  {name:'Crimson Keep',x:200,y:192,type:'keep'},
  {name:'Sunken Market',x:72,y:202,type:'town'},
  {name:'Old Quarry',x:330,y:198,type:'quarry'},
  {name:'Rust Harbor',x:88,y:328,type:'harbor'},
  {name:'Radio Ridge',x:205,y:325,type:'town'},
  {name:'Saltflat Farms',x:318,y:318,type:'farm'}
];
const LAKES=[[145,262,22],[166,246,15],[262,130,11]];
const FIELDS=[[292,290,26,16],[300,330,22,12]];
const HEIST=[312,82], QUARRY=[330,198];
const MATHP={wood:150,brick:350,metal:500}, MAPHP={wood:240,brick:420,metal:650};
const PAINT=['#efe3cc','#cfdbe3','#ecd0b8','#d9e4c6','#f3ead8','#e6d6e6','#d8cbb5'];
const ROOFC=['#8e3b32','#3f4d5e','#5e4636','#2f5240','#7a5a32','#6b2f3a'];
/* ground type: 0 water, 1 sand, 2 grass, 3 rock, 4 dirt, 5 field, 6 dark grass */
function groundAt(x,y){
  const e=Math.min(x,y,WS-x,WS-y)+vnoise(x*.03,y*.03)*8;
  if(e<9)return 0;if(e<17)return 1;
  for(const[a,b,r]of LAKES){const d=Math.hypot(x-a,y-b)+vnoise(x*.1,y*.1)*3;if(d<r)return 0;if(d<r+3.5)return 1}
  if(Math.hypot(x-QUARRY[0],y-QUARRY[1])<22)return 4;
  for(const f of FIELDS)if(x>f[0]&&x<f[0]+f[2]&&y>f[1]&&y<f[1]+f[3])return 5;
  const dh=Math.hypot(x-HEIST[0],y-HEIST[1]);
  if(dh<62+vnoise(x*.06,y*.06)*14)return dh<20?4:3;
  return vnoise(x*.02+7,y*.02)>.62?6:2;
}
let ROADS=null;
function roads(){
  if(ROADS)return ROADS;const segs=[],seen=new Set();
  for(const p of POIS){const near=POIS.filter(q=>q!==p).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,2);
    for(const q of near){const k=[p.name,q.name].sort().join('|');if(seen.has(k))continue;seen.add(k);segs.push([p.x,p.y,q.x,q.y])}}
  return ROADS=segs;
}
function distSeg(x,y,s){const dx=s[2]-s[0],dy=s[3]-s[1],L=dx*dx+dy*dy;let t=((x-s[0])*dx+(y-s[1])*dy)/L;t=clamp(t,0,1);return Math.hypot(x-s[0]-dx*t,y-s[1]-dy*t)}

/* ---------- pieces ----------
   k: 0 wall on x=cx*BT (runs along y), 1 wall on y=cy*BT (runs along x), 2 floor, 3 ramp or cone.
   mask: 9 bits, a set bit is an open (edited out) tile. Wall tile bit = row*3+col (row 0 at the bottom). */
const pk=(L,k,cx,cy)=>((L*4+k)*NB1+cy)*NB1+cx;
let PC=new Map(), COL=new Uint16Array(NB1*NB1);
function pGet(L,k,cx,cy){if(L<0||L>MAXL||cx<0||cy<0||cx>NB||cy>NB)return null;return PC.get(pk(L,k,cx,cy))||null}
function colHas(cx,cy){return cx>=0&&cy>=0&&cx<=NB&&cy<=NB&&COL[cy*NB1+cx]>0}
function addPiece(o){
  const p=Object.assign({mask:0,owner:0,grow:1,growR:1,col:null,dir:0},o);p.key=pk(p.L,p.k,p.cx,p.cy);
  if(PC.has(p.key))return null;p.max=p.max||p.hp;PC.set(p.key,p);COL[p.cy*NB1+p.cx]++;
  if(typeof G!=='undefined'&&G&&G.dirty)G.dirty.add(p);return p;
}
function delPiece(p){if(PC.get(p.key)!==p)return;PC.delete(p.key);COL[p.cy*NB1+p.cx]--;p.dead=true;if(G&&G.dirty)G.dirty.add(p);if(p.house)p.house.broken=true}
const tileOpen=(p,b)=>(p.mask>>b)&1;
function wallBlocks(p,u,z0,z1){
  const col=clamp(Math.floor(u/(BT/3)),0,2),base=p.L*LH,rh=LH/3*(p.grow<1?p.grow:1);
  for(let r=0;r<3;r++){const a=base+r*rh,b=a+rh;if(b<=z0||a>=z1)continue;if(!tileOpen(p,r*3+col))return true}
  return false;
}
function floorSolidAt(p,lx,ly){return !tileOpen(p,clamp(Math.floor(ly/(BT/3)),0,2)*3+clamp(Math.floor(lx/(BT/3)),0,2))}
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
function centerTop(p,lx,ly){
  if(p.kind==='ramp'){const d=DIRS[p.dir],s=((lx-BT/2)*d[0]+(ly-BT/2)*d[1])/BT+.5;return p.L*LH+clamp(s,0,1)*LH*p.grow}
  return p.L*LH+1.7*(1-Math.max(Math.abs(lx-BT/2),Math.abs(ly-BT/2))/(BT/2))*p.grow;
}
/* surfaces under/around an entity: fl = what it stands on, ledge = blocks walking, ceil = head height limit */
function surf(x,y,feet){
  const out={fl:0,ledge:false,ceil:1e9};
  const cx=Math.floor(x/BT),cy=Math.floor(y/BT);
  if(cx<0||cy<0||cx>=NB||cy>=NB||!COL[cy*NB1+cx])return out;
  const lx=x-cx*BT,ly=y-cy*BT,L0=Math.max(0,Math.floor((feet-LH)/LH)),L1=Math.min(MAXL,Math.floor((feet+EH+LH)/LH));
  const con=(top,bot)=>{if(top<=feet+STEP){if(top>out.fl)out.fl=top}else{if(top<feet+EH-.05)out.ledge=true;if(bot>feet+.3&&bot<out.ceil)out.ceil=bot}};
  for(let L=L0;L<=L1;L++){
    const f=PC.get(pk(L,2,cx,cy));if(f&&f.grow>.5&&floorSolidAt(f,lx,ly))con(L*LH,L*LH-FT);
    const c=PC.get(pk(L,3,cx,cy));if(c&&c.grow>.3){const t=centerTop(c,lx,ly);con(t,t-FT-.1)}
  }
  return out;
}
/* push an entity out of walls and props */
function collideEnt(e){
  const z0=e.h+.2,z1=e.h+EH-.1,Lmin=Math.max(0,Math.floor(z0/LH)),Lmax=Math.min(MAXL,Math.floor(z1/LH)),cx=Math.floor(e.x/BT),cy=Math.floor(e.y/BT),m=R+WT/2;
  for(let pass=0;pass<2;pass++)for(let L=Lmin;L<=Lmax;L++){
    for(let iy=cy-1;iy<=cy+1;iy++)for(let ix=cx-1;ix<=cx+2;ix++){
      const p=PC.get(pk(L,0,ix,iy));if(!p)continue;const X=ix*BT,y0=iy*BT,py=clamp(e.y,y0,y0+BT),dx=e.x-X,dy=e.y-py,d=Math.hypot(dx,dy);
      if(d<m&&wallBlocks(p,py-y0,z0,z1)){if(d<1e-4){e.x=X+(e.px!==undefined&&e.px<X?-m:m)}else{e.x=X+dx/d*m;e.y=py+dy/d*m}}
    }
    for(let iy=cy-1;iy<=cy+2;iy++)for(let ix=cx-1;ix<=cx+1;ix++){
      const p=PC.get(pk(L,1,ix,iy));if(!p)continue;const Y=iy*BT,x0=ix*BT,px=clamp(e.x,x0,x0+BT),dx=e.x-px,dy=e.y-Y,d=Math.hypot(dx,dy);
      if(d<m&&wallBlocks(p,px-x0,z0,z1)){if(d<1e-4){e.y=Y+(e.py!==undefined&&e.py<Y?-m:m)}else{e.x=px+dx/d*m;e.y=Y+dy/d*m}}
    }
  }
  for(const p of propsNear(e.x,e.y,8)){if(p.br<=0||e.h>p.top)continue;const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||.01,mm=R+p.br;if(d<mm){e.x+=dx/d*(mm-d);e.y+=dy/d*(mm-d)}}
  e.x=clamp(e.x,6,WS-6);e.y=clamp(e.y,6,WS-6);
}
function propsNear(x,y,rad){const out=[],b=G.B,nb=G.nb,x0=Math.max(0,Math.floor((x-rad)/b)),x1=Math.min(nb-1,Math.floor((x+rad)/b)),y0=Math.max(0,Math.floor((y-rad)/b)),y1=Math.min(nb-1,Math.floor((y+rad)/b));for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)for(const p of G.bk[j*nb+i])if(!p.dead)out.push(p);return out}

/* ---------- ray casting (bullets, building aim, camera) ---------- */
function rayPieces(ox,oy,oz,dx,dy,dz,max,open){
  let best=max,res=null;
  const H=Math.hypot(dx,dy);
  const check=(cx,cy,t0,t1)=>{
    if(!colHas(cx,cy)&&!colHas(cx+1,cy)&&!colHas(cx,cy+1))return;
    const zA=oz+dz*t0,zB=oz+dz*Math.min(t1,best),lo=Math.min(zA,zB),hi=Math.max(zA,zB);
    const La=Math.max(0,Math.floor(lo/LH)-1),Lb=Math.min(MAXL,Math.floor(hi/LH)+1),x0=cx*BT,y0=cy*BT;
    for(let L=La;L<=Lb;L++){
      const zb=L*LH;
      if(Math.abs(dx)>1e-9)for(const ix of[cx,cx+1]){const p=PC.get(pk(L,0,ix,cy));if(!p)continue;const t=(ix*BT-ox)/dx;if(t<0||t>=best)continue;const y=oy+dy*t,z=oz+dz*t;
        if(y<y0||y>y0+BT||z<zb||z>zb+LH*p.grow)continue;const b=clamp(Math.floor((z-zb)/(LH/3)),0,2)*3+clamp(Math.floor((y-y0)/(BT/3)),0,2);if(open||!tileOpen(p,b)){best=t;res={t,p,b}}}
      if(Math.abs(dy)>1e-9)for(const iy of[cy,cy+1]){const p=PC.get(pk(L,1,cx,iy));if(!p)continue;const t=(iy*BT-oy)/dy;if(t<0||t>=best)continue;const x=ox+dx*t,z=oz+dz*t;
        if(x<x0||x>x0+BT||z<zb||z>zb+LH*p.grow)continue;const b=clamp(Math.floor((z-zb)/(LH/3)),0,2)*3+clamp(Math.floor((x-x0)/(BT/3)),0,2);if(open||!tileOpen(p,b)){best=t;res={t,p,b}}}
      const f=PC.get(pk(L,2,cx,cy));
      if(f&&Math.abs(dz)>1e-9){const Z=oz>zb-FT/2?zb:zb-FT,t=(Z-oz)/dz;if(t>=0&&t<best){const x=ox+dx*t-x0,y=oy+dy*t-y0;if(x>=0&&x<=BT&&y>=0&&y<=BT){const b=clamp(Math.floor(y/(BT/3)),0,2)*3+clamp(Math.floor(x/(BT/3)),0,2);if(open||!tileOpen(f,b)){best=t;res={t,p:f,b}}}}}
      const c=PC.get(pk(L,3,cx,cy));
      if(c){
        const ccx=x0+BT/2,ccy=y0+BT/2;
        const planes=c.kind==='ramp'?[[DIRS[c.dir],LH*c.grow/BT,zb+LH*c.grow/2]]:DIRS.map(d=>[d,-1.7*c.grow/(BT/2),zb+1.7*c.grow]);
        for(const[d,k,z0]of planes){
          /* surface: z = z0 + k * ((x-ccx)*d0 + (y-ccy)*d1) */
          const a=oz-z0-k*((ox-ccx)*d[0]+(oy-ccy)*d[1]),bq=dz-k*(dx*d[0]+dy*d[1]);if(Math.abs(bq)<1e-9)continue;
          const t=-a/bq;if(t<0||t>=best)continue;const x=ox+dx*t-ccx,y=oy+dy*t-ccy;if(Math.abs(x)>BT/2||Math.abs(y)>BT/2)continue;
          if(c.kind==='cone'){const along=x*d[0]+y*d[1],side=Math.abs(x*d[1]-y*d[0]);if(along<side-1e-6)continue}
          best=t;res={t,p:c,b:-1};
        }
      }
    }
  };
  let cx=Math.floor(ox/BT),cy=Math.floor(oy/BT);
  if(H<1e-6){check(cx,cy,0,max);return res}
  const sx=dx>0?1:-1,sy=dy>0?1:-1;
  let tmx=Math.abs(dx)>1e-9?((cx+(sx>0?1:0))*BT-ox)/dx:Infinity,tmy=Math.abs(dy)>1e-9?((cy+(sy>0?1:0))*BT-oy)/dy:Infinity;
  const tdx=Math.abs(dx)>1e-9?BT/Math.abs(dx):Infinity,tdy=Math.abs(dy)>1e-9?BT/Math.abs(dy):Infinity;let t=0;
  for(let k=0;k<200;k++){
    const tn=Math.min(tmx,tmy,max);
    if(cx>=-1&&cy>=-1&&cx<=NB&&cy<=NB)check(cx,cy,t,tn);
    if(best<=tn||tn>=max)break;
    t=tn;if(tmx<tmy){cx+=sx;tmx+=tdx}else{cy+=sy;tmy+=tdy}
  }
  return res;
}
function propTop(p){return p.top}
function rayWorld(ox,oy,oz,dx,dy,dz,max,o){
  o=o||{};let best=max,hit={t:max,kind:null};
  const rp=rayPieces(ox,oy,oz,dx,dy,dz,max,o.open);if(rp){best=rp.t;hit={t:rp.t,kind:'piece',obj:rp.p,b:rp.b}}
  if(o.pieceOnly)return hit;
  if(dz<-1e-6){const t=-oz/dz;if(t>=0&&t<best){best=t;hit={t,kind:'ground'}}}
  const mx=ox+dx*best/2,my=oy+dy*best/2;
  for(const p of propsNear(mx,my,best/2+8)){
    if(p.br<=0)continue;
    for(const[rr,z0,z1]of p.hb){
      const t=rayCyl(ox,oy,oz,dx,dy,dz,p.x,p.y,rr,z0,z1);if(t!==null&&t<best){best=t;hit={t,kind:'prop',obj:p}}
    }
  }
  if(o.ents!==false&&G){
    for(const e of G.ents){
      if(e===o.ignore||!e.alive||e.inBus)continue;
      const ex=e.x-ox,ey=e.y-oy,along=ex*dx+ey*dy;if(along<-1||along>best+1)continue;
      const t1=rayCyl(ox,oy,oz,dx,dy,dz,e.x,e.y,.36,e.h,e.h+1.48);
      const t2=raySph(ox,oy,oz,dx,dy,dz,e.x,e.y,e.h+1.7,.24);
      if(t2!==null&&t2<best&&(t1===null||t2<=t1+.05)){best=t2;hit={t:t2,kind:'ent',obj:e,head:true}}
      else if(t1!==null&&t1<best){best=t1;hit={t:t1,kind:'ent',obj:e,head:false}}
    }
  }
  return hit;
}
function rayCyl(ox,oy,oz,dx,dy,dz,cx,cy,r,z0,z1){
  const fx=ox-cx,fy=oy-cy,A=dx*dx+dy*dy,B=2*(fx*dx+fy*dy),C=fx*fx+fy*fy-r*r;
  if(A<1e-9)return null;const disc=B*B-4*A*C;if(disc<0)return null;
  const sq=Math.sqrt(disc);let t=(-B-sq)/(2*A);
  if(t<0){if(C<0){/* inside the cylinder: hit where we are */const z=oz;return z>=z0&&z<=z1?0:null}return null}
  const z=oz+dz*t;return z>=z0&&z<=z1?t:null;
}
function raySph(ox,oy,oz,dx,dy,dz,cx,cy,cz,r){const fx=ox-cx,fy=oy-cy,fz=oz-cz,b=fx*dx+fy*dy+fz*dz,c=fx*fx+fy*fy+fz*fz-r*r,disc=b*b-c;if(disc<0)return null;const t=-b-Math.sqrt(disc);return t>=0?t:null}

/* ---------- loot ---------- */
function rollRar(table){const w={floor:[50,30,15,4.5,.5],chest:[30,34,24,10,2],rare:[0,0,45,40,15]}[table];let n=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<5;i++){n-=w[i];if(n<=0)return RAR[i]}return 'common'}
function rollWeapon(rar){
  const ok=Object.keys(W).filter(k=>!W[k].only||W[k].only.includes(rar));
  const wts={pump:10,tri:8,ranger:9,reddot:8,swift:11,buzz:10,shred:5,rocket:4,blade:4};
  let n=Math.random()*ok.reduce((a,k)=>a+wts[k],0);for(const k of ok){n-=wts[k];if(n<=0)return {k:'w',id:k,rar,ammo:W[k].mag||0}}
  return {k:'w',id:'swift',rar,ammo:30};
}
function mkHeal(id){const n=id==='bandage'?5:id==='cell'?3:id==='flask'?3:1;const it={k:'h',id,n};if(id==='tank')it.pool=250;return it}
function rollHeal(better){
  const wts=better?{bandage:10,med:10,cell:14,can:14,tonic:12,flask:12,soda:10,tank:5}:{bandage:26,med:12,cell:24,can:10,tonic:8,flask:10,soda:5,tank:1.5};
  let n=Math.random()*Object.values(wts).reduce((a,b)=>a+b,0);for(const k in wts){n-=wts[k];if(n<=0)return mkHeal(k)}return mkHeal('bandage');
}
function rollItem(kind){return Math.random()<.62?rollWeapon(rollRar(kind)):rollHeal(false)}

/* ---------- island generation (same layout every match, loot is random) ---------- */
function genWorld(){
  PC=new Map();COL=new Uint16Array(NB1*NB1);
  const r=mulberry(20261216),rr=(a,b)=>a+r()*(b-a),rint=(a,b)=>Math.floor(rr(a,b+1)),rp=a=>a[Math.floor(r()*a.length)];
  const occ=new Uint8Array(NB*NB),houses=[],props=[],chests=[],drops=[];
  const cellOk=(cx,cy)=>{if(cx<3||cy<3||cx>NB-4||cy>NB-4||occ[cy*NB+cx])return false;const x=cx*BT+BT/2,y=cy*BT+BT/2;if(groundAt(x,y)===0||groundAt(x-2,y-2)===0||groundAt(x+2,y+2)===0)return false;for(const s of roads())if(distSeg(x,y,s)<5.5)return false;return true};
  const free=(x0,y0,w,h,m)=>{for(let y=y0-m;y<y0+h+m;y++)for(let x=x0-m;x<x0+w+m;x++)if(!cellOk(x,y))return false;return true};
  const mark=(x0,y0,w,h,m)=>{for(let y=y0-m;y<y0+h+m;y++)for(let x=x0-m;x<x0+w+m;x++)if(x>=0&&y>=0&&x<NB&&y<NB)occ[y*NB+x]=1};
  const P=(o)=>addPiece(Object.assign({hp:MAPHP[o.mat],max:MAPHP[o.mat],map:true},o));
  const W0=(L,cx,cy,mat,mask,col)=>P({kind:'wall',k:0,L,cx,cy,mat,mask:mask||0,col});
  const W1=(L,cx,cy,mat,mask,col)=>P({kind:'wall',k:1,L,cx,cy,mat,mask:mask||0,col});
  const FL=(L,cx,cy,mat,col)=>P({kind:'floor',k:2,L,cx,cy,mat,col});
  const RA=(L,cx,cy,mat,dir,col)=>P({kind:'ramp',k:3,L,cx,cy,mat,dir,col});
  const chest=(x,y,h,rare)=>chests.push({x,y,h:h||0,rare,open:false});
  const floorLoot=(x,y,h)=>drops.push({x:x+rr(-.6,.6),y:y+rr(-.6,.6),h:h||0,it:rollItem('floor')});
  const DOOR=18,WIN=16;
  function house(x0,y0,w,h,mat,o){
    o=o||{};if(!free(x0,y0,w,h,1))return false;mark(x0,y0,w,h,1);
    const st=o.stories||1,col=mat==='wood'?rp(PAINT):mat==='brick'?'#ffffff':'#dfe5ea',roof=o.roof||rp(ROOFC);
    const doorSide=o.doorSide!==undefined?o.doorSide:rint(0,3),doorAt=doorSide%2===0?x0+rint(0,w-1):y0+rint(0,h-1);
    for(let L=0;L<st;L++){
      const win=()=>r()<.5?WIN:0;
      for(let x=x0;x<x0+w;x++){W1(L,x,y0,mat,L===0&&doorSide===0&&x===doorAt?DOOR:win(),col);W1(L,x,y0+h,mat,L===0&&doorSide===2&&x===doorAt?DOOR:win(),col)}
      for(let y=y0;y<y0+h;y++){W0(L,x0,y,mat,L===0&&doorSide===3&&y===doorAt?DOOR:win(),col);W0(L,x0+w,y,mat,L===0&&doorSide===1&&y===doorAt?DOOR:win(),col)}
    }
    for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){FL(0,x,y,'wood','#c9a77a');for(let L=1;L<=st;L++)if(!(st>1&&L===1&&x===x0&&y===y0))FL(L,x,y,mat==='metal'?'metal':'wood',mat==='metal'?'#dfe5ea':'#b89a72')}
    if(st>1)RA(0,x0,y0,'wood',0,'#b89a72');
    const hs={x:x0*BT,y:y0*BT,w:w*BT,h:h*BT,top:st*LH,roof,flat:!!o.flat};houses.push(hs);
    for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){const p=pGet(st,2,x,y);if(p)p.house=hs}
    const cell=()=>{let x,y;do{x=x0+rint(0,w-1);y=y0+rint(0,h-1)}while(st>1&&x===x0&&y===y0&&w*h>1);return [x*BT+BT/2+rr(-1.2,1.2),y*BT+BT/2+rr(-1.2,1.2)]};
    if(o.chest!==false){const[a,b]=cell();chest(a,b,0,o.rare||r()<.12)}
    if(o.rare2){const[a,b]=cell();chest(a,b,0,true)}
    if(st>1&&r()<.7){const[a,b]=cell();chest(a,b,LH,r()<.25)}
    if(r()<.75){const[a,b]=cell();floorLoot(a,b,0)}
    if(st>1&&r()<.5){const[a,b]=cell();floorLoot(a,b,LH)}
    return true;
  }
  const tryHouse=(cx,cy,spread,n,szs,mats,o)=>{let made=0;for(let a=0;a<80&&made<n;a++){const[w,h]=rp(szs);if(house(cx+rint(-spread,spread)-Math.floor(w/2),cy+rint(-spread,spread)-Math.floor(h/2),w,h,rp(mats),Object.assign({stories:w*h>=4&&r()<.55?2:1},o||{})))made++}};
  for(const p of POIS){
    const cx=Math.floor(p.x/BT),cy=Math.floor(p.y/BT);
    if(p.type==='town')tryHouse(cx,cy,8,11,[[2,2],[3,2],[2,3],[2,1],[3,3]],['wood','wood','brick']);
    else if(p.type==='cabins')tryHouse(cx,cy,7,8,[[2,1],[1,2],[2,2]],['wood'],{roof:'#4a3423'});
    else if(p.type==='heist'){
      house(cx-2,cy-1,4,3,'metal',{rare:true,rare2:true,roof:'#3b4350',doorSide:2,flat:true});
      tryHouse(cx,cy+6,2,2,[[2,1],[1,2]],['brick']);
    }else if(p.type==='keep'){
      const s=8,x0=cx-4,y0=cy-4;mark(x0,y0,s,s,1);
      for(let L=0;L<2;L++)for(let i=0;i<s;i++){
        if(i!==3&&i!==4){W1(L,x0+i,y0,'brick',0,'#ffffff');W1(L,x0+i,y0+s,'brick',0,'#ffffff');W0(L,x0,y0+i,'brick',0,'#ffffff');W0(L,x0+s,y0+i,'brick',0,'#ffffff')}
      }
      const tx=cx-1,ty=cy-1;
      for(let L=0;L<3;L++){for(let i=0;i<2;i++){const m=L===0&&i===0?DOOR:WIN;W1(L,tx+i,ty,'brick',L===0&&i===1?0:m,'#f4e4e4');W1(L,tx+i,ty+2,'brick',m,'#f4e4e4');W0(L,tx,ty+i,'brick',WIN,'#f4e4e4');W0(L,tx+2,ty+i,'brick',WIN,'#f4e4e4')}}
      for(let L=0;L<=3;L++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){const hole=(L===1&&i===0&&j===0)||(L===2&&i===1&&j===1)||(L===3&&i===0&&j===0);if(!hole)FL(L,tx+i,ty+j,L===0?'brick':'wood','#b89a72')}
      RA(0,tx,ty,'wood',0,'#b89a72');RA(1,tx+1,ty+1,'wood',2,'#b89a72');RA(2,tx,ty,'wood',0,'#b89a72');
      houses.push({x:tx*BT,y:ty*BT,w:2*BT,h:2*BT,top:4*LH,roof:'#5a1018',tower:true});
      chest(tx*BT+7.5,ty*BT+2.5,3*LH,true);chest(tx*BT+2.5,ty*BT+7.5,LH,true);chest(x0*BT+5,y0*BT+5,0,false);chest((x0+s)*BT-5,(y0+s)*BT-5,0,false);chest(x0*BT+5,(y0+s)*BT-5,0,r()<.3);
      for(let k=0;k<6;k++)floorLoot(x0*BT+rr(6,s*BT-6),y0*BT+rr(6,s*BT-6),0);
    }else if(p.type==='harbor'){
      tryHouse(cx,cy,4,2,[[3,3],[3,2]],['metal'],{roof:'#46505a',flat:true});
      for(let k=0;k<30;k++){const x=cx+rint(-8,8),y=cy+rint(-8,8),hz=r()<.5;if(!free(x,y,hz?2:1,hz?1:2,0))continue;mark(x,y,hz?2:1,hz?1:2,0);
        const c=rp(['#b23a3a','#2f5d8a','#c9a227','#3f7a4a','#d9d4c7']);
        if(hz){W1(0,x,y,'metal',0,c);W1(0,x+1,y,'metal',0,c);W1(0,x,y+1,'metal',0,c);W1(0,x+1,y+1,'metal',0,c);W0(0,x,y,'metal',0,c);FL(1,x,y,'metal',c);FL(1,x+1,y,'metal',c)}
        else{W0(0,x,y,'metal',0,c);W0(0,x,y+1,'metal',0,c);W0(0,x+1,y,'metal',0,c);W0(0,x+1,y+1,'metal',0,c);W1(0,x,y,'metal',0,c);FL(1,x,y,'metal',c);FL(1,x,y+1,'metal',c)}
        if(r()<.35)chest(x*BT+2.5,y*BT+2.5,0,r()<.2);}
      tryHouse(cx,cy,9,2,[[2,1],[2,2]],['wood']);
    }else if(p.type==='farm'){
      house(cx-3,cy-2,3,2,'wood',{stories:2,roof:'#8a2a22',rare:r()<.5});house(cx+2,cy-1,2,2,'wood',{});
      tryHouse(cx,cy,7,1,[[2,1]],['wood']);
    }else if(p.type==='quarry'){house(cx-1,cy-1,2,1,'wood',{roof:'#4a3423'})}
  }
  let made=0;for(let a=0;a<1200&&made<32;a++){const x=rint(6,NB-9),y=rint(6,NB-9);if(POIS.some(p=>Math.hypot(x*BT-p.x,y*BT-p.y)<40))continue;const[w,h]=rp([[2,1],[1,2],[2,2],[3,2]]);if(house(x,y,w,h,rp(['wood','wood','brick']),{stories:w*h>=4&&r()<.4?2:1}))made++}
  /* props: hb = bullet hit boxes [radius, bottom, top] */
  const okProp=(x,y,pad)=>{const g=groundAt(x,y);if(g===0)return false;const cx=Math.floor(x/BT),cy=Math.floor(y/BT);if(cx<0||cy<0||cx>=NB||cy>=NB||occ[cy*NB+cx])return false;for(const s of roads())if(distSeg(x,y,s)<(pad||5))return false;return true};
  const tree=(x,y,s,kind)=>props.push({t:'tree',kind,x,y,s,hp:130,br:.4*s,top:7*s,hb:[[.4*s,0,2.6*s],[1.5*s,2.2*s,kind==='round'?5.6*s:7*s]],c:hash2(x*7|0,y*3|0)});
  for(let k=0;k<2200;k++){const x=rr(18,WS-18),y=rr(18,WS-18),g=groundAt(x,y);if(g!==2&&g!==6)continue;const nearPine=Math.hypot(x-80,y-78)<60,dense=vnoise(x*.025,y*.025)>.55;if(!nearPine&&!dense&&r()<.8)continue;if(okProp(x,y))tree(x,y,rr(.85,1.4),nearPine||r()<.55?'pine':'round')}
  for(let k=0;k<260;k++){const x=rr(18,WS-18),y=rr(18,WS-18);if(okProp(x,y)){const s=rr(.7,1.5);props.push({t:'rock',x,y,s,hp:240,br:1.05*s,top:1.1*s,hb:[[1.05*s,0,1.1*s]],c:r()})}}
  for(let k=0;k<110;k++){const a=rr(0,6.283),d=rr(28,62),x=HEIST[0]+Math.cos(a)*d,y=HEIST[1]+Math.sin(a)*d;if(Math.abs(angD(a,1.57))<.4)continue;if(okProp(x,y,3)){const s=rr(2.6,5.2);props.push({t:'crag',x,y,s,hp:1e9,br:.95*s,top:s*3.2,hb:[[.95*s,0,s*3.2]],c:r()})}}
  for(let k=0;k<45;k++){const a=rr(0,6.283),d=rr(4,20),x=QUARRY[0]+Math.cos(a)*d,y=QUARRY[1]+Math.sin(a)*d;if(okProp(x,y,2)){const s=rr(.9,1.8);props.push({t:'rock',x,y,s,hp:240,br:1.05*s,top:1.1*s,hb:[[1.05*s,0,1.1*s]],c:r()})}}
  for(let k=0;k<320;k++){const x=rr(18,WS-18),y=rr(18,WS-18),g=groundAt(x,y);if((g===2||g===6)&&okProp(x,y,3))props.push({t:'bush',x,y,s:rr(.8,1.3),hp:40,br:0,top:0,hb:[],c:r()})}
  for(const s of roads()){const L=Math.hypot(s[2]-s[0],s[3]-s[1]);for(let d=20;d<L-20;d+=rr(25,60)){if(r()<.5)continue;const t=d/L,nx=-(s[3]-s[1])/L,ny=(s[2]-s[0])/L,side=r()<.5?-1:1;const x=lerp(s[0],s[2],t)+nx*4.8*side,y=lerp(s[1],s[3],t)+ny*4.8*side;if(okProp(x,y,3.5)||groundAt(x,y)!==0&&!occ[Math.floor(y/BT)*NB+Math.floor(x/BT)])props.push({t:'car',x,y,s:1,a:Math.atan2(s[3]-s[1],s[2]-s[0]),hp:300,br:1.45,top:1.7,hb:[[1.45,0,1.7]],col:rp(['#b23a3a','#2f5d8a','#d9d4c7','#3b3b40','#c9a227','#3f7a4a'])})}}
  props.forEach(p=>p.max=p.hp);
  for(let k=0;k<14;k++){const x=rr(30,WS-30),y=rr(30,WS-30);if(groundAt(x,y)===2&&okProp(x,y))chests.push({x,y,h:0,rare:r()<.2,open:false})}
  return {houses,props,chests,drops};
}

/* ---------- building ---------- */
const BUILD_KINDS=['wall','floor','ramp','cone'];
function buildTarget(e,kind){
  const yaw=e.a,pitch=e.pitch||0,up=-pitch,c=((Math.round(yaw/(Math.PI/2))%4)+4)%4,d=DIRS[c];
  const pcx=Math.floor(e.x/BT),pcy=Math.floor(e.y/BT),feetL=Math.floor((e.h+.4)/LH);
  const lx=e.x-pcx*BT,ly=e.y-pcy*BT;
  /* how far into the cell we are, in the facing direction (0..1) */
  const into=((lx-BT/2)*d[0]+(ly-BT/2)*d[1])/BT+.5;
  let t;
  if(kind==='wall'){
    const L=feetL+(up>.55?1:0);
    if(c===0)t={k:0,cx:pcx+1,cy:pcy,L};else if(c===1)t={k:1,cx:pcx,cy:pcy+1,L};else if(c===2)t={k:0,cx:pcx,cy:pcy,L};else t={k:1,cx:pcx,cy:pcy,L};
  }else{
    let cx=pcx+d[0],cy=pcy+d[1],L=Math.round(e.h/LH);
    const onRamp=e.stand&&e.stand.kind==='ramp'?e.stand:null;
    if(kind==='floor'){if(up>.5){cx=pcx;cy=pcy;L=feetL+1}else if(pitch>.75){cx=pcx;cy=pcy}if(onRamp&&onRamp.dir===c&&!(cx===pcx&&cy===pcy))L=onRamp.L+1}
    if(kind==='ramp'){if(pitch>.6||into<.25&&!onRamp){cx=pcx;cy=pcy;L=Math.floor((e.h+.3)/LH)}else{L=onRamp&&onRamp.dir===c?onRamp.L+1:Math.floor((e.h+.3)/LH)}}
    if(kind==='cone'){if(up>.35){cx=pcx;cy=pcy;L=feetL+1}else L=onRamp&&onRamp.dir===c?onRamp.L+1:Math.round(e.h/LH)}
    t={k:kind==='floor'?2:3,cx,cy,L,dir:c};
  }
  t.L=clamp(t.L,0,MAXL);t.kind=kind;
  if(t.cx<0||t.cy<0||t.cx>=NB+(t.k===0?1:0)||t.cy>=NB+(t.k===1?1:0))return null;
  t.taken=!!pGet(t.L,t.k,t.cx,t.cy);
  return t;
}
function placeBuild(e,kind){
  const t=buildTarget(e,kind);if(!t||t.taken)return false;
  let mat=e.mat;if(e.mats[mat]<10){mat=['wood','brick','metal'].find(m=>e.mats[m]>=10);if(!mat)return 'nomats'}
  e.mats[mat]-=10;
  const p=addPiece({kind,k:t.k,L:t.L,cx:t.cx,cy:t.cy,dir:t.dir||0,mat,hp:MATHP[mat]*.1,max:MATHP[mat],owner:e.id,grow:.12,growR:{wood:1.1,brick:1.8,metal:2.6}[mat]});
  if(p){G.growing.add(p);SFX.build(mat,{x:(t.cx+.5)*BT,y:(t.cy+.5)*BT,h:t.L*LH});if(typeof netPieceAdd==='function')netPieceAdd(p)}
  return !!p;
}
function growPieces(dt){
  for(const p of G.growing){if(p.dead||p.grow>=1){G.growing.delete(p);continue}p.grow=Math.min(1,p.grow+dt/p.growR*.9);p.hp=Math.min(p.max,p.hp+p.max*.9*dt/p.growR);G.dirty.add(p)}
}
function hitPiece(p,d,src){
  if(!p||p.dead)return;p.hp-=d;if(typeof netPieceHp==='function')netPieceHp(p);
  if(p.hp<=0){SFX.breakP(p.mat,pieceCenter(p));delPiece(p);if(G.fxBreak)G.fxBreak(p)}
}
function pieceCenter(p){
  if(p.k===0)return {x:p.cx*BT,y:(p.cy+.5)*BT,h:p.L*LH+LH/2};
  if(p.k===1)return {x:(p.cx+.5)*BT,y:p.cy*BT,h:p.L*LH+LH/2};
  return {x:(p.cx+.5)*BT,y:(p.cy+.5)*BT,h:p.L*LH+(p.k===2?0:LH/2)};
}
/* which tile of a wall or floor a world point is on */
function tileAt(p,x,y,z){
  if(p.k===2){const lx=x-p.cx*BT,ly=y-p.cy*BT;return clamp(Math.floor(ly/(BT/3)),0,2)*3+clamp(Math.floor(lx/(BT/3)),0,2)}
  const u=p.k===0?y-p.cy*BT:x-p.cx*BT;return clamp(Math.floor((z-p.L*LH)/(LH/3)),0,2)*3+clamp(Math.floor(u/(BT/3)),0,2);
}
