/* ---------- Hænger to virksomheder sammen? Kun efter login. Bruger de samme ejerdata som koncerndiagrammet ----------
   Kun selskaber. Personer er med vilje ikke med: i svaret kan en person ikke genkendes fra det ene selskab til det andet. */
function findForbindelse(grafer, a, b){
  const noder = new Map(), kanter = new Map(), A = "c" + a, B = "c" + b;
  for (const g of grafer){
    for (const n of g.noder) if (n.cvr) noder.set("c" + n.cvr, {...noder.get("c" + n.cvr), ...n});
    for (const k of g.kanter) kanter.set(k.fra + ">" + k.til, k);
  }
  const nabo = new Map();
  for (const k of kanter.values()) if (noder.has(k.fra) && noder.has(k.til) && k.fra !== k.til)
    for (const [x, y, ned] of [[k.fra, k.til, true], [k.til, k.fra, false]]) (nabo.get(x) || nabo.set(x, []).get(x)).push({til:y, ned, k});
  // Korteste vej. Er to lige korte, vinder den, der går op til en fælles ejer
  const fra = new Map([[A, null]]);
  for (let led = [A]; led.length && !fra.has(B);){
    const ny = [];
    for (const x of led) for (const s of (nabo.get(x) || []).sort((p, q) => p.ned - q.ned)) if (!fra.has(s.til)){ fra.set(s.til, {fra:x, ...s}); ny.push(s.til); }
    led = ny;
  }
  if (!fra.has(B) || A === B) return null;
  const trin = []; for (let x = B; fra.get(x); x = fra.get(x).fra) trin.unshift(fra.get(x));
  const m = trin.map(t => t.ned ? "n" : "o").join(""), vej = [noder.get(A), ...trin.map(t => noder.get(t.til))], top = vej[m.lastIndexOf("o") + 1];
  const art = /^n+$/.test(m) ? "ejer" : /^o+$/.test(m) ? "ejes" : /^o+n+$/.test(m) ? "faelles" : /^n+o+$/.test(m) ? "sammen" : "andet";
  return {art, trin, vej, top, bund:vej[m.indexOf("o")]};
}
const forbTekst = (f, a, b) => {
  const del = f.trin.every(t => /^100/.test(t.k.andel || "")) ? "hele" : "en del af", gennem = f.trin.length > 1 ? " gennem andre selskaber" : "";
  return {ejer:`${a} ejer ${del} ${b}${gennem}.`, ejes:`${b} ejer ${del} ${a}${gennem}.`, faelles:`De har en fælles ejer: ${f.top.navn || "CVR " + f.top.cvr}.`,
    sammen:`De ejer begge en del af ${f.bund?.navn || "det samme selskab"}.`, andet:"De hænger sammen gennem flere selskaber."}[f.art];
};
function forbVis(f, svar, a, b){
  const helt = svar.every(g => g.status?.op === "ok"), forbehold = "<p class=\"note\">Vi ser på selskaber, der ejer hinanden: alle led op og to led ned, hvor andelen er mindst 5 %. Vi ser ikke på personer. To virksomheder kan altså godt have den samme person bag sig, uden at det står her. Kilde: CVR.</p>";
  if (!f) return `<p><b>Vi fandt ingen forbindelse gennem selskaber.</b>${helt ? "" : " Vi kunne ikke se hele vejen op, så der kan være en, vi ikke har fundet."}</p>${forbehold}`;
  const kort = n => `<a href="#${esc(n.cvr)}">${esc(n.navn || "CVR " + n.cvr)}</a>${n.lukket ? ' <span class="rb tt">Lukket</span>' : ""}<small>${esc(kdArt(n))}</small>`;
  return `<p><b>${esc(forbTekst(f, a, b))}</b></p><ol class="forb"><li>${kort(f.vej[0])}</li>${f.trin.map((t, i) => `<li><span class="fpil">${t.ned ? "↓ ejer" : "↑ ejes af"} · ${esc(kdLinje(t.k))}</span>${kort(f.vej[i + 1])}</li>`).join("")}</ol>${forbehold}`;
}
function forbStart(d, her){
  const F = $("modF"); if (!F) return;
  const top = "<h3>Hænger de sammen?</h3>", [a, b] = d.map(x => x.r), n = r => r.navn || "CVR " + r.cvr_nummer;
  if (!login()){ F.innerHTML = `${top}<p>Log ind for at se, om de har en fælles ejer. Det er gratis.</p><p><a class="btn ghost" href="#raadgiver">Log ind eller opret dig</a></p>`; F.querySelector("a").onclick = () => localStorage.setItem(RETUR, JSON.stringify({h:location.hash, t:Date.now(), f:readForm(), sort})); return; }
  F.innerHTML = `${top}<p>Se, om den ene ejer den anden, eller om de har en fælles ejer.</p><p><button class="btn ghost" type="button">Find forbindelsen</button></p>`;
  F.querySelector("button").onclick = async () => {
    F.innerHTML = top + '<p class="note" role="status">Leder i ejerforhold fra CVR…</p>';
    let svar; try { svar = await Promise.all([a, b].map(r => hentKoncern({cvr:r.cvr_nummer}))); if (svar.some(x => !x.noder)) throw 0; }
    catch { if (her() && $("modF") === F) F.innerHTML = login() ? `${top}<div class="err" role="alert">Vi kan ikke få fat i CVR lige nu. Prøv igen om lidt.</div>` : `${top}<p>Dit login er udløbet. Log ind igen.</p>`; return; }
    if (her() && $("modF") === F && login()) F.innerHTML = top + forbVis(findForbindelse(svar, a.cvr_nummer, b.cvr_nummer), svar, n(a), n(b));
  };
}
