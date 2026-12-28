{
const COLS = [
  ["navn","Selskab"],["branche","Branche og sted"],["resultat","Årets resultat"],["egenkapital","Egenkapital"],["vaekst","Vækst i bruttofortj."],
  ["brutto","Bruttofortj."],["ansatte","Ansatte"],["omsaetning","Omsætning"],
  ["periode_slut","Periode slut"]
];
const SELECT = "cvr_nummer,navn,form,klasse,branchekode,branche,postnr,bynavn,kommune,startdato,reklamebeskyttet,periode_slut,omsaetning,brutto,brutto_forrige,vaekst,resultat,egenkapital,ansatte";
const PAGE = 100;
const $ = id => document.getElementById(id);
const FIELDS = ["q","branche","sted","omr","arb","regnskab","skjul","minBrutto","maxBrutto","minVaekst","minAns","maxAns","minRes","maxRes","minEk","minBal","maxBal","minSol","minEbit","form","klasse","fra","off","syv","positiv","gemte"];
const PRESETS = {
  vaekst:{minBrutto:1000,minVaekst:20,minAns:5},
  generation:{minBrutto:5000,minRes:1000,minEk:5000,minAns:10,positiv:true},
  nye:{syv:true},
  store:{minBrutto:50000},
  gemte:{gemte:true}
};
let nyt = null, kunNye = false;   // fra en gemt søgning: hvad der er kommet til siden sidst
let paaListe = null;   // CVR-numre på brugerens liste. null uden login
let sort = {col:"resultat",dir:"desc"}, offset = 0, rows = [], total = 0, sidste = true, ctrl;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = n => n == null ? "" : Number(n).toLocaleString("da-DK");
const dato = d => d ? d.split("-").reverse().join(".") : "";

// Felterne viser hele kroner. Alt andet, også gemte søgninger, regner i 1.000 kr.
const EBIT_KLAR = false;   // bliver sand, når 23_alle_former.sql er kørt, og tallene er lagt ind
const KRONER = ["minBrutto","maxBrutto","minRes","maxRes","minEk","minBal","maxBal","minEbit"];
function tusinde(id){   // "5.000.000" -> "5000". Tom, når der ikke er et tal
  const t = $(id).value.trim(), m = t.match(/\d[\d.\s]*/); if (!m) return "";
  const v = Number(m[0].replace(/\D/g, "")) / 1000 * (/^[-−]/.test(t) ? -1 : 1);
  return String(id.startsWith("min") ? Math.ceil(v) : Math.floor(v));
}
const visHjaelp = id => { const v = tusinde(id); $(id + "H").textContent = v === "" ? "" : `${id.startsWith("min") ? "Mindst" : "Højst"} ${kr(Number(v))}`; };
function readForm(){
  const o = {};
  for (const id of FIELDS){ const e = $(id); o[id] = e.type === "checkbox" ? e.checked : KRONER.includes(id) ? tusinde(id) : e.value.trim(); }
  return o;
}
function writeForm(o){
  for (const id of FIELDS){ const e = $(id); if (e.type === "checkbox") e.checked = !!o[id];
    else if (KRONER.includes(id)){ e.value = (o[id] ?? "") === "" || isNaN(o[id]) ? "" : fmt(o[id] * 1000); visHjaelp(id); } else e.value = o[id] ?? ""; }
  for (const d of document.querySelectorAll("#ekstra details")) if (kravDele(o).some(([id]) => d.contains($(id)))) d.open = true;
}

const rens = s => s.replace(/[*,()"\\%]/g," ").trim();   // tegn med særlig betydning i søgningen

// Lister over brancher og steder. Så slår Supabase op i stedet for at læse alle selskaber igennem.
let brancher = null, steder = null;
const tal = s => /^\d+$/.test(s);
const har = (s, t) => (s || "").toLowerCase().includes(t.toLowerCase());
const liste = a => `in.(${[...new Set(a)].map(x => `"${x.replace(/["\\]/g,"")}"`).join(",") || '"-"'})`;
async function hentListe(kilde, felter){
  const alt = [];
  for (let off = 0; off < 10000; off += 1000){
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${kilde}?select=${felter}&order=${felter}&limit=1000&offset=${off}`, {headers:{apikey:SUPABASE_KEY}});
    if (!r.ok) return null;
    const side = await r.json(); alt.push(...side);
    if (side.length < 1000) break;
  }
  return alt.length ? alt : null;
}
let _lister;
const listerKlar = () => _lister ??= Promise.all([
  hentListe("radar_brancher","branchekode,branche").then(x => brancher = x),
  hentListe("radar_steder","kommune,postnr,bynavn").then(x => steder = x)
]).catch(() => {});

// De officielle 22 hovedgrupper (Dansk Branchekode 2025, A til V) med de to første cifre i branchekoden.
// Er en gruppe valgt, står der fx 41-43 i branchefeltet. Så virker gemte søgninger og links som før
const HOVED = [["01-03","Landbrug, skovbrug og fiskeri"],["05-09","Råstofindvinding"],["10-33","Industri og fremstilling"],["35-35","El, gas og varme"],["36-39","Vand, kloak og affald"],["41-43","Bygge og anlæg"],["46-47","Handel"],["49-53","Transport og lager"],["55-56","Hoteller og restauranter"],["58-60","Forlag, film, radio og tv"],["61-63","Telefoni, IT og software"],["64-66","Finansiering og forsikring"],["68-68","Fast ejendom"],["69-75","Rådgivning, forskning og anden viden"],["77-82","Service til virksomheder og rejser"],["84-84","Offentlig forvaltning og forsvar"],["85-85","Undervisning"],["86-88","Sundhed, pleje og sociale tilbud"],["90-93","Kultur, sport og fritid"],["94-96","Foreninger, reparation og personlig service"],["97-98","Private husstande"],["99-99","Internationale organisationer"]];
// Navnene er dem, CVR bruger
const FORMER = {ApS:["Anpartsselskab"], AS:["Aktieselskab"], ENK:["Enkeltmandsvirksomhed","Personligt ejet Mindre Virksomhed"], IS:["Interessentskab"], KS:["Kommanditselskab"], PS:["Kommanditaktieselskab/Partnerselskab"], FON:["Fonde og andre selvejende institutioner","Erhvervsdrivende fond"], FOR:["Forening","Frivillig forening","Forening med begrænset ansvar"], AND:["Andelsselskab (-forening)","Andelsselskab (-forening) med begrænset ansvar","Selskab med begrænset ansvar"], OFF:["Primærkommune","Region","Statslig administrativ enhed","Selvstændig offentlig virksomhed eller dattervirksomhed heraf"]};
const SPAEND = /^\d\d-\d\d$/, hovedAf = kode => HOVED.find(([k]) => { const c = String(kode || "").slice(0, 2); return c.length === 2 && c >= k.slice(0, 2) && c <= k.slice(3); });
const iBranche = (x, b) => SPAEND.test(b) ? x.branchekode.slice(0, 2) >= b.slice(0, 2) && x.branchekode.slice(0, 2) <= b.slice(3) : tal(b) ? x.branchekode.startsWith(b) : har(x.branche, b);
const brTekst = b => { const h = HOVED.find(x => x[0] === b), k = /^\d{6}$/.test(b) && brancher?.find(x => x.branchekode === b); return h ? h[1] : k ? k.branche : `Branche "${b}"`; };
// Mikro, små, mellemstore og store efter antal ansatte, som i de officielle opgørelser
const STOER = [["","9","Mikro","under 10 ansatte"],["10","49","Lille","10 til 49 ansatte"],["50","249","Mellemstor","50 til 249 ansatte"],["250","","Stor","250 ansatte eller flere"]];
const stoerAf = n => n == null ? null : STOER.find(s => (s[0] === "" || n >= s[0]) && (s[1] === "" || n <= s[1]));
$("brGr").insertAdjacentHTML("beforeend", HOVED.map(([k, n]) => `<option value="${k}">${n}</option>`).join(""));
$("stoer").insertAdjacentHTML("beforeend", STOER.map((s, i) => `<option value="${i}">${s[2]}, ${s[3]}</option>`).join("") + '<option value="egen" hidden>Dine egne tal</option>');
// Valglisterne følger felterne, så de altid viser det, der bliver søgt på
function brValg(){
  const b = $("branche").value.trim(), h = HOVED.find(x => x[0] === b) || (tal(b) && b.length > 1 ? hovedAf(b) : null), K = $("brKode");
  $("brGr").value = h ? h[0] : ""; K.disabled = !h || !brancher;
  K.innerHTML = `<option value="">${h ? "Alle i gruppen" : "Vælg hovedgruppe først"}</option>` + (h && brancher ? brancher.filter(x => iBranche(x, h[0])).sort((x, y) => x.branche.localeCompare(y.branche, "da")).map(x => `<option value="${esc(x.branchekode)}">${esc(x.branche)}</option>`).join("") : "");
  if (/^\d{6}$/.test(b)) K.value = b; if (K.selectedIndex < 0) K.value = "";
  const lo = $("minAns").value, hi = $("maxAns").value, i = STOER.findIndex(s => s[0] === lo && s[1] === hi); $("stoer").value = i >= 0 ? i : lo || hi ? "egen" : "";
}
$("brGr").onchange = async e => { $("branche").value = e.target.value; brValg(); if (!brancher){ await listerKlar(); brValg(); } };
$("brKode").onchange = e => { $("branche").value = e.target.value || $("brGr").value; };
$("stoer").onchange = e => { const s = STOER[e.target.value]; $("minAns").value = s ? s[0] : ""; $("maxAns").value = s ? s[1] : ""; };
for (const x of ["branche","minAns","maxAns"]) $(x).addEventListener("change", brValg);

// Viser, hvilke krav der er slået til, så man kan se, hvorfor listen er kort
// Alle selskaber på én gang kan kun sorteres efter største årsresultat. Resten er for tungt for databasen.
const letSort = s => s.col === "resultat" && s.dir === "desc";
const kanSortere = f => !!(f.q || f.branche || f.sted || f.omr || f.gemte || f.syv || f.off || f.form || f.minBrutto !== "" || f.minVaekst !== "");
const omrNavn = o => (OMR[o] || "ukendt") + (o.startsWith("k-") && OMR[o] && !/Kommune$|^Bornholm$/.test(OMR[o]) ? " Kommune" : "");
function kravDele(f){   // [felt, tekst] for hvert krav, der er slået til
  const k = [], er = id => f[id] !== "" && f[id] != null;
  const n = (id, foer, efter = "") => { if (er(id)) k.push([id, `${foer} ${KRONER.includes(id) ? kr(Number(f[id])) : fmt(f[id]) + efter}`]); };
  if (f.q) k.push(["q", `Navn/CVR "${f.q}"`]);
  if (f.branche) k.push(["branche", brTekst(f.branche)]);
  if (f.sted) k.push(["sted", `Sted "${f.sted}"`]);
  if (f.omr) k.push(["omr", omrNavn(f.omr)]);
  if (f.arb && (f.sted || f.omr)) k.push(["arb", "Også med arbejdssted der"]);
  n("minRes","Resultat fra"); n("maxRes","Resultat til"); n("minEbit","Primært resultat fra"); n("minEk","Egenkapital fra"); n("minBal","Balance fra"); n("maxBal","Balance til");
  n("minSol","Soliditetsgrad fra"," %"); n("minBrutto","Bruttofortjeneste fra"); n("maxBrutto","Bruttofortjeneste til");
  n("minVaekst","Vækst i bruttofortjeneste fra"," %"); n("minAns","Ansatte fra"); n("maxAns","Ansatte til");
  if (f.form) k.push(["form", $("form").querySelector(`option[value="${f.form}"]`)?.textContent || f.form]);
  if (f.klasse) k.push(["klasse", `Klasse ${f.klasse}`]);
  if (f.fra) k.push(["fra", `Regnskab slutter fra ${dato(f.fra)}`]);
  if (f.off) k.push(["off", `Offentliggjort fra ${dato(f.off)}`]);
  if (f.syv) k.push(["syv", "Nyt regnskab de sidste 7 dage"]);
  if (f.positiv) k.push(["positiv", "Kun overskud"]);
  if (f.regnskab) k.push(["regnskab", "Kun med regnskab"]);
  if (f.skjul) k.push(["skjul", "Reklamebeskyttede skjult"]);
  if (f.gemte) k.push(["gemte", "Kun mine gemte"]);
  return k;
}
const kravTekst = f => kravDele(f).map(x => x[1]).join(" · ");
const kravKnap = ([id, t]) => `<button type="button" class="kravk" data-fjern="${id}" aria-label="Fjern kravet: ${esc(t)}">${esc(t)}<span aria-hidden="true">×</span></button>`;
function visKrav(f){
  const k = kravDele(f); if (kunNye) k.push(["kunNye", "Kun nyt siden sidst"]);
  $("krav").innerHTML = k.length ? k.map(kravKnap).join("") + '<button class="link" type="button" id="nulstil">Nulstil alle</button>' : "";
  $("tomKrav").innerHTML = k.map(kravKnap).join(""); brValg(); $("stedNote").hidden = !stedAuto || f.sted !== stedAuto;
  visGemSoeg(f);
}

// Kommunerne i det valgte område, som de er skrevet i CVR. Kan området ikke findes, stopper søgningen i stedet for at vise hele landet
const komNoegle = k => "k-" + (k || "").toUpperCase().replace("BORNHOLMS REGIONSKOMMUNE", "BORNHOLM").trim();
function omrKommuner(o){
  const med = new Set((kommuner || []).filter(k => [k[0], k[2], k[3]].includes(o)).map(k => k[0]));
  const ud = (steder || []).filter(x => med.has(komNoegle(x.kommune))).map(x => x.kommune);
  if (!ud.length) throw new Error("OMR");
  return ud;
}
// I dag og de seks dage før, i dansk tid
const syvDage = () => { const d = new Date(new Date().toLocaleDateString("sv-SE", {timeZone:"Europe/Copenhagen"}) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 6); return d.toISOString().slice(0, 10); };
// Arbejdssteder kendes pr. kommune. Skriver man en by, bruges den kommune, byen ligger i
function arbKommuner(f){
  if (f.omr) return omrKommuner(f.omr);
  const st = rens(f.sted), a = steder || [];
  const kom = tal(st) ? [] : a.filter(x => har(x.kommune, st));
  return [...new Set((kom.length ? kom : a.filter(x => tal(st) ? x.postnr.startsWith(st) : har(x.bynavn, st))).map(x => x.kommune).filter(Boolean))];
}
// arb er tom, når selskabet kun har ét arbejdssted, og det er i hovedsædets kommune
const arbKrav = k => `(arb.ov.{${k.map(x => `"${x.replace(/["\\{}]/g, "")}"`).join(",") || '"-"'}},and(arb.is.null,kommune.${liste(k)}))`;
const arbTekst = (r, k) => {
  const n = r.arb ? k.reduce((s, x) => s + (r.arb_antal[r.arb.indexOf(x)] || 0), 0) : 1;
  return `${fmt(n)} arbejdssted${n === 1 ? "" : "er"} ${k.length === 1 ? "i " + penKommune(k[0]) : "i området"}`;
};
const penKommune = k => k.toLowerCase().replace(/(^|[\s-])\p{L}/gu, x => x.toUpperCase()) + (/^bornholm/i.test(k) ? "" : " Kommune");
function buildQuery(f){
  const p = new URLSearchParams();
  p.set("select", "*");
  const q = f.q;
  if (q){
    const cvr = q.replace(/\s/g,"");
    if (/^\d{8}$/.test(cvr)) p.append("cvr_nummer","eq."+cvr);
    else if (/^\d{3,7}$/.test(cvr)) p.append("or", `(and(cvr_nummer.gte.${cvr.padEnd(8, "0")},cvr_nummer.lte.${cvr.padEnd(8, "9")}),navn.ilike."*${cvr}*")`);
    else p.append("navn","ilike.*"+rens(q)+"*");
  }
  const b = rens(f.branche), st = rens(f.sted);
  if (b){
    if (brancher) p.append("branchekode", liste(brancher.filter(x => iBranche(x, b)).map(x => x.branchekode)));
    else if (SPAEND.test(b)) throw new Error("Listen over brancher mangler. Prøv igen om lidt.");
    else p.append("or", tal(b) ? `(branchekode.like.${b}*)` : `(branche.ilike."*${b}*")`);
  }
  if (f.arb && (st || f.omr)) p.append("or", arbKrav(arbKommuner(f)));
  else if (st){
    if (!steder) p.append("or", tal(st) ? `(postnr.like.${st}*)` : `(kommune.ilike."*${st}*",bynavn.ilike."*${st}*")`);
    else if (tal(st)) p.append("postnr", liste(steder.filter(x => x.postnr.startsWith(st)).map(x => x.postnr)));
    else {
      const kom = steder.filter(x => har(x.kommune, st)).map(x => x.kommune), nr = steder.filter(x => har(x.bynavn, st)).map(x => x.postnr);
      p.append("or", `(kommune.${liste(kom)},postnr.${liste(nr)})`);
    }
  }
  if (f.omr && !f.arb) p.append("kommune", liste(omrKommuner(f.omr)));
  const num = (k, col, op) => { if (f[k] !== "" && !isNaN(f[k])) p.append(col, op+"."+Number(f[k])); };
  num("minBrutto","brutto","gte"); num("maxBrutto","brutto","lte");
  num("minVaekst","vaekst","gte");
  num("minAns","ansatte","gte"); num("maxAns","ansatte","lte");
  num("minRes","resultat","gte"); num("maxRes","resultat","lte"); num("minEk","egenkapital","gte");
  num("minBal","balance","gte"); num("maxBal","balance","lte"); num("minSol","soliditet","gte"); if (EBIT_KLAR) num("minEbit","ebit","gte");
  if (f.form) p.append("form", liste(FORMER[f.form] || [f.form]));
  if (f.klasse) p.append("klasse","eq."+f.klasse);
  if (f.fra) p.append("periode_slut","gte."+f.fra);
  if (f.off) p.append("offentliggjort","gte."+f.off);
  if (f.syv) p.append("offentliggjort","gte."+syvDage());   // regnes ud hver gang, så en gemt søgning flytter sig med
  if (f.positiv) p.append("resultat","gt.0");
  if (f.regnskab) p.append("periode_slut","not.is.null");
  if (f.skjul) p.append("reklamebeskyttet","is.false");
  if (f.gemte) p.append("cvr_nummer", `in.(${[...new Set([...gemte(), ...(paaListe || [])])].join(",") || 0})`);
  if (kunNye) p.append("cvr_nummer", `in.(${Object.keys(nyt).slice(0, 500).join(",") || 0})`);
  // Står to selskaber lige, afgør årets resultat, så egenkapital og så vækst rækkefølgen
  p.set("order", [`${sort.col}.${sort.dir}.nullslast`, ...["resultat","egenkapital","vaekst"].filter(c => c !== sort.col).map(c => c + ".desc.nullslast"), "cvr_nummer.asc"].join(","));
  return p;
}

async function api(params, extra = {}, kilde = "radar_alle", signal = ctrl?.signal){
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${kilde}?${params}`, {
    headers:{apikey:SUPABASE_KEY, ...extra}, signal
  });
  if (!r.ok){
    let msg = r.status + " " + r.statusText, nede = r.status >= 502 && r.status !== 504;
    try { const j = await r.json(); msg = j.message || j.hint || msg; nede ||= /^PGRST00[0-3]$/.test(j.code); } catch {}
    throw new Error(nede ? "NEDE" : msg);
  }
  return r;
}

