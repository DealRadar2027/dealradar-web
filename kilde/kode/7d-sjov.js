/* ---------- Kommune-duel og kapløb på forsiden. Penge-ur, brancheviser og regnskabet som historie på virksomhedens side ---------- */
const reklTxt = x => x ? '<small class="drb">Reklamebeskyttet</small>' : "";
// Duellen: seks runder mellem to kommuner. Andele, hvor det ellers kun ville være et spørgsmål om størrelse
// Duellen og kapløbet henter først tal, når man er på vej ned til dem
let sjovSyn = null, sjovSet = false;
function visSjov(){
  const f = () => { visDuel(); visLoeb(); };
  if (sjovSet || duelHash()){ sjovSet = true; return f(); }
  if (sjovSyn) return; sjovSyn = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting) && !$("forside").classList.contains("venter")){ sjovSyn.disconnect(); sjovSet = true; f(); } }, {rootMargin:"500px"}); sjovSyn.observe($("sjovF"));
}
let duel = {a:null, b:null, valgt:false}, dTid = 0;
const duelHash = () => location.hash.length > 7 && decodeURIComponent(location.hash).match(/^#duel\/(k-[^/]+)\/(k-[^/]+)$/);
const andelTxt = x => x == null ? "For få" : `${(100 * x).toLocaleString("da-DK", {maximumFractionDigits:1})} %`;
function duelRunder(d, a, b){
  const top = (o, m) => { const t = d.o[o]?.[m]?.t[0]; return t ? {v:t[1], s:d.s[t[0]]} : {v:null}; };
  const del = (o, m) => { const x = d.o[o]?.[m]; return {v:x?.af >= 20 ? x.n / x.af : null}; };
  const par = (t, f, tekst) => { const x = f(a), y = f(b); return {t, x, y, tx:tekst(x.v), ty:tekst(y.v)}; };
  return [
    par("Flest virksomheder med overskud", o => ({v:d.o[o]?.res?.n || 0}), fmt),
    par("Overskud fem år i træk", o => del(o, "fem"), andelTxt),
    par("Vendte minus til plus", o => del(o, "mp"), andelTxt),
    par("Største fremgang", o => top(o, "fk"), v => v == null ? "Ingen" : "+" + kr(v)),
    par("Største egenkapital", o => top(o, "ek"), v => v == null ? "Ingen" : kr(v)),
    par("Største overskud", o => top(o, "res"), v => v == null ? "Ingen" : kr(v)),
  ].map(r => ({...r, vinder:r.x.v == null || r.y.v == null || r.x.v === r.y.v ? 0 : r.x.v > r.y.v ? 1 : 2}));
}
function duelModstander(d, a){   // den mest jævnbyrdige i samme region
  const n = o => d.o[o]?.res?.n || 0, reg = kommuner.find(k => k[0] === a)?.[3];
  return kommuner.filter(k => k[0] !== a && k[3] === reg).sort((x, y) => Math.abs(n(x[0]) - n(a)) - Math.abs(n(y[0]) - n(a)))[0]?.[0] || "k-VIBORG";
}
async function visDuel(){
  const D = $("duel"), h = duelHash(); let d;
  try { d = await hentTop("alle"); } catch { D.hidden = true; return; }
  if (!$("dA").options.length) $("dA").innerHTML = $("dB").innerHTML = kommuner.map(k => `<option value="${esc(k[0])}">${esc(k[1])}</option>`).join("");
  if (!h && valg.o.startsWith("k-")){ D.hidden = true; return; }   // lokalt er det virksomhederne, der dyster
  if (h && OMR[h[1]] && OMR[h[2]] && h[1] !== h[2]){ if (duel.h !== h[0]){ duel = {a:h[1], b:h[2], valgt:true, h:h[0]}; duelKlar(); D.hidden = false; D.scrollIntoView({block:"start"}); } return; }
  if (!duel.valgt){ const st = valg.o.startsWith("r-") || hjemO() === "dk" ? null : hjemO(), a = st || (valg.o.startsWith("r-") ? kommuner.filter(k => k[3] === valg.o).sort((x, y) => (d.o[y[0]]?.res?.n || 0) - (d.o[x[0]]?.res?.n || 0))[0][0] : "k-SILKEBORG"); if (duel.a !== a){ duel.a = a; duel.b = a === "k-SILKEBORG" ? "k-VIBORG" : duelModstander(d, a); duelKlar(); } }
  D.hidden = false;
}
function duelKlar(){
  clearTimeout(dTid); duel.nr = (duel.nr || 0) + 1; $("dA").value = duel.a; $("dB").value = duel.b;
  $("dRunder").innerHTML = ""; $("dStilling").innerHTML = "<b>0</b><i>–</i><b>0</b>"; $("dSvar").textContent = "Hvem vinder flest af de seks runder?";
  $("dStart").hidden = false; $("dStart").textContent = "Start duellen"; $("dDel").hidden = true;
}
async function duelKoer(){
  const {a, b} = duel; clearTimeout(dTid); const nr = duel.nr = (duel.nr || 0) + 1; let d;
  try { d = await hentTop("alle"); } catch { $("dSvar").textContent = "Tallene kunne ikke hentes. Prøv igen."; return; }
  if (nr !== duel.nr) return;
  const R = duelRunder(d, a, b), st = [0, 0]; let i = 0; $("dStart").hidden = true; $("dDel").hidden = true; $("dRunder").innerHTML = ""; $("dStilling").innerHTML = "<b>0</b><i>–</i><b>0</b>"; $("dSvar").textContent = "";
  const side = (x, t, v) => `<div class="ds${v ? " vandt" : ""}"><b>${esc(t)}</b>${x.s ? `<a href="#${x.s[0]}">${esc(x.s[1])}</a>${reklTxt(x.s[3])}` : ""}</div>`;
  const naeste = () => {
    if (nr !== duel.nr) return;
    const r = R[i++], maks = Math.max(r.x.v || 0, r.y.v || 0) || 1; if (r.vinder) st[r.vinder - 1]++;
    $("dRunder").insertAdjacentHTML("beforeend", `<li><p>${esc(r.t)}</p><div class="dbar" aria-hidden="true"><span><i class="${r.vinder === 1 ? "v" : ""}" style="width:${100 * (r.x.v || 0) / maks}%"></i></span><span><i class="${r.vinder === 2 ? "v" : ""}" style="width:${100 * (r.y.v || 0) / maks}%"></i></span></div><div class="dpar">${side(r.x, r.tx, r.vinder === 1)}${side(r.y, r.ty, r.vinder === 2)}</div></li>`);
    $("dStilling").innerHTML = `<b>${st[0]}</b><i>–</i><b>${st[1]}</b>`;
    if (i < R.length){ if (roligt()) naeste(); else dTid = setTimeout(naeste, 1000); return; }
    const v = st[0] === st[1] ? null : st[0] > st[1] ? a : b;
    $("dSvar").textContent = v ? `${omrNavn(v)} vinder ${Math.max(...st)}-${Math.min(...st)}!` : `Uafgjort ${st[0]}-${st[1]}. Prøv et nyt opgør.`;
    duel.tekst = v ? `${omrNavn(v)} slår ${omrNavn(v === a ? b : a)} ${Math.max(...st)}-${Math.min(...st)} i kommune-duellen. Hvordan klarer din kommune sig?` : `${omrNavn(a)} og ${omrNavn(b)} spiller ${st[0]}-${st[1]} i kommune-duellen. Hvordan klarer din kommune sig?`;
    $("dStart").textContent = "Kør igen"; $("dStart").hidden = false; $("dDel").hidden = false; $("dDel").textContent = "Del duellen";
  };
  naeste();
}
$("dStart").onclick = duelKoer;
$("dA").onchange = $("dB").onchange = e => {
  const foer = {...duel}; duel.valgt = true; duel.a = $("dA").value; duel.b = $("dB").value;
  if (duel.a === duel.b){ if (e.target.id === "dA") duel.b = foer.a; else duel.a = foer.b; }   // samme kommune to gange: byt plads
  duelKlar();
};
$("dDel").onclick = async () => {
  const url = `${location.origin}${location.pathname}#duel/${encodeURIComponent(duel.a)}/${encodeURIComponent(duel.b)}`;
  try { if (navigator.share) await navigator.share({text:duel.tekst, url}); else { await navigator.clipboard.writeText(duel.tekst + " " + url); $("dDel").textContent = "Tekst og link er kopieret"; } } catch {}
};

// Kapløbet: dagens ti største på årets resultat, år for år gennem fem regnskabsår
let kl = null;
async function visLoeb(){
  const nu = {b:valg.b, o:valg.o, m:"res", n:10}, K = $("loeb"), nr = nu.b + "/" + nu.o; if (kl?.nr === nr) return;
  const min = kl = {nr}; $("lKnap").disabled = true; let d, H;
  try {
    d = await hentValg(nu); const t = d.o[nu.o]?.res?.t || []; if (kl !== min) return; if (t.length < 4){ K.hidden = true; return; }
    H = await hent({select:"cvr,til,aar", cvr:`in.(${t.map(x => d.s[x[0]][0]).join()})`}, "regnskab_historik");
    if (kl !== min) return;
    const alle = t.map(([i, v]) => { const c = d.s[i], h = H.find(x => x.cvr === c[0]); if (!h?.til || !h.aar?.length) return null;
      const y = {[h.til.slice(0, 4)]:v}; for (const a of h.aar) if (Math.abs(a[1] - 12) <= 1 && !!a[6] === !!c[4] && a[2] != null) y[a[0].slice(0, 4)] ??= a[2]; return {c, y, slut:+h.til.slice(0, 4)}; }).filter(Boolean);
    const taeller = {}; for (const x of alle) taeller[x.slut] = (taeller[x.slut] || 0) + 1;
    const sidst = +Object.keys(taeller).sort((a, b) => taeller[b] - taeller[a] || b - a)[0]; min.aar = [4, 3, 2, 1, 0].map(n => sidst - n);
    min.l = alle.filter(x => min.aar.filter(y => x.y[y] != null).length >= 2); min.fra = t.length;
  } catch { if (kl === min){ kl = null; K.hidden = true; } return; }
  min.aar = min.aar.filter(y => min.l.filter(x => x.y[y] != null).length >= Math.min(4, min.l.length));
  if (min.l.length < 4 || min.aar.length < 3){ K.hidden = true; return; }
  K.hidden = false; $("lKnap").disabled = false;
  $("lSted").textContent = `De ${min.l.length} største ${iOmr(nu.o)} i dag${nu.b === "alle" ? "" : " · " + $("tBranche").selectedOptions[0].text}. Se, hvordan de har overhalet hinanden på årets resultat.`;
  $("lAar").innerHTML = min.aar.map((y, i) => `<button type="button" data-i="${i}" aria-pressed="false">${y}</button>`).join("");
  min.rb = min.l.some(x => x.c[3]); loebMaal(min);
  $("lBane").innerHTML = min.l.map(x => `<li><a href="#${x.c[0]}">${esc(x.c[1])}</a>${x.c[3] ? '<small>Reklamebeskyttet</small>' : ""}<span class="lbar"><i></i></span><b></b></li>`).join("");
  min.el = [...$("lBane").children].map(e => ({e, i:e.querySelector("i"), b:e.querySelector("b")}));
  min.t = roligt() ? min.aar.length - 1 : 0; loebTegn(min);
  $("lKnap").hidden = roligt(); $("lKnap").textContent = "Start kapløbet";
  loebSyn?.disconnect(); if (!roligt()) loebSyn = naarSet($("lBane"), () => { if (kl === min && !min.koert) loebStart(min); }, .6);
}
let loebSyn = null;
// På computeren står navn, søjle og beløb på én linje, så hele kapløbet kan ses på én gang
const loebSmal = matchMedia("(min-width:900px)");
function loebMaal(m){ m.h = loebSmal.matches ? 34 : m.rb ? 62 : 46; $("lBane").style.height = m.l.length * m.h + "px"; }
loebSmal.addEventListener("change", () => { if (kl?.el){ loebMaal(kl); loebTegn(kl); } });
function loebTegn(m){   // t er et kommatal: 1,5 er midt mellem det andet og det tredje år
  const i = Math.min(m.aar.length - 1, Math.floor(m.t)), k = m.t - i, j = Math.min(m.aar.length - 1, i + 1), g = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2;
  const v = m.l.map(x => { const a = x.y[m.aar[i]], b = x.y[m.aar[j]]; return a == null || b == null ? (k < .5 ? a : b) ?? null : a + (b - a) * g; });
  const orden = v.map((x, n) => n).sort((a, b) => (v[b] ?? -Infinity) - (v[a] ?? -Infinity) || a - b), maks = Math.max(1, ...v.map(x => x ?? 0)), hel = Math.round(m.t);
  orden.forEach((n, plads) => { const x = m.el[n]; x.e.style.transform = `translateY(${plads * m.h}px)`; x.e.classList.toggle("foer", plads === 0); x.e.classList.toggle("ingen", v[n] == null); x.i.style.transform = `scaleX(${Math.max(0, (v[n] ?? 0) / maks)})`; x.b.textContent = v[n] == null ? "Ingen tal" : kr(Math.round(v[n])); x.b.className = v[n] < 0 ? "neg" : ""; });
  if (m.vist !== hel){ m.vist = hel; $("lTal").textContent = m.aar[hel]; [...$("lAar").children].forEach((b, n) => b.setAttribute("aria-pressed", n === hel)); }
}
function loebStart(m){
  m.koert = true; m.koer = true; if (m.t >= m.aar.length - 1) m.t = 0; $("lKnap").textContent = "Pause"; let foer = performance.now();
  const trin = nu => {
    if (kl !== m || !m.koer) return; const dt = Math.min(60, nu - foer); foer = nu;
    if (!document.hidden && !$("forside").hidden){ m.t = Math.min(m.aar.length - 1, m.t + dt / 1900); loebTegn(m); }
    if (m.t >= m.aar.length - 1){ m.koer = false; $("lKnap").textContent = "Kør igen"; return; } requestAnimationFrame(trin);
  }; requestAnimationFrame(trin);
}
$("lKnap").onclick = () => { if (!kl?.el) return; if (kl.koer){ kl.koer = false; $("lKnap").textContent = "Fortsæt"; } else loebStart(kl); };
$("lAar").onclick = e => { const i = e.target.dataset.i; if (i == null || !kl?.el) return; kl.koer = false; kl.koert = true; kl.t = +i; $("lKnap").textContent = +i === kl.aar.length - 1 ? "Kør igen" : "Fortsæt"; loebTegn(kl); };

// Penge-uret: overskuddet delt jævnt ud på et år. Kun ved overskud, og kun når beløbet er i kroner
let uTid = 0;
const talOk = r => r.periode_slut && r.resultat != null && !r.tjek_tal && (!val(r) || omregnet(r));
function visUr(r, her){
  clearInterval(uTid); const U = $("uret"), foerste = r.startdato && (new Date(r.periode_slut) - new Date(r.startdato)) / 864e5 < 330;
  if (!U || !talOk(r) || !(r.resultat >= 50) || foerste) return;
  const sek = r.resultat * 1000 / (365 * 86400), f = (v, dec = 0) => v.toLocaleString("da-DK", {minimumFractionDigits:dec, maximumFractionDigits:dec}), dec = sek < 10 ? 2 : 0, time = sek * 3600, fra = performance.now();
  // Den lange viser går en omgang på et minut. Beløbene på skiven er overskuddet efter 15, 30, 45 og 60 sekunder
  const O = 2 * Math.PI * 88, skive = (n, x, y) => `<text x="${x}" y="${y}">${f(sek * n, dec)}</text>`;
  U.hidden = false; U.innerHTML = `<h3>Penge-uret</h3><div class="ur"><svg viewBox="0 0 220 220" aria-hidden="true"><circle class="uk" cx="110" cy="110" r="104"/><circle class="us" cx="110" cy="110" r="96"/><circle class="ub" cx="110" cy="110" r="88" stroke-dasharray="0 ${O}" transform="rotate(-90 110 110)"/>${Array.from({length:60}, (_, n) => `<path class="${n % 5 ? "" : "t"}" d="M110 ${n % 5 ? 17 : 15}V${n % 5 ? 21 : 26}" transform="rotate(${n * 6} 110 110)"/>`).join("")}${skive(60, 110, 46) + skive(15, 164, 114) + skive(30, 110, 184) + skive(45, 56, 114)}<path class="um" d="M107 118 108.6 58H111.4L113 118Z"/><path class="uv" d="M110 130V28"/><circle class="un" cx="110" cy="110" r="6"/></svg><div><p class="note">Overskud, mens du har kigget</p><p class="urtal" aria-hidden="true"><b>${f(0, dec)}</b> kr.</p><p>Det er cirka <b>${f(time >= 100 ? Math.round(time) : time, time >= 100 ? 0 : 2)} kr. i timen</b>, døgnet rundt.</p><p class="note">Skiven viser kroner på et minut. Et gennemsnit ud fra regnskabet, der slutter ${esc(dato(r.periode_slut))}. Det er ikke tal fra lige nu.</p></div></div>`;
  const b = U.querySelector(".urtal b"), v = U.querySelector(".uv"), m = U.querySelector(".um"), bue = U.querySelector(".ub");
  uTid = setInterval(() => {
    if (!her() || !b.isConnected) return clearInterval(uTid); if (document.hidden) return;
    const s = (performance.now() - fra) / 1000, vs = roligt() ? Math.floor(s) : s, del = vs % 60 / 60;
    b.textContent = f(sek * s, dec); v.setAttribute("transform", `rotate(${360 * del} 110 110)`); m.setAttribute("transform", `rotate(${vs / 10} 110 110)`); bue.setAttribute("stroke-dasharray", `${O * del} ${O}`);
  }, roligt() ? 1000 : 50);
}
// Brancheviseren: hvor mange af 100 i samme branche har et mindre overskud? Bruger de samme tal som placeringen
function visMaaler(r, p){
  const M = $("maaler"); if (!M || !p || p.b[0] === "alle") return;
  const l = p.alle.filter(x => x.m === "res" && x.n >= 10); if (!l.length) return;
  const tegn = x => {
    const a = Math.min(99, Math.floor(100 * (x.n - x.nr) / x.n)); M.dataset.o = x.o;
    M.querySelector(".mnaal").style.transform = `rotate(${-90 + 180 * (x.n - x.nr) / (x.n - 1)}deg)`;
    M.querySelector(".mtxt").innerHTML = x.nr === 1 ? `<b>Nummer 1.</b> Ingen andre har større overskud.` : `Større overskud end <b>${a} af 100</b>.`;
    M.querySelector(".mnote").textContent = `Nr. ${fmt(x.nr)} af ${fmt(x.n)} ${iOmr(x.o)} i branchen "${p.b[1]}". Kun virksomheder med overskud og mindst 1 ansat er talt med. Det er ikke en kreditvurdering.`;
    for (const b of M.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.o === x.o);
  };
  M.hidden = false; M.innerHTML = `<h3>Mod branchen</h3><svg viewBox="0 0 200 112" aria-hidden="true"><path class="mb1" d="M18 100A82 82 0 0 1 59 29"/><path class="mb2" d="M63 27A82 82 0 0 1 137 27"/><path class="mb3" d="M141 29A82 82 0 0 1 182 100"/><g class="mnaal"><path d="M100 32 105.5 100H94.5Z"/></g><circle cx="100" cy="100" r="8"/></svg><p class="mtxt" aria-live="polite"></p>${l.length > 1 ? `<div class="mvalg" role="group" aria-label="Område">${l.map(x => `<button type="button" data-o="${esc(x.o)}">${esc(x.o === "dk" ? "Danmark" : OMR[x.o])}</button>`).join("")}</div>` : ""}<p class="note mnote"></p>`;
  M.onclick = e => { const x = l.find(y => y.o === e.target.dataset?.o); if (x) tegn(x); };
  M.offsetWidth; if (roligt()) tegn(l[0]); else naarSet(M, () => tegn(l[0]), .3);
}
// Regnskabet som historie: få skærme med ét tal på hver. Man bladrer selv, så der er ro til at læse
function visHistKnap(r, g, soli, h){
  const k = $("histKnap"); if (!k) return; k.hidden = !talOk(r); k.onclick = () => aabnHist(r, g, soli, h);
}
function aabnHist(r, g, soli, h){
  const V = $("histV"), y = r.periode_slut.slice(0, 4), foer = resultatFoer(r, g), op = r.resultat - foer, S = [];
  const s = (lille, stor, tekst, ekstra = "", k = "") => S.push(`<p class="hl">${esc(lille)}</p><p class="hs ${k}">${esc(stor)}</p><div class="ht">${tekst}</div>${ekstra}`);
  s(r.resultat < 0 ? `I regnskabet for ${y} tabte de` : r.resultat > 0 ? `I regnskabet for ${y} tjente de` : `Regnskabet for ${y}`, kr(Math.abs(r.resultat)), r.resultat < 0 ? "Udgifterne var større end indtægterne." : r.resultat > 0 ? "Det er det, der er tilbage, når alle regninger og skatten er betalt." : "Det gik lige op. Hverken overskud eller underskud.", "", r.resultat < 0 ? "neg" : "");
  if (foer != null) s("Siden året før", op === 0 ? "Uændret" : (op > 0 ? "+" : "−") + kr(Math.abs(op)), op === 0 ? "Resultatet er det samme som året før." : foer < 0 && r.resultat > 0 ? "De er gået fra underskud til overskud." : foer > 0 && r.resultat < 0 ? "De er gået fra overskud til underskud." : r.resultat < 0 ? (op > 0 ? "Underskuddet er blevet mindre." : "Underskuddet er blevet større.") : op > 0 ? "Resultatet er blevet bedre." : "Resultatet er blevet mindre.", "", op < 0 ? "neg" : op > 0 ? "pos" : "");
  const prv = document.createElement("div"); visKurve(r, g, h, prv); if (prv.querySelector("svg")) S.push(`<p class="hl">År for år</p><div class="kv5" id="hvKurve"></div><div class="ht">Tryk på et år for at se beløbet.</div>`);
  if (soli != null && soli >= 0 && soli <= 100 && !erBank(r)) s("Af hver 100 kr. ejer de selv", `${Math.round(soli)} kr.`, "Resten er lån og anden gæld.", `<div class="moent" aria-hidden="true">${Array.from({length:100}, (_, i) => `<i class="${i < Math.round(soli) ? "n" : ""}" style="--i:${i}"></i>`).join("")}</div>`);
  else if (r.egenkapital < 0) s("Egenkapitalen er", kr(r.egenkapital), "Gælden er større end det, virksomheden ejer.", "", "neg");
  const p = r.mPl; s(p ? iOmr(p.foerst.o).replace(/^./, x => x.toUpperCase()) + " er de" : "Det var det korte af det lange", p ? `Nr. ${fmt(p.foerst.nr)}` : r.ansatte ? `${fmt(r.ansatte)} ansatte` : "Slut", p ? `af ${fmt(p.foerst.n)} målt på ${esc(HVAD[p.foerst.m])}.${p.foerst.b === "alle" ? "" : ` Branche: ${esc(p.foerst.bn)}.`}` : "Du kan se alle tallene i regnskabet.", '<div class="hknap"><button type="button" class="btn" data-h="regn">Se hele regnskabet</button><button type="button" class="ghost" data-h="igen">Se igen</button></div>');
  let n = 0; const vis = () => {
    V.innerHTML = `<div class="hboks"><div class="hprik" aria-hidden="true">${S.map((_, i) => `<i class="${i < n ? "ok" : i === n ? "nu" : ""}"></i>`).join("")}</div><div class="hhoved"><b id="histNavn">${esc(r.navn)}</b><button type="button" data-h="luk" aria-label="Luk">✕</button></div><div class="hind" tabindex="-1" aria-live="polite">${S[n]}</div><div class="hfod"><button type="button" class="ghost" data-h="foer" ${n ? "" : "disabled"}>‹ Tilbage</button><span>${n + 1} af ${S.length}</span><button type="button" class="btn" data-h="${n < S.length - 1 ? "frem" : "luk"}">${n < S.length - 1 ? "Næste ›" : "Færdig"}</button></div></div>`;
    if ($("hvKurve")) visKurve(r, g, h, $("hvKurve")); taelTal(V.querySelector(".hs"), 800); V.querySelector(".hfod .btn").focus({preventScroll:true});
  };
  const gaa = d => { const m = n + d; if (m >= 0 && m < S.length){ n = m; vis(); } };
  V.onclick = e => { if (e.target === V) return V.close(); const k = e.target.closest("[data-h]")?.dataset.h; if (k === "luk") V.close(); else if (k === "frem") gaa(1); else if (k === "foer") gaa(-1); else if (k === "igen"){ n = 0; vis(); } else if (k === "regn"){ V.close(); $("alletal")?.click(); } };
  V.onkeydown = e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft"){ e.preventDefault(); e.stopPropagation(); gaa(e.key === "ArrowRight" ? 1 : -1); } };
  V.onclose = () => { V.innerHTML = ""; }; vis(); V.showModal();
}
addEventListener("hashchange", () => { if ($("histV").open) $("histV").close(); });
