// Ausführen: node --test planer/kern.test.js
const test=require('node:test'),a=require('node:assert/strict'),K=require('./kern.js');
const now=new Date(2027,0,2,12,0); // Samstag, 2. Januar 2027
const projects=['Haus','Dachgeschoss','Hausnetzwerk','Haus-Finanzierung','Fahrrad'];
const p=(s,o={})=>{const r=K.parse(s,{projects,now,...o});return{title:r.title,who:r.who,project:r.project,prio:r.prio,due:r.due,week:r.week,time:r.time,rec:r.rec}};
const base={who:null,project:null,prio:2,due:'',week:'',time:'',rec:''};
test('Satz wird Aufgabe',()=>{
  a.deepEqual(p('Heizung warten @t #haus nächste Woche !'),{...base,title:'Heizung warten',who:'t',project:'Haus',prio:1,week:'2027-01-04'});
  a.deepEqual(p('erinnere mich morgen um 18 Uhr an Müll rausstellen'),{...base,title:'Müll rausstellen',due:'2027-01-03',week:'2026-12-28',time:'18:00'});
  a.deepEqual(p('Erinnere uns daran, am Freitag die Pflanzen zu gießen'),{...base,title:'Die Pflanzen zu gießen',due:'2027-01-08',week:'2027-01-04'});
  a.deepEqual(p('Sofa ausmessen im Dachgeschoss für uns beide am 15.1.'),{...base,title:'Sofa ausmessen im Dachgeschoss',who:'both',project:'Dachgeschoss',due:'2027-01-15',week:'2027-01-11'});
  a.deepEqual(p('Zahnarzt anrufen 9:30'),{...base,title:'Zahnarzt anrufen',due:'2027-01-03',week:'2026-12-28',time:'09:30'});
  a.deepEqual(p('Wasserzähler ablesen jährlich KW 2'),{...base,title:'Wasserzähler ablesen',week:'2027-01-11',rec:'12m'});
  a.deepEqual(p('Blumen gießen jeden Montag'),{...base,title:'Blumen gießen',due:'2027-01-04',week:'2027-01-04',rec:'1w'});
  a.deepEqual(p('Idee Pergola'),{...base,title:'Idee Pergola'});
});
test('Erkanntes lässt sich abschalten',()=>a.deepEqual(p('Morgen Magazin kündigen',{skip:['date']}),{...base,title:'Morgen Magazin kündigen'}));
test('Datum ohne Jahr liegt nie in der Vergangenheit',()=>{a.equal(p('x 1.1.').due,'2028-01-01');a.equal(p('x 31.2.').due,'')});
test('Kalenderwochen am Jahreswechsel',()=>{a.equal(K.kw('2027-01-02'),53);a.equal(K.kwYear('2027-01-02'),2026);a.equal(K.kw('2027-01-04'),1)});
test('Wiederholung',()=>{
  a.deepEqual(K.next({rec:'1m',due:'2027-01-31'},'2027-01-31'),{due:'2027-02-28',week:'2027-02-22'});
  a.deepEqual(K.next({rec:'1w',week:'2026-12-07'},'2027-01-02'),{due:'',week:'2026-12-28'});
  a.equal(K.next({due:'2027-01-01'}),null)});
const L={h:'login-h',t:'login-t'};
test('Aufgabe übersteht den Weg über ein Issue',()=>{
  const t={id:'abc1',title:'Mail an info@firma.de',who:'both',project:'Haus',prio:1,week:'2027-01-04',due:'2027-01-05',time:'18:00',rec:'1m',notes:'Zeile 1\n\n- Punkt <!-- x -->\n@tobias fragen',subs:[{t:'A @h --> b',d:1},{t:'B',d:0}],files:[{n:'Foto 1.jpg',p:'Planung/Dateien/abc 1.jpg'}],dec:[],meeting:false};
  const i=K.toIssue(t,L,['idee','Projekt: Alt','niedrig']);
  a.deepEqual(i.labels,['idee','planer','Projekt: Haus','wichtig']);a.ok(!/@\w/.test(i.body+i.title));
  const r=K.fromIssue({...i,number:5,state:'open',labels:i.labels.map(name=>({name})),assignees:i.assignees.map(login=>({login}))},L);
  for(const k in t)a.deepEqual(r[k],t[k],k)});
test('Fremdes Issue ohne Kennung',()=>{const r=K.fromIssue({number:9,title:'x',body:null,state:'closed',state_reason:'not_planned',labels:[],assignees:[]},L);a.equal(r.id,'i9');a.equal(r.state,'drop')});
test('Kalender',()=>{const s=K.ics([{id:'1',title:'A, b; c',due:'2027-01-05',time:'23:30',subs:[]}],now);a.match(s,/DTEND:20270106T003000/);a.match(s,/SUMMARY:A\\, b\\; c/);
  a.match(K.outlook({title:'A & B',due:'2027-01-05',time:''}),/subject=A%20%26%20B&startdt=2027-01-05&enddt=2027-01-06&allday=true/)});
