/* HaTo Planer – Oberfläche. Daten und Netz: speicher.js, Regeln und Datum: kern.js */
(function(){
'use strict';
const K=window.PLANER,H=window.HATO,DB=window.SPEICHER,S=DB.S,{today,mon,plus,kw,isD,day,weekOf,pd}=K;
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fmt=(s,o)=>pd(s).toLocaleDateString('de-DE',o);
const span=w=>{const e=plus(w,6),same=w.slice(0,7)===e.slice(0,7);return fmt(w,same?{day:'numeric'}:{day:'numeric',month:'long'})+(same?'.':'')+' bis '+fmt(e,{day:'numeric',month:'long'})};
const wname=w=>{const n=Math.round((pd(w)-pd(mon(today())))/6048e5);return n===0?'Diese Woche':n===1?'Nächste Woche':n===-1?'Letzte Woche':'KW '+kw(w)};
const WHO=['h','t','both',''],wn=w=>({h:'Hannah',t:'Tobias',both:'Gemeinsam'})[w]||'Noch offen',wc=w=>'w'+(w||'none');
let ME=H.LS.get('me',null);if(!H.PEOPLE[ME])ME=null;const me=()=>ME==='H'?'h':ME==='T'?'t':'',other=()=>me()==='h'?'t':'h';
const U={view:'woche',wk:mon(today()),who:'',step:0,plan:K.dow(today())>=4?plus(mon(today()),7):mon(today()),q:'',open:'',exp:new Set(),shut:new Set()};
const all=()=>Object.values(S.items).filter(t=>!t.meeting&&t.state!=='drop'),meets=()=>Object.values(S.items).filter(t=>t.meeting&&t.state!=='drop'),T=id=>S.items[id];
const isDone=t=>t.state==='done',open=()=>all().filter(t=>!isDone(t));
const projects=()=>[...new Set([...S.labels.filter(l=>l.startsWith(K.PRE)).map(l=>l.slice(K.PRE.length)),...all().map(t=>t.project)])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'de'));
const late=t=>!isDone(t)&&(isD(t.due)?t.due<today():!!weekOf(t)&&weekOf(t)<mon(today()));
const sort=l=>l.sort((x,y)=>isDone(x)-isDone(y)||late(y)-late(x)||(x.due||'9').localeCompare(y.due||'9')||(x.time||'99').localeCompare(y.time||'99')||x.prio-y.prio||(x.week||'9').localeCompare(y.week||'9')||x.at-y.at);

/* ---------- Ändern ---------- */
function change(id,f,msg){const o=T(id);if(!o)return;const back={};for(const k in f)back[k]=o[k];DB.patch(id,f);if(msg)toast(msg,()=>{DB.patch(id,back);draw()});draw()}
function toggle(id){const t=T(id);if(!t)return;
  if(isDone(t))return change(id,{state:'open'},'Wieder offen');
  const n=K.next(t);DB.patch(id,{state:'done'});let nid='';
  if(n){const {title,notes,who,project,prio,time,rec,files}=t;nid=DB.create({title,notes,who,project,prio,time:n.due?time:'',rec,files:[...files],subs:t.subs.map(s=>({t:s.t,d:0})),...n})}
  toast(n?'Erledigt. Nächstes Mal: '+(n.due?day(n.due):wname(n.week)):'Erledigt: '+t.title,()=>{DB.patch(id,{state:'open'});if(nid)DB.patch(nid,{state:'drop'});draw()});draw()}
function toWeek(t,w){if(!w)return{week:'',due:'',time:''};if(!isD(t.due))return{week:w};let d=plus(w,K.dow(t.due));if(d<today()&&w===mon(today()))d=today();return{week:w,due:d}}
const move=(id,w)=>{const t=T(id);if(t)change(id,toWeek(t,w),w?'Verschoben: '+wname(w):'In die Sammlung gelegt')};
const meet=w=>meets().find(m=>m.week===w);
function mset(f,delay=0){const m=meet(U.plan);if(m)DB.patch(m.id,f,delay);else DB.create({id:'meeting-'+U.plan,meeting:true,title:'Wochenmeeting KW '+kw(U.plan)+'/'+K.kwYear(U.plan),week:U.plan,...f})}

/* ---------- Hinweise ---------- */
let tt;function toast(m,undo){clearTimeout(tt);const x=$('toast');x.innerHTML=`<span>${esc(m)}</span>${undo?'<button type="button">Rückgängig</button>':''}`;
  const b=x.querySelector('button');if(b)b.onclick=()=>{hide();undo()};const hide=()=>{try{x.hidePopover()}catch(e){}};hide();try{x.showPopover()}catch(e){}tt=setTimeout(hide,undo?8000:4500)}
function banner(){const n=DB.pend();$('banner').innerHTML=S.err?`<div class="bn" role="alert"><span>${esc(S.err)}${n?` ${n===1?'Eine Änderung wartet':n+' Änderungen warten'} noch.`:''}</span><span class="row"><button class="btn" data-act="reload">Erneut versuchen</button>${/Schlüssel/.test(S.err)?'<button class="btn" data-act="newkey">Schlüssel eingeben</button>':''}</span></div>`:'';
  $('sub').textContent=S.demo?'Vorschau mit Beispielen':n&&!S.err?'Wird gespeichert …':'KW '+kw(today())+', '+day(today())}

/* ---------- Bausteine ---------- */
function card(t,o={}){const s=t.subs,m=[],x=U.exp.has(t.id);
  if(o.who)m.push(`<span class="wo ${wc(t.who)}">${wn(t.who)}</span>`);
  if(t.prio===1&&!isDone(t))m.push('<em class="hi">Wichtig</em>');
  if(isD(t.due))m.push(`<em class="${late(t)?'w':''}">${t.due===today()?'Heute':t.due===plus(today(),1)?'Morgen':day(t.due)}${t.time?', '+esc(t.time):''}${late(t)?' (überfällig)':''}</em>`);
  else if(late(t))m.push('<em class="w">Liegengeblieben</em>');else if(o.wk&&t.week)m.push(`<em>${wname(t.week)}</em>`);
  if(t.project&&!o.np)m.push(esc(t.project));
  if(t.rec)m.push(K.RECS[t.rec]);if(t.files.length)m.push(t.files.length===1?'1 Datei':t.files.length+' Dateien');if(t.notes)m.push('Notiz');if(t.prio===3&&!isDone(t))m.push('Niedrig');
  return`<article class="t ${isDone(t)?'dn':''}" draggable="true" data-id="${esc(t.id)}"><button class="ck" role="checkbox" aria-checked="${isDone(t)}" aria-label="${esc(t.title)} erledigt" data-act="done"><i></i></button><button class="tt" data-act="open"><b>${esc(t.title||'Ohne Titel')}</b><span>${m.map(x=>x[0]==='<'?x:`<span>${x}</span>`).join('')}</span></button>${s.length?`<button class="stp" data-act="exp" aria-expanded="${x}" aria-label="Checkliste: ${s.filter(x=>x.d).length} von ${s.length} erledigt">${s.filter(x=>x.d).length}/${s.length}</button>`:'<span></span>'}
  ${x&&s.length?`<div class="steps-in">${s.map((q,i)=>`<div class="st ${q.d?'d':''}"><button class="ck" role="checkbox" aria-checked="${!!q.d}" aria-label="${esc(q.t)}" data-act="step1" data-n="${i}"><i></i></button><span>${esc(q.t)}</span></div>`).join('')}</div>`:''}${o.ac?`<div class="ac">${o.ac}</div>`:''}</article>`}
const addf=(k,ph)=>`<form class="add" data-add="${esc(k)}"><input class="f" id="add-${esc(k.replace(/[^\w]/g,'_'))}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" maxlength="500" autocomplete="off" enterkeyhint="done"><button class="btn" aria-label="Hinzufügen">+</button></form>`;
const sec=(k,h,l,o={})=>l.length?`<details data-sec="${k}" ${U.shut.has(k)?'':'open'}><summary class="sec ${o.warn?'w':''}">${h} (${l.length})</summary>${l.map(t=>card(t,o)).join('')}</details>`:'';
function col(w,l,wk,o={}){const d=l.filter(isDone).length,now=wk===mon(today()),op=sort(l.filter(t=>!isDone(t))),dn=l.filter(isDone).sort((a,b)=>b.done-a.done);
  const A=op.filter(late),B=op.filter(t=>now&&!late(t)&&t.due===today()),C=op.filter(t=>!A.includes(t)&&!B.includes(t)&&isD(t.due)),D=op.filter(t=>!A.includes(t)&&!isD(t.due)),c=o.ac?{ac:o.ac}:{};
  return`<section class="col ${wc(w)} ${o.cur?'cur':''}" data-drop="who" data-w="${w}"><header><h2>${wn(w)}</h2><span>${l.length?d+' von '+l.length+' erledigt':'Noch nichts geplant'}</span></header><div class="bar"><i style="width:${l.length?d/l.length*100:0}%"></i></div><div class="b">
  ${sec(w+'a','Liegengeblieben',A,{warn:1,...c})}${sec(w+'b','Heute',B,c)}${sec(w+'c','Mit Termin',C,c)}${sec(w+'d','Im Lauf der Woche',D,c)}${addf('w|'+w+'|'+wk,w==='both'?'Gemeinsame Aufgabe':w?'Aufgabe für '+wn(w):'Aufgabe ohne Person')}${sec(w+'e','Erledigt',dn)}</div></section>`}
const inWeek=w=>all().filter(t=>isDone(t)?(t.done?mon(K.ds(new Date(t.done)))===w:weekOf(t)===w):weekOf(t)===w||(w===mon(today())&&weekOf(t)&&weekOf(t)<w));
const weekNav=(w,extra='')=>`<div class="row"><button class="btn" data-act="wk" data-n="-7" aria-label="Woche zurück">‹</button>${w===mon(today())?'':'<button class="btn" data-act="wk" data-n="0">Heute</button>'}<button class="btn" data-act="wk" data-n="7" aria-label="Woche weiter">›</button>${extra}</div>`;

/* ---------- Ansichten ---------- */
const V={
woche(){const w=U.wk,l=inWeek(w),by=x=>l.filter(t=>t.who===x),cur=WHO.includes(U.who)&&U.who!==''||U.who==='none'?U.who:me()||'h',is=x=>(x||'none')===cur;
  return`<div class="in"><div class="top"><div><h2>${wname(w)}</h2><p class="muted">${span(w)}, KW ${kw(w)}</p></div>${weekNav(w)}</div>
  <div class="h-seg only-s" style="margin-bottom:12px" role="group" aria-label="Person">${[me()||'h',other(),'both',''].map(x=>`<button data-act="pers" data-w="${x||'none'}" aria-pressed="${is(x)}">${x?wn(x):'Offen'}<br>${by(x).filter(t=>!isDone(t)).length}</button>`).join('')}</div>
  <div class="cols sw">${[me()||'h',other(),'both',''].map(x=>col(x,by(x),w,{cur:is(x)})).join('')}</div></div>`},
planen(){const c=sort(open().filter(t=>!weekOf(t))),m=mon(today()),f=open().filter(t=>weekOf(t)>=m),end=plus(m,56),far=f.filter(t=>weekOf(t)>=end),
  opt=`<button class="btn" data-act="mv" data-w="${m}">Diese Woche</button><button class="btn" data-act="mv" data-w="${plus(m,7)}">Nächste Woche</button><button class="btn" data-act="open">Datum wählen</button>`;
  return`<div class="in"><div class="top"><div><h2>Planen</h2><p class="muted">Ideen sammeln und in die nächsten Wochen verteilen.</p></div></div>
  <div class="two2"><section data-drop="week" data-w=""><h3 style="margin-bottom:10px">Sammlung (${c.length})</h3>${addf('c','Idee oder Aufgabe ohne Termin')}${c.map(t=>card(t,{who:1,ac:opt})).join('')||'<p class="empty">Hier landet alles, was noch keine Woche hat.</p>'}</section>
  <section><h3 style="margin-bottom:10px">Kommende Wochen</h3>${[...Array(8)].map((_,i)=>{const w=plus(m,i*7),l=f.filter(t=>weekOf(t)===w);return`<div class="wk" data-drop="week" data-w="${w}"><h3><span>${wname(w)}</span><small>${span(w)}</small></h3>${sort(l).map(t=>card(t,{who:1})).join('')}${addf('p|'+w,'Aufgabe für diese Woche')}</div>`}).join('')}${far.length?`<div class="wk"><h3>Später</h3>${sort(far).map(t=>card(t,{who:1,wk:1})).join('')}</div>`:''}</section></div></div>`},
projekte(){const q=U.q.trim().toLowerCase(),hit=t=>!q||[t.title,t.notes,t.project,...t.subs.map(s=>s.t)].join(' ').toLowerCase().includes(q),L=all().filter(hit),
  g=[...projects(),''].map(p=>({p,l:L.filter(t=>t.project===p)})).filter(x=>x.l.length||(x.p&&!q));
  return`<div class="in"><div class="top"><div><h2>Projekte</h2><p class="muted">Alles Offene und Erledigte nach Thema.</p></div><input class="f" id="q" type="search" style="max-width:340px" placeholder="Aufgaben durchsuchen" aria-label="Aufgaben durchsuchen" value="${esc(U.q)}"></div>
  <div class="pros">${g.map(({p,l})=>{const o=sort(l.filter(t=>!isDone(t))),d=l.filter(isDone).sort((a,b)=>b.done-a.done),k='p'+p;return`<details class="pro" data-sec="${esc(k)}" ${U.shut.has(k)?'':'open'}><summary><b>${esc(p||'Ohne Projekt')}</b> <span class="muted">${o.length} offen</span></summary>${o.map(t=>card(t,{who:1,np:1,wk:1})).join('')}${p?addf('j|'+p,'Aufgabe in diesem Projekt'):''}${d.length?`<details ${q?'open':''}><summary class="sec">Erledigt (${d.length})</summary>${d.slice(0,50).map(t=>card(t,{who:1,np:1})).join('')}</details>`:''}</details>`}).join('')||'<p class="empty">Nichts gefunden.</p>'}</div>
  <form class="add" data-add="proj" style="max-width:420px;margin-top:18px"><input class="f" id="add-proj" placeholder="Neues Projekt" aria-label="Neues Projekt" maxlength="40" autocomplete="off"><button class="btn">Anlegen</button></form></div>`},
meeting(){const P=U.plan,M=meet(P)||{dec:[],notes:'',state:'open'},N=['Rückblick','Liegengeblieben','Neue Woche','Entscheidungen','Abschluss'],i=U.step,m=mon(today());
  const old=meets().filter(x=>isDone(x)).sort((a,b)=>b.week.localeCompare(a.week)),prev=old.find(x=>x.week<P),since=prev?prev.done:Date.now()-6048e5;
  const done=all().filter(t=>isDone(t)&&t.done>since).sort((a,b)=>b.done-a.done),left=sort(open().filter(t=>weekOf(t)&&weekOf(t)<P)),wl=all().filter(t=>weekOf(t)===P),by=x=>wl.filter(t=>t.who===x);
  const give=`<button class="btn" data-act="give" data-w="h">Hannah</button><button class="btn" data-act="give" data-w="t">Tobias</button><button class="btn" data-act="give" data-w="both">Gemeinsam</button>`;
  const opts=[m,plus(m,7),plus(m,14)];if(!opts.includes(P))opts.unshift(P);
  const B=[
  ()=>`<h3>Was haben wir geschafft?</h3><p class="lead">Erledigt seit ${fmt(K.ds(new Date(since)),{weekday:'long',day:'numeric',month:'long'})}.</p>${prev?.dec.length?`<h3>Letztes Mal beschlossen</h3><div style="margin:8px 0 20px">${prev.dec.map(d=>`<div class="li"><span>${esc(d)}</span></div>`).join('')}</div>`:''}<div class="two2">${WHO.map(w=>{const l=done.filter(t=>t.who===w);return l.length||w==='h'||w==='t'?`<section><h3 style="margin-bottom:10px">${wn(w)}: ${l.length}</h3>${l.map(t=>card(t)).join('')||'<p class="empty">Noch nichts abgehakt.</p>'}</section>`:''}).join('')}</div>`,
  ()=>`<h3>Was ist liegengeblieben?</h3><p class="lead">Entscheidet für jede Aufgabe: abhaken, neu einplanen oder zurück in die Sammlung. Antippen öffnet sie zum Bearbeiten.</p>${left.map(t=>card(t,{who:1,ac:`<button class="btn" data-act="mv" data-w="${P}">${wname(P)}</button><button class="btn" data-act="mv" data-w="${plus(P,7)}">Eine Woche später</button><button class="btn" data-act="mv" data-w="">Sammlung</button>`})).join('')||'<p class="empty">Alles erledigt oder neu eingeplant.</p>'}`,
  ()=>`<h3>Wer macht was?</h3><p class="lead">${wname(P)}, ${span(P)}. Gebt Aufgaben aus der Sammlung jemandem von euch. Antippen öffnet sie zum Bearbeiten.</p><div class="cols">${['h','t','both'].map(x=>col(x,by(x),P)).join('')}${by('').length?col('',by(''),P,{ac:give}):''}</div><h3 style="margin:20px 0 10px">Aus der Sammlung</h3>${addf('c','Neue Idee oder Aufgabe')}${sort(open().filter(t=>!weekOf(t))).map(t=>card(t,{who:1,ac:give})).join('')||'<p class="empty">Die Sammlung ist leer.</p>'}`,
  ()=>`<h3>Was halten wir fest?</h3><p class="lead">Entscheidungen erscheinen beim nächsten Meeting wieder im Rückblick.</p><div class="two2"><section><h3 style="margin-bottom:10px">Entscheidungen</h3>${M.dec.map((d,n)=>`<div class="li"><span>${esc(d)}</span><span class="row" style="flex:none;gap:0"><button class="btn q0" data-act="dtask" data-n="${n}">Als Aufgabe</button><button class="x" data-act="ddel" data-n="${n}" aria-label="Entscheidung entfernen">×</button></span></div>`).join('')}${addf('d','Wir haben entschieden …')}</section><section><label class="lb" for="mnotes">Notizen</label><textarea class="f" id="mnotes" style="min-height:180px">${esc(M.notes)}</textarea></section></div>`,
  ()=>{const w=by('').length;return`<h3>${isDone(M)?'Meeting abgeschlossen':'Passt das so für euch?'}</h3><p class="lead">${wname(P)}, ${span(P)}. ${w?(w===1?'Eine Aufgabe hat':w+' Aufgaben haben')+' noch niemanden.':'Alle Aufgaben sind verteilt.'}${left.length?' '+(left.length===1?'Eine ältere ist':left.length+' ältere sind')+' noch offen.':''}</p><div class="sums">${['h','t','both'].map(w=>`<div class="${wc(w)}"><b>${by(w).filter(t=>!isDone(t)).length}</b>${wn(w)}</div>`).join('')}</div>${dated(P).length?`<div class="li"><span>${dated(P).length===1?'Ein fester Termin':dated(P).length+' feste Termine'} für ${wn(me())}</span><button class="btn" data-act="icsweek">Kalenderdatei für Outlook</button></div>`:''}`}][i]();
  return`<div class="in"><div class="top"><div><h2>Wochenmeeting</h2><p class="muted">In fünf Schritten durch eure Woche.</p></div><label class="row"><span>Wir planen</span><select class="f" id="plan" style="width:auto;max-width:100%">${opts.map(w=>`<option value="${w}" ${w===P?'selected':''}>${wname(w)}, ${span(w)}</option>`).join('')}</select></label></div>
  <div class="steps" role="group" aria-label="Schritte">${N.map((n,k)=>`<button data-act="step" data-n="${k}" ${k===i?'aria-current="step"':''}>${n}</button>`).join('')}</div>${B}
  <div class="foot"><button class="btn" data-act="step" data-n="${i-1}" ${i?'':'disabled'}>Zurück</button>${i<4?`<button class="btn p" data-act="step" data-n="${i+1}">Weiter: ${N[i+1]}</button>`:`<button class="btn p" data-act="finish">${isDone(M)?'Zur Woche':'Meeting abschließen'}</button>`}</div>
  ${old.length&&(i===0||i===4)?`<h3 style="margin:10px 0">Frühere Meetings</h3>${old.map(x=>`<details class="wk"><summary>Planung für ${span(x.week)}</summary>${x.dec.map(d=>`<p>Entschieden: ${esc(d)}</p>`).join('')}<p style="white-space:pre-wrap">${esc(x.notes)||(x.dec.length?'':'Keine Notizen.')}</p></details>`).join('')}`:''}</div>`}
};
const dated=w=>open().filter(t=>isD(t.due)&&weekOf(t)===w&&(t.who===me()||t.who==='both'));
/* Ersetzt Inhalt und erhält angefangene Eingaben samt Cursor */
function swap(el,h){const a=document.activeElement,k=a&&el.contains(a)&&a.id?{id:a.id,v:a.value,s:a.selectionStart,e:a.selectionEnd,tx:/^(INPUT|TEXTAREA)$/.test(a.tagName)}:0,dr={};
  el.querySelectorAll('[id^=add-]').forEach(i=>{if(i.value)dr[i.id]=i.value});const sl=el.querySelector('.steps')?.scrollLeft;el.innerHTML=h;for(const i in dr)if($(i))$(i).value=dr[i];
  const sn=el.querySelector('.steps');if(sn&&sl)sn.scrollLeft=sl;
  const n=k&&$(k.id);if(n){if(k.tx&&!/^(date|time)$/.test(n.type))n.value=k.v;n.focus({preventScroll:true});try{if(k.tx)n.setSelectionRange(k.s,k.e)}catch(e){}}}
function draw(){banner();document.querySelectorAll('.h-tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===U.view));$('me').textContent=ME?H.PEOPLE[ME].short:'Wer?';
  if(!S.ready&&!S.demo){$('view').innerHTML=`<p class="empty in">${S.err?'Noch keine Aufgaben geladen.':'Aufgaben werden geladen …'}</p>`;return}
  const y=$('main').scrollTop;swap($('view'),V[U.view]());$('main').scrollTop=y}
const typing=()=>{const a=document.activeElement;return a&&$('view').contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)};
let rt,dirty=false;DB.onChange(()=>{clearTimeout(rt);rt=setTimeout(()=>{banner();if(typing()||document.querySelector('dialog[open]'))dirty=true;else draw()},80)});
$('main').addEventListener('focusout',()=>setTimeout(()=>{if(dirty&&!typing()){dirty=false;draw()}},400));

/* ---------- Schnell erfassen ---------- */
const C={skip:[],who:null,project:null,due:'',week:'',time:''};
const creset=()=>Object.assign(C,{skip:[],who:null,project:null,due:'',week:'',time:''});
function cread(){const o=K.parse($('tx').value,{projects:projects(),skip:C.skip});
  if(C.due||C.week){o.due=C.due;o.week=C.week||mon(C.due)}if(C.time){o.time=C.time;if(!o.due)o.due=today()}if(o.due)o.week=mon(o.due);
  if(C.project!==null)o.project=C.project;o.who=C.who!==null?C.who:o.who!==null?o.who:o.week||/^\s*erinner\w* mich/i.test($('tx').value)?me():'';return o}
function cview(){const on=!!$('tx').value.trim();$('cap-more').hidden=!on;if(!on)return;const o=cread(),T=today(),N=plus(mon(T),7);
  swap($('cap-more'),`<div class="qs" role="group" aria-label="Wann">${[['due',T,'Heute'],['due',plus(T,1),'Morgen'],['week',N,'Nächste Woche']].map(([k,v,n])=>`<button type="button" class="q" data-act="cq" data-k="${k}" data-v="${v}" aria-pressed="${k==='due'?o.due===v:!o.due&&o.week===v}">${n}</button>`).join('')}<label class="q">Uhrzeit <input type="time" id="c-time" value="${o.time}" aria-label="Uhrzeit"></label><label class="q">Datum <input type="date" id="c-due" value="${o.due}" aria-label="Datum"></label></div>
  <div class="qs"><label class="q">Wer <select id="c-who">${WHO.map(w=>`<option value="${w}" ${w===o.who?'selected':''}>${wn(w)}</option>`).join('')}</select></label><label class="q">Projekt <select id="c-pro"><option value="">Keins</option>${projects().map(p=>`<option ${p===o.project?'selected':''}>${esc(p)}</option>`).join('')}</select></label></div>
  <p class="cappre" aria-live="polite"><b>${esc(o.title||'…')}</b>: ${[wn(o.who),o.due?day(o.due)+(o.time?', '+o.time:''):o.week?wname(o.week):'Sammlung',o.project,o.rec&&K.RECS[o.rec],o.prio===1&&'Wichtig'].filter(Boolean).map(esc).join(', ')}${o.chips.length?' <button type="button" class="btn q0" data-act="craw">Text unverändert lassen</button>':''}</p>`)}
$('tx').addEventListener('input',cview);
$('cap').addEventListener('change',e=>{const i=e.target;if(i.id==='c-time')C.time=i.value;else if(i.id==='c-due'){if(i.value){C.due=i.value;C.week=''}else{C.due=C.week='';C.skip.push('date')}}else if(i.id==='c-who')C.who=i.value;else if(i.id==='c-pro')C.project=i.value;else return;cview()});
$('cap').addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();const o=cread();if(!o.title)return $('tx').focus();const {chips,dated,...f}=o;f.project=f.project||'';
  const id=DB.create(f);$('tx').value='';creset();cview();if(rec)rec.stop();
  toast(`Erfasst für ${f.who?wn(f.who):'später'}: ${f.due?day(f.due)+(f.time?', '+f.time:''):f.week?wname(f.week):'Sammlung'}`,()=>{DB.patch(id,{state:'drop'});draw()});draw()});
