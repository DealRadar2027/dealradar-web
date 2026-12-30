/* ---------- Morgenoverblik, regnskabskalender og egne grænser. Kun efter login ----------
   Alt bliver regnet ud i browseren af det, Watchlist allerede har hentet. Kun grænserne bliver gemt i databasen. */
const MORGEN = "dealradar_morgen";   // det, der var nyt i dag, så det ikke forsvinder, når siden bliver åbnet igen samme dag
function morgenHusk(nyt){
  const m = laes(MORGEN), ids = new Set([...(m?.d === iDag() ? m.ids : []), ...nyt.filter(x => x.ny).map(x => x.id)]);
  localStorage.setItem(MORGEN, JSON.stringify({d:iDag(), ids:[...ids]})); for (const x of nyt) x.idag = ids.has(x.id);
}
const paaListen = () => listeVis ? mine.filter(x => (x.lister || []).includes(listeVis)) : mine;

/* Kalender: hvornår kommer det næste regnskab? Et skøn: lige så mange dage efter årets slutning som sidst, med luft til begge sider.
   Listen har kun det seneste regnskab. På virksomhedens egen side bruger vi flere år (hrNaeste). */
const KALLUFT = 30, dagTal = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAG), plusDage = (d, n) => new Date(Date.parse(d) + n * DAG).toISOString().slice(0, 10);
function naesteSlut(slut){   // samme dag året efter. Den sidste dag i måneden bliver ved med at være den sidste
  const n = new Date(slut + "T00:00Z"), y = n.getUTCFullYear() + 1, m = n.getUTCMonth(), sidst = new Date(n.getTime() + DAG).getUTCDate() === 1;
  return new Date(sidst ? Date.UTC(y, m + 1, 0) : Date.UTC(y, m, n.getUTCDate())).toISOString().slice(0, 10);
}
function kalSkoen(r, p, idag = iDag()){
  if (!r?.periode_slut || !r.offentliggjort || r.proces) return null;
  const dage = p?.periode_start && p.periode_slut === r.periode_slut ? dagTal(r.periode_slut, p.periode_start) + 1 : 365, vent = dagTal(r.offentliggjort.slice(0, 10), r.periode_slut);
  if (dage < 350 || dage > 380 || vent < 1 || vent > 330) return null;
  const slut = naesteSlut(r.periode_slut), midt = plusDage(slut, vent), fra = plusDage(slut, Math.max(1, vent - KALLUFT)), til = plusDage(midt, KALLUFT);
  return {slut, midt, fra, til, sent:vent > 200, forbi:idag > til};
}
const maanedNavn = d => { const t = new Date(d + "T12:00").toLocaleDateString("da-DK", {month:"long", year:"numeric"}); return t[0].toUpperCase() + t.slice(1); };
function kalender(l){
  const med = l.map(x => ({x, k:kalSkoen(x.r, x.p)})), k = med.filter(y => y.k).sort((a, b) => a.k.midt.localeCompare(b.k.midt) || (a.x.r.navn || "").localeCompare(b.x.r.navn || "", "da"));
  return {venter:k.filter(y => !y.k.forbi), forbi:k.filter(y => y.k.forbi), uden:l.length - k.length};
}
let kalAlle = false;
function tegnKalender(){
  const K = $("kalender"), k = kalender(paaListen()); K.hidden = !mine.length; if (K.hidden){ K.innerHTML = ""; return; }
  const li = ({x, k}) => `<li><a href="#${esc(x.cvr)}">${esc(x.r.navn || "CVR " + x.cvr)}</a><small>Regnskab til ${esc(dato(k.slut))}. ${k.forbi ? `Vi ventede det senest omkring ${esc(dato(k.til))}` : `Ventes mellem ${esc(dato(k.fra))} og ${esc(dato(k.til))}`}${k.sent ? ". Sidste regnskab kom sent eller blev rettet, så skønnet er usikkert" : ""}</small></li>`;
  const vis = kalAlle ? k.venter : k.venter.slice(0, 12), grupper = Map.groupBy ? Map.groupBy(vis, y => y.k.midt.slice(0, 7)) : vis.reduce((m, y) => m.set(y.k.midt.slice(0, 7), [...(m.get(y.k.midt.slice(0, 7)) || []), y]), new Map());
  K.innerHTML = `<h3>Regnskabskalender</h3><p class="note">Her ventes de næste regnskaber${listeVis ? ` fra listen “${esc(listeVis)}”` : ""}. Datoerne er skøn.</p>
    ${k.forbi.length ? `<h4>Ikke kommet endnu</h4><ul class="kal">${k.forbi.slice(0, 10).map(li).join("")}</ul>${k.forbi.length > 10 ? `<p class="note">Og ${fmt(k.forbi.length - 10)} mere.</p>` : ""}<p class="note">Der kan være en almindelig grund, for eksempel et nyt regnskabsår.</p>` : ""}
    ${[...grupper].map(([m, l]) => `<h4>${esc(maanedNavn(m + "-01"))}</h4><ul class="kal">${l.map(li).join("")}</ul>`).join("")}
    ${vis.length < k.venter.length ? `<p><button class="ghost" type="button" id="kalMere">Vis alle ${fmt(k.venter.length)}</button></p>` : ""}${k.venter.length || k.forbi.length ? "" : "<p>Vi kan ikke regne et skøn ud for dine virksomheder endnu.</p>"}
    <details class="konto"><summary>Sådan regner vi</summary><p>Vi tæller, hvor mange dage der gik sidst, fra regnskabsåret sluttede, til regnskabet blev offentliggjort. Vi regner med det samme næste gang, plus og minus ${KALLUFT} dage. Vi har prøvet det på 60 virksomheder. Skønnet ramte rigtigt tre ud af fire gange.</p>${k.uden ? `<p>${fmt(k.uden)} ${k.uden === 1 ? "virksomhed har" : "virksomheder har"} ikke et regnskab, vi kan regne ud fra.</p>` : ""}</details>`;
  if ($("kalMere")) $("kalMere").onclick = () => { kalAlle = true; tegnKalender(); };
}

