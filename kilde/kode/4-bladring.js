/* ---------- Bladring mellem selskaber på en liste ---------- */
// Listen ligger i browserens historik ved netop det besøg (history.state). Den kommer aldrig i adressen, så et delt link røber intet
let nyListe = null;
const topFilNavn = v => v.n === 100 ? `${v.b}-100-${v.o.startsWith("k-") ? kommuner.find(k => k[0] === v.o)[3] : "land"}` : v.b;
const numre = l => [...l.querySelectorAll("a[href^='#']")].map(a => Number(a.hash.slice(1))).filter((x, i, a) => x > 1e7 && a.indexOf(x) === i);
const bladring = cvr => { const b = history.state?.bl; return b?.l?.includes(Number(cvr)) ? b : null; };
const almKlik = e => e.target.closest("a[href^='#']") && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
$("tListe").addEventListener("click", e => { if (almKlik(e)){ const l = numre($("tListe")); nyListe = {k:"top", v:{...valg}, l, t:`Tilbage til ${l.length === 10 || l.length === 100 ? "top " + l.length : "listen"} ${iSted(valg.o)}${valg.o.startsWith("k-") && /Kommune$/.test(omrNavn(valg.o)) ? " Kommune" : ""}`}; } });
$("nListe").addEventListener("click", e => { if (almKlik(e)) nyListe = {k:"nye", l:numre($("nListe")), t:"Tilbage til nye regnskaber"}; });
for (const [x, m] of [["p", "mp"], ["f", "fk"]]) $(x + "Liste").addEventListener("click", e => { if (almKlik(e)) nyListe = {k:"top", v:{...valg, m:x === "p" ? historieM : m, n:10}, l:indsigtL[m], t:"Tilbage til listen " + iSted(valg.o)}; });
$("rows").addEventListener("click", e => { if (almKlik(e)) nyListe = {k:"soeg", l:numre($("rows")), t:"Tilbage til søgningen", n:total, mere:!sidste}; });
const bladrTekst = (b, cvr) => `${fmt(b.l.indexOf(Number(cvr)) + 1)} af ${b.k === "soeg" && b.mere ? (b.n ? fmt(b.n) : "mindst " + fmt(b.l.length)) : fmt(b.l.length)}`;
function bladrHtml(b, cvr, besked = ""){
  if (!b || b.l.length < 2) return "";
  const i = b.l.indexOf(Number(cvr)), slut = i === b.l.length - 1 && !b.mere;
  return `<nav id="bladr" aria-label="Bladr mellem selskaber på listen"><button type="button" data-d="-1" aria-disabled="${i === 0}" aria-label="Forrige virksomhed"><span aria-hidden="true">←</span><span class="kunpc2">Forrige</span></button><div><b>${bladrTekst(b, cvr)}</b><small>${esc(besked)}</small></div><button type="button" data-d="1" aria-disabled="${slut}" aria-label="Næste virksomhed"><span class="kunpc2">Næste</span><span aria-hidden="true">→</span></button></nav>`;
}
let skifter = false;
async function skiftTil(cvr){
  const b = bladring(cvr); if (!b) return;
  history.replaceState({bl:b}, "", "#" + cvr); sidstVist = "#" + cvr; visFirma(String(cvr), true);
}
async function bladr(d){
  const cvr = Number(location.hash.slice(1)), b = bladring(cvr); if (!b || skifter) return;
  let i = b.l.indexOf(cvr) + d;
  if (i === b.l.length && b.mere){   // søgningen har flere, end der er hentet
    skifter = true; const s = $("bladr")?.querySelector("small"); if (s) s.textContent = "Henter flere…";
    const passer = b.l.every((x, n) => rows[n]?.cvr_nummer === x);
    if (passer && rows.length === b.l.length) await load(false);
    skifter = false;
    if (Number(location.hash.slice(1)) !== cvr) return;
    if (!passer || rows.length < b.l.length || rows.length === b.l.length && !sidste){ if (s) s.textContent = passer ? "Kunne ikke hente flere. Prøv igen" : "Gå tilbage til søgningen for at se flere"; return; }
    b.l = rows.map(r => r.cvr_nummer); b.mere = !sidste; b.n = total; history.replaceState({bl:b}, "");
    if (i >= b.l.length){ $("bladr").outerHTML = bladrHtml(b, cvr); return; }
  }
  if (i < 0 || i >= b.l.length) return;
  history.replaceState({bl:b}, ""); skiftTil(b.l[i]);
}
async function visListe(b, cvr){   // listen til venstre på brede skærme
  const A = $("bliste"), vis = b?.k === "top" && b.l.length > 1; A.hidden = !vis; $("firma").classList.toggle("medliste", vis);
  if (!vis){ A.dataset.n = ""; return; }
  const n = JSON.stringify([b.v, b.l]);
  if (A.dataset.n !== n){
    A.dataset.n = n; A.innerHTML = "";
    try{
      await topKlar; const d = await hentTop(topFilNavn(b.v)), l = d.o[b.v.o][b.v.m];
      if (A.dataset.n !== n) return;
      A.innerHTML = `<h3>${esc(b.t.replace("Tilbage til top", "Top").replace("Tilbage til listen", "Listen"))}</h3><ol>${l.t.map(([i, v], k) => `<li><a href="#${d.s[i][0]}"><span>${k + 1}</span><span>${esc(d.s[i][1])}</span><small>${esc(maalTekst(b.v.m, v))}</small></a></li>`).join("")}</ol>`;
    }catch{ A.hidden = true; $("firma").classList.remove("medliste"); return; }
  }
  const nu = location.hash;
  for (const a of A.querySelectorAll("a")) if (a.hash === nu){ a.setAttribute("aria-current", "true"); if (a.offsetTop < A.scrollTop || a.offsetTop + a.offsetHeight > A.scrollTop + A.clientHeight) A.scrollTop = a.offsetTop - A.clientHeight / 2; } else a.removeAttribute("aria-current");
}
$("bliste").addEventListener("click", e => { const a = e.target.closest("a"); if (a && almKlik(e) && bladring(a.hash.slice(1))){ e.preventDefault(); skiftTil(Number(a.hash.slice(1))); } });
$("fi").addEventListener("click", e => {
  const k = e.target.closest("#bladr button"); if (k){ if (k.getAttribute("aria-disabled") !== "true") bladr(Number(k.dataset.d)); return; }
  if (e.target.closest(".tilbage") && almKlik(e) && bladring(location.hash.slice(1))){ e.preventDefault(); history.back(); }
});
addEventListener("keydown", e => {
  if (!/^Arrow(Left|Right)$/.test(e.key) || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || $("firma").hidden) return;
  if (e.target.closest?.("input,select,textarea,table,[contenteditable],[role=listbox],[role=menu],.del,#legale,#ejersti")) return;
  bladr(e.key === "ArrowRight" ? 1 : -1);
});
// Strøg: én finger, tydeligt vandret, ikke fra skærmkanten og ikke fra en knap eller et link. Skifter først, når fingeren slipper
let strog = null;
const zoomet = () => (window.visualViewport?.scale || 1) > 1.05;
window.visualViewport?.addEventListener("resize", () => $("ovs")?.classList.toggle("zoomet", zoomet()));
$("fi").addEventListener("touchstart", e => {
  const t = e.touches[0];
  strog = e.touches.length === 1 && e.target.closest("#ovs") && !e.target.closest("a,button,summary,input,select,textarea,label") && t.clientX > 24 && t.clientX < innerWidth - 24 && !zoomet() ? {x:t.clientX, y:t.clientY, t:Date.now()} : null;
}, {passive:true});
$("fi").addEventListener("touchcancel", () => strog = null);
$("fi").addEventListener("touchend", e => {
  const a = strog; strog = null; if (!a || e.touches.length) return;
  const t = e.changedTouches[0], x = t.clientX - a.x, y = t.clientY - a.y;
  if (Math.abs(x) >= 60 && Math.abs(x) > 2 * Math.abs(y) && Date.now() - a.t < 900 && !String(getSelection())) bladr(x < 0 ? 1 : -1);
}, {passive:true});
function maerke({o, nr, n}){
  const hvor = o === "dk" ? 2 : o.startsWith("r-") ? 1 : 0, sted = iSted(o);
  if (nr === 1 && n >= 10) return {trin:1, titel:["LOKAL MESTER", "REGIONENS MESTER", "DANMARKS NR. 1"][hvor], stort:`Nr. 1 ${sted}`};
  const top = nr <= 3 && n >= 15 ? 3 : nr <= 10 && n >= 40 ? 10 : hvor === 2 && nr <= 100 && n >= 500 ? 100 : 0;
  return top ? {trin:top === 3 ? 2 : 3, titel:["LOKAL TOPSPILLER", "REGIONENS TOPSPILLER", "DANMARKS TOPSPILLER"][hvor], stort:`Top ${top} ${sted}`} : {};
}
async function maerkeBillede(r, branche, x){   // bredt billede til hjemmeside og mail
  await document.fonts?.ready;
  const c = document.createElement("canvas"); c.width = 1200; c.height = 520;
  const g = c.getContext("2d"), farve = {1:"#FFD36B", 2:"#F2F0EB", 3:"#D8C3A0"}[x.trin];
  const f = g.createLinearGradient(0, 0, 1200, 520); f.addColorStop(0, "#101F35"); f.addColorStop(1, "#26365C");
  g.fillStyle = f; g.fillRect(0, 0, 1200, 520); g.strokeStyle = farve; g.lineWidth = 10; g.strokeRect(17, 17, 1166, 486);
  // Pokal
  g.save(); g.translate(70, 120); g.fillStyle = g.strokeStyle = farve; g.lineWidth = 15; g.lineCap = "round";
  g.beginPath(); g.moveTo(52, 0); g.lineTo(188, 0); g.bezierCurveTo(188, 95, 165, 145, 120, 150); g.bezierCurveTo(75, 145, 52, 95, 52, 0); g.fill();
  g.beginPath(); g.arc(50, 48, 36, Math.PI * .5, Math.PI * 1.6); g.stroke(); g.beginPath(); g.arc(190, 48, 36, Math.PI * 1.4, Math.PI * .5); g.stroke();
  g.fillRect(109, 145, 22, 55); g.beginPath(); g.roundRect(62, 196, 116, 30, 8); g.fill();
  g.fillStyle = "#101F35"; g.font = "800 72px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.fillText(x.fem ? "5" : x.trin === 1 ? "1" : "★", 120, 92); g.restore();
  g.textAlign = "left";
  const linje = (t, y, px, col, fed) => { do g.font = `${fed} ${px}px Inter, system-ui, sans-serif`; while (g.measureText(t).width > 790 && px-- > 20); g.fillStyle = col; g.fillText(t, 350, y); };
  if (x.fem){ linje("I PLUS ÅR EFTER ÅR", 105, 50, farve, 800); linje(r.navn, 172, 44, "#fff", 700); linje("Overskud", 262, 78, "#fff", 800); linje("fem år i træk", 344, 78, "#fff", 800); linje(`Regnskaberne ${x.aar}`, 396, 32, "#E6E1D6", 500); }
  else { linje(`${x.titel} ${r.periode_slut.slice(0, 4)}`, 105, 50, farve, 800); linje(r.navn, 172, 44, "#fff", 700); linje(x.stort, 262, 78, "#fff", 800);
  linje(branche, 322, 38, "#E6E1D6", 600); linje(`Målt på ${x.m === "res" ? "årets resultat" : "egenkapital"} blandt ${fmt(x.n)} virksomheder`, 372, 32, "#E6E1D6", 500); }
  linje("regnskabskompasset.dk", 452, 38, "#D8C3A0", 800);
  return new Promise((ok, nej) => c.toBlob(b => b ? ok(b) : nej(Error("billede")), "image/png"));
}
function visMaerke(r, b, maerker){
  const M = $("maerke"), side = `https://regnskabskompasset.dk/${r.ansatte > 0 ? "virksomhed/" : "#"}${r.cvr_nummer}`;
  M.innerHTML = `<h3>Vis det frem</h3><p>Er det din virksomhed? Så hent mærket, og sæt det på hjemmesiden, i mailen eller på Facebook.</p>
    ${maerker.length > 1 ? `<label>Vælg mærke<select id="mvalg">${maerker.map((x, i) => `<option value="${i}">${esc(x.stort)}, ${x.fem ? x.aar : x.m === "res" ? "årets resultat" : "egenkapital"}</option>`).join("")}</select></label>` : ""}
    <img id="mbillede" width="1200" height="520" alt="">
    <div class="knapper"><a class="btn" id="mhent">Hent billedet</a><button class="ghost" type="button" id="mlink">Kopiér link</button></div>
    <p class="note">Sæt linket på billedet. Så kan dine kunder trykke på det og se tallene.</p>
    <p class="note">Mærkerne er regnet ud fra de regnskaber, vi har. En placering kan ændre sig, når der kommer nye regnskaber. Mærket er ikke en kreditvurdering og siger ikke noget om kvaliteten af arbejdet.</p>`;
  const tegn = async i => {
    const x = maerker[i], blob = await maerkeBillede(r, b[0] === "alle" ? "På tværs af brancher" : b[1], x), url = URL.createObjectURL(blob), a = $("mhent"), img = $("mbillede");
    if (!img) return;
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = url; img.alt = x.fem ? `${x.stort}, ${x.aar}` : `${x.titel} ${r.periode_slut.slice(0, 4)}: ${x.stort}`;
    a.href = url; a.download = `maerke-${r.cvr_nummer}.png`;
    a.onclick = async e => {   // på telefon kan billedet gemmes i Fotos fra delemenuen
      const fil = new File([blob], a.download, {type:"image/png"});
      if (!matchMedia("(pointer:coarse)").matches || !navigator.canShare?.({files:[fil]})) return;
      e.preventDefault(); try { await navigator.share({files:[fil]}); } catch {}
    };
  };
  tegn(0); if ($("mvalg")) $("mvalg").onchange = e => tegn(+e.target.value);
  $("mlink").onclick = async () => { try { await navigator.clipboard.writeText(side); $("mlink").textContent = "Linket er kopieret"; } catch { $("mlink").textContent = side; } };
}
async function pladsBillede(navn, branche, sted, top, hvad){   // kvadratisk billede til fx Facebook og LinkedIn
  const c = document.createElement("canvas"); c.width = c.height = 1080;
  const x = c.getContext("2d"), f = x.createLinearGradient(0, 0, 1080, 1080);
  f.addColorStop(0, "#101F35"); f.addColorStop(1, "#26365C"); x.fillStyle = f; x.fillRect(0, 0, 1080, 1080);
  x.textAlign = "center";
  const font = (px, fed) => x.font = `${fed ? 800 : 500} ${px}px Inter, system-ui, sans-serif`;
  const linje = (t, y, px, farve, fed) => { font(px, fed); while (px > 26 && x.measureText(t).width > 940) font(--px, fed); x.fillStyle = farve; x.fillText(t, 540, y); };
  const ord = navn.split(" "), l = [""]; font(66, true);
  for (const o of ord){ const n = (l.at(-1) + " " + o).trim(); if (l.length < 2 && l.at(-1) && x.measureText(n).width > 940) l.push(o); else l[l.length - 1] = n; }
  l.forEach((t, i) => linje(t, (l.length > 1 ? 190 : 230) + i * 80, 66, "#fff", true));
  linje("er", 370, 44, "#E6E1D6"); linje(`Nr. ${fmt(top.nr)}`, 590, 220, "#D8C3A0", true); linje(`af ${fmt(top.n)} ${sted}`, 690, 60, "#fff", true);
  linje(branche, 775, 44, "#E6E1D6"); linje(`Målt på ${hvad}`, 835, 40, "#E6E1D6");
  linje("Hvilket nummer er din virksomhed?", 960, 42, "#fff"); linje("regnskabskompasset.dk", 1020, 44, "#D8C3A0", true);
  return new Promise((ok, nej) => c.toBlob(b => b ? ok(b) : nej(Error("billede")), "image/png"));
}
async function branchen(r, her){   // hvor stort er selskabet i sin branche
  if (r.brutto == null) return;
  const b = {branchekode:"eq."+r.branchekode};
  try{
    const [n, over, nv] = await Promise.all([
      antal(Q({...b, select:"cvr_nummer", brutto:"not.is.null"}), null),
      antal(Q({...b, select:"cvr_nummer", brutto:"gt."+r.brutto}), null),
      antal(Q({...b, select:"cvr_nummer", vaekst:"not.is.null"}), null)
    ]);
    if (n < 5) return;
    const midt = (felt, antal) => antal ? hent({...b, select:felt, [felt]:"not.is.null", order:felt+".desc.nullslast", offset:Math.floor(antal/2), limit:1}) : [];
    const [mb, mv] = await Promise.all([midt("brutto", n), midt("vaekst", nv)]);
    if (!her()) return;
    $("bran").innerHTML = `<h3>I branchen</h3><div class="boks">
      <p>Nummer <b>${fmt(over + 1)}</b> af ${fmt(n)} målt på bruttofortjeneste.</p>
      <p>Det midterste selskab i branchen har ${esc(kr(mb[0]?.brutto))} i bruttofortjeneste${mv[0] ? ` og ${esc(pct(mv[0].vaekst))} i vækst i bruttofortjeneste` : ""}.</p></div>
      <p class="note">Kun selskaber med regnskab hos os er talt med.</p>`;
  }catch{}
}

