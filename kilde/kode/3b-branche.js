/* Branchesiden (#branche/433200): hvad er normalt i branchen, og hvem skiller sig ud?
   Tallene er de samme som i "Sammenlignet med branchen" (benchmark.json). Knapperne åbner den almindelige søgning med kravet udfyldt. */
const BRANCHE = /^#branche(?:\/(\d{6}))?$/;
let brNr = 0, brHer = false;
// [mål, tekst på knappen, kravets felt, grænsen ud fra branchens tal]. Grænsen rundes op, så den er let at læse
const BRFIND = [
  ["lik", "Høj likviditetsgrad", "minLikv", q => q[2]], ["afk", "Høj afkastningsgrad", "minAfk", q => q[2]], ["sol", "Høj soliditetsgrad", "minSol", q => q[2]], ["vb", "Stor vækst i bruttofortjeneste", "minVaekst", q => Math.max(q[2], 1)],
  [null, "Gælden er vokset mindst 25 %", "minGaeldV", () => 25], [null, "Anlæg er vokset mindst 25 %", "minAnlV", () => 25],
];
// Flere tal fra branche/<to cifre>.json: [mål, navn, sådan skrives det, forklaring]. Beløb i t.DKK
const BRTAL = [...["sol", "afk", "lik", "vb"].map(k => { const x = BENCH.find(y => y[0] === k); return [k, x[1], x[3], x[4]]; }), ["ek", "Egenkapital", v => kr(v), "egenkapital ved årets slutning"], ["ebit", "Resultat af primær drift (EBIT)", v => kr(v), "resultat før renter og skat"], ["res", "Årets resultat", v => kr(v), "resultat efter skat"]];
const BRSTR = {"1":"1 til 9 ansatte", "10":"10 til 49 ansatte", "50":"50 ansatte eller flere"};
const strGr = n => n >= 50 ? "50" : n >= 10 ? "10" : n >= 1 ? "1" : "";
const brFil = kode => hentTop("branche/" + kode.slice(0, 2)).then(x => x.g).catch(() => null);   // null, når filen ikke er lavet endnu
const brTrin = (G, kode, har) => [6, 4, 2].map(n => kode.slice(0, n)).find(k => G?.[k] && har(G[k]));
function brRaekke([, navn, skriv, hvad], q, foer = ""){
  const bred = Math.max(q[2] - q[0], Math.abs(q[1]) * .1, 1), fra = q[0] - .6 * bred, x = v => (100 * (v - fra) / (q[2] - q[0] + 1.2 * bred)).toFixed(1);
  return `<li><span class="bnavn">${navn}</span><b>${esc(skriv(q[1]))}</b><div class="bb" aria-hidden="true"><i style="left:${x(q[0])}%;width:${(x(q[2]) - x(q[0])).toFixed(1)}%"></i><s style="left:${x(q[1])}%"></s></div><small>Halvdelen ligger mellem ${esc(skriv(q[0]))} og ${esc(skriv(q[2]))}. ${foer}${fmt(q[3])} selskaber. Tallet er ${hvad}.</small></li>`;
}
const brBred = (n, kode) => n.length === 6 ? "" : ` Der er for få i præcis denne branche, så tallene dækker brancher, hvor koden begynder med ${n}.`;
let brNu = null;   // {kode, G} for den branche, der er åben
function brStr(v){   // typiske tal for én størrelse
  const {kode, G} = brNu, n = brTrin(G, kode, x => v ? x.s[v] : Object.keys(x.m).length); if (!n) return `<p>Der er for få med ${BRSTR[v]} til at vise typiske tal.</p>`;
  const t = v ? G[n].s[v] : G[n].m; return `<ul class="bench">${BRTAL.map(x => t[x[0]] ? brRaekke(x, t[x[0]]) : "").join("")}</ul><p class="note">Regnskaber, der slutter i ${G[n].aar}.${brBred(n, kode)}</p>`;
}
function brMere(kode, G){   // udvikling, størrelse, geografi, og hvem der har flyttet sig mest
  brNu = {kode, G}; const u = brTrin(G, kode, x => x.udv), geo = brTrin(G, kode, x => Object.values(x.r).filter(y => y.sol).length > 1), l = G[kode] || {};
  const liste = (id, t, x) => x?.length ? `<section class="boks"><h4>${t}</h4><ol class="brl">${x.map(([c, navn, by, rb, foer, nu, slut]) => `<li><a href="#${c}">${esc(navn)}</a><small>${esc(by)}${rb ? ' · <span class="rb ro">Reklamebeskyttet</span>' : ""}<br>Fra ${esc(kr(foer))} til ${esc(kr(nu))}. Regnskab til ${esc(dato(slut))}</small></li>`).join("")}</ol></section>` : "";
  let h = "";
  if (u){ const [op, ned, n] = G[u].udv, p = v => Math.round(100 * v / n); h += `<div class="boks"><h3 class="bover">Udvikling i årets resultat, ${G[u].aar}</h3><p class="brudv"><b>${p(op)} %</b> gik frem, og <b>${p(ned)} %</b> gik tilbage.</p><div class="brdel" aria-hidden="true"><i style="width:${p(op)}%"></i></div><p class="note">${fmt(n)} selskaber med to hele regnskabsår.${brBred(u, kode)}</p></div>`; }
  h += `<div class="boks"><h3 class="bover">Typiske tal efter størrelse</h3><label>Virksomhedens størrelse<select id="bsStr"><option value="">Alle størrelser</option>${Object.entries(BRSTR).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label><div id="bsStrT" aria-live="polite">${brStr("")}</div></div>`;
  if (geo) h += `<div class="boks"><h3 class="bover">Forskelle i landet, ${G[geo].aar}</h3><p class="note">Midten i hver region.</p><table class="aet"><thead><tr><th scope="col">Region</th><th scope="col">Soliditet</th><th scope="col">Afkast</th><th scope="col">Vækst</th></tr></thead><tbody>${Object.entries(G[geo].r).map(([o, x]) => `<tr><th scope="row">${esc((OMR[o] || o).replace("Region ", ""))}${x.sol ? `<br><small>${fmt(x.sol[3])} selskaber</small>` : ""}</th>${["sol", "afk", "vb"].map(k => `<td>${x[k] ? esc(BRTAL.find(y => y[0] === k)[2](x[k][1])) : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="note">En streg betyder, at der er for få til at vise et tal. Selskabet tæller i den region, hvor det har adresse.${brBred(geo, kode)}</p></div>`;
  const a = liste("frem", "Størst fremgang", l.frem), b = liste("fald", "Størst fald", l.fald); if (a || b) h += `<h3>Årets resultat har flyttet sig mest</h3><div class="brto">${a}${b}</div><p class="note">Mindst 250 t.DKK og to hele regnskabsår. Der kan være en god grund til et fald, for eksempel en investering eller en engangsudgift.</p>`;
  return h;
}
const BRNYE = new Set(["minLikv", "minAfk", "minGaeldV", "minAnlV"]);   // kræver, at databasen har de nye tal
function brancheAar(a){   // det nyeste år, hvor mindst halvt så mange har afleveret som året med flest
  const aar = Object.keys(a).filter(x => a[x].sol).sort(), flest = Math.max(...aar.map(x => a[x].sol[3])); return aar.filter(x => a[x].sol[3] >= flest / 2).at(-1);
}
async function visBranche(kode){
  const P = $("brside"), nr = ++brNr; document.title = "Brancher · Regnskabskompasset"; P.innerHTML = '<h2>Brancher</h2><p role="status">Henter…</p>';
  try{
    const [B, D, G] = await Promise.all([hentTop("benchmark"), hentTop("daekning").catch(() => ({})), kode ? brFil(kode) : null, listerKlar()]); if (nr !== brNr) return;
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
        const by = hj !== "dk" && OMR[hj] ? OMR[hj] : "";
        const raekke = ([k, navn, , skriv, hvad]) => { const q = t[k], g = f[k]; return q ? brRaekke([k, navn, skriv, hvad], q, g ? `Midten var ${esc(skriv(g[1]))} i ${aar - 1}. ` : "") : ""; };
        const knap = ([m, tekst, felt, graense]) => { if (BRNYE.has(felt) && !D.noegle || m && !t[m]) return ""; const v = Math.ceil(graense(t[m])); return `<li><button type="button" data-bf="${felt}" data-v="${v}"><b>${tekst}</b>${m ? `<span>Fra ${fmt(v)} %</span>` : ""}</button></li>`; };
        krop = `<div class="boks"><h3 class="bover">Midten i branchen, ${aar}</h3><ul class="bench">${BENCH.map(raekke).join("")}</ul></div>${G ? brMere(kode, G) : ""}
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
  if (e.target.id === "bsStr"){ $("bsStrT").innerHTML = brStr(e.target.value); return; }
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
