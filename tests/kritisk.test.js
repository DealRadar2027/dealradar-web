// De kritiske tests. De kører automatisk, før en ny udgave kommer på hjemmesiden. Fejler én, bliver den gamle udgave liggende.
// Kør selv: node --test tests/kritisk.test.js
const {test, before, after} = require("node:test"), ok = require("node:assert/strict"), fs = require("fs"), path = require("path");
const {browser, aabn, ROD, poster, FIRMAER, dag} = require("./hjaelp.js");
let b; before(async () => { b = await browser(); }); after(() => b.close());
// Åbner siden, kører testen og lukker igen. Ingen test må give JavaScript-fejl eller kontakte andre servere
const T = (navn, valg, f) => test(navn, {timeout:60000}, async () => { const d = await aabn(b, valg); try { await f(d); ok.deepEqual(d.fejl, [], "JavaScript-fejl på siden"); ok.deepEqual(d.csp, [], "Siden overtræder sine egne regler (CSP)"); ok.deepEqual(d.udenfor, [], "Siden kontaktede en fremmed server"); } finally { await d.c.close(); } });
const soeg = async d => { await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); await d.p.evaluate(() => document.querySelectorAll("details.kravboks").forEach(x => x.open = true)); };
const krav = async (d, felt, v) => { await d.p.fill(felt, v); const n = d.kald.length; await d.p.press(felt, "Enter"); await d.p.waitForFunction(() => !/Henter/.test(document.querySelector("#info").textContent)); await d.p.waitForTimeout(400); return d.kald.slice(n).filter(x => x.includes("/radar_alle?")); };

for (const [bredde, tema] of [[320, "lys"], [390, "moerk"], [768, "lys"], [1300, "lys"], [1300, "moerk"]])
  T(`Forsiden, søgesiden og en virksomhed passer i bredden: ${bredde} ${tema}`, {bredde, tema}, async d => {
    await d.gaa(""); await d.p.waitForSelector("#tListe a"); ok.match(await d.tekst("#tListe"), /Prøve Tømrer ApS/); ok.ok(await d.bred() <= 0, "forsiden er for bred");
    await soeg(d); ok.ok(await d.bred() <= 0, "søgesiden er for bred");
    await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); ok.ok(await d.bred() <= 0, "virksomhedens side er for bred");
    for (const f of ["regnskab", "ejere", "noter"]){ await d.p.click("#pf-" + f); await d.p.waitForTimeout(200); ok.ok(await d.bred() <= 0, f + " er for bred"); }
  });

T("Alle sider kan åbnes uden fejl", {}, async d => {
  for (const h of ["", "#lister", "#top/toemrere/dk/res", "#soeg", "#mod/90000001/90000002", "#koncern/90000001", "#om-watchlist", "#daekning", "#puls", "#puls/k-SILKEBORG", "#branche", "#branche/433200", "#branche/999999", "#moede/90000001", "#lignende/90000001", "#lignende/90000004", "#menu", "#raadgiver", "#90000001", "#99999999"]){
    await d.gaa(h); await d.p.waitForTimeout(700); ok.ok((await d.p.evaluate(() => document.body.innerText.length)) > 60, "tom side: " + h);
    // Kører koden slet ikke, melder browseren ikke altid en fejl. Derfor skal hver side også være tegnet af den
    const r = {"#90000001":/Prøve Tømrer ApS/, "#mod/90000001/90000002":/Prøve Tømrer ApS/, "#soeg":/Viser \d/}[h]; if (r) ok.match(await d.p.evaluate(() => document.body.innerText), r, "koden har ikke tegnet " + h); }
});

T("Søgning: krav bliver sendt rigtigt og giver de rigtige virksomheder", {}, async d => {
  await soeg(d); const k = await krav(d, "#minEbit", "3000"); ok.ok(k.some(x => x.includes("ebit=gte.3000")), "EBIT-kravet blev ikke sendt");
  ok.equal(await d.p.locator("#rows tr").count(), 1); ok.match(await d.tekst("#rows"), /Prøve Tømrer ApS/);
  await d.p.click("#nulstil"); await d.p.waitForTimeout(600); ok.equal(await d.p.inputValue("#minEbit"), ""); ok.ok(await d.p.locator("#rows tr").count() > 5);
  await krav(d, "#sted", "Aarhus"); ok.equal(await d.p.locator("#rows tr").count(), 1); ok.match(await d.tekst("#rows"), /Prøve Maler ApS/);
});

T("Forsikring og pension: ingen sammenligning på soliditet, og teksten siger ikke bank", {}, async d => {
  FIRMAER.push({...FIRMAER[0], cvr_nummer:90000011, navn:"Prøve Forsikring A/S", branchekode:"651200", branche:"Anden forsikring", form:"Aktieselskab", brutto:null, brutto_forrige:null, vaekst:null, balance:90000, soliditet:3.3, bank:[]});
  try{
    await d.p.goto(d.U + "#90000011"); await d.p.waitForTimeout(1500); const t = await d.p.locator("body").innerText();
    ok.match(t, /Prøve Forsikring A\/S/); ok.match(t, /sat af til kunde/); ok.doesNotMatch(t, /hos banker|Likviditetsgrad|Overskudsgrad/);
  } finally { FIRMAER.pop(); }
});
T("Bank: listen og forklaringen", {}, async d => {
  await soeg(d); ok.equal(await d.p.isVisible("#bankNote"), false); await d.p.selectOption("#bank", "Jyske Bank"); await d.p.waitForTimeout(900);
  ok.equal(await d.p.isVisible("#bankNote"), true); ok.equal(await d.tekst("#bankPct"), "20", "andelen skal følge de tal, der bliver talt op om natten"); ok.equal(await d.p.locator("#rows tr").count(), 1);
  await d.p.click("#nulstil"); await d.p.waitForTimeout(500); ok.equal(await d.p.isVisible("#bankNote"), false);
});

T("Tal: t.DKK, faktisk nul og manglende tal bliver ikke blandet sammen", {}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); ok.match(await d.tekst("#ovs"), /2\.500 t\.DKK/);
  await d.gaa("#90000003"); await d.p.waitForSelector("#ovs"); ok.match(await d.tekst("#ovs .stort"), /^0 t\.DKK/);
  await d.gaa("#90000004"); await d.p.waitForSelector("#ovs"); const t = await d.tekst("#ovs"); ok.match(t, /Ikke oplyst/); ok.doesNotMatch(t, /(^|\s)0 t\.DKK/);
  await d.gaa("#90000008"); await d.p.waitForSelector("#ovs"); const s = await d.tekst("#fi"); ok.match(s, /Skjult/); ok.doesNotMatch(s, /66\.666|77\.777|88\.888|99\.999/, "tal, vi ikke tror på, bliver vist");
});

T("Marketingkompasset: kun for ejeren, og et tal, der mangler, bliver aldrig til nul", {inde:true}, async d => {
  await d.gaa("#watchlist/konto"); await d.p.waitForTimeout(400); ok.equal(await d.p.locator("#mkVej").isVisible(), false, "andre brugere ser ikke linket");
  await d.gaa("#marketing"); await d.p.waitForFunction(() => /ingen rapport/.test(document.querySelector("#marketing").textContent));
  const k = (sendt, x = {}) => ({forbundet:true, sendt, i_koe:5, fejlet:0, engagement:null, ...x});
  const data = (sendt, x) => ({google:{dato:dag(-3), kilde:"Aflæst", indekseret:11100, ikke_indekseret:910, visninger:null, klik:null}, sider:{slags:{ordbog:{sider:37, google:37, kb:3.1}}}, fejl_paa_siden:[], buffer:{kanaler:{facebook:k(sendt), linkedin:k(0, {forbundet:false, engagement:0})}, fejl:[], bedste:[{kanal:"facebook", dag:dag(-2), tekst:"<img src=x onerror=window.HUL=1>", engagement:7}]}, besoeg:null, andre:[{navn:"X", titel:"T", aendret:["titel"]}, {navn:"Y", fejl:"nede"}], mangler:{}, forslag:["Gør dette"], ...x});
  d.rapport = [{dato:dag(0), data:data(9)}, {dato:dag(-28), data:data(4)}];
  await d.gaa("#"); await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); const t = (await d.p.locator("#marketing").innerText()).replace(/\s+/g, " ");
  ok.match(t, /Ikke tilgængeligt visninger/i); ok.match(t, /Facebook 9 \(4\) 5 0 Ikke målt/); ok.match(t, /LinkedIn \(ikke forbundet\) 0 \(0\) 5 0 0/); ok.match(t, /Tallene kunne ikke hentes/); ok.match(t, /Y: Kunne ikke læses/); ok.match(t, /Gør dette/);
  ok.equal(await d.p.evaluate(() => window.HUL), undefined); ok.equal(await d.p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  d.rapport = [{dato:dag(0), data:data(9, {buffer:null, sider:null, fejl_paa_siden:null, mangler:{buffer:"x", sider:"y"}})}];
  await d.gaa("#watchlist/konto"); await d.p.waitForSelector("#mkVej:not([hidden])"); await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); ok.match(await d.p.locator("#marketing").innerText(), /Kilden kunne ikke læses/);
});

const HUL = "<img src=x onerror=window.HUL=1>";
const mkKladde = (x = {}) => ({id:"artikel-proeve-2027-01-01", slags:"artikel", emne:"proeve", titel:"Prøveartikel " + HUL, status:"kladde", plan:null, aftryk:"a".repeat(16), lavet:dag(0), data:{ind:"64,3 % har overskud " + HUL, seo:"Seo", meta:"Meta", kilde:"Kilde: Prøve.", metode:["Metode " + HUL], graenser:["Grænse"], kontrol:{tal:17, dag:dag(0)},
  dele:[{h:"Graf", graf:{enhed:"%", dec:1, p:[["Små", 64.3], ["Store", 80]]}}, {h:"Tabel", tabel:{hoved:["Selskab", "Tal"], r:[[{t:"Prøve " + HUL, u:"/virksomhed/90000001"}, "1.234"]]}}]}, ...x});
const mkOpslagK = (x = {}) => ({...mkKladde(), id:"opslag-proeve-2027-01-01", slags:"opslag", titel:"Prøveopslag", data:{tid:"12:15", billede:{note:"Note.", kilde:"Kilde: CVR", raekker:[["Små", 64.3, "64,3 %"]]}, tekster:{facebook:"Hej " + HUL, linkedin:"L", instagram:"I"}}, ...x});
const mkRap = (x = {}) => [{dato:dag(0), data:{google:null, sider:null, fejl_paa_siden:[], buffer:{kanaler:{facebook:{forbundet:true, sendt:3, i_koe:1, fejlet:0, engagement:0}}, fejl:[], bedste:[], kommer:[[dag(2) + "T06:30Z", "facebook", "Dagens " + HUL], [dag(2) + "T06:30Z", "linkedin", "Anden tekst"]]}, andre:[], mangler:{}, forslag:["Gammelt"],
  forbedringer:[{id:"ctr-x", hvad:"Skriv en ny titel " + HUL, set:"Vist 200 gange.", hvorfor:"Fordi.", effekt:3, arbejde:1, point:3, klar:"", hvem:"claude"}], mail:{emne:"Ugens rapport", tekst:"Google\n- Klik: 3"}, soeg:null, fart:null, omtale:null, ...x}}];

T("Marketingkompasset: du godkender præcis det, du har læst, og siden godkender aldrig selv", {inde:true, bredde:390}, async d => {
  d.rapport = mkRap(); d.indhold = [mkKladde(), mkOpslagK()]; d.obs = []; d.brugere = {ialt:4, ikke_bekraeftet:1, nye:[1, 2, 3], nye_foer:[0, 1, 0], aktive:[2, 3, 4], igen:[1, 1, 2], foelger:2};
  await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkk"); let t = await d.tekst("#marketing");
  ok.match(t, /2 nye brugere Perioden før: 1/i); ok.match(t, /4 brugere i alt/i); ok.match(t, /Ikke tilgængeligt sidevisninger/i); ok.match(t, /Ikke tilgængeligt klik fra Google/i); ok.match(t, /3 opslag sendt/i); ok.match(t, /Facebook, LinkedIn Planlagt/);
  await d.p.click('#marketing [data-per="7"]'); t = await d.tekst("#marketing"); ok.match(t, /1 nye brugere Perioden før: 0/i); ok.match(t, /Ikke tilgængeligt opslag sendt/i);
  ok.equal(d.skrevet.filter(x => /beslut|gem|klaret/.test(x[1])).length, 0, "intet må ske uden et tryk");
  const A = d.p.locator('.mkk[data-id^="artikel"]'), O = d.p.locator('.mkk[data-id^="opslag"]');
  await A.locator("summary").click(); ok.match(await A.innerText(), /17 tal er regnet ud to gange med samme svar/); ok.match(await A.innerText(), /64,3 %/); if (process.env.BILLEDE) await d.p.locator("#marketing").screenshot({path:`${process.env.BILLEDE}/mk.png`});
  ok.ok(await d.bred() <= 0, "for bred"); ok.equal(await d.p.evaluate(() => window.HUL), undefined);
  await O.locator("summary").click(); await O.locator("input[type=date]").fill(dag(0)); await O.locator('[data-til="godkendt"]').click(); ok.match(await O.innerText(), /Vælg en dag fra i morgen/); ok.equal(d.skrevet.filter(x => /beslut/.test(x[1])).length, 0);
  await O.locator("input[type=date]").fill(dag(5)); await O.locator('[data-til="godkendt"]').click(); await d.p.waitForSelector('.mkrk[data-id^="opslag"]');
  ok.deepEqual(d.skrevet.at(-1)[2], {p_id:"opslag-proeve-2027-01-01", p_status:"godkendt", p_aftryk:"a".repeat(16), p_plan:dag(5)}); ok.match(await d.tekst("#marketing"), /Alle tre Godkendt/); ok.match(await d.tekst("#marketing"), /Afsendelsen af de her opslag er slået fra/);
  d.nejTak = true; await A.locator('[data-til="godkendt"]').click(); await d.p.waitForFunction(() => /blev ikke gemt/.test(document.querySelector('.mkk[data-id^="artikel"]').textContent)); ok.match(await A.locator("summary").innerText(), /Kladde/);
  await d.p.click('[data-svar="gjort"]'); await d.p.waitForFunction(() => !document.querySelector("[data-svar]")); ok.deepEqual(d.skrevet.at(-1)[2], {p_forslag:"ctr-x", p_svar:"gjort"});
});

