// Prøver den udgivne side med rigtige data. Opdigtede data fanger ikke, at et enkelt felt i CVR er tomt.
// Læser kun, logger ikke ind og søger ikke på personer. Kør: node tests/live.js [adresse]
const {chromium} = require("playwright");
const SIDE = process.argv[2] || "https://regnskabskompasset.dk/", T = "Tømrer- og bygningssnedkeraktiviteter", S = "8600 Silkeborg";
const SOEG = [{}, {branche:T, sted:S}, {sted:"8800"}, {sted:"Aarhus"}, {sted:"Silkeborg Kommune"}, {sted:"3900 Nuuk"}, {branche:T}, {branche:"43", sted:"Viborg"}, {branche:T, bib:true, sted:S}, {branche:T, arb:true, sted:S},
  {sted:S, minRes:"1000"}, {sted:S, minEk:"1000", positiv:true}, {sted:S, minBal:"5000", maxBal:"50000"}, {sted:S, minSol:"30"}, {sted:S, minAns:"5", maxAns:"50"}, {sted:S, minEbit:"500"}, {sted:S, traek:"3"}, {sted:S, skjul:true},
  {sted:S, form:"ApS"}, {sted:S, uden:"6421,68-68"}, {sted:S, bank:"Danske Bank"}, {sted:S, fraAar:"2015", tilAar:"2020"}, {sted:S, minVaekst:"10"}, {q:"LEGO"}, {q:"24256790"}];
const SIDER = ["", "#lister", "#top/toemrere/dk/res", "#24256790", "#54562519", "#mod/24256790/54562519", "#branche/433200", "#daekning", "#om-watchlist", "#menu"];
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? {proxy:{server:process.env.HTTPS_PROXY}} : {}), fejl = [];
  const ny = async bredde => { const x = await b.newContext({viewport:{width:bredde, height:844}, ignoreHTTPSErrors:!!process.env.HTTPS_PROXY}), p = await x.newPage(); p.on("pageerror", e => fejl.push("JavaScript: " + e.message)); return p; };
  const soeg = async (p, k) => {   // samme vej som en gemt søgning
    await p.evaluate(k => localStorage.setItem("dealradar3", JSON.stringify({f:k, sort:{col:"resultat", dir:"desc"}})), k); await p.reload();
    await p.waitForFunction(() => /^(Viser|Ingen)/.test(document.querySelector("#info").textContent) || document.querySelector("#fejl").textContent, null, {timeout:25000}).catch(() => {});
    return p.evaluate(() => document.querySelector("#info").textContent.trim() + document.querySelector("#fejl").textContent.trim());
  };
  const del = async i => {
    const p = await ny(390); await p.goto(SIDE + "#soeg");
    for (const k of SOEG.filter((_, n) => n % 3 === i)){ let t = await soeg(p, k); if (!/^Viser/.test(t)){ await p.waitForTimeout(5000); t = await soeg(p, k); } if (!/^Viser/.test(t)) fejl.push(`Søgning ${JSON.stringify(k)}: ${t || "intet svar"}`); }
  };
  const sider = async bredde => {
    const p = await ny(bredde);
    for (const h of SIDER){ await p.goto("about:blank"); await p.goto(SIDE + h); await p.waitForFunction(() => document.body.innerText.length >= 300, null, {timeout:15000}).catch(() => {}); await p.waitForTimeout(2500);   // en virksomhed, ingen har åbnet for nylig, kan være nogle sekunder om at komme
     
      const [bred, laengde] = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.body.innerText.length]); if (bred > 0) fejl.push(`${h || "forsiden"} er ${bred} punkter for bred ved ${bredde}`); if (laengde < 300) fejl.push(`${h || "forsiden"} er næsten tom ved ${bredde}`); }
  };
  await Promise.all([del(0), del(1), del(2), sider(320), sider(1300)]); await b.close();
  for (const f of fejl) console.log("FEJL " + f);
  console.log(`${SOEG.length} søgninger og ${SIDER.length} sider i to bredder. ${fejl.length} fejl.`); process.exit(fejl.length ? 1 : 0);
})().catch(e => { console.log("FEJL prøven gik i stå: " + e.message.slice(0, 300)); process.exit(1); });