async function load(reset){
  if (!SUPABASE_KEY.startsWith("sb_publishable_") && !SUPABASE_KEY.startsWith("eyJ")){
    showErr("Siden mangler den offentlige Supabase-nøgle. Indsæt den øverst i index.html (linjen SUPABASE_KEY).");
    $("info").textContent = ""; return;
  }
  ctrl?.abort(); const min = ctrl = new AbortController();
  if (reset){ offset = 0; rows = []; }
  $("info").textContent = "Henter…"; showErr("");
  const f = readForm(); visKrav(f); mereTekst();
  const fri = kanSortere(f);
  if (!fri && !letSort(sort)) sort = {col:"resultat",dir:"desc"};
  for (const o of $("sorter").options) o.disabled = !fri && o.value !== "resultat.desc";
  $("sortinfo").textContent = fri ? "Klik på en kolonne for at sortere" : "Søg først, så kan du sortere på alle kolonner";
  $("sorthjaelp").hidden = fri;
  try{
    if (f.branche || f.sted || f.omr){ await listerKlar(); if (min === ctrl && f.branche) visKrav(f); }
    if (f.omr){ await topKlar.catch(() => {}); if (min === ctrl) visKrav(f); }
    if (min !== ctrl) return;   // en nyere søgning er startet
    const p = buildQuery(f);
    p.set("limit", PAGE); p.set("offset", offset);
    const data = await (await igen(() => api(p))).json();
    if (min !== ctrl) return;
    if (reset) total = data.length < PAGE ? data.length : null;   // null = tælles bagefter
    rows = rows.concat(data); offset += data.length;
    sidste = data.length < PAGE;
    render();
    if (reset){ if (total === null) taelOp(f, min); median(f, min); soegPerson((f.q || "").trim(), rows.length); flereICvr((f.q || "").trim(), rows.length); }
  }catch(e){
    if (e.name === "AbortError") return;
    if (min !== ctrl) return;
    if (reset){ total = 0; sidste = true; render(); $("kMedian").textContent = ""; $("tomt").hidden = true; }
    $("oversigt").classList.remove("venter");     showErr(e.message === "OMR" ? "Vi kunne ikke finde det område, du havde valgt. Derfor viser vi ingen selskaber. Fjern området, eller vælg det igen på Overblik." : /timeout/i.test(e.message) ? "Søgningen tog for lang tid. Prøv igen, eller gør den smallere med branche eller sted." : e.message === "NEDE" || e instanceof TypeError ? "Vi kan ikke få fat i vores data lige nu. Dine krav er gemt på siden. Prøv igen om et øjeblik." : "Kunne ikke hente data: " + e.message);
    $("info").textContent = "";
  }
  try { localStorage.setItem("dealradar3", JSON.stringify({f:readForm(), sort})); } catch {}
}