T("Marketingkompasset: godkend alle spørger først, giver hvert opslag sin egen dag og stopper ved en fejl", {inde:true, bredde:390}, async d => {
  d.rapport = mkRap({google:{dato:dag(0), kilde:"Aflæst", indekseret:1, ikke_indekseret:1, visninger:1510, klik:18, soeg:{fra:"2026-12-26", til:"2026-12-30", aflaest:"2027-01-01", placering:16, soegninger:320}}}); d.obs = [];
  d.indhold = [mkOpslagK({id:"o1", aftryk:"b".repeat(16)}), mkKladde({id:"a1"}), mkOpslagK({id:"o2", status:"venter"}), mkKladde({id:"a2", status:"ide"}), mkOpslagK({id:"o3", status:"godkendt", plan:dag(3)})];
  await d.gaa("#watchlist/konto"); await d.p.waitForSelector("#mkVej:not([hidden])"); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/vej.png`}); ok.ok((await d.p.locator("#mkVej a").boundingBox()).height >= 56, "knappen skal ligne en knap");
  await d.p.click("#mkVej a"); await d.p.waitForSelector("#mkAlle"); let t = await d.tekst("#marketing"); ok.match(t, /18 klik fra Google 26\.12\.2026 til 30\.12\.2026, aflæst i hånden/i); ok.match(t, /1\.510 visninger i Google/i);
  await d.p.click("#mkAlle"); t = await d.tekst("#mkAlleJa"); ok.match(t, /1 artikel og 2 opslag/); ok.equal(d.skrevet.filter(x => /beslut/.test(x[1])).length, 0, "først efter ja"); if (process.env.BILLEDE) await d.p.locator("#mk-3").screenshot({path:`${process.env.BILLEDE}/alle.png`});
  await d.p.click("#mkAlleNej"); ok.equal(await d.p.locator("#mkAlleJa").isVisible(), false); d.nejTak = true; await d.p.click("#mkAlle"); await d.p.click("#mkAlleGo"); await d.p.waitForFunction(() => /0 af 3 er godkendt/.test(document.querySelector("#mkAlleS")?.textContent)); ok.equal(d.skrevet.filter(x => /beslut/.test(x[1])).length, 1, "stopper ved første fejl");
  d.nejTak = false; d.skrevet.length = 0; await d.p.click("#mkAlle"); await d.p.click("#mkAlleGo"); await d.p.waitForFunction(() => /3 er godkendt/.test(document.querySelector("#marketing").textContent));
  ok.deepEqual(d.skrevet.filter(x => /beslut/.test(x[1])).map(x => [x[2].p_id, x[2].p_plan, x[2].p_aftryk[0]]), [["a1", null, "a"], ["o1", dag(4), "b"], ["o2", dag(6), "a"]]); ok.equal(d.indhold.find(x => x.id === "a2").status, "ide"); ok.ok(await d.bred() <= 0);
});

T("Marketingkompasset: dine egne prøver, de andre og filen fra Google", {inde:true, bredde:320}, async d => {
  d.rapport = mkRap(); d.indhold = []; d.obs = [{id:1, dato:dag(-1), slags:"konkurrent", emne:"X " + HUL, kilde:"javascript:alert(1)", tekst:"", data:{hvad:"Beløbene er ændret.", foer:[100], nu:[200], slags:"mulighed", hvorfor:"H.", laere:"L.", goer:"G.", effekt:"lille"}}];
  await d.gaa("#marketing"); await d.p.waitForSelector("#mkAi"); const t = await d.tekst("#marketing");
  ok.match(t, /Før: 100 Nu: 200 Mulighed/); ok.equal(await d.p.locator('#marketing a[href^="javascript"]').count(), 0); ok.match(t, /Ikke prøvet/); ok.match(t, /Omtale Ikke tilgængeligt/); ok.match(t, /Mail er slået fra/); ok.ok(await d.bred() <= 0);
  await d.p.locator(".mkpr").nth(6).click(); ok.deepEqual(await d.p.evaluate(() => [document.activeElement.name, document.querySelector("#mkAi").a.value, document.querySelector("#mkAi").q.value]), ["n", "Gemini", "Hvordan undersøger jeg en dansk virksomheds økonomi?"]); await d.p.locator(".mkpr").nth(0).click();
  await d.p.click("#mkAi .btn"); ok.match(await d.tekst("#mkAi"), /Vælg, om vi blev nævnt/); await d.p.selectOption('#mkAi [name=n]', "0"); await d.p.click("#mkAi .btn"); await d.p.waitForFunction(() => /Ikke nævnt/.test(document.querySelector("#marketing .dkt td")?.closest("section") ? document.querySelector("#marketing").textContent : ""));
  ok.deepEqual(d.skrevet.filter(x => /observation/.test(x[1])).at(-1)[2].p_data, {tjeneste:"ChatGPT", naevnt:false, andre:""});
  await d.p.setInputFiles("#mkGfil", {name:"a.xlsx", mimeType:"application/octet-stream", buffer:Buffer.from("PK nej")}); await d.p.waitForFunction(() => /blev ikke gemt/.test(document.querySelector("#mkGsvar").textContent));
  const C = (v, i, r) => typeof v === "number" ? `<c r="${"ABCDE"[i]}${r}" t="n"><v>${v}</v></c>` : `<c r="${"ABCDE"[i]}${r}" t="s"><v>${S.indexOf(v) < 0 ? S.push(v) - 1 : S.indexOf(v)}</v></c>`, S = [], ark = l => `<sheetData>${l.map((x, i) => `<row r="${i + 1}">${x.map((v, j) => C(v, j, i + 1)).join("")}</row>`).join("")}</sheetData>`;
  const h = x => [x, "Klik", "Eksponeringer", "CTR", "Placering"], filer = {"xl/worksheets/sheet1.xml":ark([h("Dato"), ["2026-12-30", 2, 100, .02, 10], ["2026-12-31", 1, 300, .01, 20]]), "xl/worksheets/sheet2.xml":ark([h("Mest anvendte forespørgsler"), ["a & b", 1, 30, .1, 8.25]]).replace("&", "&amp;"), "xl/worksheets/sheet3.xml":ark([h("Mest populære sider"), ["https://regnskabskompasset.dk/ordbog/ebit", 1, 50, .1, 9]])};
  filer["xl/sharedStrings.xml"] = `<sst>${S.map(x => `<si><t>${x.replace("&", "&amp;")}</t></si>`).join("")}</sst>`;
  const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; }, u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }; let krop = Buffer.alloc(0), reg = Buffer.alloc(0);
  for (const [n, x] of Object.entries(filer)){ const b = Buffer.from(x), N = Buffer.from(n), o = krop.length, f = Buffer.concat([u16(0), u16(0), u16(0), u16(0), u32(0), u32(b.length), u32(b.length), u16(N.length), u16(0)]); krop = Buffer.concat([krop, u32(0x04034b50), u16(20), f, N, b]); reg = Buffer.concat([reg, u32(0x02014b50), u16(20), u16(20), f, u16(0), u16(0), u16(0), u32(0), u32(o), N]); }
  await d.p.setInputFiles("#mkGfil", {name:"a.xlsx", mimeType:"application/octet-stream", buffer:Buffer.concat([krop, reg, u32(0x06054b50), u16(0), u16(0), u16(4), u16(4), u32(reg.length), u32(krop.length), u16(0)])}); await d.p.waitForFunction(() => /Filen er gemt/.test(document.querySelector("#mkGsvar").textContent));
  const g = d.skrevet.at(-1)[2]; ok.equal(g.p_slags, "google"); ok.deepEqual([g.p_data.fra, g.p_data.til, g.p_data.klik, g.p_data.visninger, g.p_data.placering, g.p_data.soegeord, g.p_data.sider[0][0]], ["2026-12-30", "2026-12-31", 3, 400, 17.5, [["a & b", 1, 30, 8.3]], "https://regnskabskompasset.dk/ordbog/ebit"]);
  ok.match(await d.tekst("#marketing"), /a & b 30 1 8,3/); ok.match(await d.tekst("#marketing"), /3 klik fra Google Kun talt siden 30\.12\.2026/i); ok.equal(await d.p.evaluate(() => window.HUL), undefined); ok.ok(await d.bred() <= 0);
});

T("Drift: siden siger til, når noget er forsinket eller mangler", {inde:true, bredde:320}, async d => {
  d.rapport = [{dato:dag(0), data:{google:null, sider:null, fejl_paa_siden:[], buffer:null, andre:[], mangler:{}, forslag:[]}}]; const nu = Date.now(), t = h => new Date(nu - h * 36e5).toISOString();
  d.drift = {nu:t(0), plads_mb:985, kilder:{regnskaber:t(12), historik:t(9000)}, filer:{"daekning.json":t(9), "puls.json":t(50), "sider.json":t(9), "rapportpdf.json":t(2)}, pdf:{antal:300, mb:900}, marketing:dag(-3), regnskaber:{}, laest:{ialt:1000, fejl:3, sidst:t(9)}, versioner:{3:900, 7:97}};
  await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); const x = await d.tekst("#marketing");
  ok.match(x, /2 ting er forsinket eller mangler/); ok.match(x, /Nye regnskaber .{5,30} I orden/); ok.match(x, /Erhvervspulsen .{5,30} Forsinket/); ok.match(x, /Historier til artikler og opslag Ukendt Mangler/, "et tidspunkt, der mangler, må ikke være i orden");
  ok.match(x, /985 af 8\.000 MB \(12 %\)/); ok.match(x, /9,7 % er læst med den nyeste læser/i); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#marketing").screenshot({path:`${process.env.BILLEDE}/dr.png`});
});

T("Drift: minutter i GitHub, og et arkiv uden måling bliver ikke til nul", {inde:true, bredde:320}, async d => {
  d.rapport = [{dato:dag(0), data:{google:null, sider:null, fejl_paa_siden:[], buffer:null, andre:[], mangler:{}, forslag:[]}}]; d.drift = {nu:new Date().toISOString(), kilder:{}, filer:{}};
  const se = async () => { await d.gaa("#"); await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); return d.tekst("#marketing"); };
  ok.match(await se(), /Minutter i GitHub Ikke tilgængeligt/i);
  d.minutter = [{arkiv:"a", maaned:"2027-01-01", minutter:1100, faste:1000, navne:{"Nat <b>":[1000, 100]}, samlet:{brugt:1560, loft:2000, skoen:2100, mangler:["hemmeligt-navn"]}}, {arkiv:"b", maaned:"2027-01-01", minutter:460, faste:400, navne:{"Regnskaber":[400, 60]}}, {arkiv:"b", maaned:"2026-12-01", minutter:9, faste:9, navne:{"Gammel":[9, 0]}}];
  const t = await se(); ok.match(t, /januar 2027 har vi brugt 1\.560 af 2\.000 gratis minutter \(78 %\)\. Vi er over 75 %\. Skøn for hele måneden: 2\.100\. Det er for mange/); ok.match(t, /Ikke målt: ét arkiv/); ok.match(t, /Nat <b> 1\.000 100 Regnskaber 400 60/); ok.doesNotMatch(t, /Gammel|hemmeligt-navn/); ok.ok(await d.bred() <= 0);
});

T("Sidevisninger: panelet viser tallene, og dage uden måling bliver ikke til nul", {inde:true}, async d => {
  d.rapport = [{dato:dag(0), data:{google:null, sider:null, fejl_paa_siden:[], buffer:null, andre:[], mangler:{}, forslag:[]}}]; const g = Object.fromEntries([["google", 7], ["linkedin", 2]]);
  d.besoeg = {fra:dag(-9), dage:[[dag(-9), 4], [dag(-1), 5]], uger:[[dag(-9), 9]], maaneder:[[dag(-9), 9, g]], kilder:g, virksomheder:[["/virksomhed/90000001", 5, "<img src=x onerror=window.HUL=1>"]], steder:[["/kommune/aeroe", 3]], artikler:[["/ordbog/ebit", 1]], opslag:[[dag(-1), "linkedin", 2]]};
  await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkd"); const t = await d.tekst("#marketing");
  ok.match(t, /5 de sidste 7 dage/i); ok.match(t, /Ikke tilgængeligt de sidste 30 dage/i); ok.match(t, /Google 7 7/); ok.match(t, /Ærø kommune: 3/); ok.match(t, /LinkedIn 2/); ok.match(t, /ikke antal personer/); ok.equal(await d.p.evaluate(() => window.HUL), undefined); ok.ok(await d.bred() <= 0);
});

T("Første besøg: boksen forklarer hvorfor, og telefonen spørger først efter et ja", {bredde:390}, async d => {
  const side = async (svar, lov = "prompt") => {
    const p = await d.c.newPage(); await p.addInitScript(([svar, lov]) => {
      if (!sessionStorage.nyt){ sessionStorage.nyt = 1; localStorage.removeItem("hjem"); localStorage.removeItem("hjemAuto"); } else if (sessionStorage.husk) localStorage.hjemAuto = "1"; else localStorage.removeItem("hjemAuto");
      window.SPURGT = 0; Object.defineProperty(navigator, "permissions", {value:{query:async () => ({state:lov})}});
      Object.defineProperty(navigator, "geolocation", {value:{getCurrentPosition:(ja, nej) => { window.SPURGT++; typeof svar === "number" ? nej({code:svar}) : ja({coords:{latitude:svar[0], longitude:svar[1]}}); }}});
    }, [svar, lov]);
    await p.goto(d.U); await p.waitForTimeout(2200); return p;
  };
  const S = [56.17, 9.55]; let p = await side(S);
  ok.ok(await p.locator("#hilsen").isVisible()); ok.equal(await p.evaluate(() => window.SPURGT), 0, "browseren må ikke spørge af sig selv"); ok.match(await p.locator("#hilsen").innerText(), /nye regnskaber, toplister og virksomheder fra din egen kommune/i);
  ok.ok(await p.evaluate(() => { const r = document.getElementById("hilsen").getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && r.height < innerHeight * .6; }), "boksen må ikke fylde det hele");
  if (process.env.BILLEDE) await p.screenshot({path:`${process.env.BILLEDE}/hilsen.png`});
  await p.click("#hilsenJa"); await p.waitForTimeout(400); ok.equal(await p.locator("#hilsen").isVisible(), false); ok.equal(await p.evaluate(() => localStorage.hjem), "k-SILKEBORG"); ok.equal(await p.locator("#tSted").inputValue(), "k-SILKEBORG"); await p.close();
  p = await side(1); await p.click("#hilsenJa"); ok.match(await p.locator("#hilsenTekst").innerText(), /giver ikke lov/); await p.selectOption("#hilsenValg", "k-SILKEBORG"); ok.equal(await p.evaluate(() => localStorage.hjem), "k-SILKEBORG"); await p.close();
  p = await side(S); await p.click("#hilsenNej"); await p.evaluate(() => { sessionStorage.husk = 1; }); await p.reload(); await p.waitForTimeout(2200); ok.equal(await p.locator("#hilsen").isVisible(), false, "et nej bliver husket"); await p.close();
  p = await side(S, "granted"); ok.equal(await p.locator("#hilsen").isVisible(), false); ok.equal(await p.evaluate(() => localStorage.hjem), "k-SILKEBORG", "har browseren lov, finder vi kommunen selv"); await p.close();
  p = await side(1, "denied"); ok.ok(await p.locator("#hilsen").isVisible()); ok.equal(await p.locator("#hilsenJa").isVisible(), false); await p.close();
});

T("Tælleren kender Google og apps på Android", {}, async d => {
  for (const [fra, kilde] of [["https://www.google.dk/", "google"], ["android-app://com.google.android.googlequicksearchbox/", "google"], ["android-app://com.linkedin.android/", "linkedin"], ["https://google.com.snyd.dk/", "anden"], ["", "direkte"]]){
    const p = await d.c.newPage(); d.talt = []; await p.addInitScript(x => { window.PROEVE = 1; Object.defineProperty(document, "referrer", {get:() => x}); }, fra);
    await p.goto(d.U); await p.waitForTimeout(300); ok.equal(d.talt[0]?.p_kilde, kilde, fra); await p.close();
  }
});

T("Google-tal i Marketingkompasset: perioden står ved tallene", {inde:true, bredde:320}, async d => {
  d.rapport = [{dato:dag(0), data:{google:{dato:"2026-12-28", kilde:"Aflæst", indekseret:11100, ikke_indekseret:910, visninger:1510, klik:18, soeg:{fra:"2026-12-26", til:"2026-12-30", aflaest:"2027-01-01", placering:16, soegninger:320}}, sider:null, fejl_paa_siden:[], buffer:null, andre:[], mangler:{}, forslag:[]}}];
  await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); const t = await d.tekst("#marketing");
  ok.match(t, /1\.510 visninger 18 klik/i); ok.match(t, /er fra 26\.12\.2026 til 30\.12\.2026, aflæst den 01\.01\.2027\. Vi blev vist på 320 forskellige søgninger/); ok.ok(await d.bred() <= 0);
});

T("Tælleren sender kun side, kilde og opslagets dato, og aldrig personer eller søgeord", {}, async d => {
  await d.c.addInitScript(() => { window.PROEVE = 1; });
  await d.p.goto(d.U + "?utm_source=linkedin&utm_medium=social&utm_campaign=2027-02-01&utm_term=hemmelig#90000001"); await d.p.waitForSelector("#ovs"); await d.p.waitForTimeout(300);
  ok.equal(new URL(d.p.url()).search, "", "mærket skal væk fra adressen");
  for (const h of ["#soeg", "#koncern/90000001", "#watchlist/konto", "#moede/90000001", "#marketing", "#lister"]){ await d.p.evaluate(x => { location.hash = x; }, h); await d.p.waitForTimeout(250); }
  ok.deepEqual(d.talt.map(x => [x.p_side, x.p_kilde, x.p_opslag]), [["/virksomhed/90000001", "linkedin", "2027-02-01"], ["/soeg", "intern", ""], ["/toplister", "intern", ""]]);
  for (const x of d.talt){ ok.deepEqual(Object.keys(x).filter(k => k !== "hoveder").sort(), ["p_kilde", "p_opslag", "p_side"]); ok.ok(!x.hoveder.includes("referer") && !x.hoveder.includes("cookie") && !x.hoveder.includes("authorization")); }
  ok.deepEqual(await d.c.cookies(), []); ok.doesNotMatch(await d.p.evaluate(() => JSON.stringify({...localStorage, ...sessionStorage})), /2027-02-01|linkedin/);
});

T("Fejltælleren sender kun slags, sted i koden og slags side, og aldrig det, man søgte på", {}, async d => {
  await d.c.addInitScript(() => { window.PROEVE = 1; });
  await d.p.route("**/rest/v1/proeve_tabel**", r => r.fulfill({status:503, headers:{"access-control-allow-origin":"*"}, body:"Hans Prøve"}));
  await d.p.goto(d.U + "?utm_source=linkedin#90000001"); await d.p.waitForSelector("#ovs"); await d.p.waitForTimeout(200); ok.equal(d.fejlTalt, undefined, "uden fejl skal der ikke sendes noget");
  const base = await d.p.evaluate(() => SUPABASE_URL); ok.ok(base);
  // En lille fil på vores egen adresse, der går i stykker. Fejlens tekst har noget, der ikke må sendes
  await d.p.route("**/fejlproeve.js", r => r.fulfill({contentType:"text/javascript", body:"function proeveKnap(){\n  throw new TypeError('hemmelig Hans Prøve 90000001');\n}\nproeveKnap();"}));
  await d.p.evaluate(async b => {
    const s = document.createElement("script"); s.src = "/fejlproeve.js"; document.head.append(s); await new Promise(r => { s.onload = s.onerror = r; });
    await new Promise(r => setTimeout(r, 50)); await fetch(b + "/rest/v1/proeve_tabel?navn=eq.Hans%20Pr%C3%B8ve").catch(() => {});
  }, base); await d.p.waitForTimeout(300);
  const l = d.fejlTalt || []; ok.deepEqual(l.map(x => [x.p_slags, x.p_sted, x.p_side]).sort(), [["TypeError", "proeveKnap:2", "/virksomhed"], ["svar", "proeve_tabel.503", "/virksomhed"]], JSON.stringify(l));
  for (const x of l) ok.deepEqual(Object.keys(x).filter(k => k !== "hoveder").sort(), ["p_side", "p_slags", "p_sted"]); ok.doesNotMatch(JSON.stringify(l), /Hans|90000001|hemmelig|cookie|authorization|referer/i); d.fejl.length = 0;
});

T("Drift: fejl hos besøgende vises med antal, og ingen tal bliver ikke til nul fejl", {inde:true, bredde:320}, async d => {
  d.rapport = [{dato:dag(0), data:{google:null, sider:null, fejl_paa_siden:[], buffer:null, andre:[], mangler:{}, forslag:[]}}]; d.drift = {nu:new Date().toISOString(), kilder:{}, filer:{}};
  const se = async () => { await d.gaa("#"); await d.gaa("#marketing"); await d.p.waitForSelector("#marketing .mkb"); return d.tekst("#marketing"); };
  ok.match(await se(), /Fejl hos besøgende Ikke tilgængeligt/i); d.fejlTal = {antal:0, visninger:0, linjer:[]}; ok.match(await se(), /heller ikke talt visninger/); d.fejlTal = {antal:0, visninger:900, linjer:[]}; ok.match(await se(), /Ingen fejl på 14 dage/);
  d.fejlTal = {antal:1200, visninger:5000, linjer:[["svar", "radar_alle.500", "/soeg", 1100, "2027-01-02"], ["TypeError", "visVirksomhed:812", "/virksomhed", 100, "2027-01-01"]]};
  const t = await se(); ok.match(t, /1\.200 fejl på 14 dage og 5\.000 sidevisninger/); ok.match(t, /Databasen svarede ikke radar_alle\.500 soeg 1\.100 2\. jan/i); ok.ok(await d.bred() <= 0, "for bred");
});

T("Tælleren sender intet, når man har sagt nej tak i browseren", {}, async d => {
  await d.c.addInitScript(() => { window.PROEVE = 1; Object.defineProperty(navigator, "globalPrivacyControl", {value:true}); });
  await d.gaa(""); await d.p.waitForSelector("#tListe a"); await d.p.waitForTimeout(300); ok.equal(d.talt, undefined);
});

test("Google-siderne: en hel bygning med opdigtede tal, noindex, sitemap og kontrol", () => {
  ok.match(require("child_process").execFileSync("python3", ["-B", path.join(__dirname, "sider_test.py")]).toString(), /alt i orden/);
});

test("Forsiden har én overskrift, og logoet læses som Regnskabskompasset", () => {
  const t = fs.readFileSync(path.join(ROD, "index.html"), "utf8"), h = [...t.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)];
  ok.deepEqual(h.map(x => x[1]), ["Find og forstå danske virksomhedsregnskaber"]);
  ok.equal(/id="logo".*?<\/a>/s.exec(t)[0].replace(/^[^>]*>|<[^>]*>/g, "").trim(), "Regnskabskompasset");
});

test("Google-siderne: ordbog, typiske tal, 550 dage og ingen personligt ejede på listen", () => {
  const ud = require("child_process").execFileSync("python3", ["-B", "-c", `
import sys, json; sys.path.insert(0, sys.argv[1]); import byg_sider as b, ordbog
f = lambda i, **x: {"cvr": 90000000 + i, "navn": f"Prøve {i} ApS", "resultat": i, "egenkapital": 50, "balance": 100, "soli": 50.0, "klasse": "B", "b": "vvs", "periode_slut": "2025-12-31", **x}
rk = [f(i) for i in range(1, 22)]; t = b.fakta_om(rk + [f(99, periode_slut="2020-12-31", resultat=-9999), f(98, klasse="IFRS", resultat=10**9)], "2025-06-30")
assert ">22" in t and "11&nbsp;t.DKK" in t and "50&nbsp;%" in t, t
assert b.fakta_om(rk[:19], "2025-06-30") == ""
liste = {"s": [[90000000 + i, f"Prøve {i}", "", 0] for i in range(8)], "o": {"dk": {"res": {"n": 8, "t": [[i, 100 - i] for i in range(8)]}}}}
t = b.top10(liste, "dk", {90000000 + i for i in range(1, 8)}); assert "Prøve 0<" not in t and "Prøve 1<" in t and t.count("<li>") == 7 and "De 7 øverste" in t
assert b.top10(liste, "k-FINDES IKKE", set()) == ""
sider = {}; b.ordbogen(lambda sti, tekst: sider.update({sti: tekst})); assert len(sider) == len(ordbog.ORD) + 1
import re
for sti, tekst in sider.items():
    for l in re.findall(r'href=(/ordbog[^ >]*)', tekst): assert l in sider, (sti, l)
    for l in re.findall(r'ld.json.>(.*?)</script>', tekst): json.loads(l)
    d = re.search('name=description content="([^"]*)"', tekst)[1]; assert 40 < len(d) < 165, (sti, len(d))
print("OK")`, ROD], {encoding:"utf8"}); ok.match(ud, /OK/);
});

T("Grænsen på 550 dage gælder signaler og beskeder, men aldrig søgningen", {}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); const slut = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const giver = s => d.p.evaluate(([r, p]) => signaler(r, p) !== null, [{cvr_nummer:90000001, periode_slut:s, reklamebeskyttet:false, tjek_tal:false}, {cvr_nummer:90000001, nye_poster:true, valuta:"DKK", periode_start:new Date(new Date(s) - 364 * 864e5).toISOString().slice(0, 10), periode_slut:s}]);
  ok.deepEqual([await giver(slut(550)), await giver(slut(551))], [true, false]);
  const f = FIRMAER.find(x => x.cvr_nummer === 90000001), foer = f.periode_slut; f.periode_slut = slut(900);
  try { await d.gaa("#90000003"); await d.gaa("#90000001"); await d.p.waitForSelector("#gammelt", {state:"attached"}); ok.ok(await d.p.locator("#pf-regnskab").count(), "det gamle regnskab kan stadig åbnes"); } finally { f.periode_slut = foer; }
  const kilde = require("fs").readFileSync(require("path").join(__dirname, "../index.html"), "utf8"); ok.ok(!/højst 2 år gammelt|sidste 2 år, og som/.test(kilde));
});

T("Et gammelt regnskab bliver vist med en tydelig besked", {}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); ok.equal(await d.p.locator("#gammelt").count(), 0, "et nyt regnskab må ikke få beskeden");
  const f = FIRMAER.find(x => x.cvr_nummer === 90000003), foer = f.periode_slut; f.periode_slut = "2023-12-31";
  try { await d.gaa("#90000003"); await d.p.waitForSelector("#gammelt", {state:"attached"}); ok.match(await d.p.locator("#gammelt").textContent(), /Tallene er fra 2023\./); } finally { f.periode_slut = foer; }
});

T("Et regnskab, der lige er kommet, kan åbnes, før tallene er i databasen", {}, async d => {
  const f = FIRMAER.find(x => x.cvr_nummer === 90000009), foer = f.periode_slut; d.live = ["90000004", "90000009"];
  await d.gaa("#90000004"); await d.p.waitForSelector("#tilLive"); ok.match(await d.tekst("#hvorfor"), /Regnskabet til .+ er her/); await d.p.waitForTimeout(500);
  ok.match(await d.tekst("#hvorfor"), /er her/, "svaret fra databasen må ikke skrive hen over"); await d.p.click("#tilLive"); ok.equal(await d.p.isVisible("#helregn .hrf"), true);
  f.periode_slut = "2020-12-31"; try { await d.gaa("#90000009"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#nyere"); ok.match(await d.tekst("#nyere"), /nyere regnskab/); ok.equal(await d.p.locator("#gammelt").count(), 0); } finally { f.periode_slut = foer; }
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#helregn .hrf"); ok.equal(await d.p.locator("#nyere").count(), 0);
});

T("Gemt regnskab, nyere rapport uden tal og usikker koncern bliver sagt tydeligt", {}, async d => {
  d.live = ["90000009"]; d.aendr = x => ({...x, gemtSiden:"2026-12-20T10:00:00Z", dok:[{slut:"2027-12-31", off:"2027-12-31T10:00:00", web:"http://regnskaber.virk.dk/1/a.xhtml"}, ...x.dok]});
  await d.gaa("#90000009"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#gemtSiden"); ok.match(await d.tekst("#gemtSiden"), /ikke få kontakt.*20\.12\.2026/); ok.match(await d.tekst("#nyere"), /nyere årsrapport.*kan ikke læse tallene/);
  d.aendr = x => ({...x, ifrs:true, koncernSikker:false, saet:{koncern:Object.values(x.saet)[0]}}); await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#helregn .hrf"); ok.match(await d.tekst("#helregn"), /siger ikke tydeligt, om tallene er for hele koncernen/); ok.equal(await d.p.locator("#gemtSiden").count(), 0);
});

T("Årsrapporter: hent en enkelt, og CVR kun som udvej", {bredde:390}, async d => {
  const L = '#helregn a[href*="datacvr.virk.dk"]', dok = (n, mb) => Array.from({length:n}, (_, i) => ({slut:`${2025 - i}-12-31`, off:`${2026 - i}-05-01T10:00:00`, start:null, pdf:i ? "http://regnskaber.virk.dk/1/a.pdf" : null, web:"http://regnskaber.virk.dk/1/a.xhtml", mb:i ? null : mb}));
  const aabn = async (mb, n = 3) => { d.aendr = x => ({...x, dok:dok(n, mb)}); await d.gaa("#soeg"); await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); };
  await aabn(null); await d.p.click('#helregn [data-d="dok"]'); ok.equal(await d.p.locator("#helregn [data-h]").count(), 3); ok.equal(await d.p.locator(L).count(), 0);
  await d.p.route(/regnskab\?dok=/, r => r.fulfill({status:200, contentType:"application/pdf", body:"%PDF", headers:{"access-control-allow-origin":"*"}}));
  const [f] = await Promise.all([d.p.waitForEvent("download"), d.p.click('#helregn [data-h="1"]')]); ok.match(f.suggestedFilename(), /90000001-aarsrapport-2024-12-31\.pdf$/);
  await d.p.waitForSelector("#rapTop [data-h]"); ok.equal(await d.p.locator("#rapTop [data-h]").count(), 2); const [f2] = await Promise.all([d.p.waitForEvent("download"), d.p.click('#rapTop [data-h="1"]')]); ok.match(f2.suggestedFilename(), /2024-12-31/);
  await d.p.click("#rapTop [data-alle]"); ok.equal(await d.p.getAttribute('#helregn [data-d="dok"]', "aria-selected") ?? await d.p.getAttribute('#helregn [data-d="dok"]', "aria-pressed"), "true");
  await aabn(80); await d.p.click('#helregn [data-d="dok"]'); ok.equal(await d.p.locator("#helregn [data-h]").count(), 2); ok.equal(await d.p.getAttribute(L, "href"), "https://datacvr.virk.dk/enhed/virksomhed/90000001"); ok.ok(await d.bred() <= 0, "for bred");
  await aabn(null, 0); await d.p.waitForSelector(L); ok.match(await d.tekst("#helregn"), /ikke fundet en årsrapport/);
});

T("Store årsrapporter: vores egen PDF bliver brugt, når den findes", {bredde:390}, async d => {
  const n = k => "x".repeat(20) + "abcdefghijklmno" + k; let liste = 0;
  await d.p.route(/toplister\/rapportpdf\.json/, r => { liste++; return r.fulfill({status:200, contentType:"application/json", headers:{"access-control-allow-origin":"*"}, body:JSON.stringify({d:{abcdefghijklmno0:16.7}})}); });
  await d.p.route(/public\/rapporter\/90000001\/abcdefghijklmno0\.pdf/, r => r.fulfill({status:200, contentType:"application/pdf", headers:{"access-control-allow-origin":"*"}, body:"%PDF"}));
  d.aendr = x => ({...x, dok:[0, 1].map(i => ({slut:`${2025 - i}-12-31`, off:`${2026 - i}-05-01T10:00:00`, start:null, pdf:null, web:`http://regnskaber.virk.dk/1/${n(i)}.xhtml`, mb:200}))});
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#rapTop [data-h]"); ok.equal(liste, 1);
  ok.match(await d.tekst("#rapTop"), /Hent 2025/); ok.doesNotMatch(await d.tekst("#rapTop"), /Hent 2024|stor fil/);
  const [f] = await Promise.all([d.p.waitForEvent("download"), d.p.click("#rapTop [data-h]")]); ok.match(f.suggestedFilename(), /2025-12-31\.pdf$/);
  await d.p.click("#rapTop [data-alle]"); ok.match(await d.tekst("#helregn"), /lavet om til PDF/); ok.match(await d.p.getAttribute('#helregn a[href*="/rapporter/"]', "href"), /abcdefghijklmno0\.pdf$/);
});

