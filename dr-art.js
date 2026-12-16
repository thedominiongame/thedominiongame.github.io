/* Dominion Royale: shared helpers, game data, 3D characters, gliders and sound.
   Everything here is original to Dominion Royale. */
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, rand=(a,b)=>a+Math.random()*(b-a), ri=(a,b)=>Math.floor(rand(a,b+1)), pick=a=>a[Math.random()*a.length|0];
const angD=(a,b)=>{let d=b-a;while(d>Math.PI)d-=6.283185;while(d<-Math.PI)d+=6.283185;return d};
const mulberry=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const shade=(hex,a)=>{const n=parseInt(hex.slice(1),16);const f=v=>Math.round(a<0?v*(1+a):v+(255-v)*a);return '#'+[n>>16,(n>>8)&255,n&255].map(f).map(v=>v.toString(16).padStart(2,'0')).join('')};
const hash2=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const vnoise=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);return lerp(lerp(hash2(xi,yi),hash2(xi+1,yi),u),lerp(hash2(xi,yi+1),hash2(xi+1,yi+1),u),v)};
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3000)}
const HAS3=typeof THREE!=='undefined';

/* ================= items ================= */
const RAR=['common','uncommon','rare','epic','legendary'];
const RNAME={common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',legendary:'Legendary'};
const RC={common:'#a4a9b0',uncommon:'#4cc05f',rare:'#3d8bff',epic:'#b45cff',legendary:'#f2a531'};
const RM={common:1,uncommon:1.06,rare:1.12,epic:1.19,legendary:1.26};
const RRL={common:1,uncommon:.95,rare:.9,epic:.85,legendary:.8};
const W={
  pump:  {name:'Breaker pump',     cls:'shotgun',dmg:11, pel:10,rate:1.05,mag:5,  rel:4.4,spr:.075,aspr:.05,range:15, fall:.7,pref:5,head:1.5},
  tri:   {name:'Tri-mag shotgun',  cls:'shotgun',dmg:8,  pel:8, rate:.42, mag:3,  rel:1.3,spr:.07,aspr:.048,range:14, fall:.65,pref:5,head:1.5},
  ranger:{name:'Ranger shotgun',   cls:'shotgun',dmg:6.5,pel:8, rate:.7,  mag:8,  rel:3.3,spr:.035,aspr:.022,range:24, fall:.55,pref:9,head:1.5},
  reddot:{name:'Red-dot rifle',    cls:'rifle',  dmg:33, pel:1, rate:.22, mag:25, rel:2.3,spr:.018,aspr:.002,range:110,scope:1,pref:28,head:1.75},
  swift: {name:'Swift rifle',      cls:'rifle',  dmg:26, pel:1, rate:.12, mag:30, rel:2.1,spr:.014,aspr:.006,range:80,pref:20,head:1.6},
  buzz:  {name:'Buzz SMG',         cls:'smg',    dmg:15, pel:1, rate:.065,mag:35, rel:1.9,spr:.035,range:22, fall:.45,pref:8,head:1.5},
  shred: {name:'Shredder minigun', cls:'minigun',dmg:16, pel:1, rate:.055,mag:150,rel:4.5,spr:.03, range:55, spin:.7,pref:16,head:1.5,only:['epic','legendary']},
  rocket:{name:'Rocket launcher',  cls:'rocket', dmg:95, pel:1, rate:1.6, mag:1,  rel:3,  spr:.004,range:90, proj:1,splash:4.5,pref:18,only:['epic','legendary']},
  blade: {name:'Dash blade',       cls:'blade',  dmg:52, rate:.5, range:2.9,melee:1,pref:2,only:['epic']}
};
const HEAL={
  bandage:{name:'Bandages',        rar:'common',   stack:15,use:3.5,hp:30,cap:100},
  med:    {name:'Med kit',         rar:'common',   stack:3, use:9,  hp:100,cap:100},
  cell:   {name:'Shield cell',     rar:'common',   stack:6, use:2,  sh:20,cap:50},
  can:    {name:'Shield canister', rar:'rare',     stack:2, use:5,  sh:60,cap:100},
  tonic:  {name:'Turbo tonic',     rar:'rare',     stack:2, use:1.5,any:20,boost:30},
  flask:  {name:'Heal flask',      rar:'rare',     stack:6, throw:1,any:25},
  soda:   {name:'Regen soda',      rar:'epic',     stack:2, use:2,  regen:100},
  tank:   {name:'Heal tank',       rar:'legendary',stack:1, drink:1,pool:250}
};

/* ================= cosmetics ================= */
/* src: shop (buy with coins), bp-free / bp-prem (battle pass), free (default) */
const SKINS=[
 {id:'recruit',name:'Recruit',rar:'common',price:0,src:'free',bio:'Ready for the first drop.',
  skin:'#c99671',hair:['short','#4a3324'],eyes:'#5b3a22',top:['jacket','#55663f','#d8d0bd'],legs:'#4a4538',boots:'#2b241e',gloves:'#2f2f2f',head:['none'],x:{belt:'#2a2420',backpack:'#5e5440'}},
 {id:'scout',name:'Trail Scout',rar:'uncommon',price:500,src:'shop',bio:'Knows every path through Pine Hollow.',
  skin:'#f0c7a0',hair:['ponytail','#7a4a22'],eyes:'#3e6b47',top:['jacket','#a3322a','#262626'],legs:'#33507a',boots:'#6b4a2b',gloves:null,head:['beanie','#e07a1f'],x:{backpack:'#3d5a33',belt:'#3a2a1a'}},
 {id:'sand',name:'Sandstorm',rar:'uncommon',price:500,src:'shop',bio:'Crossed the salt flats on foot.',
  skin:'#c48a5c',hair:['short','#2b1d12'],eyes:'#2b1d12',top:['wrap','#d9c08f','#8a5a2b'],legs:'#b9a072',boots:'#6b4a2b',gloves:'#8a5a2b',head:['bandana','#d9c08f'],x:{mask:'#d9c08f',goggles:'#3d8bff',backpack:'#8a5a2b'}},
 {id:'ember',name:'Ember',rar:'rare',price:800,src:'shop',bio:'Leaves scorch marks wherever she lands.',
  skin:'#e8b48f',hair:['long','#b3361f'],eyes:'#7a4a1a',top:['jacket','#3b1d17','#ff8a3d'],legs:'#2a1d1a',boots:'#1b1311',gloves:'#3b1d17',head:['none'],x:{goggles:'#ffb347',gogglesUp:true,belt:'#5a2a1a'}},
 {id:'frost',name:'Frostbite',rar:'rare',price:800,src:'shop',bio:'Never feels the cold.',
  skin:'#f3d6c4',hair:['short','#e8eef5'],eyes:'#4aa3df',top:['parka','#e9f1f8','#c9d6e2'],legs:'#2e4057',boots:'#d9e2ea',gloves:'#4aa3df',head:['hood','#e9f1f8'],x:{scarf:'#4aa3df',goggles:'#7ee8fa'}},
 {id:'tide',name:'Riptide',rar:'rare',price:800,src:'shop',bio:'First to Rust Harbor, every time.',
  skin:'#8d5a3b',hair:['bun','#1c1410'],eyes:'#2a1a10',top:['suit','#147a8a','#f2e2b6'],legs:'#0f5560',boots:'#0d3d47',gloves:'#0d3d47',head:['bandana','#f2e2b6'],x:{belt:'#f2e2b6'}},
 {id:'neon',name:'Neon Drift',rar:'rare',price:800,src:'shop',bio:'Lights up the storm.',
  skin:'#7a4d33',hair:['spiky','#b45cff'],eyes:'#2a1a10',top:['hoodie','#3b1f6b','#00e5ff'],legs:'#1a1a24',boots:'#f2f0ee',gloves:null,head:['cap','#00e5ff','back'],x:{}},
 {id:'viper',name:'Viper',rar:'epic',price:1200,src:'shop',bio:'Strikes from the tall grass.',
  skin:'#b07a55',hair:['short','#111111'],eyes:'#e9ff70',top:['armor','#2d6a4f','#1b4332'],legs:'#1b2a22',boots:'#111111',gloves:'#111111',head:['hood','#1b4332'],x:{mask:'#111111',glow:'#e9ff70',belt:'#b7e4c7'}},
 {id:'phantom',name:'Phantom',rar:'epic',price:1200,src:'shop',bio:'Nobody has seen the face behind the mask.',
  skin:'#d8b49a',hair:['none'],eyes:'#ff3b3f',top:['suit','#1d1c22','#e5383b'],legs:'#16151a',boots:'#0d0d10',gloves:'#16151a',head:['hood','#111015'],x:{face:'#f2f0ee',glow:'#ff3b3f',cape:'#7a0f16',scarf:'#e5383b'}},
 {id:'ironclad',name:'Ironclad',rar:'epic',price:1200,src:'shop',bio:'Walks through walls. Literally.',metal:true,
  skin:'#c99671',hair:['none'],eyes:'#333333',top:['armor','#9aa3ad','#4a5259'],legs:'#4a5259',boots:'#7d8790',gloves:'#7d8790',head:['knight','#9aa3ad'],x:{plume:'#e5383b',pads:'#9aa3ad'}},
 {id:'goldrush',name:'Gold Rush',rar:'legendary',price:2000,src:'shop',bio:'Cracked the Mountain Heist vault and kept the gold.',metal:true,
  skin:'#a8714f',hair:['none'],eyes:'#333333',top:['armor','#d4a017','#3b2c06'],legs:'#2b2205',boots:'#d4a017',gloves:'#d4a017',head:['helmet','#d4a017'],x:{visor:'#fff6c2',cape:'#f2d24b',pads:'#d4a017'}},
 {id:'warden',name:'Crimson Warden',rar:'legendary',price:2000,src:'shop',bio:'Guardian of Crimson Keep.',
  skin:'#e6c0a3',hair:['long','#f2f0ee'],eyes:'#ff3b3f',top:['suit','#7a0f16','#f2f0ee'],legs:'#1a0507',boots:'#1a0507',gloves:'#1a0507',head:['none'],x:{coat:'#7a0f16',pads:'#2a2228',cape:'#a4161a',belt:'#d4a017',glow:'#ff3b3f'}},
 {id:'medic',name:'Field Medic',rar:'uncommon',price:500,src:'shop',bio:'Patches up the squad mid-fight.',
  skin:'#d9a37e',hair:['bun','#3a2416'],eyes:'#3a2416',top:['jacket','#f2f0ee','#e5383b'],legs:'#3d4a5c',boots:'#222222',gloves:'#7ee8fa',head:['cap','#e5383b'],x:{backpack:'#f2f0ee',belt:'#e5383b'}},
 {id:'lumber',name:'Timberjack',rar:'uncommon',price:500,src:'shop',bio:'Can clear a forest before the storm closes.',
  skin:'#c08a63',hair:['curly','#5a2e14'],eyes:'#3a2416',top:['jacket','#b3261e','#222222'],legs:'#2f4a6b',boots:'#6b4a2b',gloves:'#8a5a2b',head:['beanie','#2f2f2f'],x:{belt:'#3a2a1a',backpack:'#6b4a2b'}},
 {id:'skater',name:'Kickflip',rar:'uncommon',price:500,src:'shop',bio:'Never walks when there is a ramp nearby.',
  skin:'#8d5a3b',hair:['short','#1c1410'],eyes:'#2a1a10',top:['hoodie','#f2a531','#222222'],legs:'#3a3a44',boots:'#f2f0ee',gloves:null,head:['cap','#3d8bff','back'],x:{}},
 {id:'coral',name:'Coral Reef',rar:'rare',price:800,src:'shop',bio:'Swims every lake on the island.',
  skin:'#f0c7a0',hair:['long','#ff7a8a'],eyes:'#1fa3a3',top:['suit','#1fa3a3','#ff7a8a'],legs:'#0f6b6b',boots:'#ff7a8a',gloves:null,head:['none'],x:{goggles:'#ff7a8a',gogglesUp:true,belt:'#ffd166'}},
 {id:'circuit',name:'Circuit',rar:'rare',price:800,src:'shop',bio:'Hacked the drop ship once. Just for fun.',
  skin:'#5c3a26',hair:['mohawk','#4cc05f'],eyes:'#4cc05f',top:['armor','#1a1f24','#4cc05f'],legs:'#11161a',boots:'#4cc05f',gloves:'#11161a',head:['none'],x:{visor:'#4cc05f',glow:'#4cc05f',pads:'#2a3238'}},
 {id:'bloom',name:'Night Bloom',rar:'rare',price:800,src:'shop',bio:'Only comes out after sunset.',
  skin:'#e6c0a3',hair:['ponytail','#2a1640'],eyes:'#b45cff',top:['parka','#2a1640','#e07ad8'],legs:'#1a0f2a',boots:'#e07ad8',gloves:'#2a1640',head:['hood','#2a1640'],x:{scarf:'#e07ad8',glow:'#e07ad8'}},
 {id:'outlaw',name:'Dust Outlaw',rar:'epic',price:1200,src:'shop',bio:'Wanted in every town on the island.',
  skin:'#c48a5c',hair:['long','#2b1d12'],eyes:'#2b1d12',top:['wrap','#6b4a2b','#c9a26b'],legs:'#3a2e22',boots:'#4a3020',gloves:'#4a3020',head:['bandana','#8a1f1f'],x:{mask:'#8a1f1f',coat:'#5a3d22',belt:'#c9a26b'}},
 {id:'glacier',name:'Glacier Knight',rar:'epic',price:1200,src:'shop',bio:'Armour carved from mountain ice.',metal:true,
  skin:'#f3d6c4',hair:['none'],eyes:'#7ee8fa',top:['armor','#bfe6f5','#4a90b8'],legs:'#4a90b8',boots:'#bfe6f5',gloves:'#bfe6f5',head:['knight','#bfe6f5'],x:{plume:'#7ee8fa',pads:'#bfe6f5',cape:'#4a90b8',glow:'#7ee8fa'}},
 {id:'jester',name:'Wildcard',rar:'epic',price:1200,src:'shop',bio:'Nobody knows what Wildcard will do next. Not even Wildcard.',
  skin:'#f0c7a0',hair:['spiky','#b45cff'],eyes:'#f2a531',top:['suit','#b45cff','#f2a531'],legs:'#f2a531',boots:'#b45cff',gloves:'#f2f0ee',head:['none'],x:{face:'#f2f0ee',scarf:'#f2a531',cape:'#b45cff'}},
 {id:'solar',name:'Solar Flare',rar:'legendary',price:2000,src:'shop',bio:'Burns brighter than the storm.',metal:true,
  skin:'#a8714f',hair:['none'],eyes:'#ffd166',top:['armor','#ff8a3d','#3b1d17'],legs:'#3b1d17',boots:'#ff8a3d',gloves:'#ffd166',head:['helmet','#ff8a3d'],x:{visor:'#ffd166',glow:'#ffd166',pads:'#ffd166',cape:'#ff6b35'}},
 {id:'shadow',name:'Shadow Fox',rar:'legendary',price:2000,src:'shop',bio:'Silent, quick, and always one step ahead.',
  skin:'#d8b49a',hair:['spiky','#ff6b35'],eyes:'#ff6b35',top:['suit','#16151a','#ff6b35'],legs:'#16151a',boots:'#0d0d10',gloves:'#ff6b35',head:['hood','#16151a'],x:{mask:'#16151a',glow:'#ff6b35',scarf:'#ff6b35',belt:'#ff6b35'}},
 /* sweat skins */
 {id:'zeroping',name:'Zero Ping',rar:'epic',price:1200,src:'shop',cat:'sweat',bio:'Edits faster than you can blink.',
  skin:'#e0ac85',hair:['short','#111111'],eyes:'#2a1a10',top:['hoodie','#111111','#f2f0ee'],legs:'#1a1a1a',boots:'#f2f0ee',gloves:'#111111',head:['cap','#111111','back'],x:{headset:'#1a1a1a',mic:'#ff3b3f',mask:'#111111'}},
 {id:'tryhard',name:'Tryhard',rar:'rare',price:800,src:'shop',cat:'sweat',bio:'Plays every match like it is the world final.',
  skin:'#c99671',hair:['spiky','#f2f0ee'],eyes:'#3d8bff',top:['hoodie','#f2f0ee','#111111'],legs:'#111111',boots:'#111111',gloves:null,head:['none'],x:{headset:'#f2f0ee',mic:'#3d8bff'}},
 {id:'boxer',name:'Box Fighter',rar:'rare',price:800,src:'shop',cat:'sweat',bio:'Lives inside a one-by-one.',
  skin:'#8d5a3b',hair:['short','#1c1410'],eyes:'#2a1a10',top:['hoodie','#2bd96b','#111111'],legs:'#1a1a1a',boots:'#2bd96b',gloves:'#111111',head:['cap','#111111'],x:{headset:'#111111',mic:'#2bd96b'}},
 {id:'editq',name:'Edit Queen',rar:'epic',price:1200,src:'shop',cat:'sweat',bio:'Window, door, gone.',
  skin:'#f0c7a0',hair:['ponytail','#111111'],eyes:'#ff4fa3',top:['hoodie','#ff4fa3','#111111'],legs:'#111111',boots:'#ff4fa3',gloves:null,head:['none'],x:{headset:'#111111',mic:'#ff4fa3',shades:'#ff4fa3'}},
 {id:'cracked',name:'Cracked',rar:'legendary',price:2000,src:'shop',cat:'sweat',bio:'Ninety-degrees to the sky before you can reload.',
  skin:'#d8b49a',hair:['spiky','#b45cff'],eyes:'#b45cff',top:['suit','#0d0d10','#b45cff'],legs:'#0d0d10',boots:'#b45cff',gloves:'#0d0d10',head:['hood','#0d0d10'],x:{shades:'#b45cff',glow:'#b45cff',scarf:'#b45cff',headset:'#0d0d10',mic:'#b45cff',cape:'#2a0f40'}},
 {id:'sweatlord',name:'Sweat Lord',rar:'legendary',price:2000,src:'shop',cat:'sweat',bio:'Has never once landed anywhere quiet.',metal:true,
  skin:'#a8714f',hair:['mohawk','#00e5ff'],eyes:'#00e5ff',top:['armor','#16181c','#00e5ff'],legs:'#0d0f12',boots:'#00e5ff',gloves:'#16181c',head:['none'],x:{glow:'#00e5ff',mask:'#16181c',shades:'#00e5ff',headset:'#16181c',mic:'#00e5ff',pads:'#16181c'}},
 /* pro skins */
 {id:'procrimson',name:'Crimson Pro',rar:'rare',price:800,src:'shop',cat:'pro',bio:'Team Crimson. Season 1 champions.',
  skin:'#c99671',hair:['short','#2b1d12'],eyes:'#2b1d12',top:['tee','#e5383b','#f2f0ee'],legs:'#111111',boots:'#f2f0ee',gloves:null,head:['cap','#e5383b','back'],x:{jersey:'#f2f0ee',headset:'#111111',mic:'#e5383b'}},
 {id:'profrost',name:'Frost Pro',rar:'rare',price:800,src:'shop',cat:'pro',bio:'Team Frost. Ice cold in the endgame.',
  skin:'#f3d6c4',hair:['curly','#e8eef5'],eyes:'#4aa3df',top:['tee','#3d8bff','#f2f0ee'],legs:'#1d2a44',boots:'#f2f0ee',gloves:null,head:['none'],x:{jersey:'#f2f0ee',headset:'#f2f0ee',mic:'#7ee8fa'}},
 {id:'caster',name:'The Caster',rar:'uncommon',price:500,src:'shop',cat:'pro',bio:'"And they take the final circle!"',
  skin:'#8d5a3b',hair:['short','#111111'],eyes:'#2a1a10',top:['suit','#2a2a31','#e5383b'],legs:'#2a2a31',boots:'#111111',gloves:null,head:['none'],x:{headset:'#111111',mic:'#f2f0ee'}},
 {id:'streamer',name:'Live Streamer',rar:'epic',price:1200,src:'shop',cat:'pro',bio:'Ten thousand viewers. Zero pressure.',
  skin:'#e0ac85',hair:['curly','#5a2e14'],eyes:'#b45cff',top:['hoodie','#6b2bd6','#00e5ff'],legs:'#1a1a24',boots:'#00e5ff',gloves:null,head:['none'],x:{headset:'#f2f0ee',mic:'#00e5ff',glow:'#00e5ff'}},
 {id:'captain',name:'Team Captain',rar:'epic',price:1200,src:'shop',cat:'pro',bio:'Calls every rotation.',
  skin:'#5c3a26',hair:['short','#111111'],eyes:'#2a1a10',top:['tee','#111111','#f2c94c'],legs:'#111111',boots:'#f2c94c',gloves:'#111111',head:['none'],x:{jersey:'#f2c94c',headset:'#f2c94c',mic:'#f2c94c',shades:'#222222'}},
 {id:'champ',name:'World Champ',rar:'legendary',price:2000,src:'shop',cat:'pro',bio:'Lifted the trophy. Kept the crown.',metal:true,
  skin:'#c99671',hair:['short','#1c1410'],eyes:'#f2c94c',top:['armor','#f2c94c','#111111'],legs:'#111111',boots:'#f2c94c',gloves:'#111111',head:['crown','#f2c94c'],x:{jersey:'#111111',headset:'#111111',mic:'#f2c94c',shades:'#111111',cape:'#f2c94c',glow:'#f2c94c'}},
 {id:'void',name:'Void Walker',rar:'legendary',price:2000,src:'shop',bio:'Stepped out of the storm and never went back.',
  skin:'#d8b49a',hair:['none'],eyes:'#b45cff',top:['suit','#0b0b14','#7a2bd6'],legs:'#0b0b14',boots:'#0b0b14',gloves:'#7a2bd6',head:['hood','#0b0b14'],x:{face:'#120a24',glow:'#c77dff',cape:'#3a0f6b',pads:'#2a1640',scarf:'#7a2bd6'}},
 /* battle pass */
 {id:'dawn',name:'Dawnbreaker',rar:'epic',price:0,src:'bp-prem',bio:'Season 1 battle pass. The first light of Crimson Dawn.',
  skin:'#f0c7a0',hair:['mohawk','#ff6b35'],eyes:'#f2a531',top:['armor','#f2a531','#5a1018'],legs:'#5a1018',boots:'#2a0a0e',gloves:'#2a0a0e',head:['none'],x:{pads:'#f2a531',cape:'#ff6b35',goggles:'#ffd166',gogglesUp:true}},
 {id:'signal',name:'Night Signal',rar:'rare',price:0,src:'bp-prem',bio:'Season 1 battle pass. Broadcasts from Radio Ridge.',
  skin:'#5c3a26',hair:['curly','#111111'],eyes:'#2a1a10',top:['hoodie','#111827','#3d8bff'],legs:'#1f2937',boots:'#3d8bff',gloves:null,head:['helmet','#111827'],x:{visor:'#3d8bff'}},
 {id:'volt',name:'Volt Runner',rar:'rare',price:0,src:'bp-free',bio:'Season 1 battle pass, free track.',
  skin:'#e0ac85',hair:['spiky','#ffe14d'],eyes:'#1d3557',top:['jacket','#1d3557','#ffe14d'],legs:'#14213d',boots:'#ffe14d',gloves:null,head:['none'],x:{goggles:'#ffe14d',gogglesUp:true,belt:'#ffe14d'}},
 {id:'ash',name:'Ash Ranger',rar:'epic',price:0,src:'bp-prem',bio:'Season 1 battle pass. Survived every storm.',
  skin:'#d6a77a',hair:['short','#3a3a3a'],eyes:'#3a3a3a',top:['parka','#5a5a52','#8a8a7a'],legs:'#3a3a34',boots:'#222222',gloves:'#222222',head:['hood','#5a5a52'],x:{mask:'#2a2a2a',backpack:'#3a3a34',goggles:'#e5383b',scarf:'#8a8a7a'}},
 {id:'copper',name:'Copperhead',rar:'epic',price:0,src:'bp-prem',bio:'Season 1 battle pass. Forged in Old Quarry.',metal:true,
  skin:'#b98860',hair:['ponytail','#2a1408'],eyes:'#b87333',top:['armor','#b87333','#2a2a2a'],legs:'#2a2a2a',boots:'#b87333',gloves:'#b87333',head:['none'],x:{pads:'#b87333',mask:'#b87333'}},
 {id:'sovereign',name:'Crimson Sovereign',rar:'legendary',price:0,src:'bp-prem',bio:'Season 1 battle pass, final tier. Rules the island.',metal:true,
  skin:'#efd2bd',hair:['long','#0b0b0d'],eyes:'#ff3b3f',top:['armor','#e5383b','#0b0b0d'],legs:'#0b0b0d',boots:'#e5383b',gloves:'#0b0b0d',head:['crown','#f2c94c'],x:{cape:'#e5383b',pads:'#0b0b0d',coat:'#0b0b0d',glow:'#ff3b3f'}}
];
for(const s of SKINS){if(!s.cat)s.cat=['viper','phantom','neon','shadow','circuit','jester'].includes(s.id)?'sweat':'classic'}
const SK=Object.fromEntries(SKINS.map(s=>[s.id,s]));
/* emotes: cat victory or dance; loop = keeps going until you move */
const EMOTES=[
 {id:'wave',name:'Hey There',rar:'common',price:0,src:'free',cat:'victory',dur:2.4,snap:.5},
 {id:'cheer',name:'Fist Pump',rar:'common',price:0,src:'free',cat:'victory',dur:2.6,snap:.3},
 {id:'salute',name:'Salute',rar:'uncommon',price:0,src:'bp-free',cat:'victory',dur:2.2,snap:1},
 {id:'robot',name:'Circuit Breaker',rar:'rare',price:0,src:'bp-prem',cat:'dance',loop:true,snap:.4},
 {id:'clap',name:'Slow Clap',rar:'uncommon',price:300,src:'shop',cat:'victory',dur:3,snap:.11},
 {id:'flex',name:'Power Flex',rar:'uncommon',price:300,src:'shop',cat:'victory',dur:2.5,snap:.3},
 {id:'laugh',name:'Belly Laugh',rar:'uncommon',price:300,src:'shop',cat:'victory',dur:2.6,snap:.4},
 {id:'bow',name:'Take a Bow',rar:'rare',price:500,src:'shop',cat:'victory',dur:2.4,snap:1},
 {id:'trophy',name:'Trophy Lift',rar:'epic',price:800,src:'shop',cat:'victory',dur:2.8,snap:.2},
 {id:'spin',name:'Tornado Spin',rar:'rare',price:500,src:'shop',cat:'victory',dur:2.4,snap:.15},
 {id:'hype',name:'Hype Jumps',rar:'rare',price:500,src:'shop',cat:'dance',loop:true,snap:.4},
 {id:'shuffle',name:'Step Shuffle',rar:'rare',price:500,src:'shop',cat:'dance',loop:true,snap:.2},
 {id:'headbang',name:'Headbanger',rar:'epic',price:800,src:'shop',cat:'dance',loop:true,snap:.2},
 {id:'groove',name:'Crimson Groove',rar:'epic',price:800,src:'shop',cat:'dance',loop:true,snap:.3},
 {id:'swim',name:'Land Swim',rar:'epic',price:800,src:'shop',cat:'dance',loop:true,snap:.3},
 {id:'noodle',name:'Noodle Arms',rar:'legendary',price:1200,src:'shop',cat:'dance',loop:true,snap:.5}
];
const EM=Object.fromEntries(EMOTES.map(e=>[e.id,e]));
const GLIDERS=[
 {id:'standard',name:'Standard Issue',rar:'common',price:0,src:'free',type:'delta',c1:'#e5383b',c2:'#2a2a31'},
 {id:'canopy',name:'Field Canopy',rar:'uncommon',price:400,src:'shop',type:'chute',c1:'#55663f',c2:'#d8d0bd'},
 {id:'ray',name:'Storm Ray',rar:'epic',price:900,src:'shop',type:'wing',c1:'#7a2bd6',c2:'#e9ff70'},
 {id:'kite',name:'Paper Kite',rar:'uncommon',price:0,src:'bp-free',type:'delta',c1:'#f2f0ee',c2:'#3d8bff'},
 {id:'lantern',name:'Sky Lantern',rar:'rare',price:0,src:'bp-prem',type:'chute',c1:'#f2a531',c2:'#a4161a'},
 {id:'comet',name:'Ember Comet',rar:'rare',price:0,src:'bp-free',type:'delta',c1:'#ff8a3d',c2:'#3b1d17'},
 {id:'dawnwing',name:'Dawn Wing',rar:'epic',price:0,src:'bp-prem',type:'wing',c1:'#ff6b35',c2:'#f2a531'},
 {id:'stormchute',name:'Storm Chaser',rar:'rare',price:600,src:'shop',type:'chute',c1:'#7a2bd6',c2:'#00e5ff'},
 {id:'neonwing',name:'Neon Wing',rar:'epic',price:900,src:'shop',type:'wing',c1:'#00e5ff',c2:'#ff4fa3'},
 {id:'goldwing',name:'Golden Delta',rar:'legendary',price:1500,src:'shop',type:'delta',c1:'#f2c94c',c2:'#111111'},
 {id:'arrow',name:'Green Arrow',rar:'uncommon',price:400,src:'shop',type:'delta',c1:'#2bd96b',c2:'#111111'}
];
const GL=Object.fromEntries(GLIDERS.map(g=>[g.id,g]));
/* Battle pass: Season 1, Crimson Dawn */
const BP_PRICE=100, XP_TIER=400, BP_TIERS=20;
const BP_FREE={2:{c:25},4:{g:'kite'},5:{c:50},8:{e:'salute'},10:{s:'volt'},12:{c:50},15:{c:75},18:{g:'comet'},20:{c:100}};
const BP_PREM={1:{s:'dawn'},3:{c:50},5:{g:'lantern'},6:{s:'signal'},7:{c:50},9:{c:100},11:{s:'ash'},13:{e:'robot'},14:{g:'dawnwing'},16:{s:'copper'},17:{c:100},19:{c:100},20:{s:'sovereign'}};

const ACTIONS=[['up','Move forward'],['down','Move back'],['left','Move left'],['right','Move right'],['sprint','Sprint'],['jump','Jump / drop'],['reload','Reload / reset edit'],['use','Open / pick up'],['pickaxe','Pickaxe'],['wall','Build wall'],['floor','Build floor'],['ramp','Build ramp'],['cone','Build cone'],['mat','Change material'],['edit','Edit'],['emote','Emote wheel (hold)'],['map','Map'],['s1','Slot 1'],['s2','Slot 2'],['s3','Slot 3'],['s4','Slot 4'],['s5','Slot 5']];
const DEF_BINDS={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',jump:'Space',reload:'KeyR',use:'KeyE',pickaxe:'KeyF',wall:'KeyQ',floor:'KeyC',ramp:'KeyV',cone:'KeyZ',mat:'KeyX',edit:'KeyG',emote:'KeyB',map:'KeyM',s1:'Digit1',s2:'Digit2',s3:'Digit3',s4:'Digit4',s5:'Digit5'};
const IS_TOUCH=new URLSearchParams(location.search).has('touch')||(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches&&'ontouchstart' in window);
const DEF_SET={edit:'simple',autoSprint:false,dmgNums:true,bots:'mixed',sens:1,invertY:false,fov:80,vMaster:.8,vMusic:.5,vSfx:.85,quality:'high',binds:DEF_BINDS};
const keyName=c=>!c?'-':c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):c.replace('Left','').replace('Right',' R').replace('Arrow','')||c;

/* ================= 3D characters ================= */
const CH_GEO={};
function cg(k,f){return CH_GEO[k]||(CH_GEO[k]=f())}
function makeCharacter(s,hq){
  const mats={};
  const M=(c,o)=>{o=o||{};const k=c+'|'+(o.m?1:0)+'|'+(o.e||0)+'|'+(o.ds?1:0);if(mats[k])return mats[k];
    const base={color:c};if(o.e){base.emissive=c;base.emissiveIntensity=o.e}if(o.ds)base.side=THREE.DoubleSide;
    return mats[k]=hq?new THREE.MeshStandardMaterial(Object.assign(base,{roughness:o.m?.32:.72,metalness:o.m?.7:.02})):new THREE.MeshLambertMaterial(base)};
  const X=s.x||{},metal=!!s.metal;
  const g=new THREE.Group(),body=new THREE.Group();g.add(body);
  const add=(geo,mat,x,y,z,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);(parent||body).add(m);if(hq){m.castShadow=true}return m};
  const skin=M(s.skin),topM=M(s.top[1],{m:metal&&s.top[0]==='armor'}),top2=M(s.top[2]||s.top[1]),legM=M(s.legs),bootM=M(s.boots,{m:metal}),handM=M(s.gloves||s.skin);
  const tt=s.top[0],puffy=tt==='parka';
  /* hips + legs */
  const hips=new THREE.Group();hips.position.y=.95;body.add(hips);
  add(cg('pelvis',()=>new THREE.CylinderGeometry(.165,.15,.2,14)),legM,0,-.02,0,hips).scale.set(.8,1,1.18);
  const leg=side=>{
    const th=new THREE.Group();th.position.set(0,-.05,side*.095);hips.add(th);
    add(cg('thigh',()=>new THREE.CylinderGeometry(.085,.066,.46,12).translate(0,-.23,0)),legM,0,0,0,th);
    const kn=new THREE.Group();kn.position.y=-.46;th.add(kn);
    add(cg('shin',()=>new THREE.CylinderGeometry(.064,.05,.4,12).translate(0,-.2,0)),legM,0,0,0,kn);
    add(cg('bootS',()=>new THREE.CylinderGeometry(.066,.072,.16,12)),bootM,0,-.34,0,kn);
    add(cg('boot',()=>new THREE.BoxGeometry(.25,.1,.125)),bootM,.045,-.41,0,kn);
    add(cg('toe',()=>new THREE.SphereGeometry(.063,10,8).scale(1.1,.8,1)),bootM,.15,-.42,0,kn);
    return {th,kn};
  };
  const legL=leg(-1),legR=leg(1);
  /* torso */
  const torso=new THREE.Group();torso.position.y=1.0;body.add(torso);
  const tor=add(cg('torso',()=>new THREE.CylinderGeometry(.205,.168,.5,16).translate(0,.25,0)),topM,0,0,0,torso);tor.scale.set(.74*(puffy?1.15:1),1,1.18*(puffy?1.1:1));
  add(cg('chest',()=>new THREE.SphereGeometry(.2,16,10,0,6.283,0,1.4)),topM,0,.4,0,torso).scale.set(.72*(puffy?1.15:1),.45,1.16*(puffy?1.1:1));
  if(tt==='jacket'){add(cg('strip',()=>new THREE.BoxGeometry(.02,.46,.13)),top2,.148,.24,0,torso);add(cg('zip',()=>new THREE.BoxGeometry(.022,.46,.012)),M('#c9ccd3',{m:1}),.152,.24,.07,torso)}
  if(tt==='tee'||tt==='suit'){add(cg('vneck',()=>new THREE.BoxGeometry(.02,.16,.1)),tt==='suit'?top2:skin,.15,.38,0,torso)}
  if(tt==='suit'){add(cg('lapel',()=>new THREE.BoxGeometry(.02,.26,.04)),top2,.152,.3,.06,torso).rotation.x=.35;add(cg('lapel'),top2,.152,.3,-.06,torso).rotation.x=-.35}
  if(tt==='hoodie'){add(cg('hoodback',()=>new THREE.SphereGeometry(.13,12,10)),topM,-.12,.5,0,torso).scale.set(.6,.55,1.3);add(cg('pocket',()=>new THREE.BoxGeometry(.02,.12,.24)),top2,.143,.11,0,torso);add(cg('cord',()=>new THREE.CylinderGeometry(.008,.008,.14,4)),M('#f2f0ee'),.15,.4,.035,torso);add(cg('cord'),M('#f2f0ee'),.15,.4,-.035,torso)}
  if(tt==='armor'){const pl=M(s.top[1],{m:true});add(cg('plate',()=>new THREE.BoxGeometry(.07,.26,.34)),pl,.12,.3,0,torso);add(cg('abs',()=>new THREE.BoxGeometry(.06,.07,.22)),pl,.125,.12,0,torso);add(cg('abs'),pl,.125,.04,0,torso);add(cg('gem',()=>new THREE.OctahedronGeometry(.035)),M(X.glow||s.top[2],{e:.8}),.165,.34,0,torso)}
  if(tt==='parka'){add(cg('fur',()=>new THREE.TorusGeometry(.12,.05,8,18).rotateX(Math.PI/2)),top2,0,.53,0,torso);add(cg('ppocket',()=>new THREE.BoxGeometry(.03,.1,.12)),top2,.17,.14,.1,torso);add(cg('ppocket'),top2,.17,.14,-.1,torso)}
  if(tt==='wrap'){const sh=add(cg('sash',()=>new THREE.TorusGeometry(.2,.035,6,20)),top2,0,.27,0,torso);sh.scale.set(.78,1,1.2);sh.rotation.x=Math.PI/2;sh.rotation.y=.6}
  /* belt */
  add(cg('belt',()=>new THREE.CylinderGeometry(.172,.172,.06,16)),M(X.belt||'#2a2522'),0,.02,0,torso).scale.set(.76,1,1.18);
  add(cg('buckle',()=>new THREE.BoxGeometry(.02,.05,.06)),M('#c9ccd3',{m:1}),.13,.02,0,torso);
  if(X.coat){const c=add(cg('coat',()=>new THREE.CylinderGeometry(.18,.26,.55,16,1,true).translate(0,-.27,0)),M(X.coat,{ds:1}),0,.03,0,torso);c.scale.set(.85,1,1.12)}
  if(X.backpack){add(cg('pack',()=>new THREE.BoxGeometry(.15,.34,.3)),M(X.backpack),-.2,.3,0,torso);add(cg('roll',()=>new THREE.CylinderGeometry(.055,.055,.3,10).rotateX(Math.PI/2)),M(shade(X.backpack,.25)),-.2,.5,0,torso)}
  let cape=null;
  if(X.cape){cape=new THREE.Group();cape.position.set(-.15,.48,0);torso.add(cape);add(cg('cape',()=>new THREE.BoxGeometry(.02,.98,.5).translate(0,-.49,0)),M(X.cape,{ds:1}),0,0,0,cape);cape.rotation.z=-.12}
  /* neck + head */
  add(cg('neck',()=>new THREE.CylinderGeometry(.052,.058,.1,10)),skin,0,1.55,0);
  if(X.scarf){add(cg('scarf',()=>new THREE.TorusGeometry(.075,.04,8,16).rotateX(Math.PI/2)),M(X.scarf),0,1.53,0);add(cg('scarft',()=>new THREE.BoxGeometry(.03,.26,.08).translate(0,-.13,0)),M(X.scarf),-.08,1.52,.06).rotation.z=-.3}
  const head=new THREE.Group();head.position.y=1.585;body.add(head);
  const hd=s.head||['none'],hType=hd[0];
  const skull=add(cg('skull',()=>new THREE.SphereGeometry(.13,22,18)),skin,0,.12,0,head);skull.scale.set(.96,1.1,.9);
  add(cg('jaw',()=>new THREE.SphereGeometry(.1,16,12)),skin,.025,.055,0,head).scale.set(.95,.8,.9);
  const faced=!!X.face;
  if(!faced&&hType!=='knight'){
    const eyeW=M('#f6f3ef'),iris=M(X.glow||s.eyes||'#3a2a1a',X.glow?{e:1.2}:{}),brow=M(shade(s.hair[1]||'#2a2a2a',-.2));
    for(const sd of[-1,1]){
      add(cg('eyew',()=>new THREE.SphereGeometry(.024,10,8)),eyeW,.104,.13,sd*.045,head).scale.set(.55,.85,1);
      add(cg('iris',()=>new THREE.SphereGeometry(.0135,8,6)),iris,.117,.13,sd*.045,head);
      const b=add(cg('brow',()=>new THREE.BoxGeometry(.018,.011,.048)),brow,.115,.163,sd*.046,head);b.rotation.x=sd*.12;
      add(cg('ear',()=>new THREE.SphereGeometry(.03,8,8)),skin,-.005,.12,sd*.118,head).scale.set(.55,1,.45);
    }
    add(cg('nose',()=>new THREE.ConeGeometry(.02,.05,5).rotateZ(-Math.PI/2)),skin,.13,.1,0,head);
    add(cg('mouth',()=>new THREE.BoxGeometry(.012,.011,.05)),M('#8a4a42'),.112,.058,0,head);
  }
  if(faced){add(cg('faceplate',()=>new THREE.SphereGeometry(.138,20,14,Math.PI-1.05,2.1,.12*Math.PI,.68*Math.PI)),M(X.face,{ds:1}),0,.12,0,head).scale.set(.98,1.1,.92);
    for(const sd of[-1,1])add(cg('geye',()=>new THREE.BoxGeometry(.012,.022,.045)),M(X.glow||'#ff3b3f',{e:1.6}),.137,.135,sd*.045,head);
    add(cg('gmouth',()=>new THREE.BoxGeometry(.012,.008,.06)),M('#111111'),.128,.06,0,head)}
  /* hair */
  const hs=s.hair[0],hc=M(s.hair[1]||'#222222'),hidden=hType==='helmet'||hType==='knight'||hType==='hood';
  if(hs!=='none'&&!hidden){
    const cap=add(cg('haircap',()=>new THREE.SphereGeometry(.143,20,12,0,6.283,0,Math.PI*.55)),hc,-.008,.13,0,head);cap.scale.set(1,1.1,.95);cap.rotation.z=.45;
    if(hs==='ponytail'){const p=add(cg('pony',()=>new THREE.CylinderGeometry(.04,.02,.3,8).translate(0,-.15,0)),hc,-.13,.17,0,head);p.rotation.z=-.35}
    if(hs==='bun')add(cg('bun',()=>new THREE.SphereGeometry(.06,10,8)),hc,-.12,.22,0,head);
    if(hs==='long'){add(cg('long',()=>new THREE.BoxGeometry(.07,.32,.25).translate(0,-.16,0)),hc,-.1,.16,0,head);for(const sd of[-1,1])add(cg('lock',()=>new THREE.BoxGeometry(.05,.2,.04).translate(0,-.1,0)),hc,.02,.16,sd*.12,head)}
    if(hs==='spiky')for(let i=0;i<7;i++){const c=add(cg('spike',()=>new THREE.ConeGeometry(.04,.12,6)),hc,-.06+i*.025,.25+Math.sin(i)*.01,((i%3)-1)*.06,head);c.rotation.z=.9-i*.18;c.rotation.x=((i%3)-1)*.4}
    if(hs==='mohawk'){cap.scale.set(1.01,1.02,.97);cap.material=M(shade(s.skin,-.25));add(cg('mohawk',()=>new THREE.BoxGeometry(.25,.1,.04)),hc,-.02,.26,0,head)}
    if(hs==='curly')for(let i=0;i<9;i++)add(cg('curl',()=>new THREE.SphereGeometry(.045,8,6)),hc,-.08+((i%3))*.07,.22+((i/3|0)%2)*.02,((i/3|0)-1)*.075,head);
  }
  /* head gear */
  const hgc=M(hd[1]||'#333333',{m:metal});
  if(hType==='cap'){const c=add(cg('capc',()=>new THREE.SphereGeometry(.15,18,10,0,6.283,0,Math.PI*.5)),hgc,0,.14,0,head);c.scale.set(1,.95,.97);c.rotation.z=.18;const br=add(cg('brim',()=>new THREE.BoxGeometry(.13,.012,.17)),hgc,hd[2]==='back'?-.15:.15,.15,0,head);br.rotation.z=hd[2]==='back'?-.15:.15}
  if(hType==='beanie'){const c=add(cg('bean',()=>new THREE.SphereGeometry(.152,18,12,0,6.283,0,Math.PI*.55)),hgc,0,.13,0,head);c.scale.set(1,1.25,.98);c.rotation.z=.2;add(cg('beanf',()=>new THREE.TorusGeometry(.142,.024,8,22).rotateX(Math.PI/2)),M(shade(hd[1],-.15)),0,.175,0,head).rotation.z=.2;add(cg('pom',()=>new THREE.SphereGeometry(.04,8,8)),M('#f2f0ee'),-.03,.33,0,head)}
  if(hType==='bandana'){const c=add(cg('band',()=>new THREE.SphereGeometry(.146,18,10,0,6.283,0,Math.PI*.48)),hgc,-.005,.14,0,head);c.scale.set(1,1.05,.96);c.rotation.z=.4;add(cg('knot',()=>new THREE.BoxGeometry(.03,.12,.05).translate(0,-.06,0)),hgc,-.14,.17,0,head).rotation.z=-.5}
  if(hType==='helmet'){add(cg('helm',()=>new THREE.SphereGeometry(.168,22,16)),hgc,0,.13,0,head).scale.set(1.02,1.05,.97);
    add(cg('visor',()=>new THREE.CylinderGeometry(.172,.165,.08,22,1,true,Math.PI/2-.95,1.9)),M(X.visor||'#8fd0ff',{e:.6,ds:1}),0,.13,0,head)}
  if(hType==='knight'){add(cg('kn',()=>new THREE.CylinderGeometry(.155,.15,.25,18)),hgc,0,.1,0,head);add(cg('kntop',()=>new THREE.SphereGeometry(.155,18,10,0,6.283,0,Math.PI/2)),hgc,0,.22,0,head);
    add(cg('slit',()=>new THREE.BoxGeometry(.02,.022,.17)),M('#0b0b0d'),.152,.14,0,head);add(cg('ridge',()=>new THREE.BoxGeometry(.02,.16,.02)),hgc,.155,.1,0,head);
    if(X.plume)add(cg('plume',()=>new THREE.BoxGeometry(.28,.14,.03).translate(-.08,.07,0)),M(X.plume),0,.34,0,head)}
  if(hType==='hood'){const h=add(cg('hood',()=>new THREE.SphereGeometry(.172,20,14,Math.PI+1.05,6.283-2.1,0,Math.PI*.72)),M(hd[1],{ds:1}),-.01,.12,0,head);h.scale.set(1.04,1.12,1);
    if(!faced&&hs!=='none')add(cg('fringe',()=>new THREE.SphereGeometry(.14,14,8,Math.PI-.9,1.8,0,Math.PI*.3)),hc,0,.13,0,head).rotation.z=.25}
  if(hType==='crown'){const cm=M(hd[1],{m:true});add(cg('crownb',()=>new THREE.CylinderGeometry(.13,.135,.05,18,1,true)),cm,0,.25,0,head);for(let i=0;i<6;i++){const a=i/6*6.283;add(cg('crownp',()=>new THREE.ConeGeometry(.025,.07,4)),cm,Math.cos(a)*.13,.3,Math.sin(a)*.13,head)}add(cg('crowng',()=>new THREE.OctahedronGeometry(.022)),M('#e5383b',{e:.8}),.134,.26,0,head)}
  if(X.mask)add(cg('mask',()=>new THREE.CylinderGeometry(.137,.12,.09,18,1,true,Math.PI/2-1.15,2.3)),M(X.mask,{ds:1}),0,.07,0,head);
  if(X.goggles){const up=X.gogglesUp,y=up?.215:.14;const band=add(cg('gband',()=>new THREE.TorusGeometry(.142,.012,6,26).rotateX(Math.PI/2)),M('#222222'),0,y,0,head);band.rotation.z=up?.35:0;
    for(const sd of[-1,1]){const l=add(cg('glens',()=>new THREE.CylinderGeometry(.034,.034,.03,12).rotateZ(Math.PI/2)),M(X.goggles,{e:.35}),up?.11:.135,up?.25:.135,sd*.048,head);if(up)l.rotation.z=.6}}
  if(X.shades){add(cg('shades',()=>new THREE.BoxGeometry(.025,.045,.2)),M(X.shades,{m:1}),.128,.135,0,head);
    add(cg('shadeb',()=>new THREE.BoxGeometry(.018,.012,.21)),M('#111111'),.13,.158,0,head)}
  if(X.headset){const hm=M(X.headset,{m:1});
    add(cg('hsband',()=>new THREE.TorusGeometry(.155,.016,6,22,Math.PI).rotateY(Math.PI/2)),hm,-.01,.13,0,head);
    for(const sd of[-1,1])add(cg('hscup',()=>new THREE.CylinderGeometry(.058,.058,.045,14).rotateX(Math.PI/2)),hm,-.005,.12,sd*.14,head);
    add(cg('hsring',()=>new THREE.TorusGeometry(.052,.01,6,16)),M(X.mic||'#e5383b',{e:.9}),-.005,.12,.165,head);
    const mic=add(cg('hsmic',()=>new THREE.BoxGeometry(.14,.012,.012).translate(.07,0,0)),M('#111111'),.0,.1,-.15,head);mic.rotation.y=-.45;mic.rotation.z=-.35;
    add(cg('hstip',()=>new THREE.SphereGeometry(.018,8,6)),M(X.mic||'#e5383b',{e:1.2}),.115,.055,-.1,head)}
  if(X.jersey){const jm=M(X.jersey);
    add(cg('jband',()=>new THREE.CylinderGeometry(.2,.19,.07,16)),jm,0,.3,0,torso).scale.set(.75,1,1.19);
    add(cg('jcol',()=>new THREE.TorusGeometry(.075,.02,6,16).rotateX(Math.PI/2)),jm,0,.53,0,torso);
    add(cg('jnum',()=>new THREE.BoxGeometry(.02,.12,.09)),jm,-.152,.36,0,torso)}
  /* arms */
  const sleeve=tt==='tee'?skin:topM,upper=topM;
  const arm=side=>{
    const sh=new THREE.Group();sh.position.set(0,1.44,side*.245);body.add(sh);
    add(cg('shball',()=>new THREE.SphereGeometry(.072,12,10)),upper,0,0,0,sh);
    add(cg('uarm',()=>new THREE.CylinderGeometry(.06,.052,.3,12).translate(0,-.15,0)),upper,0,0,0,sh);
    const el=new THREE.Group();el.position.y=-.3;sh.add(el);
    add(cg('farm',()=>new THREE.CylinderGeometry(.051,.043,.27,12).translate(0,-.135,0)),sleeve,0,0,0,el);
    if(s.gloves)add(cg('cuff',()=>new THREE.CylinderGeometry(.05,.05,.06,10)),handM,0,-.25,0,el);
    add(cg('hand',()=>new THREE.SphereGeometry(.048,10,8)),handM,0,-.3,0,el).scale.set(1,1.2,.8);
    if(X.pads||tt==='armor')add(cg('pad',()=>new THREE.SphereGeometry(.1,12,8,0,6.283,0,Math.PI/2)),M(X.pads||s.top[1],{m:metal}),0,.02,side*.01,sh).scale.set(1,.8,1);
    return {sh,el};
  };
  const armL=arm(-1),armR=arm(1);
  const gun=new THREE.Group();gun.position.set(.34,1.27,.2);body.add(gun);
  const glider=new THREE.Group();glider.position.y=3;glider.visible=false;g.add(glider);
  return {g,body,hips,torso,head,legL,legR,armL,armR,gun,glider,cape,gunId:'x',gliderId:''};
}
/* pose: t=time, walk=phase, moving, aim (pitch radians, positive = up), mode: 'idle'|'gun'|'melee'|'sky'|'glide' */
function resetPose(m){
  m.body.rotation.set(0,0,0);m.body.position.y=0;m.hips.rotation.set(0,0,0);m.torso.rotation.set(0,0,0);m.head.rotation.set(0,0,0);
  for(const l of[m.legL,m.legR]){l.th.rotation.set(0,0,0);l.kn.rotation.set(0,0,0)}
  for(const a of[m.armL,m.armR]){a.sh.rotation.set(0,0,0);a.el.rotation.set(0,0,0)}
}
/* emote poses. Facts: the character faces +x. Shoulder rot z>0 swings the arm forward/up.
   Arm hanging down: left arm out = rot x>0, right arm out = rot x<0. */