async function lignende(r, her){   // samme branche og kommune, tættest på i størrelse
  if (!r.kommune) return;
  const b = {select:"cvr_nummer,navn,brutto,reklamebeskyttet", branchekode:"eq."+r.branchekode, kommune:`eq.${r.kommune}`};
  try{
    let x;
    if (r.brutto == null) x = await hent({...b, cvr_nummer:"neq."+r.cvr_nummer, order:"brutto.desc.nullslast,cvr_nummer", limit:6});
    else {
      const [op, ned] = await Promise.all([
        hent({...b, cvr_nummer:"neq."+r.cvr_nummer, brutto:"gte."+r.brutto, order:"brutto.asc,cvr_nummer", limit:3}),
        hent({...b, cvr_nummer:"neq."+r.cvr_nummer, brutto:"lt."+r.brutto, order:"brutto.desc,cvr_nummer", limit:3})
      ]);
      x = [...op.reverse(), ...ned];
    }
    if (her() && x.length) $("lign").innerHTML = `<h3>Lignende selskaber i kommunen</h3><div class="boks"><ul class="lign">${x.map(lignLi).join("")}</ul></div><p class="note">Samme branche og kommune. Beløbet er bruttofortjeneste.</p>`;
    if (her() && r.periode_slut && (r.brutto > 0 || r.ansatte > 0)) $("lign").insertAdjacentHTML("beforeend", `<p><a class="btn ghost" href="#lignende/${esc(r.cvr_nummer)}">Find lignende i hele landet</a></p>`);
  }catch{}
}