T("Regnskabets dele ligger nedad på telefonen, og ingen er gemt til højre", {bredde:390}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector(".hrf button");
  const k = await d.p.evaluate(() => [...document.querySelectorAll(".hrf button")].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), r.right <= innerWidth, r.top]; }));
  ok.ok(k.length > 3); ok.ok(k.every((x, i) => x[0] === k[0][0] && x[1] && (!i || x[2] > k[i - 1][2])));
});

T("Forsiden: Lokalt opgør ligger nederst, også i menuen", {bredde:390}, async d => {
  await d.gaa(""); await d.p.waitForSelector("#tListe a");
  ok.deepEqual(await d.p.evaluate(() => [document.querySelector("#kamp").previousElementSibling.id, document.querySelectorAll("#kamp ~ section").length, [...document.querySelectorAll("#skufHop button")].pop().dataset.hop]), ["forstaa", 0, "kamp"]);
});

T("Forsiden: søgeforslagene ligger over pilene", {bredde:390}, async d => {
  await d.gaa(""); await d.p.waitForSelector("#findq"); await d.p.click("#findq");
  const z = await d.p.evaluate(() => [getComputedStyle(document.querySelector(".hetekst")).zIndex, getComputedStyle(document.querySelector(".skpil")).zIndex].map(Number)); ok.ok(z[0] > z[1], String(z));
});

T("Store rapporter på telefonen: billeder bliver fjernet, mens filen hentes, og resten er urørt", {bredde:390}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs");
  const svar = await d.p.evaluate(async () => {
    const HR_TOMT = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", png = n => "data:image/png;base64," + "iVBORw0KGgo+/A=".repeat(Math.ceil(n / 15)), font = "data:application/x-font-ttf;base64," + "AAEA".repeat(30000), lille = png(3000);
    const a = `<p>Årets resultat æøå</p><img src="`, b = `"/><style>@font-face{src:url(${font})}</style><img src='${lille}'/><i style="background:url(`, c = `)">Slut 1.234</i>`, ind = a + png(200000) + b + png(90000) + c, ud = [];
    for (const klump of [7, 1000, 65536, 1e7]){
      const byte = new TextEncoder().encode(klump === 7 ? ind.slice(0, 400) + ind.slice(-300) : ind); let i = 0;
      const x = await hrUdenBilleder(new Response(new ReadableStream({pull(s){ if (i >= byte.length) return s.close(); s.enqueue(byte.slice(i, i += klump)); }})));
      ud.push(klump === 7 ? x.fjernet : [x.fjernet, x.tekst === a + HR_TOMT + b + HR_TOMT + c]);
    } return ud; });
  ok.deepEqual(svar, [0, [2, true], [2, true], [2, true]]);
});

T("Mærker: reklamebeskyttet og konkurs står tydeligt", {}, async d => {
  await d.gaa("#90000005"); await d.p.waitForSelector("#ovs"); ok.match(await d.tekst(".phoved"), /Reklamebeskyttet/);
  await d.gaa("#90000006"); await d.p.waitForSelector("#ovs"); ok.match(await d.tekst(".phoved"), /konkurs/i);
  await d.gaa(""); await d.p.waitForSelector("#tListe a"); ok.match(await d.tekst("#tListe"), /Prøve Beskyttet ApS\s*Reklamebeskyttet/);
});

T("Et firmanavn med kode i bliver vist som tekst og ikke kørt", {}, async d => {
  await soeg(d); await d.gaa("#90000007"); await d.p.waitForSelector("#ovs"); ok.match(await d.tekst("h2 >> visible=true"), /<img src=x/); ok.equal(await d.p.evaluate(() => window.HUL), undefined);
});

T("Når databasen er væk, siger siden det", {nede:true}, async d => {
  await d.gaa("#soeg"); await d.p.waitForFunction(() => /ikke få fat i vores data/.test(document.querySelector("#fejl").textContent), null, {timeout:30000}); ok.equal(await d.p.locator("#rows a").count(), 0);
});

T("Nettet falder ud: siden prøver selv igen og siger ikke, at ingen passer", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); let vaek = 2; await d.c.route("**/rest/v1/radar_alle*", r => vaek-- > 0 ? r.abort("connectionreset") : r.fallback());
  const soeg = async () => { await d.p.fill("#q", "Prøve Tømrer"); await d.p.press("#q", "Enter"); };
  await soeg(); await d.p.waitForFunction(() => /^Viser 1 af 1/.test(info.textContent), null, {timeout:15000}); ok.equal(await d.tekst("#fejl"), "", "to korte udfald må ikke kunne ses");
  vaek = 1e9; await soeg(); await d.p.waitForSelector("#soegIgen", {timeout:30000}); await d.p.waitForTimeout(500); const t = await d.tekst("#oversigt"); ok.match(t, /Tjek, om du har net/); ok.doesNotMatch(t, /Ingen selskaber matcher|Hent til Excel/);
  vaek = 0; await d.p.evaluate(() => dispatchEvent(new Event("online"))); await d.p.waitForFunction(() => /^Viser 1 af 1/.test(info.textContent)); ok.equal(await d.p.locator("#soegIgen").count(), 0); ok.ok(await d.p.isVisible("#info"));
});

T("Søgning på postnummer og by virker, også når et sted i CVR mangler postnummer", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a");
  for (const s of ["8000 Aarhus C", "8000", "Aarhus C", "Aarhus Kommune"]){ await krav(d, "#sted", s); await d.p.waitForFunction(() => /^Viser|Ingen|^$/.test(info.textContent)); ok.equal(await d.tekst("#fejl"), "", s); ok.match(await d.tekst("#rows"), /Prøve Maler ApS/, s); }
});

T("Uden login: ingen noter, ingen watchlist og intet koncerndiagram", {}, async d => {
  await d.gaa("#watchlist"); await d.p.waitForTimeout(700); ok.equal(await d.p.isVisible("#mine"), false); ok.equal(await d.p.isVisible("#logind"), true);
  await d.gaa("#90000001"); await d.p.waitForSelector("#ovs"); await d.p.click("#pf-noter"); ok.equal(await d.p.locator("#note").count(), 0);
  await d.gaa("#koncern/90000001"); await d.p.waitForTimeout(700); ok.match(await d.tekst("#koncern"), /log ind/i); ok.equal(d.kald.filter(x => /koncern=1|\/kunder|\/kunde_noter/.test(x)).length, 0, "siden spurgte efter lukkede data");
});

T("Login med forkert og rigtig kode", {bredde:390}, async d => {
  await d.gaa("#raadgiver"); await d.p.fill("#mail", "a@example.com"); await d.p.fill("#adgang", "forkert"); await d.p.click("#logind button"); await d.p.waitForFunction(() => /forkert/.test(document.querySelector("#logindSvar").textContent)); ok.equal(await d.p.isVisible("#mine"), false);
  await d.p.fill("#adgang", "rigtig-proeve-kode"); await d.p.click("#logind button"); await d.p.waitForSelector("#mine:not([hidden])"); ok.equal(await d.p.inputValue("#adgang"), "");
});

T("Watchlist: føj til, skriv note, stop CPR-nummer, slet og log ud", {inde:true}, async d => {
  d.p.on("dialog", x => x.accept()); await d.gaa("#90000001"); await d.p.waitForSelector("#gem:not([disabled])"); await d.p.click("#gem"); await d.p.waitForFunction(() => /På din watchlist/.test(document.querySelector("#gem").textContent)); ok.equal(d.kunder[0].cvr, 90000001);
  await d.p.click("#pf-noter"); await d.p.fill("#note", "Opdigtet 010190-1234"); await d.p.click("#gemnote"); await d.p.waitForFunction(() => /CPR/.test(document.querySelector("#mit .svar").textContent)); ok.equal(d.noter.length, 0, "et CPR-nummer blev sendt");
  await d.p.fill("#note", "Opdigtet note"); await d.p.click("#gemnote"); await d.p.waitForSelector("#mit .nt"); ok.equal(await d.tekst("#mit .nt"), "Opdigtet note");
  await d.p.click("#mit [data-slet]"); await d.p.waitForFunction(() => !document.querySelector("#mit .nt")); ok.equal(d.noter.length, 0);
  for (const f of ["nyt", "virksomheder", "opfoelgning", "soegninger", "konto"]){ await d.gaa("#watchlist/" + f); await d.p.waitForTimeout(500); ok.ok(await d.bred() <= 0, f + " er for bred"); if (f === "virksomheder") ok.match(await d.tekst("#mineListe"), /Prøve Tømrer ApS/); }
  await d.p.click("#logud"); await d.p.waitForSelector("#logind", {state:"visible"}); await d.p.waitForFunction(() => localStorage.getItem("dealradar_login") === null);   // siden genindlæses efter log ud, så vent i stedet for at læse én gang
});

T("Excel og CSV kan hentes", {}, async d => {
  await soeg(d); await krav(d, "#minRes", "500");
  let [f] = await Promise.all([d.p.waitForEvent("download"), d.p.click("#csv")]); const t = fs.readFileSync(await f.path(), "utf8"); ok.match(t, /Prøve Tømrer ApS/); ok.doesNotMatch(t, /Prøve Beskyttet/, "reklamebeskyttede skal holdes ude af filen");
  [f] = await Promise.all([d.p.waitForEvent("download"), d.p.click("#excel")]); ok.equal(fs.readFileSync(await f.path()).subarray(0, 2).toString(), "PK");
});

test("Der ligger ingen hemmelige nøgler i filerne", () => {
  const filer = ["index.html", "persondata.html", "vilkaar.html", "signatur.html", "byg_sider.py", "byg_index.py"].map(f => path.join(ROD, f)).filter(fs.existsSync);
  for (const f of filer){ const t = fs.readFileSync(f, "utf8"); ok.doesNotMatch(t, /sb_secret_|sbp_[a-z0-9]{8}|postgres(ql)?:\/\/|-----BEGIN|gh[pousr]_[A-Za-z0-9]{20}|github_pat_/, f);
    for (const x of t.match(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+/g) || []) ok.equal(JSON.parse(Buffer.from(x.split(".")[1], "base64url")).role, "anon", "nøgle, der ikke er den offentlige: " + f); }
});

T("CSP: siden overtræder ikke sine egne regler, og fremmed kode bliver stoppet", {}, async d => {
  await d.c.addInitScript(() => { window.CSP = []; addEventListener("securitypolicyviolation", e => CSP.push(e.violatedDirective + " " + e.blockedURI)); });
  for (const h of ["", "#soeg", "#90000001", "#mod/90000001/90000002", "#daekning"]){ await d.gaa(h); await d.p.waitForTimeout(900); ok.deepEqual(await d.p.evaluate(() => CSP), [], "stoppet på " + h); }
  await d.p.evaluate(() => { const s = document.createElement("script"); s.textContent = "window.HUL = 1"; document.body.append(s); }); await d.p.waitForTimeout(200);
  ok.equal(await d.p.evaluate(() => window.HUL), undefined); ok.equal(await d.p.evaluate(() => CSP.length), 1); ok.equal(d.csp.length, 1); d.csp.length = 0;
});

T("Værd at se på: reglerne", {}, async d => {
  await d.gaa(""); await d.p.waitForSelector("#tListe a"); const r = FIRMAER[0];
  const s = (x, y = {}, grund) => d.p.evaluate(([r, p, g]) => { const l = signaler(r, p, g); return l && l.map(s => s.id); }, [{...r, ...y}, poster(90000001, x), grund]);
  ok.deepEqual(await s({}), [], "uden store ændringer er der intet");
  ok.deepEqual(await s({resultat:-10, resultat_f:-20, egenkapital:-5, egenkapital_f:-2}), ["pres"]); ok.deepEqual(await s({resultat:-10, resultat_f:-20}), [], "ét dårligt tal er ikke nok");
  ok.deepEqual(await s({likvider:3500, likvider_f:3500}), ["likvid"]); ok.deepEqual(await s({balance:14000}), ["gaeld"]); ok.deepEqual(await s({varelager:3000}), ["bundet"]);
  ok.deepEqual(await s({renter:400}), ["renter"]); ok.deepEqual(await s({anlaeg:4000}), ["invest"]); ok.deepEqual(await s({anlaeg:1000, afskrivninger:600}), ["slid"]); ok.deepEqual(await s({brutto:6000, likvider:200}), ["vaekst"]); ok.deepEqual(await s({udbytte:0, udbytte_f:1000}), ["udbytte"]); ok.deepEqual(await s({udbytte:1000, udbytte_f:null}), []); ok.deepEqual(await s({udbytte:1000, udbytte_f:900}), []);
  // Manglende tal er ikke nul, og der må aldrig komme et signal ud af dem
  for (const f of ["balance_f", "egenkapital_f"]) ok.deepEqual(await s({balance:14000, [f]:null}), [], f + " mangler"); ok.deepEqual(await s({varelager:3000, varelager_f:null, debitorer_f:null}), []); ok.deepEqual(await s({likvider:3500, likvider_f:null, kortfristet_gaeld:null}), []);
  ok.deepEqual(await s({resultat:-10, resultat_f:null, egenkapital:-5, egenkapital_f:-2}), []);
  // Her må der ikke vises noget
  ok.equal(await s({balance:14000}, {reklamebeskyttet:true}), null); ok.equal(await s({balance:14000}, {reklamebeskyttet:true}, "overblik"), null); ok.deepEqual(await s({balance:14000}, {reklamebeskyttet:true}, "kunde"), ["gaeld"]);
  for (const y of [{tjek_tal:true}, {proces:"konkurs"}, {branchekode:"641900"}, {branchekode:"651200"}, {periode_slut:"2024-12-31"}]) ok.equal(await s({balance:14000}, y), null, JSON.stringify(y));
  for (const x of [{periode_start:"2025-07-01"}, {valuta:"EUR"}, {valuta:"?"}, {nye_poster:false}]) ok.equal(await s({balance:14000, ...x}), null, JSON.stringify(x));
});

T("Værd at se på: de nye ændringer, og beløb og procent på dem alle", {}, async d => {
  await d.gaa(""); await d.p.waitForSelector("#tListe a"); const r = FIRMAER[0];
  const s = x => d.p.evaluate(([r, p]) => signaler(r, p).map(s => s.id), [r, poster(90000001, x)]), tx = x => d.p.evaluate(([r, p]) => signaler(r, p).flatMap(s => s.hvorfor).join(" | "), [r, poster(90000001, x)]);
  ok.deepEqual(await s({likvider:400, likvider_f:1000}), ["likvfald"]); ok.match(await tx({likvider:400, likvider_f:1000}), /fra 1\.000 t\.DKK til 400 t\.DKK \(−600 t\.DKK, −60 %\)/); ok.deepEqual(await s({likvider:null, likvider_f:1000}), []); ok.deepEqual(await s({likvider:400, likvider_f:null}), []);
  ok.deepEqual(await s({omsaetningsaktiver:1000, kortfristet_gaeld:2000}), ["kort"]); ok.deepEqual(await s({omsaetningsaktiver:null, kortfristet_gaeld:2000}), []); ok.deepEqual(await s({omsaetningsaktiver:1000, kortfristet_gaeld:2000, resultat:-10, resultat_f:-20}), ["pres"], "det samme må ikke stå to gange");
  const v = {brutto:6000, brutto_f:4000}; ok.deepEqual(await s({...v, egenkapital:3000, egenkapital_f:3000}), ["vaekstek"]); ok.deepEqual(await s({...v, egenkapital:3000, egenkapital_f:null}), []); ok.deepEqual(await s({...v, egenkapital:3500, egenkapital_f:3000}), []);
  ok.deepEqual(await s({kortfristet_gaeld_f:2000}), ["kortgaeld"]); ok.deepEqual(await s({kortfristet_gaeld_f:2000, balance:14000}), ["gaeld"]); ok.match(await tx({kortfristet_gaeld_f:2000, balance:14000}), /Heraf kortfristet gæld: fra 2\.000 t\.DKK til 3\.000 t\.DKK/);
  // Flere år i træk. Koncerntal, skæve år, huller og umulige tal stopper
  const A = [["2024-12-31", 12, 900, 100, 900, 0, 0], ["2023-12-31", 12, 1200, 100, 900, 0, 0], ["2022-12-31", 12, 1500, 100, 900, 0, 0], ["2021-12-31", 12, 700, 100, 900, 0, 0]], P0 = poster(90000001, {resultat:400, resultat_f:900});
  const fl = (i, felt, v) => d.p.evaluate(([r, p, a]) => { const x = tidligereAar(p, a); return [Object.keys(x).filter(k => /^resultat_\d/.test(k)).length, signaler(r, x).map(s => s.id)]; }, [r, P0, A.map((y, n) => n === i ? y.with(felt, v) : y)]);
  ok.deepEqual(await fl(), [3, ["faldtraek"]]); ok.deepEqual(await fl(1, 6, 1), [0, ["fald"]]); ok.deepEqual(await fl(2, 1, 6), [1, ["faldtraek"]]); ok.deepEqual(await fl(3, 2, null), [2, ["faldtraek"]]); ok.deepEqual(await fl(1, 3, 9000), [0, ["fald"]]);
  ok.match(await d.p.evaluate(([r, p, a]) => signaler(r, tidligereAar(p, a))[0].hvorfor[0], [r, P0, A]), /faldet 3 år i træk: 1\.500 t\.DKK, 1\.200 t\.DKK, 900 t\.DKK og nu 400 t\.DKK/);
  ok.deepEqual(await d.p.evaluate(() => [aendr(1000, 1250), aendr(-500, 200), aendr(0, 300), aendr(null, 3), aendr(5, 5), aendr(9, 12, String)]), [" (+250 t.DKK, +25 %)", " (+700 t.DKK)", " (+300 t.DKK)", "", "", " (+3, +33 %)"], "ingen procent, når tallet før ikke er over nul");
});

T("Værd at se på: vises i Watchlist med tal og forklaring, også på mobil", {inde:true, bredde:390}, async d => {
  for (const [i, c] of [90000001, 90000002, 90000005].entries()) d.kunder.push({id:900 + i, cvr:c, aarsag:c === 90000005 ? "overblik" : null, opfoelg:null, lister:[], oprettet:new Date().toISOString()});
  await d.gaa("#watchlist/virksomheder"); await d.p.waitForSelector("#mineListe .sigm"); ok.equal(await d.p.locator("#mineListe .sigm").count(), 1); ok.match(await d.tekst("#mineListe .sigm"), /Gælden er steget · Flere penge er bundet · Højere finansielle udgifter/);
  await d.p.click("#mineFilter [data-v=sig]"); ok.equal(await d.p.locator("#mineListe li").count(), 1); ok.ok(await d.bred() <= 0, "for bred");
  await d.gaa("#90000001"); await d.p.waitForSelector("#gem:not([disabled])"); await d.p.click("#pf-noter"); await d.p.waitForSelector("#sig summary"); await d.p.click("#sig summary >> nth=0"); ok.match(await d.tekst("#sig"), /6\.000 t\.DKK til 11\.000 t\.DKK/); ok.match(await d.tekst("#sig"), /ikke en vurdering/); ok.ok(await d.bred() <= 0, "for bred");
  await d.gaa("#90000005"); await d.p.waitForSelector("#gem:not([disabled])"); await d.p.click("#pf-noter"); await d.p.waitForSelector("#mit textarea"); await d.p.waitForTimeout(500); ok.equal(await d.p.locator("#sig summary").count(), 0, "reklamebeskyttede må ikke få forslag");
});

T("Værd at se på: siden virker, selv om databasen ikke har visningen", {inde:true}, async d => {
  d.udenPoster = true; d.kunder.push({id:900, cvr:90000001, aarsag:null, opfoelg:null, lister:[], oprettet:new Date().toISOString()});
  await d.gaa("#watchlist/virksomheder"); await d.p.waitForSelector("#mineListe a"); ok.equal(await d.p.locator("#mineListe .sigm").count(), 0); ok.match(await d.tekst("#mineInfo"), /1 virksomhed/);
});

T("Filtre: overskud i træk, vækst i resultatet og nyt regnskab de sidste 30 dage", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.click("#mere"); await d.p.waitForSelector("#traek"); const navne = () => d.p.evaluate(() => [...new Set([...document.querySelectorAll('#rows a[href^="#9"]')].map(a => Number(a.hash.slice(1))))].sort()); await d.p.click("text=Regnskabsperiode og status");
  const saet = async (id, v) => { await d.p.selectOption("#" + id, v); await d.p.evaluate(() => document.querySelector("#f").requestSubmit()); await d.p.waitForTimeout(600); };
  await saet("traek", "2"); ok.deepEqual(await navne(), [90000001, 90000005]); await saet("traek", "5"); ok.deepEqual(await navne(), [90000001]); ok.match(await d.tekst("#krav"), /Overskud mindst 5 år i træk/);
  await saet("traek", ""); await d.p.fill("#minResV", "-20"); await d.p.evaluate(() => document.querySelector("#f").requestSubmit()); await d.p.waitForTimeout(600); ok.deepEqual(await navne(), [90000001, 90000005]);
  await d.p.fill("#minResV", ""); await d.p.check("#tredive"); await d.p.evaluate(() => document.querySelector("#f").requestSubmit()); await d.p.waitForTimeout(600); ok.deepEqual(await navne(), [90000005]); ok.ok(await d.bred() <= 0, "for bred");
});

T("Filtre: regnskabets alder og regnskabsår", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.click("#mere"); await d.p.click("text=Regnskabsperiode og status"); const sidst = async (id, v) => { await d.p.selectOption("#" + id, v); d.kald.length = 0; await d.p.evaluate(() => document.querySelector("#f").requestSubmit()); await d.p.waitForTimeout(600); return d.kald.find(x => /radar_alle\?/.test(x)) || ""; };
  const dag = await d.p.evaluate(() => { const x = new Date(new Date().toLocaleDateString("sv-SE", {timeZone:"Europe/Copenhagen"}) + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - 550); return x.toISOString().slice(0, 10); });
  ok.ok((await sidst("alder", "550")).includes("periode_slut=gte." + dag), "550 dage fra i dag"); ok.match(await d.tekst("#krav"), /højst 550 dage gammelt/);
  await d.p.selectOption("#alder", ""); const u = await sidst("rAar", "2025"); ok.match(u, /periode_slut=gte\.2025-01-01&periode_slut=lte\.2025-12-31/); ok.match(await d.tekst("#krav"), /Regnskabsår 2025/); ok.ok(await d.bred() <= 0, "for bred");
});