function poseEmote(m,id,t){
  const L=m.armL,R=m.armR,s=Math.sin,ab=Math.abs;
  switch(id){
  case 'wave':R.sh.rotation.set(.35,0,2.6);R.el.rotation.set(s(t*9)*.5,0,.25);L.sh.rotation.set(.08,0,.05);L.el.rotation.z=.2;m.head.rotation.set(0,-.15,.12);break;
  case 'cheer':{const b=ab(s(t*4.5));L.sh.rotation.set(-.35,0,2.7+s(t*9)*.22);R.sh.rotation.set(.35,0,2.7-s(t*9)*.22);L.el.rotation.z=R.el.rotation.z=.3;m.body.position.y=b*.2;m.legL.kn.rotation.z=m.legR.kn.rotation.z=-b*.35;m.head.rotation.z=.35;break}
  case 'salute':{const k=Math.min(1,t/.35);R.sh.rotation.set(-1.25*k,0,.35*k);R.el.rotation.set(-2.25*k,0,0);L.sh.rotation.set(.05,0,0);L.el.rotation.z=.05;m.head.rotation.z=.06;break}
  case 'clap':{const c=.18+.3*(.5+.5*s(t*14));L.sh.rotation.set(0,-c,1.25);R.sh.rotation.set(0,c,1.25);L.el.rotation.z=R.el.rotation.z=.55;m.head.rotation.z=.12;break}
  case 'robot':{const q=Math.floor(t*3)%4;L.sh.rotation.set(0,0,q<2?1.5:.25);R.sh.rotation.set(0,0,q<2?.25:1.5);L.el.rotation.z=R.el.rotation.z=1.57;m.head.rotation.y=[.5,0,-.5,0][q];m.body.position.y=q%2?.04:0;m.legL.th.rotation.z=q===1?.3:0;m.legR.th.rotation.z=q===3?.3:0;break}
  case 'flex':{const p=s(t*6)*.15;L.sh.rotation.set(1.45,0,.1);L.el.rotation.set(1.55+p,0,0);R.sh.rotation.set(-1.45,0,.1);R.el.rotation.set(-1.55-p,0,0);m.torso.rotation.z=-.08;m.head.rotation.z=.18;m.legL.th.rotation.x=.14;m.legR.th.rotation.x=-.14;break}
  case 'laugh':m.torso.rotation.z=.22+s(t*20)*.03;m.head.rotation.z=.38+s(t*22)*.06;L.sh.rotation.set(.25,0,.55);R.sh.rotation.set(-.25,0,.55);L.el.rotation.z=R.el.rotation.z=1.35;m.body.position.y=ab(s(t*10))*.03;break;
  case 'bow':{const e=t<.5?t/.5:t<1.7?1:Math.max(0,1-(t-1.7)/.6);m.torso.rotation.z=-.95*e;m.head.rotation.z=-.25*e;R.sh.rotation.set(0,0,1.1*e);R.el.rotation.z=1.4*e;L.sh.rotation.set(.15,0,-.5*e);break}
  case 'trophy':{const b=ab(s(t*3.5));L.sh.rotation.set(-.12,0,3.0);R.sh.rotation.set(.12,0,3.0);L.el.rotation.z=R.el.rotation.z=.15;m.body.position.y=b*.12;m.head.rotation.z=.4;break}
  case 'spin':{const e=Math.min(1,t/.3)*Math.max(0,Math.min(1,(2.4-t)/.4));m.body.rotation.y=t*11*e+t*2;L.sh.rotation.set(1.4*e,0,0);R.sh.rotation.set(-1.4*e,0,0);m.legR.th.rotation.z=.6*e;m.legR.kn.rotation.z=-1.1*e;break}
  case 'hype':{const b=ab(s(t*4));m.body.position.y=b*.45;m.legL.th.rotation.z=m.legR.th.rotation.z=b*.6;m.legL.kn.rotation.z=m.legR.kn.rotation.z=-b*1.1;L.sh.rotation.set(-.3,0,.4+b*2.4);R.sh.rotation.set(.3,0,.4+b*2.4);m.head.rotation.z=.2;break}
  case 'shuffle':{const p=t*8,a=s(p);m.legL.th.rotation.z=a*.6;m.legR.th.rotation.z=-a*.6;m.legL.kn.rotation.z=-Math.max(0,a)*.6;m.legR.kn.rotation.z=-Math.max(0,-a)*.6;m.body.position.y=ab(a)*.08;L.sh.rotation.set(.2,0,-a*.7);R.sh.rotation.set(-.2,0,a*.7);L.el.rotation.z=R.el.rotation.z=.9;m.body.rotation.y=s(p*.5)*.3;break}
  case 'headbang':{const b=ab(s(t*8));m.head.rotation.z=.15-.55*b;m.torso.rotation.z=-.18*b;L.sh.rotation.set(0,-.35,1.25);L.el.rotation.z=.45;R.sh.rotation.set(0,.25,.75+s(t*16)*.35);R.el.rotation.z=1.05;m.legL.th.rotation.x=.18;m.legR.th.rotation.x=-.18;m.legL.kn.rotation.z=m.legR.kn.rotation.z=-b*.25;break}
  case 'groove':{const p=t*6,up=s(p*.5)>0;m.body.rotation.x=s(p)*.13;m.body.position.y=ab(s(p))*.06;R.sh.rotation.set(.3,0,up?2.85:.35);R.el.rotation.z=up?0:1.4;L.sh.rotation.set(-.3,0,up?.35:2.85);L.el.rotation.z=up?1.4:0;m.head.rotation.y=s(p*.5)*.35;m.legL.kn.rotation.z=-ab(s(p))*.35;m.legR.kn.rotation.z=-ab(s(p+1.5))*.35;break}
  case 'swim':{m.torso.rotation.z=-.45;m.head.rotation.z=.35;L.sh.rotation.set(0,0,t*7);R.sh.rotation.set(0,0,t*7+Math.PI);m.legL.th.rotation.z=s(t*12)*.3;m.legR.th.rotation.z=-s(t*12)*.3;m.body.position.y=ab(s(t*7))*.05;break}
  case 'noodle':{L.sh.rotation.set(1.1+s(t*7)*.5,0,s(t*5)*.7);L.el.rotation.set(s(t*9)*1.2,0,.3);R.sh.rotation.set(-1.1-s(t*7+1)*.5,0,s(t*5+2)*.7);R.el.rotation.set(-s(t*9+1)*1.2,0,.3);m.body.rotation.x=s(t*3.5)*.15;m.head.rotation.y=s(t*3)*.45;m.head.rotation.x=s(t*3.5)*.2;m.legL.kn.rotation.z=m.legR.kn.rotation.z=-ab(s(t*7))*.3;break}
  }
  if(m.cape)m.cape.rotation.z=-.15-Math.abs(Math.sin(t*4))*.15;
}
function poseChar(m,o){
  resetPose(m);
  if(o.mode==='emote'){poseEmote(m,o.emote,o.et||0);return}
  const sw=o.moving?Math.sin(o.walk):0,sw2=o.moving?Math.sin(o.walk+Math.PI):0;
  m.legL.th.rotation.z=sw*.65;m.legR.th.rotation.z=sw2*.65;
  m.legL.kn.rotation.z=o.moving?-Math.max(0,Math.sin(o.walk-1.2))*.9:0;m.legR.kn.rotation.z=o.moving?-Math.max(0,Math.sin(o.walk+Math.PI-1.2))*.9:0;
  m.body.position.y=o.moving?Math.abs(Math.sin(o.walk))*.05:Math.sin(o.t*2)*.006;
  m.torso.rotation.z=o.moving?.08:0;m.head.rotation.z=0;m.head.rotation.y=0;
  if(o.mode==='sky'){m.body.rotation.z=-1.2;m.legL.th.rotation.z=-.3;m.legR.th.rotation.z=-.2;m.legL.kn.rotation.z=-.5;m.legR.kn.rotation.z=-.7;
    m.armL.sh.rotation.set(-1.3,0,.6);m.armR.sh.rotation.set(1.3,0,.6);m.armL.el.rotation.z=.3;m.armR.el.rotation.z=.3;m.head.rotation.z=.9;return}
  m.body.rotation.z=0;
  if(o.mode==='glide'){m.armL.sh.rotation.set(-.15,0,2.9);m.armR.sh.rotation.set(.15,0,2.9);m.armL.el.rotation.z=0;m.armR.el.rotation.z=0;m.legL.th.rotation.z=.2;m.legR.th.rotation.z=-.1;m.legL.kn.rotation.z=-.3;m.legR.kn.rotation.z=-.2;return}
  const a=o.aim||0;
  if(o.mode==='gun'){m.armR.sh.rotation.set(-.15,0,1.45+a);m.armR.el.rotation.z=.35;m.armL.sh.rotation.set(.75,0,1.25+a);m.armL.el.rotation.z=.55;m.head.rotation.z=a*.5;m.gun.rotation.z=a;m.gun.position.set(.34+Math.cos(a)*.08-.08,1.27+Math.sin(a)*.25,.2)}
  else if(o.mode==='melee'){const s2=o.swing||0;m.armR.sh.rotation.set(-.2,0,1.2+Math.sin(s2*12)*1.1);m.armR.el.rotation.z=.4;m.armL.sh.rotation.set(.2,0,sw*.5);m.armL.el.rotation.z=.2;m.gun.rotation.z=Math.sin(s2*12)*1.1-.2;m.gun.position.set(.34,1.27,.2)}
  else if(o.mode==='heal'){m.armR.sh.rotation.set(-.3,0,1.1);m.armR.el.rotation.z=1.2;m.armL.sh.rotation.set(.3,0,.3);m.armL.el.rotation.z=.3;m.gun.rotation.z=0;m.gun.position.set(.3,1.25,.1)}
  else{m.armR.sh.rotation.set(-.08,0,-sw*.55);m.armR.el.rotation.z=.25;m.armL.sh.rotation.set(.08,0,sw*.55);m.armL.el.rotation.z=.25;
    if(!o.moving){m.armR.sh.rotation.z=Math.sin(o.t*1.3)*.03;m.armL.sh.rotation.z=-Math.sin(o.t*1.3)*.03}}
  if(m.cape)m.cape.rotation.z=-.12-(o.moving?.35:Math.sin(o.t*1.7)*.04);
}
function makeGlider(gs,hq){
  const g=new THREE.Group(),M=c=>hq?new THREE.MeshStandardMaterial({color:c,roughness:.6,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide});
  const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);g.add(m);return m};
  const strut=M('#2a2a2e');
  if(gs.type==='delta'){
    const shape=new THREE.Shape();shape.moveTo(1.3,0);shape.lineTo(-1,1.9);shape.lineTo(-.6,0);shape.lineTo(-1,-1.9);shape.lineTo(1.3,0);
    const w=add(new THREE.ShapeGeometry(shape).rotateX(Math.PI/2),M(gs.c1));
    const s2=new THREE.Shape();s2.moveTo(1.3,0);s2.lineTo(-.2,.55);s2.lineTo(-.6,0);s2.lineTo(-.2,-.55);s2.lineTo(1.3,0);
    add(new THREE.ShapeGeometry(s2).rotateX(Math.PI/2),M(gs.c2),0,.02,0);
    for(const z of[-.25,.25]){const r=add(new THREE.CylinderGeometry(.02,.02,1.7,4),strut,0,-.85,z);r.rotation.x=z*.6}
  }else if(gs.type==='chute'){
    const dome=add(new THREE.SphereGeometry(2.1,18,8,0,6.283,0,Math.PI*.32),M(gs.c1),0,-.6,0);dome.scale.set(1.1,.9,1.25);
    for(let i=0;i<6;i++){const a=i/6*6.283;add(new THREE.BoxGeometry(.03,.6,.03),M(gs.c2),Math.cos(a)*1.85,.0,Math.sin(a)*2.1)}
    add(new THREE.CylinderGeometry(.5,.5,.06,18),M(gs.c2),0,1.05,0);
    for(const z of[-.25,.25]){const r=add(new THREE.CylinderGeometry(.012,.012,2.2,4),strut,0,-1,z);r.rotation.x=z}
  }else{
    for(const sd of[-1,1]){const w=add(new THREE.BoxGeometry(1.1,.05,1.9),M(gs.c1),0,0,sd*1.05);w.rotation.x=sd*-.18;w.rotation.y=sd*.12;
      add(new THREE.BoxGeometry(.3,.06,1.6),M(gs.c2),.35,.02,sd*1.1).rotation.x=sd*-.18}
    add(new THREE.BoxGeometry(.9,.18,.25),M(gs.c2),0,0,0);
    for(const z of[-.2,.2]){const r=add(new THREE.CylinderGeometry(.02,.02,1.6,4),strut,0,-.8,z);r.rotation.x=z*.5}
  }
  return g;
}

