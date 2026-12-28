/* ---------- Hele søgningen over på min watchlist ---------- */
const TILW_MAX = 1000;
function visTilW(){
  const b = $("tilW"), n = total; b.hidden = !rows.length; if (!rows.length) $("tilWb").hidden = true;
  b.textContent = n && n <= TILW_MAX ? n === 1 ? "Føj til min watchlist" : `Føj alle ${fmt(n)} til min watchlist` : "Føj listen til min watchlist";
}
const tilWSvar = h => { $("tilWb").hidden = false; $("tilWb").innerHTML = `<p role="status">${h}</p>`; };
$("tilW").onclick = async () => {
  if (!$("tilWb").hidden && $("tilWgo")) return $("tilWb").hidden = true;
  if (!login()){ huskRetur("#soeg"); return tilWSvar('Log ind for at gemme listen på din watchlist. Din søgning venter på dig, når du er logget ind. <a href="#raadgiver">Log ind eller opret dig gratis</a>'); }
  if (total === null) return tilWSvar("Vi er ved at tælle listen op. Prøv igen om et øjeblik.");
  if (total > TILW_MAX) return tilWSvar(`Listen har ${fmt(total)} virksomheder. Der er plads til ${fmt(TILW_MAX)} på din watchlist. Sæt flere krav ovenfor, så listen bliver kortere.`);
  const f = readForm(), B = $("tilWb"); await lister(); B.hidden = false;
  B.innerHTML = `<h3 tabindex="-1">Føj ${fmt(total)} til min watchlist</h3>${harLister !== false ? '<label>Giv listen et navn (kan springes over)<input id="tilWnavn" maxlength="40" placeholder="Fx Solide i Silkeborg"></label>' : ""}
    ${f.skjul ? "" : '<label class="chk"><input id="tilWrb" type="checkbox"> Spring de reklamebeskyttede over</label>'}<p class="stknap"><button class="btn" type="button" id="tilWgo">Føj til watchlist</button><button class="ghost" type="button" id="tilWnej">Fortryd</button></p><p id="tilWs" role="status"></p>`;
  B.querySelector("h3").focus({preventScroll:true}); B.scrollIntoView({block:"nearest"}); $("tilWnej").onclick = () => { B.hidden = true; $("tilW").focus(); };
  $("tilWgo").onclick = () => tilWGem(f);
};
async function tilWGem(f){
  const sig = t => { if ($("tilWs")) $("tilWs").textContent = t; }, navn = rensListe($("tilWnavn")?.value || ""), uden = $("tilWrb")?.checked, hvem = login()?.mail; if (harCpr(navn)) return sig(CPR_NEJ);
  $("tilWgo").disabled = true; sig("Henter listen…"); let gemt = 0;
  try{
    await listerKlar(); const alle = [];
    for (let off = 0; off <= TILW_MAX; off += 500){ const p = buildQuery(uden ? {...f, skjul:true} : f); p.set("select", "cvr_nummer,reklamebeskyttet"); p.set("limit", 500); p.set("offset", off); const s = await (await igen(() => api(p))).json(); alle.push(...s); if (s.length < 500) break; }
    const har = new Map((await min(`kunder?select=cvr${harLister !== false ? ",lister" : ""}&limit=1000`)).map(x => [x.cvr, x])), nye = alle.filter(x => !har.has(x.cvr_nummer));
    if (har.size + nye.length > TILW_MAX){ $("tilWgo").disabled = false; return sig(`Der er plads til ${fmt(TILW_MAX)} på din watchlist, og du har ${fmt(har.size)} i forvejen. Listen giver ${fmt(nye.length)} nye. Sæt flere krav, eller fjern nogle først.`); }
    if (login()?.mail !== hvem) throw new Error("login");
    for (let i = 0; i < nye.length; i += 100){ sig(`Gemmer ${fmt(i)} af ${fmt(nye.length)}…`); await min("kunder", "POST", nye.slice(i, i + 100).map(x => ({cvr:x.cvr_nummer, aarsag:x.reklamebeskyttet ? "overblik" : null, ...(navn ? {lister:[navn]} : {})})), "return=minimal"); gemt = Math.min(nye.length, i + 100); }
    // Dem, der allerede er på watchlisten, kommer også på den nye liste. De, der står på de samme lister, bliver rettet sammen
    if (navn){ const g = new Map(); for (const x of alle){ const y = har.get(x.cvr_nummer), l = y?.lister || []; if (y && !l.includes(navn) && l.length < 10){ const k = JSON.stringify(l); g.set(k, [...(g.get(k) || []), y.cvr]); } }
      for (const [k, c] of g) for (let i = 0; i < c.length; i += 100) await min(`kunder?cvr=in.(${c.slice(i, i + 100).join()})`, "PATCH", {lister:[...JSON.parse(k), navn]}, "return=minimal"); }
    wKlar = null; tilWSvar(`<b>${fmt(nye.length)} ny${nye.length === 1 ? "" : "e"} på din watchlist.</b> ${alle.length - nye.length ? fmt(alle.length - nye.length) + " var der i forvejen. " : ""}${navn ? `De er på listen “${esc(navn)}”. ` : ""}<a href="#watchlist/virksomheder">Se min watchlist</a>`); hentPaaListe();
  }catch{ hentPaaListe(); if (!login()) return tilWSvar('Dit login er udløbet. <a href="#raadgiver">Log ind igen</a>, og prøv en gang til.'); $("tilWgo") && ($("tilWgo").disabled = false); sig(gemt ? `${fmt(gemt)} blev gemt, og så gik det galt. Prøv igen, så kommer resten med.` : "Listen blev ikke gemt. Prøv igen om lidt."); }
}
