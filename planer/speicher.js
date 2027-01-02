/* HaTo Planer – Speicher: jede Aufgabe ist ein Issue im privaten Repo hato-projekte.
   Die App arbeitet immer auf der Kopie im Gerät (sofort sichtbar, auch ohne Netz). Änderungen stehen in einer Warteschlange
   und gehen nacheinander zu GitHub. Vor jedem Ändern wird das Issue frisch gelesen und nur das geänderte Feld ersetzt. */
(function(){
'use strict';
const K=window.PLANER,H=window.HATO,LOGIN={h:'menges-ha',t:'menges-me'},KEY='hato.planer.daten';
const REPO=`/repos/${H.CFG.owner}/${H.CFG.repo}`,DAYS=90;
const S={items:{},out:[],since:'',full:0,labels:[],err:'',busy:false,ready:false,demo:!!window.PLANER_DEMO};
let changed=()=>{},timer=null,wait=null,labelSet=new Set();

try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d&&!S.demo){Object.assign(S,{items:d.items||{},out:d.out||[],since:d.since||'',full:d.full||0,labels:d.labels||[]});S.ready=!!S.full;S.out.forEach(o=>{if(o.nw)o.tried=true})}}catch(e){}
function keep(){if(S.demo)return;clearTimeout(timer);timer=setTimeout(keepNow,150)}
function keepNow(){clearTimeout(timer);if(S.demo)return;try{localStorage.setItem(KEY,JSON.stringify({items:S.items,out:S.out.map(({busy,...o})=>busy?{...o,f:{...busy,...o.f}}:o),since:S.since,full:S.full,labels:S.labels}))}catch(e){}}

