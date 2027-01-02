const PROCESTXT = {konkurs:"En kurator har overtaget virksomheden.", tvang:"Myndighederne er ved at lukke virksomheden.", likvidation:"Ejerne har selv valgt at lukke virksomheden.", rekonstruktion:"Virksomheden prøver at komme gennem en økonomisk krise.", genaabnet:"Virksomheden var lukket, men er taget op igen."};
/* ---------- Selskabets egen side: #CVR-nummer ---------- */
const GEMT = "dealradar_gemte";   // gemmes kun i brugerens egen browser
function gemte(){ try { return JSON.parse(localStorage.getItem(GEMT) || "[]").filter(Number.isInteger); } catch { return []; } }
function skiftGemt(cvr){
  const g = gemte(), n = g.includes(cvr) ? g.filter(x => x !== cvr) : [...g, cvr];
  try { localStorage.setItem(GEMT, JSON.stringify(n)); } catch {}
}
const kr = t => {   // t er i 1.000 kr.
  if (t == null) return "Ikke oplyst";
  return fmt(Math.round(t) || 0) + " t.DKK";   // overalt på siden, også i Excel
};
const RUND = "En ændring er regnet på hele kroner og rundet af bagefter. Derfor kan den være 1 fra det, du selv får, når du trækker tallene fra hinanden.";
const pct = v => v == null ? "Ikke oplyst" : `${v > 0 ? "+" : ""}${fmt(v)} %`;
const Q = o => new URLSearchParams(o);
const hent = async (o, kilde) => (await igen(() => api(Q(o), {}, kilde, null))).json();
const lignLi = r => `<li><span><a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "Ukendt")}</a>${r.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}</span><span class="n">${esc(kr(r.brutto))}</span></li>`;

