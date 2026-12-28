/* ---------- Levende dele på forsiden: linjen med nye regnskaber, gættespillet og bevægelser ---------- */
const naarSet = (el, f, t = .25) => { const o = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)){ o.disconnect(); f(); } }, {threshold:t}); o.observe(el); return o; };
// Tæller et beløb op til det, der står. Teksten ender altid præcis, som den var
function taelTal(b, ms = 900){
  if (roligt() || !b) return; const hel = b.textContent, m = hel.match(/\d[\d.]*(,\d+)?/); if (!m) return;
  const til = +m[0].replace(/\./g, "").replace(",", "."), dec = m[1] ? m[1].length - 1 : 0, fra = performance.now(); b.style.minWidth = b.offsetWidth + "px";
  const trin = nu => { if (!b.isConnected) return; const k = Math.min(1, (nu - fra) / ms); b.textContent = k < 1 ? hel.replace(m[0], (til * (1 - (1 - k) ** 3)).toLocaleString("da-DK", {minimumFractionDigits:dec, maximumFractionDigits:dec})) : hel; if (k < 1) requestAnimationFrame(trin); else b.style.minWidth = ""; }; requestAnimationFrame(trin);
}
// Kortene øverst: en virksomhed fra toplisten med fem års resultat, de nye regnskaber og dagens historie. Følger valgt område
let sc = null, scTid = 0;
async function visScene(){
  const nu = {b:"alle", o:valg.o, m:"res", n:10}; if (kunTop || sc?.o === nu.o) return;
  const min = sc = {o:nu.o, l:[], i:0}; let d;
  try { d = await hentValg(nu); } catch { if (sc === min){ sc = null; $("scene").hidden = true; } return; }
  if (sc !== min) return;
  min.l = (d.o[nu.o]?.res?.t || []).filter(x => !d.s[x[0]][3]).map(x => d.s[x[0]]); $("scene").hidden = !min.l.length; if (!min.l.length) return;
  // En ny, hver gang siden bliver åbnet. Browseren husker kun, hvilket nummer der blev vist sidst
  let s = NaN; try { s = parseInt(localStorage.getItem("skort"), 10); } catch {} min.i = ((Number.isInteger(s) ? s : Math.floor(Math.random() * min.l.length)) + 1) % min.l.length; skHusk(min);
  $("skHvor").textContent = `Fra toplisten ${iOmr(nu.o)}`; $("skNaeste").hidden = min.l.length < 2;
  const mp = d.o[nu.o]?.mp; $("sk3").hidden = !mp?.n;
  if (mp?.n){ $("sk3").href = `#top/alle/${nu.o}/mp`; $("sk3").innerHTML = `<b>${fmt(mp.n)}</b><span>gik fra minus til plus</span>`; taelTal($("sk3").firstChild); }
  skTur = min.l.length; $("skPause").hidden = roligt() || min.l.length < 2; if (skStop) skSaetStop(false);
  visSceneFirma(min); visSceneNyt(min);
}
const skHusk = s => { try { localStorage.setItem("skort", s.i); } catch {} };
// Kortet skifter selv til den næste virksomhed. Det venter, når man peger på det, eller det ikke kan ses, og stopper efter én tur gennem listen
let skTid = 0, skStop = false, skSynlig = true, skTur = 0;
const skSaetStop = s => { skStop = s; clearTimeout(skTid); const P = $("skPause"); P.textContent = s ? "▶" : "❚❚"; P.setAttribute("aria-label", s ? "Lad kortet køre videre" : "Sæt kortet på pause"); };
function skVent(min){
  clearTimeout(skTid); if (skStop || roligt() || min.l.length < 2) return;
  skTid = setTimeout(() => {
    if (sc !== min || skStop) return; if (document.hidden || !skSynlig || $("forside").hidden || $("scene").matches(":hover,:focus-within")) return skVent(min);
    if (--skTur < 1) return skSaetStop(true);
    min.i = (min.i + 1) % min.l.length; skHusk(min); visSceneFirma(min, true);
  }, 6000);
}
$("skPause").onclick = () => { skSaetStop(!skStop); if (!skStop && sc?.l.length){ skTur = sc.l.length; sc.i = (sc.i + 1) % sc.l.length; skHusk(sc); visSceneFirma(sc, true); } };
$("skInd").addEventListener("pointerdown", () => { if (sc?.l.length > 1 && !roligt()) skSaetStop(true); });   // man er ved at læse et år eller åbne virksomheden
new IntersectionObserver(l => { skSynlig = l[0].isIntersecting; }, {threshold:.3}).observe($("sk1"));
addEventListener("resize", () => { $("skInd").style.minHeight = ""; });
async function visSceneFirma(min, selv){
  clearTimeout(skTid);
  const c = min.l[min.i], nr = min.nr = (min.nr || 0) + 1; let r, h;
  if (!selv) $("sk1").setAttribute("aria-busy", "true");
  try { [r, h] = (await Promise.all([hent({select:"*", cvr_nummer:"eq." + c[0]}), hent({select:"valuta,aar", cvr:"eq." + c[0]}, "regnskab_historik").catch(() => [])])).map(x => x[0]); } catch {}
  if (sc !== min || nr !== min.nr) return;
  $("sk1").removeAttribute("aria-busy");
  const I = $("skInd"), glid = min.vist && !roligt(); min.vist = true;
  if (glid){ await I.animate([{opacity:1}, {opacity:0, transform:"translateX(-36px)"}], {duration:220, easing:"ease-in"}).finished.catch(() => {}); if (sc !== min || nr !== min.nr) return; }
  $("skInd").innerHTML = `<a class="sknavn" href="#${c[0]}">${esc(c[1])}</a><small>${esc([c[2], c[4] && "Hele koncernen"].filter(Boolean).join(" · "))}</small><div class="sktal"><b>${esc(r ? kr(r.resultat) : "Åbn virksomheden")}</b>${r ? `<small>i ${esc((r.periode_slut || "").slice(0, 4))}</small>` : ""}</div><div class="kv5" id="skKurve"></div>`;
  if (r){ taelTal($("skInd").querySelector("b")); visKurve(r, {}, h, $("skKurve")); }
  I.style.minHeight = Math.max(parseFloat(I.style.minHeight) || 0, I.offsetHeight) + "px";   // så siden ikke hopper, når kurven mangler
  if (glid) I.animate([{opacity:0, transform:"translateX(44px)"}, {opacity:1, transform:"none"}], {duration:380, easing:"cubic-bezier(.2,.8,.2,1)"});
  skVent(min);
}
function visSceneNyt(min){   // skifter fem gange og bliver så stående
  clearTimeout(scTid); hentTop("nye").then(d => {
    const l = (d.o[min.o]?.res?.t || []).filter(x => !d.s[x[0]][3]); if (l.length > 8) l.splice(0, 3); l.length = Math.min(6, l.length); $("sk2").hidden = !l.length; if (!l.length || sc !== min) return;
    let i = 0; const vis = () => {
      if (sc !== min) return; if (document.hidden || $("forside").hidden){ scTid = setTimeout(vis, 4000); return; }
      const c = d.s[l[i][0]]; $("sk2").innerHTML = `<div><small>Nyt regnskab</small><b>${esc(c[1])}</b><span>${esc(kr(l[i][1]))} i overskud</span></div>`;
      if (++i < l.length && !roligt()) scTid = setTimeout(vis, 4000);
    }; vis();
  }).catch(() => { $("sk2").hidden = true; });
}
$("skNaeste").onclick = () => { if (!sc?.l.length) return; sc.i = (sc.i + 1) % sc.l.length; skHusk(sc); visSceneFirma(sc); };
// Linjen: de største nye regnskaber i hele landet. Den står stille uden for skærmen, under musen, og når man trykker på pause
async function visLinje(){
  const L = $("linje"); if (L.dataset.klar) return;
  let d; try { d = await hentTop("nye"); } catch { return; }
  const l = d.o.dk?.res?.t || []; if (l.length < 4 || L.dataset.klar) return;
  L.dataset.klar = 1;
  const del = kopi => `<ul${kopi ? ' aria-hidden="true"' : ""}>${l.map(([i, v]) => { const c = d.s[i]; return `<li><a href="#${c[0]}"${kopi ? ' tabindex="-1"' : ""}><b>${esc(c[1])}</b> <span>${esc(kr(v))} i overskud</span></a></li>`; }).join("")}</ul>`;
  $("linjeSpor").innerHTML = del(false) + (roligt() ? "" : del(true));
  if (roligt()) return;
  const P = $("linjePause"); P.hidden = false;
  P.onclick = () => { const s = L.classList.toggle("stop"); P.textContent = s ? "▶" : "❚❚"; P.setAttribute("aria-label", s ? "Start linjen igen" : "Sæt linjen på pause"); };
  new IntersectionObserver(x => L.classList.toggle("ude", !x[0].isIntersecting)).observe(L);
  L.classList.add("koer");
}
// Gættespillet: to virksomheder fra toplisten over årets resultat. Følger valgt område og branche
let spil = null, stime = 0;
async function visSpil(){
  const nu = {...valg}, G = $("spil"); let d;
  try { d = await hentValg(nu); } catch { G.hidden = true; return; }
  if (nu.o !== valg.o || nu.b !== valg.b) return;
  spil = {n:nu, i:[], ...spilListe(d, nu.o)}; stime = 0;
  G.hidden = spil.l.length < 4; if (!G.hidden) nytSpil();
}
const spilListe = (d, o) => ({s:d.s, l:(d.o[o]?.res?.t || []).filter(x => x[1] > 0)});
function nytSpil(){
  const l = spil.l, par = [];
  for (let a = 0; a < l.length; a++) for (let b = a + 1; b < Math.min(l.length, a + 9); b++) if (l[a][1] > l[b][1] * 1.02) par.push([a, b]);
  if (!par.length){ $("spil").hidden = true; return; }
  let frie = par.filter(p => !spil.i.includes(p.join())); if (!frie.length){ spil.i = []; frie = par; }
  const p = frie[Math.floor(Math.random() * frie.length)]; spil.i.push(p.join());
  spil.p = Math.random() < .5 ? p : [p[1], p[0]]; spil.svar = null;
  $("spilSted").textContent = `Fra toplisten ${iOmr(valg.o)}${valg.b === "alle" ? "" : " · " + $("tBranche").selectedOptions[0].text}. Årets resultat i det nyeste regnskab.`;
  $("spilValg").innerHTML = spil.p.map((x, i) => { const c = spil.s[l[x][0]]; return `<button type="button" data-g="${i}"><b>${esc(c[1])}</b><small>${esc([c[2], c[4] && "Hele koncernen", c[3] && "Reklamebeskyttet"].filter(Boolean).join(" · "))}</small><span class="sm"><i></i></span><span class="st"></span></button>`; }).join("");
  $("spilSvar").textContent = stime ? `${stime} rigtige i træk` : "Tryk på den, du tror tjener mest."; $("spilNaeste").hidden = true; $("spilLinks").innerHTML = "";
}
function gaet(g){
  if (!spil || spil.svar != null) return; spil.svar = g;
  const v = spil.p.map(x => spil.l[x][1]), bedst = v[0] > v[1] ? 0 : 1, rigtigt = g === bedst, maks = Math.max(...v);
  stime = rigtigt ? stime + 1 : 0;
  [...$("spilValg").children].forEach((b, i) => { b.classList.add(i === bedst ? "vandt" : "tabte"); b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-pressed", i === g); b.querySelector("i").style.width = Math.max(2, 100 * v[i] / maks) + "%"; b.querySelector(".st").textContent = kr(v[i]); });
  const navn = i => spil.s[spil.l[spil.p[i]][0]];
  $("spilSvar").textContent = `${rigtigt ? "Rigtigt!" : "Ikke denne gang."} ${navn(bedst)[1]} tjener mest.${stime > 1 ? ` ${stime} rigtige i træk.` : ""}`;
  $("spilLinks").innerHTML = [0, 1].map(i => `<a href="#${navn(i)[0]}">Se ${esc(navn(i)[1])}</a>`).join("");
  $("spilNaeste").hidden = false;
  const s = spil, f = topFilNavn({...s.n, n:100});   // flere at vælge mellem, når man først er i gang
  if (!s.stor){ s.stor = true; hentTop(f).then(d => { const x = spilListe(d, s.n.o); if (spil === s && x.l.length > s.l.length) s.ny = x; }).catch(() => {}); }
}
$("spilValg").onclick = e => { const b = e.target.closest("[data-g]"); if (b) gaet(+b.dataset.g); };
$("spilNaeste").onclick = () => { if (spil.ny){ Object.assign(spil, spil.ny, {ny:null, i:[]}); } nytSpil(); $("spilValg").firstElementChild?.focus({preventScroll:true}); };
// Søjlerne på toplisten vokser frem, og raketternes tal tæller op, første gang man ser dem
let barSet = null, rakSet = null;
function bevaeg(){
  if (roligt()) return;
  const T = $("tListe"); barSet?.disconnect(); T.classList.remove("gro"); barSet = naarSet(T, () => T.classList.add("gro"), .05);
  const R = $("rListe"); if (rakSet || !R.children.length) return;
  rakSet = naarSet(R, () => R.querySelectorAll("b").forEach(b => taelTal(b)), .3);
}
