"""Baut die Web-Kommandozentrale (apps/kommandozentrale/index.html) aus der OneDrive-Datei HaTo_Kommandozentrale.html.

Nur der Dateizugriff wird ersetzt: statt Ordnerfreigabe im Browser (File System Access API) liest und schreibt
die Web-Version die Dateien im privaten Repo menges-family/hato-projekte über die GitHub-Schnittstelle,
mit dem persönlichen Schlüssel aus dem Browser (derselbe wie in der Handy-App). Alles andere bleibt gleich.
Aufruf: python3 build_kz_web.py <HaTo_Kommandozentrale.html> <Ziel index.html>
Nach der Umstellung (CPT-003, Stufe 5) wird die Web-Version direkt weiterentwickelt; dieses Skript entfällt dann.
"""
import re, sys

src, dst = sys.argv[1], sys.argv[2]
t = open(src, encoding='utf-8-sig').read().replace('\r\n', '\n')

def rep(a, b, count=1):
    global t
    n = t.count(a)
    assert n == count, (a[:80], n)
    t = t.replace(a, b)

def rep_re(pattern, b):
    global t
    m = re.search(pattern, t, re.S)
    assert m, pattern[:80]
    t = t[:m.start()] + b + t[m.end():]

GHFS = r'''/* ---------- Dateizugriff über GitHub (Web-Kommandozentrale, CPT-003) ----------
   Ersetzt die Ordnerfreigabe: Dateien liegen im privaten Repo menges-family/hato-projekte. Der persönliche Schlüssel
   (fine-grained token, „Contents: Read and write“ nur für hato-projekte) bleibt im Browser dieses Geräts (hato.gh.token).
   Beim Laden holt die Kommandozentrale den Dateibaum und die benötigten Textdateien parallel; jedes Schreiben nennt
   die gelesene Fassung (sha) – hat sich die Datei inzwischen geändert, bricht GitHub ab und die Kommandozentrale lädt neu. */
const WEB=true;
const TESTPHASE=false;  // seit 20.12.2026 umgestellt (CPT-003, Stufe 5): Repo maßgeblich
const FS={root:null,tree:[],cache:new Map(),msg:'',repo:'/repos/menges-family/hato-projekte',api:'https://api.github.com',
  tok:()=>LS.get('gh.token',''),
  async req(path,{method='GET',body,tok}={}){let r;try{r=await fetch(this.api+path,{method,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+(tok||this.tok()),'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}catch(e){const x=new Error('Keine Verbindung zu GitHub – Internet prüfen.');x.status=0;throw x}
    if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}const x=new Error(r.status===401?'Schlüssel ungültig oder abgelaufen.':(m||('GitHub-Fehler '+r.status)));x.status=r.status;throw x}return r.status===204?null:r.json()},
  enc:p=>p.split('/').map(encodeURIComponent).join('/'),
  async check(tok){try{const r=await this.req(this.repo,{tok});if(r.permissions&&!r.permissions.push)return 'Der Schlüssel darf nur lesen – bei GitHub „Contents: Read and write“ wählen.';return ''}
    catch(e){return e.status===401?'Schlüssel ungültig oder abgelaufen.':(e.status===403||e.status===404)?'Kein Zugriff auf menges-family/hato-projekte (beim Anlegen Resource owner menges-family und das Repo hato-projekte wählen).':e.message}},
  async refresh(){const r=await this.req(this.repo);this.branch=r.default_branch||'main';
    const tr=await this.req(`${this.repo}/git/trees/${encodeURIComponent(this.branch)}?recursive=1`);
    this.tree=tr.tree.filter(x=>x.type==='blob').map(x=>({path:x.path,sha:x.sha,size:x.size||0}));this.cache=new Map();
    const want=this.tree.filter(x=>/(^|\/)(BACKLOG|CLEANUP|_README)\.md$|^00_Steuerung\/Register\/[^/]+\.md$|^0[45]_[^/]+\/CPT-001_[^/]+\.md$|^01_Eingang\/[^/]+\.(txt|md)$/.test(x.path));
    for(let i=0;i<want.length;i+=12)await Promise.all(want.slice(i,i+12).map(x=>this.fetchText(x.path).catch(()=>null)))},
  decode(b64){const bin=atob(String(b64||'').replace(/\s/g,''));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u},
  async fetchBytes(path){let r;try{r=await this.req(`${this.repo}/contents/${this.enc(path)}?ref=${encodeURIComponent(this.branch||'main')}`)}catch(e){if(e.status===404)return null;throw e}
    if(!r.content&&r.sha){const b=await this.req(`${this.repo}/git/blobs/${r.sha}`);return{u:this.decode(b.content),sha:r.sha}}return{u:this.decode(r.content),sha:r.sha}},
  async fetchText(path){const x=await this.fetchBytes(path);if(!x){this.cache.set(path,null);return null}let u=x.u;const bom=u.length>2&&u[0]===0xEF&&u[1]===0xBB&&u[2]===0xBF;if(bom)u=u.subarray(3);
    const v={text:new TextDecoder('utf-8').decode(u),bom,mtime:0,size:x.u.length,sha:x.sha};this.cache.set(path,v);return v},
  async readText(path){if(this.cache.has(path))return this.cache.get(path);return this.fetchText(path)},
  async file(path){return (await this.readText(path))?{}:null},
  async writeText(path,text,bom=false,create=false){const cur=this.cache.has(path)?this.cache.get(path):await this.fetchText(path);
    if(!cur&&!create)throw new Error('Datei nicht gefunden: '+path);
    const b=new TextEncoder().encode(text);let u=b;if(bom){u=new Uint8Array(b.length+3);u.set([0xEF,0xBB,0xBF]);u.set(b,3)}
    let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
    const who=meShort()||'?';const message=`${this.msg||'Änderung'} (Kommandozentrale, ${who})`;
    let r;try{r=await this.req(`${this.repo}/contents/${this.enc(path)}`,{method:'PUT',body:{message,content:btoa(s),branch:this.branch,...(cur?{sha:cur.sha}:{})}})}
    catch(e){if(e.status===409||(e.status===422&&/sha/i.test(e.message)))throw new Stale();throw e}
    this.cache.set(path,{text,bom,mtime:0,size:u.length,sha:r.content.sha});if(!this.tree.some(x=>x.path===path))this.tree.push({path,sha:r.content.sha,size:u.length})},
  async list(path){const pre=path?path.replace(/\/$/,'')+'/':'';const seen=new Map();
    for(const x of this.tree){if(!x.path.startsWith(pre))continue;const rest=x.path.slice(pre.length);const i=rest.indexOf('/');
      if(i<0)seen.set(rest,{name:rest,kind:'file',handle:this.handle(x)});else if(!seen.has(rest.slice(0,i)))seen.set(rest.slice(0,i),{name:rest.slice(0,i),kind:'directory'})}
    return [...seen.values()].sort((a,b)=>a.name.localeCompare(b.name))},
  handle(x){const fs=this;return{kind:'file',name:x.path.split('/').pop(),async getFile(){const r=await fs.fetchBytes(x.path);const f=new File([r?r.u:new Uint8Array()],x.path.split('/').pop());Object.defineProperty(f,'lastModified',{value:0});return f}}},
  async remove(path){const cur=await this.fetchText(path);if(!cur)return;const who=meShort()||'?';
    await this.req(`${this.repo}/contents/${this.enc(path)}`,{method:'DELETE',body:{message:`${this.msg||'Gelöscht'}: ${path} (Kommandozentrale, ${who})`,sha:cur.sha,branch:this.branch}});
    this.cache.delete(path);this.tree=this.tree.filter(x=>x.path!==path)}};
'''

