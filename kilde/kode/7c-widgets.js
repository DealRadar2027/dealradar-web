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
  $("skHvor").textContent = `Fra toplisten ${iOmr(nu.o)}`; $("skNaeste").hidden = $("skForrige").hidden = min.l.length < 2;
  const mp = d.o[nu.o]?.mp; $("sk3").hidden = !mp?.n;
  if (mp?.n){ $("sk3").href = `#top/alle/${nu.o}/mp`; $("sk3").innerHTML = `<b>${fmt(mp.n)}</b><span>gik fra minus til plus <i class="skmere" aria-hidden="true">›</i></span>`; taelTal($("sk3").firstChild); }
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
async function visSceneFirma(min, selv, vej = 1){
  clearTimeout(skTid); if (min.l.length > 1) $("skPrik").innerHTML = min.l.map((x, i) => `<i${i === min.i ? ' class="nu"' : ""}></i>`).join("") + `<small>${min.i + 1} af ${min.l.length}</small>`; else $("skPrik").innerHTML = "";
  const c = min.l[min.i], nr = min.nr = (min.nr || 0) + 1; let r, h;
  if (!selv) $("sk1").setAttribute("aria-busy", "true");
  try { [r, h] = (await Promise.all([hent({select:"*", cvr_nummer:"eq." + c[0]}), hent({select:"valuta,aar", cvr:"eq." + c[0]}, "regnskab_historik").catch(() => [])])).map(x => x[0]); } catch {}
  if (sc !== min || nr !== min.nr) return;
  $("sk1").removeAttribute("aria-busy");
  const I = $("skInd"), glid = min.vist && !roligt(); min.vist = true;
  if (glid){ await I.animate([{opacity:1}, {opacity:0, transform:`translateX(${-36 * vej}px)`}], {duration:220, easing:"ease-in"}).finished.catch(() => {}); if (sc !== min || nr !== min.nr) return; }
  $("skInd").innerHTML = `<a class="sknavn" href="#${c[0]}">${esc(c[1])}</a><small>${esc([c[2], c[4] && "Hele koncernen"].filter(Boolean).join(" · "))}</small><div class="sktal"><b>${esc(r ? kr(r.resultat) : "Åbn virksomheden")}</b>${r ? `<small>i ${esc((r.periode_slut || "").slice(0, 4))}</small>` : ""}${skMod(r, h)}</div><div class="kv5" id="skKurve"></div>`; $("skAabn").href = "#" + c[0]; $("skAabn").hidden = false; $("sk1").dataset.klar = 1;
  if (r){ taelTal($("skInd").querySelector("b")); visKurve(r, {}, h, $("skKurve")); }
  I.style.minHeight = Math.max(parseFloat(I.style.minHeight) || 0, I.offsetHeight) + "px";   // så siden ikke hopper, når kurven mangler
  if (glid) I.animate([{opacity:0, transform:`translateX(${44 * vej}px)`}, {opacity:1, transform:"none"}], {duration:380, easing:"cubic-bezier(.2,.8,.2,1)"});
  skVent(min);
}
function visSceneNyt(min){   // skifter fem gange og bliver så stående
  clearTimeout(scTid); hentTop("nye").then(d => {
    const l = (d.o[min.o]?.res?.t || []).filter(x => !d.s[x[0]][3]); if (l.length > 8) l.splice(0, 3); l.length = Math.min(6, l.length); $("sk2").hidden = !l.length; if (!l.length || sc !== min) return;
    let i = 0; const vis = () => {
      if (sc !== min) return; if (document.hidden || $("forside").hidden){ scTid = setTimeout(vis, 4000); return; }
      const c = d.s[l[i][0]]; $("sk2").href = "#" + c[0]; $("sk2").innerHTML = `<div><small>Nyt regnskab <i class="skmere" aria-hidden="true">›</i></small><b>${esc(c[1])}</b><span>${esc(kr(l[i][1]))} i overskud</span></div>`;
      if (++i < l.length && !roligt()) scTid = setTimeout(vis, 4000);
    }; vis();
  }).catch(() => { $("sk2").hidden = true; });
}
// Forskellen fra året før. Kun når begge år er hele år i kroner
function skMod(r, h){
  const a = h?.aar?.filter(x => x[0] < r.periode_slut).sort((x, y) => y[0].localeCompare(x[0]))[0]; if (!a || r.valuta || r.resultat == null || a[2] == null || a[1] !== 12 || a[0].slice(0, 4) !== String(r.periode_slut.slice(0, 4) - 1)) return "";
  const f = r.resultat - a[2]; return f ? `<span class="skmod ${f > 0 ? "op" : "ned"}">${f > 0 ? "▲" : "▼"} ${esc(kr(Math.abs(f)))} ${f > 0 ? "mere" : "mindre"} end året før</span>` : "";
}
const skGaa = vej => { if (!(sc?.l.length > 1)) return; sc.i = (sc.i + vej + sc.l.length) % sc.l.length; skHusk(sc); visSceneFirma(sc, false, vej); };
$("skNaeste").onclick = () => skGaa(1); $("skForrige").onclick = () => skGaa(-1);
// Swipe: kortets indhold følger fingeren. Op og ned ruller stadig siden, og et almindeligt tryk virker som før
{ const I = $("skInd"), S = $("sk1"); let x0 = null, y0, dx = 0, nyligt = 0;
  const slip = () => { if (x0 === null) return; x0 = null; I.style.transform = ""; if (Math.abs(dx) > 8) nyligt = Date.now(); if (Math.abs(dx) > 45) skGaa(dx < 0 ? 1 : -1); else if (dx && !roligt()) I.animate([{transform:`translateX(${dx}px)`}, {transform:"none"}], {duration:180}); dx = 0; };
  S.addEventListener("touchstart", e => { x0 = e.touches.length === 1 && sc?.l.length > 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; dx = 0; }, {passive:true});
  S.addEventListener("touchmove", e => { if (x0 === null) return; const x = e.touches[0].clientX - x0, y = e.touches[0].clientY - y0; if (!dx && Math.abs(y) > Math.abs(x)){ if (Math.abs(y) > 8) x0 = null; return; } if (!dx && Math.abs(x) < 8) return; dx = x || .1; if (e.cancelable) e.preventDefault(); if (!roligt()) I.style.transform = `translateX(${dx}px)`; }, {passive:false});
  S.addEventListener("touchend", slip); S.addEventListener("touchcancel", () => { dx = 0; slip(); });
  S.addEventListener("click", e => { if (Date.now() - nyligt < 400){ e.preventDefault(); e.stopPropagation(); } }, true);
  // Et lille ryk til siden første gang kortet ses, så man kan se, at det kan skubbes
  naarSet(S, () => setTimeout(() => { if (sc?.l.length > 1 && !roligt() && matchMedia("(pointer:coarse)").matches && x0 === null) I.animate([{transform:"none"}, {transform:"translateX(-26px)"}, {transform:"translateX(8px)"}, {transform:"none"}], {duration:900, easing:"ease-in-out"}); }, 2600), .6); }
