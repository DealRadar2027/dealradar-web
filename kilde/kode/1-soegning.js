{
const COLS = [
  ["navn","Selskab"],["branche","Branche og sted"],["resultat","Årets resultat"],["egenkapital","Egenkapital"],["vaekst","Vækst i bruttofortj."],
  ["brutto","Bruttofortj."],["ansatte","Ansatte"],["omsaetning","Omsætning"],
  ["periode_slut","Periode slut"]
];
const BELOEB = ["resultat","egenkapital","brutto","omsaetning"];
const SELECT = "cvr_nummer,navn,form,klasse,branchekode,branche,postnr,bynavn,kommune,startdato,reklamebeskyttet,periode_slut,omsaetning,brutto,brutto_forrige,vaekst,resultat,egenkapital,ansatte,proces";
const PAGE = 100;
const $ = id => document.getElementById(id);
const FIELDS = ["q","branche","sted","km","omr","arb","regnskab","skjul","minBrutto","maxBrutto","minVaekst","minAns","maxAns","minRes","maxRes","minEk","minBal","maxBal","minSol","minEbit","form","bank","uden","udenForm","fraAar","tilAar","klasse","alder","rAar","fra","off","syv","tredive","positiv","traek","minResV","minLikv","minAfk","minGaeldV","minAnlV","minBankV","minLagerV","minLikvider","minPapir","bib","gemte"];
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

// Felterne er i t.DKK ligesom databasen og gemte søgninger
const EBIT_KLAR = true;
const KRONER = ["minBrutto","maxBrutto","minRes","maxRes","minEk","minBal","maxBal","minEbit","minLikvider","minPapir"];
function tusinde(id){   // "5.000" -> "5000". Tom, når der ikke er et tal
  const t = $(id).value.trim(), m = t.match(/\d[\d.\s]*/); if (!m) return "";
  const v = Number(m[0].replace(/\D/g, "")) * (/^[-−]/.test(t) ? -1 : 1);
  return String(v);
}
const visHjaelp = id => { const v = tusinde(id); $(id + "H").textContent = v === "" ? "" : (a => a >= 1000 ? `Svarer til ${(Number(v) / (a >= 1e6 ? 1e6 : 1e3)).toLocaleString("da-DK", {maximumFractionDigits:1})} ${a >= 1e6 ? "mia." : "mio."} kr.` : `Svarer til ${fmt(v * 1000)} kr.`)(Math.abs(v)); };
function readForm(){
  const o = {};
  for (const id of FIELDS){ const e = $(id); o[id] = e.type === "checkbox" ? e.checked : KRONER.includes(id) ? tusinde(id) : id === "branche" ? brLaes() : e.value.trim(); }
  return o;
}
function writeForm(o){
  for (const id of FIELDS){ const e = $(id); if (e.type === "checkbox") e.checked = !!o[id];
    else if (KRONER.includes(id)){ e.value = (o[id] ?? "") === "" || isNaN(o[id]) ? "" : fmt(o[id]); visHjaelp(id); } else e.value = o[id] ?? ""; }
  for (const d of document.querySelectorAll("#ekstra details")) if (kravDele(o).some(([id]) => d.contains($(id)))) d.open = true;
}

const rens = s => s.replace(/[*,()"\\%]/g," ").trim();   // tegn med særlig betydning i søgningen

// Lister over brancher og steder. Så slår Supabase op i stedet for at læse alle selskaber igennem.
let brancher = null, steder = null, punkter = null;   // punkter: midten af hvert postnummer, fra postnr.json
const tal = s => /^\d+$/.test(s);
const ens = s => String(s || "").toLowerCase().replace(/å/g, "aa");   // Århus og Aarhus er det samme
const har = (s, t) => ens(s).includes(ens(t));
const liste = a => `in.(${[...new Set(a)].map(x => `"${x.replace(/["\\]/g,"")}"`).join(",") || '"-"'})`;
async function hentListe(kilde, felter){
  const alt = [];
  for (let off = 0; off < 10000; off += 1000){
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${kilde}?select=${felter}&order=${felter}&limit=1000&offset=${off}`, {headers:{apikey:SUPABASE_KEY}});
    if (!r.ok) return null;
    const side = await r.json(); alt.push(...side.map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? ""]))));   // CVR har enkelte steder uden postnummer og by
    if (side.length < 1000) break;
  }
  return alt.length ? alt : null;
}
let _lister;
const listerKlar = () => _lister ??= Promise.all([
  hentListe("radar_brancher","branchekode,branche").then(x => brancher = x),
  hentListe("radar_steder","kommune,postnr,bynavn").then(x => steder = x),
  fetch("postnr.json").then(r => r.ok ? r.json() : null).then(x => punkter = x).catch(() => {})
]).catch(() => { _lister = null; });   // hentes igen ved næste søgning

// De officielle 22 hovedgrupper (Dansk Branchekode 2025, A til V) med de to første cifre i branchekoden.
// Er en gruppe valgt, står der fx 41-43 i branchefeltet. Så virker gemte søgninger og links som før
const HOVED = [["01-03","Landbrug, skovbrug og fiskeri"],["05-09","Råstofindvinding"],["10-33","Industri og fremstilling"],["35-35","El, gas og varme"],["36-39","Vand, kloak og affald"],["41-43","Bygge og anlæg"],["46-47","Handel"],["49-53","Transport og lager"],["55-56","Hoteller og restauranter"],["58-60","Forlag, film, radio og tv"],["61-63","Telefoni, IT og software"],["64-66","Finansiering og forsikring"],["68-68","Fast ejendom"],["69-75","Rådgivning, forskning og anden viden"],["77-82","Service til virksomheder og rejser"],["84-84","Offentlig forvaltning og forsvar"],["85-85","Undervisning"],["86-88","Sundhed, pleje og sociale tilbud"],["90-93","Kultur, sport og fritid"],["94-96","Foreninger, reparation og personlig service"],["97-98","Private husstande"],["99-99","Internationale organisationer"]];
// Navnene er dem, CVR bruger
const FORMER = {ApS:["Anpartsselskab"], AS:["Aktieselskab"], ENK:["Enkeltmandsvirksomhed","Personligt ejet Mindre Virksomhed"], IS:["Interessentskab"], KS:["Kommanditselskab"], PS:["Kommanditaktieselskab/Partnerselskab"], FON:["Fonde og andre selvejende institutioner","Erhvervsdrivende fond"], FOR:["Forening","Frivillig forening","Forening med begrænset ansvar"], AND:["Andelsselskab (-forening)","Andelsselskab (-forening) med begrænset ansvar","Selskab med begrænset ansvar"], OFF:["Primærkommune","Region","Statslig administrativ enhed","Selvstændig offentlig virksomhed eller dattervirksomhed heraf"],
  IVS:["Iværksætterselskab"], UDL:["Anden udenlandsk virksomhed","Filial af udenlandsk anpartsselskab eller selskab","Filial af udenlandsk aktieselskab, kommanditakties","Filial af SE-selskab","Grønlandsk afdeling af udenlandsk selskab eller virksomhed","Fast forretningssted af Europæisk økonomisk Firmag"], KIR:["Folkekirkelige Institutioner"], REST:["Partrederi","SE-selskab","Særlig finansiel virksomhed","Europæisk Økonomisk Firmagruppe","Øvrige virksomhedsformer"]};
const SPAEND = /^\d\d-\d\d$/, hovedAf = kode => HOVED.find(([k]) => { const c = String(kode || "").slice(0, 2); return c.length === 2 && c >= k.slice(0, 2) && c <= k.slice(3); });
const bibNavn = k => (brancher || []).find(x => x.branchekode === k)?.branche || "kode " + k;
const iBranche = (x, b) => SPAEND.test(b) ? x.branchekode.slice(0, 2) >= b.slice(0, 2) && x.branchekode.slice(0, 2) <= b.slice(3) : tal(b) ? x.branchekode.startsWith(b) : har(x.branche, b);
const SAMLET = {"6421":"Alle holdingselskaber"};   // flere brancher under ét navn
const brNavn = b => HOVED.find(x => x[0] === b)?.[1] || SAMLET[b] || /^\d{6}$/.test(b) && brancher?.find(x => x.branchekode === b)?.branche || "";
const brTekst = b => brNavn(b) || `Branche "${b}"`;
// Feltet viser navnet, men søgningen bruger koden
function brLaes(){
  const t = $("branche").value.trim(), l = t.toLowerCase(), h = HOVED.find(x => x[1].toLowerCase() === l) || Object.entries(SAMLET).find(x => x[1].toLowerCase() === l);
  if (h || !t) return h ? h[0] : "";
  const k = (brancher || []).filter(x => x.branche.toLowerCase() === l); return k.length === 1 ? k[0].branchekode : t;
}
// "8600 Silkeborg" er postnummeret, "Silkeborg Kommune" er kun kommunen, og "Silkeborg" er begge dele
function stedOpslag(st){
  const nr = st.match(/^(\d{1,4})(\s+\D.*)?$/), a = steder || []; if (nr) return {kom:[], nr:a.filter(x => x.postnr.startsWith(nr[1])).map(x => x.postnr), tal:nr[1]};
  const k = st.match(/^(.+?)s?\s+kommune$/i), kun = k && a.filter(x => [st, k[1], k[1] + "s"].some(y => ens(y) === ens(x.kommune)) || ens(penKommune(x.kommune || "")) === ens(st));
  if (kun?.length) return {kom:kun.map(x => x.kommune), nr:[]};
  const s = k ? k[1] : st; return {kom:a.filter(x => har(x.kommune, s)).map(x => x.kommune), nr:a.filter(x => har(x.bynavn, s)).map(x => x.postnr), s};
}
// Postnumre inden for km fra det skrevne sted. Findes stedet flere gange (Nykøbing), tæller alle. Svaret er spænd af postnumre, så adressen ikke bliver for lang
const kmMellem = ([b, l], [b2, l2]) => { const R = Math.PI / 180; return 12742 * Math.asin(Math.sqrt(Math.sin((b - b2) * R / 2) ** 2 + Math.cos(b * R) * Math.cos(b2 * R) * Math.sin((l - l2) * R / 2) ** 2)); };
const kmFra = o => { const egne = new Set(o.kom); return [...new Set(o.nr.length ? o.nr : steder.filter(x => egne.has(x.kommune)).map(x => x.postnr))].map(n => punkter[n]).filter(Boolean); };
function kmKrav(st, km){
  if (!steder || !punkter) throw new Error("Afstanden kan ikke bruges lige nu. Prøv igen om lidt.");
  const fra = kmFra(stedOpslag(st)); if (!fra.length) throw new Error("KM");
  const tal = Number(km), naer = a => fra.some(b => kmMellem(a, b) <= tal), spaend = []; let aaben = false;
  for (const n of Object.keys(punkter).sort()) if (naer(punkter[n])){ if (aaben) spaend.at(-1)[1] = n; else spaend.push([n, n]); aaben = true; } else aaben = false;
  return `(${spaend.map(([a, b]) => a === b ? `postnr.eq.${a}` : `and(postnr.gte.${a},postnr.lte.${b})`).join(",")})`;
}
const kmValgt = f => !!(f.km && f.sted);
function visKm(){ const s = !!$("sted").value.trim(); $("kmVis").hidden = !s; if (!s) $("km").value = ""; $("kmNote").hidden = !$("km").value; }
// Fravalg står som "6421,68-68" og "ENK,FOR"
// Det, der står i CVR om konkurs og lukning. Kun selskaber (tabellen cvr_status)
const PROCES = {konkurs:"Under konkurs", tvang:"Under tvangsopløsning", likvidation:"Under likvidation", rekonstruktion:"Under rekonstruktion", genaabnet:"Genoptaget"};
const procesMaerke = r => PROCES[r?.proces] ? `<span class="rb">${PROCES[r.proces]}</span>` : "";
// Banker, som virksomhederne selv har skrevet i årsrapporten (bank.py). Er banker lagt sammen, finder den nye også de gamle navne
const BANKNAVNE = ["AL Sydbank","Arbejdernes Landsbank","Bankivik","Coop Bank","Danske Andelskassers Bank","Danske Bank","Den Jyske Sparekasse","Djurslands Bank","DNB","Dronninglund Sparekasse","Folkesparekassen","Frøs Sparekasse","Fynske Bank","Fælleskassen","Grønlandsbanken","Handelsbanken","Hvidbjerg Bank","Jyske Bank","Kreditbanken","Lollands Bank","Lunar","Lån & Spar Bank","Merkur Andelskasse","Middelfart Sparekasse","Møns Bank","Nordea","Nordjyske Bank","Nykredit Bank","Ringkjøbing Landbobank","Rise Flemløse Sparekasse","Saxo Bank","SEB","Skjern Bank","Spar Nord","Sparekassen Balling","Sparekassen Bredebro","Sparekassen Danmark","Sparekassen Kronjylland","Sparekassen Sjælland-Fyn","Sparekassen Thy","Sydbank","Vestjysk Bank"];
const BANKFLERE = {"AL Sydbank":["Sydbank","Arbejdernes Landsbank","Vestjysk Bank"], "Sparekassen Danmark":["Sparekassen Vendsyssel","Jutlander Bank"]};
$("bank").innerHTML = '<option value="">Alle</option><option value="*">Alle, der har skrevet en bank</option>' + BANKNAVNE.map(b => `<option value="${esc(b)}">${esc(b)}${b === "AL Sydbank" ? " (også Sydbank, Arbejdernes Landsbank og Vestjysk Bank)" : ""}</option>`).join("");
const UDENFORM = {PROC:"virksomheder under konkurs eller lukning", ENK:"enkeltmandsvirksomheder", FOR:"foreninger", FON:"fonde", OFF:"stat og kommune", ApS:"anpartsselskaber (ApS)", AS:"aktieselskaber (A/S)", IS:"interessentskaber (I/S)", KS:"kommanditselskaber (K/S)", PS:"partnerselskaber (P/S)", AND:"andelsselskaber og a.m.b.a.", IVS:"iværksætterselskaber (IVS)", UDL:"udenlandske selskaber og filialer", KIR:"folkekirken", REST:"andre former"};
const dele = s => String(s || "").split(",").filter(Boolean);
const udenDele = f => dele(f.uden).filter(x => /^\d{2,6}$|^\d\d-\d\d$/.test(x)), udenFormer = f => dele(f.udenForm).filter(x => UDENFORM[x]);
const udenTekst = b => b === "6421" ? "holdingselskaber" : (t => /^(IT|EDB)\b/.test(t) ? t : t[0].toLowerCase() + t.slice(1))(brNavn(b) || `branche ${b}`);
const forled = b => SPAEND.test(b) ? Array.from({length:b.slice(3) - b.slice(0, 2) + 1}, (_, i) => String(Number(b.slice(0, 2)) + i).padStart(2, "0")) : [b];
// Mikro, små, mellemstore og store efter antal ansatte, som i de officielle opgørelser
const STOER = [["","9","Mikro","under 10 ansatte"],["10","49","Lille","10 til 49 ansatte"],["50","249","Mellemstor","50 til 249 ansatte"],["250","","Stor","250 ansatte eller flere"]];
const stoerAf = n => n == null ? null : STOER.find(s => (s[0] === "" || n >= s[0]) && (s[1] === "" || n <= s[1]));
$("brGr").insertAdjacentHTML("beforeend", HOVED.map(([k, n]) => `<option value="${k}">${n}</option>`).join(""));
$("stoer").insertAdjacentHTML("beforeend", STOER.map((s, i) => `<option value="${i}">${s[2]}, ${s[3]}</option>`).join("") + '<option value="egen" hidden>Dine egne tal</option>');
// Valglisterne følger felterne, så de altid viser det, der bliver søgt på
function brValg(){
  const b = brLaes(), h = HOVED.find(x => x[0] === b) || (tal(b) && b.length > 1 ? hovedAf(b) : null), K = $("brKode");
  $("brGr").value = h ? h[0] : ""; K.disabled = !h || !brancher;
  K.innerHTML = `<option value="">${h ? "Alle i gruppen" : "Vælg hovedgruppe først"}</option>` + (h && brancher ? brancher.filter(x => iBranche(x, h[0])).sort((x, y) => x.branche.localeCompare(y.branche, "da")).map(x => `<option value="${esc(x.branchekode)}">${esc(x.branche)}</option>`).join("") : "");
  if (/^\d{6}$/.test(b)) K.value = b; if (K.selectedIndex < 0) K.value = "";
  const lo = $("minAns").value, hi = $("maxAns").value, i = STOER.findIndex(s => s[0] === lo && s[1] === hi); $("stoer").value = i >= 0 ? i : lo || hi ? "egen" : "";
  const bn = brNavn(b); if (bn && document.activeElement !== $("branche")) $("branche").value = bn;
}
$("brGr").onchange = async e => { $("branche").value = e.target.value; brValg(); if (!brancher){ await listerKlar(); brValg(); } };
$("brKode").onchange = e => { $("branche").value = e.target.value || $("brGr").value; };
$("stoer").onchange = e => { const s = STOER[e.target.value]; $("minAns").value = s ? s[0] : ""; $("maxAns").value = s ? s[1] : ""; };
for (const x of ["branche","minAns","maxAns"]) $(x).addEventListener("change", brValg);

// Viser, hvilke krav der er slået til, så man kan se, hvorfor listen er kort
// Alle selskaber på én gang kan kun sorteres efter største årsresultat. Resten er for tungt for databasen.
const letSort = s => s.col === "resultat" && s.dir === "desc";
const kanSortere = f => !!(f.q || f.branche || f.sted || f.omr || f.gemte || f.syv || f.tredive || f.off || f.form || f.minBrutto !== "" || f.minVaekst !== "");
const omrNavn = o => (OMR[o] || "ukendt") + (o.startsWith("k-") && OMR[o] && !/Kommune$|^Bornholm$/.test(OMR[o]) ? " Kommune" : "");
function kravDele(f){   // [felt, tekst] for hvert krav, der er slået til
  const k = [], er = id => f[id] !== "" && f[id] != null;
  const n = (id, foer, efter = "") => { if (er(id)) k.push([id, `${foer} ${KRONER.includes(id) ? kr(Number(f[id])) : fmt(f[id]) + efter}`]); };
  if (f.q) k.push(["q", `Navn/CVR "${f.q}"`]);
  if (f.branche) k.push(["branche", brTekst(f.branche)]);
  if (f.sted) k.push(["sted", f.km ? `Inden for ${f.km} km fra "${f.sted}"` : `Sted "${f.sted}"`]);
  if (f.omr) k.push(["omr", omrNavn(f.omr)]);
  if (f.bib && f.branche) k.push(["bib", "Også bibrancher"]);
  if (f.arb && !kmValgt(f) && (f.sted || f.omr)) k.push(["arb", "Også med arbejdssted der"]);
  n("minRes","Resultat fra"); n("maxRes","Resultat til"); n("minEbit","Primært resultat fra"); n("minEk","Egenkapital fra"); n("minBal","Balance fra"); n("maxBal","Balance til");
  n("minSol","Soliditetsgrad fra"," %"); n("minBrutto","Bruttofortjeneste fra"); n("maxBrutto","Bruttofortjeneste til");
  n("minVaekst","Vækst i bruttofortjeneste fra"," %"); n("minAns","Ansatte fra"); n("maxAns","Ansatte til");
  if (f.form) k.push(["form", $("form").querySelector(`option[value="${f.form}"]`)?.textContent || f.form]);
  for (const b of udenDele(f)) k.push(["uden:" + b, "Uden " + udenTekst(b)]);
  for (const b of udenFormer(f)) k.push(["udenForm:" + b, "Uden " + UDENFORM[b]]);
  if (f.bank) k.push(["bank", f.bank === "*" ? "Har skrevet en bank" : `Bank: ${f.bank}`]);
  if (f.fraAar) k.push(["fraAar", `Stiftet fra ${f.fraAar}`]); if (f.tilAar) k.push(["tilAar", `Stiftet til og med ${f.tilAar}`]);
  if (f.klasse) k.push(["klasse", `Klasse ${f.klasse}`]);
  if (f.alder) k.push(["alder", `Regnskab højst ${f.alder === "730" ? "2 år" : f.alder + " dage"} gammelt`]); if (f.rAar) k.push(["rAar", `Regnskabsår ${f.rAar}`]);
  if (f.fra) k.push(["fra", `Regnskab slutter fra ${dato(f.fra)}`]);
  if (f.off) k.push(["off", `Offentliggjort fra ${dato(f.off)}`]);
  if (f.syv) k.push(["syv", "Nyt regnskab de sidste 7 dage"]);
  if (f.tredive) k.push(["tredive", "Nyt regnskab de sidste 30 dage"]);
  if (f.positiv) k.push(["positiv", "Kun overskud"]);
  if (f.traek) k.push(["traek", `Overskud mindst ${f.traek} år i træk`]); n("minResV","Vækst i årets resultat fra"," %");
  n("minLikv","Likviditetsgrad fra"," %"); n("minAfk","Afkastningsgrad fra"," %"); n("minGaeldV","Vækst i gæld fra"," %"); n("minAnlV","Vækst i anlæg fra"," %"); n("minBankV","Vækst i bankgæld fra"," %"); n("minLagerV","Vækst i varelager fra"," %"); n("minLikvider","Likvide midler fra"); n("minPapir","Værdipapirer fra");
  if (f.regnskab) k.push(["regnskab", "Kun med regnskab"]);
  if (f.skjul) k.push(["skjul", "Reklamebeskyttede skjult"]);
  if (f.gemte) k.push(["gemte", "Kun mine gemte"]);
  return k;
}
/* Virksomhedens egne tal for de krav, der er valgt, men som ikke har en kolonne i listen. Samme tal som i "Derfor passer den".
   Er tallet ikke oplyst eller skjult, står der ingenting. Så påstår vi aldrig, at et krav er opfyldt uden et tal. */
// Procenter stopper ved 100.000 i databasen (LOFT i noegletal.py). Så er det rigtige tal mindst så stort
const pt = v => (v >= 100000 ? "mindst " : "") + fmt(v) + " %", EGNE = [   // [krav, navn, tallet, skriv, kun på mobil, fordi computeren har en kolonne]
  [["minSol"], "Soliditetsgrad", "soliditet", pt], [["minEbit"], "Primært resultat", "ebit", "k"], [["minBal","maxBal"], "Balance", "balance", "k"], [["minBrutto","maxBrutto"], "Bruttofortjeneste", "brutto", "k", 1],
  [["minLikv"], "Likviditetsgrad", "likv", pt], [["minAfk"], "Afkastningsgrad", "afk", pt], [["minResV"], "Vækst i årets resultat", "res_vaekst", pt], [["traek"], "Overskud", "overskud_aar", v => v + " år i træk"],
  [["minGaeldV"], "Vækst i gæld", "gaeld_vaekst", pt], [["minAnlV"], "Vækst i anlæg", "anlaeg_vaekst", pt], [["minBankV"], "Vækst i bankgæld", "bank_vaekst", pt], [["minLagerV"], "Vækst i varelager", "lager_vaekst", pt],
  [["minLikvider"], "Likvide midler", "likvider", "k"], [["minPapir"], "Værdipapirer", "papirer", "k"], [["fraAar","tilAar"], "Stiftet", "startdato", v => dato(v)], [["off","syv","tredive"], "Offentliggjort", "offentliggjort", v => dato(v)], [["bank"], "Bank", "bank", v => v.join(", ")]];
function egneTal(f, r, fra){
  const u = EGNE.filter(([id, , felt, skriv]) => id.some(i => f[i] !== "" && f[i] != null && f[i] !== false) && r[felt] != null && r[felt] !== "" && r[felt].length !== 0 && !(r.tjek_tal && !["startdato","offentliggjort","bank"].includes(felt)))
    .map(([, navn, felt, skriv, mobil]) => `<span${mobil ? ' class="kunmobil"' : ""}>${navn} <b>${esc(skriv === "k" ? kr(r[felt]) : skriv(r[felt]))}</b></span>`);
  const p = fra && punkter[r.postnr]; if (p) u.push((k => k < 1 ? "<span>I samme postnummer</span>" : `<span><b>Ca. ${k} km</b> fra ${esc(f.sted)}</span>`)(Math.round(Math.min(...fra.map(b => kmMellem(p, b))))));
  return u.length ? `<span class="egne">${u.join("")}</span>` : "";
}
const kravTekst = f => kravDele(f).map(x => x[1]).join(" · ");
const kravKnap = ([id, t]) => `<button type="button" class="kravk" data-fjern="${id}" aria-label="Fjern kravet: ${esc(t)}">${esc(t)}<span aria-hidden="true">×</span></button>`;
function visKrav(f){
  const k = kravDele(f); if (kunNye) k.push(["kunNye", "Kun nyt siden sidst"]);
  $("bankNote").hidden = !$("bank").value;
  // Andelen bliver talt op hver nat. Kan tallet ikke hentes, står det seneste, vi kender, i side.html
  if ($("bank").value) hentTop("daekning").then(d => { if (d.bank > 0 && d.bank_laest > 0) $("bankPct").textContent = Math.round(100 * d.bank / d.bank_laest); }).catch(() => {});
  $("krav").innerHTML = k.length ? k.map(kravKnap).join("") + '<button class="btn" type="button" id="nulstil">Nulstil alle</button>' : "";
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
const syvDage = () => dageSiden(7);
{ const a = new Date().getFullYear(); $("rAar").insertAdjacentHTML("beforeend", Array.from({length:6}, (_, i) => `<option>${a - i}</option>`).join("")); }
const dageSiden = n => { const d = new Date(new Date().toLocaleDateString("sv-SE", {timeZone:"Europe/Copenhagen"}) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n + 1); return d.toISOString().slice(0, 10); };
// Arbejdssteder kendes pr. kommune. Skriver man en by, bruges den kommune, byen ligger i
function arbKommuner(f){
  if (f.omr) return omrKommuner(f.omr);
  const o = stedOpslag(rens(f.sted)), nr = new Set(o.nr);
  return [...new Set((o.kom.length ? o.kom : (steder || []).filter(x => nr.has(x.postnr)).map(x => x.kommune)).filter(Boolean))];
}
// arb er tom, når selskabet kun har ét arbejdssted, og det er i hovedsædets kommune
const arbKrav = k => `(arb.ov.{${k.map(x => `"${x.replace(/["\\{}]/g, "")}"`).join(",") || '"-"'}},and(arb.is.null,kommune.${liste(k)}))`;
const arbTekst = (r, k) => {
  const n = r.arb ? k.reduce((s, x) => s + (r.arb_antal[r.arb.indexOf(x)] || 0), 0) : 1;
  return `${fmt(n)} arbejdssted${n === 1 ? "" : "er"} ${k.length === 1 ? "i " + penKommune(k[0]) : "i området"}`;
};
const penKommune = k => k.toLowerCase().replace(/(^|[\s-])\p{L}/gu, x => x.toUpperCase()) + (/^bornholm/i.test(k) ? "" : " Kommune");
function buildQuery(f, udenNye = false){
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
    if (brancher){ const kode = brancher.filter(x => iBranche(x, b)).map(x => x.branchekode); if (f.bib && kode.length) p.append("or", `(branchekode.${liste(kode)},bib.ov.{${kode.join(",")}})`); else p.append("branchekode", liste(kode)); }
    else if (SPAEND.test(b)) throw new Error("Listen over brancher mangler. Prøv igen om lidt.");
    else p.append("or", tal(b) ? `(branchekode.like.${b}*)` : `(branche.ilike."*${b}*")`);
  }
  if (kmValgt(f) && st) p.append("or", kmKrav(st, f.km));
  else if (f.arb && (st || f.omr)) p.append("or", arbKrav(arbKommuner(f)));
  else if (st){
    const o = stedOpslag(st);
    if (!steder) p.append("or", o.tal ? `(postnr.like.${o.tal}*)` : `(kommune.ilike."*${o.s}*",bynavn.ilike."*${o.s}*")`);
    else if (o.tal) p.append("postnr", liste(o.nr));
    else p.append("or", `(kommune.${liste(o.kom)},postnr.${liste(o.nr)})`);
  }
  if (f.omr && !f.arb) p.append("kommune", liste(omrKommuner(f.omr)));
  const num = (k, col, op) => { if (f[k] !== "" && !isNaN(f[k])) p.append(col, op+"."+Number(f[k])); };
  num("minBrutto","brutto","gte"); num("maxBrutto","brutto","lte");
  num("minVaekst","vaekst","gte");
  num("minAns","ansatte","gte"); num("maxAns","ansatte","lte");
  num("minRes","resultat","gte"); num("maxRes","resultat","lte"); num("minEk","egenkapital","gte");
  num("minBal","balance","gte"); num("maxBal","balance","lte"); num("minSol","soliditet","gte"); if (EBIT_KLAR) num("minEbit","ebit","gte");
  if (f.form) p.append("form", liste(FORMER[f.form] || [f.form]));
  // Virksomheder uden branche eller form bliver på listen, når man fravælger
  const u = udenDele(f).flatMap(forled), uf = udenFormer(f).flatMap(x => FORMER[x] || []);
  if (udenFormer(f).includes("PROC")) p.append("proces", "is.null");
  if (u.length) p.append("or", `(branchekode.is.null,and(${u.map(x => `branchekode.not.like.${x}*`).join(",")}))`);
  if (uf.length) p.append("or", `(form.is.null,form.not.${liste(uf)})`);
  if (f.bank === "*") p.append("bank", "neq.{}"); else if (BANKNAVNE.includes(f.bank)) p.append("bank", `ov.{${[f.bank, ...(BANKFLERE[f.bank] || [])].map(x => `"${x}"`).join(",")}}`);
  if (/^\d{4}$/.test(f.fraAar)) p.append("startdato", `gte.${f.fraAar}-01-01`); if (/^\d{4}$/.test(f.tilAar)) p.append("startdato", `lte.${f.tilAar}-12-31`);
  if (f.klasse) p.append("klasse","eq."+f.klasse);
  if (/^\d{3}$/.test(f.alder)) p.append("periode_slut","gte."+dageSiden(+f.alder + 1));   // regnes ud hver gang
  if (/^\d{4}$/.test(f.rAar)){ p.append("periode_slut",`gte.${f.rAar}-01-01`); p.append("periode_slut",`lte.${f.rAar}-12-31`); }
  if (f.fra) p.append("periode_slut","gte."+f.fra);
  if (f.off) p.append("offentliggjort","gte."+f.off);
  if (f.syv) p.append("offentliggjort","gte."+syvDage());   // regnes ud hver gang, så en gemt søgning flytter sig med
  if (f.tredive) p.append("offentliggjort","gte."+dageSiden(30));
  if (f.positiv) p.append("resultat","gt.0");
  num("traek","overskud_aar","gte"); num("minResV","res_vaekst","gte");
  num("minLikv","likv","gte"); num("minAfk","afk","gte"); num("minGaeldV","gaeld_vaekst","gte"); num("minAnlV","anlaeg_vaekst","gte"); num("minBankV","bank_vaekst","gte"); num("minLagerV","lager_vaekst","gte"); num("minLikvider","likvider","gte"); num("minPapir","papirer","gte");
  if (f.regnskab) p.append("periode_slut","not.is.null");
  if (f.skjul) p.append("reklamebeskyttet","is.false");
  if (f.gemte) p.append("cvr_nummer", `in.(${[...new Set([...gemte(), ...(paaListe || [])])].join(",") || 0})`);
  if (kunNye && !udenNye) p.append("cvr_nummer", `in.(${Object.keys(nyt).slice(0, 500).join(",") || 0})`);
  // Står to selskaber lige, afgør årets resultat, så egenkapital og så vækst rækkefølgen
  p.set("order", [`${sort.col}.${sort.dir}.nullslast`, ...["resultat","egenkapital","vaekst"].filter(c => c !== sort.col).map(c => c + ".desc.nullslast"), "cvr_nummer.asc"].join(","));
  return p;
}

async function api(params, extra = {}, kilde = "radar_alle", signal = ctrl?.signal){
  // Falder nettet ud på telefonen, giver fetch en TypeError. Så lader vi, som om databasen var væk, og prøver igen
  const spoerg = async () => { try { return await fetch(`${SUPABASE_URL}/rest/v1/${kilde}?${params}`, {headers:{apikey:SUPABASE_KEY, ...extra}, signal}); } catch(e){ if (!(e instanceof TypeError) || signal?.aborted) throw e; return new Response("{}", {status:503}); } };
  let r = await spoerg();
  // Databasen er af og til væk i få sekunder, når den bliver opdateret. Prøv selv igen to gange, før vi siger det til brugeren
  for (const ms of [1500, 4000]){ if (r.status < 502 || r.status === 504) break; await new Promise(ok => setTimeout(ok, ms)); if (signal?.aborted) break; r = await spoerg(); }
  if (!r.ok){
    let msg = r.status + " " + r.statusText, nede = r.status >= 502 && r.status !== 504;
    try { const j = await r.json(); msg = j.message || j.hint || msg; nede ||= /^PGRST00[0-3]$/.test(j.code); } catch {}
    throw new Error(nede ? "NEDE" : msg);
  }
  return r;
}

let soegFejl = false, proevSelv = false;   // sidste søgning gik i stå på grund af nettet. Så søger vi selv igen, når nettet eller brugeren er tilbage
const igenSelv = () => { if (proevSelv && !document.hidden && navigator.onLine !== false && !$("oversigt").hidden) load(true); };
addEventListener("online", igenSelv); document.addEventListener("visibilitychange", igenSelv);
async function load(reset){
  visKm();
  soegFejl = proevSelv = false;
  if (!SUPABASE_KEY.startsWith("sb_publishable_") && !SUPABASE_KEY.startsWith("eyJ")){
    showErr("Siden mangler den offentlige Supabase-nøgle. Indsæt den øverst i index.html (linjen SUPABASE_KEY).");
    $("info").textContent = ""; return;
  }
  ctrl?.abort(); const min = ctrl = new AbortController();
  if (reset){ offset = 0; rows = []; }
  $("info").textContent = "Henter…"; showErr("");
  // Svarer databasen langsomt, siger vi det i stedet for at lade siden stå stille
  const venter = setTimeout(() => { if (min === ctrl) $("info").textContent = "Det tager lidt længere lige nu. Vi henter stadig…"; }, 4000);
  const f = readForm(); visKrav(f); mereTekst();
  const fri = kanSortere(f);
  if (!fri && !letSort(sort)) sort = {col:"resultat",dir:"desc"};
  for (const o of $("sorter").options) o.disabled = !fri && o.value !== "resultat.desc";
  $("sortinfo").textContent = fri ? "Klik på en kolonne for at sortere" : "Søg først, så kan du sortere på alle kolonner";
  $("sorthjaelp").hidden = fri;
  try{
    if (f.branche || f.sted || f.omr || f.uden){ await listerKlar(); if (min === ctrl && (f.branche || f.uden)) visKrav(f); }
    if (f.omr){ await topKlar.catch(() => {}); if (min === ctrl) visKrav(f); }
    if (min !== ctrl) return;   // en nyere søgning er startet
    const p = buildQuery(f);
    p.set("limit", PAGE); p.set("offset", offset);
    const data = await igen(async () => { const r = await api(p); try { return await r.json(); } catch(e){ if (e.name === "AbortError" || min !== ctrl) throw e; throw new Error("NEDE"); } });   // nettet kan også falde ud midt i svaret
    if (min !== ctrl) return;
    if (reset) total = data.length < PAGE ? data.length : null;   // null = tælles bagefter
    rows = rows.concat(data); offset += data.length;
    sidste = data.length < PAGE;
    render();
    if (reset){ if (total === null) taelOp(f, min); median(f, min); soegPerson((f.q || "").trim(), rows.length); flereICvr((f.q || "").trim(), rows.length); }
  }catch(e){
    if (e.name === "AbortError") return;
    if (min !== ctrl) return;
    if (reset){ total = 0; sidste = true; soegFejl = true; render(); fcNr++; $("flereCvr").hidden = true; $("kMedian").textContent = ""; $("tomt").hidden = true; }
    $("oversigt").classList.remove("venter");     showErr(e.message === "KM" ? "Vi kender ikke stedet, så afstanden kan ikke regnes ud. Vælg en by eller et postnummer fra forslagene." : e.message === "OMR" ? "Vi kunne ikke finde det område, du havde valgt. Derfor viser vi ingen selskaber. Fjern området, eller vælg det igen på Overblik." : /timeout/i.test(e.message) ? "Søgningen tog for lang tid. Prøv igen, eller gør den smallere med branche eller sted." : (proevSelv = e.message === "NEDE") ? "Vi kan ikke få fat i vores data lige nu. Tjek, om du har net. Dine krav er gemt på siden." : e instanceof TypeError ? "Noget gik galt på siden. Prøv igen." : "Kunne ikke hente data: " + e.message, !["OMR", "KM"].includes(e.message));
    $("info").textContent = "";
  }
  finally { clearTimeout(venter); }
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
    return `<th scope="col"><button type="button" data-c="${c}" ${on ? `aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}>${t}${on ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}${BELOEB.includes(c) ? " <small>t.DKK</small>" : ""}</button></th>`;
  }).join("");
}

