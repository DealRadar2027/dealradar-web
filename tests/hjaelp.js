// Fælles for de kritiske tests: en opdigtet database og en browser, der aldrig kontakter de rigtige servere.
// Alt herinde er opdigtet: firmanavne, CVR-numre, tal, brugere og noter.
const {chromium} = require("playwright"), fs = require("fs"), path = require("path");
const ROD = process.env.SIDE || path.join(__dirname, ".."), U = "https://regnskabskompasset.dk/";
const dag = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const firma = (cvr_nummer, navn, x = {}) => ({cvr_nummer, navn, form:"Anpartsselskab", klasse:"B", branchekode:"433200", branche:"Tømrer- og bygningssnedkervirksomhed", postnr:"8600", bynavn:"Silkeborg", kommune:"SILKEBORG",
  startdato:"2010-01-01", reklamebeskyttet:false, periode_slut:"2025-12-31", omsaetning:null, brutto:5000, brutto_forrige:4000, vaekst:25, resultat:1000, egenkapital:3000, ansatte:12, tjek_tal:false, valuta:null, balance:9000, soliditet:33.3,
  offentliggjort:"2026-05-01", arb:null, arb_antal:null, ebit:1400, overskud_aar:null, res_vaekst:null, bib:null, likv:null, afk:null, gaeld_vaekst:null, anlaeg_vaekst:null, bank_vaekst:null, lager_vaekst:null, likvider:null, papirer:null, proces:null, proces_siden:null, bank:[], bank_slut:"2025-12-31", ...x});
const FIRMAER = [
  firma(90000001, "Prøve Tømrer ApS", {resultat:2500, ebit:3200, overskud_aar:5, res_vaekst:40, likv:150, afk:36, gaeld_vaekst:83, anlaeg_vaekst:0, bank_vaekst:60, lager_vaekst:45, likvider:4200, papirer:0, bank:["Jyske Bank"]}),
  firma(90000002, "Prøve Afrunding ApS", {resultat:520, egenkapital:612, ansatte:2, ebit:null}),
  firma(90000003, "Prøve Nul ApS", {resultat:0, egenkapital:0, ansatte:0, ebit:0}),
  firma(90000004, "Prøve Mangler ApS", {resultat:null, egenkapital:null, ansatte:null, brutto:null, vaekst:null, balance:null, soliditet:null, ebit:null, periode_slut:null, offentliggjort:null}),
  firma(90000005, "Prøve Beskyttet ApS", {reklamebeskyttet:true, resultat:900, overskud_aar:2, res_vaekst:-10, offentliggjort:dag(-20)}),
  firma(90000006, "Prøve Konkurs ApS", {proces:"konkurs", proces_siden:"2026-06-01", resultat:-400}),
  firma(90000007, "Prøve <img src=x onerror=window.HUL=1> ApS", {resultat:100}),
  firma(90000008, "Prøve Skjult ApS", {tjek_tal:true, resultat:null, egenkapital:null, brutto:null, brutto_forrige:null, vaekst:null, balance:null, soliditet:null, ebit:null}),   // ligesom i databasen: de tal, vi ikke tror på, bliver holdt tilbage
  firma(90000009, "Prøve Maler ApS", {branchekode:"433410", branche:"Malerforretninger", postnr:"8000", bynavn:"Aarhus C", kommune:"AARHUS", resultat:300, bib:["433200"]}),
];
// Poster til "Værd at se på". Tømreren har mere gæld, mere varelager og højere renter end året før
const poster = (cvr_nummer, x = {}) => ({cvr_nummer, periode_start:"2025-01-01", periode_slut:"2025-12-31", valuta:"DKK", klasse:"B", brutto:5000, brutto_f:4900, resultat:1000, resultat_f:900, egenkapital:3000, egenkapital_f:2900, balance:9000, balance_f:8900, likvider:500, likvider_f:500,
  omsaetningsaktiver:4000, kortfristet_gaeld:3000, afskrivninger:200, afskrivninger_f:200, renter:100, renter_f:100, anlaeg:2000, anlaeg_f:2000, varelager:1000, varelager_f:1000, debitorer:1000, debitorer_f:1000, leverandoerer:500, leverandoerer_f:500, bankgaeld:1000, bankgaeld_f:1000, realkredit:null, realkredit_f:null, nye_poster:true, ...x});