let rec=null;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
$('mic').addEventListener('click',()=>{if(rec)return rec.stop();const no=()=>{$('tx').focus();toast('Tippe auf das Mikrofon deiner Tastatur und sprich.')};
  if(!SR)return no();const r=new SR(),b=$('mic'),base=$('tx').value.trim();r.lang='de-DE';r.interimResults=true;
  r.onresult=e=>{$('tx').value=[base,[...e.results].map(x=>x[0].transcript).join('')].filter(Boolean).join(' ');cview()};
  r.onerror=e=>{if(e.error!=='aborted'&&e.error!=='no-speech')no()};r.onend=()=>{rec=null;b.classList.remove('on');b.setAttribute('aria-label','Sprechen')};
  try{r.start();rec=r;b.classList.add('on');b.setAttribute('aria-label','Aufnahme beenden')}catch(e){no()}});

/* ---------- Aufgabe bearbeiten ---------- */
function sheet(id){const t=T(id);if(!t)return $('sheet').close();U.open=id;const m=mon(today()),w=weekOf(t),ws=[...Array(14)].map((_,i)=>plus(m,i*7));if(w&&!ws.includes(w))ws.unshift(w);
  const urls=(t.notes.match(/https:\/\/[^\s<>"']+/g)||[]),seg=(k,l)=>`<div class="segs ${l.length===4?'q4':''}" role="group">${l.map(([v,n,c])=>`<button type="button" class="${c||''}" data-act="fs" data-k="${k}" data-v="${v}" aria-pressed="${String(t[k])===String(v)}">${n}</button>`).join('')}</div>`;
  const pick=open().filter(x=>x.id!==id&&!x.meeting).sort((a,b)=>(b.project===t.project)-(a.project===t.project)||a.title.localeCompare(b.title,'de'));
  const sy=$('sheet').querySelector('.sb')?.scrollTop||0;
  swap($('sheet'),`<div class="hx"><button class="btn big" data-act="done2">${isDone(t)?'Wieder öffnen':'✓ Abhaken'}</button><button class="btn p big" data-act="close">Fertig</button></div>
  <div class="sb" tabindex="-1"><textarea class="f" id="f-title" aria-label="Titel" data-f="title" maxlength="250" rows="1">${esc(t.title)}</textarea>
  <div class="sg"><div class="sc side">
  <section><span class="lb">Wer</span>${seg('who',WHO.map(x=>[x,wn(x),wc(x)]))}</section>
  <section><span class="lb">Wann</span><div class="segs q4">${[['Heute',today()],['Morgen',plus(today(),1)]].map(([n,d])=>`<button type="button" data-act="fd" data-v="${d}" aria-pressed="${t.due===d}">${n}</button>`).join('')}<button type="button" data-act="fw" data-v="${plus(m,7)}" aria-pressed="${!t.due&&w===plus(m,7)}">Nächste Woche</button><button type="button" data-act="fw" data-v="" aria-pressed="${!w}">Sammlung</button></div>
  <label class="ln"><span>Woche</span><select class="f" id="f-week"><option value="">Noch offen</option>${ws.map(x=>`<option value="${x}" ${x===w?'selected':''}>${wname(x)}, ab ${fmt(x,{day:'numeric',month:'numeric'})}</option>`).join('')}</select></label>
  <label class="ln"><span>Fester Tag</span><input class="f" id="f-due" type="date" value="${t.due}"></label>
  ${t.due?`<label class="ln"><span>Uhrzeit</span><input class="f" id="f-time" type="time" value="${t.time}"></label>`:''}
  <label class="ln"><span>Wiederholen</span><select class="f" id="f-rec"><option value="">Einmalig</option>${Object.entries(K.RECS).map(([k,n])=>`<option value="${k}" ${k===t.rec?'selected':''}>${n}</option>`).join('')}</select></label>
  ${t.due?`<div class="row" style="margin-top:12px"><a class="btn" target="_blank" rel="noopener" href="${esc(K.outlook(t))}">In Outlook eintragen</a><button class="btn" data-act="ics">Kalenderdatei</button></div><p class="muted" style="margin-top:6px">Spätere Änderungen bitte auch in Outlook anpassen.</p>`:''}</section>
  <section><label><span class="lb">Projekt</span><select class="f" id="f-project"><option value="">Keins</option>${projects().map(p=>`<option ${p===t.project?'selected':''}>${esc(p)}</option>`).join('')}</select></label></section>
  <section><span class="lb">Priorität</span>${seg('prio',[[1,'Wichtig'],[2,'Normal'],[3,'Niedrig']])}</section></div>
  <div class="sc">
  <section><span class="lb">Checkliste${t.subs.length?` <small>${t.subs.filter(s=>s.d).length} von ${t.subs.length} erledigt</small>`:''}</span>${t.subs.length?`<div class="cl">${t.subs.map((s,i)=>`<div class="st ${s.d?'d':''}"><button class="ck" role="checkbox" aria-checked="${!!s.d}" aria-label="${esc(s.t)} erledigt" data-act="sck" data-n="${i}"><i></i></button><textarea rows="1" id="s-${i}" data-sub="${i}" aria-label="Schritt" maxlength="300">${esc(s.t)}</textarea><button class="x" data-act="sdel" data-n="${i}" aria-label="Schritt entfernen" title="Schritt entfernen">×</button></div>`).join('')}</div>`:''}${addf('s','Nächster Schritt')}</section>
  <section><label><span class="lb">Notizen und Links</span><textarea class="f" id="f-notes" data-f="notes" maxlength="20000">${esc(t.notes)}</textarea></label>${urls.map(u=>`<p class="muted" style="overflow-wrap:anywhere;margin-top:6px"><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></p>`).join('')}</section>
  <section><span class="lb">Dateien</span>${t.files.map((f,i)=>`<div class="li"><button class="btn q0" data-act="fopen" data-n="${i}">${esc(f.n)}</button><button class="x" data-act="fdel" data-n="${i}" aria-label="Datei entfernen">×</button></div>`).join('')}<label class="btn">Foto oder Datei hinzufügen<input id="file" type="file" hidden></label></section></div></div>
  <details class="more" ${U.more?'open':''}><summary>Weitere Aktionen</summary><div class="sg">${isDone(t)?'':`<label><span class="lb">Einer anderen Aufgabe unterordnen</span><select class="f" id="f-merge"><option value="">Aufgabe wählen …</option>${pick.map(x=>`<option value="${esc(x.id)}">${esc((x.project?x.project+': ':'')+x.title)}</option>`).join('')}</select></label>`}${t.subs.length?`<label><span class="lb">Schritt zur eigenen Aufgabe machen</span><select class="f" id="f-out"><option value="">Schritt wählen …</option>${t.subs.map((s,i)=>`<option value="${i}">${esc(s.t)}</option>`).join('')}</select></label>`:''}</div>
  <div class="row" style="justify-content:space-between;margin-top:16px"><button class="btn d" data-act="del">Aufgabe löschen</button>${t.num?`<a class="btn q0" target="_blank" rel="noopener" href="https://github.com/${H.CFG.owner}/${H.CFG.repo}/issues/${t.num}">Bei GitHub ansehen</a>`:''}</div></details></div>`);
  if(!$('sheet').open){$('sheet').showModal();$('sheet').querySelector('.sb').focus()}$('sheet').querySelectorAll('textarea').forEach(fit);$('sheet').querySelector('.sb').scrollTop=sy}
/* Textfelder wachsen mit dem Inhalt */
const fit=x=>{x.style.height='auto';x.style.height=x.scrollHeight+2+'px'};
$('sheet').addEventListener('input',e=>{if(e.target.tagName==='TEXTAREA')fit(e.target)});
$('sheet').addEventListener('keydown',e=>{const i=e.target;if(e.key!=='Enter'||e.isComposing||!(i.id==='f-title'||i.dataset.sub))return;e.preventDefault();if(i.dataset.sub)($('s-'+(+i.dataset.sub+1))||$('add-s')).focus();else i.blur()});
$('sheet').addEventListener('toggle',e=>{if(e.target.className==='more')U.more=e.target.open},true);
$('sheet').addEventListener('close',()=>{U.open='';U.more=false;$('sheet').innerHTML='';DB.send();draw()});$('set').addEventListener('close',draw);
for(const d of[$('sheet'),$('set')])d.addEventListener('click',e=>{if(e.target===d)d.close()});
/* Ordnet eine Aufgabe als Schritt(e) einer anderen unter */
function merge(id,to){const a=T(id),b=T(to);if(!a||!b)return;const old={subs:b.subs,notes:b.notes,files:b.files};
  DB.patch(to,{subs:[...b.subs,{t:a.title,d:0},...a.subs],notes:[b.notes,a.notes&&a.title+': '+a.notes].filter(Boolean).join('\n\n'),files:[...b.files,...a.files]});DB.patch(id,{state:'drop'});$('sheet').close();
  toast('Jetzt ein Schritt von: '+b.title,()=>{DB.patch(to,old);DB.patch(id,{state:'open'});draw()});draw()}
function save(n,data,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
async function shrink(f){if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size<9e5)return f;try{const b=await createImageBitmap(f),k=Math.min(1,2000/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));return o&&o.size<f.size?new File([o],f.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):f}catch(e){return f}}
async function upload(id,f){if(S.demo)return toast('In der Vorschau können keine Dateien gespeichert werden.');if(f.size>2e7)return toast('Die Datei ist größer als 20 MB.');toast('Datei wird gespeichert …');
  try{f=await shrink(f);const n=f.name.replace(/[^\p{L}\p{N}._ -]/gu,'_').slice(-80),p=`Planer/Dateien/${id}/${Date.now().toString(36)}-${n.replace(/\s+/g,'_')}`;await H.writeBytes(p,new Uint8Array(await f.arrayBuffer()),'Planer: Datei hinzugefügt');
    const t=T(id);if(!t)return;DB.patch(id,{files:[...t.files,{n,p}]});toast('Datei hinzugefügt');if(U.open===id)sheet(id)}catch(e){toast('Die Datei konnte nicht gespeichert werden. '+(e.message||''))}}
const MIME={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',pdf:'application/pdf'};

/* ---------- Morgenübersicht ---------- */
const PK='Planer/Push/oeffentlicher-schluessel.txt',b64u=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),txt=s=>new TextEncoder().encode(s);
const canPush=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const subPath=async s=>`Planer/Push/${ME}-${b64u(await crypto.subtle.digest('SHA-256',txt(s.endpoint))).slice(0,12)}.json`;
const getSub=async()=>canPush()?(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription():null;
async function pushOn(){const ask=Notification.requestPermission(); /* iPhone: muss direkt auf den Fingertipp folgen */
  if(await ask!=='granted')return toast('Mitteilungen sind auf diesem Gerät nicht erlaubt. Das lässt sich in den Einstellungen des Geräts ändern.');
  const k=await H.readBytes(PK);if(!k)return toast('Zuerst muss die Morgenübersicht einmal eingerichtet werden.');
  const r=await navigator.serviceWorker.ready,key=new TextDecoder().decode(k.bytes).trim(),old=await r.pushManager.getSubscription();if(old&&b64u(old.options.applicationServerKey)!==key)await old.unsubscribe();
  const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});await H.writeBytes(await subPath(s),txt(JSON.stringify(s)),'Planer: Morgenübersicht eingeschaltet');toast('Die Morgenübersicht kommt jetzt auf dieses Gerät.')}
async function pushOff(){const s=await getSub();if(!s)return;const p=await subPath(s);await s.unsubscribe();await H.removeFile(p,'Planer: Morgenübersicht ausgeschaltet').catch(()=>{});toast('Morgenübersicht ausgeschaltet.')}
/* Erzeugt das Schlüsselpaar im Browser. Der geheime Teil wird nur angezeigt und nirgends gespeichert. */
async function pushKey(){if(await H.readBytes(PK)&&!confirm('Es gibt schon einen Schlüssel. Ein neuer schaltet die Morgenübersicht auf allen Geräten ab. Trotzdem neu erzeugen?'))return'';
  const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']),j=await crypto.subtle.exportKey('jwk',k.privateKey),pub=b64u(await crypto.subtle.exportKey('raw',k.publicKey));await H.writeBytes(PK,txt(pub),'Planer: Schlüssel für die Morgenübersicht');return j.d}
async function settings(secret=''){const on=!S.demo&&!!await getSub().catch(()=>null),std=matchMedia('(display-mode: standalone)').matches||navigator.standalone,ios=/iPhone|iPad/.test(navigator.userAgent);
  swap($('set'),`<div class="sh"><div class="hx"><h2>Einstellungen</h2><button class="btn p" data-act="close">Fertig</button></div>
  <div><span class="lb">Wer nutzt dieses Gerät?</span><div class="segs"><button data-act="iam" data-p="H" aria-pressed="${ME==='H'}">Hannah</button><button data-act="iam" data-p="T" aria-pressed="${ME==='T'}">Tobias</button></div></div>
  <div><span class="lb">Aussehen</span><div class="segs">${[['','Wie das Gerät'],['light','Hell'],['dark','Dunkel']].map(([v,n])=>`<button data-act="smode" data-v="${v}" aria-pressed="${(mode()||'')===v}">${n}</button>`).join('')}</div></div>
  <div><span class="lb">Morgens eine Übersicht</span><p class="muted" style="margin-bottom:8px">Jeden Morgen eine Mitteilung mit deinen Aufgaben für den Tag.</p>${S.demo?'<p class="muted">In der Vorschau nicht verfügbar.</p>':ios&&!std?'<p>Lege den Planer zuerst auf den Startbildschirm: in Safari auf Teilen, dann „Zum Home-Bildschirm“.</p>':canPush()?`<button class="btn" data-act="${on?'poff':'pon'}">${on?'Auf diesem Gerät ausschalten':'Auf diesem Gerät einschalten'}</button>`:'<p>Dieser Browser kann keine Mitteilungen anzeigen.</p>'}</div>
  ${S.demo?'':`<details ${secret?'open':''}><summary class="sec">Morgenübersicht einmalig einrichten</summary>${secret?`<p>Lege diesen Text bei GitHub als Geheimnis mit dem Namen <b>PLANER_PUSH</b> ab. Er wird nur jetzt angezeigt.</p><p class="code" style="margin:8px 0">${esc(secret)}</p><div class="row"><button class="btn" data-act="pcopy">Kopieren</button><a class="btn" target="_blank" rel="noopener" href="https://github.com/${H.CFG.owner}/${H.CFG.repo}/settings/secrets/actions/new">GitHub öffnen</a></div>`:'<p class="muted" style="margin-bottom:8px">Nur einer von euch muss das tun.</p><button class="btn" data-act="pkey">Schlüssel erzeugen</button>'}</details>
  <div class="row"><button class="btn" data-act="reload">Neu laden</button><button class="btn" data-act="newkey">GitHub-Schlüssel ändern</button><button class="btn q0 d" data-act="logout">Abmelden</button></div>`}</div>`);if(!$('set').open)$('set').showModal()}
const tryit=f=>async b=>{b.disabled=true;try{await f()}catch(e){toast('Das hat nicht geklappt. '+(e.message||''))}settings()};

/* ---------- Hell und Dunkel: folgt dem Gerät, bis man umschaltet ---------- */
const sys=matchMedia('(prefers-color-scheme: dark)'),mode=()=>H.LS.get('mode',null),dark=()=>mode()?mode()==='dark':sys.matches;
function paint(){document.documentElement.style.colorScheme=mode()||'';const d=dark(),b=$('btn-mode'),n=d?'Helle Ansicht':'Dunkle Ansicht';b.title=n;b.setAttribute('aria-label',n);
  b.innerHTML=`<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d?'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M5.600 18.400l1.500-1.500M16.900 7.100l1.500-1.500"/>':'<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>'}</svg>`}
const setMode=m=>{H.LS.set('mode',m);paint()};sys.addEventListener('change',paint);

/* ---------- Bedienung ---------- */
function go(v){U.view=V[v]?v:'woche';draw();$('main').scrollTop=0}
const hash=v=>{try{history.replaceState(null,'','#'+v)}catch(e){}};
const own=(b,f)=>{DB.patch(U.open,f);sheet(U.open)};
const A={
view(b){hash(b.dataset.v);go(b.dataset.v)},reload(){DB.load(true);DB.send();toast('Wird neu geladen …')},
wk(b){const n=+b.dataset.n;U.wk=n?plus(U.wk,n):mon(today());draw()},pers(b){U.who=b.dataset.w;draw();$('main').scrollTop=0},
done(b,id){toggle(id)},done2(){const id=U.open,d=isDone(T(id));if(!d)$('sheet').close();toggle(id);if(d)sheet(id)},
exp(b,id){U.exp.has(id)?U.exp.delete(id):U.exp.add(id);draw()},
step1(b,id){DB.patch(id,{subs:T(id).subs.map((s,i)=>i==b.dataset.n?{...s,d:s.d?0:1}:s)});draw()},
open(b,id){sheet(id)},close(b){b.closest('dialog').close()},mv(b,id){move(id,b.dataset.w)},
give(b,id){const t=T(id);change(id,{who:b.dataset.w,...(weekOf(t)?{}:{week:U.plan})},(b.dataset.w==='both'?'Gemeinsam: ':wn(b.dataset.w)+' übernimmt: ')+t.title)},
step(b){U.step=Math.max(0,Math.min(4,+b.dataset.n));draw();$('main').scrollTop=0;document.querySelector('.steps [aria-current]')?.scrollIntoView({inline:'center',block:'nearest'})},
finish(){if(meet(U.plan)?.state!=='done'){mset({state:'done'});toast('Meeting abgeschlossen. Gute Woche euch beiden!')}U.wk=U.plan;U.step=0;hash('woche');go('woche')},
dtask(b){DB.create({title:meet(U.plan).dec[b.dataset.n]});toast('Als Aufgabe in die Sammlung gelegt');draw()},
ddel(b){const o=meet(U.plan).dec;mset({dec:o.filter((_,i)=>i!=b.dataset.n)});draw();toast('Entscheidung entfernt',()=>{mset({dec:o});draw()})},
cq(b){const was=b.getAttribute('aria-pressed')==='true';C.due=C.week='';if(was)C.skip.push('date');else C[b.dataset.k]=b.dataset.v;cview();$('tx').focus()},
craw(){C.skip=['who','rec','time','date','prio','project'];cview();$('tx').focus()},
fs(b){own(b,{[b.dataset.k]:b.dataset.k==='prio'?+b.dataset.v:b.dataset.v})},fd(b){own(b,{due:b.dataset.v,week:mon(b.dataset.v)})},fw(b){own(b,{due:'',time:'',week:b.dataset.v})},
sck(b){own(b,{subs:T(U.open).subs.map((x,i)=>i==b.dataset.n?{...x,d:x.d?0:1}:x)})},sdel(b){const o=T(U.open).subs,id=U.open;document.activeElement?.blur();own(b,{subs:o.filter((_,i)=>i!=b.dataset.n)});toast('Schritt entfernt',()=>{DB.patch(id,{subs:o});if(U.open===id)sheet(id);else draw()})},
async fopen(b){const f=T(U.open).files[b.dataset.n],w=window.open('','_blank');try{const r=await H.readBytes(f.p);if(!r)throw 0;const m=MIME[f.p.split('.').pop().toLowerCase()];if(!m||!w){w?.close();return save(f.n,r.bytes,m||'application/octet-stream')}w.location=URL.createObjectURL(new Blob([r.bytes],{type:m}))}catch(e){w?.close();toast('Die Datei konnte nicht geöffnet werden.')}},
fdel(b){const o=T(U.open).files,id=U.open;own(b,{files:o.filter((_,i)=>i!=b.dataset.n)});toast('Datei entfernt',()=>{DB.patch(id,{files:o});if(U.open===id)sheet(id)})},
del(){const id=U.open,s=T(id).state;$('sheet').close();change(id,{state:'drop'});toast('Gelöscht: '+T(id).title,()=>{DB.patch(id,{state:s});draw()})},
ics(){const t=T(U.open);save('termin-'+t.due+'.ics',K.ics([t]),'text/calendar')},icsweek(){save('woche-'+U.plan+'.ics',K.ics(dated(U.plan)),'text/calendar')},
mode(){setMode(dark()?'light':'dark')},smode(b){setMode(b.dataset.v||null);settings()},
settings(){settings()},iam(b){ME=b.dataset.p;H.LS.set('me',ME);draw();settings()},
pon:tryit(pushOn),poff:tryit(pushOff),async pkey(b){b.disabled=true;let s='';try{s=await pushKey()}catch(e){toast('Das hat nicht geklappt. '+(e.message||''))}settings(s)},pcopy(){navigator.clipboard.writeText(document.querySelector('.code').textContent).then(()=>toast('Kopiert'),()=>toast('Bitte von Hand markieren und kopieren.'))},
newkey(){$('set').close();login(2)},logout(){const n=DB.pend();if(!confirm(n?n+' Änderungen sind noch nicht gespeichert und gehen verloren. Trotzdem abmelden?':'Schlüssel und Aufgaben von diesem Gerät löschen?'))return;H.LS.set('gh.token',null);DB.reset();$('set').close();draw();login(2)},
who(b){ME=b.dataset.p;H.LS.set('me',ME);draw();H.LS.get('gh.token','')||S.demo?begin():login(2)}
};
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-act]');if(b&&!b.disabled)A[b.dataset.act]?.(b,b.closest('[data-id]')?.dataset.id)});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;if(!f.dataset.add)return;const i=f.querySelector('input'),v=i.value.trim(),[k,x,y]=f.dataset.add.split('|');if(!v)return;i.value='';
  if(k==='s')return own(0,{subs:[...T(U.open).subs,{t:v,d:0}]});
  if(k==='proj'){if(!projects().includes(v)){S.labels.push(K.PRE+v);DB.keepNow();if(!S.demo)DB.api('/labels',{method:'POST',body:{name:K.PRE+v,color:'185FA5'}}).catch(()=>{S.labels=S.labels.filter(l=>l!==K.PRE+v);toast('Das Projekt konnte nicht angelegt werden.');draw()})}return draw()}
  if(k==='d'){mset({dec:[...(meet(U.plan)?.dec||[]),v]});return draw()}
  const {chips,dated,...o}=K.parse(v,{projects:projects()});if(!o.title)o.title=v;o.who=o.who??'';o.project=o.project||'';
  if(k==='w'){o.who=o.who||x;if(!o.week)o.week=y}else if(k==='p'){if(!o.week)o.week=x}else if(k==='j')o.project=f.dataset.add.slice(2);
  DB.create(o);if((k==='w'&&o.week!==y)||(k==='p'&&o.week!==x)||(k==='c'&&o.week))toast('Erfasst: '+(o.due?day(o.due):wname(o.week)));draw()});