// Regnskabet i almindelige ord. Kun fakta fra tallene, ingen vurdering.
// Banker, realkredit og sparekasser. Deres regnskab har hverken bruttofortjeneste eller omsætning
// Forsikring og pension er som banker her: det meste af værdierne er kundernes penge, så soliditet og omsætning kan ikke sammenlignes med andre
const erForsikring = r => /^65/.test(r.branchekode || ""), erBank = r => /^(6419|6492[12])0+$/.test(r.branchekode || "") || erForsikring(r);
function kortFortalt(r, g, soli, likv){
  if (r.tjek_tal || r.resultat == null) return "";
  const kilder = [], K = (navn, art, tekst) => kilder.push([navn, art, tekst]), aar = r.periode_slut ? `regnskab til ${dato(r.periode_slut)}` : "nyeste regnskab", bal = r.balance ?? g.balance;   // hver linje kan føres til en post og et år
  const u = [], nu = r.resultat, f = resultatFoer(r, g), ord = v => v < 0 ? "underskud" : "overskud";
  let t = nu === 0 ? "Virksomheden gik i nul." : `Virksomheden fik et ${ord(nu)} på <b>${esc(kr(Math.abs(nu)))}</b> efter skat.`;
  if (f != null){
    if (f > 0 && nu > 0){ const p = Math.round(100 * (nu - f) / f); t += Math.abs(p) < 1 ? " Det er næsten det samme som året før." : p > 900 ? ` Året før var det ${esc(kr(f))}` : ` Det er ${fmt(Math.abs(p))} % ${p > 0 ? "mere" : "mindre"} end året før.`; }
    else if (f) t += ` Året før var det et ${ord(f)} på ${esc(kr(Math.abs(f)))}`;
  }
  u.push(t);
  K("Årets resultat", "Fra regnskabet", `${kr(nu)}. Posten “Årets resultat”, ${aar}`);
  if (f) K("Året før", "Fra regnskabet", `${kr(f)}. Samme post og samme regnskab, kolonnen for året før`);
  if (f > 0 && nu > 0) K("Ændring i resultatet", "Beregnet", `(${kr(nu)} − ${kr(f)}) delt med ${kr(f)}`);
  const v = r.brutto > 0 && !erBank(r) ? r.vaekst : null;
  if (v != null) u.push(`Bruttofortjenesten ${v ? `${v > 0 ? "steg" : "faldt"} med ${fmt(Math.abs(v))} % til` : "var næsten den samme som året før,"} <b>${esc(kr(r.brutto))}</b>`);
  if (v != null){ K("Bruttofortjeneste", "Fra regnskabet", `${kr(r.brutto)}. Posten “Bruttofortjeneste”, ${aar}`); K("Ændring i bruttofortjenesten", "Beregnet", r.brutto_forrige > 0 ? `(${kr(r.brutto)} − ${kr(r.brutto_forrige)}) delt med ${kr(r.brutto_forrige)}` : "I forhold til året før i samme regnskab"); }
  if (soli != null) u.push(soli < 0 ? "Virksomheden skylder mere, end den ejer. Egenkapitalen er altså negativ." : soli >= 99.5 && soli <= 100 ? "Næsten alt er virksomhedens eget. Den har stort set ingen gæld." : soli <= 100 ? `<b>${fmt(Math.round(soli))} %</b> af værdierne er virksomhedens egne. ${erBank(r) ? erForsikring(r) ? "Resten er mest penge, der er sat af til kunderne. Sådan er det hos forsikring og pension, så tallet kan ikke sammenlignes med andre brancher." : "Resten er mest kundernes penge og lån. Sådan er det hos banker, så tallet kan ikke sammenlignes med andre brancher." : "Resten er lån og anden gæld."}` : "");
  if (soli != null && soli <= 100) K("Virksomhedens egen andel", "Beregnet", `Soliditetsgrad: egenkapital ${kr(r.egenkapital)} delt med aktiver i alt ${kr(bal)}, ${aar}`);
  if (likv > 0 && likv <= 1000) K("Det, der snart skal betales", "Beregnet", `Likviditetsgrad: omsætningsaktiver delt med kortfristet gæld, ${aar}`);
  if (r.ansatte > 0) K("Ansatte", "Fra CVR eller regnskabet", "Vi bruger tallet fra CVR. Mangler det, bruger vi tallet i det nyeste regnskab");
  if (likv > 0 && likv <= 1000) u.push(`Penge, varer og beløb, den har til gode, svarer til <b>${fmt(Math.round(likv))} %</b> af det, der snart skal betales.`);
  if (r.ansatte > 0) u.push(r.klasse === "IFRS" ? `Selve selskabet har <b>${fmt(r.ansatte)}</b> ansat${r.ansatte == 1 ? "" : "te"}. Datterselskaberne er ikke talt med.` : `Den har <b>${fmt(r.ansatte)}</b> ansat${r.ansatte == 1 ? "" : "te"}.`);
  return `<h3>Kort fortalt</h3><div class="boks fortalt"><ul>${u.filter(Boolean).map(x => `<li>${x}</li>`).join("")}</ul>${v != null ? '<details><summary>Hvad er forskellen på resultat og bruttofortjeneste?</summary><p class="note"><b>Bruttofortjenesten</b> er det, der er tilbage af salget, når varer og andre udgifter ude af huset er betalt. Løn er ikke trukket fra endnu. <b>Årets resultat</b> er det, der er tilbage, når alt er betalt, også løn, renter og skat. Derfor kan de to vokse forskelligt.</p></details>' : ""}<details id="kfKilder"><summary>Hvor kommer tallene fra?</summary><ul class="kfk">${kilder.map(([a, b, c]) => `<li><b>${a}</b> <span class="kmrk">${b}</span><br>${esc(c)}</li>`).join("")}</ul><p class="note">${r.klasse === "IFRS" ? "Beløbene dækker hele koncernen. " : ""}${val(r) ? "Beløbene er regnet om til kroner. " : ""}Teksten bliver skrevet efter faste regler. Den er ikke en vurdering eller en kreditvurdering. Kilde: Erhvervsstyrelsen.</p></details></div>`;
}
// Har formen slet ikke et offentligt regnskab, er der intet at hente
const intetOffentligt = r => !!UDEN_PLIGT[r.form] && r.form !== "Interessentskab" && r.form !== "Kommanditselskab";
// Regnskabet er hentet direkte hos Erhvervsstyrelsen. Er det nyere end tallene på siden, siger vi det
function visLive(d){
  const nyt = Object.values(d.saet)[0]?.aar?.[0]?.slut || "", dok = d.dok[0]?.slut || "", kendt = $("helregn")?.dataset.slut || "";
  if (!kendt && (nyt || dok)){
    $("ingenTal").textContent = nyt ? "Tallene herunder er hentet direkte i årsrapporten hos Erhvervsstyrelsen." : "Tallene i årsrapporten kan vi ikke læse, men du kan åbne den herunder.";
    const h = $("hvorfor"); h.dataset.live = 1;
    h.innerHTML = `<p><b>${nyt ? `Regnskabet til ${esc(dato(nyt))} er her` : "Årsrapporten kan åbnes"}</b></p><p>${nyt ? "Du kan se alle tal nu. De kommer også på Overblik efter en af de næste opdateringer." : "Vi kan ikke læse tallene i den, men du kan åbne selve rapporten."}</p><button type="button" class="btn" id="tilLive">${nyt ? "Se hele regnskabet" : "Se årsrapporten"}</button>`;
    $("tilLive").onclick = () => { visPf("regnskab"); $("regnH").focus({preventScroll:true}); $("regnH").scrollIntoView({block:"start"}); };
  } else if (kendt && nyt > kendt){
    $("gammelt")?.remove(); $("regnH").insertAdjacentHTML("afterend", `<p class="note" id="nyere" role="note"><b>Der er kommet et nyere regnskab, til ${esc(dato(nyt))}.</b> Det står under "Hele regnskabet". Resten af siden følger med efter en af de næste opdateringer.</p>`);
  } else if (nyt && dok > nyt){
    $("gammelt")?.remove(); $("regnH").insertAdjacentHTML("afterend", `<p class="note" id="nyere" role="note"><b>Der er en nyere årsrapport, til ${esc(dato(dok))}.</b> Vi kan ikke læse tallene i den. Du kan åbne den under "Årsrapporter". Tallene her er til og med ${esc(dato(nyt))}.</p>`);
  }
  if (d.gemtSiden) $("regnH").insertAdjacentHTML("afterend", `<p class="note" id="gemtSiden" role="note"><b>Vi kunne ikke få kontakt til Erhvervsstyrelsen lige nu.</b> Du ser regnskabet, som vi hentede det ${esc(dato(d.gemtSiden.slice(0, 10)))}. Der kan være kommet et nyere.</p>`);
}
// Hvorfor mangler tallene? Databasen svarer for ét selskab ad gangen
async function visHvorfor(r, her){
  if (UDEN_PLIGT[r.form]){ $("hvorfor").innerHTML = `<p><b>Intet offentligt regnskab</b></p><p>${UDEN_PLIGT[r.form]}</p>`; if (intetOffentligt(r)) return; }
  const vis = (h, t) => { if (her() && $("hvorfor") && !$("hvorfor").dataset.live) $("hvorfor").innerHTML = `<p><b>${h}</b></p><p>${t}</p>`; };
  try{
    const x = await fetch(`${SUPABASE_URL}/rest/v1/rpc/regnskab_status?cvr=${r.cvr_nummer}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(12000)});
    if (x.status === 404){ vis("Vi har ikke fundet et regnskab", "Det betyder ikke, at selskabet mangler et."); return; }   // før 06_regnskab_status.sql er kørt
    if (!x.ok) throw 0;
    const s = await x.json(), aar = s.periode_slut ? ` for året, der sluttede ${esc(dato(s.periode_slut))}` : "", kom = `Selskabet offentliggjorde en rapport ${esc(dato(s.offentliggjort))}${aar}.`;
    if (s.status === "venter") vis("Rapport fundet. Tallene er på vej", `${kom} Vi prøver at læse tallene ved en af de næste opdateringer.`);
    else if (s.status === "uden_tal") vis("Rapport fundet, tal mangler", `${kom} Vi kan ikke læse tallene i den.`);
    else if (s.status === "henter") vis("Vi henter stadig", `Vi henter regnskaber bagud i tid${s.daekket_fra ? ` og er nået til ${esc(dato(s.daekket_fra))}` : ""}. Er regnskabet ældre, er det måske ikke med endnu.`);
    else if (s.status === "intet") vis("Vi har ikke fundet et regnskab", `Vi har ledt i regnskaber offentliggjort siden ${esc(dato(s.daekket_fra))}. Der kan godt være et ældre. Nye selskaber og nogle selskabsformer har ikke et offentligt regnskab.`);
    else throw 0;
  }catch{
    vis("Opslaget fejlede", 'Vi ved ikke lige nu, hvorfor tallene mangler. <button class="link" type="button" id="igen">Prøv igen</button>');
    if (her() && $("igen")) $("igen").onclick = () => visHvorfor(r, her);
  }
}
let fNr = 0, branSyn = null;
const bevarFokus = f => { const d = document.activeElement?.closest?.("#bladr button")?.dataset.d; f(); if (d) $("bladr")?.querySelector(`[data-d="${d}"]`)?.focus({preventScroll:true}); };
// Faner på virksomhedens side. Bladrer man til den næste på listen, bliver man på samme fane
const PFANER = [["overblik", "Overblik", '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>'], ["regnskab", "Regnskab", '<path d="M5 3h10l4 4v14H5zM9 12h6M9 16h6M9 8h3"/>'],
  ["ejere", "Ejere<span> og ledelse</span>", '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M19 21c0-3-1-5-3-6"/>'], ["noter", "Noter", '<path d="M4 20h4L19 9l-4-4L4 16z"/>']];
let pFane = "overblik";
function visPf(k, fokus){
  pFane = k; if (k === "regnskab") hentRegnskab();
  for (const [x] of PFANER){ const b = $("pf-" + x), v = x === k; if (!b) return; b.setAttribute("aria-selected", v); b.tabIndex = v ? 0 : -1; $("pp-" + x).hidden = !v; if (v){ if (fokus) b.focus({preventScroll:true}); } }
}
// Hvor meget af værdierne ejer virksomheden selv? Kun når tallet kan tegnes som en del af 100
function ringHtml(r, soli){
  if (soli == null || soli < 0 || soli > 100 || r.tjek_tal || erBank(r)) return "";
  const O = 2 * Math.PI * 42, d = O * soli / 100;
  return `<figure class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle class="n" cx="50" cy="50" r="42" style="--o:${O.toFixed(1)}" stroke-dasharray="${d.toFixed(1)} ${(O - d).toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="57" text-anchor="middle">${Math.round(soli)}</text></svg><figcaption><b>${Math.round(soli)} %</b> af værdierne ejer virksomheden selv. Resten er lån og anden gæld.</figcaption></figure>`;
}
$("firma").addEventListener("click", e => { const k = e.target.closest("[data-pf]")?.dataset.pf; if (k) visPf(k); });
$("firma").addEventListener("keydown", e => {
  if (!e.target.dataset?.pf || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation(); const i = PFANER.findIndex(x => x[0] === pFane); visPf(PFANER[(i + (e.key === "ArrowRight" ? 1 : PFANER.length - 1)) % PFANER.length][0], true);
});
async function visFirma(cvr, skift = false){
  const F = $("fi"), nr = ++fNr, her = () => nr === fNr && location.hash === "#" + cvr, bl = bladring(cvr), vej = sti(cvr);
  const top = vej ? stiHtml(vej) + bladrHtml(bl, cvr) : `<div class="ptop"><a class="tilbage" href="${esc(fra)}">← ${bl ? `<span class="kunmob">Til listen</span><span class="kunpc2">${esc(bl.t)}</span>` : "Tilbage"}</a>${bladrHtml(bl, cvr)}</div>`;
  // Bladreknapperne bliver på samme sted på skærmen, og fokus bliver på den samme knap
  const saet = html => {
    const y = skift && $("bladr")?.getBoundingClientRect().top;
    bevarFokus(() => { F.innerHTML = html; F.removeAttribute("aria-busy"); });
    if (skift && $("bladr")) scrollBy({top:$("bladr").getBoundingClientRect().top - y, behavior:"instant"});
  };
  visListe(bl, cvr);
  if (skift && $("bladr")){ F.setAttribute("aria-busy", "true"); bevarFokus(() => $("bladr").outerHTML = bladrHtml(bl, cvr, "Henter…")); }
  else F.innerHTML = top + '<p class="kunlyd" role="status">Henter…</p><div class="skitse" aria-hidden="true"><i style="width:min(80%,380px);height:32px"></i><i style="width:60%;height:18px"></i><i style="height:320px"></i><i style="height:180px"></i></div>';
  let r, link, g = {}, likv, hist;
  hentTop("koncern").catch(() => {});   // startes sammen med resten, så siden ikke skal vente på den bagefter
  try{
    const [a, b, l, h5] = await Promise.all([
      hent({select:"*", cvr_nummer:"eq."+cvr}),
      hent({select:"*", cvr_nummer:"eq."+cvr}, "radar").catch(() => []),
      hent({select:"*", cvr_nummer:"eq."+cvr}, "radar_likviditet").catch(() => []),
      hent({select:"valuta,aar", cvr:"eq."+cvr}, "regnskab_historik").catch(() => [])
    ]);
    r = a[0]; hist = h5[0]; g = b[0] || {}; link = g.link; likv = l.find(x => x.periode_slut === g.periode_slut)?.likviditetsgrad;
    if (r && erBank(r) && r.balance != null && g.balance == null){ r.fraRapport = true; g = {periode_slut:r.periode_slut, resultat:r.resultat, egenkapital:r.egenkapital, balance:r.balance}; }
  }catch(e){
    if (!her()) return;
    saet(top + '<div class="err" role="alert">Selskabet kunne ikke hentes.</div><p><button class="btn" type="button" id="igenF">Prøv igen</button></p>');
    $("igenF").onclick = () => visFirma(cvr, skift); return;
  }
  if (!her()) return;
  if (!r){   // lukket, helt ny eller en form, vi ikke har på listerne: slå den op i CVR
    try { r = await hentFirma(cvr); } catch(e){
      if (!her()) return;
      saet(top + `<h2>${e === 404 ? "Ikke fundet" : "CVR svarer ikke lige nu"}</h2><p>${e === 404 ? `Vi kan ikke finde CVR ${esc(cvr)}. Tjek nummeret, og prøv igen.` : "Det er en fejl hos os eller CVR og siger ikke noget om virksomheden."}</p>${e === 404 ? "" : '<p><button class="btn" type="button" id="igenF">Prøv igen</button></p>'}`);
      if ($("igenF")) $("igenF").onclick = () => visFirma(cvr, skift); return;
    }
    if (!her()) return;
  }
  const konLoefte = hentTop("koncern").then(k => { konc = k[r.cvr_nummer] || null; }).catch(() => { konc = null; });
  const pladsLoefte = konLoefte.then(() => hentPlads(r, bl)).catch(() => null), pl = await Promise.race([pladsLoefte, new Promise(j => setTimeout(j, 150, "senere"))]);
  if (!her()) return;
  document.title = `${r.navn || "Ukendt"} · Regnskabskompasset`;
  const t = (navn, v, k = "") => `<div><small>${navn}</small><b class="${k}">${esc(v)}</b></div>`;
  const skjult = r.tjek_tal || val(r), kb = v => v == null && skjult && !omregnet(r) ? "Skjult" : kr(v);
  // Nøgletal i procent. Skjules, når tallene ser forkerte ud
  const andel = (a, b) => a == null || !(b > 0) ? null : 100 * a / b;
  const grad = v => r.tjek_tal ? "Skjult" : v == null ? "Ikke oplyst" : v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %";
  const soli = andel(g.egenkapital, g.balance), over = andel(g.ebit, g.omsaetning);
  const fv = v => v == null ? "" : v < 0 ? "neg" : "pos";
  const sted = [r.postnr, r.bynavn].filter(Boolean).join(" ");
  const gemTekst = () => gemte().includes(r.cvr_nummer) ? "★ Gemt" : "☆ Gem";
  const aar = (r.periode_slut || "").slice(0, 4), foer = r.tjek_tal || r.resultat == null ? null : resultatFoer(r, g), forskudt = aar && !r.periode_slut.endsWith("-12-31");
  const aend = foer == null ? null : foer > 0 && r.resultat > 0 ? Math.round(100 * (r.resultat - foer) / foer) : null;
  const pille = !aar || r.resultat == null ? "" : aend != null && aend <= 900 ? `<span class="pille ${aend > 0 ? "op" : aend < 0 ? "ned" : ""}">${pct(aend)} siden året før</span>` : `<span class="pille">Året før: ${esc(foer == null ? "Ikke oplyst" : kr(foer))}</span>`;
  const off = r.periode_slut ? (g.periode_slut === r.periode_slut && g.offentliggjort || r.offentliggjort || "").slice(0, 10) : "";
  const rapport = /^https?:\/\//.test(link || "") ? `<a href="${esc(link)}" target="_blank" rel="noopener">Åbn årsrapport</a>` : "";
  saet(`${top}<div>
    <div class="phoved"><div><h2>${esc(r.navn || "Ukendt")}</h2>
    <p class="fakta">CVR ${esc(r.cvr_nummer)}${sted ? " · " + esc(sted) : ""} · ${esc(r.branche || "Branche ikke oplyst")}${off ? `<br>Offentliggjort ${esc(new Date(off + "T12:00").toLocaleDateString("da-DK", {day:"numeric", month:"long", year:"numeric"}))}` : ""}${r.bank?.length ? `<br>Bank ifølge årsrapporten ${esc((r.bank_slut || "").slice(0, 4))}: <b>${esc(r.bank.join(" og "))}</b>` : ""}</p>
    ${PROCES[r.proces] && !r.lukket ? `<div class="advar" role="note"><b>${PROCES[r.proces]}${r.proces_siden ? " siden " + esc(new Date(r.proces_siden + "T12:00").toLocaleDateString("da-DK", {day:"numeric", month:"long", year:"numeric"})) : ""}</b><span>${PROCESTXT[r.proces]}${r.periode_slut && r.proces_siden && r.periode_slut < r.proces_siden ? " Tallene herunder er fra før." : ""} Kilde: CVR.</span></div>` : ""}
    ${r.lukket ? `<p><span class="rb tt">Lukket</span> ${esc(r.status || "Ophørt")} ${esc(dato(r.lukket))}. Oplysningerne er de sidste, CVR har.</p>` : ""}
    ${/^(Enkeltmands|Personligt ejet)/.test(r.form || "") ? '<p><span class="rb ro">Ejet af én person</span> Ejeren hæfter selv for virksomhedens gæld.</p>' : ""}
    ${r.reklamebeskyttet ? '<p><span class="rb ro">Reklamebeskyttet</span> Virksomheden har i CVR sagt nej tak til reklame.</p>' : ""}
    ${r.tjek_tal ? '<p><span class="rb tt">Tjek tal</span> Beløbene i regnskabet ser forkerte ud og er skjult. Åbn regnskabet, og se selv efter.</p>' : ""}
    ${val(r) ? `<p>${valMaerke(r)} ${omregnet(r) ? `Regnskabet er i ${esc(valTekst(val(r)))}. Vi har regnet beløbene om til kroner, så de er cirkatal.` : "Beløbene er ikke i kroner og er derfor skjult. Åbn regnskabet for at se dem."}</p>` : ""}
    ${r.klasse === "IFRS" ? '<p><span class="rb ro">Hele koncernen</span> Tallene dækker virksomheden og alle dens datterselskaber.</p>' : ""}
    </div><div class="phand">
      <details class="del"><summary>Del</summary><div><button type="button" id="del">Del eller kopiér link</button><button type="button" id="delplads" hidden>Del placeringen</button><button type="button" id="hentmaerke" hidden>Hent mærke</button></div></details>
      <button class="btn" type="button" id="gem" ${login() ? "disabled" : ""}>${login() ? "☆ Føj til watchlist" : gemTekst()}</button>
      ${login() ? "" : '<p class="note">Gemmes kun i denne browser.</p>'}
    </div></div></div>
    <div id="maerke" hidden></div>
    <div class="pfaner" id="pFaner" role="tablist" aria-label="Oplysninger om virksomheden">${PFANER.map(([k, t, i]) => `<button type="button" role="tab" id="pf-${k}" data-pf="${k}" aria-controls="pp-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg><b>${k === "noter" && !login() ? "Følg" : t}</b></button>`).join("")}</div>
    <div id="pp-overblik" role="tabpanel" aria-labelledby="pf-overblik">
    <div class="overblik" id="ovs"><section><h3>Årets resultat${aar ? ` · ${forskudt ? "regnskab til " + esc(dato(r.periode_slut)) : aar}` : ""}</h3>
      <div class="stort"><b class="${r.resultat < 0 ? "neg" : ""}">${esc(aar ? kb(r.resultat) : "Ikke oplyst")}</b>${pille}</div>
      ${foer < 0 && r.resultat > 0 ? `<p class="note">Resultatet var ${esc(kr(foer))} året før. Forskellen er ${esc(kr(r.resultat - foer))}</p>` : ""}
      <div class="kurver"><div id="kurve" class="kv5"></div>${ringHtml(r, soli)}</div>
      <div class="tre"><div><small>Egenkapital</small><b class="${r.egenkapital < 0 ? "neg" : ""}">${esc(aar ? kb(r.egenkapital) : "Ikke oplyst")}</b></div><div><small>Soliditetsgrad</small><b class="${soli < 0 ? "neg" : ""}">${esc(grad(soli))}</b></div><div><small>${r.klasse === "IFRS" ? "Ansatte i selve selskabet" : "Ansatte"}</small><b>${r.ansatte == null ? "Ikke oplyst" : fmt(r.ansatte)}</b></div></div>
      <div class="regnk">${aar ? '<button type="button" class="btn" id="alletal">Se hele regnskabet</button>' : ""}<button type="button" class="ghost" id="histKnap" hidden>▶ Se det som en historie</button></div>
      <p class="note" id="bagved" hidden></p>
      <div class="ovl"><a href="#mod/${esc(r.cvr_nummer)}">Sammenlign med en anden</a><button type="button" id="tilEjere">Se legale ejere</button><a href="#koncern/${esc(r.cvr_nummer)}">Koncerndiagram</a><a href="#moede/${esc(r.cvr_nummer)}">Mødeforberedelse</a>${rapport}</div></section>
      <section id="plads" aria-label="Placering"${pl === "senere" ? ' class="vent"' : ""}>${pladsHtml(pl)}</section></div>
    ${bl?.l.length > 1 ? '<p class="note hint"><span class="stryg">Stryg til siden på tallene for at skifte virksomhed.</span><span class="taster">Du kan også skifte med piletasterne ← og →</span></p>' : ""}
    <div class="sjov"><section id="uret" hidden></section><section id="maaler" hidden></section></div>
    ${kortFortalt(r, g, soli, likv)}
    ${r.periode_slut ? "" : '<div class="boks" id="hvorfor" role="status"><p>Vi undersøger, hvorfor tallene mangler…</p></div>'}
    <div id="sammen"></div><div id="bran" style="min-height:1px"></div><div id="lign"></div></div>
    <div id="pp-regnskab" role="tabpanel" aria-labelledby="pf-regnskab" hidden>
    <h3 id="regnH" tabindex="-1">${r.periode_slut ? `Nyeste regnskab, slut ${esc(dato(r.periode_slut))}` : "Regnskab"}</h3>
    ${forGammelt(r.periode_slut) ? `<p class="note" id="gammelt" role="note"><b>Tallene er fra ${esc(r.periode_slut.slice(0, 4))}.</b> Vi har ikke fundet et nyere regnskab, vi kan læse.</p>` : ""}
    ${r.periode_slut ? "" : '<p id="ingenTal">Vi har ikke et regnskab med tal for virksomheden.</p>'}
    ${r.periode_slut ? `<p class="note">Offentliggjort: ${esc(dato((g.periode_slut === r.periode_slut && g.offentliggjort || r.offentliggjort || "").slice(0, 10))) || "Ikke oplyst"}</p>` : ""}
    <div id="rapTop"></div>
    <div class="tal">
      ${r.periode_slut ? t("Årets resultat", kb(r.resultat), r.resultat < 0 ? "neg" : "") + t("Egenkapital", kb(r.egenkapital), r.egenkapital < 0 ? "neg" : "")
        + (erBank(r) ? t("Balance", kb(r.balance)) : t("Vækst i bruttofortj.", pct(r.vaekst), fv(r.vaekst)) + t("Bruttofortjeneste", kb(r.brutto)) + t("Omsætning", kb(r.omsaetning))) : ""}
    </div>
    ${r.periode_slut || !intetOffentligt(r) ? `<div id="helregn" data-form="${esc(r.form || "")}"${r.proces || r.lukket ? ' data-pr="1"' : ""} data-cvr="${esc(r.cvr_nummer)}" data-slut="${esc(r.periode_slut || "")}" data-off="${esc(off)}" data-navn="${esc(r.navn || "Ukendt")}"${erBank(r) || /^65/.test(r.branchekode || "") ? ' data-bank="1"' : ""}${r.fraRapport && !r.tjek_tal ? ` data-nytal="${esc([["Årets resultat", r.resultat], ["Egenkapital", r.egenkapital], ["Balance", r.balance]].filter(x => x[1] != null).map(([a, b]) => `${a}: ${kr(b)}`).join(". "))}"` : ""} data-rb="${r.reklamebeskyttet === false ? "" : 1}"></div>
    <h3>Nøgletal</h3>
    <div class="tal">${t("Soliditetsgrad", grad(soli), soli < 0 ? "neg" : "") + (erBank(r) ? "" : t("Likviditetsgrad", grad(likv)) + t("Overskudsgrad", grad(over), over < 0 ? "neg" : ""))}</div>
    <div id="femaar"></div>
    ${r.fraRapport ? `<p class="note">${erForsikring(r) ? "Forsikringsselskaber og pensionskasser" : "Banker"} sender ofte deres regnskab som PDF. Derfor har vi læst tallene fra ${erForsikring(r) ? "den originale" : "bankens egen"} rapport hos Erhvervsstyrelsen.</p>` : ""}
    <details><summary>Hvad betyder nøgletallene?</summary>
      <p class="note"><b>Soliditetsgrad</b> er egenkapitalen i procent af alle selskabets værdier. Den viser, hvor meget selskabet selv ejer, og hvor meget der er lånt.</p>
      <p class="note"><b>Likviditetsgrad</b> er omsætningsaktiver i procent af den kortfristede gæld. Over 100 % betyder, at selskabet har nok til at betale det, der snart forfalder.</p>
      <p class="note"><b>Overskudsgrad</b> er det primære resultat i procent af omsætningen. Mange mindre selskaber oplyser ikke deres omsætning, og så kan den ikke regnes ud.</p>
      <p class="note">Vi er ved at hente likviditetsgraden for alle selskaber. Den kommer på lidt efter lidt.</p>
      <p class="note">Tallene er regnet ud fra det nyeste regnskab. De er ikke en kreditvurdering.</p>
    </details>` : ""}
    <h3>Om selskabet</h3>
    <div class="tal">
      ${t(r.klasse === "IFRS" ? "Ansatte i selve selskabet" : "Ansatte", r.ansatte == null ? "Ikke oplyst" : fmt(r.ansatte))}
      ${t("Størrelse", stoerAf(r.ansatte)?.[2] || "Ikke oplyst")}
    </div>
    <p class="note">${[r.form && "Selskabsform: " + esc(r.form), r.startdato && "Startet " + esc(dato(r.startdato))].filter(Boolean).join(" · ")}</p>
    ${r.branchekode ? `<p class="note">Branche: ${hovedAf(r.branchekode) ? esc(hovedAf(r.branchekode)[1]) + " › " : ""}${esc(r.branche || "")} (kode ${esc(r.branchekode)})</p>` : ""}${r.bib?.length ? `<p class="note" id="bibL">Bibrancher: ${esc(r.bib.map(bibNavn).join(" · "))}</p>` : ""}
    <details><summary>Hvad betyder størrelsen?</summary><p class="note">${STOER.map(s => `${s[2]}: ${s[3]}`).join(". ")}. Vi tæller kun de ansatte i selskabet selv, ikke i hele koncernen.</p></details>
    </div>
    <div id="pp-ejere" role="tabpanel" aria-labelledby="pf-ejere" hidden><p class="kdknap"><a class="btn" href="#koncern/${esc(r.cvr_nummer)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8v5H8zM2 16h8v5H2zM14 16h8v5h-8zM12 8v4M6 16v-4h12v4"/></svg><span>Koncerndiagram<small>Se, hvem der ejer hvad${login() ? "" : ". Kræver gratis login"}</small></span></a></p><div id="legale"></div><div id="ejere"></div><details id="hlog"><summary>Historik fra CVR</summary><div id="hlogI"></div></details><div id="arbst"></div></div>
    <div id="pp-noter" role="tabpanel" aria-labelledby="pf-noter" hidden>${login() ? "" : '<h3>Følg virksomheden</h3><p>Med en gratis konto får du besked, når der er et nyt regnskab eller en ændring i CVR. Du kan også skrive dine egne noter.</p><p><a class="btn" href="#raadgiver" style="display:inline-flex;align-items:center;min-height:46px;border-radius:var(--r2);text-decoration:none">Log ind eller opret dig</a></p>'}<div id="mit"></div></div>`);
  if (!skift) pFane = pNaeste || (vej ? "ejere" : "overblik"); pNaeste = null;
  visPf(pFane); if (!skift) taelTal(F.querySelector(".stort b"), 700);
  if (bl) $("bladrSig").textContent = `${r.navn}, ${bladrTekst(bl, cvr)} på listen`;
  if ($("alletal")) $("alletal").onclick = () => { visPf("regnskab"); $("pFaner").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); $("regnH").focus({preventScroll:true}); };
  $("tilEjere").onclick = () => { visPf("ejere"); const m = $("legaleT") || $("legale"); $("pFaner").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); m.focus({preventScroll:true}); };
  if (vej){ const h = F.querySelector("h2"); h.tabIndex = -1; h.focus({preventScroll:true}); }
  if (!login()) $("gem").onclick = () => { skiftGemt(r.cvr_nummer); $("gem").textContent = gemTekst(); };
  $("del").onclick = async () => {
    try{
      if (navigator.share) await navigator.share({title:r.navn, url:location.href});
      else { await navigator.clipboard.writeText(location.href); $("del").textContent = "Linket er kopieret"; }
    }catch{}
  };
  r.ark = {g, soli, likv}; huskSenest(r); visHistKnap(r, g, soli, hist); visUr(r, her);
  mit(r, her);
  if (!r.periode_slut){ visHvorfor(r, her); if (!intetOffentligt(r)) hentRegnskab(); }
  if (pl === "senere") pladsLoefte.then(x => { if (her()){ $("plads").innerHTML = pladsHtml(x); $("plads").classList.remove("vent"); pladsDel(r, x); } }); else pladsDel(r, pl);
  if (r.bib?.length) listerKlar().then(() => { if (her() && $("bibL")) $("bibL").textContent = "Bibrancher: " + r.bib.map(bibNavn).join(" · "); }).catch(() => {});
  sammenlign(r, soli, her, g); femAar(r, g, hist, her);
  if (skift) await new Promise(j => setTimeout(j, 500));   // den, der bladrer hurtigt, slår ikke ejere op for hvert selskab
  if (!her()) return;
  ejere(r, her); arbejdssteder(r, her);
  // de tunge optællinger af branchen venter, til man er på vej ned til dem. Ellers hober de sig op, når man bladrer hurtigt
  branSyn?.disconnect();
  if (r.branchekode){
    branSyn = new IntersectionObserver(e => {
      if (!e.some(x => x.isIntersecting)) return;
      const syn = branSyn; setTimeout(() => { if (!her() || syn !== branSyn) return; syn.disconnect(); lignende(r, her).then(() => her() && branchen(r, her)); }, 400);
    }, {rootMargin:"300px"});
    branSyn.observe($("bran"));
  }
}

const ARB_KLAR = true;
$("arbVis").hidden = !ARB_KLAR;
// Arbejdssteder hentes direkte fra CVR og bliver ikke gemt
// Fem år: det nyeste regnskab har vi, og de tidligere år ligger i regnskab_historik.
// aar: [slutdato, måneder, årets resultat, egenkapital, balance, bruttofortjeneste, hele koncernen]
// Er et af årene i en anden valuta, er beløbene regnet om til kroner. Kunne de ikke regnes om, er listen tom
const harAar = h => !h.valuta || h.aar.length > 0;
function femRaekker(r, g, h){
  const sidst = +r.periode_slut.slice(0, 4), start = +(r.startdato || "").slice(0, 4) || 0, alle = [[r.periode_slut, 12, r.resultat, r.egenkapital, r.balance ?? g.balance, r.brutto, r.klasse === "IFRS" ? 1 : 0], ...h.aar];
  const rk = [];
  for (let y = sidst - 4; y <= sidst; y++){
    const x = alle.filter(a => +a[0].slice(0, 4) === y).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];
    if (!x && y < start) continue;   // før selskabet fandtes
    rk.push({y, md:x?.[1], v:x ? [x[2], x[3], x[4] > 0 && x[3] != null ? 100 * x[3] / x[4] : null] : [null, null, null], k:x?.[6]});
  }
  return {rk, sidst, start};
}
// Årets resultat i toppen af profilen: en kurve ved mindst tre år i træk, der kan sammenlignes. Ellers de to beløb med årstal
function visKurve(r, g, h, K = $("kurve")){
  if (!K || r.resultat == null || r.tjek_tal || val(r) && !omregnet(r)) return;
  let l = [];
  if (h && harAar(h)){
    const {rk} = femRaekker(r, g, h), nyest = rk.at(-1);
    for (const x of [...rk].reverse()){ if (x.v[0] == null || x !== nyest && Math.abs((x.md || 0) - 12) > 1 || !!x.k !== !!nyest.k) break; l.unshift({y:x.y, v:x.v[0]}); }
  }
  if (l.length < 3){
    const foer = resultatFoer(r, g), y = +r.periode_slut.slice(0, 4); if (foer == null) return;
    K.innerHTML = `<dl class="toaar"><div><dt>${y - 1}</dt><dd>${esc(kr(foer))}</dd></div><div><dt>${y}</dt><dd>${esc(kr(r.resultat))}</dd></div></dl>`; return;
  }
  const W = 340, H = 118, t = l.map(x => x.v), hoej = Math.max(0, ...t), lav = Math.min(0, ...t), e = enhed(Math.max(hoej, -lav)), y = v => 24 + H * (hoej - v) / (hoej - lav || 1), x = i => 34 + i * (W - 68) / (l.length - 1), n = l.length - 1;
  K.innerHTML = `<p class="note kaflaes" aria-live="polite">Årets resultat i ${e.t}</p><svg${Math.max(hoej, -lav) >= 1e6 ? ' class="smaa"' : ""} viewBox="0 0 ${W} ${H + 66}" role="img" aria-label="${esc("Årets resultat: " + l.map(p => `${p.y} ${kr(p.v)}`).join(", "))}"><line class="nul" x1="6" x2="${W - 6}" y1="${y(0)}" y2="${y(0)}"/>
    <polyline pathLength="1" points="${l.map((p, i) => `${x(i)},${y(p.v)}`).join(" ")}"/>${l.map((p, i) => { const under = i > 0 && i < n ? p.v < l[i - 1].v && p.v < l[i + 1].v : p.v < l[i ? n - 1 : 1].v && p.v < 0; const op = i > 0 && i < n && !under && l[i - 1].v < p.v && l[i + 1].v > p.v; return `<circle style="--i:${i}" class="${i === n ? "n" : ""}" cx="${x(i)}" cy="${y(p.v)}" r="5"/><text class="${i === n ? "n" : ""}" x="${x(i) + (op ? 8 : 0)}" y="${y(p.v) + (under ? 20 : op ? 17 : -11)}" text-anchor="${op ? "start" : "middle"}">${e.f(p.v)}</text><text class="aar" x="${x(i)}" y="${H + 60}" text-anchor="middle">${p.y}</text><rect data-i="${i}" x="${x(i) - (W - 68) / n / 2}" y="0" width="${(W - 68) / n}" height="${H + 66}"/>`; }).join("")}</svg>`;
  // Peg eller tryk på et år, og læs beløbet og forskellen til året før
  const af = K.querySelector(".kaflaes"), fast = af.textContent, c = K.querySelectorAll("circle"), S = K.querySelector("svg");
  const vaelgAar = i => { c.forEach((x, j) => x.classList.toggle("peg", j === i)); const f = i > 0 ? l[i].v - l[i - 1].v : null; af.innerHTML = i == null ? esc(fast) : `<b>${l[i].y}: ${esc(kr(l[i].v))}</b>${f == null ? "" : ` <span class="${f < 0 ? "neg" : "pos"}">${f < 0 ? "" : "+"}${esc(kr(f))}</span> fra året før`}`; };
  S.onpointermove = S.onclick = ev => { const i = ev.target.dataset?.i; if (i != null) vaelgAar(+i); }; S.onpointerleave = ev => { if (ev.pointerType === "mouse") vaelgAar(null); };
}
function femAar(r, g, h, her){
  if (!r.periode_slut || r.tjek_tal || val(r) && !omregnet(r)) return visKurve(r, g, null);
  const A = $("femaar");
  if (her()) visKurve(r, g, h);
  if (!her() || !h || !A) return;
  if (!harAar(h)){ A.innerHTML = '<h3>Fem år</h3><p class="note">Et af de tidligere regnskaber er ikke i kroner. Derfor viser vi ikke udviklingen.</p>'; return; }
  const {rk, sidst, start} = femRaekker(r, g, h);
  const har = rk.filter(x => x.v[0] != null || x.v[1] != null);
  if (har.length < 2) return;
  while (rk.length && rk[0].v.every(v => v == null) && !start) rk.shift();
  const NAVN = ["Årets resultat", "Egenkapital", "Soliditetsgrad"], tx = (i, v) => v == null ? "Ikke oplyst" : i === 2 ? v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %" : kr(v);
  const tegn = (i, v) => i === 2 && v != null ? Math.max(-100, Math.min(100, v)) : v;   // en næsten tom balance giver vilde procenter
  const dia = (i, rk) => {
    const B = 280, H = 120, n = rk.length, w = B / n, b = Math.min(30, w * .6), tal = rk.map(x => tegn(i, x.v[i])), hoej = Math.max(0, ...tal), lav = Math.min(0, ...tal), sp = hoej - lav || 1, y = v => 4 + H * (hoej - v) / sp;
    return `<svg viewBox="0 0 ${B} ${H + 30}" role="img" aria-label="${esc(NAVN[i] + ": " + rk.map(x => x.y + " " + tx(i, x.v[i])).join(", "))}">${rk.map((x, j) => {
      const v = tal[j], m = w * j + w / 2, t = v == null ? "" : Math.max(2, Math.abs(y(v) - y(0)));
      const q = Math.min(4, t), a = m - b / 2, z = y(0), r2 = v < 0 ? 1 : -1;
      return `<g><title>${x.y}: ${esc(tx(i, x.v[i]))}</title><rect x="${w * j}" y="0" width="${w}" height="${H + 30}" fill="transparent"/>${v == null ? `<text x="${m}" y="${z + (hoej > 0 ? -8 : 16)}" text-anchor="middle">?</text>` : `<path class="${j === n - 1 ? "s1" : "s0"}" d="M${a} ${z}v${r2 * (t - q)}q0 ${r2 * q} ${q} ${r2 * q}h${b - 2 * q}q${q} 0 ${q} ${-r2 * q}v${-r2 * (t - q)}z"/>`}<text x="${m}" y="${H + 24}" text-anchor="middle">${n > 6 ? "’" + String(x.y).slice(2) : x.y}</text></g>`; }).join("")}<line class="nul" x1="0" x2="${B}" y1="${y(0)}" y2="${y(0)}"/></svg>`;
  };
  const noter = [], af = rk.filter(x => x.v[2] < -100).map(x => x.y); if (af.length) noter.push(`Søjlen for soliditet i ${af.join(" og ")} er gjort kortere, fordi tallet er under -100 %.`);
  const kort = rk.filter(x => x.md && Math.abs(x.md - 12) > 1); if (kort.length) noter.push(kort.map(x => `Regnskabet for ${x.y} dækker ${x.md} måneder`).join(". ") + ". Vær varsom med at sammenligne.");
  if (new Set(har.map(x => x.k)).size > 1) noter.push("Nogle år dækker hele koncernen, og andre kun selskabet selv. De kan ikke sammenlignes direkte.");
  if (h.valuta || val(r)) noter.push(`Beløb i ${esc(valTekst(h.valuta || val(r)))} er regnet om til kroner med hvert års egen kurs. Derfor er de cirkatal, og udviklingen kan afvige lidt fra regnskabet.`);
  const foer = h.valuta || val(r) ? null : resultatFoer(r, g), f = rk.find(x => x.y === sidst - 1); if (f?.v[0] != null && foer != null && Math.abs(f.v[0] - foer) > Math.max(2, Math.abs(foer) * .01)) noter.push(`I det nyeste regnskab er resultatet for ${f.y} opgjort til ${kr(foer)}. Her viser vi tallet fra det oprindelige regnskab.`);
  if (rk.some(x => x.v.some(v => v == null))) noter.push("Ikke oplyst betyder, at vi ikke har et regnskab, vi kan læse, eller at tallet mangler i det.");
  const plus = rk.length === 5 && rk.every((x, i) => x.v[0] > 0 && (i === 4 || Math.abs((x.md || 0) - 12) <= 1)) && new Set(rk.map(x => x.k)).size === 1;
  if (plus){ r.mFem = {fem:true, trin:3, titel:"OVERSKUD FEM ÅR I TRÆK", stort:`Overskud fem år i træk`, aar:`${rk[0].y} til ${sidst}`}; visMaerkeKnap(r); }
  const vis = (rk, noter, pille, knap) => { A.innerHTML = `<h3>Udviklingen over ${rk.length} år</h3>${pille ? `<p><span class="pille op">${pille}</span></p>` : ""}<div class="vaelg" role="group" aria-label="Vælg tal">${["Resultat", "Egenkapital", "Soliditet"].map((x, i) => `<button type="button" aria-pressed="${i === 0}">${x}</button>`).join("")}</div>
    <div class="dia">${NAVN.map((x, i) => `<figure${i ? "" : ' class="vis"'}><figcaption>${x} ${sidst}<b>${esc(tx(i, rk.at(-1).v[i]))}</b></figcaption>${dia(i, rk)}</figure>`).join("")}</div>${knap ? `<div class="tiaar">${knap}<p class="note" id="tiStatus" role="status"></p></div>` : ""}
    <table><thead><tr><th scope="col">År</th><th scope="col">Resultat</th><th scope="col">Egenkapital</th><th scope="col">Soliditet</th></tr></thead><tbody>${[...rk].reverse().map(x => `<tr><th scope="row">${x.y}</th>${x.v.map((v, i) => `<td class="${v < 0 ? "neg" : ""}">${esc(tx(i, v))}</td>`).join("")}</tr>`).join("")}</tbody></table>
    ${noter.map(x => `<p class="note">${esc(x)}</p>`).join("")}`;
  const kn = [...A.querySelectorAll(".vaelg button")], fg = A.querySelectorAll("figure");
  kn.forEach((x, i) => x.onclick = () => kn.forEach((z, j) => { z.setAttribute("aria-pressed", i === j); fg[j].classList.toggle("vis", i === j); }));
  };
  const kanTi = !h.valuta && !val(r) && (!start || start < sidst - 4), fem = () => { vis(rk, noter, plus ? "Overskud fem år i træk" : "", kanTi ? '<button class="ghost" type="button" id="tiKnap">Vis op til ti år</button>' : ""); if (kanTi) $("tiKnap").onclick = ti; };
  async function ti(){
    const K = $("tiKnap"), S = $("tiStatus"); K.disabled = true; S.textContent = "Henter de tidligere regnskaber…";
    let t; try { t = hrTiAar(r, await hrHentTal(r.cvr_nummer)); } catch { if (her()){ K.disabled = false; S.textContent = "De tidligere år kunne ikke hentes lige nu. Prøv igen om lidt."; } return; }
    if (!her()) return;
    if (!t){ K.remove(); S.textContent = "Vi har ikke flere år, der kan sammenlignes med de fem."; return; }
    const no = ["De ældste år kommer direkte fra regnskaberne, som de er indsendt til Erhvervsstyrelsen."], l = t.rk.map(x => { const k = rk.find(y => y.y === x.y); return k && k.v.some(v => v != null) ? k : x; }), aeldre = a => a.filter(y => l.some(x => x.y === y && !rk.includes(x))), /* de fem år, vi har i forvejen, står uændret */ kort = l.filter(x => x.md && Math.abs(x.md - 12) > 1), tomt = l.filter(x => x.v.every(v => v == null)).map(x => x.y), lav = l.filter(x => x.v[2] < -100).map(x => x.y);
    if (kort.length) no.push(kort.map(x => `Regnskabet for ${x.y} dækker ${x.md} måneder`).join(". ") + ". Vær varsom med at sammenligne.");
    if (lav.length) no.push(`Søjlen for soliditet i ${lav.join(" og ")} er gjort kortere, fordi tallet er under -100 %.`);
    if (tomt.length) no.push(`Ikke oplyst i ${tomt.join(", ")} betyder, at vi ikke har et regnskab, vi kan læse.`);
    if (aeldre(t.rettet).length) no.push(`Selskabet har senere rettet tal for ${aeldre(t.rettet).join(", ")}. Her står de oprindelige.`);
    if (aeldre(t.tjek).length) no.push(`En sum i regnskabet for ${aeldre(t.tjek).join(", ")} stemmer ikke med delene. Se årsrapporten.`);
    vis(l, no, l.length === 10 && !kort.length && l.every(x => x.v[0] > 0) ? "Overskud ti år i træk" : plus ? "Overskud fem år i træk" : "", '<button class="ghost" type="button" id="tiKnap">Vis kun fem år</button>');
    $("tiKnap").onclick = () => { fem(); $("tiKnap").focus({preventScroll:true}); }; $("tiKnap").focus({preventScroll:true});
  }
  fem();
}
async function arbejdssteder(r, her){
  if (!ARB_KLAR) return;
  const A = $("arbst"), top = "<h3>Arbejdssteder</h3>";
  if (!("arb" in r)){ A.innerHTML = `${top}<p>Ikke undersøgt.</p>`; return; }
  if (!r.arb){ A.innerHTML = `${top}<p>Ét aktivt arbejdssted${r.kommune ? " i " + esc(penKommune(r.kommune)) : ""}.</p>`; return; }
  if (!r.arb.length){ A.innerHTML = `${top}<p>CVR oplyser ingen aktive arbejdssteder med en sikker adresse.</p>`; return; }
  const alt = r.arb_antal.reduce((a, b) => a + b, 0), pr = r.arb.map((k, i) => [k, r.arb_antal[i]]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "da"));
  A.innerHTML = `${top}<div class="boks"><p>${fmt(alt)} ${alt === 1 ? "aktivt arbejdssted" : "aktive arbejdssteder"} i ${fmt(pr.length)} ${pr.length === 1 ? "kommune" : "kommuner"}. Regnskabet gælder hele selskabet.</p>
    <ul class="lign">${pr.slice(0, 5).map(([k, n]) => `<li><span>${esc(penKommune(k))}</span><span class="n">${fmt(n)}</span></li>`).join("")}</ul>
    <button class="ghost" type="button" id="visArb">Vis alle arbejdssteder</button><p class="note" role="status"></p></div>`;
  $("visArb").onclick = async () => {
    const b = $("visArb"), s = b.nextElementSibling; b.disabled = true; s.textContent = "Henter fra CVR…";
    try{
      const x = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?cvr=${r.cvr_nummer}&steder=1`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)});
      const d = x.ok ? await x.json() : null; if (!d?.steder) throw 0;
      if (!her()) return;
      let sidste = "";
      A.querySelector("ul").outerHTML = `<ul class="lign">${d.steder.map(y => { const h = y.kommune === sidste ? "" : `<li class="arbk"><b>${esc(penKommune(sidste = y.kommune))}</b></li>`;
        return `${h}<li><span>${esc(y.navn)}${y.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}<span class="meta">${esc([y.by, y.branche].filter(Boolean).join(" · "))}</span></span></li>`; }).join("")}</ul>`;
      b.remove(); s.textContent = "Hentet fra CVR lige nu." + (d.flere ? " Vi viser de første 1.000." : "");
    }catch{ if (her()){ b.disabled = false; s.textContent = "Kunne ikke hentes fra CVR lige nu. Prøv igen om lidt."; } }
  };
}
const GRUPPER = [["direktion","Direktion"],["bestyrelse","Bestyrelse"],["ansvarlige","Fuldt ansvarlige deltagere"],["stiftere","Stiftere"]];
/* Vejen gennem legale ejere, ét selskab ad gangen. sti: [{c: cvr, n: navn, k: kapital, s: stemmer}], hvor k og s er andelen i selskabet før.
   Den ligger i browserens historik ved netop det besøg og rummer kun selskaber, aldrig personer. Nummeret i stien passer med antal trin i historikken.
   Et delt link har ingen sti, og så viser vi heller ingen. */
