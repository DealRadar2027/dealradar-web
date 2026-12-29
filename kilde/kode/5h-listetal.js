/* ---------- "Min liste i tal": hvordan ser virksomhederne på listen ud samlet? Kun tal, der allerede er hentet ----------
   Midten er den midterste virksomhed og ikke et gennemsnit, for én stor virksomhed kan trække et gennemsnit skævt.
   Der bliver aldrig lagt beløb sammen: et moderselskab og dets datter ville tælle dobbelt. */
const LTMIN = 3;   // færre end tre siger ikke noget samlet
const midten = l => { const s = l.filter(v => v != null && Number.isFinite(v)).sort((a, b) => a - b), n = s.length; return n ? {n, v:n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2} : {n:0, v:null}; };
function listeTal(l){
  const r = l.map(x => x.r).filter(Boolean), tal = r.filter(x => x.periode_slut && !x.tjek_tal && !(val(x) && !omregnet(x))), har = k => tal.filter(x => x[k] != null);
  const brancher = new Map(); for (const x of r) if (x.branche) brancher.set(x.branche, (brancher.get(x.branche) || 0) + 1);
  return {alle:l.length, tal:tal.length, res:midten(tal.map(x => x.resultat)), sol:midten(tal.filter(x => !erBank(x)).map(x => x.soliditet)), ans:midten(r.map(x => x.ansatte)),
    under:[har("resultat").filter(x => x.resultat < 0).length, har("resultat").length], negativ:[har("egenkapital").filter(x => x.egenkapital < 0).length, har("egenkapital").length],
    brancher:[...brancher].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "da")).slice(0, 3)};
}
function tegnListeTal(l){
  const D = $("listeTal"), t = listeTal(l); D.hidden = t.tal < LTMIN; if (D.hidden) return;
  const li = (navn, v, n) => n >= LTMIN ? `<li><span>${navn}<small>Regnet på ${fmt(n)} virksomheder</small></span><span class="n">${esc(v)}</span></li>` : "", af = ([a, n]) => `${fmt(a)} af ${fmt(n)}`;
  $("listeTalI").innerHTML = `<ul class="lign">${li("Årets resultat, midten", kr(Math.round(t.res.v)), t.res.n)}${li("Soliditetsgrad, midten", (t.sol.v ?? 0).toLocaleString("da-DK", {maximumFractionDigits:1}) + " %", t.sol.n)}${li("Ansatte, midten", (t.ans.v ?? 0).toLocaleString("da-DK", {maximumFractionDigits:1}), t.ans.n)}${li("Med underskud", af(t.under), t.under[1])}${li("Med negativ egenkapital", af(t.negativ), t.negativ[1])}</ul>
    ${t.brancher.length ? `<p><b>Flest i:</b> ${t.brancher.map(([b, n]) => `${esc(b)} (${fmt(n)})`).join(", ")}</p>` : ""}
    <p class="note">Midten betyder, at halvdelen ligger over og halvdelen under. ${t.alle > t.tal ? `${fmt(t.alle - t.tal)} ${t.alle - t.tal === 1 ? "virksomhed" : "virksomheder"} på listen har ikke tal, vi kan bruge. ` : ""}Regnskaberne kan slutte på forskellige tidspunkter. Det er ikke en vurdering af virksomhederne.</p>`;
}