const POSTER = [poster(90000001, {balance:14000, bankgaeld:4000, varelager:3000, renter:400}), poster(90000002), poster(90000005, {balance:14000}), poster(90000006, {balance:14000})];
// Rækker til "Opdag nye virksomheder". Den reklamebeskyttede er med for at se, om siden selv holder den ude
const mulig = (cvr, emne, foer, nu, x = {}) => ({cvr, emne, foer, nu, aendring:emne === "likvid" ? nu : Math.abs(nu - (foer || 0)), pct:foer > 0 ? Math.round(100 * (nu - foer) / foer) : null, periode_slut:"2025-12-31", offentliggjort:"2026-05-01", kommune:"SILKEBORG", branchekode:"433200", ansatte:12, balance:9000, tekst:null, ...x});
const MULIG = [mulig(90000001, "invest", 1000, 3000), mulig(90000001, "bank", 1000, 4000), mulig(90000002, "fald", 900, -100, {offentliggjort:dag(-5), ansatte:2}), mulig(90000005, "invest", 1000, 9000), mulig(90000006, "invest", 1000, 9000),
  mulig(90000003, "likvid", null, 2000, {periode_slut:"2024-12-31"}), mulig(90000009, "arb", null, 1, {offentliggjort:dag(-3), kommune:"AARHUS", branchekode:"433410", tekst:"AARHUS"}), mulig(90000001, "udbytte", 0, 1500), mulig(90000001, "likvfald", 1000, 400), mulig(90000001, "kort", 2000, 2600), mulig(90000001, "vaekstek", 3000, 3000), mulig(90000001, "kortgaeld", 1000, 1800), mulig(90000001, "netto", 4476, 5615), mulig(90000001, "faldtraek", 900, 300, {tekst:"3"}), mulig(90000009, "ledelse", null, 1, {offentliggjort:dag(-4), kommune:"AARHUS", branchekode:"433410"}), mulig(90000009, "ansatte", 9, 12, {kommune:"AARHUS", branchekode:"433410"})];
const RAA = {90000008:{resultat:66666, egenkapital:77777, brutto:88888, balance:99999}};   // de rå tal står stadig i "radar", og siden må ikke vise dem
const radar = r0 => { const r = {...r0, ...RAA[r0.cvr_nummer]}; return  ({cvr_nummer:r.cvr_nummer, navn:r.navn, klasse:r.klasse, periode_slut:r.periode_slut, offentliggjort:r.offentliggjort, omsaetning:r.omsaetning, brutto:r.brutto, brutto_forrige:r.brutto_forrige, vaekst:r.vaekst,
  ebit:r.ebit, resultat:r.resultat, resultat_forrige:r.cvr_nummer === 90000002 ? 525 : r.resultat == null ? null : r.resultat - 100, egenkapital:r.egenkapital, balance:r.balance, likvider:null, ansatte:r.ansatte, ansatte_forrige:r.ansatte, link:null}); };

