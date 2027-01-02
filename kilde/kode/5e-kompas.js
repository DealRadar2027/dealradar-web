/* Mulighedskompasset: samler ændringer fra regnskaber, CVR og branchen for de virksomheder, man selv følger.
   Fakta og vores forslag står hver for sig. Der er ingen samlet score, og rækkefølgen er kun nyeste først.
   Virksomheder med reklamebeskyttelse er kun med, når man selv har valgt, at man kender dem. */
const KSKJUL = "dealradar_kompas";   // det, man har skjult. Kun i denne browser og kun for netop det regnskab
const EMNER = {
  invest:{navn:REGLER.emner.invest.navn, sig:["invest", "slid"], spm:"Er der planer om flere investeringer, og hvordan bliver de betalt?"},
  drift:{navn:REGLER.emner.bundet.navn, sig:["bundet", "netto", "vaekst", "vaekstek"], spm:"Hvor hurtigt betaler kunderne, og passer lageret til salget?"},
  gaeld:{navn:"Gæld og renter", sig:["gaeld", "bank", "renter", "kort", "kortgaeld"], spm:"Hvad er gælden brugt til, og er vilkårene set efter for nylig?"},
  likvid:{navn:"Likvide penge og udbytte", sig:["likvid", "likvfald", "udbytte"], spm:"Er der en plan for pengene, for eksempel investering, afdrag eller udbytte?"},
  frem:{navn:"Vækst og fremgang", regel:kFrem, spm:"Hvad ligger bag fremgangen, og hvad kræver det at fortsætte?"},
  fald:{navn:REGLER.emner.fald.navn, sig:["fald", "faldtraek"], spm:"Er det noget, der går over, og hvad gør I ved det?"},
  pres:{navn:"Flere tal peger ned", sig:["pres"], spm:"Hvad er årsagen, og hvad er planen for det næste år?"},
  branche:{navn:"Skiller sig ud i branchen", regel:kBranche, spm:"Er der en god grund til forskellen, for eksempel en anden måde at drive forretning på?"},
  ansatte:{navn:REGLER.emner.ansatte.navn, sig:["ansatte"], spm:"Hvad kræver det af plads, udstyr og nye aftaler?"},
  folk:{navn:"Ledelse og ejere", regel:x => kNyt(x, ["ledelse", "ejere"]), spm:"Hvad betyder ændringen for den retning, virksomheden vil?"},
  regnskab:{navn:"Nyt regnskab", regel:x => x.nyt && x.r && !(x.r.reklamebeskyttet && (!x.aarsag || x.aarsag === "overblik")) ? [`Regnskabet til ${dato(x.r.periode_slut)} blev offentliggjort ${dato(x.nyt)}${x.r.resultat == null || x.r.tjek_tal ? "" : `. Årets resultat er ${kr(x.r.resultat)}`}`] : [], spm:"Hvad er I mest tilfredse med i året, der gik?"},
  cvr:{navn:"Ændringer i CVR", regel:kCvr, spm:"Hvad betyder ændringen for virksomheden?"},
};
let kompasEmne = "alle", kompasSkjulte = false, kompasNyt = [], kompasB = null;
function kFrem(x){
  const p = x.p; if (!p || !x.sig) return []; const l = [];
  if (regelEmner(p).vaekst) l.push(`Bruttofortjenesten er steget fra ${kr(p.brutto_f)} til ${kr(p.brutto)}${aendr(p.brutto_f, p.brutto)}`);
  if (p.resultat_f > 0 && p.resultat >= 1.25 * p.resultat_f && p.resultat - p.resultat_f >= 500) l.push(`Årets resultat er steget fra ${kr(p.resultat_f)} til ${kr(p.resultat)}${aendr(p.resultat_f, p.resultat)}`);
  if (p.resultat_f < 0 && p.resultat >= 100) l.push(`Fra underskud på ${kr(-p.resultat_f)} til overskud på ${kr(p.resultat)}`);
  return l;
}
function kBranche(x){   // under eller over den midterste halvdel af branchen. Tallene er de samme som på virksomhedens egen side
  if (!x.sig || !x.r || x.r.soliditet == null) return [];
  const b = benchGruppe(x.r, kompasB); if (!b) return [];
  return ["sol", "afk"].flatMap(k => { const y = BENCH.find(z => z[0] === k), v = y[2](x.r, x.r.soliditet), q = b.t[k];
    return v == null || !q || v >= q[0] && v <= q[2] ? [] : [`${y[1]} er ${y[3](v)}. Halvdelen af branchen ligger mellem ${y[3](q[0])} og ${y[3](q[2])}`]; });
}
function kCvr(x){ return kNyt(x, ["kapital", "datter", "branche", "form", "adresse", "revisor", "ansatte"]); }
function kNyt(x, typer){ return x.r?.reklamebeskyttet && (!x.aarsag || x.aarsag === "overblik") ? [] : kompasNyt.filter(n => Number(n.cvr) === Number(x.cvr) && typer.includes(n.type)).map(n => `${dato(n.dato)}: ${NYT[n.type](n)}`); }
const kNoegle = (x, e) => [x.cvr, e, e === "cvr" || e === "folk" ? kompasNyt.filter(n => Number(n.cvr) === Number(x.cvr)).map(n => n.dato).sort().at(-1) : x.r?.periode_slut].join("|");
// [{x, emner:[{id, fakta}]}] for de virksomheder, der har noget at vise
function kompasLav(l){
  const skjult = laes(KSKJUL) || {};
  return l.filter(x => x.r && !x.r.proces).map(x => ({x, emner:Object.entries(EMNER).map(([id, e]) => ({id, fakta:e.regel ? e.regel(x) : (x.sig || []).filter(s => e.sig.includes(s.id)).flatMap(s => s.hvorfor), skjult:!!skjult[kNoegle(x, id)]})).filter(e => e.fakta.length)}))
    .filter(y => y.emner.length).sort((a, b) => (b.x.r.periode_slut || "").localeCompare(a.x.r.periode_slut || "") || (a.x.r.navn || "").localeCompare(b.x.r.navn || "", "da"));
}
function tegnKompas(){
  const K = $("kompas"), paa = listeVis ? mine.filter(x => (x.lister || []).includes(listeVis)) : mine, alt = kompasLav(paa), lister = alleLister();
  if (!mine.length){ K.innerHTML = '<div class="boks"><b>Kompasset følger dine virksomheder</b><p>Føj virksomheder til din watchlist. Så finder vi ændringer, der kan være værd at tale om.</p><p><a class="btn kfind" href="#soeg">Find virksomheder</a></p></div>'; return; }
  const med = alt.map(y => ({...y, emner:y.emner.filter(e => e.skjult === kompasSkjulte)})).filter(y => y.emner.length), n = id => med.filter(y => y.emner.some(e => e.id === id)).length, gemt = alt.reduce((s, y) => s + y.emner.filter(e => e.skjult).length, 0);
  if (kompasEmne !== "alle" && !n(kompasEmne)) kompasEmne = "alle";
  const vis = med.map(y => ({...y, emner:y.emner.filter(e => kompasEmne === "alle" || e.id === kompasEmne)})).filter(y => y.emner.length);
  const nej = paa.filter(x => x.r?.reklamebeskyttet && (!x.aarsag || x.aarsag === "overblik")).length, uden = paa.filter(x => x.sig == null).length - nej;
  K.innerHTML = `<p class="intro">Her er ændringer hos de virksomheder, du følger. Tallene er fakta fra regnskaber og CVR. Spørgsmålene er vores forslag.</p><details class="konto"><summary>Sådan hænger det sammen</summary><ul><li><b>I dag</b> viser, hvad der er nyt siden sidst.</li><li><b>Mine virksomheder</b> viser alle større ændringer hos dem, du følger. De samme ændringer står som “Værd at se på” hos den enkelte virksomhed.</li><li><b>Opdag nye virksomheder</b> leder efter de samme ændringer hos dem, du ikke følger endnu.</li><li><b>Mine grænser</b> er dine egne regler.</li><li><b>Mødeforberedelse</b> samler det hele for én virksomhed.</li></ul><p>Alle steder bruger de samme regler.</p></details>
    ${lister.length ? `<label class="nytl">Vis listen<select id="kompasL"><option value="">Alle mine virksomheder</option>${lister.map(l => `<option ${l === listeVis ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>` : ""}
    <div class="logknap" role="group" aria-label="Vælg emne"><button type="button" data-ke="alle" aria-pressed="${kompasEmne === "alle"}">Alle (${med.length})</button>${Object.entries(EMNER).filter(([id]) => n(id)).map(([id, e]) => `<button type="button" data-ke="${id}" aria-pressed="${kompasEmne === id}">${e.navn} (${n(id)})</button>`).join("")}</div>
    ${vis.length ? `<ul class="kompas">${vis.map(({x, emner}) => `<li data-c="${esc(x.cvr)}"><h3><a href="#${esc(x.cvr)}">${esc(x.r.navn || "CVR " + x.cvr)}</a></h3>
      <p class="note">${esc([x.r.branche, x.r.bynavn].filter(Boolean).join(" · "))}${x.r.periode_slut ? `<br>Regnskab til ${esc(dato(x.r.periode_slut))}` : ""}</p>${x.r.reklamebeskyttet ? `<p><span class="rb ro">Reklamebeskyttet</span>${x.aarsag ? ` <span class="note">${esc(AARSAG[x.aarsag])}</span>` : ""}</p>` : ""}
      ${emner.map(e => `<div class="kemne"><h4>${EMNER[e.id].navn}</h4><b class="kmrk">Fakta</b><ul>${e.fakta.map(f => `<li>${esc(f)}</li>`).join("")}</ul><b class="kmrk">Du kan spørge om</b><p>${EMNER[e.id].spm}</p><button class="link" type="button" data-ks="${e.id}">${e.skjult ? "Vis igen" : "Skjul dette"}</button></div>`).join("")}
      <p class="nytk">${nytDato(x)} <a href="#mod/${esc(x.cvr)}">Sammenlign</a></p></li>`).join("")}</ul>` : `<p>${kompasSkjulte ? "Du har ikke skjult noget her." : "Ingen store ændringer lige nu. Kompasset bliver opdateret, når der kommer nye regnskaber."}</p>`}
    ${gemt || kompasSkjulte ? `<p><button class="ghost" type="button" id="kompasS">${kompasSkjulte ? "Tilbage til listen" : `Vis skjulte (${gemt})`}</button></p>` : ""}
    <details class="konto"><summary>Sådan virker det</summary><p>Vi sammenligner det nyeste regnskab med året før. En ændring skal være stor nok, før den kommer med. De nyeste regnskaber står øverst. Der er ingen score.</p>
      <p>En ændring i et regnskab viser ikke, at virksomheden mangler noget. Det er ikke en kreditvurdering.</p>
      ${uden > 0 ? `<p>${fmt(uden)} af dine virksomheder har ikke to regnskaber, vi kan sammenligne.</p>` : ""}${nej ? `<p>${fmt(nej)} er reklamebeskyttet og kun gemt til overblik. De er ikke med her.</p>` : ""}</details>`;
}
$("kompas").addEventListener("change", e => { if (e.target.id === "kompasL"){ listeVis = e.target.value; tegnMine(); tegnKompas(); $("kompasL")?.focus(); } });
$("kompas").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, x = mine.find(y => String(y.cvr) === b.closest("[data-c]")?.dataset.c);
  if (d.ke){ kompasEmne = d.ke; tegnKompas(); $("kompas").querySelector(`[data-ke=${kompasEmne}]`)?.focus(); }
  else if (b.id === "kompasS"){ kompasSkjulte = !kompasSkjulte; kompasEmne = "alle"; tegnKompas(); $("kompasS")?.focus(); }
  else if (d.ks && x){ const s = laes(KSKJUL) || {}, k = kNoegle(x, d.ks); if (s[k]) delete s[k]; else s[k] = 1; localStorage.setItem(KSKJUL, JSON.stringify(s)); tegnKompas(); $("kompas").querySelector("[data-ke=alle]").focus(); }
  else if (d.op) nytOpAaben(b, $("kompas"));
  else if (d.gem && x){ const o = b.closest(".nytop"); gemNytDato(o, x, o.querySelector("input").value, tegnKompas); }
});