/* ================= item icons ================= */
const ICON={
  pick:`<path d="M6 26 30 6" stroke="#b08050" stroke-width="4" stroke-linecap="round"/><path d="M18 4q12-2 20 8l-4 2q-6-6-15-6z" fill="#c9ccd3"/>`,
  shotgun:`<path d="M2 12h30v5H2z" fill="#ddd"/><path d="M14 17h8v5h-8z" fill="#aaa"/><path d="M30 10h12v9H30z" fill="#8a6a46"/><path d="M38 19l4 8h-6l-3-8z" fill="#8a6a46"/>`,
  rifle:`<path d="M2 13h34v5H2z" fill="#ddd"/><path d="M16 9h12v4H16z" fill="#555"/><path d="M20 18h5v8h-5z" fill="#aaa"/><path d="M34 11h10v8l-2 6h-6z" fill="#666"/>`,
  smg:`<path d="M6 12h26v7H6z" fill="#ddd"/><path d="M14 19h5v9h-5z" fill="#aaa"/><path d="M28 19h5v6h-5z" fill="#777"/><path d="M2 14h5v3H2z" fill="#999"/>`,
  minigun:`<path d="M2 10h30v3H2zM2 15h30v3H2zM2 20h30v3H2z" fill="#ccc"/><path d="M30 8h12v17H30z" fill="#666"/>`,
  rocket:`<path d="M4 10h34v10H4z" fill="#6a7d4a"/><path d="M0 11l6 4-6 4z" fill="#c33"/><path d="M18 20h6v7h-6z" fill="#444"/>`,
  blade:`<path d="M2 16 34 12l4 3-4 3z" fill="#e6eef5"/><path d="M34 9h3v12h-3z" fill="#e5383b"/><path d="M37 13h8v5h-8z" fill="#333"/>`,
  hp:`<rect x="12" y="4" width="22" height="22" rx="4" fill="#fff"/><path d="M20 8h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#3fbf5a"/>`,
  sh:`<path d="M23 3 37 8v8c0 7-6 11-14 13-8-2-14-6-14-13V8z" fill="#3d8bff"/><path d="M23 3 37 8v8c0 7-6 11-14 13z" fill="#2a66c9"/>`,
  bottle:`<rect x="17" y="2" width="12" height="6" fill="#ddd"/><path d="M14 8h18l2 20H12z" fill="#4cc0d8"/><path d="M14 16h18l2 12H12z" fill="#2a9bb3"/>`,
  tank:`<rect x="10" y="6" width="26" height="22" rx="5" fill="#e0a43a"/><rect x="18" y="2" width="10" height="5" fill="#ddd"/><path d="M16 14h14v4H16z" fill="#3fbf5a"/>`,
  wall:`<rect x="8" y="3" width="30" height="24" fill="#c9a06a" stroke="#fff" stroke-width="1.5"/><path d="M8 11h30M8 19h30" stroke="#8a6232" stroke-width="1.5"/>`,
  floor:`<path d="M4 20 23 12 42 20 23 28z" fill="#c9a06a" stroke="#fff" stroke-width="1.5"/>`,
  ramp:`<path d="M6 27 38 5v22z" fill="#c9a06a" stroke="#fff" stroke-width="1.5"/>`,
  cone:`<path d="M4 26 23 5 42 26z" fill="#c9a06a" stroke="#fff" stroke-width="1.5"/><path d="M23 5v21" stroke="#8a6232" stroke-width="1.5"/>`
};
function itemIcon(it){
  if(!it)return `<svg viewBox="0 0 46 30">${ICON.pick}</svg>`;
  if(it.k==='w')return `<svg viewBox="0 0 46 30">${ICON[W[it.id].cls]}</svg>`;
  const h=HEAL[it.id];
  const g=it.id==='tank'?ICON.tank:(it.id==='tonic'||it.id==='soda'||it.id==='flask')?ICON.bottle:(h.sh?ICON.sh:ICON.hp);
  return `<svg viewBox="0 0 46 30">${g}</svg>`;
}
const itemName=it=>!it?'Pickaxe':it.k==='w'?W[it.id].name:HEAL[it.id].name;
const itemRar=it=>!it?'common':it.k==='w'?it.rar:HEAL[it.id].rar;

