/* ---------- Ejere, søsterselskaber og datterselskaber som en liste under koncerndiagrammet. Kun selskaber, ingen personer ---------- */
// Alle selskaber opad og nedad fra et selskab: Map(id => {led, via}), hvor via er leddet lige før
function relGang(kanter, start, op){
  const ud = new Map(); let nu = [start];
  for (let led = 1; nu.length && led < 30; led++){ const ny = []; for (const x of nu) for (const k of kanter) if (k.type === "ejer" && (op ? k.til : k.fra) === x){ const y = op ? k.fra : k.til; if (y !== start && !ud.has(y)){ ud.set(y, {led, via:x, k}); ny.push(y); } } nu = ny; }
  return ud;
}
function relDel(kanter, noder, valgt){   // {op, ned}: selskaber i hvert led
  const f = m => [...m].filter(([id]) => noder.get(id)?.cvr).map(([id, x]) => ({n:noder.get(id), ...x})); return {op:f(relGang(kanter, valgt, true)), ned:f(relGang(kanter, valgt, false))};
}
// Søstre: det, en ejer også ejer direkte. Selskabet selv og alt over og under det er ikke søstre
function relSoestre(kanter, noder, valgt, ejere){
  const uden = new Set([valgt, ...relGang(kanter, valgt, true).keys(), ...relGang(kanter, valgt, false).keys()]), set = new Set();
  return ejere.map(e => ({ejer:e, l:kanter.filter(k => k.fra === e.n.id && k.type === "ejer" && !uden.has(k.til) && noder.get(k.til)?.cvr && !set.has(k.til) && set.add(k.til)).map(k => ({n:noder.get(k.til), k}))})).filter(x => x.l.length);
}
const relLi = (n, tekst) => `<li><a href="#${esc(n.cvr)}">${esc(n.navn || "CVR " + n.cvr)}</a>${n.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}${n.lukket ? ' <span class="maerke">Lukket</span>' : ""}<small>${esc(tekst)}</small></li>`;
const relAndel = k => k.andel ? "Ejerandel " + k.andel : "Ejerandel ikke oplyst";
function relHtml(d){
  const {op, ned} = relDel(d.kanter, d.noder, d.valgt), navn = id => d.noder.get(id)?.navn || "et andet selskab", gr = (t, l, f) => l.length ? `<h4>${t} (${fmt(l.length)})</h4><ul class="kdp">${l.map(f).join("")}</ul>` : "";
  const dir = x => relLi(x.n, relAndel(x.k)), ind = x => relLi(x.n, `Gennem ${navn(x.via)}. ${relAndel(x.k)} af det led`), soes = d.soes ? relSoestre(d.kanter, d.noder, d.valgt, d.soes.ejere) : [];
  const h = gr("Ejer direkte", op.filter(x => x.led === 1), dir) + gr("Ejer gennem andre selskaber", op.filter(x => x.led > 1), ind) + gr("Datterselskaber", ned.filter(x => x.led === 1), dir) + gr("Datterselskaber længere nede", ned.filter(x => x.led > 1), ind);
  const s = !op.length ? "" : !d.soes ? '<h4>Søsterselskaber</h4><p>Se, hvad ejerne ellers ejer.</p><p><button type="button" class="ghost" id="relS">Find søsterselskaber</button></p><p id="relF" role="status"></p>'
    : `<h4>Søsterselskaber</h4>${soes.map(x => `<p class="note">Fælles ejer: <b>${esc(x.ejer.n.navn)}</b></p><ul class="kdp">${x.l.map(y => relLi(y.n, relAndel(y.k))).join("")}</ul>`).join("") || "<p>CVR viser ingen søsterselskaber hos de ejere, vi har set på.</p>"}<p class="note">Vi har set på ${d.soes.ejere.length === 1 ? "én ejer" : fmt(d.soes.ejere.length) + " ejere"}${d.soes.flere ? ". Der er flere selskaber, end vi kan vise" : ""}.</p>`;
  return h || s ? `<h3>Ejere, søstre og døtre</h3>${h}${s}<p class="note">Kun selskaber med dansk CVR-nummer og en andel på mindst 5 %. Personer står i ejertræet. Vi ganger ikke andele sammen, for CVR oplyser dem ofte som et interval.</p>` : "";
}
function relTegn(){
  const R = $("kdRel"), min = kd; if (!R || !min) return; R.innerHTML = relHtml(min); R.hidden = !R.innerHTML; if (!$("relS")) return;
  $("relS").onclick = async e => {
    const b = e.target, ejere = relDel(min.kanter, min.noder, min.valgt).op.sort((a, c) => a.led - c.led).slice(0, 4); b.disabled = true; b.textContent = "Henter…";
    try {
      const svar = await Promise.all(ejere.map(x => hentKoncern({cvr:x.n.cvr, koncern:"ned"}))); if (kd !== min || !min.her()) return;
      // De nye selskaber står kun på listen. Diagrammet bliver ikke større af det
      const noder = new Map(min.noder), kanter = [...min.kanter]; for (const d of svar){ for (const x of d.noder) if (!noder.has(x.id)) noder.set(x.id, x); for (const k of d.kanter) if (!kanter.some(y => y.fra === k.fra && y.til === k.til)) kanter.push(k); }
      $("kdRel").innerHTML = relHtml({valgt:min.valgt, noder, kanter, soes:{ejere, flere:svar.some(d => d.flere)}});
    } catch(f){ if (!login()) return visKoncern(min.cvr); if (kd !== min || !$("relF")) return; b.disabled = false; b.textContent = "Prøv igen"; $("relF").textContent = f === 429 ? "Du har slået mange op. Vent et minut." : "Det kunne ikke hentes lige nu."; }
  };
}