let nySti = null, stiMaal = null;
const sti = cvr => { const x = history.state?.sti; return x?.length > 1 && x.at(-1).c === Number(cvr) ? x : null; };
const oplyst = x => x || "Ikke oplyst";
const forhold = (a, b) => `${a.n} er registreret med ${a.k ? a.k + " af kapitalen" : "en andel af kapitalen, der ikke er oplyst,"} og ${a.s ? a.s + " af stemmerne" : "stemmer, der ikke er oplyst,"} i ${b.n}.`;
function stiHtml(x){
  if (!x) return "";
  const led = (y, i) => `<li${x.length > 3 && i > 0 && i < x.length - 2 ? ' class="midt"' : ""}>${i === x.length - 1 ? `<b aria-current="page">${esc(y.n)}</b>` : `<a href="#${y.c}" data-led="${i}">${esc(y.n)}</a>`}</li>`;
  const l = x.map(led); if (x.length > 3) l.splice(1, 0, `<li class="flere"><button type="button" id="heleSti">Vis ${x.length - 3} led mere</button></li>`);
  const f = history.state.fra;
  return `<nav id="ejersti" aria-label="Din vej gennem ejerne"><h3>Din vej gennem ejerne</h3><ol>${l.join("")}</ol><p>${esc(forhold(x.at(-1), x.at(-2)))}</p>
    <div class="knapper"><button class="ghost" type="button" data-led="${x.length - 2}">← Ét led tilbage</button><button class="ghost" type="button" data-led="-1">${f?.liste ? "Til listen" : f?.h === "#soeg" ? "Til søgningen" : f?.h === "#raadgiver" ? "Til Min konto" : "Til forsiden"}</button></div></nav>`;
}
function gaaTil(led){   // led -1 er listen, man kom fra
  const x = sti(location.hash.slice(1)), f = history.state.fra; if (!x) return;
  if (led < 0 && !f?.liste){ location.hash = f?.h || "#"; return; }
  stiMaal = led < 0 ? null : {sti:x.slice(0, led + 1), fra:f}; history.go(led - (x.length - 1));
}
$("firma").addEventListener("click", e => {
  if (e.target.closest("#heleSti")){ const o = $("ejersti").querySelector("ol"); o.classList.add("hele"); o.querySelector(".midt a").focus(); return; }
  const l = e.target.closest("[data-led]");
  if (l && (l.tagName === "BUTTON" || almKlik(e))){ e.preventDefault(); return gaaTil(Number(l.dataset.led)); }
  const a = e.target.closest("a[data-ejer]"); if (!a || !almKlik(e)) return;
  const cvr = Number(location.hash.slice(1)), nu = sti(cvr) || [{c:cvr, n:a.dataset.i}], bl = history.state?.bl;
  nySti = {sti:[...nu, {c:Number(a.hash.slice(1)), n:a.dataset.ejer, k:a.dataset.k || null, s:a.dataset.s || null}], fra:history.state?.fra || {h:fra, liste:!!bl}};
});
async function ejere(r, her){   // hentes direkte fra CVR og bliver ikke gemt
  const E = $("ejere"), J = $("legale"), top = "<h3>Ledelse og stiftere</h3>", jt = `<h3 id="legaleT" tabindex="-1">Legale ejere af ${esc(r.navn || "selskabet")}</h3>`;
  E.innerHTML = ""; J.innerHTML = jt + '<p class="note" role="status">Henter fra CVR…</p>';
  try{
    const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?cvr=${r.cvr_nummer}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)});
    if (s.status === 404){ if (her()) J.innerHTML = jt + "<p>CVR har ingen oplysninger om ejere af selskabet. Vi kan ikke følge dette led videre.</p>"; return; }
    if (!s.ok) throw s.status;
    const d = await s.json(); if (!Array.isArray(d.ejere)) throw 0;
    if (!her()) return;
    visBagved(d.ejere);
    const x0 = sti(r.cvr_nummer) || [{c:Number(r.cvr_nummer)}], hentet = new Date(d.hentet || Date.now());
    // Med ?skjul i adressen vises det mærke, der skal bruges i Supabase for at skjule en person. Se PERSONDATA_UDKAST.md i "dealradar"
    const mk = x => x.id && new URLSearchParams(location.search).has("skjul") ? `<small class="mk">Mærke: <code>${esc(r.cvr_nummer)}:${esc(x.id)}</code></small>` : "";
    const ejer = x => {
      const tal = `<span class="et"><small>Kapital</small>${esc(oplyst(x.andel))}</span><span class="et"><small>Stemmer</small>${esc(oplyst(x.stemmer))}</span>`, siden = x.siden ? `Registreret siden ${esc(dato(x.siden))}` : "Dato ikke oplyst";
      if (!x.cvr) return `<li><div class="er"><span class="en">${x.id ? `<button type="button" class="person" data-p="${esc(x.id)}" aria-expanded="false">${esc(x.navn)}</button>` : `<b>${esc(x.navn)}</b>`}<small>${x.type === "person" || x.id ? x.id ? "Person. Tryk på navnet, og se rollerne" : "Person" : "Ejeren har ikke et dansk CVR-nummer i registeret. Vi kan ikke følge dette led videre"}</small><small>${siden}</small>${mk(x)}</span>${tal}</div></li>`;
      const led = x0.findIndex(y => y.c === Number(x.cvr));
      return `<li><a class="er" href="#${esc(x.cvr)}" ${led >= 0 ? `data-led="${led}"` : `data-ejer="${esc(x.navn)}" data-i="${esc(r.navn || "Ukendt")}" data-k="${esc(x.andel || "")}" data-s="${esc(x.stemmer || "")}"`}><span class="en"><b>${esc(x.navn)}</b><small>${led >= 0 ? (led === x0.length - 1 ? "Det er selskabet selv" : "Du har allerede været her. Gå tilbage til selskabet") : "Se, hvem der ejer selskabet"}</small><small>${siden}</small></span>${tal}<span class="ep" aria-hidden="true">${led >= 0 ? "↩" : "›"}</span></a></li>`;
    };
    J.innerHTML = jt + (d.ejere.length ? `${d.ejere.filter(x => x.cvr).length > 1 ? '<p class="note">Flere selskaber ejer en del. Vælg, hvem du vil følge.</p>' : ""}<ul class="ejl">${d.ejere.map(ejer).join("")}</ul>` : `<div class="boks"><p>CVR oplyser ingen legale ejere med mindst 5 %. Vi kan ikke følge ejerne videre herfra.</p></div>`)
      + `<p class="note">Vi viser registrerede legale ejere i hvert selskab. Ejerkæden viser ikke alle aftaler om kontrol.</p><p class="note">Kilde: CVR, hentet ${esc(dato(hentet.toLocaleDateString("sv-SE")))} kl. ${hentet.toLocaleTimeString("da-DK", {hour:"2-digit", minute:"2-digit"})}. Kun ejere med mindst 5 % er registreret. <a href="persondata.html">Sådan behandler vi persondata</a></p>`;
    const linje = x => {
      const navn = x.cvr ? `<a href="#${esc(x.cvr)}">${esc(x.navn)}</a>` : x.id ? `<button type="button" class="person" data-p="${esc(x.id)}" aria-expanded="false">${esc(x.navn)}</button>` : esc(x.navn);
      return `<li><span>${navn}${mk(x)}</span><span class="n">${esc(x.rolle || "")}</span></li>`;
    };
    const dele = GRUPPER.filter(([k]) => d[k]?.length).map(([k, t]) => `<h4>${t}</h4><ul class="lign">${d[k].map(linje).join("")}</ul>`).join("");
    E.innerHTML = top + (dele ? `<div class="boks">${dele}</div>` : "<p>CVR oplyser ingen ledelse for selskabet.</p>") + (/data-p=/.test(dele) ? '<p class="note">Tryk på et navn for at se alle personens roller.</p>' : "");
  }catch(e){
    if (!her()) return;
    J.innerHTML = jt + `<div class="boks" role="alert"><p>${e === 429 ? "Du har slået mange selskaber op. Vent et minut, og prøv igen." : "Ejerne kunne ikke hentes fra CVR lige nu. Det er en fejl hos os eller CVR og siger ikke noget om selskabet."}</p><p><button class="ghost" type="button" id="igenE">Prøv igen</button></p></div>`;
    $("igenE").onclick = () => ejere(r, her);
  }
}