const bel = t => t == null ? "" : fmt(Math.round(t) || 0);   // enheden står i overskriften, t.DKK   // tomt felt i listen, når beløbet ikke er oplyst

const val = r => /^[A-Z]{3}$/.test(r.valuta || "") ? r.valuta : "";   // tom, når regnskabet er i kroner
const VALUTA = {EUR:"euro", USD:"dollar", GBP:"pund", SEK:"svenske kroner", NOK:"norske kroner", CHF:"schweizerfranc", CAD:"canadiske dollar"};
const omregnet = r => val(r) && (r.resultat != null || r.egenkapital != null);   // uden en kurs er beløbene skjult
const valTekst = v => VALUTA[v] || v;
const valMaerke = r => val(r) ? `<span class="rb ro" title="${omregnet(r) ? "Omregnet til kroner med Den Europæiske Centralbanks kurser." : "Beløbene er ikke i kroner og er derfor skjult."}">${omregnet(r) ? "Omregnet fra " : "Regnskab i "}${esc(valTekst(val(r)))}</span>` : "";
// Resultatet året før. Er regnskabet i en anden valuta, bliver det omregnet med samme kurs som i år
const resultatFoer = (r, g) => g.resultat_forrige == null || g.periode_slut !== r.periode_slut ? null : !val(r) ? g.resultat_forrige : g.resultat ? r.resultat * g.resultat_forrige / g.resultat : null;

