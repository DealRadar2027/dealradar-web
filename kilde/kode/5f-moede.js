/* ---------- Mødeforberedelse (#moede/12345678): én side med det, vi ved om virksomheden. Kun efter login ----------
   Alt er faste regler og de samme tal som på resten af siden. Et spørgsmål kommer kun med, når der er en oplysning bag det, og den står lige over.
   Reklamebeskyttede får kun fakta, medmindre brugeren selv har valgt, at de kender hinanden. Intet bliver gemt. */
const MOEDE = /^#moede\/(\d{8})$/;
let moNr = 0, pNaeste = null;   // pNaeste: den fane, virksomhedens side skal åbne på
const moKort = (id, t, h) => `<section class="boks mo" id="mo-${id}"><h3>${t}</h3>${h}</section>`;
const moVent = '<p class="note" role="status">Henter…</p>', moFejl = '<p>Kunne ikke hentes lige nu. Prøv igen om lidt.</p>';
const moTal = l => `<div class="tal">${l.map(([a, b, neg]) => `<div><small>${a}</small><b class="${neg ? "neg" : ""}">${esc(b)}</b></div>`).join("")}</div>`;
// [{fakta, spm}] ud fra det nyeste regnskab. Emnerne er dem fra Mulighedskompasset
function moSpoergsmaal(r, g, soli, likv, emner, nyt){
  const u = emner.map(e => ({fakta:e.fakta[0], spm:EMNER[e.id].spm})), f = resultatFoer(r, g), har = id => emner.some(e => e.id === id), nu = r.resultat;
  if (!r.tjek_tal && !har("pres") && !har("fald")){
    if (nu < 0 && nu != null) u.push({fakta:`Årets resultat er ${kr(nu)}`, spm:"Hvad var årsagen, og hvad er planen?"});
    else if (nu != null && f > 0 && nu < .9 * f) u.push({fakta:`Årets resultat er faldet fra ${kr(f)} til ${kr(nu)}`, spm:"Hvad har ændret sig?"});
    if (likv != null && likv < 100 && !erBank(r)) u.push({fakta:`Likviditetsgraden er ${fmt(Math.round(likv))} %. Den kortfristede gæld er altså større end omsætningsaktiverne`, spm:"Er der perioder, hvor pengene er stramme?"});
  }
  if (!r.tjek_tal && soli != null && soli < 20 && !erBank(r)) u.push({fakta:`Soliditetsgraden er ${soli.toLocaleString("da-DK", {maximumFractionDigits:1})} %`, spm:"Hvad er jeres mål for egenkapitalen?"});
  if (!har("ansatte") && g.ansatte_forrige > 0 && steget(g.ansatte_forrige, g.ansatte, REGLER.emner.ansatte.andel, REGLER.emner.ansatte.mindst)) u.push({fakta:`Der er ${fmt(g.ansatte)} ansatte mod ${fmt(g.ansatte_forrige)} året før`, spm:"Hvordan går det med at følge med, og hvad kræver den næste vækst?"});
  for (const [type, spm] of [["ledelse", "Hvad betyder ændringen for den retning, I vil?"], ["ejere", "Hvad betyder den nye ejerkreds for planerne?"]]){ const n = nyt.find(x => x.type === type); if (n) u.push({fakta:`${dato(n.dato)}: ${NYT[type](n)}`, spm}); }
  return u;
}
function moAar(r, g, hist){
  if (!r.periode_slut || r.tjek_tal || val(r) && !omregnet(r) || !hist || !harAar(hist)) return "";
  const {rk} = femRaekker(r, g, hist), l = rk.filter(x => x.v.some(v => v != null)); if (l.length < 2) return "";
  const c = v => `<td class="${v < 0 ? "neg" : ""}">${esc(v == null ? "Ikke oplyst" : fmt(Math.round(v)))}</td>`, kort = l.filter(x => x.md && Math.abs(x.md - 12) > 1);
  return `<table class="aet"><thead><tr><th scope="col">t.DKK</th><th scope="col">Resultat</th><th scope="col">Egenkapital</th><th scope="col">Soliditet</th></tr></thead><tbody>${[...l].reverse().map(x => `<tr><th scope="row">${x.y}</th>${c(x.v[0])}${c(x.v[1])}<td class="${x.v[2] < 0 ? "neg" : ""}">${x.v[2] == null ? "Ikke oplyst" : fmt(Math.round(x.v[2])) + " %"}</td></tr>`).join("")}</tbody></table>${kort.length ? `<p class="note">${kort.map(x => `Regnskabet for ${x.y} dækker ${x.md} måneder`).join(". ")}.</p>` : ""}${new Set(l.map(x => x.k)).size > 1 ? '<p class="note">Nogle år dækker hele koncernen, og andre kun selskabet selv.</p>' : ""}`;
}
// Hvad er sket siden det sidste møde, der er holdt? Kun mødets dato bliver brugt, ikke noten. Uden et møde vises feltet ikke
function moSiden(k, r, g, nyt){
  const m = k?.kunde_noter?.filter(n => n.type === "moede" && n.moede_tid && Date.parse(n.moede_tid) < Date.now()).map(n => n.moede_tid).sort((a, b) => Date.parse(a) - Date.parse(b)).pop(); if (!m) return "";
  const dag = lokalDag(m), u = nyt.filter(n => n.dato > dag).slice(0, 8).map(n => `${dato(n.dato)}: ${NYT[n.type](n)}`), off = (r.periode_slut && g.periode_slut === r.periode_slut && g.offentliggjort || r.offentliggjort || "").slice(0, 10), f = resultatFoer(r, g);
  if (off > dag) u.unshift(`${dato(off)}: Nyt regnskab til ${dato(r.periode_slut)}${r.tjek_tal || r.resultat == null || val(r) && !omregnet(r) ? "" : `. Årets resultat er ${kr(r.resultat)}${f == null ? "" : ` mod ${kr(f)} året før`}`}`);
  return moKort("siden", `Siden jeres møde ${esc(dato(dag))}`, `${u.length ? `<b class="kmrk">Fakta</b><ul>${u.map(y => `<li>${esc(y)}</li>`).join("")}</ul>` : "<p>Vi har ikke set nyt om virksomheden siden da.</p>"}<p class="note">Datoen er fra din egen log. ${dag < omDage(-365) ? "Ud over regnskabet viser vi kun ændringer fra det seneste år. " : ""}Vi ser kun ændringer, der er sket, efter du begyndte at følge virksomheden.</p>`);
}
async function visMoede(cvr){
  const M = $("moede"), nr = ++moNr, her = () => nr === moNr && location.hash === "#moede/" + cvr && !!login(), top = `<p><a class="tilbage" href="#${cvr}">← Til virksomheden</a></p><h2 id="moT" tabindex="-1">Mødeforberedelse</h2>`;
  document.title = "Mødeforberedelse · Regnskabskompasset";
  if (!login()){ localStorage.setItem(RETUR, JSON.stringify({h:"#moede/" + cvr, t:Date.now(), f:readForm(), sort})); M.innerHTML = top + '<p>Log ind for at samle oplysningerne til dit møde. Det er gratis.</p><p><a class="btn" href="#raadgiver">Log ind eller opret dig</a></p>'; return; }
  M.innerHTML = top + moVent;
  let r, g, likv, hist, k, p, nyt;
  try{
    const q = {select:"*", cvr_nummer:"eq." + cvr}, [a, b, l, h, ku, po, ny, B] = await Promise.all([hent(q), hent(q, "radar").catch(() => []), hent(q, "radar_likviditet").catch(() => []), hent({select:"valuta,aar", cvr:"eq." + cvr}, "regnskab_historik").catch(() => []),
      min(`kunder?select=id,aarsag,opfoelg,lister,kunde_noter(type,moede_tid)&cvr=eq.${cvr}&kunde_noter.type=eq.moede&kunde_noter.order=moede_tid.desc.nullslast&kunde_noter.limit=20`).catch(() => []), hentPoster([Number(cvr)]), min(`nyheder?select=cvr,dato,type,foer,efter&cvr=eq.${cvr}&dato=gte.${omDage(-365)}&order=dato.desc&limit=30`).catch(() => []), hentTop("benchmark").catch(() => null), hentGraenser()]);
    r = a[0] || await hentFirma(cvr); g = b[0] || {}; likv = l.find(x => x.periode_slut === g.periode_slut)?.likviditetsgrad; hist = h[0]; k = ku[0]; p = po[cvr]; nyt = ny.filter(x => NYT[x.type] && Number(x.cvr) === Number(cvr)); kompasB ??= B;
  }catch(e){ if (nr !== moNr) return; if (!login()) return visMoede(cvr); M.innerHTML = top + `<p role="alert">${e === 404 ? "Vi kan ikke finde virksomheden." : "Oplysningerne kunne ikke hentes lige nu."}</p>${e === 404 ? "" : '<p><button class="btn" type="button" id="moIgen">Prøv igen</button></p>'}`; if ($("moIgen")) $("moIgen").onclick = () => visMoede(cvr); return; }
  if (!her()) return;
  if (r.periode_slut && g.periode_slut !== r.periode_slut) g = {...g, resultat_forrige:null, ansatte_forrige:null};
  const skjult = r.tjek_tal || val(r), kb = v => v == null && skjult && !omregnet(r) ? "Skjult" : kr(v), andel = (a, b) => a == null || !(b > 0) || r.tjek_tal ? null : 100 * a / b, bal = r.balance ?? g.balance;
  const soli = andel(r.egenkapital, bal), pr = v => v == null ? "Ikke oplyst" : v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %", lukket = r.reklamebeskyttet && (!k?.aarsag || k.aarsag === "overblik");
  const x = {cvr:Number(cvr), r, p, aarsag:k?.aarsag, sig:signaler(r, p, k?.aarsag)}, emner = lukket || r.proces ? [] : Object.entries(EMNER).filter(([id]) => !["cvr", "folk", "regnskab"].includes(id)).map(([id, e]) => ({id, fakta:e.regel ? e.regel(x) : (x.sig || []).filter(s => e.sig.includes(s.id)).flatMap(s => s.hvorfor)})).filter(e => e.fakta.length);
  const spm = lukket || r.proces ? [] : moSpoergsmaal(r, g, soli, likv, emner, nyt); if (k && !lukket && !r.proces) for (const y of gRamt({cvr, r, p, lister:k.lister})) spm.push({fakta:`Din egen grænse: ${gTekst(y.g)}. Nu er tallet ${gTal(y.nu, y.g.felt)}`, spm:"Er det stadig sådan i dag?"});
  const bg = r.periode_slut && !r.tjek_tal && !erBank(r) && benchGruppe(r, kompasB), bl = bg ? BENCH.map(y => [y, y[2](r, soli, g), bg.t[y[0]]]).filter(([, v, q]) => v != null && q) : [];
  const f = resultatFoer(r, g), nej = '<p>Virksomheden har sagt nej tak til reklame. Derfor viser vi kun fakta her. Kender I allerede hinanden, så vælg det under Noter.</p>';
  M.innerHTML = `${top}<p class="kdu">${esc(r.navn || "Ukendt")}</p><p class="intro">Her er det, vi ved om virksomheden. Fakta og vores forslag står hver for sig.</p>
    ${(n => n ? `<p id="moNaeste"><b>Næste møde:</b> ${esc(moedeTekst(n.moede_tid))}</p>` : "")(naesteMoede(k?.kunde_noter))}
    <div class="logknap"><button class="btn" type="button" id="moNote">Skriv en note</button><a class="btn ghost" href="#koncern/${esc(cvr)}">Koncerndiagram</a></div>
    <div class="mogrid">
    ${moSiden(k, r, g, nyt)}
    ${moKort("stam", "Virksomheden", `<ul class="kdp">${[["Branche", r.branche], ["Sted", [r.postnr, r.bynavn].filter(Boolean).join(" ")], ["Selskabsform", r.form], ["Startet", dato(r.startdato)], ["CVR", cvr], [r.klasse === "IFRS" ? "Ansatte i selve selskabet" : "Ansatte", r.ansatte == null ? "" : fmt(r.ansatte)]].map(([a, b]) => `<li><small>${a}</small>${esc(b || "Ikke oplyst")}</li>`).join("")}</ul>${r.reklamebeskyttet ? '<p><span class="rb ro">Reklamebeskyttet</span></p>' : ""}${PROCES[r.proces] ? `<p>${procesMaerke(r)} Kilde: CVR.</p>` : ""}${k ? `<p class="note">På din watchlist${k.opfoelg ? `. Følg op ${esc(dato(k.opfoelg))}` : ""}</p>` : ""}`)}
    ${moKort("ejere", "Ejere og ledelse", moVent)}
    ${moKort("tal", r.periode_slut ? `Seneste regnskab, til ${esc(dato(r.periode_slut))}` : "Seneste regnskab", r.periode_slut ? moTal([["Årets resultat", kb(r.resultat), r.resultat < 0], ["Året før", f == null ? "Ikke oplyst" : kr(f), f < 0], ["Egenkapital", kb(r.egenkapital), r.egenkapital < 0], ["Balancesum", kb(bal)], ...(erBank(r) ? [] : [["Bruttofortjeneste", kb(r.brutto)], ["EBIT", kb(r.ebit), r.ebit < 0]])]) + (r.klasse === "IFRS" ? '<p class="note">Tallene dækker hele koncernen.</p>' : "") : "<p>Vi har ikke et regnskab med tal.</p>")}
    ${moKort("noegle", "Nøgletal", r.periode_slut ? moTal([["Soliditetsgrad", r.tjek_tal ? "Skjult" : pr(soli), soli < 0], ...(erBank(r) ? [] : [["Likviditetsgrad", r.tjek_tal ? "Skjult" : pr(likv ?? null)], ["Overskudsgrad", r.tjek_tal ? "Skjult" : pr(andel(r.ebit, r.omsaetning))], ["Afkastningsgrad", r.tjek_tal ? "Skjult" : pr(andel(r.ebit, bal))]])]) + '<p class="note">Flere nøgletal og regnestykkerne finder du under Regnskab.</p>' : "<p>Ikke oplyst</p>")}
    ${(h => h && moKort("aar", "Udviklingen år for år", h))(moAar(r, g, hist))}
    ${moKort("bank", "Bankforbindelse", r.bank?.length ? `<p><b>${esc(r.bank.join(" og "))}</b></p><p class="note">Står i årsrapporten for ${esc((r.bank_slut || "").slice(0, 4))}. Den kan være skiftet siden.</p>` : '<p>Ikke oplyst</p><p class="note">De fleste virksomheder skriver ikke deres bank i årsrapporten.</p>')}
    ${bl.length ? moKort("branche", "Sammenlignet med branchen", `<ul class="bench">${bl.map(y => benchRaekke(...y, {...bg, kode:r.branchekode, aar:r.periode_slut.slice(0, 4)})).join("")}</ul>`) : ""}
    ${moKort("aendr", "Væsentlige ændringer", `<b class="kmrk">Fakta</b>${nyt.length ? `<ul>${nyt.slice(0, 8).map(n => `<li>${esc(dato(n.dato))}: ${esc(NYT[n.type](n))}</li>`).join("")}</ul>` : ""}<div id="moAn">${r.periode_slut && !erBank(r) && !r.tjek_tal ? moVent : nyt.length ? "" : "<p>Vi har ikke fundet nogen.</p>"}</div>`)}
    ${moKort("anl", "Mulige anledninger til en snak", lukket ? nej : emner.length ? emner.map(e => `<div class="kemne"><h4>${EMNER[e.id].navn}</h4><b class="kmrk">Fakta</b><ul>${e.fakta.map(y => `<li>${esc(y)}</li>`).join("")}</ul></div>`).join("") + '<p class="note">En ændring i regnskabet viser ikke, at virksomheden mangler noget.</p>' : `<p>${r.proces ? "Virksomheden er under lukning eller rekonstruktion. Derfor viser vi ingen." : "Vi fandt ingen store ændringer i det nyeste regnskab."}</p>`)}
    ${moKort("spm", "Forslag til spørgsmål", lukket ? '<p class="note">Vises kun, når I kender hinanden.</p>' : spm.length ? `<ol class="mospm">${spm.map(y => `<li><b>${esc(y.spm)}</b><small>Fordi: ${esc(y.fakta)}</small></li>`).join("")}</ol><p class="note">Spørgsmålene er vores forslag. De bliver valgt efter faste regler ud fra oplysningen under hvert af dem.</p>` : "<p>Der er ikke noget i tallene, der giver et særligt spørgsmål.</p>")}
    </div><p class="note">Kilder: CVR og offentliggjorte regnskaber hos Erhvervsstyrelsen. Det er ikke en kreditvurdering.</p>`;
  $("moNote").onclick = () => { pNaeste = "noter"; location.hash = "#" + cvr; };
  $("moT").focus({preventScroll:true});
  fetch(`${SUPABASE_URL}/functions/v1/clever-api?cvr=${cvr}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)}).then(s => s.status === 404 ? {} : s.ok ? s.json() : Promise.reject()).then(d => {
    if (!her()) return; const n = (t, l, f2) => l?.length ? `<h4>${t}</h4><ul class="kdp">${l.map(y => `<li>${y.cvr ? `<a href="#${esc(y.cvr)}">${esc(y.navn)}</a>` : esc(y.navn)}<small>${esc(f2(y))}</small></li>`).join("")}</ul>` : "";
    $("mo-ejere").innerHTML = "<h3>Ejere og ledelse</h3>" + ((n("Legale ejere", d.ejere, y => `Kapital ${oplyst(y.andel)} · stemmer ${oplyst(y.stemmer)}`) + GRUPPER.filter(([y]) => y !== "stiftere").map(([y, t]) => n(t, d[y], z => z.rolle || "")).join("")) || "<p>CVR oplyser ingen.</p>") + '<p class="note">Hentet fra CVR lige nu. Bliver ikke gemt.</p>';
  }).catch(() => { if (her()) $("mo-ejere").innerHTML = "<h3>Ejere og ledelse</h3>" + moFejl; });
  if (r.periode_slut && !erBank(r) && !r.tjek_tal) fetch(`${HR_URL}?cvr=${cvr}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(40000)}).then(s => s.ok ? s.json() : Promise.reject()).then(d => {
    if (!her()) return; const s = d.saet[hrArt(d)], A = $("moAn"); if (!s){ A.innerHTML = nyt.length ? "" : "<p>Regnskabet findes ikke som datafil.</p>"; return; }
    const a = anTal(s), l = hrLige(s, 0) ? ANALYSE.flatMap(y => y.kom(a).slice(0, y.id === "indtjening" ? 2 : 1)) : [];
    A.innerHTML = l.length ? `<ul>${l.map(y => `<li>${esc(y)}</li>`).join("")}</ul><p class="note">Regnskab til ${esc(dato(s.aar[0].slut))} mod året før.</p>` : nyt.length ? "" : "<p>De to nyeste regnskaber kan ikke sammenlignes.</p>";
  }).catch(() => { if (her()) $("moAn").innerHTML = '<p class="note">Regnskabets poster kunne ikke hentes lige nu.</p>'; });
}