T("Mangler der en virksomhed? Siden viser de krav, der holder den ude", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); await d.p.evaluate(() => { minRes.value = "1.000"; minAns.value = "5"; document.querySelector("#f").requestSubmit(); }); await d.p.waitForTimeout(500);
  const spoerg = async c => { await d.p.evaluate(() => { hvMangler.open = true; hvSvar.innerHTML = ""; }); await d.p.fill("#hvQ", c); await d.p.press("#hvQ", "Enter"); await d.p.waitForFunction(() => /ikke med|på listen|aktiv|8 cifre/.test(hvSvar.textContent)); return d.tekst("#hvSvar"); };
  let t = await spoerg("90000002"); ok.match(t, /2 krav/); ok.match(t, /Resultat fra 1\.000 t\.DKK Virksomheden: 520 t\.DKK/); ok.match(t, /Ansatte fra 5 Virksomheden: 2/); ok.ok(await d.bred() <= 0, "for bred");
  ok.match(await spoerg("90000004"), /ikke oplyst/); ok.match(await spoerg("90000001"), /passer til alle dine krav/); ok.match(await spoerg("99999999"), /ikke aktiv i CVR/); ok.match(await spoerg("Prøve"), /8 cifre/);
  t = await spoerg("90000008"); ok.match(t, /skjult/); ok.doesNotMatch(t, /66\.?666/, "rå tal må ikke vises"); await spoerg("90000007"); ok.equal(await d.p.evaluate(() => window.HUL), undefined);
  await spoerg("90000002"); await d.p.click("#hvSvar [data-fjern=minRes]"); await d.p.waitForTimeout(400); ok.equal(await d.p.inputValue("#minRes"), "");
});

T("Sammenligning med branchen: fire nøgletal, og manglende tal bliver udeladt", {bredde:390}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#sammen .bench"); let t = await d.tekst("#sammen .bench");
  ok.match(t, /Soliditetsgrad 33,3 % Ligger over midten/); ok.match(t, /Afkastningsgrad 35,6 % Ligger i den øverste fjerdedel/); ok.match(t, /Bruttofortjeneste pr\. ansat 417 t\.DKK Ligger under midten/); ok.equal(await d.p.locator("#sammen .bench li").count(), 4); ok.ok(await d.bred() <= 0, "for bred");
  await d.gaa("#90000002"); await d.p.waitForSelector("#sammen .bench"); ok.doesNotMatch(await d.tekst("#sammen .bench"), /Afkastningsgrad/, "EBIT er ikke oplyst");
  for (const c of [90000004, 90000008]){ await d.gaa("#" + c); await d.p.waitForSelector("#pf-overblik"); await d.p.waitForTimeout(400); ok.equal(await d.p.locator("#sammen .bench").count(), 0); }
});

test("Robottjek ved login: kun med en nøgle, kun når nogen logger ind, og svaret følger med", async () => {
  const fil = path.join(fs.mkdtempSync(path.join(require("os").tmpdir(), "robot-")), "index.html"); ok.doesNotMatch(fs.readFileSync(path.join(ROD, "index.html"), "utf8").match(/Content-Security-Policy[^>]*/)[0], /cloudflare/);
  require("child_process").execFileSync("python3", ["-B", path.join(ROD, "byg_index.py"), "--robot", fil]);
  for (const virker of [true, false]){
    const d = await aabn(b, {}); let hentet = 0, sendt = []; await d.p.setViewportSize({width:390, height:844});
    await d.c.addInitScript(() => { window.CSP = []; addEventListener("securitypolicyviolation", e => CSP.push(e.violatedDirective + " " + e.blockedURI)); });
    await d.c.route(u => u.hostname === "regnskabskompasset.dk" && u.pathname === "/", r => r.fulfill({path:fil}));
    await d.c.route("https://challenges.cloudflare.com/**", r => { hentet++; return virker ? r.fulfill({contentType:"text/javascript", body:"let n=0,t='';window.turnstile={ready:f=>f(),render:(s,o)=>{document.querySelector(s).textContent='tjek '+o.sitekey;setTimeout(()=>t='svar'+ ++n,300);return 1},getResponse:()=>t,reset:()=>{t='';setTimeout(()=>t='svar'+ ++n,300)}}"}) : r.abort(); });
    d.p.on("request", q => { if (/auth\/v1\/token/.test(q.url())) sendt.push(JSON.parse(q.postData())); });
    await d.gaa(""); await d.p.waitForTimeout(500); await d.gaa("#raadgiver"); await d.p.waitForSelector("#logind"); ok.equal(hentet, 0, "Cloudflare må ikke kontaktes, før nogen logger ind");
    await d.p.fill("#mail", "a@example.com"); await d.p.fill("#adgang", "forkert"); await d.p.click("#logind button"); await d.p.waitForFunction(() => /forkert|robot/.test(document.querySelector("#logindSvar").textContent));
    if (virker){
      await d.p.fill("#adgang", "rigtig-proeve-kode"); await d.p.click("#logind button"); await d.p.waitForSelector("#mine:not([hidden])");
      ok.deepEqual(sendt.map(x => x.gotrue_meta_security.captcha_token), ["svar1", "svar2"]); ok.equal(hentet, 1); ok.deepEqual(await d.p.evaluate(() => CSP), []);
    } else { ok.match(await d.tekst("#logindSvar"), /ikke er en robot. Genindlæs/); ok.equal(sendt.length, 0); }
    await d.c.close();
  }
});

test("Alle sider har CSP, og deres egne scripts passer til den", async () => {
  const ud = fs.mkdtempSync(path.join(require("os").tmpdir(), "csp-"));
  fs.writeFileSync(path.join(ud, "404.html"), require("child_process").execFileSync("python3", ["-B", "-c", 'import sys;sys.path.insert(0,sys.argv[1]);import byg_sider as b;print(b.side("/x","T","B","<h1>x</h1><script>window.OK=1</script>",\'<script type="application/ld+json">{}</script>\'))', ROD]));
  for (const f of ["persondata.html", "vilkaar.html", "signatur.html"].map(x => path.join(ROD, x)).concat(path.join(ud, "404.html"))){
    const c = await b.newContext(), p = await c.newPage();
    await c.addInitScript(() => { window.CSP = []; addEventListener("securitypolicyviolation", e => CSP.push(e.violatedDirective)); });
    await c.route("**/*", r => r.request().url() === "https://prove.test/" ? r.fulfill({contentType:"text/html", body:fs.readFileSync(f, "utf8")}) : r.fulfill({status:204, body:""}));
    await p.goto("https://prove.test/"); await p.waitForTimeout(300); ok.deepEqual(await p.evaluate(() => CSP), [], f);
    if (/404/.test(f)) ok.equal(await p.evaluate(() => window.OK), 1);
    await p.evaluate(() => { const s = document.createElement("script"); s.textContent = "window.HUL = 1"; document.body.append(s); }); await p.waitForTimeout(100); ok.equal(await p.evaluate(() => window.HUL), undefined, f); await c.close();
  }
});

test("Hvert id findes kun ét sted i filen", () => {
  const s = fs.readFileSync(path.join(ROD, "index.html"), "utf8"), i = s.lastIndexOf("<script>"), ider = x => [...x.matchAll(/\sid="([\w-]+)"/g)].map(m => m[1]), fast = ider(s.slice(0, i)), kode = new Set(ider(s.slice(i))); ok.ok(fast.length > 100);
  ok.deepEqual(fast.filter((x, i) => fast.indexOf(x) !== i || kode.has(x)), []);
});

T("Min konto: ja tak til mails bliver gemt, og svaret kan ses", {inde:true, bredde:390}, async d => {
  await d.gaa("#watchlist/konto"); await d.p.waitForSelector("#kNyhed"); await d.p.check("#kNyhed"); await d.p.locator("#konto button[type=submit]").click(); await d.p.waitForFunction(() => /Gemt/.test(document.querySelector("#kontoSvar").textContent));
  ok.match(await d.tekst("#kontoSvar"), /nye funktioner/); ok.equal(d.skrevet.find(x => x[1] === "profiler")[2].nyhedsbrev, true); ok.ok(await d.p.isVisible("#kontoSvar"));
});

T("Nyt i Watchlist: revisor, kapital og ny ejerandel. Ukendte typer vælter ikke siden", {inde:true, bredde:390}, async d => {
  d.kunder.push({id:900, cvr:90000001, aarsag:null, opfoelg:null, lister:[], oprettet:new Date(0).toISOString()});
  d.nyheder = [["revisor", null, null], ["kapital", "50000", "400000"], ["datter", null, "Prøve <b>To</b> ApS"], ["noget-nyt", null, null]].map(([type, foer, efter]) => ({cvr:90000001, dato:new Date().toISOString().slice(0, 10), type, foer, efter}));
  await d.gaa("#watchlist/nyt"); await d.p.waitForSelector("#nyt .hn"); const t = await d.tekst("#nyt"); ok.match(t, /Ny revisor/); ok.match(t, /sat op fra 50 t\.DKK til 400 t\.DKK/); ok.match(t, /Ny ejerandel i Prøve <b>To<\/b> ApS/); ok.ok(await d.bred() <= 0, "for bred");
});

T("Nyt i Watchlist: vælg liste, vis kun nye og sæt en opfølgning", {inde:true, bredde:320}, async d => {
  const nu = new Date().toISOString().slice(0, 10); [[900, 90000001, ["Prøveliste"], null], [901, 90000002, [], "2031-01-02"]].forEach(([id, cvr, lister, opfoelg]) => d.kunder.push({id, cvr, aarsag:null, opfoelg, lister, oprettet:new Date(0).toISOString()}));
  d.nyheder = [90000001, 90000002].map(cvr => ({cvr, dato:nu, type:"revisor", foer:null, efter:null}));
  await d.gaa("#watchlist/nyt"); await d.p.waitForSelector("#nyt .hn"); const antal = () => d.p.locator("#nyt .hn").count(), alle = await antal(); ok.ok(alle >= 2); ok.match(await d.tekst("#nyt"), /Følges op 02\.01\.2031/);
  ok.equal(await d.p.locator('#nyt [data-op="90000002"]').count(), 0, "en aftalt dato må ikke kunne skiftes ud her");
  await d.p.selectOption("#nytL", "Prøveliste"); ok.ok(await antal() < alle); ok.ok(!(await d.p.$$eval("#nyt .hn > a", x => x.map(a => a.hash))).includes("#90000002")); ok.ok(await d.p.locator('[data-n="ny"]').count());
  await d.p.locator('#nyt [data-op="90000001"]').first().click(); await d.p.fill("#nyt .nytop input", "2031-03-04"); ok.ok(await d.bred() <= 0, "for bred"); await d.p.click("#nyt [data-gem]"); await d.p.waitForFunction(() => /Følges op 04\.03\.2031/.test(document.querySelector("#nyt").textContent));
  ok.equal(d.kunder.find(k => k.id === 900).opfoelg, "2031-03-04"); ok.equal(d.kunder.find(k => k.id === 901).opfoelg, "2031-01-02");
});

T("Sammenlign: vælg tal år for år", {bredde:320}, async d => {
  await d.gaa("#mod/90000002/90000005"); await d.p.waitForSelector("#modA h3"); ok.match(await d.tekst("#modA"), /Årets resultat år for år/); const foer = await d.tekst("#modA");
  await d.p.click('#modA [data-am="1"]'); const ek = await d.tekst("#modA"); ok.match(ek, /Egenkapital år for år/); ok.notEqual(ek, foer);
  await d.p.click('#modA [data-am="2"]'); ok.match(await d.tekst("#modA"), /\d %/); ok.ok(await d.bred() <= 0, "for bred");
});

T("Forbindelse: hænger to virksomheder sammen? Kun efter login", {bredde:320}, async d => {
  await d.gaa("#mod/90000001/90000002"); await d.p.waitForSelector("#modF a"); ok.match(await d.tekst("#modF"), /Log ind/); ok.equal(d.kald.filter(x => /koncern=1/.test(x)).length, 0);
});
for (const bredde of [320, 1300]) T(`Forbindelse: tidligere ejerskab med datoer (${bredde})`, {inde:true, bredde}, async d => {
  const E = (dato, titel, cvr, navn = "Prøve Moder A/S") => ({dato, slags:"ejer", titel, hvem:{navn, cvr}}); let H = {}, fejl = false;
  await d.p.route(/clever-api\?.*historik=1/, r => { const c = new URL(r.request().url()).searchParams.get("cvr"); return fejl ? r.fulfill({status:500, body:"{}"}) : r.fulfill({contentType:"application/json", body:JSON.stringify({haendelser:H[c] || [], flere:!!H.flere})}); });
  const find = async h => { H = h; await d.gaa(""); await d.gaa("#mod/90000001/90000009"); await d.p.waitForSelector("#modF button"); await d.p.click("#modF button"); await d.p.waitForSelector("#forbFoer h4"); return d.tekst("#forbFoer"); };
  const P = {navn:"En Person", id:1}, N = "Ny ejer", S = "Ikke længere ejer";
  let t = await find({90000001:[E("2021-05-01", S, 77), E("2019-01-01", "Ændret ejerandel", 77), E("2015-01-01", N, 77), {dato:"2010-01-01", slags:"ejer", titel:N, hvem:P}], 90000009:[E("2018-03-01", N, 77), {dato:"2010-01-01", slags:"ejer", titel:N, hvem:P}]});
  ok.match(t, /Prøve Moder A\/S har ejet hele eller en del af begge på samme tid\. .*fra 01\.01\.2015 til 01\.05\.2021\..*fra 01\.03\.2018 til i dag/); ok.doesNotMatch(t, /En Person|lang historik/); ok.ok(await d.bred() <= 0); if (process.env.BILLEDE) await d.p.locator("#modF").screenshot({path:`${process.env.BILLEDE}/tid${bredde}.png`});
  if (bredde === 1300) return;
  t = await find({90000001:[E("2016-01-01", S, 77), E("2015-01-01", N, 77)], 90000009:[E("2018-03-01", N, 77)], flere:true}); ok.match(t, /fandt ikke et tidligere ejerskab/, "ikke på samme tid"); ok.match(t, /lang historik/);
  t = await find({90000001:[E("2020-01-01", S, 77)], 90000009:[E("2018-03-01", N, 77)]}); ok.match(t, /på samme tid.*til 01\.01\.2020.*fra 01\.03\.2018 til i dag/, "ukendt start");
  t = await find({90000001:[E("2020-01-01", S, 77)], 90000009:[E("2022-03-01", N, 77)]}); ok.match(t, /fandt ikke/);
  t = await find({90000001:[E("2015-01-01", N, 77)], 90000009:[E("2018-03-01", N, 77)]}); ok.match(t, /fandt ikke/, "det, der gælder i dag, står i svaret ovenover");
  t = await find({90000009:[E("2020-01-01", S, 90000001), E("2015-01-01", N, 90000001)]}); ok.match(t, /har ejet hele eller en del af .* fra 01\.01\.2015 til 01\.01\.2020/);
  fejl = true; ok.match(await find({}), /kunne ikke hentes/); ok.match(await d.tekst("#modF"), /ingen forbindelse gennem selskaber/);
});
T("Forbindelse: ejer, fælles ejer og ingen forbindelse", {inde:true, bredde:320}, async d => {
  const find = async h => { await d.gaa(h); await d.p.waitForSelector("#modF button"); await d.p.click("#modF button"); await d.p.waitForSelector("#modF b"); return d.tekst("#modF"); };
  ok.match(await find("#mod/90000001/90000002"), /Prøve Afrunding ApS ejer hele Prøve Tømrer ApS\./);
  const t = await find("#mod/90000004/90000006"); ok.match(t, /fælles ejer: Prøve Tømrer ApS/); ok.match(t, /ejes af · Ejerandel 60 %/); ok.match(t, /Vi ser ikke på personer/); ok.equal(await d.p.locator(".forb > li").count(), 3);
  ok.ok(await d.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.BILLEDE) await d.p.locator("#modF").screenshot({path:process.env.BILLEDE + "/forb.png"});
  ok.match(await find("#mod/90000002/90000004"), /ejer en del af Prøve Mangler ApS gennem andre selskaber/);
  ok.match(await find("#mod/90000001/90000009"), /ingen forbindelse gennem selskaber/);
  await d.p.evaluate(() => lukLogin()); ok.match(await d.tekst("#modF"), /Du er logget ud/);
});

T("Næste regnskab: et skøn ud fra tidligere datoer, og ingen gæt", {bredde:320}, async d => {
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#helregn .hrf"); if (process.env.BILLEDE) await d.p.locator("#helregn").screenshot({path:process.env.BILLEDE + "/nae.png"}); ok.match(await d.tekst("#helregn"), /Næste regnskab ventes mellem 01\.05\.2027 og 10\.06\.2027/);
  await d.p.click("#helregn [data-d=dok]"); ok.match(await d.tekst("#helregn"), /De seneste 3 regnskaber blev offentliggjort 121 til 161 dage efter/); ok.ok(await d.bred() <= 0);
  const n = (l, idag = "2026-12-29") => d.p.evaluate(([l, i]) => hrNaeste(l.map(([start, slut, off, rettet]) => ({start, slut, off, rettet})), Date.parse(i)), [l, idag]), a = (y, off) => [y + "-01-01", y + "-12-31", off];
  const tre = [a(2025, "2026-05-01"), a(2024, "2025-05-01"), a(2023, "2024-05-01")];
  ok.equal(await n(tre.slice(0, 2)), null, "to år er for lidt"); ok.equal(await n([a(2025, "2026-05-01"), a(2023, "2024-05-01"), a(2022, "2023-05-01")]), null, "et år mangler"); ok.equal(await n([["2025-07-01", "2025-12-31", "2026-05-01"], ...tre.slice(1)]), null, "et kort år");
  ok.equal((await n([a(2025, "2026-11-01"), ...tre])).max, 122, "den første udgave tæller"); ok.equal((await n(tre, "2027-07-01")).forbi, true); ok.equal((await n(tre)).forbi, false);
  ok.equal((await n([["2023-03-01", "2024-02-29", "2024-06-01"], ["2022-03-01", "2023-02-28", "2023-06-01"], ["2021-03-01", "2022-02-28", "2022-06-01"]])).slut, "2025-02-28", "skudår");
  await d.gaa("#90000006"); await d.p.click("#pf-regnskab"); ok.equal(await d.p.locator("#helregn[data-pr]").count(), 1, "under konkurs vises intet skøn");
});
T("Min liste i tal: midten, og manglende tal er ikke nul", {inde:true, bredde:320}, async d => {
  const paa = (...n) => d.kunder.splice(0, 99, ...n.map((x, i) => ({id:900 + i, cvr:90000000 + x, aarsag:"overblik", opfoelg:null, lister:x === 4 ? [] : ["A"], oprettet:"2026-12-01T00:00:00Z"})));
  paa(1, 2); await d.gaa("#watchlist/virksomheder"); await d.p.waitForSelector("#mineListe > li"); ok.equal(await d.p.isVisible("#listeTal"), false, "to er for lidt");
  paa(1, 2, 3, 6, 4, 8); await d.gaa(""); await d.p.reload(); await d.gaa("#watchlist/virksomheder"); await d.p.waitForSelector("#listeTal:not([hidden])"); await d.p.click("#listeTal summary"); const t = await d.tekst("#listeTal"); if (process.env.BILLEDE) await d.p.locator("#listeTal").screenshot({path:process.env.BILLEDE + "/lt.png"});
  ok.match(t, /Årets resultat, midten *Regnet på 4 virksomheder 260 t\.DKK/, "midten af -400, 0, 520 og 2.500"); ok.match(t, /Med underskud *Regnet på 4 virksomheder 1 af 4/); ok.match(t, /2 virksomheder på listen har ikke tal/); ok.ok(await d.bred() <= 0);
  await d.p.evaluate(() => lukLogin()); ok.equal(await d.p.evaluate(() => listeTalI.textContent), "", "tallene skal væk, når man logger ud");
});
for (const bredde of [320, 1300]) T("Søg inden for en afstand, bredde " + bredde, {bredde}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); const navne = () => d.p.evaluate(() => [...new Set([...document.querySelectorAll('#rows a[href^="#9"]')].map(a => a.hash))]), sidst = () => d.kald.filter(x => /radar_alle\?/.test(x) && /postnr/.test(x)).at(-1);
  await d.p.fill("#sted", ""); ok.equal(await d.p.isVisible("#km"), false, "først når der er et sted"); await d.p.fill("#sted", "8600 Silkeborg"); ok.ok(await d.p.isVisible("#km"));
  const vaelg = async v => { await d.p.selectOption("#km", v); await d.p.waitForTimeout(600); };
  await vaelg("20"); ok.match(sidst(), /postnr\.gte\.\d{4},postnr\.lte\.\d{4}/); ok.ok((await navne()).includes("#90000001")); ok.ok(!(await navne()).includes("#90000009"), "Aarhus ligger over 30 km væk"); ok.match(await d.tekst("#krav"), /Inden for 20 km fra "8600 Silkeborg"/); ok.match(await d.tekst("#kmNote"), /luftlinje.*GeoNames/);
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#f").screenshot({path:`${process.env.BILLEDE}/km${bredde}.png`});
  await vaelg("50"); ok.ok((await navne()).includes("#90000009")); ok.ok(sidst().length < 3000, "adressen må ikke blive for lang");
  const r = await d.p.evaluate(() => { const i = (st, km) => { const t = kmKrav(st, km); return n => [...t.matchAll(/gte\.(\d+),postnr\.lte\.(\d+)|eq\.(\d+)/g)].some(m => m[3] ? m[3] === n : n >= m[1] && n <= m[2]); }; const a = i("8600", 20), b = i("8000", 5); return [a("8620"), a("8680"), a("7400"), a("8000"), b("8200"), b("8600")]; });
  ok.deepEqual(r, [true, true, false, false, true, false], "Kjellerup og Ry ligger cirka 15 km fra Silkeborg, Herning 36 og Aarhus 40");
  await d.p.locator('#krav [data-fjern="sted"]').click(); await d.p.waitForTimeout(400); ok.equal(await d.p.inputValue("#km"), ""); ok.equal(await d.p.isVisible("#km"), false);
  await d.p.route("**/postnr.json", r => r.fulfill({status:404, body:""})); await d.p.reload(); await d.p.waitForSelector("#rows a"); await d.p.fill("#sted", "8600"); await vaelg("10"); ok.match(await d.tekst("#fejl"), /Afstanden kan ikke bruges lige nu/, "må ikke vise hele landet i stedet"); ok.deepEqual(await navne(), []);
});
for (const bredde of [320, 1300]) T("Søgelisten: virksomhedens egne tal ved de valgte krav, bredde " + bredde, {bredde}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); ok.equal(await d.p.locator("#rows .egne").count(), 0, "uden krav er listen som før");
  await d.p.evaluate(() => { writeForm({minSol:"10", minLikv:"100", minLagerV:"10", minLikvider:"100", minBrutto:"100"}); document.getElementById("f").requestSubmit(); }); await d.p.waitForSelector("#rows .egne"); const t = await d.p.locator("#rows tr", {has:d.p.locator('a[href="#90000001"]')}).first().locator(".egne").innerText();
  for (const x of [/Soliditetsgrad 33,3 %/, /Likviditetsgrad 150 %/, /Vækst i varelager 45 %/, /Likvide midler 4\.200 t\.DKK/]) ok.match(t, x); ok.equal(/Bruttofortjeneste/.test(t), bredde < 760, "computeren har en kolonne");
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#rows").screenshot({path:`${process.env.BILLEDE}/egne${bredde}.png`});
  ok.equal(await d.p.evaluate(() => egneTal({minSol:"10", minLikv:"1", bank:"*"}, {tjek_tal:true, soliditet:40, likv:null, bank:[]}, null)), "", "skjulte og manglende tal må ikke stå der");
  ok.match(await d.p.evaluate(() => egneTal({minLikvider:"0"}, {likvider:0}, null)), /0 t\.DKK/, "et oplyst nul er et tal"); ok.match(await d.p.evaluate(() => egneTal({minLikv:"1"}, {likv:100000}, null)), /mindst 100\.000 %/, "loftet er ikke det rigtige tal");
  await d.p.evaluate(() => { writeForm({sted:"8600 Silkeborg", km:"50"}); document.getElementById("f").requestSubmit(); }); await d.p.waitForFunction(() => /Ca\. \d+ km/.test(document.getElementById("rows").innerText)); const a = await d.p.locator("#rows tr", {has:d.p.locator('a[href="#90000009"]')}).first().innerText(); ok.match(a, /Ca\. (3\d|4\d) km fra 8600 Silkeborg/); ok.match(await d.p.innerText("#rows"), /I samme postnummer/);
});
const tiAar = (x0, foer = {}) => { const x = structuredClone(x0), s = Object.values(x.saet)[0], n = 10, udvid = r => ({...r, celler:Array.from({length:n}, (_, i) => r.celler[i] ?? (r.celler[0] ? {tag:r.celler[0].tag, v:(5000 - 100 * i) * 1000, ...(i === 7 && r.celler[0].tag === "Assets" ? {rettet:9e6} : {})} : null))});
  return {...x, saet:{selskab:{...s, aar:Array.from({length:n}, (_, i) => ({slut:`${2025 - i}-12-31`, start:`${2025 - i}-01-01`, dage:365, valuta:"DKK", tjek:[], offentliggjort:`${2026 - i}-05-01`, ...foer})), afsnit:Object.fromEntries(Object.entries(s.afsnit).map(([k, l]) => [k, l.map(udvid)]))}}}; };