// Prøver én gang til, hvis databasen var for langsom. Anden gang er den som regel hurtigere.
async function igen(fn){
  try { return await fn(); }
  catch(e){ if (e.message === "NEDE") await new Promise(r => setTimeout(r, 3000)); else if (!/timeout/i.test(e.message)) throw e; return await fn(); }
}

async function antal(p, signal){
  // uden krav er det alle selskaber: brug databasens eget overslag i stedet for at tælle dem hver gang
  const alle = [...p.keys()].every(k => ["select","order","limit","offset"].includes(k));
  const r = await igen(() => api(p, {Prefer:alle ? "count=planned" : "count=exact", Range:"0-0"}, undefined, signal));
  return Number((r.headers.get("content-range")||"").split("/")[1]);
}

async function taelOp(f, min){   // listen vises først, antallet kommer lidt efter
  try{
    const p = buildQuery(f); p.set("select","cvr_nummer"); p.delete("order");
    const n = await antal(p);
    if (min === ctrl && n){ total = n; render(); }
  }catch{}
}

async function median(f, min){
  $("kMedian").textContent = "";
  if (!rows.length || !kanSortere(f)) return;   // siger kun noget, når man har søgt
  const p = buildQuery(f);
  p.set("select","vaekst"); p.append("vaekst","not.is.null");
  p.set("order","vaekst.desc.nullslast");
  try{
    const n = await antal(p);
    if (!n) return;
    p.set("offset", Math.floor(n/2)); p.set("limit", 1);
    const m = await (await igen(() => api(p))).json();
    if (min === ctrl && m[0]) $("kMedian").textContent = `· Typisk vækst i bruttofortjeneste: ${m[0].vaekst > 0 ? "+" : ""}${fmt(m[0].vaekst)} %`;
  }catch{}
}