# 1) Dateizugriff ersetzen
rep_re(r"/\* ---------- Dateizugriff \(File System Access API\) ---------- \*/\nconst FS=\{root:null,.*?async remove\(path\)\{[^\n]*\}\};\n", GHFS)
# 2) Laden: Baum und Texte vorab holen, Brücke aus, Testphase-Hinweis
rep("  const W=[];const files=[];\n", "  const W=[];const files=[];\n  await FS.refresh();if(TESTPHASE)W.push({t:'Testphase: Diese Web-Kommandozentrale arbeitet an der Testkopie im Repo. Maßgeblich bleibt bis zur Umstellung die Datei HaTo_Kommandozentrale.html im OneDrive-Ordner.'});\n")
rep("  if(GH.tok()){try{const d=await GH.read(CAPTURE_FILE);", "  if(!WEB&&GH.tok()){try{const d=await GH.read(CAPTURE_FILE);")
# 3) Commit-Beschreibung = Aktion
rep("async function run(label,steps,{undo=true}={}){\n  const done=[];", "async function run(label,steps,{undo=true}={}){\n  const done=[];FS.msg=label;")
# 4) Datei-Datum (im Repo unbekannt)
rep('<span class="chip due">${fmt(new Date(f.mtime))}</span>', '${f.mtime?`<span class="chip due">${fmt(new Date(f.mtime))}</span>`:\'\'}')
rep("Ältere Stände: OneDrive-Versionsverlauf der Datei.", "Ältere Stände: Verlauf (Commits) des Repos menges-family/hato-projekte auf GitHub.")
# 5) Hilfe: Handy-Abschnitt und Ordner-Zeile für die Web-Version
rep_re(r'  <div id="h-gh-box">.*?</div></div>\n', '  <div><b>Handy-App:</b> Einträge aus „HaTo Erfassen“ (<code>menges-family.github.io/apps/erfassen/</code>) landen direkt in <code>01_Eingang/Schnellerfassung.txt</code> im Repo und erscheinen hier im Eingang mit Datum und Namen.</div>\n')
rep_re(r'  <div><b>Ordner:</b> \$\{FS\.root\?esc\(FS\.root\.name\):\'–\'\} · <button type="button" class="btn sm" id="h-switch">Anderen Ordner verbinden</button></div>',
       '  <div><b>Daten:</b> Repo menges-family/hato-projekte (privat) · angemeldet mit deinem persönlichen Schlüssel auf diesem Gerät · <button type="button" class="btn sm" id="h-switch">Abmelden</button></div>')