for (const bredde of [320, 1300]) T("Udviklingen: op til ti år, bredde " + bredde, {bredde}, async d => {
  d.aendr = x => { const y = tiAar(x), a = y.saet.selskab.afsnit, saet = (l, t, v) => { l.find(r => r.celler[0]?.tag === t).celler[0].v = v * 1000; }; saet(a.resultat, "ProfitLoss", 520); saet(a.passiver, "Equity", 612); return y; }; d.live = ["90000002"];
  await d.gaa("#90000002"); await d.p.waitForSelector("#tiKnap", {state:"attached"}); const fane = await d.p.evaluate(() => femaar.closest("[role=tabpanel]")?.getAttribute("aria-labelledby")); if (fane) await d.p.click("#" + fane);
  const rk = () => d.p.evaluate(() => [...document.querySelectorAll("#femaar tbody tr")].map(x => [...x.children].map(y => y.textContent))), foer = await rk();
  await d.p.click("#tiKnap"); await d.p.waitForFunction(() => /ti år|10 år/.test(document.querySelector("#femaar h3").textContent)); const nu = await rk(); ok.equal(nu.length, 10); ok.deepEqual(nu.slice(0, 2), foer.slice(0, 2), "de år, vi har, må ikke skifte"); ok.equal(nu[9][0], "2016"); ok.match(nu[9][1], /4\.100 t\.DKK/); ok.match(await d.tekst("#femaar"), /rettet tal for 2018/); ok.doesNotMatch(await d.tekst("#femaar"), /Overskud ti år/, "2023 var et underskud");
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#femaar").screenshot({path:`${process.env.BILLEDE}/ti${bredde}.png`});
  await d.p.click("#tiKnap"); ok.deepEqual(await rk(), foer); await d.p.click("#tiKnap"); await d.p.waitForFunction(() => /10 år/.test(document.querySelector("#femaar h3").textContent)); ok.equal(d.kald.filter(x => /regnskab\?cvr/.test(x)).length, 1, "kun hentet én gang");
});
T("Udviklingen: passer det nyeste år ikke, bliver de ti år ikke vist", {bredde:390}, async d => {
  d.aendr = x => tiAar(x); d.live = ["90000002"]; await d.gaa("#90000002"); await d.p.waitForSelector("#tiKnap", {state:"attached"}); await d.p.evaluate(() => tiKnap.click()); await d.p.waitForFunction(() => /ikke flere/.test(document.getElementById("tiStatus").textContent)); ok.match(await d.p.textContent("#tiStatus"), /ikke flere år/); ok.match(await d.p.textContent("#femaar h3"), /[2-5] år/);
});
T("Bibrancher: slås til i søgningen og vises på listen og hos virksomheden", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); const navne = () => d.p.evaluate(() => [...new Set([...document.querySelectorAll('#rows a[href^="#9"]')].map(a => a.hash))]);
  const saet = async x => { await d.p.evaluate(x => { sted.value = ""; branche.value = "433200"; document.querySelector("#bib").checked = x; document.querySelector("#f").requestSubmit(); }, x); await d.p.waitForTimeout(500); };
  await saet(false); ok.ok(!(await navne()).includes("#90000009")); await saet(true); ok.ok((await navne()).includes("#90000009")); ok.match(await d.tekst("#rows"), /Bibranche: Tømrer/); ok.match(await d.tekst("#krav"), /Også bibrancher/); ok.ok(await d.p.isVisible("#bibVis")); ok.ok(await d.bred() <= 0, "for bred");
  await d.gaa("#90000009"); await d.p.waitForFunction(() => /Tømrer/.test(document.getElementById("bibL")?.textContent), null, {timeout:10000}); ok.match(await d.p.textContent("#bibL"), /Tømrer/);
});

T("Toplisten viser, hvem der er rykket siden sidste uge", {bredde:390}, async d => {
  await d.gaa("#lister"); await d.p.waitForSelector("#tListe .ryk", {state:"attached"}); const l = await d.p.$$eval("#tListe > li", x => x.map(y => y.querySelector(".ryk")?.textContent || "")); ok.ok(l.some(x => /▲ Rykket 1 plads op siden/.test(x)), l.join("|")); ok.ok(l.some(x => /▼ Rykket 1 plads ned/.test(x))); ok.ok(l.some(x => /Ny blandt/.test(x))); ok.ok(await d.bred() <= 0, "for bred");
});

T("Mulighedskompasset: fakta og spørgsmål hver for sig, skjul, opfølgning og reklamebeskyttelse", {inde:true, bredde:320}, async d => {
  for (const [i, c] of [90000001, 90000002, 90000005].entries()) d.kunder.push({id:900 + i, cvr:c, aarsag:c === 90000005 ? "overblik" : null, opfoelg:null, lister:i ? [] : ["Prøveliste"], oprettet:new Date(0).toISOString()});
  d.nyheder = [90000002, 90000005].map(cvr => ({cvr, dato:new Date().toISOString().slice(0, 10), type:"kapital", foer:"50000", efter:"400000"}));
  await d.gaa("#watchlist/muligheder"); await d.p.waitForSelector(".kemne"); let t = await d.tekst("#kompas");
  ok.match(t, /Gæld og renter/); ok.match(t, /6\.000 t\.DKK til 11\.000 t\.DKK/); ok.match(t, /Flere penge er bundet/); ok.match(t, /sat op fra 50 t\.DKK til 400 t\.DKK/); ok.match(t, /Skiller sig ud i branchen/); ok.ok(await d.bred() <= 0, "for bred");
  ok.equal(await d.p.locator('.kompas [data-c="90000005"]').count(), 0, "reklamebeskyttede uden relation må ikke være med"); ok.match(await d.p.evaluate(() => kompas.textContent), /1 er reklamebeskyttet/); ok.match(await d.p.evaluate(() => kompas.textContent), /ikke en kreditvurdering/);
  await d.p.click("[data-ke=gaeld]"); ok.equal(await d.p.locator(".kompas > li").count(), 1); await d.p.click("[data-ks=gaeld]"); ok.doesNotMatch(await d.tekst("#kompas"), /6\.000 t\.DKK til/); await d.p.click("#kompasS"); ok.match(await d.tekst("#kompas"), /6\.000 t\.DKK til/); await d.p.click("[data-ks=gaeld]"); await d.p.click("#kompasS");
  await d.p.selectOption("#kompasL", "Prøveliste"); ok.equal(await d.p.locator(".kompas > li").count(), 1);
  await d.p.click('#kompas [data-op="90000001"]'); await d.p.fill("#kompas .nytop input", "2031-03-04"); await d.p.click("#kompas [data-gem]"); await d.p.waitForFunction(() => /Følges op 04\.03\.2031/.test(kompas.textContent)); ok.equal(d.kunder.find(k => k.id === 900).opfoelg, "2031-03-04"); ok.ok(await d.bred() <= 0, "for bred");
  await d.p.evaluate(() => lukLogin()); ok.equal(await d.p.evaluate(() => kompas.textContent), "", "listen skal væk, når man logger ud");
});

for (const klar of [true, false]) T(`Filtre: likvide midler og værdipapirer, tal klar: ${klar}`, {bredde:320}, async d => {
  if (!klar) d.daekning = {papir:false};
  await d.gaa("#soeg"); await d.p.click("#mere"); await d.p.click("#pengeVis summary"); const navne = () => d.p.evaluate(() => [...new Set([...document.querySelectorAll('#rows a[href^="#9"]')].map(a => Number(a.hash.slice(1))))]);
  await krav(d, "#minLikvider", "4200").then(k => ok.ok(k.some(x => x.includes("likvider=gte.4200")))); ok.deepEqual(await navne(), [90000001]); ok.match(await d.tekst("#krav"), /Likvide midler fra 4\.200 t\.DKK/); await krav(d, "#minLikvider", "4201"); ok.deepEqual(await navne(), []); await d.p.fill("#minLikvider", "");
  ok.equal(await d.p.isVisible("#minPapir"), klar, "værdipapirer vises først, når tallene er der"); if (klar){ await krav(d, "#minPapir", "0"); ok.deepEqual(await navne(), [90000001], "et rigtigt 0 er oplyst, og tomt er ikke"); } ok.ok(await d.bred() <= 0, "for bred");
});
T("Filtre: likviditetsgrad, afkastningsgrad, vækst i gæld og anlæg", {bredde:390}, async d => {
  await d.gaa("#soeg"); await d.p.click("#mere"); await d.p.click("#noegleVis summary"); const navne = () => d.p.evaluate(() => [...new Set([...document.querySelectorAll('#rows a[href^="#9"]')].map(a => Number(a.hash.slice(1))))]);
  for (const [id, v, kol] of [["minLikv", "150", "likv"], ["minAfk", "30", "afk"], ["minGaeldV", "25", "gaeld_vaekst"], ["minAnlV", "0", "anlaeg_vaekst"], ["minBankV", "60", "bank_vaekst"], ["minLagerV", "45", "lager_vaekst"]]){
    await krav(d, "#" + id, v).then(k => ok.ok(k.some(x => x.includes(`${kol}=gte.${v}`)), kol + " blev ikke sendt")); ok.deepEqual(await navne(), [90000001], id); ok.match(await d.tekst("#krav"), new RegExp("fra " + v + " %")); await d.p.fill("#" + id, ""); }
  await krav(d, "#minLikv", "151"); ok.deepEqual(await navne(), []); ok.ok(await d.bred() <= 0, "for bred");
  await d.p.fill("#minLikv", ""); await krav(d, "#minBankV", "61"); ok.deepEqual(await navne(), []); await d.p.evaluate(() => { document.getElementById("bankvVis").hidden = true; }); ok.equal(await d.p.isVisible("#minBankV"), false);
});

for (const bredde of [320, 1300]) T("Kort fortalt: hver linje har en kilde, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#90000001"); await d.p.waitForSelector("#kfKilder"); ok.equal(await d.p.locator("#kfKilder ul").isVisible(), false); await d.p.click("#kfKilder summary"); const t = await d.tekst("#kfKilder");
  ok.match(t, /Årets resultat Fra regnskabet\s*2\.500 t\.DKK\. Posten “Årets resultat”, regnskab til 31\.12\.2025/); ok.match(t, /Virksomhedens egen andel Beregnet\s*Soliditetsgrad: egenkapital [\d.]+ t\.DKK delt med aktiver i alt [\d.]+ t\.DKK/); ok.match(t, /ikke en vurdering eller en kreditvurdering/); ok.doesNotMatch(t, /NaN|undefined|null|Ikke oplyst/);
  ok.ok(await d.bred() <= 0); if (process.env.BILLEDE) await d.p.locator(".fortalt").screenshot({path:`${process.env.BILLEDE}/kf${bredde}.png`});
  const p = await d.p.evaluate(() => { const x = kortFortalt({resultat:-500, periode_slut:"2025-12-31", egenkapital:-100, balance:900, ansatte:0}, {}, -11.1, null); return [x.includes("Ændring i resultatet"), x.includes("Ansatte</b>"), x.includes("Likviditetsgrad"), x.includes("−100") || x.includes("-100")]; }); ok.deepEqual(p, [false, false, false, true], "en kilde kommer kun med, når linjen er der");
});
T("Branchesiden: typiske tal, vælg branche og find dem, der skiller sig ud", {bredde:320}, async d => {
  await d.gaa("#branche"); await d.p.waitForSelector("#bsGr"); await d.p.selectOption("#bsGr", "41-43"); await d.p.selectOption("#bsKode", "433200"); await d.p.waitForSelector("#brside .bench"); const t = await d.tekst("#brside");
  ok.match(t, /Midten i branchen, 2025/); ok.match(t, /Soliditetsgrad 30 %/); ok.match(t, /Halvdelen ligger mellem 400 t\.DKK og 700 t\.DKK/); ok.doesNotMatch(t, /Likviditetsgrad \d/, "tal, der ikke er regnet ud, må ikke vises"); ok.match(t, /ikke en kreditvurdering/); ok.ok(await d.bred() <= 0, "for bred");
  const n = d.kald.length; await d.p.click('[data-bf="minAfk"]'); await d.p.waitForSelector("#rows a"); ok.ok(d.kald.slice(n).some(x => x.includes("afk=gte.15") && x.includes("433200")), "kravene blev ikke sendt"); ok.equal(await d.p.inputValue("#minAfk"), "15"); ok.equal(await d.p.locator("#rows tr").count(), 1);
  await d.gaa("#90000001"); await d.p.waitForSelector('#sammen a[href="#branche/433200"]');
});