/* Egne grænser. Brugeren vælger selv, hvornår siden skal sige til. Det er et filter på fakta og ikke en vurdering */
// [navn, enhed, (r, p) => [nu, året før]]. p er kun med, når de to år kan sammenlignes
const andelPct = (a, b) => a == null || !(b > 0) ? null : 100 * a / b, pctAendr = (nu, foer) => nu == null || !(foer > 0) ? null : 100 * (nu / foer - 1);
const GFELT = {
  resultat:["Årets resultat", "t.DKK", (r, p) => [r.resultat, p?.resultat_f]],
  resultat_pct:["Ændring i årets resultat", "%", (r, p) => [p && pctAendr(p.resultat, p.resultat_f)]],
  brutto_pct:["Ændring i bruttofortjeneste", "%", (r, p) => [p && pctAendr(p.brutto, p.brutto_f)]],
  egenkapital:["Egenkapital", "t.DKK", (r, p) => [r.egenkapital, p?.egenkapital_f]],
  soliditet:["Soliditetsgrad", "%", (r, p) => [erBank(r) ? null : r.soliditet, p && andelPct(p.egenkapital_f, p.balance_f)]],
  likvider:["Likvide beholdninger", "t.DKK", (r, p) => [p?.likvider, p?.likvider_f]],
  gaeld_pct:["Ændring i gæld og hensættelser", "%", (r, p) => [p && p.balance != null && p.egenkapital != null && p.balance_f != null && p.egenkapital_f != null ? pctAendr(p.balance - p.egenkapital, p.balance_f - p.egenkapital_f) : null]],
  ansatte:["Ansatte", "", (r, p) => [r.ansatte, p?.ansatte_f]],
};
let graenser = null;   // null, til tabellen findes i Supabase
const gTal = (v, felt) => felt === "ansatte" ? fmt(v) : GFELT[felt][1] === "%" ? v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %" : kr(v);
const gTekst = g => `${GFELT[g.felt][0]} ${g.retning === "under" ? "under" : "over"} ${gTal(Number(g.tal), g.felt)}`;
// "ny": passeret siden året før. "er": på den forkerte side, også året før, eller året før er ikke kendt. "ok" eller "mangler"
function gStatus(g, x){
  const r = x.r, F = GFELT[g.felt]; if (!r || !F || r.tjek_tal || val(r) && !omregnet(r)) return {s:"mangler"};
  const q = x.p, dage = q?.periode_start ? dagTal(q.periode_slut, q.periode_start) + 1 : 0, p = q && q.periode_slut === r.periode_slut && dage >= 350 && dage <= 380 && (!q.valuta || q.valuta === "DKK") ? q : null;
  const [nu, foer] = F[2](r, p), t = Number(g.tal), over = v => g.retning === "under" ? v < t : v > t;
  return nu == null || !Number.isFinite(nu) ? {s:"mangler"} : !over(nu) ? {s:"ok", nu, foer} : {s:foer != null && !over(foer) ? "ny" : "er", nu, foer};
}
const gFor = g => mine.filter(x => !g.liste || (x.lister || []).includes(g.liste));
const gRamt = x => (graenser || []).filter(g => !g.liste || (x.lister || []).includes(g.liste)).map(g => ({g, ...gStatus(g, x)})).filter(y => y.s === "ny" || y.s === "er");
async function hentGraenser(){ try { graenser = (await min("graenser?select=id,felt,retning,tal,liste&order=oprettet")).filter(g => GFELT[g.felt]); } catch { graenser = null; } $("kOmr").querySelector("[data-o=graenser]").hidden = !graenser; }
function tegnGraenser(){
  const G = $("graenser"); if (!graenser){ G.innerHTML = ""; return; }
  const l = alleLister(), kort = g => {
    const alle = gFor(g).map(x => ({x, ...gStatus(g, x)})), ramt = alle.filter(y => y.s === "ny" || y.s === "er").sort((a, b) => (b.s === "ny") - (a.s === "ny") || (a.x.r.navn || "").localeCompare(b.x.r.navn || "", "da")), mangler = alle.filter(y => y.s === "mangler").length;
    return `<li data-g="${g.id}"><h3>${esc(gTekst(g))}</h3><p class="note">${g.liste ? `Listen “${esc(g.liste)}”` : "Alle mine virksomheder"} · ${fmt(ramt.length)} af ${fmt(alle.length)}</p>
      ${ramt.length ? `<ul class="kal">${ramt.slice(0, 20).map(y => `<li><a href="#${esc(y.x.cvr)}">${esc(y.x.r.navn || "CVR " + y.x.cvr)}</a>${y.s === "ny" ? ' <span class="maerke">Passeret i nyeste regnskab</span>' : ""}<small>${esc(gTal(y.nu, g.felt))}${y.foer == null ? "" : `. Året før ${esc(gTal(y.foer, g.felt))}`}. Regnskab til ${esc(dato(y.x.r.periode_slut))}</small></li>`).join("")}</ul>${ramt.length > 20 ? `<p class="note">Og ${fmt(ramt.length - 20)} mere.</p>` : ""}` : "<p>Ingen lige nu.</p>"}
      ${mangler ? `<p class="note">${fmt(mangler)} ${mangler === 1 ? "virksomhed har" : "virksomheder har"} ikke tallet, vi skal bruge.</p>` : ""}<button class="link" type="button" data-gslet="${g.id}">Slet grænsen</button></li>`; };
  G.innerHTML = `<p class="intro">Vælg selv, hvornår vi skal sige til. Når et nyt regnskab passerer din grænse, står det i dit morgenoverblik.</p>
    <form id="gForm" class="grid opf"><label>Tal<select id="gFelt">${Object.entries(GFELT).map(([k, [n, e]]) => `<option value="${k}">${n}${e ? ` (${e})` : ""}</option>`).join("")}</select></label><label>Sig til, når tallet er<select id="gRet"><option value="under">under</option><option value="over">over</option></select></label>
      <label>Grænse<input id="gVal" inputmode="decimal" required maxlength="14" placeholder="Fx 20"></label>${l.length ? `<label>Gælder for<select id="gListe"><option value="">Alle mine virksomheder</option>${l.map(n => `<option>${esc(n)}</option>`).join("")}</select></label>` : ""}<p style="margin:0;align-self:end"><button class="btn" type="submit">Gem grænsen</button></p></form><p id="gSvar" role="status"></p>
    ${graenser.length ? `<ul class="kompas">${graenser.map(kort).join("")}</ul>` : '<p class="note">Du har ingen grænser endnu. Prøv for eksempel “Soliditetsgrad under 20 %”.</p>'}
    <p class="note">Vi bruger tallene fra det nyeste offentliggjorte regnskab. Det er dine egne grænser og ikke en kreditvurdering.</p>`;
}
function gLaes(t){ const s = t.trim().replace(/\s/g, "").replace(/−/g, "-"), x = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : /^-?\d+([.,]\d+)?$/.test(s) ? s.replace(",", ".") : ""; return x === "" ? null : Number(x); }
$("graenser").addEventListener("submit", async e => {
  e.preventDefault(); const tal = gLaes($("gVal").value), S = $("gSvar"); if (tal == null){ S.textContent = "Skriv et tal, for eksempel 20 eller 1.500."; return; }
  const b = e.target.querySelector("button"); b.disabled = true;
  try { await min("graenser", "POST", {felt:$("gFelt").value, retning:$("gRet").value, tal, liste:$("gListe")?.value || null}); await hentGraenser(); if (!login()) return; tegnGraenser(); tegnMorgen(); $("gSvar").textContent = "Grænsen er gemt."; }
  catch(f){ if (!login()) return; b.disabled = false; S.textContent = f.message === "409" ? "Den grænse har du allerede." : graenser?.length >= 20 ? "Du kan have 20 grænser. Slet en først." : "Grænsen blev ikke gemt. Prøv igen."; }
});
$("graenser").addEventListener("click", async e => {
  const id = e.target.dataset.gslet; if (!id) return; e.target.disabled = true;
  try { await min("graenser?id=eq." + id, "DELETE"); await hentGraenser(); if (!login()) return; tegnGraenser(); tegnMorgen(); } catch { e.target.disabled = false; e.target.textContent = "Ikke slettet. Prøv igen"; }
});