// Linjen: de største nye regnskaber i det valgte område. Har kommunen under fire, bliver det regionen og til sidst hele landet. Den står stille uden for skærmen, under musen, og når man trykker på pause
async function visLinje(){
  const L = $("linje"), valgt = valg.o; if (kunTop || L.dataset.for === valgt) return; L.dataset.for = valgt;
  let d; try { d = await hentTop("nye"); } catch { if (L.dataset.for === valgt) delete L.dataset.for; return; }
  if (L.dataset.for !== valgt) return;
  const af = o => (d.o[o]?.res?.t || []).filter(x => x[1] > 0), region = kommuner?.find(k => k[0] === valgt)?.find(x => /^r-/.test(x));
  const o = [valgt, region, "dk"].find(x => x && af(x).length >= 4); L.hidden = !o; if (!o) return;
  const l = af(o); $("linjeHvor").textContent = o === "dk" ? "hele landet" : omrNavn(o).replace(/ Kommune$|^Region /, ""); L.setAttribute("aria-label", `Nye regnskaber ${iOmr(o)}`);
  const del = kopi => `<ul${kopi ? ' aria-hidden="true"' : ""}>${l.map(([i, v]) => { const c = d.s[i]; return `<li><a href="#${c[0]}"${kopi ? ' tabindex="-1"' : ""}><b>${esc(c[1])}</b> <span>${esc(kr(v))} i overskud</span></a></li>`; }).join("")}</ul>`;
  $("linjeSpor").style.animationDuration = 8 * l.length + "s"; $("linjeSpor").innerHTML = del(false) + (roligt() ? "" : del(true));
  if (roligt()) return;
  const P = $("linjePause"); P.hidden = false;
  P.onclick = () => { const s = L.classList.toggle("stop"); P.textContent = s ? "▶" : "❚❚"; P.setAttribute("aria-label", s ? "Start linjen igen" : "Sæt linjen på pause"); };
  if (!L.dataset.set){ L.dataset.set = 1; new IntersectionObserver(x => L.classList.toggle("ude", !x[0].isIntersecting)).observe(L); }
  L.classList.add("koer");
}
// Gættespillet: to virksomheder fra toplisten over årets resultat. Følger valgt område og branche
let spil = null, stime = 0, rekord = 0, delStime = 0;
async function visSpil(){
  const nu = {...valg}, G = $("spil"); let d;
  try { d = await hentValg(nu); } catch { G.hidden = true; return; }
  if (nu.o !== valg.o || nu.b !== valg.b) return;
  spil = {n:nu, i:[], ...spilListe(d, nu.o)}; stime = rekord = delStime = 0; visStime();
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
  $("spilSvar").textContent = stime ? `${stime} rigtige i træk` : "Tryk på den, du tror tjener mest."; $("spilNaeste").hidden = $("spilDel").hidden = true; $("spilLinks").innerHTML = ""; if (!stime) visStime();
}
function gaet(g){
  if (!spil || spil.svar != null) return; spil.svar = g;
  const v = spil.p.map(x => spil.l[x][1]), bedst = v[0] > v[1] ? 0 : 1, rigtigt = g === bedst, maks = Math.max(...v);
  const foer = stime, slog = foer > 0 && foer === rekord; stime = rigtigt ? stime + 1 : 0; rekord = Math.max(rekord, stime); visStime(rigtigt);
  [...$("spilValg").children].forEach((b, i) => { b.classList.add(i === bedst ? "vandt" : "tabte"); b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-pressed", i === g); b.querySelector("i").style.width = Math.max(2, 100 * v[i] / maks) + "%"; b.querySelector(".st").textContent = kr(v[i]); });
  const navn = i => spil.s[spil.l[spil.p[i]][0]];
  $("spilSvar").textContent = `${rigtigt ? "Rigtigt!" : "Ikke denne gang."} ${navn(bedst)[1]} tjener mest.${stime > 1 ? ` ${stime} rigtige i træk.${ROS[stime] ? " " + ROS[stime] : ""}` : !rigtigt && foer > 1 ? ` Du nåede ${foer} i træk${slog ? ", og det er din rekord her" : ""}.` : ""}`;
  delStime = stime || foer; $("spilDel").hidden = delStime < 2; $("spilDel").textContent = "Del dit resultat";
  $("spilLinks").innerHTML = [0, 1].map(i => `<a href="#${navn(i)[0]}">Se ${esc(navn(i)[1])}</a>`).join("");
  $("spilNaeste").hidden = false;
  const s = spil, f = topFilNavn({...s.n, n:100});   // flere at vælge mellem, når man først er i gang
  if (!s.stor){ s.stor = true; hentTop(f).then(d => { const x = spilListe(d, s.n.o); if (spil === s && x.l.length > s.l.length) s.ny = x; }).catch(() => {}); }
}
const ROS = {3:"Godt set!", 5:"Skarpt øje!", 10:"Du er jo ekspert!", 20:"Det er vildt!"};
function visStime(ny){   // fem prikker pr. runde. Er de fulde, begynder en ny række
  const fyldt = stime ? (stime - 1) % 5 + 1 : 0;
  [...$("spilStime").children].forEach((x, i) => { x.className = i < fyldt ? "fuld" : ""; if (ny && i === fyldt - 1 && !roligt()) x.animate([{transform:"scale(.4)"}, {transform:"scale(1.5)"}, {transform:"none"}], 450); });
  $("spilRek").textContent = rekord ? `${stime} i træk · Bedste: ${rekord}` : "Hvor mange kan du få i træk?";
}
$("spilDel").onclick = async () => {
  const url = `${location.origin}${location.pathname}?spil${hashTil(false, spil.n, true)}`, tekst = `Jeg gættede ${delStime} rigtige i træk i "Hvem tjener mest?" ${iOmr(spil.n.o)}. Kan du slå mig?`;
  try { if (navigator.share) await navigator.share({text:tekst, url}); else { await navigator.clipboard.writeText(tekst + " " + url); $("spilDel").textContent = "Tekst og link er kopieret"; } } catch {}
};
$("spilValg").onclick = e => { const b = e.target.closest("[data-g]"); if (b) gaet(+b.dataset.g); };
$("spilNaeste").onclick = () => { if (spil.ny){ Object.assign(spil, spil.ny, {ny:null, i:[]}); } nytSpil(); $("spilValg").firstElementChild?.focus({preventScroll:true}); };
// Søjlerne på toplisten vokser frem, første gang man ser dem
let barSet = null;
function bevaeg(){
  if (roligt()) return;
  const T = $("tListe"); barSet?.disconnect(); T.classList.remove("gro"); barSet = naarSet(T, () => T.classList.add("gro"), .05);
}
// Årets raketter: én fra hver region. Højden følger, hvor mange gange større resultatet er blevet, målt fra nul
const RAKNAVN = {"r-hovedstaden":"Hoved\u00adstaden", "r-midtjylland":"Midt\u00adjylland", "r-nordjylland":"Nord\u00adjylland", "r-sjaelland":"Sjæl\u00adland", "r-syddanmark":"Syd\u00addanmark"};
const RAKET = '<svg viewBox="0 0 34 62" width="34" height="62" aria-hidden="true"><path class="ild" d="M11 45h12l-6 16z"/><path class="finne" d="M9 27 2 43h8zM25 27l7 16h-8z"/><path class="krop" d="M17 1c6 6 9 13 9 22v22H8V23C8 14 11 7 17 1z"/><circle class="rude" cx="17" cy="22" r="4.500"/></svg>';
let raketter = [];
function visRaketter(r){
  if (!r.length || JSON.stringify(r) === JSON.stringify(raketter)) return; raketter = r;
  const L = $("rListe"), g = x => x[4] / 100 + 1, top = Math.max(...r.map(g));
  L.innerHTML = r.map((x, i) => `<button type="button" class="rak" data-i="${i}" aria-pressed="false" style="--h:${(g(x) / top).toFixed(3)};--v:${i * .12}s"><span class="bane"><span class="opad"><b>${fmt(Math.round(g(x)))}</b><small>gange</small>${RAKET}</span></span><span class="rnavn"><span aria-hidden="true">${esc(RAKNAVN[x[0]] || OMR[x[0]])}</span><span class="kunlyd">${esc(OMR[x[0]])}</span></span></button>`).join("");
  naarSet($("raketter"), () => vaelgRaket(rakNu < 0 ? r.findIndex(x => g(x) === top) : rakNu), .01); L.classList.toggle("oppe", roligt()); $("rIgen").hidden = roligt();
  if (!roligt()) naarSet(L, () => L.classList.add("oppe"), .4);
}
let rakNu = -1;
const gangeTekst = v => v >= 1000 ? `${fmt(Math.round(v / 100 + 1))} gange` : `+${fmt(v)} %`;
async function vaelgRaket(i, valgt){
  const x = raketter[i]; if (!x) return; rakNu = i; const K = $("rKort"), navn = OMR[x[0]].replace(/^Region /, "");
  for (const b of $("rListe").children) b.setAttribute("aria-pressed", +b.dataset.i === i);
  if (valgt) $("rSig").textContent = `Top 10 i ${OMR[x[0]]}. Nummer 1 er ${x[2]}`;
  const top = `<small>Nummer 1 i ${esc(OMR[x[0]])}</small><b>${esc(x[2])}</b><p>${x[4] >= 1000 ? `Resultatet er <strong>${esc(maalTekst("vr", x[4]))}</strong> som året før.` : `Resultatet er vokset <strong>${fmt(x[4])} %</strong>.`} Nu tjener de ${esc(kr(x[5]))}</p><small>${esc(x[3])}${x[6] ? " · Reklamebeskyttet" : ""}</small><a class="rse" href="#${x[1]}">Se virksomheden <span aria-hidden="true">›</span></a>`;
  K.innerHTML = top + '<div class="rtopti"></div>';
  let d; try { d = await hentTop("alle"); } catch { return; }
  const l = (d.o[x[0]]?.vr?.t || []).map(y => [d.s[y[0]], y[1]]).filter(y => y[0][0] !== x[1]).slice(0, 9); if (rakNu !== i || !l.length) return;
  K.lastChild.innerHTML = `<h4>De næste på listen i ${esc(navn)}</h4><ol start="2">${l.map(([c, v], n) => `<li style="--b:${Math.max(3, 100 * v / x[4]).toFixed(1)}%"><span>${n + 2}</span><a href="#${c[0]}">${esc(c[1])}</a><b>${esc(gangeTekst(v))}</b>${c[3] ? "<small>Reklamebeskyttet</small>" : ""}</li>`).join("")}</ol><a class="ralle" href="#top/alle/${x[0]}/vr/100">Se top 100 i ${esc(navn)} ›</a>`;
}
$("rListe").onclick = e => { const b = e.target.closest(".rak"); if (b) vaelgRaket(+b.dataset.i, true); };
$("rIgen").onclick = () => { const L = $("rListe"); L.classList.add("ned"); L.classList.remove("oppe"); setTimeout(() => { L.classList.remove("ned"); L.classList.add("oppe"); }, 60); };
// Forstå et regnskab: et hus til 3 mio. kr., hvor man selv vælger gælden
// Farverne følger husets flade og ikke højden, så 33 % også ser ud som 33 %. Taget er en trekant på 9.632, og væggene er 20.608
const husHoejde = del => del * 30240 <= 20608 ? del * 30240 / 184 : 198 - 86 * Math.sqrt((1 - del) * 30240 / 9632);
const husDel = h => h <= 112 ? h * 184 / 30240 : 1 - 9632 * ((198 - h) / 86) ** 2 / 30240;
function visHus(){
  const g = +$("husLaan").value, ek = Math.round((3 - g) * 10) / 10, sol = Math.round(100 * ek / 3), mio = v => v.toLocaleString("da-DK") + " mio. kr.";
  $("husLaanT").textContent = $("husLaan").ariaValueText = mio(g); $("husEk").textContent = mio(ek); $("husSol").textContent = fmt(sol) + " %";
  $("husEk").className = $("husSol").className = ek < 0 ? "ned" : ""; $("husEget").style.transform = `translateY(${(198 - husHoejde(Math.max(0, ek) / 3)).toFixed(1)}px)`;
  const t = ek < 0 ? "Du skylder mere, end huset er værd. Egenkapitalen er negativ. Det kan også ske for en virksomhed." : !ek ? "Banken har lånt dig hele huset. Du ejer ikke noget af det endnu." : g ? `Falder huset ${mio(ek)} i værdi, er din egenkapital væk.` : "Du skylder ikke noget. Hele huset er dit.";
  if ($("husSig").textContent !== t) $("husSig").textContent = t;
}
$("husLaan").oninput = visHus; visHus();
$("hus").onclick = e => { const r = $("hus").getBoundingClientRect(), y = (e.clientY - r.top) / r.height * 216; $("husLaan").value = 3 * (1 - husDel(Math.min(198, Math.max(0, 204 - y)))); visHus(); };