let frisk = null;   // det selskab på listen, som får fokus igen, når man kommer tilbage
function fokusIgen(id){ const c = frisk; frisk = null; const nu = document.activeElement; if (c && (!nu || nu === document.body || $("firma").contains(nu))) $(id).querySelector(`a[href="#${c}"]`)?.focus({preventScroll:true}); }
let sidstVist = null;   // den side, man kom fra
let listeHentet = false, listeTop = 0, topTop = 0, fra = "#", nedTil = false;   // nedTil: gå direkte til resultaterne på telefon
const FANE = /^#(?:raadgiver|watchlist)(?:\/(nyt|virksomheder|muligheder|opfoelgning|soegninger|konto))?$/;
// Søgesiden starter i ens egen kommune, når vi kender den, og der ikke er valgt noget. Retter man selv feltet, blander vi os ikke
let stedAuto = "", stedHjem = "";
async function fyldSted(){
  const h = hjemO(), f = readForm(); if ($("sted").value === stedAuto) f.sted = "";
  if (h === "dk" || kunNye || kravDele(f).length) return;
  await topKlar.catch(() => {}); if (!OMR[h] || $("q").value) return;
  stedHjem = h; $("sted").value = stedAuto = OMR[h].replace(/ Kommune$/, "");
}
let hopTil = "";   // den del af forsiden, man har valgt i menuen
function vis(){   // skifter mellem fanerne og et selskab, så tilbage-knappen virker
  const h = decodeURIComponent(location.hash), cvr = /^#\d{8}$/.test(h) ? h.slice(1) : null;
  const side = cvr ? "firma" : h === "#soeg" ? "soeg" : /^#mod(\/\d{8}){0,5}$/.test(h) ? "mod" : /^#koncern\/\d{8}$/.test(h) ? "koncern" : FANE.test(h) ? "raadgiver" : h === "#menu" ? "menu" : h === "#om-watchlist" ? "omwatch" : h === "#daekning" ? "daekning" : h === "#marketing" ? "marketing" : BRANCHE.test(h) ? "brside" : PULS.test(h) ? "puside" : MOEDE.test(h) ? "moede" : LIGNENDE.test(h) ? "lignside" : /^#afmeld-[0-9a-f-]{36}$/.test(h) ? "afmeld" : "forside";
  $("firma").hidden = !cvr; $("oversigt").hidden = $("f").hidden = side !== "soeg";
  $("forside").hidden = side !== "forside"; $("mod").hidden = side !== "mod"; $("koncern").hidden = side !== "koncern"; if (side !== "koncern") rydKoncern(); $("menu").hidden = side !== "menu"; $("omwatch").hidden = side !== "omwatch"; $("daekning").hidden = side !== "daekning"; $("marketing").hidden = side !== "marketing"; if (side !== "marketing") $("marketing").innerHTML = ""; $("brside").hidden = side !== "brside"; $("puside").hidden = side !== "puside"; $("moede").hidden = side !== "moede"; if (side !== "moede") $("moede").innerHTML = ""; $("lignside").hidden = side !== "lignside"; if (side !== "lignside"){ liNr++; $("lignside").innerHTML = ""; } $("raadgiver").hidden = side !== "raadgiver"; $("afmeld").hidden = side !== "afmeld";
  if (side === "afmeld") return;
  for (const a of document.querySelectorAll(".faner a")) if (a.dataset.side === side) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  const fane = side === "raadgiver" ? login() ? h.match(FANE)[1] || "nyt" : "konto" : null;
  if (!fane) wKlar = null; else $(login() ? "navW" : "navK").setAttribute("aria-current", "page");
  if (side === "forside"){ kunTop = /^#lister\b/.test(h); $("forside").classList.toggle("kuntop", kunTop); }
  const bl = cvr && (nyListe?.l.includes(Number(cvr)) ? nyListe : bladring(cvr)), punkt = cvr ? {top:"lister", nye:"forside", soeg:"soeg"}[bl?.k] : side === "forside" && kunTop ? "lister" : side === "soeg" || side === "forside" ? side : fane && fane !== "konto" ? "watchlist" : "menu";
  for (const a of $("bund").children) if (a.dataset.b === punkt) a.setAttribute("aria-current", cvr || punkt === "menu" && side !== "menu" ? "true" : "page"); else a.removeAttribute("aria-current");
  if (cvr){
    if (nySti?.sti.at(-1).c === Number(cvr)) history.replaceState(nySti, "");
    else if (nyListe?.l.includes(Number(cvr))) history.replaceState({bl:nyListe}, "");
    // Peger historikken et andet sted hen, fordi man har bladret på listen imens, viser vi det led, man bad om
    if (stiMaal && stiMaal.sti.at(-1).c !== Number(cvr)){ const m = stiMaal; stiMaal = null; history.replaceState(m, "", "#" + m.sti.at(-1).c); return vis(); }
    nySti = nyListe = stiMaal = null; frisk = sti(cvr)?.[0].c || Number(cvr); sidstVist = h; visFirma(cvr); scrollTo(0, 0); return;
  }
  nySti = nyListe = stiMaal = null; fNr++;
  fra = location.hash || "#";
  document.title = TITEL;
  if (side === "soeg"){
    listerKlar();
    const klar = hentPaaListe();
    if ($("gemte").checked){ listeHentet = true; klar.then(() => load(true)); }
    else if (!listeHentet || stedAuto && $("sted").value === stedAuto && stedHjem !== hjemO()){ listeHentet = true; fyldSted().then(() => load(true)); }
    scrollTo(0, listeTop); if (nedTil) tilListen(); nedTil = false; fokusIgen("rows");
  } else if (side === "menu") scrollTo(0, 0);
  else if (side === "omwatch"){ $("navW").setAttribute("aria-current", "page"); visOmWatch(); scrollTo(0, 0); }
  else if (side === "daekning"){ visDaekning(); scrollTo(0, 0); }
  else if (side === "marketing"){ visMarketing(); scrollTo(0, 0); }
  else if (side === "brside"){ const igen = brHer; visBranche(h.match(BRANCHE)[1]); if (!igen) scrollTo(0, 0); }
  else if (side === "puside"){ visPuls(h.match(PULS)[1]); scrollTo(0, 0); }
  else if (side === "moede"){ visMoede(h.match(MOEDE)[1]); scrollTo(0, 0); }
  else if (side === "lignside"){ visLignende(h.match(LIGNENDE)[1]); scrollTo(0, 0); }
  else if (side === "koncern"){ visKoncern(h.split("/")[1]); scrollTo(0, 0); }
  else if (side === "mod"){ visMod(h.split("/").slice(1)); scrollTo(0, 0); }
  else if (side === "forside"){ laesTop(h); const hop = h === "#top"; visTop().then(() => { if (hopTil){ const x = hopTil; hopTil = ""; hopHen(x); } else if (topTop){ scrollTo(0, topTop); topTop = 0; } else if (hop) tilTop(); fokusIgen("forside"); }); scrollTo(0, 0); }
  else {
    if (!login()){ huskRetur(sidstVist); const r = retur(); $("retur").hidden = !r; if (r) $("retur").querySelector("a").href = r.h; }
    visFane(fane); if (!login() || wKlar !== login().mail){ wKlar = login()?.mail; visMine(); } scrollTo(0, 0);
  }
  if (side !== "raadgiver") sidstVist = location.hash;
}