// Stamdata direkte fra CVR for det, der ikke står på vores egne lister
async function hentFirma(cvr){
  const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({cvr, firma:1}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)});
  if (!s.ok) throw s.status; const d = await s.json(); if (!d.firma) throw 404; return d.firma;
}
const UDEN_PLIGT = {"Personligt ejet Mindre Virksomhed":"Små virksomheder, som én person ejer, skal ikke offentliggøre et regnskab. Derfor er der ingen tal.", "Enkeltmandsvirksomhed":"Enkeltmandsvirksomheder skal ikke offentliggøre et regnskab. Derfor er der ingen tal.", "Interessentskab":"De fleste interessentskaber skal ikke offentliggøre et regnskab.",
  "Kommanditselskab":"De fleste kommanditselskaber skal ikke offentliggøre et regnskab.", "Frivillig forening":"Frivillige foreninger skal ikke offentliggøre et regnskab.", "Forening":"De fleste foreninger skal ikke offentliggøre et regnskab hos Erhvervsstyrelsen."};
// Flere virksomheder i CVR med det navn, man har søgt på: lukkede og helt nye. Bliver slået op nu og ikke gemt
let fcNr = 0;
async function flereICvr(q, vist){
  const P = $("flereCvr"), nr = ++fcNr; P.hidden = true; P.innerHTML = "";
  if (!q || q.replace(/[^\p{L}\p{N}]/gu, "").length < 3 || /^[\d\s]+$/.test(q)) return;
  const hentDem = async () => {
    P.hidden = false; P.innerHTML = '<p class="note" role="status">Søger også i lukkede virksomheder…</p>'; let d;
    try { const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({firmaer:q}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)}); d = s.ok ? await s.json() : null; } catch { d = null; }
    if (nr !== fcNr) return;
    const l = d?.firmaer?.filter(x => !rows.some(y => y.cvr_nummer === x.cvr)); if (!l?.length){ P.hidden = true; if (vist) return; P.innerHTML = ""; return; }
    P.innerHTML = `<details ${vist ? "" : "open"}><summary>Flere i CVR med navnet “${esc(q)}” (${fmt(l.length)}${d.flere ? "+" : ""})</summary><ul>${l.map(x => `<li><a href="#${esc(x.cvr)}">${esc(x.navn)}</a>${x.lukket ? '<span class="rb tt">Lukket</span>' : ""}${x.reklamebeskyttet && !x.lukket ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}<small>${esc(["CVR " + x.cvr, x.form, x.by, x.lukket && "Lukket " + dato(x.lukket), x.foer && "Har heddet noget med det navn"].filter(Boolean).join(" · "))}</small></li>`).join("")}</ul>${d.flere ? '<p class="note">Der er flere. Skriv mere af navnet.</p>' : ""}</details>`;
  };
  if (vist <= 25) return hentDem();
  P.hidden = false; P.innerHTML = '<button type="button" class="ghost">Søg også i lukkede virksomheder</button>'; P.firstChild.onclick = hentDem;
}
// Personsøgning. Slår op i CVR lige nu. Navne bliver ikke gemt og kommer ikke i adressen på siden
const erPerson = q => /^[^\d]*\p{L}{2,}[^\d]*\s+[^\d]*\p{L}{2,}[^\d]*$/u.test(q) && !/(^|\s)(a\/s|aps|i\/s|p\/s|k\/s|a\.m\.b\.a\.?)$/i.test(q);
let pNr = 0, pSidst = null, pValgt = false;   // pValgt: man har selv valgt "Søg efter personen"
// Kaldes efter hver søgning. Kassen er kun fremme, når der er personer at vise, eller når man selv har bedt om en person
async function soegPerson(q, selskaber){
  const S = $("pSvar"), P = $("personer"), valgt = pValgt; pValgt = false;
  if (!erPerson(q) && !valgt){ pNr++; pSidst = null; P.hidden = true; S.innerHTML = ""; return; }
  if (q === pSidst && !valgt) return;
  const nr = ++pNr; pSidst = q; P.hidden = !valgt; P.open = valgt; $("pOver").textContent = `Personer med navnet “${q}”`;
  S.innerHTML = '<p class="note">Søger i CVR…</p>'; let fundet = 0, fejl = false, gaet = false;
  let t;
  try{
    const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({navn:q, tidligere:1}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)});
    if (s.status === 429) throw new Error("Du har søgt mange gange. Vent et minut, og prøv igen.");
    if (!s.ok) throw new Error("CVR svarer ikke lige nu. Prøv igen om lidt.");
    const d = await s.json(); fundet = d.personer.length; gaet = !!d.gaet;
    t = d.personer.map(p => `<h4>${esc(p.navn)}</h4><ul>${p.selskaber.map(a => `<li><a href="#${esc(a.cvr)}">${esc(a.navn)}</a><small>${esc([a.form, ...a.roller].filter(Boolean).join(" · "))}</small></li>`).join("")}${p.antal > p.selskaber.length ? `<li><small>og ${fmt(p.antal - p.selskaber.length)} mere</small></li>` : ""}</ul>${p.selskaber.length ? "" : '<p class="note">Ingen roller i aktive selskaber lige nu.</p>'}${tidlRoller(p.tidligere, p.tidligereAntal, d.personer.length === 1)}`).join("")
      || '<p>Vi fandt ingen med det navn, som har eller har haft en rolle i et selskab. Tjek stavningen, eller prøv uden mellemnavn.</p>';
    if (d.gaet) t = '<p class="note">Vi fandt ingen, der staves sådan. Mente du en af de her?</p>' + t;
    if (d.flere) t += '<p class="note">Der er flere med det navn. Skriv også mellemnavnet.</p>';
    if (d.personer.length > 1) t += '<p class="note">Flere kan hedde det samme. Tjek selskabet, før du går ud fra, at det er den rigtige.</p>';
  }catch(e){ fejl = true; pSidst = null; t = `<p class="note">${esc(e.name === "Error" ? e.message : "CVR svarer ikke lige nu. Prøv igen om lidt.")}</p>`; }
  if (nr !== pNr) return;
  S.innerHTML = t; $("pOver").textContent = `Personer med navnet “${q}”` + (gaet ? ": mente du?" : fundet ? ` (${fmt(fundet)})` : "");
  P.hidden = !(fundet || valgt || fejl && !selskaber); P.open = valgt || !selskaber;
  if (fundet && !selskaber){ $("tomt").hidden = true; $("info").textContent = "Ingen virksomheder med det navn. Se personerne ovenfor."; }
  if (!P.hidden && P.getBoundingClientRect().top < 0) tilListen();
}