// Lille udgave af databasens søgning: nok til at se, om siden spørger rigtigt og viser det, der kommer tilbage
function passer(r, k, v){
  const x = r[k], i = v.indexOf("."), op = v.slice(0, i), a = v.slice(i + 1).replace(/^"|"$/g, "");
  if (v === "is.null") return x == null; if (v === "not.is.null") return x != null; if (v === "is.false") return x === false; if (v === "is.true") return x === true;
  if (v === "neq.{}") return x?.length > 0;
  if (op === "in") return a.slice(1, -1).split(",").map(s => s.replace(/^"|"$/g, "")).includes(String(x));
  if (op === "ov") return a.slice(1, -1).split(",").some(s => x?.includes(s.replace(/"/g, "")));
  if (x == null) return false;
  const n = typeof x === "number", b = n ? Number(a) : a;
  return op === "eq" ? String(x) === a : op === "gte" ? x >= b : op === "lte" ? x <= b : op === "gt" ? x > b : op === "lt" ? x < b
    : op === "ilike" || op === "like" ? new RegExp("^" + a.replace(/"/g, "").replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i").test(String(x)) : true;
}
function del(s){ const ud = []; let d = 0, q = false, t = ""; for (const c of s){ if (c === '"') q = !q; if (!q && c === "(") d++; if (!q && c === ")") d--; if (c === "," && !d && !q){ ud.push(t); t = ""; } else t += c; } return [...ud, t]; }
function led(r, s){
  const m = s.match(/^(and|or)\((.*)\)$/s); if (m) return m[1] === "or" ? del(m[2]).some(x => led(r, x)) : del(m[2]).every(x => led(r, x));
  const i = s.indexOf("."), k = s.slice(0, i); let v = s.slice(i + 1), ikke = false; if (v.startsWith("not.") && v !== "not.is.null"){ ikke = true; v = v.slice(4); }
  return ikke !== passer(r, k, v);
}
function soeg(raekker, p){
  let ud = raekker; for (const [k, v] of p) if (!["select", "order", "limit", "offset"].includes(k)) ud = ud.filter(r => k === "or" || k === "and" ? led(r, `${k}${v}`) : led(r, `${k}.${v}`));
  const o = (p.get("order") || "").split(",")[0].split("."), op = o[1] === "asc" ? 1 : -1;
  if (o[0]) ud = [...ud].sort((a, b) => a[o[0]] == null ? 1 : b[o[0]] == null ? -1 : a[o[0]] > b[o[0]] ? op : a[o[0]] < b[o[0]] ? -op : 0);
  const fra = Number(p.get("offset") || 0); return {ialt:ud.length, ud:ud.slice(fra, fra + Number(p.get("limit") || 1000))};
}
const t = (n, l) => ({n, t:l}), LISTE = () => ({res:t(3, [[0, 2500], [1, 900], [2, 520]]), ek:t(3, [[0, 3000], [1, 3000], [2, 612]]), sol:t(1, [[0, 33.3]]), vr:t(1, [[0, 25]]), fk:t(1, [[0, 1000, 1500, "2025-12-31", "2024-12-31"]])});
// 37 måneder. Den sidste er ikke slut. Silkeborg går fra 10 til 15 nye om måneden, Aarhus fra 20 til 10
const PULSDATA = (() => { const nu = new Date(), mdr = Array.from({length:37}, (_, i) => new Date(Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth() - 36 + i, 1)).toISOString().slice(0, 7));
  const sted = (foer, efter, luk) => ({nye:mdr.map((_, i) => i === 36 ? 2 : i >= 24 ? efter : foer), luk:mdr.map((_, i) => i === 36 ? 1 : luk), b:{"41-43":[efter * 6, foer * 6, luk * 6, luk * 6], "01-03":[1, 0, 1, 0]}, f:{APS:[efter * 12, foer * 12, luk * 12, luk * 12]}, s:{konkurs:[24, 20]}});
  return {dato:dag(0), udato:dag(0), mdr, o:{dk:{...sted(1000, 1100, 900), u:{konkurs:7000, likvidation:1900, rekonstruktion:12}, ub:{"41-43":900}}, "r-midtjylland":sted(30, 25, 22), "k-SILKEBORG":{...sted(10, 15, 12), u:{konkurs:12, likvidation:3}, ub:{"41-43":6, "01-03":4}}, "k-AARHUS":{...sted(20, 10, 10), u:{}, ub:{}}}}; })();
// Ansatte pr. område: 36 måneder. Silkeborg stiger 10 % det sidste år, og Aarhus falder 5 %
const ANSATTE = (() => { const mdr = Array.from({length:36}, (_, i) => { const x = 2023 * 12 + 9 + i; return `${Math.floor(x / 12)}-${String(x % 12 + 1).padStart(2, "0")}`; }), l = (a, f) => mdr.map((_, i) => Math.round(i < 24 ? a : a * f));
  return {dato:"2027-01-01", mdr, o:{dk:l(3000000, 1.01), "r-midtjylland":l(700000, 1), "k-SILKEBORG":l(40000, 1.1), "k-AARHUS":l(230000, .95), "k-LEJRE":l(10000, 1.4)}, spring:{"k-LEJRE":["2026-07", 26]}, b:{"k-SILKEBORG":{"41-43":[4400, 4000], "46-47":[7600, 8000]}}}; })();
const TOP = {
  brancher:[["alle", "Alle brancher", []], ["toemrere", "Tømrere", ["4332"]], ["malere", "Malere", ["43341"]]],
  alle:{dato:dag(0), s:[[90000001, "Prøve Tømrer ApS", "SILKEBORG", 0, 0, null], [90000005, "Prøve Beskyttet ApS", "SILKEBORG", 1, 0, null], [90000002, "Prøve Afrunding ApS", "SILKEBORG", 0, 0, null]], o:{dk:LISTE(), jylland:LISTE(), "r-midtjylland":LISTE(), "k-SILKEBORG":LISTE()}},
  benchmark:{dato:dag(0), g:{d433200:{2025:{sol:[20, 30, 45, 200], afk:[2, 8, 15, 180], bpa:[400, 520, 700, 150], vb:[-5, 4, 18, 190]}}}},
  arkiv:[dag(-15), dag(-8), dag(-2)], ["arkiv/" + dag(-8) + "-alle"]:{dato:dag(-8), o:{dk:{res:[90000005, 90000001]}, "k-SILKEBORG":{res:[90000005, 90000001]}}},
  "branche/43":{dato:dag(0), g:{"433200":{aar:"2025", n:200, m:{sol:[20, 30, 45, 200], ek:[300, 900, 2500, 200], ebit:[50, 240, 800, 180]}, s:{"10":{sol:[25, 38, 50, 60], afk:[5, 12, 20, 55]}}, r:{"r-midtjylland":{sol:[20, 31, 44, 90], vb:[-4, 5, 15, 80]}, "r-hovedstaden":{sol:[18, 27, 40, 70]}},
    udv:[110, 70, 190], frem:[[90000001, "Prøve Tømrer ApS", "Silkeborg", 0, 1000, 2500, "2025-12-31"]], fald:[[90000005, "Prøve Beskyttet ApS", "Silkeborg", 1, 900, -300, "2025-12-31"]]}, "4334":{aar:"2025", n:30, m:{sol:[10, 20, 30, 30]}, s:{}, r:{}}}},
  puls:PULSDATA, beskaeftigelse:ANSATTE, skifttal:{dato:"2027-01-01", fra:"2026-10-03", o:{dk:[10000, 4000, 400000], "r-midtjylland":[2000, 900, 90000], "k-SILKEBORG":[90, 30, 3000], "k-AARHUS":[100, 80, 20000], "k-LÆSØ":[40, 1, 100]}, b:{"k-SILKEBORG":{"41-43":[10, 4, 500], "46-47":[30, 5, 600]}}}, kapital:{dato:dag(0), mdr:PULSDATA.mdr, o:{"k-SILKEBORG":{op:PULSDATA.mdr.map((_, i) => i < 23 ? 10 : i < 35 ? 12 : i < 36 ? 1 : 999), ned:PULSDATA.mdr.map((_, i) => i === 34 ? 3 : 0), b:{"41-43":[60, 40], "46-47":[9, 12], "10-33":[4, 9]}}}}, fremgang:{dato:dag(0), aar:"2025", o:{dk:[520, 440, 1000], "r-midtjylland":[60, 30, 100], "k-SILKEBORG":[36, 10, 60], "k-AARHUS":[10, 28, 40]}, b:{dk:{"433200":[80, 15, 100], "433410":[30, 65, 120]}, "k-SILKEBORG":{"41-43":[20, 5, 25], "46-47":[6, 14, 20]}}}, koncern:{}, daekning:{mulig:true, emner:["ledelse", "ejere", "udbytte", "netto"], noegle:true, traek:true, penge:true, papir:true, bankv:true, lagerv:true, bib:true, dato:dag(0), ialt:900, med:400, uden:500, uden_nye:100, fem:50, tjek:1, nyeste:dag(-1), bank:80, bank_laest:400, former:[["Anpartsselskab", 900, 400]], aar:[["2025", 400]]},
};

// Hele regnskabet for tre år, som funktionen "regnskab" svarer. Hele kroner, udgifter med minus. null er en post, der ikke står der
const REGNSKAB = (() => { const l = (...x) => x.map(([tag, navn, ...v]) => ({navn, niveau:/^(GrossProfitLoss|ProfitLoss.*|Assets|Equity|CurrentAssets|Liabilit.*|ShorttermLiabilities.*)$/.test(tag) ? 1 : 0, celler:v.map(y => y == null ? null : {tag, v:y * 1000})}));
  return {ifrs:false, status:"ok", fejl:[], andreRegler:[], dok:[2025, 2024, 2023].map(y => ({start:y + "-01-01", slut:y + "-12-31", off:(y + 1) + (y === 2024 ? "-06-10" : "-05-01") + "T10:00:00", rettet:false, pdf:null, web:null, mb:1})), saet:{selskab:{art:"selskab", aar:[2025, 2024, 2023].map(y => ({slut:y + "-12-31", start:y + "-01-01", dage:365, valuta:"DKK", tjek:[], offentliggjort:(y + 1) + "-05-01"})), afsnit:{
    resultat:l(["GrossProfitLoss", "Bruttofortjeneste", 10000, 8000, 7000], ["EmployeeBenefitsExpense", "Personaleomkostninger", -6000, -4000, -4000], ["DepreciationAmortisationExpenseAndImpairmentLossesOfPropertyPlantAndEquipmentAndIntangibleAssetsRecognisedInProfitOrLoss", "Af- og nedskrivninger", -500, -400, -400], ["ProfitLossFromOrdinaryOperatingActivities", "Resultat af primær drift", 3200, 3600, 2600], ["OtherFinanceExpenses", "Andre finansielle omkostninger", -400, -100, -100], ["TaxExpense", "Skat af årets resultat", -300, -1100, -800], ["ProfitLoss", "Årets resultat", 2500, 2400, -100]),
    aktiver:l(["PropertyPlantAndEquipment", "Materielle anlægsaktiver", 4000, 4000, 3000], ["Inventories", "Varebeholdninger", 3000, 1500, 1500], ["ShorttermTradeReceivables", "Tilgodehavender fra salg", 2000, 1800, 1500], ["CashAndCashEquivalents", "Likvide beholdninger", 0, 900, 800], ["CurrentAssets", "Omsætningsaktiver i alt", 6000, 5000, 4500], ["Assets", "Aktiver i alt", 14000, 9000, 7500]),
    passiver:l(["ProposedDividendRecognisedInEquity", "Foreslået udbytte", 500, null, null], ["Equity", "Egenkapital i alt", 3000, 2500, 2100], ["LongtermDebtToBanks", "Langfristet bankgæld", 4000, 1000, null], ["ShorttermTradePayables", "Leverandørgæld", 1000, 900, 900], ["ShorttermLiabilitiesOtherThanProvisions", "Kortfristet gæld i alt", 4000, 4500, 4400], ["LiabilitiesOtherThanProvisions", "Gæld i alt", 11000, 6500, 5400]), noter:[], andre:[], pengestroem:[]}}}}; })();

async function browser(){ return chromium.launch(process.env.HTTPS_PROXY ? {proxy:{server:process.env.HTTPS_PROXY}} : {}); }

// inde: logget ind. bruger: hvem. Hver bruger har sit eget lager i den opdigtede database
async function aabn(b, {bredde = 1300, tema, inde, nede} = {}){
  const c = await b.newContext({viewport:{width:bredde, height:900}, ignoreHTTPSErrors:true, acceptDownloads:true, reducedMotion:"reduce"}), p = await c.newPage();
  const d = {fejl:[], csp:[], udenfor:[], kald:[], skrevet:[], kunder:[], noter:[], id:1, nede, c, p, U}; p.setDefaultTimeout(9000);
  p.on("pageerror", e => d.fejl.push(e.message)); p.on("console", m => { if (/Content Security Policy/.test(m.text())) d.csp.push(m.text().slice(0, 200)); });
  const H = {"access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*", "access-control-expose-headers":"content-range"};
  const sv = (r, s, j, h = {}) => r.fulfill({status:s, headers:{...H, ...h}, contentType:"application/json", body:JSON.stringify(j)});
  await c.addInitScript(([tema, inde]) => { try { localStorage.hjemAuto = "1"; if (tema) localStorage.tema = tema; if (inde && !sessionStorage.sat){ sessionStorage.sat = 1; localStorage.dealradar_login = JSON.stringify({a:"PROEVE-A", r:"PROEVE-R", u:Date.now() + 36e5, mail:"a@example.com"}); } } catch {} }, [tema, inde]);
  await c.route("**/*", r => {
    const q = r.request(), u = new URL(q.url()), m = q.method();
    if (/^(data|blob):/.test(u.protocol)) return r.continue();
    if (u.hostname === "regnskabskompasset.dk"){
      const f = path.join(ROD, u.pathname === "/" ? "index.html" : path.normalize(u.pathname)); if (!f.startsWith(path.normalize(ROD)) || !fs.existsSync(f)) return r.fulfill({status:404, body:""});
      return r.fulfill({path:f, headers:{"last-modified":"Mon, 01 Jan 2024 00:00:00 GMT"}});
    }
    if (!u.hostname.endsWith(".supabase.co")){ d.udenfor.push(q.url()); return r.abort(); }
    if (m === "OPTIONS") return r.fulfill({status:204, headers:H});
    if (d.nede) return sv(r, 503, {code:"PGRST000", message:"Database connection error."});
    const v = u.pathname, bruger = (q.headers().authorization || "").replace("Bearer ", ""), krop = () => { try { return JSON.parse(q.postData() || "{}"); } catch { return {}; } };
    d.kald.push(decodeURIComponent(v + u.search));
    let x;
    if ((x = v.match(/toplister\/(.+)\.json$/))) return TOP[x[1]] ? sv(r, 200, x[1] === "daekning" ? {...TOP.daekning, ...d.daekning} : TOP[x[1]]) : sv(r, 400, {error:"not_found"});
    if (v.startsWith("/auth/v1/")){
      if (/token/.test(v) && /password/.test(u.search)) return krop().password === "rigtig-proeve-kode" ? sv(r, 200, {access_token:"PROEVE-A", refresh_token:"PROEVE-R", expires_in:3600, user:{id:"proeve", email:"a@example.com"}}) : sv(r, 400, {msg:"Invalid login credentials"});
      return sv(r, 200, {});
    }
    if (v.startsWith("/functions/v1/")){
      if (u.searchParams.has("koncern") && !bruger.startsWith("PROEVE")) return sv(r, 401, {});
      if (u.searchParams.get("koncern") === "ned") return sv(r, 200, {noder:[["2", "Prøve Afrunding ApS"], ["1", "Prøve Tømrer ApS"], ["9", "Prøve Maler ApS"]].map(([n, navn]) => ({id:"c9000000" + n, cvr:9000000 + n, navn, art:"firma", form:"Anpartsselskab"})), kanter:[["2", "1", "100 %"], ["2", "9", "33,33-49,99 %"]].map(([a, b, andel]) => ({fra:"c9000000" + a, til:"c9000000" + b, type:"ejer", andel, stemmer:andel}))});
      if (u.searchParams.has("koncern")) return sv(r, 200, {valgt:"c90000001", hentet:new Date().toISOString(), status:{op:"ok", ned:"ok", enk:"ok"},
        noder:[["1", "Prøve Tømrer ApS"], ["2", "Prøve Afrunding ApS", 1], ["4", "Prøve Mangler ApS"], ["6", "Prøve Konkurs ApS"]].map(([n, navn, holding]) => ({id:"c9000000" + n, cvr:9000000 + n, navn, art:"firma", form:"Anpartsselskab", holding:!!holding, by:"Silkeborg"})),
        kanter:[["2", "1", "100 %"], ["1", "4", "60 %"], ["1", "6", "100 %"]].map(([a, b, andel]) => ({fra:"c9000000" + a, til:"c9000000" + b, type:"ejer", andel, stemmer:andel, siden:"2020-01-01"}))});
      if (u.searchParams.has("lukkede")){   // 27 lukkede selskaber efter konkurs. Den sidste er åbnet igen
        if (d.lukFejl) return sv(r, 502, {}); const fra = Number(u.searchParams.get("spring")), antal = {konkurs:27, andet:0}[u.searchParams.get("lukkede")] ?? 1;
        return sv(r, 200, {antal, flere:fra + 25 < antal, naeste:fra + 25, firmaer:Array.from({length:antal}, (_, i) => ({cvr:91000000 + i, navn:`Lukket Prøve ${i + 1} ApS`, by:"Silkeborg", form:"Anpartsselskab", lukket:i === 26 ? null : "2026-11-03", reklamebeskyttet:i === 0})).slice(fra, fra + 25)});
      }
      if (v.endsWith("/clever-api")) return sv(r, 200, {ejere:[], direktion:[], bestyrelse:[], stiftere:[], ansvarlige:[], personer:[], firmaer:[]});
      if (v.endsWith("/regnskab") && (u.searchParams.get("cvr") === "90000001" || d.live?.includes(u.searchParams.get("cvr")))) return sv(r, 200, d.aendr ? d.aendr(REGNSKAB) : REGNSKAB);
      return sv(r, 404, {});
    }
    const navn = v.replace("/rest/v1/", "");
    if (navn !== "radar_poster" && (["radar_alle", "radar", "radar_brancher", "radar_steder"].includes(navn) || navn.startsWith("radar_"))){
      const kilde = navn === "radar_alle" ? FIRMAER : navn === "radar" ? FIRMAER.filter(f => f.periode_slut).map(radar) : navn === "radar_likviditet" ? [] : /branche/.test(navn) ? [["433200", FIRMAER[0].branche], ["433410", "Malerforretninger"]].map(([branchekode, branche]) => ({branchekode, branche}))
        : [["8600", "Silkeborg", "SILKEBORG"], ["8000", "Aarhus C", "AARHUS"], [null, null, "QAASUITSUP"]].map(([postnr, bynavn, kommune]) => ({postnr, bynavn, kommune}));
      const {ialt, ud} = soeg(kilde, u.searchParams); return sv(r, 200, ud, {"content-range":`0-${Math.max(0, ud.length - 1)}/${ialt}`});
    }
    if (navn === "regnskab_historik") return sv(r, 200, [{cvr:90000002, valuta:null, til:"2025-12-31", aar:[["2024-12-31", 12, 525, 612, 3679, 2514, 0]]}, {cvr:90000005, valuta:null, til:"2025-12-31", aar:[["2024-12-31", 12, 310, 1000, 4000, 1500, 0]]}].filter(x => (u.searchParams.get("cvr") || "").includes(x.cvr)));
    if (navn === "rpc/forslag") return sv(r, 200, []); if (navn === "rpc/regnskab_status") return sv(r, 200, {status:"intet", daekket_fra:"2024-01-01"});
    if (navn === "rpc/tael_fejl"){ (d.fejlTalt ??= []).push({...krop(), hoveder:Object.keys(q.headers())}); return r.fulfill({status:204, headers:H}); }
    if (navn === "rpc/tael_side"){ (d.talt ??= []).push({...krop(), hoveder:Object.keys(q.headers())}); return r.fulfill({status:204, headers:H}); }
    // Herfra er det brugerens egne data. Uden login er der intet at hente
    if (!bruger.startsWith("PROEVE")) return sv(r, 401, {message:"ingen adgang"});
    if (m !== "GET") d.skrevet.push([m, navn, krop()]);
    if (navn === "radar_poster"){ if (d.udenPoster) return sv(r, 404, {code:"PGRST205"}); return sv(r, 200, POSTER.filter(x => (u.searchParams.get("cvr_nummer") || "").includes(x.cvr_nummer))); }
    if (navn === "muligheder"){
      const {ud} = soeg(MULIG, u.searchParams), fra = Number(u.searchParams.get("offset") || 0); return d.langsom && d.langsom-- > 0 ? sv(r, 504, {}) : sv(r, 200, ud.slice(0, Number(u.searchParams.get("limit") || 1000)));
    }
    if (navn === "graenser"){
      if (d.udenGraenser) return sv(r, 404, {code:"PGRST205"}); d.graenser ??= [];
      if (m === "POST"){ const g = {id:d.id++, liste:null, ...krop()}; if (d.graenser.some(x => x.felt === g.felt && x.retning === g.retning && x.tal === g.tal && x.liste === g.liste)) return sv(r, 409, {code:"23505"}); d.graenser.push(g); return sv(r, 201, [g]); }
      if (m === "DELETE"){ d.graenser = d.graenser.filter(g => "eq." + g.id !== u.searchParams.get("id")); return sv(r, 200, []); }
      return sv(r, 200, d.graenser);
    }
    if (navn === "marketing_indhold" || navn === "marketing_observation"){ const x = d[navn === "marketing_indhold" ? "indhold" : "obs"]; return x ? sv(r, 200, x) : sv(r, 404, {code:"PGRST205"}); }
    if (navn === "rpc/marketing_brugere") return d.brugere ? sv(r, 200, d.brugere) : sv(r, 404, {code:"PGRST202"});
    if (navn === "rpc/indhold_beslut"){ const k = krop(), x = d.indhold.find(y => y.id === k.p_id); return x.aftryk === k.p_aftryk && !d.nejTak ? sv(r, 200, k.p_status) : sv(r, 409, {code:"40001"}); }
    if (navn === "rpc/observation_gem"){ const k = krop(); d.obs.unshift({id:99, dato:dag(0), slags:k.p_slags, emne:k.p_emne, kilde:k.p_kilde, tekst:k.p_tekst, data:k.p_data}); return sv(r, 200, 99); }
    if (navn === "rpc/forslag_klaret") return r.fulfill({status:204, headers:H});
    if (navn === "rpc/besoeg_tal") return d.besoeg ? sv(r, 200, d.besoeg) : sv(r, 404, {code:"PGRST202"});
    if (navn === "rpc/fejl_tal") return d.fejlTal ? sv(r, 200, d.fejlTal) : sv(r, 404, {code:"PGRST202"});
    if (navn === "rpc/drift_minutter") return d.minutter ? sv(r, 200, d.minutter) : sv(r, 404, {code:"PGRST202"});
    if (navn === "rpc/drift_tal") return d.drift ? sv(r, 200, d.drift) : sv(r, 404, {code:"PGRST202"});
    if (navn === "marketing_rapport") return sv(r, 200, d.rapport || []);   // databasen svarer med ingenting til alle andre end ejeren
    if (navn === "nyheder") return sv(r, 200, d.nyheder || []);
    if (navn === "profiler" && (m === "POST" ? "opstart" in krop() : /opstart/.test(u.search))){   // d.opstart er undefined, til kolonnen findes
      if (d.opstart === undefined) return sv(r, 400, {code:"42703"}); if (m === "POST"){ d.opstart = krop().opstart; return r.fulfill({status:201, headers:H}); }
      return sv(r, 200, [{opstart:d.opstart}]);
    }
    if (navn === "profiler") return sv(r, m === "POST" ? 201 : 200, m === "POST" ? [krop()] : []);
    if (navn === "kunder"){
      if (m === "POST"){ const nye = [krop()].flat().map(k => ({id:d.id++, aarsag:null, opfoelg:null, lister:[], ...k, oprettet:new Date().toISOString()})); d.kunder.push(...nye); return sv(r, 201, nye); }
      if (m === "PATCH"){ d.kunder.filter(k => "eq." + k.id === u.searchParams.get("id")).forEach(k => Object.assign(k, krop())); return sv(r, 200, []); }
      if (m === "DELETE"){ d.kunder = d.kunder.filter(k => "eq." + k.id !== u.searchParams.get("id")); return sv(r, 200, []); }
      const cvr = u.searchParams.get("cvr"); return sv(r, 200, d.kunder.filter(k => !cvr || "eq." + k.cvr === cvr).map(k => ({...k, kunde_noter:d.noter.filter(n => n.kunde_id === k.id).reverse()})));
    }
    if (navn === "kunde_noter"){
      if (m === "POST"){ const n = {id:d.id++, type:null, ...krop(), oprettet:new Date().toISOString()}; d.noter.push(n); return sv(r, 201, [n]); }
      if (m === "PATCH"){ const l = d.noter.filter(n => "eq." + n.id === u.searchParams.get("id")); for (const n of l) Object.assign(n, krop()); return sv(r, 200, l); }
      if (m === "DELETE"){ d.noter = d.noter.filter(n => "eq." + n.id !== u.searchParams.get("id")); return sv(r, 200, []); }
      return sv(r, 200, d.noter);
    }
    return sv(r, 200, []);
  });
  d.gaa = async h => { await p.goto("about:blank"); await p.goto(U + h); };
  d.tekst = async s => (await p.innerText(s)).replace(/\s+/g, " ").trim();
  d.bred = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  return d;
}
module.exports = {poster, browser, aabn, FIRMAER, REGNSKAB, ROD, dag};
