/* Mulighedskompasset, "Opdag nye virksomheder". Rækkerne bliver fundet om natten (dealradar, muligheder.py) efter de samme regler (kilde/regler.json).
   Reklamebeskyttede og selskaber under lukning er aldrig med. Rækkefølgen er kun nyeste først. Der er ingen score. */
// [navn, fakta ud fra rækken, hvorfor det kan være relevant]. Fakta og forklaring står hver for sig på siden
const opFra = (navn, m) => `${navn} er steget fra ${kr(m.foer)} til ${kr(m.nu)}${aendr(m.foer, m.nu)}`;
const OPD = {
  invest:[REGLER.emner.invest.navn, m => opFra("Materielle anlæg", m), "Nye maskiner, biler eller bygninger bliver ofte betalt over flere år."],
  bundet:[REGLER.emner.bundet.navn, m => opFra("Varelager og penge til gode fra salg", m), "Når lager og ubetalte regninger vokser, bliver der færre penge til den daglige drift."],
  netto:[REGLER.emner.netto.navn, m => opFra("Lager og penge til gode fra salg, minus gæld til leverandører,", m), "Der er bundet flere af virksomhedens egne penge. Tallet viser kun den dag, regnskabet slutter."],
  likvid:[REGLER.emner.likvid.navn, m => `Likvide beholdninger er ${kr(m.nu)}. Det er mere end den kortfristede gæld${m.foer == null ? "" : `. Året før var de ${kr(m.foer)}${aendr(m.foer, m.nu)}`}`, "Pengene kan bruges til for eksempel investering, afdrag eller udbytte."],
  bank:[REGLER.emner.bank.navn, m => opFra("Gæld til kreditinstitutter", m), "Større lån kan betyde nye planer eller behov for at se vilkårene efter."],
  renter:[REGLER.emner.renter.navn, m => opFra("Finansielle omkostninger", m), "Lånene fylder mere i regnskabet end året før."],
  vaekst:[REGLER.emner.vaekst.navn, m => opFra("Bruttofortjenesten", m), "Vækst kræver ofte flere folk, mere lager eller nye anlæg."],
  fald:[REGLER.emner.fald.navn, m => `Årets resultat er faldet fra ${kr(m.foer)} til ${kr(m.nu)}${aendr(m.foer, m.nu)}`, "Der kan være en god grund, for eksempel en investering eller en engangsudgift."],
  udbytte:[REGLER.emner.udbytte.navn, m => `Foreslået udbytte er ${kr(m.nu)}. Året før var det ${kr(m.foer)}${aendr(m.foer, m.nu)}`, "Udbytte viser, hvad ejerne vil med pengene. Det kan også hænge sammen med et ejerskifte eller en investering."],
  ansatte:[REGLER.emner.ansatte.navn, m => `Der er ${fmt(m.nu)} ansatte mod ${fmt(m.foer)} året før${aendr(m.foer, m.nu, fmt)}`, "Flere folk kan kræve mere plads, udstyr og andre aftaler."],
  likvfald:[REGLER.emner.likvfald.navn, m => `Likvide beholdninger er faldet fra ${kr(m.foer)} til ${kr(m.nu)}${aendr(m.foer, m.nu)}`, "Pengene kan være brugt på en investering, afdrag eller udbytte."],
  kortgaeld:[REGLER.emner.kortgaeld.navn, m => opFra("Kortfristet gæld", m), "Det er gæld, der skal betales inden for et år. Den vokser ofte sammen med salget."],
  faldtraek:[REGLER.emner.faldtraek.navn, m => `Årets resultat er faldet ${m.tekst ? `${fmt(Number(m.tekst))} år i træk` : "flere år i træk"}, fra ${kr(m.foer)} til ${kr(m.nu)}${aendr(m.foer, m.nu)}`, "Der kan være en god grund, for eksempel investeringer eller et år, der var usædvanligt godt."],
  kort:[REGLER.emner.kort.navn, m => `Kortfristet gæld er ${kr(m.nu)}, og omsætningsaktiverne er ${kr(m.foer)}`, "Det kan være helt normalt, for eksempel i butikker, som får penge, før de betaler. Det kan også vise, at der er lagt penge i nye anlæg."],
  vaekstek:[REGLER.emner.vaekstek.navn, m => `Bruttofortjenesten er steget mindst ${fmt(100 * REGLER.emner.vaekst.andel)} %. Egenkapitalen er ${m.foer === m.nu ? `uændret ${kr(m.nu)}` : `faldet fra ${kr(m.foer)} til ${kr(m.nu)}${aendr(m.foer, m.nu)}`}`, "Vækst kræver ofte penge. Et fald kan også skyldes, at ejerne har fået udbytte."],
  arb:["Nyt arbejdssted", m => `${m.nu === 1 ? "Ét nyt arbejdssted" : `${fmt(m.nu)} nye arbejdssteder`} i CVR det sidste halve år: ${m.tekst.split(", ").map(x => penKommune(x)).join(", ")}`, "Virksomheden er til stede et nyt sted. Det kan også være en flytning."],
  ledelse:["Skift i ledelsen", () => "Direktionen eller bestyrelsen er ændret", "En ny ledelse kan have nye planer. Det kan også være et almindeligt skifte på en generalforsamling."],
  ejere:["Skift i ejerkredsen", () => "En ejer er kommet til, er stoppet eller har fået en anden andel", "Nye ejere kan have nye planer. Det kan også være en flytning til ejerens eget holdingselskab."],
};
const OPUDENBELOEB = ["ansatte", "arb", "ledelse", "ejere"], OPCVR = {arb:"Set første gang", ledelse:"Skiftet", ejere:"Skiftet"}, OPSIDE = 60;
const OPANS = {"1-9":[1, 9], "10-49":[10, 49], "50-249":[50, 249], "250":[250, null]}, OPBAL = {"0-5000":[0, 4999], "5000-50000":[5000, 49999], "50000-250000":[50000, 249999], "250000":[250000, null]};
const OPSENERE = ["ledelse", "ejere", "udbytte", "likvfald", "kort", "vaekstek", "kortgaeld", "faldtraek", "netto"]; let opEmner = [];   // emner, der først bliver vist, når databasen har dem (daekning.json)
let opd = null, opNr = 0, opListe = new Map(), opFlere = false, opAntal = 0, kOmraade = "mine";
function opSti(f, fra){
  const q = ["select=*", "order=offentliggjort.desc.nullslast,cvr.asc,emne.asc", `limit=${OPSIDE + 1}`, `offset=${fra}`], mm = (k, [a, b]) => { q.push(`${k}=gte.${a}`); if (b != null) q.push(`${k}=lte.${b}`); };
  if (f.emne) q.push("emne=eq." + f.emne);
  if (f.mindst && !OPUDENBELOEB.includes(f.emne)){ q.push("aendring=gte." + f.mindst); if (!f.emne) q.push(`emne=not.in.(${OPUDENBELOEB})`); }
  if (f.omr && f.omr !== "dk") q.push("kommune=" + encodeURIComponent(liste(omrKommuner(f.omr))));
  if (f.kode) q.push("branchekode=eq." + f.kode); else if (f.hoved) q.push(`or=(${[forled(f.hoved)].flat().map(x => `branchekode.like.${x}*`).join(",")})`);
  if (OPANS[f.ans]) mm("ansatte", OPANS[f.ans]); if (OPBAL[f.bal]) mm("balance", OPBAL[f.bal]);
  if (f.aar) mm("periode_slut", [f.aar + "-01-01", f.aar + "-12-31"]); if (f.dage) q.push("offentliggjort=gte." + omDage(-f.dage));
  return "muligheder?" + q.join("&");
}
async function opHent(sti){ try { return await min(sti); } catch(e){ if (!/^5/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1500)); return min(sti); } }   // et langsomt svar får ét forsøg mere
async function hentOpdag(mere = false){
  const nr = ++opNr, her = () => nr === opNr && !!login(), info = $("opInfo"), knap = $("opMere"); if (!mere){ opListe = new Map(); opAntal = 0; $("opL").innerHTML = ""; }
  info.textContent = "Henter…"; knap.disabled = true;
  try{
    const l = await opHent(opSti(opd, opAntal)); if (!her()) return;
    opFlere = l.length > OPSIDE; const side = l.slice(0, OPSIDE); opAntal += side.length;
    const nye = [...new Set(side.map(m => m.cvr))].filter(c => !opListe.has(c)), navne = {};
    if (nye.length) for (const r of await hent({select:SELECT, cvr_nummer:`in.(${nye.join(",")})`})) navne[r.cvr_nummer] = r;
    if (!her()) return;
    for (const m of side){   // den samme virksomhed står kun på listen én gang, også når den har flere ændringer
      const r = opListe.get(m.cvr)?.r || navne[m.cvr]; if (!r || r.reklamebeskyttet || r.proces || !OPCVR[m.emne] && r.periode_slut !== m.periode_slut || !OPD[m.emne]) continue;
      if (!opListe.has(m.cvr)) opListe.set(m.cvr, {r, m:[]}); const x = opListe.get(m.cvr); if (!x.m.some(y => y.emne === m.emne)) x.m.push(m);
    }
    const n = opListe.size; info.textContent = n ? `Viser ${fmt(n)} ${n === 1 ? "virksomhed" : "virksomheder"}. De nyeste står øverst.` : opFlere ? "Ingen på denne side. Tryk på Vis flere." : "Ingen passer til dine valg. Prøv et større område eller et andet emne.";
    $("opL").innerHTML = [...opListe.values()].map(({r, m}) => `<li data-c="${esc(r.cvr_nummer)}"><h3><a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "CVR " + r.cvr_nummer)}</a></h3><p class="note">${esc([r.branche, r.bynavn].filter(Boolean).join(" · "))}${r.ansatte == null ? "" : ` · ${fmt(r.ansatte)} ansatte`}</p>
      ${m.map(y => `<div class="kemne"><h4>${OPD[y.emne][0]}</h4><b class="kmrk">Fakta</b><p>${esc(OPD[y.emne][1](y))}</p><b class="kmrk">Kan være relevant, fordi</b><p>${OPD[y.emne][2]}</p><p class="note">${OPCVR[y.emne] ? `Kilde: CVR. ${OPCVR[y.emne]} ${esc(dato(y.offentliggjort))}` : `Kilde: regnskab til ${esc(dato(y.periode_slut))}, offentliggjort ${esc(dato(y.offentliggjort))}`}</p></div>`).join("")}
      <p class="nytk">${paaListe ? listeKnap(r) : ""} <a href="#moede/${esc(r.cvr_nummer)}">Mødeforberedelse</a></p></li>`).join("");
    knap.disabled = false; knap.hidden = !opFlere;
  }catch(e){ if (!her()) return; info.textContent = e.message === "OMR" ? "Vi kunne ikke finde det område. Vælg et andet." : "Listen kunne ikke hentes lige nu."; knap.hidden = knap.disabled = false; knap.textContent = "Prøv igen"; return; }
  knap.textContent = "Vis flere";
}
// Ens eget udgangspunkt. Det ligger i browseren og følger med ens login til andre enheder, når kolonnen "opstart" findes i Supabase (58_opstart.sql)
// "opsynk" betyder, at valgene i browseren også er gemt på ens login
const opSaet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
async function opFraLogin(){
  const hvem = login()?.mail; let l; try { l = await min("profiler?select=opstart"); } catch { return; }   // kan det ikke hentes, gælder valgene på enheden
  if (!hvem || login()?.mail !== hvem) return; const g = l?.[0]?.opstart;
  if (g && typeof g === "object"){ opSaet("opstart", g); opSaet("opsynk", 1); } else if (laes("opsynk")){ opSaet("opstart"); opSaet("opsynk"); }   // slettet på en anden enhed
}
async function opTilLogin(g){ try { await min("profiler?on_conflict=bruger", "POST", {opstart:g}, "resolution=merge-duplicates,return=minimal"); return true; } catch { return false; } }
const opTom = () => ({emne:"", mindst:"", omr:hjemO(), hoved:"", kode:"", ans:"", bal:"", aar:"", dage:""});
function opStart(){ const t = opTom(), g = laes("opstart") || {}; for (const k in t) if (typeof g[k] === "string") t[k] = g[k]; return t; }
function visOpStart(){
  const g = laes("opstart"), ens = !!g && Object.keys(opTom()).every(k => g[k] === opd[k]);
  $("opHusk").hidden = ens; $("opGlem").hidden = !g; $("opHuskTxt").textContent = ens ? laes("opsynk") ? "Du starter altid med disse valg, også på dine andre enheder." : "Du starter altid med disse valg på denne enhed." : g ? "Du har gemt nogle andre valg, som du starter med." : "";
}
async function tegnOpdag(){
  const O = $("opdag"); if (O.innerHTML) return; O.innerHTML = '<p role="status">Henter…</p>';
  try { await Promise.all([topKlar, listerKlar(), paaListe ? 0 : hentPaaListe()]); } catch { O.innerHTML = '<p>Siden kunne ikke hentes. Prøv igen om lidt.</p>'; return; }
  if (!login()) return; if (!opd) await opFraLogin(); if (!login()) return; opd ??= opStart();
  const aar = new Date().getFullYear(), v = (id, t, l) => `<label>${t}<select data-op2="${id}">${l.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join("")}</select></label>`;
  O.innerHTML = `<p class="intro">Her finder du virksomheder, hvor der er sket noget i det nyeste regnskab eller i CVR.</p><div class="grid opf">${v("emne", "Hvad er der sket?", [["", "Alle ændringer"], ...Object.entries(OPD).filter(([k]) => !OPSENERE.includes(k) || opEmner.includes(k)).map(([k, x]) => [k, x[0]])])}<label>Område<select data-op2="omr">${$("tSted").innerHTML}</select></label>${v("hoved", "Branche", [["", "Alle brancher"], ...HOVED.filter(([k]) => !["64-66"].includes(k))])}<label id="opKode" hidden>Underbranche<select data-op2="kode"></select></label>${v("mindst", "Beløbet er mindst", [["", "Alle beløb"], ...[500, 1000, 5000, 10000, 50000].map(x => [x, kr(x)])])}</div>
    <details class="ark"><summary>Flere valg</summary><div class="grid opf">${v("ans", "Ansatte", [["", "Alle"], ["1-9", "1 til 9"], ["10-49", "10 til 49"], ["50-249", "50 til 249"], ["250", "250 eller flere"]])}${v("bal", "Balancesum", [["", "Alle"], ["0-5000", "Under 5.000 t.DKK"], ["5000-50000", "5.000 til 50.000 t.DKK"], ["50000-250000", "50.000 til 250.000 t.DKK"], ["250000", "250.000 t.DKK eller mere"]])}${v("aar", "Regnskabet slutter i", [["", "Alle år"], ...[aar, aar - 1, aar - 2].map(x => [x, x])])}${v("dage", "Dato", [["", "Alle datoer"], ["30", "De sidste 30 dage"], ["90", "De sidste 90 dage"], ["365", "Det sidste år"]])}</div></details>
    <p class="ophusk"><button class="ghost" type="button" id="opHusk">Start altid med disse valg</button> <button class="link" type="button" id="opGlem" hidden>Slet mine gemte valg</button> <span class="note" id="opHuskTxt" role="status"></span></p>
    <p id="opInfo" role="status"></p><ul class="kompas" id="opL"></ul><p><button class="ghost" type="button" id="opMere" hidden>Vis flere</button></p>
    <details class="konto"><summary>Sådan virker det</summary><p>Vi sammenligner det nyeste regnskab med året før. En ændring skal være stor nok, før den kommer med:</p><ul>${Object.keys(REGLER.emner).filter(k => !OPSENERE.includes(k) || opEmner.includes(k)).map(k => `<li><b>${REGLER.emner[k].navn}:</b> ${regelTekst(k)}</li>`).join("")}</ul>
      <p>Med er almindelige driftsselskaber med to hele regnskabsår i danske kroner. Reklamebeskyttede er ikke med her. Det er banker, holdingselskaber og hele koncerner heller ikke.</p>${opEmner.includes("ledelse") ? "<p>Skift i ledelse og ejere er fra de sidste 90 dage. Vi gemmer kun datoen og ikke hvem. Navnene kan du se på virksomhedens egen side.</p>" : "<p>Ændringer i ledelse og ejere viser vi kun for virksomheder på din watchlist.</p>"}<p>En ændring viser ikke, at virksomheden mangler noget. Det er ikke en kreditvurdering.</p></details>`;
  for (const s of O.querySelectorAll("[data-op2]")) if (s.dataset.op2 !== "kode"){ s.value = opd[s.dataset.op2]; if (s.selectedIndex < 0) s.value = opd[s.dataset.op2] = s.options[0].value; }   // et gemt valg, der ikke findes mere, bliver sprunget over
  opUnder(); visOpStart(); hentOpdag();
}
function opUnder(){
  const K = $("opKode"), l = opd.hoved ? iHoved(opd.hoved) : []; K.hidden = l.length < 2; K.querySelector("select").innerHTML = `<option value="">Hele gruppen</option>${l.map(x => `<option value="${x.v}">${esc(x.navn)}</option>`).join("")}`; K.querySelector("select").value = opd.kode; if (K.querySelector("select").selectedIndex < 0) K.querySelector("select").value = opd.kode = "";
  $("opdag").querySelector("[data-op2=mindst]").closest("label").hidden = OPUDENBELOEB.includes(opd.emne);
}
$("opdag").addEventListener("change", e => { const k = e.target.dataset.op2; if (!k) return; opd[k] = e.target.value; if (k === "hoved") opd.kode = ""; opUnder(); visOpStart(); hentOpdag(); });
$("opdag").addEventListener("click", async e => {
  if (e.target.id === "opMere") return hentOpdag(opAntal > 0);
  if (e.target.id === "opHusk"){ const g = {...opd}, hvem = login()?.mail; e.target.disabled = true; $("opHuskTxt").textContent = "Gemmer…"; const ok = await opTilLogin(g); e.target.disabled = false; if (!hvem || login()?.mail !== hvem) return; opSaet("opstart", g); opSaet("opsynk", ok ? 1 : null); visOpStart(); $("opGlem").focus(); return; }
  if (e.target.id === "opGlem"){ if (laes("opsynk")){ e.target.disabled = true; const ok = await opTilLogin(null); e.target.disabled = false; if (!login()) return; if (!ok){ $("opHuskTxt").textContent = "Valgene blev ikke slettet. Prøv igen om lidt."; return; } } opSaet("opstart"); opSaet("opsynk"); visOpStart(); $("opHuskTxt").textContent = "Dine gemte valg er slettet."; $("opHusk").focus(); return; }
  const k = e.target.closest("[data-gem]"), x = k && opListe.get(Number(k.dataset.gem)); if (!x) return;
  k.disabled = true; k.textContent = "Gemmer…";
  try { await gemPaaListe(x.r); } catch(f){ if (f.message !== "409"){ k.disabled = false; k.textContent = "Ikke gemt. Prøv igen"; return; } }
  paaListe?.add(x.r.cvr_nummer); k.textContent = "★ På din watchlist"; opNyGemt = true;
});
let opNyGemt = false;   // så "Mine virksomheder" bliver hentet igen
function visOmraade(o){
  kOmraade = o; for (const b of $("kOmr").querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.o === o);
  $("kompas").hidden = o !== "mine"; $("opdag").hidden = o !== "opdag"; $("graenser").hidden = o !== "graenser"; if (o === "opdag") tegnOpdag(); else if (o === "graenser") tegnGraenser(); else if (opNyGemt){ opNyGemt = false; visMine(); }
}
$("kOmr").addEventListener("click", e => { const o = e.target.closest("[data-o]")?.dataset.o; if (o) visOmraade(o); });
