
/* "Hvorfor er den ikke med?": prøver ét krav ad gangen på den valgte virksomhed med præcis den samme søgning som listen. */
const HVPROC = v => v == null ? "ikke oplyst" : fmt(v) + " %", HVTAL = f => r => r.tjek_tal ? "skjult, fordi regnskabet ser forkert ud" : r[f] == null ? "ikke oplyst" : kr(r[f]);
const HVNU = {   // det, virksomheden selv har. Vises ved siden af kravet
  q:r => r.navn, branche:r => r.branche ? `${r.branche} (${r.branchekode})` : "ingen branche oplyst", uden:r => `${r.branche} (${r.branchekode})`, form:r => r.form, udenForm:r => r.proces ? PROCES[r.proces] || r.form : r.form,
  sted:r => [r.postnr, r.bynavn].filter(Boolean).join(" ") || "ikke oplyst", omr:r => r.kommune ? penKommune(r.kommune) : "ikke oplyst",
  minBrutto:HVTAL("brutto"), maxBrutto:HVTAL("brutto"), minRes:HVTAL("resultat"), maxRes:HVTAL("resultat"), positiv:HVTAL("resultat"), minEk:HVTAL("egenkapital"), minBal:HVTAL("balance"), maxBal:HVTAL("balance"), minEbit:HVTAL("ebit"), minLikvider:HVTAL("likvider"), minPapir:HVTAL("papirer"),
  minSol:r => HVPROC(r.soliditet), minVaekst:r => HVPROC(r.vaekst), minResV:r => r.res_vaekst == null ? "årene kan ikke sammenlignes" : HVPROC(r.res_vaekst), traek:r => r.overskud_aar == null ? "årene kan ikke sammenlignes" : `${r.overskud_aar} år, som vi kan se`,
  minLikv:r => HVPROC(r.likv), minAfk:r => HVPROC(r.afk), minGaeldV:r => r.gaeld_vaekst == null ? "årene kan ikke sammenlignes" : HVPROC(r.gaeld_vaekst), minAnlV:r => r.anlaeg_vaekst == null ? "årene kan ikke sammenlignes" : HVPROC(r.anlaeg_vaekst), minBankV:r => r.bank_vaekst == null ? "årene kan ikke sammenlignes" : HVPROC(r.bank_vaekst), minLagerV:r => r.lager_vaekst == null ? "årene kan ikke sammenlignes" : HVPROC(r.lager_vaekst),
  minAns:r => r.ansatte == null ? "ikke oplyst" : fmt(r.ansatte), maxAns:r => r.ansatte == null ? "ikke oplyst" : fmt(r.ansatte), bank:r => r.bank?.length ? r.bank.join(", ") : "ingen bank fundet i årsrapporten",
  fraAar:r => r.startdato ? dato(r.startdato) : "ikke oplyst", tilAar:r => r.startdato ? dato(r.startdato) : "ikke oplyst", klasse:r => r.klasse || "ikke oplyst", fra:r => r.periode_slut ? dato(r.periode_slut) : "intet regnskab",
  off:r => r.offentliggjort ? dato(r.offentliggjort) : "intet regnskab", syv:r => r.offentliggjort ? dato(r.offentliggjort) : "intet regnskab", tredive:r => r.offentliggjort ? dato(r.offentliggjort) : "intet regnskab",
  regnskab:() => "vi har ikke et regnskab", skjul:() => "den er reklamebeskyttet", gemte:() => "den er ikke gemt"};
// Derfor passer den: kravet og virksomhedens eget tal ved siden af hinanden
const HVJA = {regnskab:r => r.periode_slut ? "til " + dato(r.periode_slut) : "ja", skjul:() => "den er ikke reklamebeskyttet", gemte:() => "den er gemt", arb:() => "adresse eller arbejdssted passer", bib:r => r.branche || "ja"};
const passer = (f, r) => kravDele(f).map(([id, t]) => { const k = id.split(":")[0]; return `<li><b>${esc(t)}</b><span>Virksomheden: ${esc((HVJA[k] || HVNU[k])?.(r) ?? "passer")}</span></li>`; }).join("");
let hvNr = 0;
async function hvorforIkke(cvr){
  const S = $("hvSvar"), nr = ++hvNr, f = readForm(), en = {cvr_nummer:"eq." + cvr}; S.innerHTML = '<p class="note">Undersøger…</p>';
  try{
    await listerKlar(); if (f.omr) await topKlar.catch(() => {});
    const r = (await hent({select:"*", ...en}))[0]; if (nr !== hvNr) return;
    if (!r){ S.innerHTML = "<p>Den er ikke aktiv i CVR, eller også findes nummeret ikke. Derfor er den ikke på listen.</p>"; return; }
    // Et arbejdssted kan kun prøves sammen med stedet
    const krav = kravDele(f).filter(([id]) => id !== "arb" && id !== "bib"), svar = await Promise.all(krav.map(async ([id]) => {
      const [felt, del] = id.split(/:(.*)/s), kun = {[felt]:del ?? f[felt]}; if (["sted", "omr"].includes(felt)){ kun.arb = f.arb; kun.km = felt === "sted" ? f.km : ""; } if (felt === "branche") kun.bib = f.bib;
      const p = buildQuery(fuldForm(kun), true); p.append("cvr_nummer", en.cvr_nummer); p.set("select", "cvr_nummer"); p.delete("order");
      return (await (await igen(() => api(p, {}, "radar_alle", null))).json()).length > 0;
    }));
    if (nr !== hvNr) return;
    const nej = krav.filter((_, i) => !svar[i]), navn = `<a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "CVR " + r.cvr_nummer)}</a>`;
    S.innerHTML = nej.length ? `<p>${navn} er ikke med, fordi ${nej.length === 1 ? "ét krav" : nej.length + " krav"} ikke passer:</p><ul class="hvl">${nej.map(([id, t]) => `<li><b>${esc(t)}</b><span>Virksomheden: ${esc(HVNU[id.split(":")[0]]?.(r) ?? "passer ikke")}</span><button type="button" class="link" data-fjern="${esc(id)}">Fjern kravet</button></li>`).join("")}</ul>`
      : kunNye ? `<p>${navn} passer til alle krav, men listen viser kun det, der er nyt siden sidst.</p>` : `<p>${navn} passer til alle dine krav, så den er på listen. Den kan ligge længere nede.</p><ul class="hvl">${passer(f, r)}</ul>`;
  }catch{ if (nr === hvNr) S.innerHTML = "<p>Det kunne ikke undersøges lige nu. Prøv igen om lidt.</p>"; }
}
forslagTil($("hvQ"), r => { $("hvQ").value = r.navn || r.cvr; hvorforIkke(r.cvr); });
$("hvForm").addEventListener("submit", e => {
  e.preventDefault(); const c = $("hvQ").value.replace(/\s/g, "");
  if (/^\d{8}$/.test(c)) hvorforIkke(c); else $("hvSvar").innerHTML = '<p class="note">Vælg en virksomhed fra forslagene, eller skriv et CVR-nummer på 8 cifre.</p>';
});
$("hvSvar").addEventListener("click", e => { if (e.target.closest("[data-fjern]")) $("hvSvar").innerHTML = ""; });