for (const bredde of [390, 1300]) T(`Koncern: tal på kortene, aldrig lagt sammen, og manglende tal er ikke nul (${bredde})`, {inde:true, bredde}, async d => {
  await d.gaa("#koncern/90000001"); await d.p.waitForSelector(".kdm:visible");
  if (bredde === 1300){ const h = await d.p.$$eval("#kdA .kdn", l => l.filter(x => x.scrollHeight > x.clientHeight + 2).map(x => x.innerText)); ok.deepEqual(h, [], "teksten kan være på kortet"); }
  const t = await d.tekst("#koncern"); ok.match(t, /Årets resultat 2025 2\.500 t\.DKK/); ok.match(t, /Regnskab Ikke oplyst/); ok.ok(!/2\.620|3\.020/.test(t), "ingen sum");
  await d.p.selectOption("#kdM", "egenkapital"); ok.match(await d.tekst("#koncern"), /Egenkapital 2025 612 t\.DKK/);
  await d.p.selectOption("#kdM", ""); ok.equal(await d.p.locator("#koncern .kdm:visible").count(), 0);
  await d.p.locator('#koncern [data-id="c90000002"]:visible').first().click(); ok.match(await d.tekst("#kdV"), /Balancesum.*Selskabets eget regnskab/);
  ok.ok(await d.bred() <= 0); await d.p.selectOption("#kdM", "resultat"); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/kt${bredde}.png`, fullPage:true});
});

const dagen = require("./hjaelp.js").dag;
for (const bredde of [390, 1300]) T(`Analyse: regnestykker, manglende tal og de to slags gæld (${bredde})`, {bredde, tema:bredde === 390 ? "moerk" : undefined}, async d => {
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.click("[data-d=analyse]"); await d.p.waitForSelector("#an-gaeld");
  await d.p.evaluate(() => document.querySelectorAll(".anl").forEach(x => x.open = true)); const t = id => d.tekst("#an-" + id);
  ok.match(await t("indtjening"), /steget, men resultatet af driften er faldet.*Løn udgør 60,0 % af bruttofortjenesten mod 50,0 %.*EBITDA 3\.700 4\.000/);
  const g = await t("gaeld"); ok.match(g, /4\.000 t\.DKK er lån.*36,4 % af al gæld.*8,0 gange.*Gæld i alt 11\.000 6\.500 Rentebærende gæld 4\.000 1\.000 Nettorentebærende gæld 4\.000 100 Nettogæld i forhold til EBITDA 1,1 0,0/);
  ok.match(await t("arbejdskapital"), /1\.600 t\.DKK mere i den daglige drift.*Varelageret er vokset 100,0 %.*Nettoarbejdskapital 4\.000 2\.400/);
  ok.match(await t("kapital"), /Udbytteandel 20,0 % –/, "sidste års udbytte er ikke 0"); ok.match(await t("likviditet"), /Likvide beholdninger 0 900/, "et rigtigt 0 er 0");
  ok.ok(!/Vækst i omsætning|Overskudsgrad/.test(await d.tekst("#helregn")), "uden omsætning kommer de nøgletal ikke med"); ok.match(await t("historik"), /overskud i 2 af 3 år/);
  await d.p.click('#an-gaeld button:text-is("Rentebærende gæld")'); ok.match(await d.tekst("#hrV"), /Langfristet bankgæld 4\.000/); await d.p.click("[data-luk]"); ok.ok(await d.bred() <= 0);
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/ana${bredde}.png`, fullPage:true});
});
T("Banker: det nyeste år står over tabellen, når det ikke findes som datafil", {bredde:320}, async d => {
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#hrT table"); const vis = (slut, nytal) => d.p.evaluate(([slut, nytal]) => { Object.assign(helregn.dataset, {slut, nytal}); tegnRegnskab(); }, [slut, nytal]);
  ok.equal(await d.p.locator("#hrBank").count(), 0); await vis("2026-12-31", "Årets resultat: 10 t.DKK"); ok.match(await d.tekst("#hrBank"), /2026 Årets resultat: 10 t\.DKK.*kun til og med 2025/); ok.doesNotMatch(await d.tekst("#helregn"), /Vi har ikke en datafil/); ok.ok(await d.bred() <= 0);
  await vis("2025-12-31", "Årets resultat: 10 t.DKK"); ok.equal(await d.p.locator("#hrBank").count(), 0, "samme år vises ikke to gange"); await vis("2026-12-31", ""); ok.equal(await d.p.locator("#hrBank").count(), 0); ok.match(await d.tekst("#helregn"), /Vi har ikke en datafil/);
});
for (const bredde of [320, 1300]) T(`Analyse: virksomhedens egne pengestrømme (${bredde})`, {bredde, tema:bredde === 320 ? "moerk" : undefined}, async d => {
  const c = ([tag, navn, ...v]) => ({navn, niveau:0, celler:v.map(v => v == null ? null : {v:v * 1000, tag})}), faa = async (rk, id = "pengestroem") => {
    d.aendr = D => { const x = JSON.parse(JSON.stringify(D)), a = x.saet.selskab.afsnit; a.pengestroem = rk.map(c); a.passiver.push(c(["LongtermLeaseCommitments", "Leasing", 300, 200, null])); return x; };
    await d.gaa(""); await d.p.reload(); await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.click("[data-d=analyse]"); await d.p.waitForSelector("#an-gaeld"); await d.p.evaluate(() => document.querySelectorAll(".anl").forEach(x => x.open = true)); return await d.p.locator("#an-" + id).count() ? d.tekst("#an-" + id) : null; };
  const O = "CashFlowsFromUsedInOperatingActivities", I = "CashFlowsFromUsedInInvestingActivities", F = "CashFlowsFromUsedInFinancingActivities", N = "NetIncreaseDecreaseInCashAndCashEquivalents", K = "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities";
  let t = await faa([[O, "a", 2000, 1500, null], [K, "b", 800, 700, null], [I, "c", -900, -700, null], [F, "d", -300, -200, null], [N, "e", 800, 600, null]]);
  for (const x of [/Driften gav 2\.000 t\.DKK i penge\. Året før var det 1\.500/, /for 800 t\.DKK var der 1\.200 t\.DKK tilbage/, /Investeringer kostede i alt 900/, /gik 300 t\.DKK mere ud/, /betyder som regel/]) ok.match(t, x); ok.match(await d.tekst("#an-gaeld"), /Leasinggæld, langfristet 300 200/);
  if (process.env.BILLEDE) await d.p.locator("#an-pengestroem").screenshot({path:`${process.env.BILLEDE}/ps${bredde}.png`}); ok.ok(await d.bred() <= 0);
  t = await faa([[O, "a", 2000, 1500, null], [I, "c", -900, -700, null], [F, "d", -300, -200, null], [N, "e", 90, 600, null]]); ok.match(t, /passer ikke med den samlede/); ok.doesNotMatch(t, /Driften gav/);
  t = await faa([[O, "a", -400, null, null], [F, "d", 500, null, null]]); ok.match(t, /Driften brugte 400 t\.DKK/); ok.match(t, /kom 500 t\.DKK mere ind/); ok.doesNotMatch(t, /Året før|Investeringer kostede|NaN|undefined/);
  ok.equal(await faa([[O, "a", 2000, null, null]]), null, "kun ét tal er ikke en opgørelse"); ok.equal(await faa([]), null);
});
for (const bredde of [320, 1300]) T(`Mødeforberedelse: alt samlet, og hvert spørgsmål har en oplysning bag sig (${bredde})`, {inde:true, bredde}, async d => {
  d.nyheder = [{cvr:90000001, dato:dagen(-9), type:"ledelse", foer:null, efter:null}, {cvr:90000005, dato:dagen(-9), type:"ejere", foer:null, efter:null}];
  await d.gaa("#90000001"); await d.p.click('.ovl a[href^="#moede"]'); await d.p.waitForSelector("#moAn li"); const t = await d.tekst("#moede");
  for (const x of [/Seneste regnskab, til 31\.12\.2025/, /Jyske Bank/, /Mulige anledninger/, /Årets resultat er steget fra 2\.400/, /Sammenlignet med branchen/, /CVR oplyser ingen/]) ok.match(t, x);
  const n = await d.p.locator(".mospm li").count(); ok.ok(n >= 3); ok.equal(await d.p.locator(".mospm small").count(), n); ok.match(t, /Fordi: .*ledelse/i); ok.ok(await d.bred() <= 0);
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/moe${bredde}.png`, fullPage:true});
  await d.p.click("#moNote"); await d.p.waitForSelector("#pf-noter[aria-selected=true]");
  await d.gaa("#moede/90000005"); await d.p.waitForSelector("#mo-anl"); ok.match(await d.tekst("#mo-anl"), /nej tak til reklame/); ok.equal(await d.p.locator(".mospm").count(), 0);
  await d.gaa("#moede/90000002"); await d.p.waitForSelector("#mo-aar"); ok.match(await d.tekst("#mo-aar"), /2025 520 612 7 % 2024 525 612/); ok.ok(await d.bred() <= 0);
  await d.gaa("#moede/90000004"); await d.p.waitForSelector("#mo-tal"); ok.match(await d.tekst("#mo-tal"), /ikke et regnskab/);
});
T("Mødeforberedelse: hvad er sket siden sidste møde? Kun når der er et møde i loggen", {inde:true}, async d => {
  foelg(d, 90000001); const k = d.kunder[0].id, vis = async () => { await d.gaa(""); await d.gaa("#moede/90000001"); await d.p.waitForSelector("#mo-spm"); return await d.p.locator("#mo-siden").count() ? d.tekst("#mo-siden") : null; };
  const dag = n => new Date(Date.now() - n * 864e5).toISOString();
  d.nyheder = [{cvr:90000001, dato:dag(5).slice(0, 10), type:"ansatte", foer:"10", efter:"14"}, {cvr:90000001, dato:dag(60).slice(0, 10), type:"adresse", foer:"A", efter:"B"}];
  ok.equal(await vis(), null, "uden et møde vises feltet ikke");
  d.noter.push({id:901, kunde_id:k, type:"talt", tekst:"Opdigtet samtale", oprettet:dag(2)}); ok.equal(await vis(), null, "en samtale er ikke et møde");
  d.noter.push({id:902, kunde_id:k, type:"moede", tekst:"Opdigtet hemmelig note", oprettet:dag(40), moede_tid:dag(30)});
  let t = await vis(); ok.match(t, /14/); ok.doesNotMatch(t, /hemmelig/); ok.equal(await d.p.locator("#mo-siden li").count() <= 2, true, t);
  if (process.env.BILLEDE) await d.p.locator("#mo-siden").screenshot({path:process.env.BILLEDE + "/siden.png"});
  d.noter.push({id:903, kunde_id:k, type:"moede", tekst:null, oprettet:dag(1), moede_tid:dag(-3)}, {id:904, kunde_id:k, type:"moede", tekst:null, oprettet:dag(0), moede_tid:null}); t = await vis(); ok.match(t, /14/, "et møde, der ikke er holdt endnu, tæller ikke"); ok.match(await d.tekst("#moNaeste"), /Næste møde/);
  d.noter.push({id:905, kunde_id:k, type:"moede", tekst:null, oprettet:dag(9), moede_tid:dag(1)}); ok.match(await vis(), /ikke set nyt/, "det nyeste møde, der er holdt, tæller");
});
for (const bredde of [320, 1300]) T(`Møde: står øverst med kalender og bekræftelse (${bredde})`, {inde:true, bredde}, async d => {
  foelg(d, {cvr:90000001, aarsag:"kunde"}); await d.gaa("#90000001"); await d.p.click("#pf-noter"); await d.p.waitForSelector("#gemnote");
  ok.equal(await d.p.isVisible("#mTid"), false); await d.p.click("#type [data-t=moede]"); await d.p.click("#gemnote"); await d.p.waitForSelector(".mokort"); ok.match(await d.tekst(".mokort"), /mangler dato og tid/, "uden tid bliver der bedt om den øverst");
  const id = d.noter[0].id, om3 = new Date(Date.now() + 3 * 864e5).toLocaleDateString("sv-SE");
  await d.p.fill(`#mf${id}D`, om3); await d.p.click("[data-mflyt]"); ok.match(await d.tekst("#mfS" + id), /både dato og klokkeslæt/); await d.p.fill(`#mf${id}K`, "10:30"); await d.p.click("[data-mflyt]");
  await d.p.waitForSelector(".mohoved"); ok.equal(d.noter[0].moede_tid, new Date(om3 + "T10:30").toISOString()); ok.match(await d.tekst(".mogemt"), /er gemt/); ok.match(await d.tekst(".mohoved"), /kl\. 10[.:]30/);
  ok.ok(await d.p.evaluate(() => { const r = document.querySelector(".mohoved").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), "mødet er på skærmen, når det er gemt");
  ok.ok(await d.p.evaluate(() => document.querySelector(".mokort").compareDocumentPosition(document.querySelector("#note")) & 4), "mødet står over noten");
  const utc = new Date(om3 + "T10:30").toISOString(), g = new URL(await d.p.getAttribute(".mokort a:text-is('Google')", "href")), o = new URL(await d.p.locator(".mokort a:text-is('Outlook på nettet')").first().getAttribute("href"));
  ok.equal(g.searchParams.get("dates").split("/")[0], utc.replace(/[-:]|\.\d+/g, "")); ok.match(g.searchParams.get("text"), /^Møde: /); ok.equal(o.searchParams.get("startdt"), utc);
  await d.p.fill("#bek" + id, "Opdigtet & egen tekst\nlinje 2"); for (const [m, felt] of [["gmail", "body"], ["outlook", "body"], ["program", "body"]]) ok.equal(new URL(await d.p.getAttribute(`[data-m=${m}]`, "href")).searchParams.get(felt), "Opdigtet & egen tekst\r\nlinje 2", m);
  if (process.env.BILLEDE) await d.p.locator("#mit").screenshot({path:process.env.BILLEDE + `/moede-${bredde}.png`});
  const [fil] = await Promise.all([d.p.waitForEvent("download"), d.p.click("[data-mics]:text-is('Apple')")]), s = fs.readFileSync(await fil.path(), "utf8"); ok.match(s, /DTSTART:\d{8}T\d{6}Z/); ok.match(s, /SUMMARY:Møde: /);
  await d.p.click("text=Flyt mødet"); await d.p.fill(`#mf${id}K`, "13:00"); await d.p.click("[data-mflyt]"); await d.p.waitForFunction(() => /kl\. 13/.test(document.querySelector(".mohoved")?.textContent || ""));
  ok.ok(await d.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await d.gaa("#watchlist"); await d.p.reload(); await d.p.waitForSelector(".mokom .blad"); if (process.env.BILLEDE) await d.p.locator("#morgen").screenshot({path:process.env.BILLEDE + `/morgen-${bredde}.png`});
  await d.gaa("#watchlist/opfoelgning"); await d.p.waitForFunction(() => /Kommende møder/.test(document.querySelector("#opfDatoer").textContent));
});
T("Kildetekst: CVR's vilkår bliver nævnt, og vi ligner ikke myndigheden", {bredde:320}, async d => { await d.gaa(""); const t = await d.tekst("footer"); ok.match(t, /vilkår for brug af danske offentlige data/); ok.match(t, /ikke en del af Erhvervsstyrelsen/); ok.ok(await d.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.BILLEDE) await d.p.locator("footer").screenshot({path:process.env.BILLEDE + "/bund.png"}); });
T("Mødeforberedelse: kræver login", {}, async d => { await d.gaa("#moede/90000001"); ok.match(await d.tekst("#moede"), /Log ind/); ok.equal(d.kald.filter(x => /kunder|radar_poster|nyheder/.test(x)).length, 0); });

for (const bredde of [320, 1300]) T(`Opdag nye virksomheder: filtre, ingen dubletter, ingen reklamebeskyttede, og gem på listen (${bredde})`, {inde:true, bredde}, async d => {
  await d.gaa("#watchlist/muligheder"); await d.p.waitForSelector("#kompas .kfind"); d.langsom = 1; await d.p.click("[data-o=opdag]"); await d.p.waitForSelector("#opL > li");
  const c = () => d.p.$$eval("#opL > li", l => l.map(x => Number(x.dataset.c))), vaelg = async (k, v) => { await d.p.selectOption(`[data-op2=${k}]`, v); await d.p.waitForFunction(() => !/Henter/.test(opInfo.textContent)); };
  ok.deepEqual((await c()).sort(), [90000001, 90000002, 90000009], "beskyttet, under lukning og gammelt regnskab må ikke være med"); let t = await d.tekst("#opdag"); ok.match(t, /Viser 3 virksomheder/); ok.match(t, /Materielle anlæg er steget fra 1\.000 t\.DKK til 3\.000 t\.DKK \(\+2\.000 t\.DKK, \+200 %\)/); ok.match(t, /faldet fra 900 t\.DKK til -100 t\.DKK/); ok.match(t, /arbejdssted i CVR det sidste halve år: Aarhus/);
  ok.equal(await d.p.locator('[data-c="90000001"] .kemne').count(), 9); ok.match(t, /Lager og penge til gode fra salg, minus gæld til leverandører, er steget fra 4\.476 t\.DKK til 5\.615 t\.DKK \(\+1\.139 t\.DKK, \+25 %\)/); ok.match(t, /Årets resultat er faldet 3 år i træk, fra 900 t\.DKK til 300 t\.DKK/); ok.match(t, /faldet fra 1\.000 t\.DKK til 400 t\.DKK \(−600 t\.DKK, −60 %\)/); ok.match(t, /Kortfristet gæld er 2\.600 t\.DKK, og omsætningsaktiverne er 2\.000 t\.DKK/); ok.match(t, /Egenkapitalen er uændret 3\.000 t\.DKK/); ok.match(t, /Foreslået udbytte er 1\.500 t\.DKK\. Året før var det 0 t\.DKK/); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/op${bredde}.png`, fullPage:true});
  await vaelg("emne", "ledelse"); ok.deepEqual(await c(), [90000009]); ok.match(await d.tekst("#opL"), /Direktionen eller bestyrelsen er ændret.*Kilde: CVR\. Skiftet/); ok.ok(!await d.p.isVisible("[data-op2=mindst]"));
  await vaelg("emne", "netto"); ok.deepEqual(await c(), [90000001]); await vaelg("emne", "ansatte"); ok.deepEqual(await c(), [90000009]); ok.ok(!await d.p.isVisible("[data-op2=mindst]")); await vaelg("emne", "");
  await vaelg("mindst", "5000"); ok.deepEqual(await c(), []); ok.match(await d.tekst("#opInfo"), /Ingen passer/); await vaelg("mindst", "1000"); ok.deepEqual((await c()).sort(), [90000001, 90000002]); await vaelg("mindst", "");
  await vaelg("omr", "k-AARHUS"); ok.deepEqual(await c(), [90000009]); await vaelg("omr", "dk"); await vaelg("hoved", "41-43"); await vaelg("kode", "433200"); ok.deepEqual((await c()).sort(), [90000001, 90000002]); await vaelg("hoved", "");
  await d.p.click("#opdag .ark summary"); await vaelg("dage", "30"); ok.deepEqual((await c()).sort(), [90000002, 90000009]); await vaelg("ans", "1-9"); ok.deepEqual(await c(), [90000002]); await vaelg("ans", ""); await vaelg("dage", "");
  await d.p.click('#opdag [data-gem="90000001"]'); await d.p.waitForSelector('#opdag [data-gem="90000001"]:text("★")'); ok.deepEqual(d.kunder.map(k => k.cvr), [90000001]); await d.p.click("[data-o=mine]"); await d.p.waitForSelector('#kompas [data-c="90000001"]');
  // Eget udgangspunkt: gemmes i browseren, bruges næste gang, tåler et valg der ikke findes mere, og kan slettes
  await d.p.click("[data-o=opdag]"); await vaelg("ans", "1-9"); await d.p.click("#opHusk"); await d.p.waitForFunction(() => !/Gemmer/.test(opHuskTxt.textContent)); ok.match(await d.tekst(".ophusk"), /Du starter altid med disse valg/); if (process.env.BILLEDE) await d.p.locator("#opdag").screenshot({path:`${process.env.BILLEDE}/ophusk.png`});
  const frisk = async g => { if (g) await d.p.evaluate(g => localStorage.setItem("opstart", JSON.stringify(g)), g); await d.p.reload(); await d.p.click("[data-o=opdag]"); await d.p.waitForFunction(() => window.opInfo && !/Henter/.test(opInfo.textContent)); return d.p.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-op2]")].map(x => [x.dataset.op2, x.value]))); };
  ok.equal((await frisk()).ans, "1-9"); ok.deepEqual(await c(), [90000002]);
  const x = await frisk({emne:"findes-ikke", ans:"10-49", omr:"k-VÆK", bal:7, kode:"999999"}); ok.deepEqual([x.emne, x.ans, x.omr, x.bal, x.kode], ["", "10-49", "dk", "", ""], "et gemt valg, der ikke findes mere, bliver sprunget over");
  await d.p.click("#opGlem"); ok.equal(await d.p.evaluate(() => localStorage.getItem("opstart")), null); ok.match(await d.tekst(".ophusk"), /slettet/); ok.equal((await frisk()).ans, ""); ok.ok(await d.bred() <= 0);
  // Valgene følger med ens login, når kolonnen findes
  const gem = k => d.p.evaluate(k => localStorage.getItem(k), k), txt = async re => d.p.waitForFunction(s => new RegExp(s).test(opHuskTxt.textContent), re);
  d.opstart = null; await d.p.click("#opdag .ark summary"); await vaelg("ans", "1-9"); ok.equal(await gem("opsynk"), null); await d.p.click("#opHusk"); await txt("også på dine andre enheder"); ok.equal(d.opstart.ans, "1-9");
  await d.p.evaluate(() => { localStorage.removeItem("opstart"); localStorage.removeItem("opsynk"); }); ok.equal((await frisk()).ans, "1-9", "en ny enhed får valgene");
  d.opstart = {ans:"10-49"}; ok.equal((await frisk()).ans, "10-49", "ændret på en anden enhed");
  d.opstart = null; ok.equal((await frisk()).ans, "", "slettet på en anden enhed"); ok.equal(await gem("opstart"), null);
  await d.p.click("#opdag .ark summary"); await vaelg("ans", "1-9"); await d.p.click("#opHusk"); await txt("andre enheder"); d.opstart = undefined; await d.p.click("#opGlem"); await txt("blev ikke slettet"); ok.ok(await gem("opstart")); d.opstart = {ans:"1-9"}; await d.p.click("#opGlem"); await txt("er slettet"); ok.equal(d.opstart, null);
  await d.p.evaluate(() => lukLogin()); ok.equal(await d.p.evaluate(() => opdag.textContent), "");
});
T("Gemte søgninger: de nye viser, hvorfor de passer", {inde:true, bredde:320}, async d => {
  const l = [{id:7, navn:"Med overskud", krav:{minRes:"100"}, kendt:{90000002:202012}, set_den:dagen(-5) + "T08:00:00Z", oprettet:dagen(-9)}];
  await d.c.route("**/rest/v1/soegninger*", r => r.fulfill({status:200, headers:{"access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*"}, contentType:"application/json", body:JSON.stringify(r.request().method() === "GET" ? l : [])}));
  await d.gaa("#watchlist/soegninger"); await d.p.waitForSelector(".gsl > li"); await d.p.click('.gsl > li:has(a[href="#90000001"]) summary'); const t = await d.tekst('.gsl > li:has(a[href="#90000001"])');
  ok.match(t, /Ny på listen/); ok.match(t, /Resultat fra 100 t\.DKK.*Virksomheden: 2\.500 t\.DKK/); ok.equal(await d.p.locator('.gsl a[href="#90000005"]').count(), 0, "reklamebeskyttede må ikke være med"); ok.ok(await d.p.locator(".gsl > li").count() <= 5); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/gs.png`, fullPage:true});
});
T("Muligheder: ledelse og ejere, nyt regnskab og faldende indtjening hos dem, man følger", {inde:true, bredde:390}, async d => {
  d.kunder.push({id:900, cvr:90000001, aarsag:null, opfoelg:null, lister:[], oprettet:new Date(0).toISOString()}); d.nyheder = [["ledelse", dagen(-2)], ["ledelse", dagen(-9)], ["ejere", dagen(-3)]].map(([type, dato]) => ({cvr:90000001, dato, type, foer:null, efter:null}));
  await d.gaa("#watchlist/muligheder"); await d.p.waitForSelector(".kemne"); await d.p.click("[data-ke=folk]"); ok.equal(await d.p.locator(".kemne li").count(), 3); ok.match(await d.tekst("#kompas"), /Ændring i ejerne/);
  const s = await d.p.evaluate(() => { const r = {cvr_nummer:1, periode_slut:"2025-12-31", branchekode:"433200"}, p = {nye_poster:true, periode_start:"2025-01-01", periode_slut:"2025-12-31", valuta:"DKK", resultat:100, resultat_f:900, ansatte:12, ansatte_f:9, bankgaeld:900, bankgaeld_f:0};
    return [signaler(r, p), signaler(r, {...p, resultat:null, ansatte_f:null}), signaler(r, {...p, periode_start:"2025-07-01"}), signaler(r, {...p, valuta:"EUR"})].map(l => l && l.map(x => x.id)); });
  ok.deepEqual(s, [["fald", "ansatte"], [], null, null], "manglende tal, kort år og anden valuta giver ingen ændringer");
});