// Roller, der er slut
const rollePeriode = x => x.fra && x.til ? `${dato(x.fra)} til ${dato(x.til)}` : x.til ? `Til ${dato(x.til)}` : x.fra ? `Fra ${dato(x.fra)}` : "";
const tidlRoller = (l, antal = l?.length, aaben = false) => !l?.length ? "" : `<details class="tidl"${aaben ? " open" : ""}><summary>Ophørte relationer (${fmt(antal)})</summary><ul>${l.map(a => `<li>${`<a href="#${esc(a.cvr)}">${esc(a.navn)}</a>`}${a.form || a.lukket ? `<small>${esc([a.form, a.lukket && "Lukket " + dato(a.lukket)].filter(Boolean).join(" · "))}</small>` : ""}${a.roller.map(r => `<small>${esc([r.rolle, rollePeriode(r)].filter(Boolean).join(" · "))}</small>`).join("")}</li>`).join("")}${antal > l.length ? `<li><small>og ${fmt(antal - l.length)} mere</small></li>` : ""}</ul></details>`;

// Selskabets historik. Hentes fra CVR, når man folder den ud, og bliver ikke gemt
const HSLAGS = {alt:"Alt", folk:"Ledelse og ejere", selskab:"Selskabet"};
document.addEventListener("toggle", async e => {
  const H = e.target; if (H.id !== "hlog" || !H.open || H.dataset.klar) return; H.dataset.klar = 1;
  const I = $("hlogI"), cvr = location.hash.slice(1); let d; I.innerHTML = '<p class="note" role="status">Henter fra CVR…</p>';
  try { const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({cvr, historik:1}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)}); if (!s.ok) throw s.status; d = await s.json(); if (!d.haendelser) throw 1; }
  catch(f){ if (I.isConnected){ I.innerHTML = `<p class="note" role="alert">${f === 429 ? "Du har slået mange selskaber op. Vent et minut, og prøv igen." : f === 1 ? "Historikken er på vej. Kig forbi igen snart." : "Historikken kunne ikke hentes fra CVR lige nu. Prøv igen om lidt."}</p>`; delete H.dataset.klar; } return; }
  if (!I.isConnected) return;
  let vis = "alt", n = 12; const folk = x => ["ledelse", "ejer", "revisor"].includes(x.slags);
  const linje = x => { const h = x.hvem, navn = h && (h.cvr ? `<a href="#${esc(h.cvr)}">${esc(h.navn)}</a>` : h.id ? `<button type="button" class="person" data-p="${esc(h.id)}" aria-expanded="false">${esc(h.navn)}</button>` : esc(h.navn));
    return `<li><time datetime="${esc(x.dato)}">${esc(dato(x.dato))}</time><div><b>${esc(x.titel)}</b>${navn ? `<span>${navn}</span>` : ""}${x.fra && x.til ? `<span>Fra ${esc(x.fra)}<br>til ${esc(x.til)}</span>` : x.til || x.fra ? `<span>${esc(x.til || x.fra)}</span>` : ""}</div></li>`; };
  const tegn = () => { const l = d.haendelser.filter(x => vis === "alt" || (vis === "folk") === folk(x));
    I.innerHTML = `<div class="piller" role="group" aria-label="Vis">${Object.entries(HSLAGS).map(([k, t]) => `<button type="button" data-h="${k}" aria-pressed="${k === vis}">${t}</button>`).join("")}</div>${l.length ? `<ol class="hlog">${l.slice(0, n).map(linje).join("")}</ol>` : "<p>Ingen ændringer af den slags.</p>"}${l.length > n ? `<div class="knapper"><button type="button" class="ghost" data-h="mere">Vis alle ${fmt(l.length)}</button></div>` : ""}<p class="note">Datoen er den, ændringen gælder fra.${d.flere && n > 12 ? ` Vi viser de ${fmt(d.haendelser.length)} nyeste.` : ""} Kilde: CVR.</p>`; };
  I.onclick = ev => { const k = ev.target.dataset?.h; if (!k) return; if (k === "mere") n = 999; else { vis = k; n = 12; } tegn(); if (k !== "mere") I.querySelector("[aria-pressed=true]").focus({preventScroll:true}); };
  tegn();
}, true);