class Err extends Error{constructor(status,msg,pause){super(msg);this.status=status;this.pause=pause}}
async function api(path,{method='GET',body}={}){
  let r;const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),20000);
  try{r=await fetch(H.CFG.api+REPO+path,{method,cache:'no-store',signal:ctl.signal,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+H.LS.get('gh.token',''),'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}
  catch(e){throw new Err(0,'Keine Verbindung zu GitHub.')}finally{clearTimeout(to)}
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}
    const slow=r.status===429||(r.status===403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0'||/rate limit/i.test(m)));
    if(slow)throw new Err(429,'GitHub braucht eine kurze Pause.',(+r.headers.get('retry-after')||60)*1000);
    throw new Err(r.status,m||'GitHub-Fehler '+r.status)}
  return r.json()}
async function pages(path){const out=[];for(let p=1;p<40;p++){const l=await api(`${path}${path.includes('?')?'&':'?'}per_page=100&page=${p}`);out.push(...l);if(l.length<100)break}return out}
const say=e=>e.status===401?'Der GitHub-Schlüssel ist ungültig oder abgelaufen.':e.status===403||e.status===404?'Der GitHub-Schlüssel darf noch keine Issues bearbeiten. Bei GitHub am Schlüssel „Issues: Read and write“ ergänzen.':e.message;

/* ---------- Einlesen ---------- */
function put(issue){if(issue.pull_request)return;const t=K.fromIssue(issue,LOGIN);if(!t.labels.includes(K.MARK))return;
  const old=Object.values(S.items).find(x=>x.num===t.num);if(old)t.id=old.id;else if(S.items[t.id]&&S.items[t.id].num)t.id='i'+t.num;
  if(old&&old.upd>t.upd)return;
  const f={};for(const o of S.out)if(o.id===t.id)Object.assign(f,o.busy,o.f);
  S.items[t.id]={...t,...f};if(t.upd>S.since)S.since=t.upd}
async function load(full){
  if(S.demo||S.busy)return;S.busy=true;
  try{const Q='/issues?state=all&labels='+K.MARK,stale=Date.now()-S.full>864e5;
    if(full||stale||!S.since){
      const from=new Date(Date.now()-DAYS*864e5).toISOString();
      const [open,recent,labels]=await Promise.all([pages('/issues?state=open&labels='+K.MARK),pages(Q+'&since='+from),pages('/labels')]);
      const seen=new Set([...open,...recent].map(i=>i.number)),waiting=new Set(S.out.map(o=>o.id));
      for(const id in S.items)if(S.items[id].num&&!seen.has(S.items[id].num)&&!waiting.has(id))delete S.items[id];
      S.labels=labels.map(l=>l.name);labelSet=new Set(S.labels);[...recent,...open].forEach(put);S.full=Date.now()}
    else (await pages(Q+'&since='+encodeURIComponent(S.since))).forEach(put);
    S.ready=true;if(!S.out.length||S.err)S.err=''}
  catch(e){S.err=e.status?say(e):'Keine Verbindung. Du siehst den letzten Stand auf diesem Gerät.'}
  S.busy=false;keep();changed();send()}

/* ---------- Schreiben ---------- */
function patch(id,f,delay=0){const t=S.items[id];if(!t)return;const now=Date.now();
  if('state'in f)f={...f,done:f.state==='open'?0:f.done||now};
  Object.assign(t,f);let o=S.out.find(o=>o.id===id&&!o.nw);if(!o)S.out.push(o={id,f:{}});Object.assign(o.f,f);o.from=now+delay;keep();clearTimeout(wait);wait=setTimeout(send,delay)}
function create(f){const id=f.id||Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  S.items[id]={id,num:0,title:'',notes:'',who:'',project:'',prio:2,week:'',due:'',time:'',rec:'',subs:[],files:[],dec:[],meeting:false,state:'open',done:0,at:Date.now(),upd:'',labels:[],...f};
  S.out.push({id,nw:true,f:{},tried:!!f.meeting});keep();clearTimeout(wait);wait=setTimeout(send,0);return id}
async function label(n,color){if(labelSet.has(n)||S.labels.includes(n))return;try{await api('/labels',{method:'POST',body:{name:n,color}})}catch(e){if(e.status!==422)throw e}labelSet.add(n);S.labels.push(n)}
let sending=false;
async function send(){
  if(S.demo){S.out=[];return}
  if(sending||!H.LS.get('gh.token',''))return;sending=true;
  try{while(S.out.length){
    const o=S.out[0],t=S.items[o.id];if(!t){S.out.shift();continue}
    if(o.from>Date.now()){clearTimeout(wait);wait=setTimeout(send,o.from-Date.now()+20);break}
    o.busy=o.f;o.f={};
    try{let i;
      if(o.nw){
        let found=null;if(o.tried)found=(await api('/issues?state=all&sort=created&direction=desc&per_page=100&labels='+K.MARK)).find(x=>K.fromIssue(x,LOGIN).id===t.id);
        if(found)i=found;else{const b=K.toIssue(t,LOGIN);for(const l of b.labels)await label(l,l.startsWith(K.PRE)?'185FA5':l===K.HIGH?'B5583A':'85B7EB');o.tried=true;keepNow();i=await api('/issues',{method:'POST',body:b})}
        t.num=i.number;
        if(found||t.state!=='open'){const {id,num,...rest}=t;if(t.meeting&&found){const r=K.fromIssue(found,LOGIN);t.notes=[r.notes,t.notes].filter((x,n,a)=>x&&a.indexOf(x)===n).join('\n\n');t.dec=[...new Set([...r.dec,...t.dec])];S.out.splice(1,0,{id:o.id,f:{notes:t.notes,dec:t.dec}})}
          else S.out.splice(1,0,{id:o.id,f:Object.fromEntries(['title','notes','who','project','prio','week','due','time','rec','subs','files','dec','state'].map(k=>[k,rest[k]]))})}}
      else{
        const cur=await api('/issues/'+t.num),r=K.fromIssue(cur,LOGIN),m={...r,...o.busy,id:t.id},b=K.toIssue(m,LOGIN,r.labels);
        for(const l of b.labels)await label(l,l.startsWith(K.PRE)?'185FA5':'85B7EB');
        if('state'in o.busy&&m.state!==r.state){b.state=m.state==='open'?'open':'closed';b.state_reason=m.state==='open'?'reopened':m.state==='drop'?'not_planned':'completed'}
        i=await api('/issues/'+t.num,{method:'PATCH',body:b})}
      const more=o.f;S.out.shift();if(Object.keys(more).length)S.out.unshift({id:o.id,f:more});
      put(i);S.err='';keep();changed(true)}
    catch(e){o.f={...o.busy,...o.f};delete o.busy;
      if(e.status===410||(e.status===404&&t.num&&await gone(t.num))){S.out=S.out.filter(x=>x.id!==o.id);delete S.items[o.id];keep();changed();continue}
      S.err=e.status?say(e):'Ohne Netz: Deine Änderungen sind auf diesem Gerät gesichert und werden nachgereicht.';keep();changed();
      clearTimeout(wait);wait=setTimeout(send,e.pause||(e.status?60000:15000));break}
  }}finally{sending=false}}
/* Weg ist ein Issue nur, wenn die Liste erreichbar ist, das Issue aber nicht */
async function gone(){try{await api('/issues?per_page=1');return true}catch(e){return false}}

const pend=()=>S.out.length;
window.SPEICHER={S,LOGIN,load,patch,create,send,keepNow,pend,api,reset(){S.items={};S.out=[];S.since='';S.full=0;S.ready=false;try{localStorage.removeItem(KEY)}catch(e){}},onChange(f){changed=f}};
addEventListener('online',()=>load());addEventListener('pagehide',keepNow);
})();
