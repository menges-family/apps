/* HaTo Apps – gemeinsamer Teil (Anmeldung, Dateizugriff auf GitHub, Auswertung der Backlogs)
   Enthält keine Daten und keine Schlüssel. Die Daten liegen im privaten Repo menges-family/hato-projekte;
   der persönliche Schlüssel (fine-grained token) wird nur im Browser des jeweiligen Geräts gespeichert.
   Fachlogik übernommen aus der HaTo Kommandozentrale 0.11 (Backlog-Tabellen, Termine, Wiederholung, Erledigen). */
(function(){
'use strict';
const CFG={owner:'menges-family',repo:'hato-projekte',api:'https://api.github.com'};
const VERSION='0.1.0';
const PEOPLE={T:{short:'Tobias',full:'Tobias Menges',cell:'Tobias Menges (Me)'},H:{short:'Hannah',full:'Hannah Menges',cell:'Hannah Menges'}};
const CAPTURE_FILE='01_Eingang/Schnellerfassung.txt';
const CAPTURE_HEAD='# Schnellerfassung HaTo_Projekte – je Zeile ein Eintrag. Die HaTo Kommandozentrale oder die KI übernimmt die Einträge in die Backlogs und streicht sie hier.';

/* ---------- Speicher je Gerät ---------- */
const LS={get(k,d){try{const v=localStorage.getItem('hato.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{if(v==null)localStorage.removeItem('hato.'+k);else localStorage.setItem('hato.'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- Datum ---------- */
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const fmt=d=>`${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
const fmtShort=d=>`${pad(d.getDate())}.${pad(d.getMonth()+1)}.`;
const nowStamp=()=>{const d=new Date();return `${fmt(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
const WD=['So','Mo','Di','Mi','Do','Fr','Sa'];
function parseDE(s){const m=/(\d\d)\.(\d\d)\.(\d{4})/.exec(s||'');return m?new Date(+m[3],+m[2]-1,+m[1]):null}
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);const y=t.getUTCFullYear();return{y,w:Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7)}}
function weekMonday(y,w){const j4=new Date(y,0,4);const dow=j4.getDay()||7;return new Date(y,0,4-dow+1+(w-1)*7)}
const weekSunday=(y,w)=>{const m=weekMonday(y,w);return new Date(m.getFullYear(),m.getMonth(),m.getDate()+6)};
const wkey=d=>{const k=isoWeek(d);return k.y*100+k.w};
const fromKey=k=>({y:Math.floor(k/100),w:k%100});
function addWeeks(k,n){const {y,w}=fromKey(k);const m=weekMonday(y,w);m.setDate(m.getDate()+7*n);return wkey(m)}
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};

/* ---------- Markdown-Tabellen ---------- */
function splitRow(line){let s=line.trim();if(s.startsWith('|'))s=s.slice(1);if(s.endsWith('|')&&!s.endsWith('\\|'))s=s.slice(0,-1);const cells=[];let cur='';for(let i=0;i<s.length;i++){const c=s[i];if(c==='\\'&&s[i+1]==='|'){cur+='|';i++;continue}if(c==='|'){cells.push(cur.trim());cur='';continue}cur+=c}cells.push(cur.trim());return cells}
const cellEsc=s=>String(s??'').replace(/\r?\n+/g,' ').replace(/\|/g,'\\|').trim();
const makeRow=cells=>'| '+cells.map(cellEsc).join(' | ')+' |';
function findHeading(lines,re){for(let i=0;i<lines.length;i++)if(/^#{2,4} /.test(lines[i])&&re.test(lines[i]))return i;return -1}
function sectionEnd(lines,s){const lvl=lines[s].match(/^#+/)[0].length;for(let i=s+1;i<lines.length;i++){const m=/^(#+) /.exec(lines[i]);if(m&&m[1].length<=lvl)return i}return lines.length}
function findTable(lines,re){const s=findHeading(lines,re);if(s<0)return null;const e=sectionEnd(lines,s);let h=-1;for(let i=s+1;i<e;i++){if(/^#{2,4} /.test(lines[i]))break;if(lines[i].trim().startsWith('|')){h=i;break}}if(h<0||!/^\|\s*:?-/.test((lines[h+1]||'').trim()))return null;const rows=[];let i=h+2;for(;i<e&&lines[i].trim().startsWith('|');i++)rows.push({idx:i,raw:lines[i],cells:splitRow(lines[i])});return{sec:s,head:h,sep:h+1,end:i,rows}}
const RE={dec:/^## \d+\. Offene Entscheidungen/,taskRoot:/^### \d+\.\d+ Gesamtprojekt/,taskSub:/^## \d+\. Offene Aufgaben/,done:/^## \d+\. Erledigte Aufgaben/};

/* ---------- Fachliche Auswertung (wie Kommandozentrale) ---------- */
const PRIO1_RE=/HÖCHSTE PRIORITÄT(?:,\s*zuerst erledigen)?\s*:\s*/i;
function prioOf(s){if(/höchste Priorität/i.test(s))return 1;if(/hohe Priorität|zeitkritisch/i.test(s))return 2;return 3}
function stripPrio(s){return s.replace(PRIO1_RE,'').replace(/\s*\((?:hohe|höchste) Priorität\)/ig,'').replace(/\s*[—–-]\s*(?:hohe|höchste) Priorität\s*$/i,'').trim()}
const whoOf=s=>({T:/Tobias/.test(s),H:/Hannah/.test(s),KI:/\bKI\b/.test(s)});
const laneOf=w=>w.T&&w.H?'TH':w.T?'T':w.H?'H':w.KI?'KI':'–';
const LANES={T:'Tobias',H:'Hannah',TH:'Gemeinsam',KI:'KI','–':'ohne Zuständigkeit'};
function parseDue(s){s=(s||'').trim();if(/^dringend$/i.test(s))return{date:today(),urgent:true};const d=parseDE(s);if(d)return{date:d};const k=/KW\s*(\d{1,2})\s*\/\s*(\d{4})/i.exec(s);if(k)return{date:weekSunday(+k[2],+k[1])};return{date:null}}
const REC_RE=/\s*\(wiederkehrend:\s*([^()]*)\)/ig;
const REC_UNIT={w:['Woche','Wochen'],m:['Monat','Monate'],y:['Jahr','Jahre']};
function recLabel(r){if(!r||r.off)return '';const {n,u}=r;const b=u==='w'&&n===1?'wöchentlich':u==='m'&&n===1?'monatlich':u==='m'&&n===3?'vierteljährlich':u==='m'&&n===6?'halbjährlich':u==='y'&&n===1?'jährlich':`alle ${n} ${REC_UNIT[u][n===1?0:1]}`;return b+(r.after?' nach Erledigung':'')}
function recWords(x){let t=String(x||'').toLowerCase().replace(/\s+/g,' ').trim();const after=/(nach|ab) erledigung/.test(t);t=t.replace(/(nach|ab) erledigung/,'').trim();
  const W={'wöchentlich':[1,'w'],'woechentlich':[1,'w'],'monatlich':[1,'m'],'vierteljährlich':[3,'m'],'quartalsweise':[3,'m'],'halbjährlich':[6,'m'],'jährlich':[1,'y']};
  if(W[t])return{n:W[t][0],u:W[t][1],after};
  const m=/^(?:jede[nrs]?|alle) (?:(\d{1,2}) )?(woche|wochen|monat|monate|jahr|jahre)$/.exec(t);if(m){const n=m[1]?+m[1]:1;if(n<1)return null;return{n,u:m[2][0]==='w'?'w':m[2][0]==='m'?'m':'y',after}}
  return null}
function parseRec(raw){const all=[...String(raw||'').matchAll(REC_RE)];if(all.length){const b=all[all.length-1][1];if(/^\s*nein\s*$/i.test(b))return{off:true};return recWords(b)}
  if(/^Regeltermin/i.test(stripPrio(raw||'')))return{n:1,u:'y',after:false,legacy:true};return null}
const stripRec=x=>String(x||'').replace(REC_RE,'').trim();
const weeksInYear=y=>isoWeek(new Date(y,11,28)).w;
function addMonthsC(d,n){const x=new Date(d.getFullYear(),d.getMonth()+n,1);const last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(d.getDate(),last));return x}
function nextDue(o,r=o.rec){if(!r||r.off)return null;const T=today();const kw=!o.due||o.urgent||o.due.getDay()===0;
  if(kw){const adv=k=>{if(r.u==='w')return addWeeks(k,r.n);const {y,w}=fromKey(k);if(r.u==='y'){const y2=y+r.n;return y2*100+Math.min(w,weeksInYear(y2))}return wkey(addMonthsC(addDays(weekMonday(y,w),3),r.n))};
    const ck=wkey(T);let k=adv(r.after||!o.due||o.urgent?ck:wkey(o.due));let g=0;while(k<ck&&g++<500)k=adv(k);const {y,w}=fromKey(k);return{date:weekSunday(y,w),kw:true,k}}
  const adv=d=>r.u==='w'?addDays(d,7*r.n):addMonthsC(d,r.u==='y'?12*r.n:r.n);let d=adv(r.after?T:o.due);let g=0;while(d<T&&g++<500)d=adv(d);return{date:d,kw:false}}
const dueLabel=nd=>nd.kw?`KW ${fromKey(nd.k).w}/${fromKey(nd.k).y}`:`${WD[nd.date.getDay()]} ${fmt(nd.date)}`;
function nextCells(o,nd){const c=[...o.cells];c[3]=fmt(nd.date);if(o.rec&&o.rec.u==='y')c[0]=o.rawText.replace(/\b(19|20)\d\d\b/,m=>String(+m+o.rec.n));return c}
const isOver=t=>!!t.due&&(t.urgent||t.due<today());
const shortTitle=s=>String(s||'').replace(/\s*\((?:[^()]{0,30}?;\s*)?(?:Wochenende |unter der Woche |fester Tag )?KW\s*\d+(?:\s*\/\s*\d{4})?(?:\s*[–-]\s*KW\s*\d+)?(?:\/\d{4})?\)/g,'').replace(/\s*\(KW\s*\d+;[^()]{0,80}\)/g,'').trim();
function noTheme(o,t){if(o.sub)return t;const n=String(o.bereich||'').toLowerCase();if(n&&n!=='–'&&t.toLowerCase().startsWith(n)&&/^\s*[:–-]\s+\S/.test(t.slice(n.length)))return t.slice(n.length).replace(/^\s*[:–-]\s*/,'');return t}
function headline(o){let t=noTheme(o,String(o.text||'').replace(/\*\*|`/g,''));
  const em=t.indexOf(' — ');if(em>8)t=t.slice(0,em);
  t=shortTitle(t);const x=t.replace(/\s*\([^()]*\)/g,'').replace(/\s+([,;:.])/g,'$1').trim();if(x.length>=8)t=x;
  if(t.length>70){const m=/^(.{12,70}?)(?:;\s| – )/.exec(t);if(m)t=m[1]}
  return t.charAt(0).toUpperCase()+t.slice(1)}

/* ---------- GitHub ---------- */
class GHError extends Error{constructor(status,msg){super(msg||('GitHub-Fehler '+status));this.status=status}}
class Stale extends Error{constructor(path){super('Die Datei wurde inzwischen geändert'+(path?': '+path:'')+'.');this.stale=true}}
const token=()=>LS.get('gh.token','');
const encPath=p=>p.split('/').map(encodeURIComponent).join('/');
async function gh(path,{method='GET',body,tok}={}){
  let r;
  try{r=await fetch(CFG.api+path,{method,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+(tok||token()),'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}
  catch(e){throw new GHError(0,'Keine Verbindung zu GitHub. Bitte Internet prüfen.')}
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw new GHError(r.status,m)}
  return r.status===204?null:r.json()}
const repoPath=()=>`/repos/${CFG.owner}/${CFG.repo}`;
let BRANCH=null;
/* Schlüssel prüfen: liefert {ok,msg} */
async function checkToken(tok){
  try{const r=await gh(repoPath(),{tok});BRANCH=r.default_branch||'main';
    if(r.permissions&&!r.permissions.push)return{ok:false,msg:'Der Schlüssel darf das Repo nur lesen. Bei GitHub unter „Contents“ „Read and write“ wählen.'};
    return{ok:true}}
  catch(e){if(e.status===401)return{ok:false,msg:'Der Schlüssel ist ungültig oder abgelaufen.'};
    if(e.status===403||e.status===404)return{ok:false,msg:'Der Schlüssel hat keinen Zugriff auf menges-family/hato-projekte. Beim Anlegen „Resource owner: menges-family“ und das Repo hato-projekte auswählen.'};
    return{ok:false,msg:e.message}}}
async function branch(){if(!BRANCH){const r=await gh(repoPath());BRANCH=r.default_branch||'main'}return BRANCH}
async function tree(){const b=await branch();const r=await gh(`${repoPath()}/git/trees/${encodeURIComponent(b)}?recursive=1`);return r.tree.filter(x=>x.type==='blob').map(x=>x.path)}
const b64ToBytes=s=>{const bin=atob(String(s).replace(/\s/g,''));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
const bytesToB64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
async function readDoc(path){
  let r;try{r=await gh(`${repoPath()}/contents/${encPath(path)}?ref=${encodeURIComponent(await branch())}`)}catch(e){if(e.status===404)return null;throw e}
  let u=b64ToBytes(r.content||'');const bom=u.length>=3&&u[0]===0xEF&&u[1]===0xBB&&u[2]===0xBF;if(bom)u=u.subarray(3);
  const text=new TextDecoder('utf-8').decode(u);return{path,sha:r.sha,text,bom,eol:text.includes('\r\n')?'\r\n':'\n',lines:text.split(/\r?\n/)}}
async function writeText(path,text,{sha,bom,message}){
  const body=new TextEncoder().encode(text);let u=body;if(bom){u=new Uint8Array(body.length+3);u.set([0xEF,0xBB,0xBF]);u.set(body,3)}
  try{const r=await gh(`${repoPath()}/contents/${encPath(path)}`,{method:'PUT',body:{message,content:bytesToB64(u),branch:await branch(),...(sha?{sha}:{})}});return r.content.sha}
  catch(e){if(e.status===409||(e.status===422&&/sha/i.test(e.message)))throw new Stale(path);throw e}}
/* Datei frisch lesen, ändern, zurückschreiben. fn(doc) ändert doc.lines; false = nichts tun. Liefert Angaben fürs Rückgängigmachen. */
async function mutate(path,fn,{create=false,message}={}){
  let doc=await readDoc(path);const before=doc?doc.text:null;
  if(!doc){if(!create)throw new Error('Datei nicht gefunden: '+path);doc={path,sha:null,text:'',lines:[],eol:'\r\n',bom:false}}
  if(fn(doc)===false)return null;
  if(/BACKLOG\.md$/.test(path)){const i=doc.lines.findIndex(l=>/^\*\*Stand:\*\*\s*\d\d\.\d\d\.\d{4}/.test(l));if(i>=0)doc.lines[i]=doc.lines[i].replace(/\d\d\.\d\d\.\d{4}/,fmt(today()))}
  const after=doc.lines.join(doc.eol);if(after===before)return null;
  const sha=await writeText(path,after,{sha:doc.sha,bom:doc.bom,message:message||('Änderung '+path)});
  return{path,before,after,bom:doc.bom,sha}}
async function undo(step,message){const cur=await readDoc(step.path);
  if((cur?cur.text:null)!==step.after)throw new Error('Rückgängig nicht möglich: Die Datei wurde inzwischen weiter geändert.');
  if(step.before===null){await gh(`${repoPath()}/contents/${encPath(step.path)}`,{method:'DELETE',body:{message,sha:cur.sha,branch:await branch()}});return}
  await writeText(step.path,step.before,{sha:cur.sha,bom:step.bom,message})}

/* Binärdateien (z. B. Fotos) */
async function readBytes(path){let r;try{r=await gh(`${repoPath()}/contents/${encPath(path)}?ref=${encodeURIComponent(await branch())}`)}catch(e){if(e.status===404)return null;throw e}
  if(!r.content&&r.sha){const bl=await gh(`${repoPath()}/git/blobs/${r.sha}`);return{bytes:b64ToBytes(bl.content),sha:r.sha}}return{bytes:b64ToBytes(r.content),sha:r.sha}}
async function writeBytes(path,bytes,message){let sha=null;try{const r=await gh(`${repoPath()}/contents/${encPath(path)}?ref=${encodeURIComponent(await branch())}`);sha=r.sha}catch(e){if(e.status!==404)throw e}
  const r=await gh(`${repoPath()}/contents/${encPath(path)}`,{method:'PUT',body:{message,content:bytesToB64(bytes),branch:await branch(),...(sha?{sha}:{})}});return r.content.sha}
async function removeFile(path,message){const r=await gh(`${repoPath()}/contents/${encPath(path)}?ref=${encodeURIComponent(await branch())}`);await gh(`${repoPath()}/contents/${encPath(path)}`,{method:'DELETE',body:{message,sha:r.sha,branch:await branch()}})}

/* ---------- Projektdaten laden ---------- */
const SUB_BL=/^06_Teilprojekte\/(SUB-\d\d)[^/]*\/00_Steuerung\/BACKLOG\.md$/;
async function loadTasks(){
  const paths=await tree();
  const files=['00_Steuerung/BACKLOG.md',...paths.filter(p=>SUB_BL.test(p)).sort()];
  const docs=await Promise.all(files.map(p=>readDoc(p).catch(()=>null)));
  const items=[];
  docs.forEach((doc,i)=>{if(!doc)return;const path=files[i];const m=SUB_BL.exec(path);const sub=m?m[1]:null;
    const subName=m?path.split('/')[1].slice(7).replace(/[_-]/g,' '):'';
    const taskRe=sub?RE.taskSub:(findTable(doc.lines,RE.taskRoot)?RE.taskRoot:RE.taskSub);
    for(const [re,kind] of [[taskRe,'task'],[RE.dec,'dec']]){const t=findTable(doc.lines,re);if(!t)continue;
      t.rows.forEach(r=>{const c=r.cells;if(c.length<4||!c[0])return;const due=parseDue(c[3]);const w=whoOf(c[2]);const rec=parseRec(c[0]);
        items.push({kind,file:path,tableRe:re,raw:r.raw,cells:c,rawText:c[0],text:stripRec(stripPrio(c[0])),rec:rec&&!rec.off?rec:null,bereich:c[1],sub,subName,who:w,lane:laneOf(w),due:due.date,urgent:!!due.urgent,prio:prioOf(c[0])})})}});
  return{items,files:files.length,loadedAt:new Date()}}

/* Aufgabe erledigen: Zeile nach „Erledigte Aufgaben“, bei Wiederholung nächster Termin – eine Änderung, ein Commit */
async function completeTask(o,me){
  const nd=o.rec?nextDue(o):null;const name=PEOPLE[me]?PEOPLE[me].full:'';
  const step=await mutate(o.file,doc=>{
    const t=findTable(doc.lines,o.tableRe);if(!t)throw new Error('Tabelle nicht gefunden in '+o.file);
    const r=t.rows.find(x=>x.raw===o.raw);if(!r)throw new Stale(o.file);
    if(nd)doc.lines.splice(t.end,0,makeRow(nextCells(o,nd)));
    doc.lines.splice(r.idx,1);
    const d=findTable(doc.lines,RE.done);if(!d)throw new Error('Abschnitt „Erledigte Aufgaben“ fehlt in '+o.file);
    doc.lines.splice(d.sep+1,0,makeRow([fmt(today()),o.rawText,'erledigt'+(name?` (${name})`:'')+' – per Handy']))},
    {message:`Erledigt (${PEOPLE[me]?PEOPLE[me].short:'?'}, Handy): ${headline(o).slice(0,60)}`});
  return{step,nd}}

/* Schnellerfassung */
function parseCapture(doc){if(!doc)return[];const out=[];doc.lines.forEach(l=>{if(!l.trim()||l.startsWith('#'))return;const x=/^(\d\d\.\d\d\.\d{4})(?: (\d\d:\d\d))? · ([^·]+?) · (.*)$/.exec(l);out.push({raw:l,date:x?x[1]:'',time:x?(x[2]||''):'',by:x?x[3].trim():'',text:x?x[4]:l})});return out}
async function capture(line,me){
  return mutate(CAPTURE_FILE,doc=>{if(!doc.lines.length||!doc.lines[0].startsWith('#'))doc.lines=[CAPTURE_HEAD,...doc.lines.filter(l=>l.trim())];
    while(doc.lines.length&&!doc.lines[doc.lines.length-1].trim())doc.lines.pop();
    doc.lines.push(`${nowStamp()} · ${PEOPLE[me]?PEOPLE[me].short:'?'} · ${line.replace(/\s+/g,' ').trim()}`);doc.lines.push('')},
    {create:true,message:`Erfasst (${PEOPLE[me]?PEOPLE[me].short:'?'}, Handy): ${line.replace(/\s+/g,' ').trim().slice(0,60)}`})}
async function removeCapture(raw,me){
  return mutate(CAPTURE_FILE,doc=>{const i=doc.lines.indexOf(raw);if(i<0)throw new Stale(CAPTURE_FILE);doc.lines.splice(i,1)},
    {message:`Erfassung gelöscht (${PEOPLE[me]?PEOPLE[me].short:'?'}, Handy)`})}

/* ---------- Schnee (gemeinsam, abschaltbar) ---------- */
function snow(canvas,btn){
  const cx=canvas.getContext('2d');const rm=matchMedia('(prefers-reduced-motion: reduce)');
  let on=LS.get('snow',!rm.matches),W=0,H=0,fl=[],run=false,col='#fff';
  function size(){const r=devicePixelRatio||1;W=innerWidth;H=innerHeight;canvas.width=W*r;canvas.height=H*r;cx.setTransform(r,0,0,r,0,0);canvas.style.color='var(--c-flake,var(--flake,#fff))';col=getComputedStyle(canvas).color||'#fff'}
  const mk=y=>({x:Math.random()*W,y:y==null?Math.random()*H:y,r:1+Math.random()*2.4,v:.3+Math.random()*.9,d:Math.random()*6.28,a:.4+Math.random()*.5});
  function init(){size();fl=Array.from({length:Math.round(Math.min(70,W*H/9000))},()=>mk())}
  function tick(){if(!run)return;cx.clearRect(0,0,W,H);cx.fillStyle=col;for(const f of fl){f.y+=f.v;f.d+=.012;f.x+=Math.sin(f.d)*.35;if(f.y>H+4)Object.assign(f,mk(-4));cx.globalAlpha=f.a;cx.beginPath();cx.arc(f.x,f.y,f.r,0,6.283);cx.fill()}requestAnimationFrame(tick)}
  function apply(){if(btn){btn.setAttribute('aria-pressed',String(on));btn.title=on?'Schnee ausschalten':'Schnee einschalten'}
    const go=on&&!document.hidden;if(go&&!run){if(!fl.length)init();run=true;requestAnimationFrame(tick)}if(!go){run=false;cx.clearRect(0,0,W,H)}canvas.hidden=!on}
  if(btn)btn.addEventListener('click',()=>{on=!on;LS.set('snow',on);apply()});
  addEventListener('resize',()=>{if(fl.length)init()});document.addEventListener('visibilitychange',apply);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',size);apply()}

window.HATO={splitRow,makeRow,findHeading,sectionEnd,findTable,tree,readBytes,writeBytes,removeFile,VERSION,CFG,PEOPLE,CAPTURE_FILE,LS,pad,today,fmt,fmtShort,WD,isoWeek,weekMonday,weekSunday,wkey,fromKey,addWeeks,addDays,
  LANES,recLabel,nextDue,dueLabel,isOver,headline,stripRec,stripPrio,GHError,Stale,checkToken,readDoc,mutate,undo,loadTasks,completeTask,parseCapture,capture,removeCapture,snow};
})();
