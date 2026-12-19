/* HaTo Kochbuch – Rezeptformat (Markdown), Zutaten, Umrechnen, Einkaufsliste
   Ein Rezept = eine Datei Kochbuch/Rezepte/<kurzname>.md im privaten Repo. Aufbau (Leitfaden in GESTALTUNG/Konzept):
   # Titel / Beschreibung / - **Portionen:** … / ## Zutaten (### Gruppen) / ## Zubereitung (1. …) / ## Tipps / ## Notizen */
(function(root){
'use strict';
const UNITS=['g','kg','mg','ml','l','cl','dl','EL','TL','Msp.','Msp','Prise','Prisen','Pck.','Pck','Packung','Packungen','Päckchen','Dose','Dosen','Bund','Zehe','Zehen','Stück','Stk.','Stk','Scheibe','Scheiben','Becher','Tasse','Tassen','Glas','Gläser','Handvoll','cm','Zweig','Zweige','Blatt','Blätter','Stange','Stangen','Knolle','Knollen','Kopf','Köpfe','Spritzer','Schuss','Würfel','Tüte','Beutel','Flasche','Netz'];
const UNIT_RE=new RegExp('^('+UNITS.map(u=>u.replace(/\./g,'\\.')).sort((a,b)=>b.length-a.length).join('|')+')(?=\\s|$)','i');
const FRAC={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125};
function num(s){s=String(s).trim().replace(',','.');if(FRAC[s]!=null)return FRAC[s];let m=/^(\d+)\s*([½¼¾⅓⅔⅛])$/.exec(s);if(m)return +m[1]+FRAC[m[2]];m=/^(\d+)\s*\/\s*(\d+)$/.exec(s);if(m)return +m[1]/+m[2];m=/^(\d+)\s+(\d+)\/(\d+)$/.exec(s);if(m)return +m[1]+ +m[2]/+m[3];const n=parseFloat(s);return isNaN(n)?null:n}
/* „400 g Tomaten, stückig“ → {qty:400, qty2:null, unit:'g', name:'Tomaten, stückig'} */
function parseIng(line){let s=String(line).replace(/^\s*[-*•]\s*/,'').replace(/\s+/g,' ').trim();if(!s)return null;
  let qty=null,qty2=null;const m=/^((?:\d+[.,]?\d*\s*[½¼¾⅓⅔⅛]?)|[½¼¾⅓⅔⅛]|\d+\s*\/\s*\d+)(?:\s*[-–]\s*((?:\d+[.,]?\d*)|[½¼¾⅓⅔⅛]))?\s*/.exec(s);
  if(m&&m[0].trim()){qty=num(m[1]);qty2=m[2]?num(m[2]):null;s=s.slice(m[0].length)}
  let unit='';const u=UNIT_RE.exec(s);if(u&&(qty!=null||/^(Prise|Msp|Schuss|Spritzer|Handvoll)/i.test(u[1]))){unit=u[1];s=s.slice(u[0].length).trim()}
  return{qty,qty2,unit,name:s}}
function fmtNum(n){if(n==null)return '';const r=Math.round(n*100)/100;const w=Math.floor(r),f=r-w;const F=[[.25,'¼'],[.5,'½'],[.75,'¾'],[1/3,'⅓'],[2/3,'⅔']];
  if(r<10)for(const [v,c] of F)if(Math.abs(f-v)<.02)return (w?w+' ':'')+c;
  if(r>=100)return String(Math.round(r/5)*5);if(r>=10)return String(Math.round(r));return String(Math.round(r*10)/10).replace('.',',')}
function fmtIng(it,factor=1){if(!it)return '';const q=it.qty!=null?fmtNum(it.qty*factor)+(it.qty2!=null?'–'+fmtNum(it.qty2*factor):''):'';
  const unit=/^(Stück|Stk\.?)$/i.test(it.unit)?'':it.unit;return [q,unit,it.name].filter(Boolean).join(' ')}
function slugify(t){return String(t||'rezept').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'rezept'}

const KEYS={portionen:'servings',zeit:'time',tags:'tags',quelle:'source',foto:'photo',bewertung:'rating','zuletzt gekocht':'lastCooked','wieder kochen':'again',kategorie:'tags',dauer:'time',personen:'servings'};
const SEC=[[/^(zutaten|einkaufsliste|du brauchst)/i,'ing'],[/^(zubereitung|anleitung|schritte|so geht'?s|zubereitungsschritte)/i,'steps'],[/^(tipps?|varianten|hinweise?|ersatz)/i,'tips'],[/^(notizen?|eigene notizen|anmerkungen?)/i,'notes'],[/^(beschreibung)/i,'desc']];
function parseTime(s){const out={};const a=/(\d+)\s*(?:min|minuten)?\s*aktiv/i.exec(s);const g=/(\d+)\s*(?:min|minuten)?\s*(?:gesamt|insgesamt)/i.exec(s);
  const h=/(\d+[.,]?\d*)\s*(?:std|stunden?|h)\b/i.exec(s);if(a)out.active=+a[1];if(g)out.total=+g[1];
  if(!a&&!g){let n=0;if(h)n+=Math.round(parseFloat(h[1].replace(',','.'))*60);const mm=/(\d+)\s*(?:min|minuten)/i.exec(s);if(mm)n+=+mm[1];if(!n){const x=/(\d+)/.exec(s);if(x)n=+x[1]}if(n)out.total=n}return out}
function blank(){return{title:'',desc:'',servings:2,active:null,total:null,tags:[],source:'',photo:'',rating:0,lastCooked:'',again:'',groups:[{name:'',items:[]}],steps:[],tips:[],notes:''}}
/* Text (Markdown oder freier Text von Claude) → Rezept */
function parse(text){const r=blank();const lines=String(text||'').replace(/\r/g,'').split('\n');let sec='head';let group=r.groups[0];const desc=[],notes=[];
  for(let raw of lines){const l=raw.trim();if(!l){if(sec==='notes')notes.push('');continue}
    let m=/^#\s+(.+)$/.exec(l);if(m&&!r.title){r.title=m[1].trim();continue}
    m=/^#{2,3}\s*(.+?):?\s*$/.exec(l)||(/^(\*\*)?([A-ZÄÖÜ][\wäöüß' ]{2,30}):?(\*\*)?:?$/.test(l)&&SEC.some(([re])=>re.test(l.replace(/\*/g,'')))?[l,l.replace(/\*/g,'').replace(/:$/,'')]:null);
    if(m){const h=m[1].replace(/\*/g,'').trim();const s=SEC.find(([re])=>re.test(h));
      if(s){sec=s[1];continue}
      if(sec==='ing'||/^###/.test(l)||/^für\b/i.test(h)){sec='ing';const name=h.replace(/:$/,'');if(group.items.length||group.name){group={name,items:[]};r.groups.push(group)}else group.name=name;continue}}
    const kv=/^(?:[-*•]\s*)?(?:\*\*)?([A-Za-zÄÖÜäöüß ]{4,18}?)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/.exec(l);
    if(kv&&(sec==='head'||sec==='desc')&&KEYS[kv[1].trim().toLowerCase()]){const k=KEYS[kv[1].trim().toLowerCase()],v=kv[2].replace(/\*\*/g,'').trim();
      if(k==='servings'){const n=parseInt(v);if(n)r.servings=n}else if(k==='time')Object.assign(r,parseTime(v));else if(k==='tags')r.tags=v.split(/[,;]/).map(x=>x.trim()).filter(Boolean);
      else if(k==='rating'){const n=parseInt(v);r.rating=n>0&&n<=5?n:0}else r[k]=v;continue}
    if(!r.title&&sec==='head'){r.title=l.replace(/^#+\s*/,'').replace(/\*\*/g,'');continue}
    if(sec==='ing'){if(/^für\b.*:$/i.test(l)||/^\*\*.+\*\*:?$/.test(l)){const name=l.replace(/\*\*/g,'').replace(/:$/,'');if(group.items.length||group.name){group={name,items:[]};r.groups.push(group)}else group.name=name;continue}
      const it=parseIng(l);if(it)group.items.push(it);continue}
    if(sec==='steps'){const s=l.replace(/^(\d+[.)]|[-*•]|schritt\s*\d+:?)\s*/i,'').trim();if(s)r.steps.push(s);continue}
    if(sec==='tips'){const s=l.replace(/^[-*•]\s*/,'').trim();if(s)r.tips.push(s);continue}
    if(sec==='notes'){notes.push(raw.replace(/^\s+/,''));continue}
    desc.push(l)}
  r.desc=desc.join(' ').trim();r.notes=notes.join('\n').trim();r.groups=r.groups.filter(g=>g.items.length||g.name);if(!r.groups.length)r.groups=[{name:'',items:[]}];return r}
/* mehrere Rezepte in einem Text: getrennt durch eine Zeile „---“ oder neue Überschrift „# “ */
function parseMany(text){const t=String(text||'').replace(/\r/g,'');let parts=t.split(/\n\s*-{3,}\s*\n/);if(parts.length===1){const ps=t.split(/\n(?=#\s)/);if(ps.length>1)parts=ps}return parts.map(parse).filter(r=>r.title&&(r.groups.some(g=>g.items.length)||r.steps.length))}
function serialize(r){const L=['# '+(r.title||'Rezept'),''];if(r.desc)L.push(r.desc,'');
  L.push(`- **Portionen:** ${r.servings||2}`);const tm=[];if(r.active)tm.push(r.active+' min aktiv');if(r.total)tm.push(r.total+' min gesamt');if(tm.length)L.push(`- **Zeit:** ${tm.join(', ')}`);
  if(r.tags&&r.tags.length)L.push(`- **Tags:** ${r.tags.join(', ')}`);if(r.source)L.push(`- **Quelle:** ${r.source}`);if(r.photo)L.push(`- **Foto:** ${r.photo}`);
  if(r.rating)L.push(`- **Bewertung:** ${r.rating}/5`);if(r.lastCooked)L.push(`- **Zuletzt gekocht:** ${r.lastCooked}`);if(r.again)L.push(`- **Wieder kochen:** ${r.again}`);
  L.push('','## Zutaten','');for(const g of r.groups){if(g.name)L.push('### '+g.name,'');for(const it of g.items)L.push('- '+fmtIng(it));L.push('')}
  L.push('## Zubereitung','');r.steps.forEach((s,i)=>L.push(`${i+1}. ${s}`));L.push('');
  if(r.tips&&r.tips.length){L.push('## Tipps','');r.tips.forEach(t=>L.push('- '+t));L.push('')}
  if(r.notes){L.push('## Notizen','',r.notes,'')}return L.join('\n')}

/* Zutaten zusammenrechnen (Einkaufsliste) */
const baseName=n=>String(n||'').replace(/\(.*?\)/g,'').split(/,| oder /)[0].trim();
const keyOf=n=>baseName(n).toLowerCase().replace(/^(frische[nrs]?|getrocknete[nrs]?|gehackte[nrs]?|rote[nrs]?|grüne[nrs]?|gelbe[nrs]?|kleine[nrs]?|große[nrs]?)\s+/,'').replace(/(en|n|e|s)$/,'');
function unitFam(u){u=(u||'').toLowerCase();if(u==='kg')return['g',1000];if(u==='g')return['g',1];if(u==='mg')return['g',.001];if(u==='l')return['ml',1000];if(u==='ml')return['ml',1];if(u==='cl')return['ml',10];if(u==='dl')return['ml',100];if(/^(stück|stk)/.test(u)||!u)return['',1];return[u.replace(/n$/,'').replace(/^zehe$/,'zehe'),1]}
function aggregate(entries){/* entries: [{item, factor, from}] */const map=new Map();
  for(const {item,factor,from} of entries){if(!item||!item.name)continue;const [fam,mul]=unitFam(item.unit);const k=keyOf(item.name)+'|'+fam;
    const cur=map.get(k)||{key:keyOf(item.name),name:baseName(item.name),fam,unit:item.unit&&fam?(fam==='g'?'g':fam==='ml'?'ml':item.unit):'',sum:0,noQty:false,from:new Set()};
    if(item.qty!=null)cur.sum+=item.qty*mul*factor;else cur.noQty=true;cur.from.add(from);map.set(k,cur)}
  return [...map.values()].map(x=>{let q=x.sum,u=x.unit;if(x.fam==='g'&&q>=1000){q/=1000;u='kg'}else if(x.fam==='ml'&&q>=1000){q/=1000;u='l'}
    if(q&&x.fam!=='g'&&x.fam!=='ml'&&!/^(el|tl|prise|msp)/i.test(x.fam))q=Math.max(1,Math.ceil(q-0.05)); /* Stück, Dosen, Bund … ganz einkaufen */
    return{key:x.key,name:x.name,qty:q||null,unit:u,from:[...x.from],label:[q?fmtNum(q):'',/^(stück|stk)/i.test(u)?'':u,x.name].filter(Boolean).join(' ')}}).sort((a,b)=>a.name.localeCompare(b.name,'de'))}
const TIMER_RE=/(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis)\s*(\d+(?:[.,]\d+)?))?\s*(Minuten|Minute|Min\.?|Stunden|Stunde|Std\.?)/gi;
function timers(step){const out=[];let m;TIMER_RE.lastIndex=0;while((m=TIMER_RE.exec(step))){const v=parseFloat((m[2]||m[1]).replace(',','.'));const sec=Math.round(v*(/^st/i.test(m[3])?3600:60));if(sec>0)out.push({label:m[0],sec})}return out}
const CLAUDE_PROMPT=`Bitte schreibe das Rezept (aus dem Foto, dem Link oder dem Text, den ich dir gebe) genau in diesem Format, auf Deutsch, ohne weitere Erklärungen:

# Titel

Ein Satz, was das Gericht ausmacht.

- **Portionen:** 2
- **Zeit:** 15 min aktiv, 40 min gesamt
- **Tags:** Wochentag, vegetarisch   (passend: Wochentag, Wochenende, Meal Prep, unter 30 min, vegetarisch, Backen …)
- **Quelle:** Link oder Buchname mit Seite

## Zutaten

### Für die Soße   (Gruppen nur, wenn sinnvoll)
- 400 g Tomaten, stückig
- 1 Zwiebel, fein gewürfelt

## Zubereitung

1. Kurzer Schritt mit einem Arbeitsgang; Mengen im Schritt nennen („die 400 g Tomaten …“), Zeiten als „10 Minuten“.
2. …

## Tipps

- Ersatzzutaten, Beilagen, Varianten

Mengen metrisch (g, ml, EL, TL). Mehrere Rezepte trennst du mit einer Zeile ---`;
const api={UNITS,parseIng,fmtNum,fmtIng,slugify,parse,parseMany,serialize,blank,aggregate,keyOf,baseName,timers,CLAUDE_PROMPT,parseTime};
if(typeof module!=='undefined')module.exports=api;else root.REZEPT=api;
})(this);
