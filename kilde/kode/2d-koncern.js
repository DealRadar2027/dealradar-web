/* ---------- Koncerndiagram. Kun efter login. Diagram og liste bliver tegnet af de samme data, og intet bliver gemt ---------- */
let kd = null, kdNr = 0;
const KDX = 26; let KDH = 104, KDB = 270, KDS = 46;   // kortets højde, luft imellem, kortets bredde og længden på sidegrenen. Telefonen får smallere kort
// Tal fra hvert selskabs eget nyeste regnskab. De bliver aldrig lagt sammen: moderselskabet har allerede datterselskaberne med i sin egenkapital
const KDM = [["resultat", "Årets resultat"], ["egenkapital", "Egenkapital"], ["balance", "Balancesum"], ["ansatte", "Ansatte"], ["", "Ingen tal"]];
async function kdHentTal(min){
  const mangler = [...min.noder.values()].filter(n => n.cvr && !min.tal.has(Number(n.cvr))).map(n => Number(n.cvr));
  for (let i = 0; i < mangler.length; i += 100){
    const l = mangler.slice(i, i + 100), ud = await hent({select:"cvr_nummer,klasse,branchekode,periode_slut,resultat,egenkapital,balance,ansatte,valuta,tjek_tal", cvr_nummer:`in.(${l.join(",")})`});
    for (const c of l) min.tal.set(c, ud.find(r => r.cvr_nummer === c) || null);
  }
}
const kdBeloeb = (r, k) => k === "ansatte" ? r.ansatte == null ? "Ikke oplyst" : fmt(r.ansatte) : r.tjek_tal || r[k] == null && val(r) && !omregnet(r) ? "Skjult" : kr(r[k]);
// {navn, v, art} til kortet. null, når tallene ikke er hentet, eller når det er en person
function kdKortTal(n){
  const m = KDM.find(x => x[0] === kd.m); if (!m[0] || !n.cvr || !kd.tal.has(Number(n.cvr))) return null;
  const r = kd.tal.get(Number(n.cvr)); if (!r?.periode_slut && !(m[0] === "ansatte" && r?.ansatte != null)) return {navn:"Regnskab", v:"Ikke oplyst", art:""};
  return {navn:m[1] + (m[0] === "ansatte" ? "" : " " + r.periode_slut.slice(0, 4)), v:kdBeloeb(r, m[0]), neg:m[0] !== "ansatte" && r[m[0]] < 0, art:r.klasse === "IFRS" && m[0] !== "ansatte" ? "Hele koncernen" : ""};
}
const kdKortHtml = n => { const t = kdKortTal(n); return t ? `<span class="kdm">${esc(t.navn)} <b class="${t.neg ? "neg" : ""}">${esc(t.v)}</b>${t.art ? `<em>${t.art}</em>` : ""}</span>` : ""; };
function kdBoksTal(n){
  const r = n.cvr && kd.tal.get(Number(n.cvr)); if (!r) return "";
  if (!r.periode_slut) return '<p class="note">Vi har ikke et regnskab med tal for virksomheden.</p>';
  const t = (a, b, neg) => `<div><small>${a}</small><b class="${neg ? "neg" : ""}">${esc(b)}</b></div>`;
  return `<div class="tal kdtal">${["resultat", "egenkapital", "balance"].map((k, i) => t(KDM[i][1], kdBeloeb(r, k), r[k] < 0)).join("")}${t(r.klasse === "IFRS" ? "Ansatte i selve selskabet" : "Ansatte", kdBeloeb(r, "ansatte"))}</div>
    <p class="note">Regnskab til ${esc(dato(r.periode_slut))}. ${r.klasse === "IFRS" ? "<b>Koncernregnskab.</b> Tallene dækker virksomheden og alle dens datterselskaber." : "<b>Selskabets eget regnskab.</b> Datterselskaber er ikke lagt til linje for linje."}${val(r) && omregnet(r) ? " Beløbene er regnet om til kroner og er cirkatal." : ""}</p>`;
}
async function hentKoncern(param){
  const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({koncern:1, ...param}), {headers:{apikey:SUPABASE_KEY, Authorization:"Bearer " + await nyNoegle()}, cache:"no-store", signal:AbortSignal.timeout(25000)});
  if (s.status === 401){ lukLogin(); throw new Error("login"); }
  if (!s.ok) throw s.status; return s.json();
}
function rydKoncern(){ kd = null; kdNr++; $("koncern").innerHTML = ""; }   // ved log ud og når man går videre
async function visKoncern(cvr){
  const K = $("koncern"), nr = ++kdNr, her = () => nr === kdNr && location.hash === "#koncern/" + cvr, foer = sidstVist, top = '<p><button type="button" class="ghost" id="kdTil">← Tilbage</button></p><h2 id="kdT" tabindex="-1">Koncerndiagram</h2>';
  const saet = h => { K.innerHTML = top + h; $("kdTil").onclick = () => foer && foer !== location.hash && history.length > 1 ? history.back() : location.hash = "#" + cvr; };
  document.title = "Koncerndiagram · Regnskabskompasset"; kd = null;
  if (!login()){ localStorage.setItem(RETUR, JSON.stringify({h:"#koncern/" + cvr, t:Date.now(), f:readForm(), sort})); return saet('<p>Log ind for at se, hvem der ejer hvad. Det er gratis.</p><p><a class="btn" href="#raadgiver">Log ind eller opret dig</a></p>'); }
  saet('<p class="note" role="status">Henter ejerforhold fra CVR…</p><div class="skitse" aria-hidden="true"><i style="height:320px"></i></div>');
  let d; try { d = await hentKoncern({cvr}); if (!d.noder) throw 0; }
  catch(e){
    if (!her()) return; if (!login()) return visKoncern(cvr);
    saet(`<div class="boks" role="alert"><p>${e === 404 ? "Vi kan ikke finde virksomheden i CVR." : e === 429 ? "Du har slået mange op. Vent et minut, og prøv igen." : e === 0 ? "Diagrammet er på vej. Kig forbi igen snart." : "Ejerforholdene kunne ikke hentes lige nu. Det er en fejl hos os eller CVR og siger ikke noget om virksomheden."}</p><p><button class="ghost" type="button" id="kdIgen">Prøv igen</button></p></div>`);
    $("kdIgen").onclick = () => visKoncern(cvr); return;
  }
  if (!her()) return;
  kd = {cvr, valgt:d.valgt, noder:new Map(d.noder.map(x => [x.id, x])), kanter:d.kanter, status:d.status, hentet:new Date(d.hentet), udfoldet:new Set(), vis:null, z:0, her, trae:innerWidth < 900, m:"resultat", tal:new Map()};
  const n = kd.noder.get(kd.valgt), t = kd.hentet;
  saet(`<p class="kdu">${esc(n.navn)} · ${t.toLocaleDateString("da-DK", {day:"numeric", month:"long", year:"numeric"})}</p>
    <p><a href="#mod/${esc(cvr)}">Hænger den sammen med en anden virksomhed?</a></p>
    <div class="logknap kdvalg" role="group" aria-label="Vis som"><button type="button" data-t="1" aria-pressed="${kd.trae}">Ejertræ</button><button type="button" data-t="0" aria-pressed="${!kd.trae}">Diagram</button></div>
    <p class="kdvm"><label for="kdM">Tal på kortene</label><select id="kdM">${KDM.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select><span class="note" id="kdMs" role="status"></span></p>
    <div id="kdL"></div>
    <div id="kdD"><div class="kdk"><button type="button" class="ghost" id="kdHel">Vis hele diagrammet</button><button type="button" class="ghost" data-z="-1" aria-label="Gør mindre">−</button><button type="button" class="ghost" data-z="1" aria-label="Gør større">+</button></div>
    <div class="kdramme" id="kdR" tabindex="0" role="group" aria-label="Koncerndiagram. De samme oplysninger står under knappen Ejertræ"><div id="kdA"></div></div></div>
    <div id="kdV" aria-live="polite"></div><div id="kdNote"></div><section class="boks" id="kdRel" aria-label="Ejere, søstre og døtre" hidden></section>
    <p class="note">Kilde: CVR hos Erhvervsstyrelsen, hentet ${esc(dato(t.toLocaleDateString("sv-SE")))} kl. ${t.toLocaleTimeString("da-DK", {hour:"2-digit", minute:"2-digit"})}. Vi viser registrerede legale ejere med mindst 5 %. En registreret andel kan også omfatte andele, der ejes gennem et andet selskab. <a href="persondata.html">Sådan behandler vi persondata</a></p>`);
  $("kdHel").onclick = () => kdZoom(0); K.querySelector(".kdk").onclick = e => { const z = e.target.dataset.z; if (z) kdZoom(Math.max(.3, Math.min(1.4, kd.z + z * .15))); };
  K.querySelector(".kdvalg").onclick = e => { const t = e.target.dataset?.t; if (!t) return; kd.trae = t === "1"; for (const b of e.currentTarget.children) b.setAttribute("aria-pressed", b.dataset.t === t); kd.vis = null; $("kdV").innerHTML = ""; kdTegn(); };
  $("kdM").onchange = e => { kd.m = e.target.value; kdTegn(); };
  kdTegn(); relTegn(); $("kdT").focus({preventScroll:true}); kdTalPaa(kd);
}
async function kdTalPaa(min){
  try { await kdHentTal(min); if (kd === min && min.her()) kdTegn(); }
  catch { if (kd === min && min.her()) $("kdMs").innerHTML = 'Tallene kunne ikke hentes. <button type="button" class="link" id="kdMi">Prøv igen</button>', $("kdMi").onclick = () => { $("kdMs").textContent = ""; kdTalPaa(min); }; }
}
const kdForm = f => (f || "").replace("Kommanditaktieselskab/Partnerselskab", "Partnerselskab").replace(/^Filial af udenlandsk.*/, "Filial af udenlandsk selskab");
const kdArt = n => n.art === "person" ? "Ejer" : n.art === "ukendt" ? "Ejer uden dansk CVR" : n.holding ? "Holdingselskab" : kdForm(n.form) || "Virksomhed";
const kdTal = k => k.type === "ejer" ? [["Ejerandel", k.andel ?? "Ikke oplyst"], ["Stemmerettigheder", k.stemmer ?? "Ikke oplyst"]] : [[k.type === "indehaver" ? "Eneindehaver" : "Fuldt ansvarlig deltager", ""]];
const kdLinje = k => kdTal(k).map(([a, b]) => b ? `${a} ${b}` : a).join(" · ");
// Hvilket led hver virksomhed står i. Ejeren står altid over det, den ejer. En cirkel kan ikke løses, så dér stopper vi
function kdLed(){
  const led = new Map([[kd.valgt, 0]]), hoved = kd.kanter.filter(k => k.type !== "indehaver"), loft = kd.noder.size + 1;
  for (let i = 0, ny = true; ny && i < loft; i++){ ny = false; for (const k of hoved){ if (!led.has(k.fra) && led.has(k.til)){ led.set(k.fra, led.get(k.til) - 1); ny = true; } else if (!led.has(k.til) && led.has(k.fra)){ led.set(k.til, led.get(k.fra) + 1); ny = true; } } }
  const ned = (a, b, set = new Set()) => a === b || !set.has(a) && (set.add(a), hoved.some(k => k.fra === a && ned(k.til, b, set)));
  const cirkel = hoved.filter(k => ned(k.til, k.fra)), fri = hoved.filter(k => !cirkel.includes(k));
  for (let i = 0, ny = true; ny && i < loft; i++){ ny = false; for (const k of fri) if (led.get(k.fra) >= led.get(k.til)){
    if (led.get(k.til) <= 0 && k.til !== kd.valgt || k.til === kd.valgt) led.set(k.fra, led.get(k.til) - 1); else led.set(k.til, led.get(k.fra) + 1); ny = true; } }
  for (const k of kd.kanter) if (k.type === "indehaver" && !led.has(k.fra)) led.set(k.fra, (led.get(k.til) ?? 0) - 1);
  return {led, cirkel:new Set(cirkel)};
}
function kdPlan(){
  const {led, cirkel} = kdLed(), enk = new Map(), pos = new Map(), raekker = new Map();
  for (const k of kd.kanter) if (k.type === "indehaver") enk.set(k.fra, [...(enk.get(k.fra) || []), k.til]);
  const side = new Set([...enk.values()].flat());
  for (const [id, l] of led) if (!side.has(id)) raekker.set(l, [...(raekker.get(l) || []), id]);
  const orden = [...raekker.keys()].sort((a, b) => a - b), enh = id => enk.has(id) ? 2 * KDB + KDS : KDB;
  // Rækkefølgen i hvert led følger dem, man er forbundet med, så stregerne krydser mindst muligt
  const nabo = (id, l) => { const x = kd.kanter.filter(k => k.type !== "indehaver" && (k.til === id && raekker.get(l)?.includes(k.fra) || k.fra === id && raekker.get(l)?.includes(k.til))).map(k => raekker.get(l).indexOf(k.til === id ? k.fra : k.til)); return x.length ? x.reduce((a, b) => a + b) / x.length : 1e3; };
  for (const l of orden.filter(x => x > 0)){ const m = new Map(raekker.get(l).map(x => [x, nabo(x, l - 1)])); raekker.get(l).sort((a, b) => m.get(a) - m.get(b)); }
  for (const l of orden.filter(x => x < 0).reverse()){ const m = new Map(raekker.get(l).map(x => [x, nabo(x, l + 1)])); raekker.get(l).sort((a, b) => m.get(a) - m.get(b)); }
  // Mange selskaber i samme led bliver brudt over flere linjer, så diagrammet ikke bliver meget bredt
  const PR = 5, linjer = []; for (const l of orden){ const r = raekker.get(l); for (let i = 0; i < r.length; i += PR) linjer.push({l, ids:r.slice(i, i + PR), brudt:i > 0}); }
  const brede = linjer.map(x => x.ids.reduce((s, id) => s + enh(id) + KDX, -KDX)), venstre = linjer.map((x, i) => x.ids.length === 1 ? KDB / 2 : brede[i] / 2), C = Math.max(...venstre), W = C + Math.max(...brede.map((b, i) => b - venstre[i]));   // et enligt kort står midt for, også når det har en sidegren
  const ud = new Map(), ind = new Map(); for (const k of kd.kanter) if (k.type !== "indehaver"){ ud.set(k.fra, (ud.get(k.fra) || 0) + 1); ind.set(k.til, (ind.get(k.til) || 0) + 1); }
  // Tallene står under ejeren, når den kun ejer ét selskab. Ellers står de over det ejede selskab, også med ejerens navn, hvis der er flere ejere
  const linjeAf = new Map(); linjer.forEach((x, i) => x.ids.forEach(id => linjeAf.set(id, i)));
  const under = k => ud.get(k.fra) === 1 && linjeAf.get(k.til) === linjeAf.get(k.fra) + 1, over = id => kd.kanter.filter(k => k.til === id && k.type !== "indehaver" && !under(k));
  let y = 0; linjer.forEach((x, i) => {
    const antal = Math.max(0, ...x.ids.map(id => over(id).length)), foer = linjer[i - 1]?.ids.some(id => kd.kanter.some(k => k.fra === id && k.type !== "indehaver" && under(k)));
    if (i) y += (foer ? 72 : 26) + (antal ? 22 + antal * (antal > 1 ? 58 : 42) : 20) + 16;
    x.top = y; let px = C - venstre[i]; for (const id of x.ids){ pos.set(id, {x:px, y}); (enk.get(id) || []).forEach((e, n) => pos.set(e, {x:px + KDB + KDS, y:y + n * (KDH + 14)})); px += enh(id) + KDX; }
    y += Math.max(KDH, ...x.ids.map(id => enk.has(id) ? enk.get(id).length * (KDH + 14) - 14 : 0));
  });
  const kan = kd.kanter.filter(k => k.type !== "indehaver" && pos.has(k.fra) && pos.has(k.til) && Math.abs(linjeAf.get(k.fra) - linjeAf.get(k.til)) === 1), nab = id => kan.filter(k => k.fra === id || k.til === id).map(k => pos.get(k.fra === id ? k.til : k.fra).x);
  for (let g = 0; g < 120; g++) for (const x of g % 2 ? linjer : [...linjer].reverse()){
    const oensk = x.ids.map(id => { const n = nab(id); return n.length ? n.reduce((a, b) => a + b) / n.length : pos.get(id).x; }), px = [...oensk];
    for (let i = 1; i < px.length; i++) px[i] = Math.max(px[i], px[i - 1] + enh(x.ids[i - 1]) + KDX);
    const ryk = px.reduce((s, v, i) => s + oensk[i] - v, 0) / px.length;   // er der trængsel, deles kortene om pladsen til begge sider
    x.ids.forEach((id, i) => { pos.get(id).x = px[i] + ryk; (enk.get(id) || []).forEach(e => pos.get(e).x = px[i] + ryk + KDB + KDS); });
  }
  const mind = Math.min(...[...pos.values()].map(q => q.x)); let bredest = 0; for (const q of pos.values()){ q.x = Math.round(q.x - mind); bredest = Math.max(bredest, q.x + KDB); }
  return {pos, W:bredest, H:y, under, over, cirkel, linjeAf, linjer};
}
const KDIKON = {person:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.5-8 8-8s8 3 8 8"/>', hold:'<path d="M4 21V4h9v17M13 9h7v12M2 21h20M7 8h3M7 12h3M7 16h3M16 13h1M16 17h1"/>', firma:'<path d="M4 10v11h16V10M3 10l2-6h14l2 6zM10 21v-6h4v6"/>', ukendt:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'};
function kdTegn(){
  kdTrae(); $("kdL").hidden = !kd.trae; $("kdD").hidden = kd.trae; kdNoter(); if (kd.trae){ if (kd.vis){ [...$("kdL").querySelectorAll(".kdtk")].find(b => b.dataset.id === kd.vis)?.after($("kdV")); kdVaelg(kd.vis, true); } return; }
  $("kdD").after($("kdV"));   // under diagrammet, så det ikke hopper
  const mob = innerWidth < 700; KDH = kd.m && kd.tal.size ? 138 : 104; KDB = mob ? 226 : 270; KDS = mob ? 28 : 46;
  const p = kdPlan(), A = $("kdA"), {pos} = p, S = [], T = []; let H = p.H, bane = new Map(), yderst = p.W;
  const m = id => pos.get(id).x + KDB / 2, pil = 'marker-end="url(#kdpil)"';
  for (const k of kd.kanter){
    const a = pos.get(k.fra), b = pos.get(k.til); if (!a || !b) continue;
    if (k.type === "indehaver"){ const x = a.x + KDB, y = a.y + KDH / 2, yb = b.y + KDH / 2; S.push(`<path class="stip" d="M${x} ${y}${yb === y ? "" : `h${KDS / 2}V${yb}`}H${b.x}"/><circle cx="${x}" cy="${y}" r="5"/>`); continue; }
    const x2 = m(k.til), x1 = Math.abs(m(k.fra) - x2) < 12 ? x2 : m(k.fra), y1 = a.y + KDH, y2 = b.y, un = p.under(k), naer = p.linjeAf.get(k.til) === p.linjeAf.get(k.fra) + 1;
    const ov = p.over(k.til).length, bus = y2 - 16 - (ov ? 12 + ov * (ov > 1 ? 58 : 42) : 6);
    if (naer) S.push(`<path d="M${x1} ${y1}V${bus}H${x2}V${y2 - 2}" ${pil}/>`);
    else { if (!bane.has(k.fra)) bane.set(k.fra, p.W + 26 + 16 * bane.size); const x = bane.get(k.fra); yderst = Math.max(yderst, x); S.push(`<path ${p.cirkel.has(k) ? 'class="cirk"' : ""} d="M${x1} ${y1}V${y1 + 8}H${x}V${bus}H${x2}V${y2 - 2}" ${pil}/>`); H = Math.max(H, y1 + 10); }
    if (un) T.push(`<div class="kdt" style="left:${x1 - KDB / 2}px;top:${y1 + 20}px;width:${KDB}px">${kdTal(k).map(([n, v]) => `<span>${n}${v ? ` <b>${esc(v)}</b>` : ""}</span>`).join("")}</div>`);
  }
  for (const id of pos.keys()){ const o = p.over(id); if (!o.length) continue; const b = pos.get(id);
    T.push(`<div class="kdt" style="left:${b.x}px;top:${b.y - 24 - o.length * (o.length > 1 ? 58 : 42)}px;width:${KDB}px">${o.map(k => `<div>${o.length > 1 ? `<em>${esc(kd.noder.get(k.fra).navn)}</em>` : ""}${kdTal(k).map(([n, v]) => `<span>${n}${v ? ` <b>${esc(v)}</b>` : ""}</span>`).join("")}</div>`).join("")}</div>`); }
  const kort = [...pos].map(([id, q]) => { const n = kd.noder.get(id), e = kd.kanter.some(k => k.til === id && k.type === "indehaver");
    return `<button type="button" class="kdn ${n.art === "person" ? "pers" : ""} ${e ? "enk" : ""}" data-id="${esc(id)}" aria-pressed="${kd.vis === id}" ${id === kd.valgt ? 'data-valgt="1"' : ""} style="left:${q.x}px;top:${q.y}px;width:${KDB}px;height:${KDH}px"><svg viewBox="0 0 24 24" aria-hidden="true">${KDIKON[n.art === "person" ? "person" : n.art === "ukendt" ? "ukendt" : n.holding ? "hold" : "firma"]}</svg><span><small>${esc(e ? "Enkeltmandsvirksomhed" : kdArt(n))}</small><b title="${esc(n.navn)}">${esc(n.navn)}</b><i>${n.cvr ? "CVR " + esc(n.cvr) : ""}${e ? " · Eneindehaver" : ""}${n.reklamebeskyttet ? " · Reklamebeskyttet" : ""}${n.lukket ? " · Lukket" : ""}</i>${kdKortHtml(n)}</span></button>`; });
  kd.W = yderst + 4; kd.H = H + 14;
  A.innerHTML = `<div class="kdi" style="width:${kd.W}px;height:${kd.H}px"><svg class="kds" width="${kd.W}" height="${kd.H}" aria-hidden="true"><defs><marker id="kdpil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l10 5-10 5z"/></marker></defs>${S.join("")}</svg>${T.join("")}${kort.join("")}</div>`;
  A.onclick = e => { const b = e.target.closest(".kdn"); if (b) kdVaelg(b.dataset.id); };
  kdZoom(kd.z || 0);
  if (kd.vis) kdVaelg(kd.vis, true);
}
function kdZoom(z){   // 0 er hele diagrammet på skærmen på én gang. Meget store koncerner starter ved det valgte selskab, så teksten kan læses
  const R = $("kdR"), top = R.getBoundingClientRect().top + scrollY, plads = Math.max(300, innerHeight - Math.min(top, innerHeight * .45) - (innerWidth < 900 ? 100 : 24) - 30);
  const bred = (R.clientWidth - 24) / kd.W, hel = Math.max(.15, Math.min(1, bred, plads / kd.H)), foerste = !kd.z; if (!z) z = foerste ? Math.max(hel, Math.min(bred, .6), .45) : hel;
  kd.z = z; const I = $("kdA").firstChild; I.style.transform = `scale(${z})`; $("kdA").style.cssText = `width:${kd.W * z}px;height:${kd.H * z}px`;
  if (foerste){ const v = I.querySelector("[data-valgt]"); if (v) R.scrollLeft = (parseFloat(v.style.left) + KDB / 2) * z - R.clientWidth / 2; }
}
function kdNoter(){
  const N = [], s = kd.status, navn = id => esc(kd.noder.get(id).navn), v = kd.noder.get(kd.valgt), ind = id => kd.kanter.filter(k => k.til === id);
  // Kort forklaring, kun når hele kæden er entydig og 100 % i hvert led
  const kaede = []; let id = kd.valgt; while (kaede.length < 8){ const e = ind(id); if (e.length !== 1 || e[0].type !== "ejer" || e[0].andel !== "100 %" || kaede.some(k => k.fra === e[0].fra)) break; kaede.push(e[0]); id = e[0].fra; }
  if (kaede.length > 1 && !ind(id).length && s.op === "ok"){
    N.push(`<div class="kdind"><h3>Indirekte ejerskab</h3><p>${navn(id)} ejer 100 % af ${navn(kd.valgt)} gennem ${kaede.slice(0, -1).reverse().map(k => navn(k.fra)).join(" og ")}.</p>${kaede[0].stemmer === "100 %" ? `<p>${navn(kaede[0].fra)} har alle stemmer i ${navn(kd.valgt)}.</p>` : ""}</div>`); }
  if (s.op === "ok" && !ind(kd.valgt).length) N.push(`<p>${v.lukket ? "Virksomheden er lukket, og CVR har ingen nuværende ejere." : "CVR oplyser ingen ejere med mindst 5 %. Det er ikke en fejl."}</p>`);
  if (s.op === "fejl") N.push("<p><b>Nogle ejere længere oppe kunne ikke hentes lige nu.</b> Resten passer.</p>");
  if (s.op === "loft") N.push("<p>Der er flere led eller ejere, end vi viser. Åbn det øverste selskab for at følge kæden videre.</p>");
  if (s.ned === "fejl") N.push("<p><b>De selskaber, virksomheden ejer, kunne ikke hentes lige nu.</b> Resten passer.</p>");
  if (s.ned === "loft") N.push("<p>Der er flere ejede selskaber. Tryk på et selskab, og vælg “Fold ud”.</p>");
  if (s.enk === "fejl") N.push("<p><b>Ejernes enkeltmandsvirksomheder kunne ikke hentes lige nu.</b></p>");
  if (Object.values(s).includes("fejl")) N.push('<p><button type="button" class="ghost" id="kdIgen">Prøv igen</button></p>');
  if ([...kd.tal.values()].some(r => r?.periode_slut)) N.push(`<details><summary>Hvorfor er der ikke ét samlet tal for koncernen?</summary><p>Tallene er fra hvert selskabs eget nyeste regnskab, og årene kan være forskellige. Vi lægger dem ikke sammen. Et moderselskab har allerede værdien af sine datterselskaber med i egenkapitalen, og selskaberne kan handle med og låne af hinanden. En sum ville tælle de samme penge flere gange.</p><p>Står der “Hele koncernen”, har virksomheden selv lavet et samlet koncernregnskab. Det er det rigtige tal at bruge for koncernen.</p></details>`);
  $("kdNote").innerHTML = N.join(""); if ($("kdIgen")) $("kdIgen").onclick = () => visKoncern(kd.cvr);
}
const kdIkon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${KDIKON[n.art === "person" ? "person" : n.art === "ukendt" ? "ukendt" : n.holding ? "hold" : "firma"]}</svg>`;
// Ejertræet: det valgte selskab øverst, ejerne rykket ind under det, de ejer. Derefter det, selskabet selv ejer
function kdTrae(){
  const V = $("kdV"), L = $("kdL"); L.after(V);   // boksen med detaljer må ikke forsvinde, når træet bliver tegnet igen
  const ejere = id => kd.kanter.filter(k => k.til === id), ejede = id => kd.kanter.filter(k => k.fra === id), op = new Set(), vist = new Set();
  const find = id => { if (op.has(id)) return; op.add(id); ejere(id).forEach(k => find(k.fra)); }; find(kd.valgt);
  const andel = (k, ned) => k.type === "indehaver" ? "<b>100 %</b> eneindehaver" : k.type !== "ejer" ? "Fuldt ansvarlig deltager" : k.andel && k.andel === k.stemmer ? `${ned ? "Ejes" : "Ejer"} <b>${esc(k.andel)}</b> · samme andel af stemmerne` : `${ned ? "Ejes" : "Ejer"} <b>${esc(k.andel ?? "Ikke oplyst")}</b> · stemmer <b>${esc(k.stemmer ?? "Ikke oplyst")}</b>`;
  const kort = (id, k, ned) => { const n = kd.noder.get(id), enk = kd.kanter.some(x => x.til === id && x.type === "indehaver");
    return `<button type="button" class="kdn kdtk ${n.art === "person" ? "pers" : ""} ${enk ? "enk" : ""}" data-id="${esc(id)}" aria-pressed="${kd.vis === id}" ${id === kd.valgt ? 'data-valgt="1"' : ""}>${kdIkon(n)}<span><small>${esc(enk ? "Enkeltmandsvirksomhed" : kdArt(n))}</small><b>${esc(n.navn)}</b>${k ? `<span class="kdpct">${andel(k, ned)}</span>` : ""}<i>${esc([n.cvr && "CVR " + n.cvr, n.reklamebeskyttet && "Reklamebeskyttet", n.lukket && "Lukket", n.andreEjere && `Har også ${n.andreEjere === 1 ? "én anden ejer" : fmt(n.andreEjere) + " andre ejere"}`].filter(Boolean).join(" · "))}</i>${kdKortHtml(n)}</span></button>`; };
  const gren = (t, l) => l.length ? `<p class="kdo">${t}</p><ul>${l.join("")}</ul>` : "";
  const ned = (k, vej) => { const id = k.til, ny = !vist.has(id); vist.add(id); return `<li>${kort(id, k, true)}${ny && !vej.has(id) ? gren("Ejer", ejede(id).filter(x => !op.has(x.til)).map(x => ned(x, new Set([...vej, id])))) : ""}</li>`; };
  const opad = (k, vej) => { const id = k.fra, ny = !vist.has(id), e = ejere(id); vist.add(id); if (vej.has(id)) return `<li>${kort(id, k)}<p class="kdo">Ejerskabet går i ring</p></li>`;
    return `<li>${kort(id, k)}${ny ? gren("Ejes af", e.map(x => opad(x, new Set([...vej, id])))) + gren("Ejer også", ejede(id).filter(x => !op.has(x.til)).map(x => ned(x, new Set([id])))) : e.length ? '<p class="kdo">Ejerne er vist længere oppe</p>' : ""}</li>`; };
  vist.add(kd.valgt); const o = ejere(kd.valgt).map(k => opad(k, new Set([kd.valgt]))), n = ejede(kd.valgt).filter(k => !op.has(k.til)).map(k => ned(k, new Set([kd.valgt])));
  L.innerHTML = `<div class="kdtr">${kort(kd.valgt)}${gren("Ejes af", o)}${gren("Ejer", n)}</div>`;
  L.onclick = e => { const b = e.target.closest(".kdtk"); if (!b) return; if (kd.vis === b.dataset.id && b.nextElementSibling === V){ kd.vis = null; b.setAttribute("aria-pressed", false); L.after(V); V.innerHTML = ""; return; } b.after(V); kdVaelg(b.dataset.id); };
}
async function kdVaelg(id, stille){
  const n = kd?.noder.get(id), V = $("kdV"); if (!n) return; kd.vis = id;
  for (const b of $("koncern").querySelectorAll(".kdn")) b.setAttribute("aria-pressed", b.dataset.id === id);
  const post = (k, andet, pre) => `<li>${pre} <b>${esc(kd.noder.get(andet).navn)}</b><small>${esc(kdLinje(k))}${k.siden ? ` · registreret siden ${esc(dato(k.siden))}` : ""}</small></li>`;
  const l = [...kd.kanter.filter(k => k.til === id).map(k => post(k, k.fra, k.type === "ejer" ? "Ejes af" : k.type === "indehaver" ? "Indehaver:" : "Deltager:")), ...kd.kanter.filter(k => k.fra === id).map(k => post(k, k.til, k.type === "ejer" ? "Ejer" : k.type === "indehaver" ? "Indehaver af" : "Deltager i"))];
  V.innerHTML = `<div class="boks kdv"><h3>${esc(n.navn)}</h3><p class="note">${esc([kdArt(n), n.holding && kdForm(n.form), n.cvr && "CVR " + n.cvr, n.by, n.branche, n.lukket && "Lukket " + dato(n.lukket)].filter(Boolean).join(" · "))}</p>${n.reklamebeskyttet ? '<p><span class="rb ro">Reklamebeskyttet</span></p>' : ""}
    ${kdBoksTal(n)}${l.length ? `<ul class="kdp">${l.join("")}</ul>` : ""}${n.andreEjere ? `<p class="note">Har også ${n.andreEjere === 1 ? "én anden ejer" : fmt(n.andreEjere) + " andre ejere"}, som ikke er tegnet her. Åbn selskabets eget diagram for at se dem.</p>` : ""}${n.ingenEjere ? '<p class="note">CVR oplyser ingen ejere med mindst 5 % af denne virksomhed.</p>' : ""}${n.art === "ukendt" ? '<p class="note">Ejeren har ikke et dansk CVR-nummer. Derfor stopper kæden her.</p>' : ""}${n.fejl ? '<p class="note">Ejerne af denne virksomhed kunne ikke hentes lige nu.</p>' : ""}
    <div class="logknap">${n.cvr ? `<a class="btn" href="#${esc(n.cvr)}">Åbn virksomheden</a>${id !== kd.valgt ? `<a class="btn ghost" href="#koncern/${esc(n.cvr)}">Vis dens eget diagram</a>` : ""}${kd.udfoldet.has(id) ? "" : '<button type="button" id="kdNed">Fold ud: hvad ejer den?</button>'}` : n.ref ? '<button type="button" id="kdPost">Vis øvrige ejerposter</button>' : ""}</div><div id="kdPL"></div><p class="note">Grundlag: ejerregistret i CVR og virksomhedens nyeste regnskab hos Erhvervsstyrelsen.</p></div>`;
  if (!stille){ const r = V.getBoundingClientRect(); if (r.top > innerHeight - 120) V.scrollIntoView({block:"center", behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); }
  const min = kd, gaelder = () => kd === min && min.her() && min.vis === id, fejl = e => { if (!login()) return visKoncern(min.cvr); if (gaelder()) $("kdPL").innerHTML = `<p role="alert">${e === 429 ? "Du har slået mange op. Vent et minut." : "Det kunne ikke hentes lige nu. Prøv igen."}</p>`; };
  if ($("kdNed")) $("kdNed").onclick = async e => { const b = e.target; b.disabled = true; b.textContent = "Henter…";
    try { const d = await hentKoncern({cvr:n.cvr, koncern:"ned"}); if (kd !== min || !min.her()) return; const foer = min.kanter.length;
      for (const x of d.noder) if (!min.noder.has(x.id)) min.noder.set(x.id, x); for (const k of d.kanter) if (!min.kanter.some(y => y.fra === k.fra && y.til === k.til)) min.kanter.push(k);
      kdTalPaa(min); min.udfoldet.add(id); const nye = min.kanter.length - foer; if (nye) kdTegn(); else kdVaelg(id, true); if (gaelder()) $("kdPL").innerHTML = `<p>${nye ? `${nye === 1 ? "Ét selskab" : fmt(nye) + " selskaber"} mere er tegnet.` : "CVR viser ikke flere selskaber, som den ejer mindst 5 % af."}${d.flere ? " Der er endnu flere, end vi kan vise." : ""}</p>`;
    } catch(f){ b.disabled = false; b.textContent = "Prøv igen"; fejl(f); } };
  if ($("kdPost")) $("kdPost").onclick = async e => { const b = e.target; b.disabled = true;
    try { const d = await hentKoncern(n.ref); if (!gaelder()) return; const x = d.poster.filter(y => !min.kanter.some(k => k.fra === id && k.til === "c" + y.cvr)); b.remove();
      $("kdPL").innerHTML = x.length ? `<h4>Øvrige ejerposter (${fmt(x.length)})</h4><p class="note">De ligger uden for diagrammet.</p><ul class="kdp">${x.map(y => `<li><a href="#${esc(y.cvr)}">${esc(y.navn)}</a>${y.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}<small>${esc(kdLinje(y))}</small></li>`).join("")}</ul>` : "<p>CVR viser ingen andre ejerposter på mindst 5 %.</p>";
    } catch(f){ b.disabled = false; fejl(f); } };
}
