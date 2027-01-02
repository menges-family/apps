/* HaTo Planer – Kern ohne Netz und ohne Oberfläche: Datum, Satz-Erkennung, Umwandlung Aufgabe <-> GitHub Issue, Kalender.
   Läuft im Browser (window.PLANER) und in Node (Tests, Umzug). Enthält keine Daten. */
(function(root){
'use strict';
/* ---------- Datum: immer lokal, als JJJJ-MM-TT ---------- */
const pad=n=>String(n).padStart(2,'0');
const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const plus=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const isD=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
const isT=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s||'');
const today=()=>ds(new Date());
const dow=s=>(pd(s).getDay()+6)%7;
const mon=s=>plus(s,-dow(s));
const kwYear=s=>pd(plus(mon(s),3)).getFullYear();
const kw=s=>1+Math.round((pd(mon(s))-pd(mon(kwYear(s)+'-01-04')))/6048e5);
const weekOf=t=>isD(t.due)?mon(t.due):isD(t.week)?mon(t.week):'';
const addMonths=(s,n)=>{const d=pd(s),x=new Date(d.getFullYear(),d.getMonth()+n,1,12),last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(d.getDate(),last));return ds(x)};
const day=s=>pd(s).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'});

/* ---------- Wiederholung ---------- */
const RECS={'1w':'Wöchentlich','2w':'Alle 2 Wochen','1m':'Monatlich','3m':'Vierteljährlich','6m':'Halbjährlich','12m':'Jährlich'};
/* Nächster Termin im festen Rhythmus, nie in der Vergangenheit */
function next(t,now=today()){const m=/^(\d+)([wm])$/.exec(t.rec||'');if(!m)return null;
  const exact=isD(t.due),base=exact?t.due:weekOf(t)||mon(now);let d=base,i=0;
  do{i++;d=m[2]==='w'?plus(base,7*m[1]*i):addMonths(base,m[1]*i)}while((exact?d:plus(mon(d),6))<now&&i<600);
  return exact?{due:d,week:mon(d)}:{due:'',week:mon(d)}}