rep("Version ${VERSION} · läuft in Microsoft Edge oder Google Chrome am Rechner.", "Version ${VERSION} (Web) · läuft in jedem aktuellen Browser.")
rep("$('#h-switch').onclick=()=>{dlg.close();pickFolder()};", "$('#h-switch').onclick=()=>{if(!confirm('Schlüssel von diesem Gerät löschen? Danach musst du ihn neu eingeben.'))return;LS.set('gh.token',null);dlg.close();FS.root=null;LOADED=false;showConnect(null)};")
rep("  $('#h-gh-save').onclick=", "  if($('#h-gh-save'))$('#h-gh-save').onclick=")
# 6) Anmelden statt Ordner verbinden
rep_re(r"function showConnect\(handle,err\)\{.*?\nasync function boot\(\)\{.*?\n  showConnect\(h\)\}\n", r'''function showConnect(handle,err){$('#top').hidden=true;
  $('#main').innerHTML=`<div class="connect"><div><h1>HaTo Kommandozentrale</h1><div class="muted">Projektmanagement für HaTo_Projekte – direkt auf den Dateien im privaten Repo menges-family/hato-projekte.</div></div>
  <section class="box"><div class="box-b"><form id="c-form" autocomplete="off">
  <ol><li>Wer arbeitet hier? <span class="seg" id="c-me"><button type="button" data-p="T" aria-pressed="${LS.get('me','')==='T'}">Tobias</button><button type="button" data-p="H" aria-pressed="${LS.get('me','')==='H'}">Hannah</button></span></li>
  <li>Persönlichen GitHub-Schlüssel einfügen (einmal pro Gerät; derselbe wie in der Handy-App):<div class="row" style="margin-top:6px"><input id="c-tok" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="Persönlicher GitHub-Schlüssel" style="flex:1;min-width:0;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--fg);font-size:1rem"><button class="btn pri" id="c-go" type="submit">Anmelden</button></div></li></ol>
  <details class="small muted"><summary>Wo bekomme ich den Schlüssel?</summary>GitHub → Profilbild → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token · Resource owner <b>menges-family</b> · Repository access: nur <b>hato-projekte</b> · Permissions → Contents: <b>Read and write</b> · Ablauf 1 Jahr. Im Passwort-Manager speichern.</details>
  </form>
  ${err?`<div class="err">${esc(err)}</div>`:''}
  <p class="note">Hier liegen keine Projektdaten. Der Browser merkt sich nur deinen Schlüssel und wer am Gerät arbeitet. Abmelden: Hilfe (?) → Abmelden.</p>
  </div></section></div>`;
  $('#c-me').onclick=e=>{const b=e.target.closest('[data-p]');if(!b)return;LS.set('me',b.dataset.p);$$('#c-me button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(typeof syncMe==='function')syncMe()};
  $('#c-form').onsubmit=async e=>{e.preventDefault();const tk=$('#c-tok').value.trim();if(!LS.get('me','')){showConnect(null,'Bitte zuerst auswählen, wer hier arbeitet.');return}
    if(!tk){showConnect(null,'Bitte den Schlüssel einfügen.');return}$('#c-go').disabled=true;$('#c-go').textContent='Prüfe …';const er=await FS.check(tk);
    if(er){showConnect(null,er);return}LS.set('gh.token',tk);await connect()}}
async function pickFolder(){showConnect(null)}
async function connect(){FS.root={name:'menges-family/hato-projekte'};
  try{M=await loadAll()}catch(e){FS.root=null;if(e.status===401)LS.set('gh.token',null);showConnect(null,e.message);return}
  LOADED=true;lastLoad=Date.now();$('#top').hidden=false;if(typeof syncMe==='function')syncMe();setRoute()}
async function boot(){if(FS.tok()&&LS.get('me','')){await connect();return}showConnect(null)}
''')
rep("async function undoLast(){if(!UNDO)return;const u=UNDO;UNDO=null;", "async function undoLast(){if(!UNDO)return;const u=UNDO;UNDO=null;FS.msg='Rückgängig: '+u.label;")
# 7) Farben aus dem gemeinsamen Paket shared/hato.css (gleiches Aussehen wie alle HaTo Apps)
rep_re(r"/\* HaTo Kommandozentrale \(„Cockpit“\) – Farben seit 0\.11.*?color-scheme:dark\}\}\n", """/* Farben aus dem gemeinsamen Paket ../shared/hato.css – hier nur Zuordnung auf die Namen der Kommandozentrale */
:root{
  --bg:var(--c-bg); --surface:var(--c-surface); --surface-2:var(--c-surface-2); --line:var(--c-line); --fg:var(--c-ink); --fg-2:var(--c-ink-2); --muted:var(--c-muted);
  --green:var(--c-accent); --green-2:var(--c-accent-2); --green-dark:var(--c-strong); --teal:var(--c-teal); --on-green:var(--c-on-accent);
  --warn:var(--c-warn); --warn-bg:var(--c-warn-bg); --shadow:0 1px 2px rgba(0,0,0,.05),0 4px 14px rgba(0,0,0,.05);
  --t:color-mix(in srgb,var(--green) 16%,var(--bg)); --h:color-mix(in srgb,var(--teal) 22%,var(--bg)); --th:color-mix(in srgb,var(--green-2) 30%,var(--bg)); --ki:var(--surface-2);
  --flake:var(--c-flake); --p2ink:light-dark(#08243f,#ffffff); --grey:light-dark(#a9b6c4,#5d6b7c); --head:var(--head-bg);
  --font:Calibri,"Segoe UI",Carlito,system-ui,-apple-system,sans-serif;
}
@media (prefers-color-scheme:dark){:root{--shadow:none}}
""")
rep('<style>', '<link rel="stylesheet" href="../shared/hato.css">\n<style>')
# 8) Abstand zum Rand wie in allen HaTo Apps (mindestens 20 px, auf dem Handy mit Rand der Kamera-Aussparung)
for sel in ['.wrap{max-width:1240px;margin:0 auto;padding:0 18px 48px}','.bar1{max-width:1240px;margin:0 auto;padding:10px 18px 8px;','.capture{max-width:1240px;margin:0 auto;padding:0 18px 10px;','nav.tabs{max-width:1240px;margin:0 auto;padding:0 18px;']:
    rep(sel, sel.replace(' 18px',' var(--sx)'))
rep("<title>HaTo Kommandozentrale</title>", "<title>HaTo Kommandozentrale</title>\n<link rel=\"icon\" href=\"../shared/logos/kommandozentrale.svg?v=2\" type=\"image/svg+xml\">\n<link rel=\"apple-touch-icon\" href=\"../shared/logos/kommandozentrale-180.png?v=2\">\n<link rel=\"manifest\" href=\"manifest.webmanifest\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-title\" content=\"Kommando\">\n<meta name=\"theme-color\" content=\"#0C447C\">\n<meta name=\"robots\" content=\"noindex, nofollow, noarchive\">")
rep('<div class="brand"><b>HaTo Kommandozentrale</b>', '<div class="brand"><img src="../shared/logos/kommandozentrale.svg" alt="" style="width:32px;height:32px;border-radius:8px;vertical-align:middle;margin-right:8px"><b>HaTo Kommandozentrale</b>')
rep("const VERSION='", "const VERSION='web-")
open(dst, 'w', encoding='utf-8').write(t)
print('ok', dst, len(t))