function render(fejl = soegFejl){   // fejl: vi fik intet svar, så vi ved ikke, om nogen passer
  $("oversigt").classList.remove("venter");
  head();
  $("info").textContent = rows.length ? `Viser ${fmt(rows.length)}` + (total === null ? "" : ` af ${fmt(total)}`) : "Ingen selskaber matcher filtrene.";
  if (fejl) $("info").textContent = "";
  $("info").closest(".status").hidden = fejl;
  const mq = rows.length || fejl ? "" : $("q").value.trim();
  if (/^\d{8}$/.test(mq.replace(/\s/g, ""))) $("info").textContent = `Søger i CVR efter ${mq}…`, visNummer(mq);
  else if (mq) hentForslag(mq).then(l => { if (l.length && !rows.length && $("personer").hidden && $("q").value.trim() === mq) $("info").innerHTML = "Ingen selskaber matcher filtrene. Mente du " + l.slice(0, 3).map(r => `<a href="#${esc(r.cvr)}">${esc(r.navn)}</a>`).join(", ") + "?"; }).catch(() => {});
  const af = readForm(), bibK = af.bib && af.branche && brancher ? new Set(brancher.filter(x => iBranche(x, rens(af.branche))).map(x => x.branchekode)) : null, ak = af.arb && (af.sted || af.omr) && steder && (af.sted || kommuner) ? arbKommuner(af) : null;
  const kfra = kmValgt(af) && steder && punkter ? kmFra(stedOpslag(af.sted)) : null;
  $("tomt").hidden = !!rows.length || !$("tomKrav").children.length;
  $("rows").innerHTML = rows.map(r => {
    const v = r.vaekst;
    const vt = v == null ? "" : `<span class="${v >= 0 ? "pos" : "neg"}">${v > 0 ? "+" : ""}${fmt(v)} %</span>`;
    const res = r.resultat == null ? "" : `<span class="${r.resultat < 0 ? "neg" : ""}">${bel(r.resultat)}</span>`;
    const rb = procesMaerke(r) + (r.reklamebeskyttet ? '<span class="rb ro" title="Virksomheden har sagt nej tak til reklame">Reklamebeskyttet</span>' : "");
    const sted = [r.postnr, r.bynavn].filter(Boolean).join(" ");
    const navn = `<a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "Ukendt")}</a>`;
    const tt = r.tjek_tal ? '<span class="rb tt" title="Beløbene i regnskabet ser forkerte ud og er skjult. Åbn regnskabet, og se selv efter.">Tjek tal</span>' : valMaerke(r);
    const kort = [["Resultat, t.DKK", res], ["Egenkap., t.DKK", bel(r.egenkapital)], ["Brutto&shy;vækst", vt]];
    const kortHtml = kort.some(x => x[1]) ? `<span class="kort">${kort.map(x => `<span><small>${x[0]}</small><b>${x[1] || '<span class="io">Ikke oplyst</span>'}</b></span>`).join("")}</span>` : "";
    return `<tr>
      <td>${navn} ${rb}${tt}${nyt?.[r.cvr_nummer] ? `<span class="maerke kunde">${nyt[r.cvr_nummer]}</span>` : ""}${paaListe ? listeKnap(r) : ""}${kortHtml}${egneTal(af, r, kfra?.length ? kfra : null)}<span class="meta">CVR ${esc(r.cvr_nummer)}${r.form && !/^(Anpartsselskab|Aktieselskab)$/.test(r.form) ? " · " + esc(r.form.replace("Kommanditaktieselskab/Partnerselskab", "Partnerselskab")) : ""}${r.klasse ? " · klasse " + esc(r.klasse) : ""}${kortHtml ? "" : '<span class="kunmobil"> · Regnskabstal ikke oplyst</span>'}</span></td>
      <td class="sted">${esc(r.branche)}${bibK && !bibK.has(r.branchekode) ? `<b class="arbn">Bibranche: ${esc((r.bib || []).filter(x => bibK.has(x)).map(bibNavn).join(", "))}</b>` : ""}<span class="meta">${esc(sted)}${r.ansatte == null ? "" : `<span class="kunmobil">${sted ? " · " : ""}${fmt(r.ansatte)} ansat${r.ansatte == 1 ? "" : "te"}</span>`}${ak ? `<b class="arbn">${esc(arbTekst(r, ak))}</b>` : ""}</span></td>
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
function showErr(t, igenKnap){ $("fejl").innerHTML = t ? `<div class="err" role="alert">${esc(t)}</div>${igenKnap ? '<p><button class="btn" type="button" id="soegIgen">Prøv igen</button></p>' : ""}` : ""; if (igenKnap && $("soegIgen")) $("soegIgen").onclick = () => load(true); }

const HENT_MAX = 10000;
async function hentAlle(){   // hele listen til en fil. Reklamebeskyttede må aldrig komme med
  await listerKlar(); const all = [], f = {...readForm(), skjul:true};
  for (let off = 0; off < HENT_MAX; off += 1000){
    const p = buildQuery(f); p.set("limit",1000); p.set("offset",off);
    const side = await (await igen(() => api(p))).json(); all.push(...side); if (side.length < 1000) break;
  }
  return all;
}
function gemFil(blob, endelse){
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `regnskabskompasset-${new Date().toLocaleDateString("sv-SE")}.${endelse}`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function hentFil(b, lav){
  const t = b.textContent; b.disabled = true; b.textContent = "Henter…"; $("filSvar").textContent = "";
  try{
    const all = await hentAlle(); if (!all.length) $("filSvar").textContent = "Der er ingen virksomheder at hente. Reklamebeskyttede kommer ikke med i filen.";
    else { lav(all); $("filSvar").textContent = `Filen har ${fmt(all.length)} ${all.length === 1 ? "virksomhed" : "virksomheder"}. Reklamebeskyttede er ikke med.${all.length >= HENT_MAX ? ` Vi tager højst ${fmt(HENT_MAX)} ad gangen.` : ""}`; }
  }catch(e){ showErr("Filen kunne ikke hentes. Prøv igen om lidt."); }
  b.disabled = false; b.textContent = t;
}
function csv(all){
  const cols = [...SELECT.split(","), "tjek_tal", "valuta"], cell = v => v == null ? "" : /[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g,'""')}"` : String(v);
  gemFil(new Blob(["\ufeff" + [cols.join(";"), ...all.map(r => cols.map(c => cell(r[c])).join(";"))].join("\n")], {type:"text/csv;charset=utf-8"}), "csv");
}