for (const bredde of [320, 1300]) T(`Branchesiden: størrelser, udvikling, regioner og størst fremgang (${bredde})`, {bredde}, async d => {
  await d.gaa("#branche/433200"); await d.p.waitForSelector("#bsStr"); let t = await d.tekst("#brside"); ok.match(t, /58 % gik frem, og 37 % gik tilbage/); ok.match(t, /190 selskaber med to hele regnskabsår/); ok.match(t, /Egenkapital 900 t\.DKK/); ok.match(t, /Midtjylland 90 selskaber 31 % – 5 %/); ok.match(t, /Fra 900 t\.DKK til -300 t\.DKK/); ok.match(t, /Reklamebeskyttet/); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/br${bredde}.png`, fullPage:true});
  await d.p.selectOption("#bsStr", "10"); ok.match(await d.tekst("#bsStrT"), /Soliditetsgrad 38 %.*60 selskaber/); await d.p.selectOption("#bsStr", "50"); ok.match(await d.tekst("#bsStrT"), /for få med 50 ansatte/);
  await d.gaa("#branche/433410"); await d.p.waitForSelector("#brside .intro"); ok.doesNotMatch(await d.tekst("#brside"), /gik frem|NaN|undefined/);
  await d.gaa("#90000001"); await d.p.click("#smKnap"); await d.p.waitForSelector("#smStr .bench"); ok.match(await d.tekst("#smStr"), /10 til 49 ansatte.*Midten er 38 %.*60 selskaber/); ok.ok(await d.bred() <= 0, "for bred");
});
T("Søgningen siger til, når den er langsom, og kan prøves igen", {}, async d => {
  await d.gaa("#soeg"); await d.p.waitForSelector("#rows a"); let nede = true; await d.c.route("**/rest/v1/radar_alle*", async r => { if (!nede) return r.fallback(); await new Promise(ok => setTimeout(ok, 5000)); await r.fulfill({status:500, headers:{"access-control-allow-origin":"*"}, contentType:"application/json", body:'{"message":"canceling statement due to statement timeout"}'}); });
  await d.p.fill("#q", "Prøve"); await d.p.press("#q", "Enter"); await d.p.waitForFunction(() => /længere lige nu/.test(info.textContent)); await d.p.waitForSelector("#soegIgen", {timeout:20000}); nede = false; await d.p.click("#soegIgen"); await d.p.waitForSelector("#rows a"); ok.equal(await d.p.locator("#soegIgen").count(), 0);
});

T("Søg med egne ord: hverdagssprog bliver ikke gættet forkert", {bredde:390}, async d => {
  await soeg(d); const sig = async t => { await d.p.fill("#daQ", t); await d.p.click("#daKnap"); await d.p.waitForFunction(() => !/Læser/.test(document.getElementById("daSvar").textContent)); return d.tekst("#daSvar"); }; await sig("tømrere i Silkeborg");
  const L = t => d.p.evaluate(t => laesDansk(t), t);
  for (const [t, f, so] of [["firmaer uden gæld", {minSol:"90"}], ["virksomheder der vokser hurtigt", {minVaekst:"0"}, "vaekst"], ["de største arbejdsgivere i Silkeborg", {sted:"Silkeborg"}, "ansatte"], ["bedste virksomheder i Silkeborg", {sted:"Silkeborg"}, "resultat"], ["overskud over en halv million", {minRes:"500"}], ["overskud på 2 mio", {minRes:"2000"}], ["ansatte over 50", {minAns:"51"}], ["50 ansatte", {minAns:"50"}], ["virksomheder uden ansatte", {maxAns:"0"}],
    ["kunder hos Jyske Bank", {bank:"Jyske Bank"}], ["fra før 1980", {tilAar:"1979"}], ["virksomheder der har tabt penge", {maxRes:"-1"}], ["tømrere i Silkeborg uden konkurs", {udenForm:"PROC", sted:"Silkeborg", branche:"433200"}], ["pizzeria", {branche:"56"}], ["banker i Silkeborg", {sted:"Silkeborg", branche:"641900"}], ["solide virksomheder i Silkeborg", {minSol:"40", sted:"Silkeborg"}], ["mindre virksomheder i Silkeborg", {minAns:"10", maxAns:"49", sted:"Silkeborg"}]]){ const x = await L(t); ok.deepEqual(x.f, f, t); ok.equal(x.sorter?.col, so, t); ok.deepEqual(x.ukendt, [], t); }
  for (const [t, re] of [["virksomheder med faldende overskud", /ikke på fald/], ["konkursramte virksomheder", /Konkurser/], ["negativ egenkapital", /Negativ egenkapital/], ["virksomheder nær mig", /Nær mig/], ["virksomheder i Nordsjælland", /Nordsjælland/], ["landbrug med stor gæld", /Stor gæld/], ["udbytte over 1 mio", /Udbytte/]]){ const x = await L(t); ok.match(x.kanIkke.join(), re, t); ok.ok(!x.f.positiv && !x.f.maxRes, t); }
  let x = await L("virksomheder i Silkeborg og Aarhus"); ok.equal(x.f.sted, "Silkeborg"); ok.match(x.kanIkke.join(), /ikke i Aarhus/);
  ok.match(await sig("flest ansatte i Silkeborg"), /Øverst står dem med flest ansatte/); await d.p.waitForTimeout(400); ok.ok(d.kald.some(x => /order=ansatte\.desc/.test(decodeURIComponent(x)))); ok.match(await sig("flest ansatte"), /Rækkefølgen\. Den kræver/); ok.ok(await d.bred() <= 0);
});
T("Søg med dine egne ord: sætninger bliver til de rigtige filtre", {}, async d => {
  await soeg(d); const L = (t, o) => d.p.evaluate(([t, o]) => { const x = laesDansk(t, o); return x; }, [t, o]);
  for (const [t, f] of [
    ["Find produktionsvirksomheder i Midtjylland med over 20 ansatte og positiv indtjening.", {minAns:"21", positiv:true, omr:"r-midtjylland", branche:"10-33"}],
    ["Find virksomheder i Silkeborg Kommune med høj egenkapital og lav gældsætning.", {minEk:"5000", minSol:"40", sted:"Silkeborg Kommune"}],
    ["Find tømrervirksomheder, der har haft overskud fem år i træk.", {traek:"5", branche:"433200"}],
    ["Find virksomheder med stigende anlægsinvesteringer og voksende bankgæld.", {minAnlV:"10", minBankV:"10"}],
    ["malere i Aarhus med mellem 5 og 10 ansatte", {minAns:"5", maxAns:"10", sted:"Aarhus", branche:"433410"}],
    ["ApS med egenkapital over 2 mio. kr. og resultat på mindst 500.000 kr", {minEk:"2000", minRes:"500", form:"ApS"}],
    ["balance mellem 1,5 og 10 mio", {minBal:"1500", maxBal:"10000"}], ["resultat over 750", {minRes:"750"}], ["mere end 3 millioner i overskud", {minRes:"3000"}],
    ["aktieselskaber uden holding stiftet efter 2015", {uden:"6421", fraAar:"2016", form:"AS"}], ["soliditetsgrad over 35 % på Sjælland", {minSol:"35", omr:"sjaelland"}], ["mellemstore it-virksomheder", {minAns:"50", maxAns:"249", branche:"61-63"}],
    ["højst 9 ansatte i 8600", {maxAns:"9", sted:"8600"}], ["underskud i region sjælland uden enkeltmandsvirksomheder", {udenForm:"ENK", maxRes:"-1", omr:"r-sjaelland"}]]) ok.deepEqual((await L(t)).f, f, t);
  for (const [t, f] of [["virksomheder i Silkeborg med likvide midler over 5 mio. kr.", {minLikvider:"5000", sted:"Silkeborg"}], ["over 2 mio i værdipapirer", {minPapir:"2000"}], ["mange værdipapirer og høj likviditet", {minPapir:"1000", minLikv:"150"}]]) ok.deepEqual((await L(t)).f, f, t);
  { const y = await L("likvide midler over 5 mio og mange værdipapirer", {penge:false, papir:false}); ok.deepEqual(y.f, {}); ok.equal(y.kanIkke.length, 2); }
  ok.deepEqual((await L("virksomheder med stigende gæld")).f, {minGaeldV:"10"}); let x = await L("virksomheder med stigende bankgæld", {bankv:false}); ok.deepEqual(x.f, {minGaeldV:"10"}); ok.match(x.kanIkke.join(), /Bankgæld for sig/);
  ok.equal((await L("virksomheder med voksende varelager i Silkeborg")).f.minLagerV, "10"); x = await L("virksomheder med stigende varelager", {lagerv:false}); ok.deepEqual(x.f, {}); ok.match(x.kanIkke.join(), /varelager kan ikke søges endnu/);
  x = await L("virksomheder med stigende bankgæld og høj likviditet", {noegle:false, bankv:false, traek:true}); ok.deepEqual(x.f, {}); ok.equal(x.kanIkke.length, 2, "tal, der ikke er klar, må ikke blive søgt på");
  x = await L("tømrere inden for 20 km fra Silkeborg med omsætning over 5 mio"); ok.equal(x.kanIkke.length, 1); ok.deepEqual([x.f.sted, x.f.km, x.f.branche, x.f.minRes], ["Silkeborg", "20", "433200", undefined]); ok.deepEqual(x.ukendt, []);
  x = await L("virksomheder højst 15 km fra 8600"); ok.deepEqual(x.f, {sted:"8600", km:"20"}); ok.match(x.valgt.join(), /inden for 20 km/); x = await L("virksomheder inden for 80 km af Silkeborg"); ok.deepEqual(x.f, {sted:"Silkeborg"}); ok.match(x.kanIkke.join(), /Mere end 50 km/);
  x = await L("virksomheder inden for 20 km"); ok.deepEqual(x.f, {}); ok.match(x.kanIkke.join(), /uden en by/);
  x = await L("tømrere på Fyn, men ikke i Jylland"); ok.deepEqual([x.f.omr, x.kanIkke.length], ["fyn", 1], "et fravalgt sted må aldrig blive søgt på"); ok.deepEqual((await L("ikke i Silkeborg")).f, {}); ok.equal((await L("dyrlæger på Bornholm")).f.omr, "k-BORNHOLM");
  x = await L("sjove tømrere der ikke vil have lån"); ok.deepEqual(x.ukendt, ["sjove", "ikke", "have", "lån"], "det, vi ikke forstår, bliver sagt højt"); ok.deepEqual((await L("<b>blabla</b>")).f, {});
});
for (const bredde of [320, 1300]) T("Søg med dine egne ord: viser, hvad den søger på, og kan rettes " + bredde, {bredde}, async d => {
  await soeg(d); const n = d.kald.length; await d.p.fill("#daQ", "Tømrere i Silkeborg med over 5 ansatte og flotte biler"); await d.p.click("#daKnap"); await d.p.waitForFunction(() => /Vi søger på/.test(document.querySelector("#daSvar").textContent)); await d.p.waitForTimeout(500);
  const t = await d.tekst("#daSvar"); ok.match(t, /Ansatte fra 6/); ok.match(t, /Sted "Silkeborg"/); ok.match(t, /forstod vi ikke: “flotte”\. “biler”/); ok.equal(await d.p.inputValue("#minAns"), "6"); ok.ok(d.kald.slice(n).some(x => x.includes("ansatte=gte.6") && x.includes("433200")), "kravene blev ikke sendt"); ok.ok(await d.bred() <= 0);
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/da${bredde}.png`}); await d.p.click('[data-fjern="minAns"]'); ok.equal(await d.p.inputValue("#minAns"), "");
  await d.p.fill("#daQ", "hej med dig"); await d.p.press("#daQ", "Enter"); await d.p.waitForFunction(() => /ingen krav/.test(document.querySelector("#daSvar").textContent)); ok.equal(await d.p.inputValue("#branche") !== "", true, "den gamle søgning bliver stående");
});
T("Watchlist: bliver en virksomhed reklamebeskyttet, efter den er gemt, forsvinder kontakt og signaler", {inde:true}, async d => {
  d.kunder.push({id:900, cvr:90000005, aarsag:null, opfoelg:null, lister:[], oprettet:new Date(0).toISOString()}); await d.gaa("#90000005"); await d.p.click("#pf-noter"); await d.p.waitForSelector("#grund");
  ok.equal(await d.p.inputValue("#grund"), "overblik"); ok.equal(await d.p.locator("#type").count(), 0); ok.equal(await d.p.locator('#mit a[href^="#moede/"]').count(), 0); ok.match(await d.tekst("#mit"), /sagt nej tak til reklame/); await d.p.waitForTimeout(300); ok.equal(await d.tekst("#sig"), "");
});
T("Opfølgning: kalenderfilen har dato og navn, men ingen noter", {inde:true}, async d => {
  d.kunder.push({id:900, cvr:90000001, aarsag:null, opfoelg:"2031-01-31", lister:[], oprettet:new Date(0).toISOString()}); await d.gaa("#watchlist/opfoelgning"); await d.p.waitForSelector("#icsHent");
  const [fil] = await Promise.all([d.p.waitForEvent("download"), d.p.click("#icsHent")]); ok.match(fil.suggestedFilename(), /\.ics$/); const s = fs.readFileSync(await fil.path(), "utf8");
  ok.match(s, /DTSTART;VALUE=DATE:20310131\r\nDTEND;VALUE=DATE:20310201\r\n/); ok.match(s, /SUMMARY:Følg op: Prøve Tømrer ApS\r\n/); ok.doesNotMatch(s, /DESCRIPTION|[^\r]\n/); ok.ok(s.split("\r\n").every(l => Buffer.byteLength(l) <= 75));
  ok.match(await d.p.evaluate(() => icsLav([{cvr:1, opfoelg:"2031-12-31", r:{navn:"A; B, C\\D"}}])), /DTEND;VALUE=DATE:20320101[\s\S]*A\\; B\\, C\\\\D/);
});
for (const bredde of [320, 1300]) T("Erhvervspulsen: tal, kurve, sted og kommuner, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puKurve"); let t = await d.tekst("#puside");
  ok.match(t, /Nye\s*180\s*\+50 % mod året før/); ok.match(t, /Lukkede\s*144\s*Som året før/); ok.match(t, /\+36\s*Flere nye end lukkede/); ok.match(t, /Nr\. 1 af 2 kommuner/);
  ok.match(t, /Bygge og anlæg\s*90\s*\+50 %/); ok.doesNotMatch(t, /Landbrug|NaN|undefined|Infinity/, "under fem i alt bliver ikke vist"); ok.match(t, /Efter konkurs\s*24\s*\+20 % mod året før/); ok.match(t, /Ophørt på anden vis\s*120/);
  ok.match(t, /er ikke med, for den er ikke slut\. Indtil nu: 2 nye og 1 lukkede/);
  const u = await d.tekst("#puUnder"); ok.match(u, /Under konkurs\s*12\s*Under frivillig likvidation\s*3\s*I alt\s*15/); ok.match(u, /Bygge og anlæg\s*6/); ok.doesNotMatch(u, /Landbrug|rekonstruktion/, "under fem og nul bliver ikke vist"); ok.match(u, /Enkeltmandsvirksomheder er ikke talt med/);
  const r = await d.p.locator("#puKurve").boundingBox(); await d.p.locator("#puKurve").scrollIntoViewIfNeeded(); await d.p.locator("#puKurve").click({position:{x:1, y:r.height / 2}}); ok.match(await d.tekst("#puLaes"), /: 10 nye og 12 lukkede/);
  ok.equal(await d.p.locator("#puside tbody tr").first().isVisible(), false); ok.ok(await d.bred() <= 0); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/pu${bredde}.png`, fullPage:true});
  await d.p.selectOption("#puSted", "dk"); await d.p.waitForFunction(() => /hele Danmark/.test(document.querySelector("#puside .intro").textContent)); t = await d.tekst("#puside"); ok.match(t, /Mest op\s*Silkeborg\s*\+50 %/); ok.match(t, /Mest ned\s*Aarhus\s*−50 %/); ok.match(d.p.url(), /#puls\/dk$/);
  await d.p.click('#puside .puk a[href$="k-AARHUS"]'); await d.p.waitForFunction(() => /Aarhus/.test(document.querySelector("#puside .intro")?.textContent || "")); ok.ok(await d.bred() <= 0); ok.match(await d.tekst("#puUnder"), /Ingen selskaber i Aarhus/i);
  await d.p.selectOption("#puSted", "r-midtjylland"); await d.p.waitForFunction(() => /Midtjylland/.test(document.querySelector("#puside .intro")?.textContent || "")); ok.equal(await d.p.locator("#puUnder").count(), 0, "mangler tallene, må der ikke stå nul");
});
for (const bredde of [320, 390, 1300]) T("Erhvervspulsen: tryk på en linje, og se selskaberne, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puUnder .pusd"); ok.equal(d.kald.filter(x => /lukkede=|proces=eq/.test(x)).length, 0, "intet hentes, før nogen trykker");
  const U = '#puUnder [data-k="konkurs"]:not([data-g])', G = '#puUnder [data-g="41-43"]', L = '#puside [data-s="l"][data-k="konkurs"]'; await d.p.focus(U + " summary"); await d.p.keyboard.press("Enter"); await d.p.waitForSelector(U + " li a");
  let t = await d.tekst(U + " .pusl"); ok.match(t, /Prøve Konkurs ApS.*Siden 01\.06\.2026/); ok.doesNotMatch(t, /Prøve Tømrer|null|undefined|Vis flere/); ok.match(d.kald.find(x => /proces=eq\.konkurs/.test(x)), /kommune=in\.\("SILKEBORG"\)/);
  await d.p.click(G + " summary"); await d.p.waitForSelector(G + " .pusl > *:not(.puv)"); ok.match(d.kald.filter(x => /proces=eq\.konkurs/.test(x)).at(-1), /or=\(branchekode\.like\.41\*,branchekode\.like\.42\*,branchekode\.like\.43\*\)/);
  await d.p.click(L + " summary"); await d.p.waitForSelector(L + " li a"); ok.equal(await d.p.locator(L + " .pusl li").count(), 25); ok.match(d.kald.at(-1), /lukkede=konkurs&sted=k-SILKEBORG&til=\d{4}-\d\d&spring=0/); t = await d.tekst(L + " .pusl"); ok.match(t, /Lukket Prøve 1 ApS ?Reklamebeskyttet ?Anpartsselskab · Silkeborg · Lukket 03\.11\.2026/);
  await d.p.click(L + " [data-pm]"); await d.p.waitForFunction(s => document.querySelectorAll(s).length === 27, L + " .pusl li"); ok.match(await d.tekst(L + " li:last-child"), /Åbnet igen/); ok.equal(await d.p.locator(L + " [data-pm]").count(), 0); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.locator("#puside .puto").screenshot({path:`${process.env.BILLEDE}/pl${bredde}.png`});
  const A = '#puside [data-k="andet"]'; await d.p.click(A + " summary"); await d.p.waitForSelector(A + " .note"); ok.match(await d.tekst(A + " .pusl"), /120 enkeltmandsvirksomheder står ikke på listen/);
  await d.p.click(A + " summary"); await d.p.click(L + " summary"); await d.p.click(L + " summary"); await d.p.click(L + " li a"); await d.p.waitForFunction(() => location.hash === "#91000000"); await d.p.goBack(); await d.p.waitForSelector(L + "[open] li a", {timeout:8000});
  d.lukFejl = true; const T2 = A; await d.gaa("#puls/k-SILKEBORG"); await d.p.click(T2 + " summary"); await d.p.waitForSelector(T2 + " [data-pm]"); ok.match(await d.tekst(T2 + " .pusl"), /kan ikke hentes lige nu/); d.lukFejl = false; await d.p.click(T2 + " [data-pm]"); await d.p.waitForFunction(s => /enkeltmandsvirksomheder/.test(document.querySelector(s).textContent), T2 + " .pusl");
});
for (const bredde of [320, 1300]) T("Erhvervspulsen: hvor går det frem, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puFrem"); let t = await d.tekst("#puFrem");
  ok.match(t, /60 % af selskaberne i Silkeborg.{0,10} fik et bedre resultat end året før\. 17 % fik et dårligere/); ok.match(t, /Nr\. 1 af 2 kommuner/); ok.match(t, /60 selskaber med regnskab, der slutter i 2025/); ok.match(t, /Flest gik frem\s*Bygge og anlæg\s*80 %\s*af 25/); ok.match(t, /Færrest gik frem\s*[^%]+30 %\s*af 20/); ok.doesNotMatch(t, /NaN|undefined/);
  ok.ok(await d.bred() <= 0); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/fr${bredde}.png`, fullPage:true});
  await d.p.selectOption("#puSted", "dk"); await d.p.waitForFunction(() => /hele Danmark/.test(document.querySelector("#puside .intro")?.textContent || "")); t = await d.tekst("#puFrem"); ok.match(t, /Kommuner\s*Flest gik frem\s*Silkeborg\s*60 %\s*af 60\s*Færrest gik frem\s*Aarhus\s*25 %\s*af 40/); ok.ok(await d.bred() <= 0);
  ok.equal(await d.p.locator('#puFrem a[href="#branche/433200"]').count(), 1); await d.p.click('#puFrem .puk a[href$="k-AARHUS"]'); await d.p.waitForFunction(() => /Aarhus/.test(document.querySelector("#puside .intro")?.textContent || "")); ok.match(await d.tekst("#puFrem"), /Nr\. 2 af 2/); ok.doesNotMatch(await d.tekst("#puFrem"), /Brancher/);
  await d.p.route(/toplister\/fremgang\.json/, r => r.fulfill({status:400, body:"{}"})); await d.p.reload(); await d.p.waitForSelector("#puKurve"); ok.equal(await d.p.locator("#puFrem").count(), 0, "mangler filen, vises resten");
});
for (const bredde of [320, 1300]) T("Erhvervspulsen: ansatte på arbejdspladserne, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puAnsatte"); let t = await d.tekst("#puAnsatte");
  for (const x of [/44\.000 ansatte i Silkeborg/, /i september 2026/, /\+10,0 % mod året før\. Det er cirka 4\.000 flere\. Nr\. 1 af 2 kommuner/, /juli, august og september/, /7\.600 −5,0 %/, /4\.400 \+10,0 %/, /September 2026: 44\.000 ansatte/]) ok.match(t, x);
  ok.doesNotMatch(t, /NaN|undefined|Mest op/); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#puAnsatte").screenshot({path:`${process.env.BILLEDE}/an${bredde}.png`});
  const k = await d.p.locator("#paKurve").boundingBox(); await d.p.locator("#paKurve").scrollIntoViewIfNeeded(); await d.p.locator("#paKurve").hover({position:{x:1, y:k.height / 2}}); ok.match(await d.tekst("#paLaes"), /Oktober 2023: 40\.000/); ok.match(await d.tekst("#puLaes"), /nye og/);
  await d.p.selectOption("#puSted", "dk"); await d.p.waitForFunction(() => /hele Danmark/.test(document.querySelector("#puAnsatte .brudv")?.textContent)); t = await d.tekst("#puAnsatte"); ok.match(t, /3\.030\.000 ansatte/); ok.match(t, /Mest op Silkeborg \+10,0 %/); ok.match(t, /Mest ned Aarhus −5,0 %/); ok.doesNotMatch(t, /Lejre/, "et spring i CVR er ikke vækst");
  t = await d.p.evaluate(async () => { const x = document.createElement("div"); x.innerHTML = puAnsatte({...await (await fetch(SUPABASE_URL + "/storage/v1/object/public/toplister/beskaeftigelse.json")).json(), spring:{"k-SILKEBORG":["2026-07", 26]}}, "k-SILKEBORG", new Set()); return x.textContent; }); ok.match(t, /I juli 2026 steg tallet 26 % på én måned/); ok.doesNotMatch(t, /Nr\. \d/);
});

for (const bredde of [320, 1300]) T("Erhvervspulsen: kapitalforhøjelser, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puKapital"); const t = await d.tekst("#puKapital");
  ok.match(t, /Forhøjelser 144 \+20 % mod året før/i, "den nyeste hele måned og den, vi er i, må ikke tælle med"); ok.match(t, /Nedsættelser 3 Ingen året før/i); ok.match(t, /Bygge og anlæg 60 \+50 % Handel 9 –/); ok.doesNotMatch(t, /Industri|NaN|undefined|999|DKK/);
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#puKapital").screenshot({path:`${process.env.BILLEDE}/ka${bredde}.png`});
  await d.p.selectOption("#puSted", "k-AARHUS"); await d.p.waitForFunction(() => /Aarhus/.test(document.querySelector("#puside .intro")?.textContent)); ok.equal(await d.p.locator("#puKapital").count(), 0);
});

for (const bredde of [320, 1300]) T("Erhvervspulsen: skift i ledelse og ejere, bredde " + bredde, {bredde, tema:bredde === 320 ? "moerk" : "lys"}, async d => {
  await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puSkift"); let t = await d.tekst("#puSkift");
  ok.match(t, /fra 03\.10\.2026 til 01\.01\.2027/); ok.match(t, /Skift i ledelsen 90 3,0 % af selskaberne\. Hele landet: 2,5 %/i); ok.match(t, /Skift i ejerne 30 1,0 %/i); ok.match(t, /Handel 5,0 % 30 0,8 % 5 Bygge og anlæg 2,0 % 10/); ok.doesNotMatch(t, /NaN|undefined|Størst andel/);
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.locator("#puSkift").screenshot({path:`${process.env.BILLEDE}/sk${bredde}.png`});
  await d.p.selectOption("#puSted", "dk"); await d.p.waitForFunction(() => /hele Danmark/.test(document.querySelector("#puSkift .note")?.textContent)); t = await d.tekst("#puSkift");
  ok.match(t, /Størst andel Silkeborg 3,0 %/); ok.match(t, /Mindst andel Aarhus 0,5 %/); ok.doesNotMatch(t, /Læsø|Hele landet:/, "små kommuner er ikke med i rækkefølgen");
});

T("Erhvervspulsen: uden tal for ansatte vises resten stadig", {}, async d => {
  await d.p.route("**/beskaeftigelse.json*", r => r.fulfill({status:400, body:"{}"})); await d.gaa("#puls/k-SILKEBORG"); await d.p.waitForSelector("#puKurve"); ok.equal(await d.p.locator("#puAnsatte").count(), 0); ok.equal(await d.p.locator("#puFrem").count(), 1);
});