/* ================= sound (all synthesized) ================= */
const AU={ctx:null,master:null,fx:null,mus:null,nb:null,loops:{},
  init(){
    if(this.ctx)return this.resume();
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const c=this.ctx=new C();
    this.master=c.createGain();this.master.connect(c.destination);
    const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(this.master);
    this.fx=c.createGain();this.fx.connect(comp);this.mus=c.createGain();this.mus.connect(this.master);
    const n=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.nb=n;
    this.vol();
  },
  resume(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume()},
  vol(){if(!this.ctx||typeof P==='undefined'||!P)return;const s=P.settings;this.master.gain.value=s.vMaster;this.fx.gain.value=s.vSfx;this.mus.gain.value=s.vMusic*.55},
  get t(){return this.ctx.currentTime}
};
/* listener for positional sounds: set by the game every frame */
const EAR={x:0,y:0,h:0,yaw:0};
function sndOut(vol,pan,dest){
  const c=AU.ctx,g=c.createGain();g.gain.value=vol;
  if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(dest||AU.fx)}else g.connect(dest||AU.fx);
  return g;
}
function spatial(x,y,h,maxd){
  if(x===undefined)return {v:1,p:0};
  const dx=x-EAR.x,dy=y-EAR.y,dh=(h||0)-EAR.h,d=Math.hypot(dx,dy,dh*.5);if(d>maxd)return null;
  const k=1-d/maxd;return {v:k*k,p:d<1?0:Math.sin(angD(EAR.yaw,Math.atan2(dy,dx)))*.85,d};
}
function nz(dst,t,dur,o){
  const c=AU.ctx,s=c.createBufferSource();s.buffer=AU.nb;
  const f=c.createBiquadFilter();f.type=o.type||'lowpass';f.frequency.setValueAtTime(o.f||1200,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+dur);f.Q.value=o.q||.8;
  const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||1,t+(o.a||.003));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(dst);s.start(t,Math.random()*1.5);s.stop(t+dur+.05);
}
function tn(dst,t,dur,o){
  const c=AU.ctx,s=c.createOscillator();s.type=o.type||'sine';s.frequency.setValueAtTime(o.f||440,t);if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t+(o.glide||dur));
  if(o.det)s.detune.value=o.det;
  const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||.5,t+(o.a||.005));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let n=g;if(o.lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;g.connect(f);n=f}
  s.connect(g);n.connect(dst);s.start(t);s.stop(t+dur+.05);
}
const SFX={
  play(fn,pos,maxd,vol){
    if(!AU.ctx||AU.ctx.state!=='running')return;
    const sp=pos?spatial(pos.x,pos.y,pos.h,maxd||80):{v:1,p:0};if(!sp||sp.v<.003)return;
    try{fn(sndOut((vol||1)*sp.v,sp.p),AU.t,sp)}catch(e){}
  },
  shot(cls,pos,mine){this.play((o,t,sp)=>{
    const far=sp.d>40;
    if(cls==='shotgun'){nz(o,t,.45,{f:far?900:2600,f2:300,v:1});tn(o,t,.22,{f:110,f2:45,v:.9})}
    else if(cls==='rifle'){nz(o,t,.22,{f:far?1200:4200,f2:600,v:.8,type:'lowpass'});nz(o,t,.06,{type:'highpass',f:2500,v:.4});tn(o,t,.12,{f:150,f2:60,v:.6})}
    else if(cls==='smg'||cls==='minigun'){nz(o,t,.1,{f:far?1100:3600,f2:700,v:.55});tn(o,t,.07,{f:170,f2:80,v:.4})}
    else if(cls==='rocket'){nz(o,t,.6,{type:'bandpass',f:500,f2:2000,v:.6,q:1.5});tn(o,t,.3,{f:90,f2:50,v:.5})}
  },pos,mine?1:150,mine?.55:.9)},
  boom(pos){this.play((o,t)=>{nz(o,t,1.2,{f:900,f2:60,v:1.4});tn(o,t,.6,{f:80,f2:30,v:1})},pos,220)},
  hit(head){this.play((o,t)=>{if(head){tn(o,t,.14,{f:1650,v:.35,type:'triangle'});tn(o,t+.05,.2,{f:2200,v:.3,type:'triangle'})}else tn(o,t,.06,{f:1250,v:.3,type:'square',lp:3000})})},
  shieldHit(){this.play((o,t)=>{tn(o,t,.09,{f:900,f2:1400,v:.18,type:'triangle'})})},
  hurt(){this.play((o,t)=>{tn(o,t,.18,{f:160,f2:70,v:.6});nz(o,t,.12,{f:600,v:.4})})},
  pick(pos){this.play((o,t)=>{tn(o,t,.12,{f:240,f2:90,v:.6});nz(o,t,.08,{type:'bandpass',f:1800,v:.5,q:2})},pos,40)},
  build(mat,pos){this.play((o,t)=>{const f=mat==='metal'?520:mat==='brick'?260:330;tn(o,t,.12,{f,f2:f*.6,v:.5,type:mat==='metal'?'triangle':'sine'});nz(o,t,.1,{type:'bandpass',f:f*3,v:.35,q:3})},pos,50)},
  breakP(mat,pos){this.play((o,t)=>{nz(o,t,.4,{f:mat==='metal'?3000:1400,f2:200,v:.8});tn(o,t,.2,{f:120,f2:50,v:.5})},pos,70)},
  step(pos,mine,water){this.play((o,t)=>{nz(o,t,water?.16:.07,{type:water?'lowpass':'bandpass',f:water?700:rand(500,900),v:water?.5:.4,q:1.2})},pos,mine?1:30,mine?.35:.9)},
  jump(){this.play((o,t)=>nz(o,t,.1,{f:700,v:.3}))},
  land(){this.play((o,t)=>{nz(o,t,.15,{f:400,v:.5});tn(o,t,.12,{f:90,f2:50,v:.4})})},
  chestOpen(pos){this.play((o,t)=>{[523,659,784,1047,1319].forEach((f,i)=>tn(o,t+i*.06,.5,{f,v:.25,type:'triangle'}));nz(o,t,.3,{type:'highpass',f:5000,v:.15})},pos,40)},
  pickup(){this.play((o,t)=>{tn(o,t,.08,{f:600,f2:900,v:.3,type:'triangle'})})},
  reload(){this.play((o,t)=>{nz(o,t,.04,{type:'highpass',f:3000,v:.5});nz(o,t+.18,.05,{type:'highpass',f:2200,v:.5})})},
  reloadDone(){this.play((o,t)=>{nz(o,t,.05,{type:'bandpass',f:1600,v:.6,q:3})})},
  healDone(shield){this.play((o,t)=>{const b=shield?660:520;[b,b*1.25,b*1.5].forEach((f,i)=>tn(o,t+i*.07,.35,{f,v:.25,type:shield?'triangle':'sine'}))})},
  elim(){this.play((o,t)=>{tn(o,t,.12,{f:440,v:.35,type:'square',lp:2500});tn(o,t+.1,.12,{f:660,v:.35,type:'square',lp:2500});tn(o,t+.2,.3,{f:880,v:.35,type:'square',lp:2500})})},
  edit(){this.play((o,t)=>tn(o,t,.05,{f:1500,v:.15,type:'triangle'}))},
  dash(){this.play((o,t)=>nz(o,t,.25,{type:'bandpass',f:800,f2:3000,v:.6,q:1}))},
  deploy(){this.play((o,t)=>{nz(o,t,.35,{f:1500,f2:300,v:.6});tn(o,t,.2,{f:200,f2:120,v:.3})})},
  beat(pos,k){this.play((o,t)=>{tn(o,t,.14,{f:130,f2:45,v:.5});if(k%2)nz(o,t,.12,{type:'bandpass',f:1800,v:.25});nz(o,t+.23,.04,{type:'highpass',f:7000,v:.12});tn(o,t,.2,{f:[220,262,196,247][k%4],v:.08,type:'square'})},pos,40)},
  click(){this.play((o,t)=>tn(o,t,.04,{f:1200,v:.12,type:'triangle'}))},
  hover(){this.play((o,t)=>tn(o,t,.03,{f:1800,v:.04,type:'sine'}))},
  buy(){this.play((o,t)=>{[988,1319,1568,1976].forEach((f,i)=>tn(o,t+i*.07,.3,{f,v:.22,type:'triangle'}))})},
  ready(){this.play((o,t)=>{tn(o,t,.5,{f:220,f2:440,v:.3,type:'sawtooth',lp:1800});nz(o,t,.5,{type:'bandpass',f:400,f2:3000,v:.3})})},
  victory(){this.play((o,t)=>{[[523,0],[659,.15],[784,.3],[1047,.45],[784,.75],[1047,.9]].forEach(([f,d])=>{tn(o,t+d,.6,{f,v:.28,type:'sawtooth',lp:2500});tn(o,t+d,.6,{f:f/2,v:.2,type:'triangle'})})})},
  lose(){this.play((o,t)=>{[392,330,262].forEach((f,i)=>tn(o,t+i*.22,.5,{f,v:.25,type:'triangle'}))})}
};
/* looping beds: storm, wind, ship, chest hum */
const LOOP={
  get(name){
    if(!AU.ctx)return null;if(AU.loops[name])return AU.loops[name];
    const c=AU.ctx,g=c.createGain();g.gain.value=0;g.connect(AU.fx);let src;
    if(name==='chest'){src=c.createOscillator();src.type='triangle';src.frequency.value=880;const lfo=c.createOscillator();lfo.frequency.value=6;const lg=c.createGain();lg.gain.value=40;lfo.connect(lg);lg.connect(src.frequency);lfo.start();src.connect(g)}
    else if(name==='ship'){src=c.createOscillator();src.type='sawtooth';src.frequency.value=55;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=260;src.connect(f);f.connect(g)}
    else{src=c.createBufferSource();src.buffer=AU.nb;src.loop=true;const f=c.createBiquadFilter();if(name==='storm'){f.type='lowpass';f.frequency.value=380}else{f.type='bandpass';f.frequency.value=900;f.Q.value=.6}src.connect(f);f.connect(g)}
    src.start();return AU.loops[name]={g,src};
  },
  set(name,v){const l=this.get(name);if(l)l.g.gain.setTargetAtTime(v,AU.t,.15)},
  stopAll(){for(const k in AU.loops)AU.loops[k].g.gain.setTargetAtTime(0,AU.t,.1)}
};
/* lobby music: an original looping track, generated live */
const MUSIC={on:false,step:0,next:0,timer:0,
  start(){if(!AU.ctx||this.on)return;this.on=true;this.step=0;this.next=AU.t+.1;this.timer=setInterval(()=>this.tick(),60)},
  stop(){this.on=false;clearInterval(this.timer)},
  tick(){
    const c=AU.ctx,spb=60/100/4;
    while(this.next<AU.t+.25){this.play(this.step,this.next);this.next+=spb;this.step++}
  },
  play(st,t){
    const o=AU.mus,bar=Math.floor(st/16)%8,s=st%16;
    const prog=[[57,60,64],[53,57,60],[48,52,55],[55,59,62],[57,60,64],[53,57,60],[50,53,57],[52,56,59]];
    const ch=prog[bar],hz=m=>440*Math.pow(2,(m-69)/12);
    if(s===0)for(const m of ch){tn(o,t,2.35,{f:hz(m),v:.05,type:'sawtooth',lp:900,a:.25,det:-8});tn(o,t,2.35,{f:hz(m),v:.05,type:'sawtooth',lp:900,a:.25,det:8})}
    if([0,3,6,8,10,11,14].includes(s))tn(o,t,.22,{f:hz(ch[0]-24),v:.28,type:'triangle',lp:500});
    const arp=[0,1,2,1,2,0,2,1][s%8],up=s>=8?12:0;if(s%2===0||bar>=4)tn(o,t,.16,{f:hz(ch[arp]+12+up),v:.06,type:'square',lp:2400});
    if(s===0||s===8||(s===11&&bar%2))tn(o,t,.3,{f:130,f2:42,v:.65,glide:.12});
    if(s===4||s===12)nz(o,t,.18,{type:'bandpass',f:1800,v:.32,q:.7});
    if(s%2===0)nz(o,t,.04,{type:'highpass',f:7000,v:s%4===2?.12:.06});
  }
};