document.addEventListener('input',e=>{const i=e.target,d=i.dataset;if(i.id==='q'){U.q=i.value;draw()}else if(i.id==='mnotes')mset({notes:i.value},1200);
  else if(d.f&&T(U.open))DB.patch(U.open,{[d.f]:i.value},1200);else if(d.sub&&T(U.open))DB.patch(U.open,{subs:T(U.open).subs.map((s,n)=>n==d.sub?{...s,t:i.value}:s)},1200)});
document.addEventListener('change',e=>{const i=e.target,id=U.open;if(i.id==='plan'){U.plan=i.value;i.blur();return draw()}if(!T(id))return;
  if(i.id==='file'){if(i.files[0])upload(id,i.files[0])}else if(i.id==='f-merge'){if(i.value)merge(id,i.value)}
  else if(i.id==='f-out'){const t=T(id),x=t.subs[i.value];if(!x)return;DB.create({title:x.t,who:t.who,project:t.project,week:weekOf(t)});own(0,{subs:t.subs.filter((_,n)=>n!=i.value)});toast('Eigene Aufgabe: '+x.t)}
  else if(i.id==='f-project')own(0,{project:i.value});else if(i.id==='f-week')own(0,toWeek(T(id),i.value));else if(i.id==='f-rec')own(0,{rec:i.value,...(i.value&&!weekOf(T(id))?{week:mon(today())}:{})});
  else if(i.id==='f-due'){if(i.value&&!isD(i.value))return;own(0,i.value?{due:i.value,week:mon(i.value)}:{due:'',time:''})}else if(i.id==='f-time')own(0,{time:i.value})});
