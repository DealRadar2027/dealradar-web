/* Branchesiden (#branche/433200): hvad er normalt i branchen, og hvem skiller sig ud?
   Tallene er de samme som i "Sammenlignet med branchen" (benchmark.json). Knapperne åbner den almindelige søgning med kravet udfyldt. */
const BRANCHE = /^#branche(?:\/(\d{6}))?$/;
let brNr = 0, brHer = false;
// [mål, tekst på knappen, kravets felt, grænsen ud fra branchens tal]. Grænsen rundes op, så den er let at læse
const BRFIND = [
  ["lik", "Høj likviditetsgrad", "minLikv", q => q[2]], ["afk", "Høj afkastningsgrad", "minAfk", q => q[2]], ["sol", "Høj soliditetsgrad", "minSol", q => q[2]], ["vb", "Stor vækst i bruttofortjeneste", "minVaekst", q => Math.max(q[2], 1)],
  [null, "Gælden er vokset mindst 25 %", "minGaeldV", () => 25], [null, "Anlæg er vokset mindst 25 %", "minAnlV", () => 25],
];
const BRNYE = new Set(["minLikv", "minAfk", "minGaeldV", "minAnlV"]);   // kræver, at databasen har de nye tal
function brancheAar(a){   // det nyeste år, hvor mindst halvt så mange har afleveret som året med flest
  const aar = Object.keys(a).filter(x => a[x].sol).sort(), flest = Math.max(...aar.map(x => a[x].sol[3])); return aar.filter(x => a[x].sol[3] >= flest / 2).at(-1);
}
async function visBranche(kode){
  const P = $("brside"), nr = ++brNr; document.title = "Brancher · Regnskabskompasset"; P.innerHTML = '<h2>Brancher</h2><p role="status">Henter…</p>';
  try{
    const [B, D] = await Promise.all([hentTop("benchmark"), hentTop("daekning").catch(() => ({})), listerKlar()]); if (nr !== brNr) return;
    const navne = [...brancher].filter(b => b.branchekode.length === 6), nu = navne.find(b => b.branchekode === kode), h = kode && hovedAf(kode), gr = h ? h[0] : "", iGr = navne.filter(b => hovedAf(b.branchekode)?.[0] === gr).sort((a, b) => a.branche.localeCompare(b.branche, "da"));
    const vaelg = `<div class="grid"><label>Hovedgruppe<select id="bsGr"><option value="">Vælg</option>${HOVED.filter(([k]) => navne.some(b => hovedAf(b.branchekode)?.[0] === k)).map(([k, n]) => `<option value="${k}" ${k === gr ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Branche<select id="bsKode" ${gr ? "" : "disabled"}><option value="">${gr ? "Vælg" : "Vælg hovedgruppe først"}</option>${iGr.map(b => `<option value="${b.branchekode}" ${b.branchekode === kode ? "selected" : ""}>${esc(b.branche)}</option>`).join("")}</select></label></div>`;
    const top = `<h2>${nu ? esc(nu.branche) : "Brancher"}</h2><p class="intro">${nu ? "Her er de typiske tal i branchen. Se også, hvem der skiller sig ud." : "Vælg en branche. Så ser du de typiske tal, og hvem der skiller sig ud."}</p>${vaelg}`;
    let krop = "";
    if (kode && !nu) krop = "<p>Vi kender ikke den branchekode. Vælg en branche ovenfor.</p>";
    else if (nu){
      const type = kode.startsWith("642") ? "h" : "d", trin = [6, 4, 2].find(n => Object.values(B.g[type + kode.slice(0, n)] || {}).some(a => a.sol));
      if (!trin) krop = "<p>Der er for få regnskaber i branchen til at vise typiske tal. Vi kræver mindst " + MED_MINDST + ". Banker og forsikring er ikke med her.</p>";
      else {
        const a = B.g[type + kode.slice(0, trin)], aar = brancheAar(a), t = a[aar], f = a[aar - 1] || {}, hj = hjemO(); if (hj !== "dk") await topKlar.catch(() => {}); if (nr !== brNr) return;
        const by = hj !== "dk" && OMR[hj] ? OMR[hj] : "", bred = q => Math.max(q[2] - q[0], Math.abs(q[1]) * .1, 1);
        const raekke = ([k, navn, , skriv, hvad]) => { const q = t[k]; if (!q) return ""; const fra = q[0] - .6 * bred(q), x = v => (100 * (v - fra) / (q[2] - q[0] + 1.2 * bred(q))).toFixed(1), g = f[k];
          return `<li><span class="bnavn">${navn}</span><b>${esc(skriv(q[1]))}</b><div class="bb" aria-hidden="true"><i style="left:${x(q[0])}%;width:${(x(q[2]) - x(q[0])).toFixed(1)}%"></i><s style="left:${x(q[1])}%"></s></div><small>Halvdelen ligger mellem ${esc(skriv(q[0]))} og ${esc(skriv(q[2]))}. ${g ? `Midten var ${esc(skriv(g[1]))} i ${aar - 1}. ` : ""}${fmt(q[3])} selskaber. Tallet er ${hvad}.</small></li>`; };
        const knap = ([m, tekst, felt, graense]) => { if (BRNYE.has(felt) && !D.noegle || m && !t[m]) return ""; const v = Math.ceil(graense(t[m])); return `<li><button type="button" data-bf="${felt}" data-v="${v}"><b>${tekst}</b>${m ? `<span>Fra ${fmt(v)} %</span>` : ""}</button></li>`; };
        krop = `<div class="boks"><h3 class="bover">Midten i branchen, ${aar}</h3><ul class="bench">${BENCH.map(raekke).join("")}</ul></div>
          <h3>Find dem, der skiller sig ud</h3><p>Grænsen er den øverste fjerdedel i branchen. Vækst i gæld og anlæg har en fast grænse.</p>${by ? `<label class="chk"><input type="checkbox" id="bsBy"> Kun i ${esc(by)}</label>` : ""}
          <ul class="brfind">${BRFIND.map(knap).join("")}<li><button type="button" data-bf=""><b>Se alle i branchen</b></button></li></ul>
          <p class="note">Et højt eller lavt tal kan have mange grunde. Det viser ikke, at virksomheden mangler noget, og det er ikke en kreditvurdering.</p>
          <details><summary>Hvem er talt med?</summary><p class="note">${trin === 6 ? "Alle i branchen med et regnskab, der kan sammenlignes." : `Der er for få i præcis denne branche. Tallene dækker brancher, hvor koden begynder med ${kode.slice(0, trin)}.`} ${type === "h" ? "Kun holdingselskaber." : "Holdingselskaber og regnskaber for hele koncerner er ikke talt med."} Regnskaberne slutter i ${aar}. Hvert tal kræver mindst ${MED_MINDST} selskaber.</p></details>`;
      }
    }
    P.innerHTML = top + krop; if (nu) document.title = nu.branche + " · Regnskabskompasset";
    if (brHer){ brHer = false; $(kode ? "bsKode" : "bsGr").focus(); }
  }catch{ if (nr === brNr) P.innerHTML = "<h2>Brancher</h2><p>Tallene kunne ikke hentes lige nu. Prøv igen om lidt.</p>"; }
}
$("brside").addEventListener("change", e => {
  if (e.target.id === "bsKode" && e.target.value){ brHer = true; location.hash = "#branche/" + e.target.value; }
  else if (e.target.id === "bsGr"){
    const K = $("bsKode"), l = brancher.filter(b => b.branchekode.length === 6 && hovedAf(b.branchekode)?.[0] === e.target.value).sort((a, b) => a.branche.localeCompare(b.branche, "da"));
    K.disabled = !l.length; K.innerHTML = `<option value="">${l.length ? "Vælg" : "Vælg hovedgruppe først"}</option>` + l.map(b => `<option value="${b.branchekode}">${esc(b.branche)}</option>`).join("");
  }
});
$("brside").addEventListener("click", e => {
  const b = e.target.closest("[data-bf]"), kode = location.hash.match(BRANCHE)?.[1]; if (!b || !kode) return;
  nyt = null; kunNye = false; writeForm({branche:kode, omr:$("bsBy")?.checked ? hjemO() : "", ...(b.dataset.bf ? {[b.dataset.bf]:b.dataset.v} : {})}); sort = {col:"resultat", dir:"desc"}; brValg(); listeHentet = false; listeTop = 0; topTop = scrollY; location.hash = "#soeg";
});
