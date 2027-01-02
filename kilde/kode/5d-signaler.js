
/* Grænserne for de emner, databasen også finder, står i kilde/regler.json og bliver brugt af 5c2-regler.js.
   "Værd at se på": regler, der finder ændringer i to regnskaber i træk. Kun i Watchlist, når man er logget ind.
   Det er fakta med en forklaring, ikke en vurdering af, om virksomheden er god eller dårlig. P er en række fra radar_poster (1.000, regnskabets valuta). */
const SIGNALER = [
  {id:"pres", navn:"Flere tal peger ned", f:P => {
    const l = [];
    if (P.resultat < 0 && P.resultat_f < 0) l.push(`Underskud to år i træk: ${P.kr(P.resultat_f)} og ${P.kr(P.resultat)}`);
    if (P.egenkapital < 0) l.push(`Egenkapitalen er negativ: ${P.kr(P.egenkapital)}`);
    if (P.omsaetningsaktiver != null && P.kortfristet_gaeld > 0 && P.omsaetningsaktiver < .8 * P.kortfristet_gaeld) l.push(`Den kortfristede gæld er større end omsætningsaktiverne: ${P.kr(P.kortfristet_gaeld)} mod ${P.kr(P.omsaetningsaktiver)}`);
    if (P.brutto_f > 0 && P.brutto != null && P.brutto < .8 * P.brutto_f) l.push(`Bruttofortjenesten er faldet fra ${P.kr(P.brutto_f)} til ${P.kr(P.brutto)}${aendr(P.brutto_f, P.brutto)}`);
    return l.length > 1 && l; }},
  {id:"likvid", navn:REGLER.emner.likvid.navn, f:P => P.R.likvid &&
    [`Likvide beholdninger er ${P.kr(P.likvider)}. Det er ${Math.round(100 * P.likvider / P.balance)} % af balancen og mere end den kortfristede gæld`]},
  {id:"gaeld", navn:"Gælden er steget", f:P => { const a = P.balance_f - P.egenkapital_f, b = P.balance - P.egenkapital; return P.har("balance", "egenkapital") && steget(a, b, .25, 500) &&
    [`Gæld og hensættelser er steget fra ${P.kr(a)} til ${P.kr(b)}${aendr(a, b)}`, ...(P.R.kortgaeld ? [`Heraf kortfristet gæld: fra ${P.kr(P.kortfristet_gaeld_f)} til ${P.kr(P.kortfristet_gaeld)}${aendr(P.kortfristet_gaeld_f, P.kortfristet_gaeld)}`] : []), ...(P.har("bankgaeld") && P.bankgaeld > P.bankgaeld_f ? [`Heraf gæld til kreditinstitutter: fra ${P.kr(P.bankgaeld_f)} til ${P.kr(P.bankgaeld)}${aendr(P.bankgaeld_f, P.bankgaeld)}`] : [])]; }},
  {id:"bundet", navn:REGLER.emner.bundet.navn, f:P => { const n = ["varelager", "debitorer"].filter(k => P.har(k)), x = P.R.bundet; return x &&
    [`${n.length > 1 ? "Varelager og penge til gode fra salg" : n[0] === "varelager" ? "Varelageret" : "Penge til gode fra salg"} er steget fra ${P.kr(x[0])} til ${P.kr(x[1])}${aendr(x[0], x[1])}`]; }},
  {id:"netto", navn:REGLER.emner.netto.navn, f:P => { const x = P.R.netto; return x &&
    [`Lager og penge til gode fra salg, minus gæld til leverandører, er steget fra ${P.kr(x[0])} til ${P.kr(x[1])}${aendr(x[0], x[1])}`,
      ...[["debitorer", "Penge til gode fra salg"], ["varelager", "Varelager"], ["leverandoerer", "Gæld til leverandører"]].map(([k, n]) => `${n}: fra ${P.kr(P[k + "_f"])} til ${P.kr(P[k])}${aendr(P[k + "_f"], P[k])}`)]; }},
  {id:"bank", navn:REGLER.emner.bank.navn, f:P => P.R.bank && !(P.har("balance", "egenkapital") && steget(P.balance_f - P.egenkapital_f, P.balance - P.egenkapital, .25, 500)) &&   // ellers står bankgælden allerede under "Gælden er steget"
    [`Gæld til kreditinstitutter er steget fra ${P.kr(P.bankgaeld_f)} til ${P.kr(P.bankgaeld)}${aendr(P.bankgaeld_f, P.bankgaeld)}`]},
  {id:"fald", navn:REGLER.emner.fald.navn, f:P => P.R.fald && !P.R.faldtraek && [`Årets resultat er faldet fra ${P.kr(P.resultat_f)} til ${P.kr(P.resultat)}${aendr(P.resultat_f, P.resultat)}`]},
  {id:"ansatte", navn:REGLER.emner.ansatte.navn, f:P => P.R.ansatte && [`Der er ${fmt(P.ansatte)} ansatte mod ${fmt(P.ansatte_f)} året før${aendr(P.ansatte_f, P.ansatte, fmt)}`]},
  {id:"renter", navn:REGLER.emner.renter.navn, f:P => P.R.renter && [`Finansielle omkostninger er steget fra ${P.kr(P.renter_f)} til ${P.kr(P.renter)}${aendr(P.renter_f, P.renter)}`]},
  {id:"invest", navn:REGLER.emner.invest.navn, f:P => P.R.invest && [`Materielle anlæg er steget fra ${P.kr(P.anlaeg_f)} til ${P.kr(P.anlaeg)}${aendr(P.anlaeg_f, P.anlaeg)}`]},
  {id:"udbytte", navn:REGLER.emner.udbytte.navn, f:P => P.R.udbytte && [`Foreslået udbytte er ${P.kr(P.udbytte)}. Året før var det ${P.kr(P.udbytte_f)}${aendr(P.udbytte_f, P.udbytte)}`]},
  {id:"slid", navn:"Anlæggene bliver mindre værd", f:P => P.har("anlaeg") && P.afskrivninger >= 250 && P.anlaeg_f >= 1000 && P.anlaeg < .8 * P.anlaeg_f &&
    [`Materielle anlæg er faldet fra ${P.kr(P.anlaeg_f)} til ${P.kr(P.anlaeg)}${aendr(P.anlaeg_f, P.anlaeg)}. Der er af- og nedskrevet ${P.kr(P.afskrivninger)}. Det kan også være salg`]},
  {id:"vaekst", navn:"Vækst, men færre likvide penge", f:P => P.brutto_f >= 1000 && P.brutto >= 1.1 * P.brutto_f && P.har("likvider") && P.likvider_f >= 500 && P.likvider < .75 * P.likvider_f &&
    [`Bruttofortjenesten er steget ${Math.round(100 * (P.brutto / P.brutto_f - 1))} %`, `Likvide beholdninger er faldet fra ${P.kr(P.likvider_f)} til ${P.kr(P.likvider)}${aendr(P.likvider_f, P.likvider)}`]},
  {id:"likvfald", navn:REGLER.emner.likvfald.navn, f:P => P.R.likvfald && !(P.brutto_f >= 1000 && P.brutto >= 1.1 * P.brutto_f) &&   // ellers står det under "Vækst, men færre likvide penge"
    [`Likvide beholdninger er faldet fra ${P.kr(P.likvider_f)} til ${P.kr(P.likvider)}${aendr(P.likvider_f, P.likvider)}. Pengene kan være brugt på investering, afdrag eller udbytte`]},
  {id:"faldtraek", navn:REGLER.emner.faldtraek.navn, f:P => { const x = P.R.faldtraek; if (!x) return false; const l = [P.resultat, P.resultat_f, P.resultat_2, P.resultat_3, P.resultat_4].slice(0, x[2] + 1).reverse().map(P.kr);
    return [`Årets resultat er faldet ${x[2]} år i træk: ${l.slice(0, -1).join(", ")} og nu ${l.at(-1)}${aendr(x[0], x[1])}`]; }},
  {id:"kortgaeld", navn:REGLER.emner.kortgaeld.navn, f:P => P.R.kortgaeld && !(P.har("balance", "egenkapital") && steget(P.balance_f - P.egenkapital_f, P.balance - P.egenkapital, .25, 500)) &&   // ellers står den under "Gælden er steget"
    [`Kortfristet gæld er steget fra ${P.kr(P.kortfristet_gaeld_f)} til ${P.kr(P.kortfristet_gaeld)}${aendr(P.kortfristet_gaeld_f, P.kortfristet_gaeld)}`]},
  {id:"kort", navn:REGLER.emner.kort.navn, f:P => P.R.kort &&
    [`Kortfristet gæld er ${P.kr(P.kortfristet_gaeld)}, og omsætningsaktiverne er ${P.kr(P.omsaetningsaktiver)}. Det kan være helt normalt, for eksempel i butikker, som får penge før de betaler`]},
  {id:"vaekstek", navn:REGLER.emner.vaekstek.navn, f:P => P.R.vaekstek &&
    [`Bruttofortjenesten er steget fra ${P.kr(P.brutto_f)} til ${P.kr(P.brutto)}${aendr(P.brutto_f, P.brutto)}`, `Egenkapitalen er ${P.egenkapital === P.egenkapital_f ? `uændret ${P.kr(P.egenkapital)}` : `faldet fra ${P.kr(P.egenkapital_f)} til ${P.kr(P.egenkapital)}${aendr(P.egenkapital_f, P.egenkapital)}. Det kan skyldes udbytte`}`]},
];
const DAG = 864e5;
// r er rækken fra radar_alle. Giver [] uden noget at vise og null, når tallene ikke kan bruges
function signaler(r, p, aarsag){
  if (!r || !p || r.reklamebeskyttet && (!aarsag || aarsag === "overblik") || r.tjek_tal || !p.nye_poster || p.periode_slut !== r.periode_slut || forGammelt(r.periode_slut) || erBank(r) || /^65/.test(r.branchekode || "") || r.proces) return null;
  // Et kort eller langt regnskabsår kan ikke sammenlignes med året før
  const dage = p.periode_start ? (Date.parse(p.periode_slut) - Date.parse(p.periode_start)) / DAG + 1 : 0; if (dage < 350 || dage > 380) return null;
  const mon = /^[A-Z]{3}$/.test(p.valuta || "") && p.valuta !== "DKK" ? p.valuta : ""; if (mon || p.valuta === "?") return null;   // beløb i anden valuta er ikke regnet om her
  const P = {...p, R:regelEmner(p), kr:v => kr(v), har:(...k) => k.every(x => p[x] != null && p[x + "_f"] != null)};
  const ud = SIGNALER.map(s => ({id:s.id, navn:s.navn, hvorfor:s.f(P)})).filter(s => s.hvorfor);
  return ud.some(s => s.id === "pres") ? ud.filter(s => s.id !== "kort") : ud;   // den korte gæld står allerede under "Flere tal peger ned"
}
let harPoster = null;   // null = ikke prøvet, false = visningen findes ikke, så siden ser ud som før
async function hentPoster(cvr){
  const ud = {}; if (harPoster === false) return ud;
  try { for (let i = 0; i < cvr.length; i += 100){
    const l = cvr.slice(i, i + 100).join(","), [p, h] = await Promise.all([min(`radar_poster?select=*&cvr_nummer=in.(${l})`), hent({select:"cvr,aar", cvr:`in.(${l})`, valuta:"is.null"}, "regnskab_historik").catch(() => [])]), aar = Object.fromEntries(h.map(x => [x.cvr, x.aar]));
    for (const x of p) ud[x.cvr_nummer] = tidligereAar(x, aar[x.cvr_nummer]);
  } harPoster = true; }
  catch(e){ if (/^40[0134]$/.test(e.message)) harPoster = false; }
  return ud;
}
const sigHtml = (l, r) => `<div class="sig">${l.map(s => `<details><summary>${esc(s.navn)}</summary><ul>${s.hvorfor.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join("")}</div><p class="note">Fundet ved at sammenligne regnskabet til ${esc(dato(r.periode_slut))} med året før. Det er ikke en vurdering af virksomheden.</p>`;