/* ---------- Ein Satz wird eine Aufgabe ---------- */
const WD={montag:0,dienstag:1,mittwoch:2,donnerstag:3,freitag:4,samstag:5,sonnabend:5,sonntag:6,mo:0,di:1,mi:2,do:3,fr:4,sa:5,so:6};
const norm=s=>String(s||'').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/[^a-z0-9]/g,'');
function findProject(q,projects){const n=norm(q);if(!n)return'';const r=projects.map(p=>{const x=norm(p);return[x===n?0:x.startsWith(n)?1:x.includes(n)?2:9,p]}).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||a[1].length-b[1].length);return r[0]?r[0][1]:''}
function parse(raw,{projects=[],now=new Date(),skip=[]}={}){
  const T=ds(now),o={title:'',who:null,project:null,prio:2,due:'',week:'',time:'',rec:'',dated:false},chips=[];
  let s=' '+String(raw||'').replace(/\s+/g,' ').trim()+' ';
  const on=k=>!skip.includes(k);
  const cut=m=>{s=s.slice(0,m.index)+' '+s.slice(m.index+m[0].length)};
  const nw=d=>{let x=T;while(dow(x)!==d)x=plus(x,1);return x};
  s=s.replace(/^ (?:bitte )?(?:erinner(?:e|t)? (?:mich|uns)|erinnerung)(?: bitte)?(?: daran)?[:,]? /i,' ');
  if(on('who')){
    let m,w='';while((m=/\s@(hannah|tobias|beide|h|t|b)(?=[\s,.;])/i.exec(s))){const k=m[1][0].toLowerCase();w=k==='b'||(w&&w!==k)?'both':k;cut(m)}
    if(!w&&(m=/\sfür (hannah und tobias|tobias und hannah|uns beide|beide|uns|hannah|tobias)(?=[\s,.;])/i.exec(s))){const x=m[1].toLowerCase();w=/^hannah$/.test(x)?'h':/^tobias$/.test(x)?'t':'both';cut(m)}
    if(w){o.who=w;chips.push({k:'who',v:w})}}
  if(on('rec')){const R=[[/\s(?:jede woche|wöchentlich)(?=[\s,.;])/i,'1w'],[/\s(?:alle (?:2|zwei) wochen)(?=[\s,.;])/i,'2w'],[/\s(?:jeden monat|monatlich)(?=[\s,.;])/i,'1m'],[/\s(?:jedes quartal|vierteljährlich|alle (?:3|drei) monate)(?=[\s,.;])/i,'3m'],[/\s(?:halbjährlich|alle (?:6|sechs) monate)(?=[\s,.;])/i,'6m'],[/\s(?:jedes jahr|jährlich)(?=[\s,.;])/i,'12m']];
    for(const[re,v]of R){const m=re.exec(s);if(m){o.rec=v;cut(m);chips.push({k:'rec',v});break}}
    if(!o.rec){const m=/\sjeden (montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=[\s,.;])/i.exec(s);if(m){o.rec='1w';cut(m);o.due=nw(WD[m[1].toLowerCase()]);chips.push({k:'rec',v:'1w'})}}}
  if(on('time')){for(const re of[/\s(?:um |ab )?([01]?\d|2[0-3])[:.]([0-5]\d) ?uhr(?=[\s,.;])/i,/\s(?:um |ab )?([01]?\d|2[0-3]):([0-5]\d)(?=[\s,;.])/i,/\s(?:um |ab )?([01]?\d|2[0-3]) uhr(?: ([0-5]\d))?(?=[\s,.;])/i]){const m=re.exec(s);if(m){o.time=pad(m[1])+':'+(m[2]||'00');cut(m);break}}}
  if(on('date')){
    const D=[
      [/\s(?:bis |am )?übermorgen(?=[\s,.;])/i,()=>({due:plus(T,2)})],
      [/\s(?:bis )?heute(?: (?:früh|mittag|abend|noch))?(?=[\s,.;])/i,()=>({due:T})],
      [/\s(?:bis )?morgen(?: (?:früh|vormittag|mittag|nachmittag|abend))?(?=[\s,.;])/i,()=>({due:plus(T,1)})],
      [/\s(?:in der |bis )?übernächster? woche(?=[\s,.;])/i,()=>({week:plus(mon(T),14)})],
      [/\s(?:in der |bis )?(?:nächster?|kommender?) woche(?=[\s,.;])/i,()=>({week:plus(mon(T),7)})],
      [/\s(?:in |bis )?dieser? woche(?=[\s,.;])/i,()=>({week:mon(T)})],
      [/\s(?:am |dieses |nächstes )?wochenende(?=[\s,.;])/i,()=>({due:dow(T)>=5?T:nw(5)})],
      [/\sin (\d{1,2}|einer|zwei|drei|vier) wochen?(?=[\s,.;])/i,m=>({week:plus(mon(T),7*(+m[1]||{einer:1,zwei:2,drei:3,vier:4}[m[1].toLowerCase()]))})],
      [/\sin (\d{1,2}|einem|zwei|drei|vier) tage?n?(?=[\s,.;])/i,m=>({due:plus(T,+m[1]||{einem:1,zwei:2,drei:3,vier:4}[m[1].toLowerCase()])})],
      [/\s(?:in |bis )?kw ?(\d{1,2})(?=[\s,.;])/i,m=>{const n=+m[1];if(n<1||n>53)return null;let y=kwYear(T),w=plus(mon(y+'-01-04'),7*(n-1));if(w<mon(T))w=plus(mon((y+1)+'-01-04'),7*(n-1));return{week:w}}],
      [/\s(?:am |bis |zum )?(\d{1,2})\.\s?(\d{1,2})\.(\d{4}|\d{2})?(?=[\s,;.])/,m=>{let y=m[3]?+m[3]:now.getFullYear();if(y<100)y+=2000;const f=y=>{const d=new Date(y,m[2]-1,+m[1],12);return d.getMonth()===m[2]-1?ds(d):''};let d=f(y);if(d&&!m[3]&&d<T)d=f(y+1);return d?{due:d}:null}],
      [/\s(?:am |bis |kommenden |nächsten |diesen )*(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag)(?=[\s,.;])/i,m=>({due:nw(WD[m[1].toLowerCase()])})],
      [/\s(?:am|bis) (mo|di|mi|do|fr|sa|so)(?=[\s,.;])/i,m=>({due:nw(WD[m[1].toLowerCase()])})]];
    for(const[re,f]of D){const m=re.exec(s);if(!m)continue;const r=f(m);if(!r)continue;o.due=r.due||'';o.week=r.week||'';cut(m);break}}
  if(o.time&&!o.due){const n=pad(now.getHours())+':'+pad(now.getMinutes());if(o.week)o.due=o.week>T?o.week:T;else o.due=o.time>n?T:plus(T,1)}
  if(o.due)o.week=mon(o.due);
  if(o.due)chips.push({k:'date',v:o.due});else if(o.week)chips.push({k:'date',v:o.week,week:true});
  if(o.time)chips.push({k:'time',v:o.time});
  if(on('prio')){const m=/\s(!{1,3}|sehr wichtig|wichtig|dringend)(?=[\s,.;])/i.exec(s);if(m){o.prio=1;cut(m);chips.push({k:'prio',v:1})}}
  if(on('project')){let m=/\s#([^\s#@!,;]+)/.exec(s)||/\sprojekt (\S+)/i.exec(s),p=m&&findProject(m[1],projects);
    if(p)cut(m);else{const ws=s.split(/[^\p{L}\d]+/u).map(norm).filter(w=>w.length>4);p=projects.find(p=>p.split(/[^\p{L}\d]+/u).map(norm).some(w=>w.length>4&&ws.includes(w)))||''}
    if(p){o.project=p;chips.push({k:'project',v:p})}}
  s=s.replace(/\s+([,.;:])/g,'$1').replace(/\s+/g,' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g,'');
  s=s.replace(/^(?:daran|an),? (?=\S)/i,'');
  o.title=s?s[0].toUpperCase()+s.slice(1):'';o.chips=chips;return o}

/* ---------- Aufgabe <-> Issue ----------
   Titel, Zuständige, Projekt (Etikett „Projekt: …“), Priorität (Etikett) und offen/erledigt stehen dort, wo GitHub sie erwartet.
   Der Text enthält Notizen, Checkliste und Dateien lesbar; Woche, Termin, Uhrzeit und Wiederholung in einer unsichtbaren Zeile. */
const MARK='planer',MEET='wochenmeeting',PRE='Projekt: ',HIGH='wichtig',LOW='niedrig';
const ZW='\u200b',safe=s=>String(s||'').replace(/@(?=\w)/g,'@'+ZW).replace(/<!--/g,'<!'+ZW+'--'),unsafe=s=>String(s||'').split(ZW).join('');
const line=s=>safe(s).replace(/\s*\n\s*/g,' ').trim();
const META=/\n*<!-- planer:(\{.*\}) -->\s*/;
function toIssue(t,LOGIN,keep=[]){
  const meta={id:t.id};for(const k of['week','due','time','rec'])if(t[k])meta[k]=t[k];
  const b=[safe(t.notes).trim()];
  if(t.dec?.length)b.push('### Entscheidungen\n'+t.dec.map(d=>'- '+line(d)).join('\n'));
  if(t.subs?.length)b.push('### Checkliste\n'+t.subs.map(s=>`- [${s.d?'x':' '}] ${line(s.t)}`).join('\n'));
  if(t.files?.length)b.push('### Dateien\n'+t.files.map(f=>`- [${line(f.n).replace(/[[\]]/g,'')}](${encodeURI(f.p)})`).join('\n'));
  b.push('<!-- planer:'+JSON.stringify(meta).replace(/>/g,'\\u003e')+' -->');
  const own=l=>l===MARK||l===MEET||l===HIGH||l===LOW||l.startsWith(PRE);
  const who={h:[LOGIN.h],t:[LOGIN.t],both:[LOGIN.h,LOGIN.t]}[t.who]||[];
  return{title:line(t.title).slice(0,250)||'Ohne Titel',body:b.filter(Boolean).join('\n\n'),assignees:who,
    labels:[...keep.filter(l=>!own(l)),MARK,...(t.meeting?[MEET]:[]),...(t.project?[PRE+t.project]:[]),...(t.prio==1?[HIGH]:t.prio==3?[LOW]:[])]}}
function fromIssue(i,LOGIN){
  const labels=(i.labels||[]).map(l=>typeof l==='string'?l:l.name),as=(i.assignees||[]).map(a=>a.login||a);
  let body=String(i.body||'').replace(/\r\n/g,'\n'),meta={};const m=META.exec(body);if(m){try{meta=JSON.parse(m[1])}catch(e){}body=body.replace(META,'\n')}
  const t={subs:[],files:[],dec:[]},notes=[];let sec='';
  for(const l of body.split('\n')){const h=/^### (Checkliste|Dateien|Entscheidungen)\s*$/.exec(l);if(h){sec=h[1];continue}
    let x;if(sec==='Checkliste'&&(x=/^[-*] \[([ xX])\] (.*)$/.exec(l)))t.subs.push({t:unsafe(x[2]),d:x[1]===' '?0:1});
    else if(sec==='Dateien'&&(x=/^- \[(.*?)\]\((.+)\)$/.exec(l))){let p=x[2];try{p=decodeURI(p)}catch(e){}t.files.push({n:unsafe(x[1]),p})}
    else if(sec==='Entscheidungen'&&(x=/^- (.*)$/.exec(l)))t.dec.push(unsafe(x[1]));
    else if(!sec||l.trim())notes.push(l)}
  const h=as.includes(LOGIN.h),T=as.includes(LOGIN.t);
  return{...t,id:/^[\w-]{1,40}$/.test(meta.id||'')?meta.id:'i'+i.number,num:i.number,title:unsafe(i.title),notes:unsafe(notes.join('\n')).trim(),
    who:h&&T?'both':h?'h':T?'t':'',project:(labels.find(l=>l.startsWith(PRE))||'').slice(PRE.length),prio:labels.includes(HIGH)?1:labels.includes(LOW)?3:2,
    week:isD(meta.week)?meta.week:'',due:isD(meta.due)?meta.due:'',time:isT(meta.time)?meta.time:'',rec:RECS[meta.rec]?meta.rec:'',
    meeting:labels.includes(MEET),state:i.state==='open'?'open':i.state_reason==='not_planned'||i.state_reason==='duplicate'?'drop':'done',
    done:i.closed_at?Date.parse(i.closed_at):0,at:Date.parse(i.created_at)||0,upd:i.updated_at||'',labels}}

/* ---------- Kalender ---------- */
const endOf=t=>{const d=pd(t.due),[h,m]=t.time.split(':').map(Number);d.setHours(h+1,m);return ds(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':00'};
const descr=t=>[t.project,t.notes,(t.subs||[]).map(s=>(s.d?'[x] ':'[ ] ')+s.t).join('\n')].filter(Boolean).join('\n\n');
/* Öffnet in Outlook im Browser einen vorausgefüllten Termin */
function outlook(t){return'https://outlook.live.com/calendar/0/deeplink/compose?'+Object.entries({path:'/calendar/action/compose',rru:'addevent',subject:t.title,startdt:t.time?t.due+'T'+t.time+':00':t.due,enddt:t.time?endOf(t):plus(t.due,1),...(t.time?{}:{allday:'true'}),body:descr(t).slice(0,800)}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&')}
function ics(l,now=new Date()){const e=s=>String(s??'').replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n'),c=s=>s.replace(/-/g,''),st=now.toISOString().replace(/[-:]|\.\d+/g,''),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HaTo//Planer//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
  for(const t of l)L.push('BEGIN:VEVENT','UID:'+t.id+'@hato-planer','DTSTAMP:'+st,...(t.time?['DTSTART:'+c(t.due)+'T'+t.time.replace(':','')+'00','DTEND:'+endOf(t).replace(/[-:]/g,'')]:['DTSTART;VALUE=DATE:'+c(t.due),'DTEND;VALUE=DATE:'+c(plus(t.due,1)),'TRANSP:TRANSPARENT']),'SUMMARY:'+e(t.title),'DESCRIPTION:'+e(descr(t)),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+e(t.title),'TRIGGER:'+(t.time?'-PT30M':'PT8H'),'END:VALARM','END:VEVENT');
  L.push('END:VCALENDAR');return L.map(s=>{let o='',x=[...s];while(x.length>37)o+=x.splice(0,36).join('')+'\r\n ';return o+x.join('')}).join('\r\n')+'\r\n'}

const api={ds,pd,plus,isD,isT,today,dow,mon,kw,kwYear,weekOf,addMonths,day,RECS,next,norm,findProject,parse,MARK,MEET,PRE,HIGH,LOW,toIssue,fromIssue,outlook,ics};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PLANER=api;
})(typeof window!=='undefined'?window:globalThis);