function head(){
  $("sorter").value = `${sort.col}.${sort.dir}`;   // tomt, hvis der er sorteret på en anden kolonne
  $("hoved").innerHTML = COLS.map(([c,t]) => {
    const on = sort.col === c;
    return `<th scope="col"><button type="button" data-c="${c}" ${on ? `aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}>${t}${on ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}</button></th>`;
  }).join("");
}

const bel = t => t == null ? "" : kr(t);   // tomt felt i listen, når beløbet ikke er oplyst

const val = r => /^[A-Z]{3}$/.test(r.valuta || "") ? r.valuta : "";   // tom, når regnskabet er i kroner
const VALUTA = {EUR:"euro", USD:"dollar", GBP:"pund", SEK:"svenske kroner", NOK:"norske kroner", CHF:"schweizerfranc", CAD:"canadiske dollar"};
const omregnet = r => val(r) && (r.resultat != null || r.egenkapital != null);   // uden en kurs er beløbene skjult
const valTekst = v => VALUTA[v] || v;
const valMaerke = r => val(r) ? `<span class="rb ro" title="${omregnet(r) ? "Omregnet til kroner med Den Europæiske Centralbanks kurser." : "Beløbene er ikke i kroner og er derfor skjult."}">${omregnet(r) ? "Omregnet fra " : "Regnskab i "}${esc(valTekst(val(r)))}</span>` : "";
// Resultatet året før. Er regnskabet i en anden valuta, bliver det omregnet med samme kurs som i år
const resultatFoer = (r, g) => g.resultat_forrige == null || g.periode_slut !== r.periode_slut ? null : !val(r) ? g.resultat_forrige : g.resultat ? r.resultat * g.resultat_forrige / g.resultat : null;

function render(){
  $("oversigt").classList.remove("venter");
  head();
  $("info").textContent = rows.length ? `Viser ${fmt(rows.length)}` + (total === null ? "" : ` af ${fmt(total)}`) : "Ingen selskaber matcher filtrene.";
  const mq = rows.length ? "" : $("q").value.trim();
  if (/^\d{8}$/.test(mq.replace(/\s/g, ""))) $("info").textContent = `Søger i CVR efter ${mq}…`, visNummer(mq);
  else if (mq) hentForslag(mq).then(l => { if (l.length && !rows.length && $("personer").hidden && $("q").value.trim() === mq) $("info").innerHTML = "Ingen selskaber matcher filtrene. Mente du " + l.slice(0, 3).map(r => `<a href="#${esc(r.cvr)}">${esc(r.navn)}</a>`).join(", ") + "?"; }).catch(() => {});
  const af = readForm(), ak = af.arb && (af.sted || af.omr) && steder && (af.sted || kommuner) ? arbKommuner(af) : null;
  $("tomt").hidden = !!rows.length || !$("tomKrav").children.length;
  $("rows").innerHTML = rows.map(r => {
    const v = r.vaekst;
    const vt = v == null ? "" : `<span class="${v >= 0 ? "pos" : "neg"}">${v > 0 ? "+" : ""}${fmt(v)} %</span>`;
    const res = r.resultat == null ? "" : `<span class="${r.resultat < 0 ? "neg" : ""}">${bel(r.resultat)}</span>`;
    const rb = r.reklamebeskyttet ? '<span class="rb ro" title="Virksomheden har sagt nej tak til reklame">Reklamebeskyttet</span>' : "";
    const sted = [r.postnr, r.bynavn].filter(Boolean).join(" ");
    const navn = `<a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "Ukendt")}</a>`;
    const tt = r.tjek_tal ? '<span class="rb tt" title="Beløbene i regnskabet ser forkerte ud og er skjult. Åbn regnskabet, og se selv efter.">Tjek tal</span>' : valMaerke(r);
    const kort = [["Årets resultat", res], ["Egenkapital", bel(r.egenkapital)], ["Bruttovækst", vt]];
    const kortHtml = kort.some(x => x[1]) ? `<span class="kort">${kort.map(x => `<span><small>${x[0]}</small><b>${x[1] || '<span class="io">Ikke oplyst</span>'}</b></span>`).join("")}</span>` : "";
    return `<tr>
      <td>${navn} ${rb}${tt}${nyt?.[r.cvr_nummer] ? `<span class="maerke kunde">${nyt[r.cvr_nummer]}</span>` : ""}${paaListe ? listeKnap(r) : ""}${kortHtml}<span class="meta">CVR ${esc(r.cvr_nummer)}${r.form && !/^(Anpartsselskab|Aktieselskab)$/.test(r.form) ? " · " + esc(r.form.replace("Kommanditaktieselskab/Partnerselskab", "Partnerselskab")) : ""}${r.klasse ? " · klasse " + esc(r.klasse) : ""}${kortHtml ? "" : '<span class="kunmobil"> · Regnskabstal ikke oplyst</span>'}</span></td>
      <td class="sted">${esc(r.branche)}<span class="meta">${esc(sted)}${r.ansatte == null ? "" : `<span class="kunmobil">${sted ? " · " : ""}${fmt(r.ansatte)} ansat${r.ansatte == 1 ? "" : "te"}</span>`}${ak ? `<b class="arbn">${esc(arbTekst(r, ak))}</b>` : ""}</span></td>
      <td class="n">${res}</td><td class="n">${bel(r.egenkapital)}</td><td class="n">${vt}</td>
      <td class="n">${bel(r.brutto)}</td><td class="n">${fmt(r.ansatte)}</td>
      <td class="n">${bel(r.omsaetning)}</td><td class="n">${esc(dato(r.periode_slut))}</td></tr>`;
  }).join("");
  $("flere").hidden = sidste; visTilW();
}

async function visNummer(mq){   // et nummer, vi ikke har på listen, kan være en lukket virksomhed
  const c = mq.replace(/\s/g, ""), nu = t => { if ($("q").value.trim() === mq && !rows.length) $("info").innerHTML = t; };
  try { const r = await hentFirma(c); nu(`Fundet i CVR: <a href="#${esc(r.cvr_nummer)}">${esc(r.navn)}</a>${r.lukket ? ` (lukket ${esc(dato(r.lukket))})` : ""}`); }
  catch(e){ nu(e === 404 ? `Vi kan ikke finde CVR ${esc(mq)}. Tjek nummeret, og prøv igen.` : "CVR svarer ikke lige nu. Prøv igen om lidt."); }
}
function showErr(t){ $("fejl").innerHTML = t ? `<div class="err" role="alert">${esc(t)}</div>` : ""; }

async function csv(){
  const b = $("csv"); b.disabled = true; b.textContent = "Henter…";
  try{
    await listerKlar();
    const all = [], f = {...readForm(), skjul:true};   // reklamebeskyttede må aldrig med i filen
    for (let off = 0; off < 10000; off += 1000){
      const p = buildQuery(f); p.set("limit",1000); p.set("offset",off);
      const side = await (await igen(() => api(p))).json();
      all.push(...side);
      if (side.length < 1000) break;
    }
    const cols = [...SELECT.split(","), "tjek_tal", "valuta"];
    const cell = v => v == null ? "" : /[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g,'""')}"` : String(v);
    const txt = "\ufeff" + [cols.join(";"), ...all.map(r => cols.map(c => cell(r[c])).join(";"))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], {type:"text/csv;charset=utf-8"}));
    a.download = `regnskabskompasset-${new Date().toLocaleDateString("sv-SE")}.csv`;
    document.body.append(a); a.click(); a.remove();
  }catch(e){ showErr("CSV fejlede: " + e.message); }
  b.disabled = false; b.textContent = "Hent CSV";
}

