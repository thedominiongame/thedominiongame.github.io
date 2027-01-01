/* Counts how many different people play each game.
   Saves one record per person per game: a random code, the first time and the latest time. No names, emails or locations.
   The numbers are on numbers.html, which only the owner's account can read. */
(()=>{
const KEY='AIzaSyAEOlBBfGLoaEDMNj99ppHBJd0jFU57Qbc',PROJECT='dominion-games';
const HOST=window.DG_COUNT_HOST||'https://firestore.googleapis.com',DOCS=`projects/${PROJECT}/databases/(default)/documents`;
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,24);
const device=()=>{let d=get('dg.device');if(!/^[0-9a-f]{24}$/.test(d||'')){d=hex(crypto.getRandomValues(new Uint8Array(12)));set('dg.device',d)}return d};
/* Someone logged in gets one code made from their account, so their phone and their computer count as one person. */
const account=async uid=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('dominion:'+uid)));
const write=(path,fields,exists)=>fetch(`${HOST}/v1/${DOCS}:commit?key=${KEY}`,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({writes:[{
  update:{name:`${DOCS}/${path}`,fields:{}},updateMask:{fieldPaths:[]},currentDocument:{exists},
  updateTransforms:fields.map(fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'}))}]})});
const sent={};
async function count(game,uid){
  try{
    if(get('dg.owner'))return;
    const day=new Date().toDateString(),mark='dg.sent.'+game;
    if(sent[game]===day||get(mark)===day)return;sent[game]=day;
    const path=`plays/${game}/people/${uid?await account(uid):device()}`;
    let r=await write(path,['first','last'],false);
    if(!r.ok)r=await write(path,['last'],true);
    if(r.ok)set(mark,day);
  }catch(e){}
}
window.dgCount=count;window.dgCodes=async uid=>[device(),await account(uid)];
})();