// En persons roller her og i andre aktive selskaber. Hentes fra CVR, når man trykker på navnet, og bliver ikke gemt
const lukPerson = d => { const k = d.closest("li").querySelector(".person"); d.hidden = true; k.setAttribute("aria-expanded", "false"); k.focus(); };
$("firma").addEventListener("keydown", e => { const d = e.key === "Escape" && e.target.closest(".lign>li")?.querySelector(".andre:not([hidden])"); if (d) lukPerson(d); });
$("firma").addEventListener("click", async e => {
  if (e.target.closest(".lukp")) return lukPerson(e.target.closest(".andre"));
  const k = e.target.closest(".person"); if (!k) return;
  const li = k.closest("li"), aaben = li.querySelector(".andre"), cvr = location.hash.slice(1);
  if (aaben){ aaben.hidden = !aaben.hidden; k.setAttribute("aria-expanded", !aaben.hidden); return; }
  const d = document.createElement("div"); d.className = "andre"; d.setAttribute("role", "status"); d.textContent = "Henter fra CVR…"; li.append(d); k.setAttribute("aria-expanded", "true");
  try{
    const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({cvr, person:k.dataset.p, tidligere:1}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)});
    if (!s.ok) throw 0;
    const x = await s.json();
    const her = (x.detaljer || x.roller.map(rolle => ({rolle}))).map(y => `<li>${esc(y.rolle)}<small>${esc([y.stemmer && "Stemmer: " + y.stemmer, y.siden && "Siden " + dato(y.siden)].filter(Boolean).join(" · "))}</small></li>`).join("");
    d.innerHTML = `<button type="button" class="ghost lukp">Luk</button><p><b>I dette selskab:</b></p><ul>${her}${(x.her || []).map(y => `<li>${esc(y.rolle)}<small>${esc(rollePeriode(y))}</small></li>`).join("")}</ul>` + (x.andre.length
      ? `<p><b>Andre aktive selskaber (${fmt(x.andre.length)}${x.flere ? " eller flere" : ""}):</b></p><ul>` + x.andre.map(a => `<li><a href="#${esc(a.cvr)}">${esc(a.navn)}</a><small>${esc([a.by, ...a.roller].filter(Boolean).join(" · "))}</small></li>`).join("") + "</ul>"
      : "<p>Har ingen roller i andre aktive selskaber.</p>") + tidlRoller(x.tidligere);
  }catch{ d.remove(); k.setAttribute("aria-expanded", "false"); if (!li.querySelector(".pfejl")) li.insertAdjacentHTML("beforeend", '<div class="andre pfejl">Rollerne kunne ikke hentes lige nu. Prøv igen om lidt.</div>'); setTimeout(() => li.querySelector(".pfejl")?.remove(), 4000); }
});

