
/* Grænserne bruges også i dealradar, muligheder.py. Ret begge steder.
   "Værd at se på": regler, der finder ændringer i to regnskaber i træk. Kun i Watchlist, når man er logget ind.
   Det er fakta med en forklaring, ikke en vurdering af, om virksomheden er god eller dårlig. P er en række fra radar_poster (1.000, regnskabets valuta). */
const SIGNALER = [
  {id:"pres", navn:"Flere tal peger ned", f:P => {
    const l = [];
    if (P.resultat < 0 && P.resultat_f < 0) l.push(`Underskud to år i træk: ${P.kr(P.resultat_f)} og ${P.kr(P.resultat)}`);
    if (P.egenkapital < 0) l.push(`Egenkapitalen er negativ: ${P.kr(P.egenkapital)}`);
    if (P.omsaetningsaktiver != null && P.kortfristet_gaeld > 0 && P.omsaetningsaktiver < .8 * P.kortfristet_gaeld) l.push(`Den kortfristede gæld er større end omsætningsaktiverne: ${P.kr(P.kortfristet_gaeld)} mod ${P.kr(P.omsaetningsaktiver)}`);
    if (P.brutto_f > 0 && P.brutto != null && P.brutto < .8 * P.brutto_f) l.push(`Bruttofortjenesten er faldet fra ${P.kr(P.brutto_f)} til ${P.kr(P.brutto)}`);
    return l.length > 1 && l; }},
  {id:"likvid", navn:"Mange likvide penge", f:P => P.likvider >= 1000 && P.balance > 0 && P.likvider >= .25 * P.balance && P.likvider > (P.kortfristet_gaeld ?? Infinity) &&
    [`Likvide beholdninger er ${P.kr(P.likvider)}. Det er ${Math.round(100 * P.likvider / P.balance)} % af balancen og mere end den kortfristede gæld`]},
  {id:"gaeld", navn:"Gælden er steget", f:P => { const a = P.balance_f - P.egenkapital_f, b = P.balance - P.egenkapital; return P.har("balance", "egenkapital") && steget(a, b, .25, 500) &&
    [`Gæld og hensættelser er steget fra ${P.kr(a)} til ${P.kr(b)}`, ...(P.har("bankgaeld") && P.bankgaeld > P.bankgaeld_f ? [`Heraf gæld til kreditinstitutter: fra ${P.kr(P.bankgaeld_f)} til ${P.kr(P.bankgaeld)}`] : [])]; }},
  {id:"bundet", navn:"Flere penge er bundet", f:P => { const n = ["varelager", "debitorer"].filter(k => P.har(k)); if (!n.length) return false;
    const a = n.reduce((s, k) => s + P[k + "_f"], 0), b = n.reduce((s, k) => s + P[k], 0), v = P.brutto_f > 0 ? P.brutto / P.brutto_f - 1 : 0;
    return steget(a, b, .25, 500) && b / a - 1 > v + .1 && [`${n.length > 1 ? "Varelager og penge til gode fra salg" : n[0] === "varelager" ? "Varelageret" : "Penge til gode fra salg"} er steget fra ${P.kr(a)} til ${P.kr(b)}`]; }},
  {id:"bank", navn:"Bankgælden er steget", f:P => P.har("bankgaeld") && steget(P.bankgaeld_f, P.bankgaeld, .25, 500) && !(P.har("balance", "egenkapital") && steget(P.balance_f - P.egenkapital_f, P.balance - P.egenkapital, .25, 500)) &&
    [`Gæld til kreditinstitutter er steget fra ${P.kr(P.bankgaeld_f)} til ${P.kr(P.bankgaeld)}`]},
  {id:"fald", navn:"Faldende indtjening", f:P => P.resultat_f > 0 && P.resultat != null && P.resultat <= .75 * P.resultat_f && P.resultat_f - P.resultat >= 500 && [`Årets resultat er faldet fra ${P.kr(P.resultat_f)} til ${P.kr(P.resultat)}`]},
  {id:"ansatte", navn:"Flere ansatte", f:P => P.har("ansatte") && steget(P.ansatte_f, P.ansatte, .2, 3) && [`Der er ${fmt(P.ansatte)} ansatte mod ${fmt(P.ansatte_f)} året før`]},
  {id:"renter", navn:"Højere finansielle udgifter", f:P => P.har("renter") && steget(P.renter_f, P.renter, .5, 100) && [`Finansielle omkostninger er steget fra ${P.kr(P.renter_f)} til ${P.kr(P.renter)}`]},
  {id:"invest", navn:"Har investeret i anlæg", f:P => P.har("anlaeg") && steget(P.anlaeg_f, P.anlaeg, .25, 500) && [`Materielle anlæg er steget fra ${P.kr(P.anlaeg_f)} til ${P.kr(P.anlaeg)}`]},
  {id:"udbytte", navn:"Ændret udbytte", f:P => P.har("udbytte") && Math.min(P.udbytte, P.udbytte_f) >= 0 && Math.abs(P.udbytte - P.udbytte_f) >= Math.max(500, .5 * P.udbytte_f) && [`Foreslået udbytte er ${P.kr(P.udbytte)}. Året før var det ${P.kr(P.udbytte_f)}`]},
  {id:"slid", navn:"Anlæggene bliver mindre værd", f:P => P.har("anlaeg") && P.afskrivninger >= 250 && P.anlaeg_f >= 1000 && P.anlaeg < .8 * P.anlaeg_f &&
    [`Materielle anlæg er faldet fra ${P.kr(P.anlaeg_f)} til ${P.kr(P.anlaeg)}. Der er af- og nedskrevet ${P.kr(P.afskrivninger)}. Det kan også være salg`]},
  {id:"vaekst", navn:"Vækst, men færre likvide penge", f:P => P.brutto_f >= 1000 && P.brutto >= 1.1 * P.brutto_f && P.har("likvider") && P.likvider_f >= 500 && P.likvider < .75 * P.likvider_f &&
    [`Bruttofortjenesten er steget ${Math.round(100 * (P.brutto / P.brutto_f - 1))} %`, `Likvide beholdninger er faldet fra ${P.kr(P.likvider_f)} til ${P.kr(P.likvider)}`]},
];
const steget = (a, b, andel, mindst) => a > 0 && b - a >= mindst && b >= (1 + andel) * a;
const DAG = 864e5;
// r er rækken fra radar_alle. Giver [] uden noget at vise og null, når tallene ikke kan bruges
function signaler(r, p, aarsag){
  if (!r || !p || r.reklamebeskyttet && (!aarsag || aarsag === "overblik") || r.tjek_tal || !p.nye_poster || p.periode_slut !== r.periode_slut || erBank(r) || /^65/.test(r.branchekode || "") || r.proces) return null;
  // Et kort eller langt regnskabsår kan ikke sammenlignes med året før
  const dage = p.periode_start ? (Date.parse(p.periode_slut) - Date.parse(p.periode_start)) / DAG + 1 : 0; if (dage < 350 || dage > 380) return null;
  const mon = /^[A-Z]{3}$/.test(p.valuta || "") && p.valuta !== "DKK" ? p.valuta : ""; if (mon || p.valuta === "?") return null;   // beløb i anden valuta er ikke regnet om her
  const P = {...p, kr:v => kr(v), har:(...k) => k.every(x => p[x] != null && p[x + "_f"] != null)};
  return SIGNALER.map(s => ({id:s.id, navn:s.navn, hvorfor:s.f(P)})).filter(s => s.hvorfor);
}
let harPoster = null;   // null = ikke prøvet, false = visningen findes ikke, så siden ser ud som før
async function hentPoster(cvr){
  const ud = {}; if (harPoster === false) return ud;
  try { for (let i = 0; i < cvr.length; i += 100) for (const x of await min(`radar_poster?select=*&cvr_nummer=in.(${cvr.slice(i, i + 100).join(",")})`)) ud[x.cvr_nummer] = x; harPoster = true; }
  catch(e){ if (/^40[0134]$/.test(e.message)) harPoster = false; }
  return ud;
}
const sigHtml = (l, r) => `<div class="sig">${l.map(s => `<details><summary>${esc(s.navn)}</summary><ul>${s.hvorfor.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join("")}</div><p class="note">Fundet ved at sammenligne regnskabet til ${esc(dato(r.periode_slut))} med året før. Det er ikke en vurdering af virksomheden.</p>`;