/* Morgenoverblik: det, der er værd at se på i dag. Én linje pr. virksomhed, også når der er sket flere ting. Rækkefølgen er fast og står på siden */
function morgenLav(){
  const ud = [], frist = omDage(-30);
  for (const x of mine){
    const p = [], r = x.r, nyt = kompasNyt.filter(n => n.idag && Number(n.cvr) === Number(x.cvr));
    const m = naesteMoede(x.kunde_noter); if (m && lokalDag(m.moede_tid) <= omDage(1)) p.push([1, lokalDag(m.moede_tid) === iDag() ? "Møde i dag" : "Møde i morgen", "Kl. " + moedeKl(m.moede_tid)]);
    if (x.opfoelg && x.opfoelg <= iDag()) p.push([1, "Opfølgning", x.opfoelg === iDag() ? "Du har aftalt at følge op i dag" : `Du skulle have fulgt op ${dato(x.opfoelg)}`]);
    for (const n of nyt.filter(n => n.type === "proces" || n.type === "lukket")) p.push([2, "CVR", NYT[n.type](n)]);
    if (x.nyt && x.nyt.slice(0, 10) >= frist) for (const y of gRamt(x).filter(y => y.s === "ny")) p.push([3, "Din grænse", `${gTekst(y.g)}. Nu er tallet ${gTal(y.nu, y.g.felt)}`]);
    const g = nyt.find(n => n.type === "regnskab");
    if (g){
      const kan = r && !r.tjek_tal && r.resultat != null && !(val(r) && !omregnet(r)) && r.periode_slut === g.g?.periode_slut, f = kan ? resultatFoer(r, g.g) : null;
      p.push([4, "Nyt regnskab", kan ? `Årets resultat er ${kr(r.resultat)}${f == null ? "" : `. Året før ${kr(f)}`}` : "Åbn virksomheden for at se tallene"]);
      if (x.sig?.length) p.push([4, "Værd at se på", x.sig.map(s => s.navn).join(", ")]);
    }
    for (const n of nyt.filter(n => !["proces", "lukket", "regnskab"].includes(n.type))) p.push([5, "CVR", NYT[n.type](n)]);
    if (p.length) ud.push({x, p, v:p[0][0]});
  }
  return ud.sort((a, b) => a.v - b.v || (a.x.r?.navn || "").localeCompare(b.x.r?.navn || "", "da"));
}
let morgenAlle = false;
function tegnMorgen(){
  const M = $("morgen"); M.hidden = !mine.length; if (M.hidden){ M.innerHTML = ""; return; }
  const l = morgenLav(), vis = morgenAlle ? l : l.slice(0, 6), k = kalender(mine), snart = k.venter.filter(y => y.k.midt <= omDage(14)), s = soegninger.filter(x => Object.keys(x.nyt || {}).length);
  M.innerHTML = `<h3>Morgenoverblik</h3><p class="note">${esc((t => t[0].toUpperCase() + t.slice(1))(new Date().toLocaleDateString("da-DK", {weekday:"long", day:"numeric", month:"long"})))}</p>
    ${(m => m.length ? `<h4>Kommende møder</h4><ul class="mokom">${m.slice(0, 3).map(({x, n}) => `<li>${moedeBlad(n.moede_tid)}<div><a href="#${esc(x.cvr)}">${esc(x.r?.navn || "CVR " + x.cvr)}</a><small>${esc(storFor(moedeTekst(n.moede_tid)))}</small></div></li>`).join("")}</ul>${m.length > 3 ? `<p><a href="#watchlist/opfoelgning">Se alle ${fmt(m.length)} møder</a></p>` : ""}` : "")(kommendeMoeder())}
    ${l.length ? `<ul class="morgen">${vis.map(({x, p}) => `<li data-c="${esc(x.cvr)}"><a href="#${esc(x.cvr)}">${esc(x.r?.navn || "CVR " + x.cvr)}</a>${x.r?.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}<ul>${p.map(([v, h, t]) => `<li class="m${v}"><b>${h}</b> ${esc(t)}</li>`).join("")}</ul><p class="nytk"><a href="#moede/${esc(x.cvr)}">Mødeforberedelse</a></p></li>`).join("")}</ul>${vis.length < l.length ? `<p><button class="ghost" type="button" id="morgenMere">Vis alle ${fmt(l.length)}</button></p>` : ""}`
      : `<p><b>Intet nyt i dag.</b> ${k.venter.length ? `Det næste regnskab ventes fra ${esc(k.venter[0].x.r.navn || "CVR " + k.venter[0].x.cvr)} mellem ${esc(dato(k.venter[0].k.fra))} og ${esc(dato(k.venter[0].k.til))}.` : "Vi siger til her, når der sker noget."}</p>`}
    ${snart.length || s.length ? `<ul class="morgenl">${snart.length ? `<li><a href="#watchlist/opfoelgning">${fmt(snart.length)} ${snart.length === 1 ? "regnskab" : "regnskaber"} ventes inden for 14 dage</a></li>` : ""}${s.length ? `<li><a href="#watchlist/soegninger">Nyt i ${s.length === 1 ? "én gemt søgning" : fmt(s.length) + " gemte søgninger"}</a></li>` : ""}</ul>` : ""}
    <details class="konto"><summary>Sådan vælger vi</summary><p>Først dine møder i dag og i morgen og det, du selv har aftalt at følge op på. Så konkurs og lukning, dine egne grænser, nye regnskaber og til sidst andre ændringer i CVR. Det, der er nyt i dag, bliver stående til i morgen.</p></details>`;
  if ($("morgenMere")) $("morgenMere").onclick = () => { morgenAlle = true; tegnMorgen(); };
}