document.addEventListener('toggle',e=>{const k=e.target.dataset?.sec;if(k)e.target.open?U.shut.delete(k):U.shut.add(k)},true);
/* Ziehen am Computer */
let drag='';const zone=e=>e.target.closest?.('[data-drop]'),clr=z=>document.querySelectorAll('.over').forEach(x=>x!==z&&x.classList.remove('over'));
document.addEventListener('dragstart',e=>{drag=e.target.closest?.('[data-id]')?.dataset.id||'';e.dataTransfer?.setData('text/plain','')});
document.addEventListener('dragover',e=>{const z=drag&&zone(e);clr(z);if(z){e.preventDefault();z.classList.add('over')}});
document.addEventListener('drop',e=>{const z=drag&&zone(e);if(!z)return;e.preventDefault();const id=drag;drag='';clr();if(z.dataset.drop==='who')change(id,{who:z.dataset.w},'Jetzt bei: '+wn(z.dataset.w));else move(id,z.dataset.w)});
document.addEventListener('dragend',()=>{drag='';clr()});
addEventListener('hashchange',()=>go(location.hash.slice(1)));

/* ---------- Anmelden und Start ---------- */
function login(n){$('login').hidden=false;$('lg-1').hidden=n!==1;$('lg-2').hidden=n!==2;if(n===2)$('tok').focus()}
$('lg-2').addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();const t=$('tok').value.trim();if(!t)return;$('tok-go').disabled=true;$('tok-err').textContent='';const r=await H.checkToken(t);$('tok-go').disabled=false;if(!r.ok){$('tok-err').textContent=r.msg;return}H.LS.set('gh.token',t);$('tok').value='';begin()});
function begin(){$('login').hidden=true;draw();DB.load(true)}
let last=Date.now(),dd=today();document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(dd!==today()){if(U.wk===mon(dd))U.wk=mon(today());dd=today();draw()}if(Date.now()-last>15000){last=Date.now();DB.load()}});
setInterval(()=>{if(!document.hidden)DB.load()},60000);
paint();H.snow($('snow'),$('btn-snow'));if(V[location.hash.slice(1)])U.view=location.hash.slice(1);
if('serviceWorker'in navigator&&!S.demo)navigator.serviceWorker.register('sw.js').catch(()=>{});
draw();if(!ME)login(1);else if(!S.demo&&!H.LS.get('gh.token',''))login(2);else DB.load();
})();