T("Erhvervspulsen: siger til, når tallene mangler", {}, async d => {
  await d.p.route(/toplister\/puls\.json/, r => r.fulfill({status:400, contentType:"application/json", body:"{}"})); await d.gaa("#puls"); await d.p.waitForFunction(() => /ikke klar lige nu/.test(document.querySelector("#puside").textContent));
});
test("Nettoarbejdskapital: samme svar som den natlige kørsel, og aldrig sammen med det gamle signal", () => {
  const laes = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), REGLER = JSON.parse(laes("kilde/regler.json")), P = JSON.parse(laes("tests/netto_proever.json")).proever;
  const {regelEmner, nettoArb} = new Function("REGLER", "fmt", laes("kilde/kode/5c2-regler.js") + "\nreturn {regelEmner, nettoArb};")(REGLER, x => String(x)), taet = (a, b) => Math.abs(a - b) < 1e-6; ok.ok(P.length >= 25);
  for (const x of P){
    const s = nettoArb(x.p), r = regelEmner(x.p); ok.equal(!!r.netto, !!s.ja, x.hvad); ok.equal(!!r.bundet, x.gammel && !s.ja, x.hvad); if (x.stop){ ok.deepEqual(s, {stop:x.stop}, x.hvad); continue; }
    ok.ok(taet(s.foer, x.ny[0]) && taet(s.nu, x.ny[1]), x.hvad); ok.equal(s.ja, x.ny[2], x.hvad); ok.equal(s.pct == null, x.ny[0] <= 0, x.hvad); ok.ok(taet(s.dele.reduce((a, b) => a + b, 0), s.aendring), x.hvad);
  }
  // Det samme tal som under Nøgletal. Dér er det nok med én af posterne lager og tilgodehavender. Her kræver vi dem alle
  r2b = laes("kilde/kode/2b-regnskab.js"), fra = (a, b) => r2b.slice(r2b.indexOf(a), r2b.indexOf(b)), hrN = new Function(`${fra("const hrFind =", "const HR_AFSKR")}${fra("const HR_AFSKR", "const HR_DANSK")}\nreturn (s, i) => hrN(s, HR_NOEGLE.find(x => x[0] === "Nettoarbejdskapital"), i);`)(), post = (tag, a, b) => ({navn:tag, celler:[{tag, v:a * 1000}, {tag, v:b * 1000}]});
  for (const {p, hvad} of P.filter(x => x.ny)){ const s = {aar:[{valuta:"DKK", dage:365}, {valuta:"DKK", dage:365}], afsnit:{aktiver:[post("Inventories", p.varelager, p.varelager_f), post("ShorttermTradeReceivables", p.debitorer, p.debitorer_f)], passiver:[post("ShorttermTradePayables", p.leverandoerer, p.leverandoerer_f)]}}, n = nettoArb(p); ok.ok(taet(hrN(s, 0) / 1000, n.nu) && taet(hrN(s, 1) / 1000, n.foer), hvad); }
});
for (const [bredde, tema] of [[320, "lys"], [390, "lys"], [390, "moerk"], [1300, "lys"], [1300, "moerk"]]) T(`Eksemplet på #om-watchlist før login: tal, regnestykke, spørgsmål og en prøve på opfølgning (${bredde} ${tema})`, {bredde, tema}, async d => {
  await d.gaa("#om-watchlist"); await d.p.waitForSelector("#demo"); ok.match(await d.tekst("#omwatch h2"), /Hvad vil du spørge om på næste kundemøde\?/); const t = await d.tekst("#demo");
  ok.match(t, /Opdigtet eksempel/); ok.match(t, /\+1\.139 t\.DKK.*2025.*4\.476 t\.DKK.*2026.*5\.615 t\.DKK/); ok.match(t, /Hvad lå bag de større tilgodehavender ved årets slutning, og hvad er kommet ind siden\?/); ok.doesNotMatch(t, /betaler for sent|mangler penge|behov for lån|kreditvurdering af/);
  ok.ok(!await d.p.isVisible("#demo table")); await d.p.focus("#demo summary"); await d.p.keyboard.press("Enter"); ok.ok(await d.p.isVisible("#demo table")); const r = await d.tekst("#demo table");
  ok.match(r, /hos kunder 2\.152 3\.056 \+904/); ok.match(r, /Varelager 3\.265 3\.007 −258/); ok.match(r, /leverandører 941 448 \+493/); ok.match(r, /i alt 4\.476 5\.615 \+1\.139/); ok.match(await d.tekst("#demo .dregn"), /steget 25,4 %/);
  // Overskrifterne må ikke flyde oven i tallene, når man ruller
  await d.p.evaluate(() => document.querySelector("#demo .dregn tfoot").scrollIntoView({block:"start"})); ok.ok(await d.p.evaluate(() => [...document.querySelectorAll("#demo .dregn tr")].every(r => { const a = r.getBoundingClientRect(); return [...r.cells].every(c => { const b = c.getBoundingClientRect(); return b.top >= a.top - 1 && b.bottom <= a.bottom + 1; }); })), "overskrifterne ligger oven i tallene"); await d.p.evaluate(() => scrollTo(0, 0)); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/demo-${bredde}-${tema}.png`, fullPage:bredde < 700});
  const foer = await d.p.evaluate(() => JSON.stringify(localStorage)), n = d.kald.length; await d.p.focus('#demo [data-du="7"]'); await d.p.keyboard.press("Space"); ok.match(await d.tekst("#demoSvar"), /Følg op \d\d\.\d\d\.\d{4}\. Det er kun en prøve\. Intet er gemt\./);
  await d.p.click('#demo [data-du="30"]'); ok.equal(await d.p.locator('#demo [aria-pressed="true"]').count(), 1); await d.p.click('#demo [data-du="30"]'); ok.equal(await d.p.locator('#demo [aria-pressed="true"]').count(), 0);
  ok.equal(await d.p.evaluate(() => JSON.stringify(localStorage)), foer); ok.equal(d.kald.length, n, "eksemplet må ikke hente eller sende noget"); ok.deepEqual(d.skrevet, []);
  // Rammer begge regler, står der kun én ændring.
  const DEMO = JSON.parse(fs.readFileSync(path.join(__dirname, "netto_proever.json"), "utf8")).proever[0].p, v = await d.p.evaluate(DEMO => [{}, {varelager:5265, leverandoerer:941}, {varelager:5265, leverandoerer:3500}, {debitorer:2152, leverandoerer:941}].map(x => demoValg({...DEMO, ...x})?.id ?? null), DEMO); ok.deepEqual(v, ["netto", "netto", "bundet", null]);
  await d.p.click("#omLogin"); await d.p.waitForSelector("#logind", {state:"visible"});
});
for (const bredde of [320, 390, 1300]) T(`Medianen viser, hvem tallet bygger på (${bredde})`, {bredde}, async d => {
  const aabn = async g => { await d.p.route(/toplister\/benchmark\.json/, r => r.fulfill({status:200, contentType:"application/json", body:JSON.stringify({dato:dag(0), g})})); await d.p.goto("about:blank"); await d.gaa("#90000001"); await d.p.waitForSelector("#sammen .bench"); return d.tekst("#sammen"); };
  const q = {sol:[20, 30, 45, 200], afk:[2, 8, 15, 180]}; let t = await aabn({d433200:{2025:q}});
  ok.match(t, /Branchekode 433200 · 200 selskaber · 2025/); ok.match(t, /Branchekode 433200 · 180 selskaber · 2025/); ok.doesNotMatch(t, /Bredere|udvidet/);
  await d.p.unroute(/toplister\/benchmark\.json/); t = await aabn({d43:{2025:{sol:[20, 46.5, 60, 335], afk:[2, 8, 15, 301]}}});
  ok.match(t, /Midten er 46,5 %.*Bredere branchegruppe 43 · 335 selskaber · 2025/); ok.match(t, /Bredere branchegruppe 43 · 301 selskaber · 2025/); ok.equal(t.split("Gruppen er udvidet").length, 2, "forklaringen står én gang"); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.locator("#sammen").screenshot({path:`${process.env.BILLEDE}/median-${bredde}.png`});
  await d.p.click("#smKnap"); await d.p.waitForSelector("#smStr .bench"); ok.match(await d.tekst("#smStr"), /Branchekode 433200 · 10 til 49 ansatte · 60 selskaber · \d{4}.*Her er kun selskaber med 10 til 49 ansatte/); ok.ok(await d.bred() <= 0, "for bred");
  if (process.env.BILLEDE) await d.p.locator("#sammen").screenshot({path:`${process.env.BILLEDE}/median-str-${bredde}.png`});
});
for (const bredde of [320, 1300]) T(`Mere bundet i den daglige drift: de tre tal, længden på året før og kun ét signal (${bredde})`, {inde:true, bredde}, async d => {
  await d.gaa(""); await d.p.waitForSelector("#tListe a"); const r = FIRMAER[0], x = {varelager_f:3265, varelager:3007, debitorer_f:2152, debitorer:3056, leverandoerer_f:941, leverandoerer:448};
  const s = (x, md = 12) => d.p.evaluate(([r, p, md]) => signaler(r, tidligereAar(p, md ? [["2024-12-31", md, 900, 100, 900, 0, 0]] : null)).map(s => [s.id, ...s.hvorfor]), [r, poster(90000001, x), md]);
  const l = (await s(x)).filter(y => /^(netto|bundet)$/.test(y[0])); ok.equal(l.length, 1); ok.equal(l[0][0], "netto"); ok.match(l[0].join(" "), /fra 4\.476 t\.DKK til 5\.615 t\.DKK \(\+1\.139 t\.DKK, \+25 %\)/); ok.match(l[0].join(" "), /Gæld til leverandører: fra 941 t\.DKK til 448 t\.DKK/);
  const id = async (...a) => (await s(...a)).map(y => y[0]); for (const a of [[x, 9], [x, null], [{...x, leverandoerer:null}], [{...x, balance:8900, balance_f:9}]]) ok.ok(!(await id(...a)).includes("netto"), JSON.stringify(a));
  ok.deepEqual((await id({...x, varelager:5265, leverandoerer:941})).filter(y => /^(netto|bundet)$/.test(y)), ["netto"]); ok.match(await d.p.evaluate(() => regelTekst("netto")), /mindst 25 % og mindst 500 t\.DKK/);
});
test("Reglerne: hjemmesiden svarer det samme som den natlige kørsel på de fælles prøver", () => {
  const kode = fs.readFileSync(path.join(__dirname, "..", "kilde/kode/5c2-regler.js"), "utf8"), REGLER = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "kilde/regler.json"), "utf8")), P = JSON.parse(fs.readFileSync(path.join(__dirname, "regler_proever.json"), "utf8")).proever;
  const {regelEmner, regelTekst} = new Function("REGLER", "fmt", kode + "\nreturn {regelEmner, regelTekst};")(REGLER, x => String(x)); ok.ok(P.length > 60);
  for (const x of P) ok.deepEqual(regelEmner(x.p), x.svar, JSON.stringify(x.p)); ok.match(regelTekst("invest"), /Steget mindst 25 % og mindst 500 t\.DKK/);
});

const foelg = (d, ...l) => { for (const [i, x] of l.entries()) d.kunder.push({id:900 + i, aarsag:null, opfoelg:null, lister:[], oprettet:new Date(0).toISOString(), ...(typeof x === "number" ? {cvr:x} : x)}); };
for (const bredde of [320, 1300]) T(`Morgenoverblik: det vigtigste først, én linje pr. virksomhed: ${bredde}`, {inde:true, bredde}, async d => {
  foelg(d, 90000001, {cvr:90000002, opfoelg:dag(-1)}, {cvr:90000005, aarsag:"overblik"}, 90000006); d.graenser = [{id:1, felt:"resultat", retning:"under", tal:950, liste:null}];
  d.nyheder = [{cvr:90000006, dato:dag(0), type:"proces", foer:null, efter:"konkurs"}, {cvr:90000001, dato:dag(0), type:"ledelse", foer:null, efter:null}, {cvr:90000001, dato:dag(0), type:"revisor", foer:null, efter:null}];
  await d.gaa("#watchlist"); await d.p.waitForSelector("#morgen .morgen"); const navne = await d.p.locator("#morgen .morgen > li > a").allInnerTexts();
  ok.deepEqual(navne, ["Prøve Afrunding ApS", "Prøve Konkurs ApS", "Prøve Beskyttet ApS", "Prøve Tømrer ApS"]); const t = await d.tekst("#morgen");
  ok.match(t, /Du skulle have fulgt op/); ok.match(t, /900 t\.DKK/); ok.match(t, /Reklamebeskyttet/); ok.match(t, /Ændring i ledelsen/); ok.equal(await d.p.locator('#morgen [data-c="90000001"]').count(), 1);
  ok.ok(await d.p.evaluate(() => { const l = [...document.querySelectorAll("#wNav a")].filter(x => x.offsetWidth).map(x => x.getBoundingClientRect()); return innerWidth >= 1000 || l.every((r, i) => !i || r.left >= l[i - 1].right) && [...document.querySelectorAll("#wNav a")].every(x => x.scrollWidth <= x.clientWidth + 1); }), "fanerne går ind over hinanden");
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/mo${bredde}.png`, fullPage:true});
  // Det, der var nyt i dag, står der stadig, når siden bliver åbnet igen. Efter log ud er det væk
  await d.p.reload(); await d.p.waitForSelector("#morgen .morgen"); ok.equal(await d.p.locator("#morgen .morgen > li").count(), 4);
  await d.p.evaluate(() => lukLogin()); ok.equal(await d.p.evaluate(() => ["morgen", "kalender", "graenser"].map(x => document.getElementById(x).textContent).join("") + (localStorage.dealradar_morgen || "")), "");
});

T("Morgenoverblik: intet nyt siger det rent ud", {inde:true}, async d => {
  foelg(d, 90000002); await d.gaa("#watchlist"); await d.p.waitForSelector("#morgen b"); const t = await d.tekst("#morgen"); ok.match(t, /Intet nyt i dag/); ok.match(t, /Det næste regnskab ventes fra Prøve Afrunding ApS/);
});

T("Kalender: skøn ud fra sidste gang, og ingen gæt uden grundlag", {inde:true, bredde:390}, async d => {
  await d.gaa(""); const s = await d.p.evaluate(() => { const r = (periode_slut, offentliggjort, x) => ({periode_slut, offentliggjort, ...x}), p = (a, b) => ({periode_start:a, periode_slut:b}), k = (...a) => kalSkoen(...a);
    return [k(r("2025-12-31", "2026-05-01"), null, "2026-12-29"), k(r("2024-02-29", "2024-06-01"), null, "2024-07-01")?.slut, k(r("2025-12-31", null)), k(r("2025-12-31", "2026-05-01", {proces:"konkurs"})), k(r("2025-12-31", "2026-05-01"), p("2025-07-01", "2025-12-31")), k(r("2025-12-31", "2026-05-01"), null, "2027-06-30").forbi, k(r("2025-12-31", "2026-09-30"), null, "2026-10-01").sent, k(null)]; });
  ok.equal(s[0].slut, "2026-12-31"); ok.equal(s[0].midt, "2027-05-01"); ok.ok(s[0].fra < s[0].midt && s[0].midt < s[0].til); ok.deepEqual(s.slice(1), ["2025-02-28", null, null, null, true, true, null]);
  foelg(d, 90000001, 90000004, 90000006); await d.gaa("#watchlist/opfoelgning"); await d.p.waitForSelector("#kalender .kal, #kalender p"); await d.p.waitForTimeout(400); const t = await d.p.evaluate(() => document.getElementById("kalender").textContent);
  ok.match(t, /Prøve Tømrer ApS/); ok.doesNotMatch(t, /Prøve Konkurs/); ok.match(t, /2 virksomheder har ikke et regnskab/); ok.match(t, /skøn/); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.screenshot({path:process.env.BILLEDE + "/ka.png", fullPage:true});
});

T("Grænser: gem, vis dem der rammer, og slet igen", {inde:true, bredde:320}, async d => {
  foelg(d, {cvr:90000001, lister:["Prøveliste"]}, 90000002, 90000008, 90000003); await d.gaa("#watchlist/muligheder"); await d.p.waitForSelector("[data-o=graenser]:visible"); await d.p.click("[data-o=graenser]"); await d.p.waitForSelector("#gForm");
  await d.p.selectOption("#gFelt", "resultat"); await d.p.fill("#gVal", "abc"); await d.p.click("#gForm button"); ok.match(await d.tekst("#gSvar"), /Skriv et tal/); ok.equal(d.skrevet.length, 0);
  await d.p.fill("#gVal", "1.000"); await d.p.click("#gForm button"); await d.p.waitForSelector("#graenser [data-g]"); ok.deepEqual(d.skrevet[0].slice(1), ["graenser", {felt:"resultat", retning:"under", tal:1000, liste:null}]);
  const t = await d.tekst("#graenser [data-g]"); ok.match(t, /Årets resultat under 1\.000 t\.DKK/); ok.match(t, /2 af 4/); ok.match(t, /Prøve Afrunding ApS/); ok.match(t, /Prøve Nul ApS/, "et rigtigt nul er et tal"); ok.match(t, /1 virksomhed har ikke tallet/); ok.doesNotMatch(t, /66\.666|Tømrer/);
  await d.p.selectOption("#gFelt", "resultat"); await d.p.fill("#gVal", "1000"); await d.p.click("#gForm button"); await d.p.waitForFunction(() => /har du allerede/.test(document.querySelector("#gSvar").textContent));
  ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.screenshot({path:process.env.BILLEDE + "/gr.png", fullPage:true});
  const s = await d.p.evaluate(() => { const x = (nu, f, q = {}) => ({r:{resultat:nu, periode_slut:"2025-12-31"}, p:{periode_start:"2025-01-01", periode_slut:"2025-12-31", valuta:"DKK", resultat_f:f, ...q}}), g = {felt:"resultat", retning:"under", tal:0}; return [x(-1, 5), x(-1, -5), x(-1, null), x(0, 5), x(null, 5), x(-1, 5, {periode_start:"2025-07-01"}), x(-1, 5, {valuta:"EUR"})].map(y => gStatus(g, y).s); });
  ok.deepEqual(s, ["ny", "er", "er", "ok", "mangler", "er", "er"]); ok.deepEqual(await d.p.evaluate(() => ["20", "-1.500", "1.234.567,5", "12,5", "2 000", "x", ""].map(gLaes)), [20, -1500, 1234567.5, 12.5, 2000, null, null]);
  await d.p.click("[data-gslet]"); await d.p.waitForFunction(() => /ingen grænser endnu/.test(document.querySelector("#graenser").textContent)); ok.equal(d.graenser.length, 0);
});

T("Grænser: siden virker, selv om tabellen ikke findes endnu", {inde:true}, async d => { d.udenGraenser = true; foelg(d, 90000001); await d.gaa("#watchlist"); await d.p.waitForSelector("#morgen *"); ok.equal(await d.p.evaluate(() => document.querySelector("[data-o=graenser]").hidden), true); });

T("Forklaring: vandfaldene går op, og mangler et tal, viser vi det ikke", {bredde:320}, async d => {
  await d.gaa("#90000001"); await d.p.click("#pf-regnskab"); await d.p.waitForSelector("#helregn table"); const s = await d.p.evaluate(s => {
    const sum = b => b.trin.reduce((a, x) => a + x[1], 0) + b.rest, r = broResultat(s), l = broLikvid(s), kopi = f => { const k = structuredClone(s); f(k); return k; }, fjern = (k, navn, i) => { const x = Object.values(k.afsnit).flat().find(y => y.navn === navn); x.celler[i] = null; };
    return {r:[sum(r), r.til - r.fra], l:[sum(l), l.til - l.fra, Math.round(l.rest)], n:l.trin.map(x => x[0]), udenLikvid:broLikvid(kopi(k => fjern(k, "Likvide beholdninger", 1))), skaevt:broResultat(kopi(k => { k.aar[1].dage = 184; })), valuta:broResultat(kopi(k => { k.aar[1].valuta = "EUR"; })),
      uklart:broBlok(kopi(k => { k.afsnit.resultat.find(x => x.navn === "Personaleomkostninger").celler[0].v = -99e6; }), "indtjening"), eneste:broResultat(kopi(k => fjern(k, "Af- og nedskrivninger", 1)))?.trin.map(x => x[0]).join()}; }, require("./hjaelp.js").REGNSKAB.saet.selskab);
  ok.equal(s.r[0], s.r[1]); ok.equal(s.l[0], s.l[1]); ok.equal(s.l[2], 0); ok.ok(s.n.includes("Varelager")); ok.equal(s.udenLikvid, null); ok.equal(s.skaevt, null); ok.equal(s.valuta, null); ok.equal(s.uklart, ""); ok.match(s.eneste, /Af- og nedskrivninger \(står kun i det ene år\)/);
  await d.p.click('#helregn [data-del="analyse"], #helregn [data-d="analyse"]'); await d.p.evaluate(() => document.querySelectorAll(".anl").forEach(x => x.open = true)); await d.p.waitForSelector(".bro"); const t = await d.tekst("#helregn");
  ok.match(t, /Hvad ændrede resultatet\?/); ok.match(t, /ikke en officiel pengestrømsopgørelse/); ok.equal(await d.p.locator(".bro").count(), 2); ok.ok(await d.p.evaluate(() => [...document.querySelectorAll(".bro li")].every(x => x.querySelector("b").offsetWidth > 5 && x.querySelector("svg").getBoundingClientRect().width > 100)), "søjle eller tal mangler"); ok.match(await d.tekst(".bro"), /Resultat 2024 2\.400 Bruttofortjeneste \+2\.000 Personaleomkostninger −2\.000/); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) for (const [i, x] of (await d.p.locator(".brob").all()).entries()) await x.screenshot({path:`${process.env.BILLEDE}/br${i}.png`});
});

for (const bredde of [320, 1300]) T(`Lignende: tæller krav, markerer reklamebeskyttede og holder konkurser ude: ${bredde}`, {bredde}, async d => {
  await d.gaa("#lignende/90000001"); await d.p.waitForSelector("#liL li"); const c = () => d.p.locator("#liL > li[data-c]").evaluateAll(l => l.map(x => x.dataset.c)), foer = await c();
  ok.ok(!foer.includes("90000001") && !foer.includes("90000006") && !foer.includes("90000008") && !foer.includes("90000009"), foer.join()); ok.match(await d.tekst('#liL [data-c="90000005"]'), /Reklamebeskyttet/); ok.match(await d.tekst("#liL"), /Ligner på \d af 5/); ok.doesNotMatch(await d.tekst("#liL"), /66\.666|99\.999/);
  await d.p.selectOption("#liB", "2"); await d.p.waitForSelector('#liL [data-c="90000009"]'); for (const x of ["ansatte", "resultat", "sol", "vaekst"]) await d.p.uncheck(`#liF [value=${x}]`); ok.match(await d.tekst("#liL"), /Ligner på 1 af 1/); await d.p.uncheck("#liF [value=brutto]"); ok.match(await d.tekst("#liI"), /mindst ét krav/); await d.p.check("#liF [value=brutto]");
  ok.ok(await d.p.locator("#liF input").first().evaluate(x => x.offsetWidth) <= 24); ok.equal(d.udenfor.length, 0); ok.ok(await d.bred() <= 0, "for bred"); if (process.env.BILLEDE) await d.p.screenshot({path:`${process.env.BILLEDE}/li${bredde}.png`, fullPage:true});
  await d.gaa("#lignende/90000004"); await d.p.waitForFunction(() => /ikke nok tal/.test(document.querySelector("#lignside").textContent));
});

T("Relationer: ejere, søstre og døtre uden personer og uden dubletter", {inde:true, bredde:320}, async d => {
  await d.gaa("#koncern/90000001"); await d.p.waitForSelector("#kdRel h3"); let t = await d.tekst("#kdRel"); ok.match(t, /Ejer direkte \(1\) Prøve Afrunding ApS/); ok.match(t, /Datterselskaber \(2\)/);
  await d.p.click("#relS"); await d.p.waitForFunction(() => /Fælles ejer/.test(document.querySelector("#kdRel").textContent)); t = await d.tekst("#kdRel"); ok.match(t, /Fælles ejer: Prøve Afrunding ApS Prøve Maler ApS Ejerandel 33,33-49,99 %/); ok.doesNotMatch(t, /Prøve Tømrer ApS/); ok.ok(await d.bred() <= 0, "for bred");
  const s = await d.p.evaluate(() => { const E = (fra, til, type = "ejer") => ({fra, til, type, andel:"100 %"}), N = new Map(["a", "b", "c", "d", "e"].map(x => [x, {id:x, cvr:x, navn:x}]).concat([["p", {id:"p", navn:"P", art:"person"}]])), K = [E("p", "a"), E("a", "b"), E("b", "c"), E("c", "d"), E("a", "e"), E("p", "e"), E("d", "a")], x = relDel(K, N, "c"); return [x.op.map(y => y.n.id + y.led), x.ned.map(y => y.n.id + y.led), relSoestre(K, N, "c", x.op).map(y => y.ejer.n.id + ":" + y.l.map(z => z.n.id))]; });
  ok.deepEqual(s[0], ["b1", "a2", "d3"]); ok.ok(!s[0].join().includes("p")); ok.deepEqual(s[2], []);
});

T("Grænser: din egen grænse kommer med i Mødeforberedelse", {inde:true}, async d => { foelg(d, 90000001); d.graenser = [{id:1, felt:"soliditet", retning:"under", tal:40, liste:null}, {id:2, felt:"ansatte", retning:"over", tal:500, liste:null}]; await d.gaa("#moede/90000001"); await d.p.waitForFunction(() => /Din egen grænse/.test(document.querySelector("#moede").textContent)); const t = await d.tekst("#moede"); ok.match(t, /Soliditetsgrad under 40 %/); ok.doesNotMatch(t, /over 500/); });
