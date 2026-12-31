/* ---------- Regnskabsanalyse: ni emner med graf, nøgletal og faste regler for kommentarerne ----------
   Bruger det regnskab, der allerede er hentet på fanen. Regnestykkerne er de samme som under Nøgletal.
   En kommentar kommer kun, når alle dens tal findes. Gæld i alt og rentebærende gæld er to forskellige tal og har hver sin linje. */
const AN_DEB = "ShorttermTradeReceivables CurrentTradeReceivables", AN_LEV = "ShorttermTradePayables TradeAndOtherCurrentPayablesToTradeSuppliers", AN_LOEN = "EmployeeBenefitsExpense";
const AN_GAELD = "LiabilitiesOtherThanProvisions Liabilities", AN_KAPEX = "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities", AN_CFO = "CashFlowsFromUsedInOperatingActivities", AN_UDB = "ProposedDividendRecognisedInEquity ProposedDividend";
// Virksomhedens egen pengestrømsopgørelse. Den findes mest hos store selskaber. Nogle skriver betalinger med minus og andre uden, så de bliver vist, som de står, og omtalt uden fortegn
const AN_CFI = "CashFlowsFromUsedInInvestingActivities", AN_CFF = "CashFlowsFromUsedInFinancingActivities", AN_NET = "IncreaseDecreaseInCashAndCashEquivalentsBeforeEffectOfExchangeRateChanges NetIncreaseDecreaseInCashAndCashEquivalents IncreaseDecreaseInCashAndCashEquivalents";
const AN_BRENTE = "InterestPaidClassifiedAsOperatingActivities FinanceCostsPaidClassifiedAsOperatingActivities", AN_BUDB = "DividendPaidCashFlow DividendsPaidClassifiedAsFinancingActivities DividendsPaidToEquityHoldersOfParentClassifiedAsFinancingActivities";
// post: [navn, navne i datafilen] eller et nøgletal ved navn. graf: det, søjlerne viser
const ANALYSE = [
  {id:"indtjening", navn:"Indtjening", graf:HR_DRIFT, grafnavn:"Resultat af primær drift", l:[["Resultat af primær drift (EBIT)", HR_DRIFT], "EBITDA", ["Årets resultat", "ProfitLoss"], "Overskudsgrad", "Afkastningsgrad", "Egenkapitalens forrentning", "Personaleomkostninger af bruttofortjenesten"],
    kom:a => { const [d, d1] = a.to(HR_DRIFT), [b, b1] = a.to(HR_BRUTTO), [r, r1] = a.to("ProfitLoss"), [l, l1] = a.toN("Personaleomkostninger af bruttofortjenesten"), u = [];
      if (r1 != null) u.push(r1 < 0 && r >= 0 ? `Årets resultat er gået fra ${a.kr(r1)} til ${a.kr(r)}, altså fra underskud til overskud.` : r1 >= 0 && r < 0 ? `Årets resultat er gået fra ${a.kr(r1)} til ${a.kr(r)}, altså fra overskud til underskud.` : `Årets resultat er ${a.vej(r1, r)}.`);
      if (d1 != null && b1 != null && b > b1 && d < d1) u.push("Bruttofortjenesten er steget, men resultatet af driften er faldet. Løn, afskrivninger eller andre omkostninger er altså vokset mere.");
      if (l1 != null && Math.abs(l - l1) >= .05) u.push(`Løn udgør ${a.pct(l)} af bruttofortjenesten mod ${a.pct(l1)} året før.`);
      return u; }},
  {id:"vaekst", navn:"Vækst", graf:HR_BRUTTO, grafnavn:"Bruttofortjeneste", l:["Vækst i omsætning", "Vækst i bruttofortjeneste", "Vækst i aktiver", "Vækst i egenkapital", ["Ansatte", "AverageNumberOfEmployees NumberOfEmployees", 1]],
    kom:a => { const [b, b1] = a.to(HR_BRUTTO), [n, n1] = a.to("AverageNumberOfEmployees NumberOfEmployees"), u = [], r = a.raekke(HR_BRUTTO); let k = 0; while (k + 1 < r.length && a.lige(k) && r[k] != null && r[k + 1] != null && r[k] > r[k + 1]) k++;
      if (b1 != null) u.push(`Bruttofortjenesten er ${a.vej(b1, b)}.${k > 1 ? ` Den er steget ${k} år i træk.` : ""}`);
      if (n1 != null && n !== n1) u.push(`Der er ${fmt(Math.round(n))} ansatte mod ${fmt(Math.round(n1))} året før.`);
      return u; }},
  {id:"kapital", navn:"Kapitalstruktur", graf:"Equity", grafnavn:"Egenkapital", l:[["Egenkapital", "Equity"], ["Aktiver i alt", "Assets"], "Soliditetsgrad", "Gæld i forhold til egenkapital", ["Foreslået udbytte", AN_UDB], "Udbytteandel"],
    kom:a => { const [e, e1] = a.to("Equity"), [s, s1] = a.toN("Soliditetsgrad"), r = a.v("ProfitLoss"), ud = a.v(AN_UDB), u = [];
      if (e < 0) u.push("Egenkapitalen er negativ. Virksomheden skylder altså mere, end den ejer.");
      if (e1 != null) u.push(`Egenkapitalen er ${a.vej(e1, e)}.${r != null ? ` Årets resultat var ${a.kr(r)}.` : ""}`);
      if (s1 != null) u.push(`Soliditetsgraden er ${a.pct(s)} mod ${a.pct(s1)} året før.`);
      if (ud > 0) u.push(`Der er foreslået ${a.kr(ud)} i udbytte${r > 0 ? `. Det er ${a.pct(ud / r)} af årets resultat` : ""}.`);
      return u; }},
  {id:"likviditet", navn:"Likviditet", graf:HR_LIKVID, grafnavn:"Likvide beholdninger", l:[["Likvide beholdninger", HR_LIKVID], "Likviditetsgrad", "Likviditet uden varelager", "Arbejdskapital", ["Pengestrømme fra driften", AN_CFO]],
    kom:a => { const [l, l1] = a.to(HR_LIKVID), o = a.v("CurrentAssets"), k = a.v(HR_KG), c = a.v(AN_CFO), r = a.v("ProfitLoss"), u = [];
      if (l1 != null) u.push(`Likvide beholdninger er ${a.vej(l1, l)}.`);
      if (o != null && k > 0) u.push(o < k ? `Den kortfristede gæld på ${a.kr(k)} er større end omsætningsaktiverne på ${a.kr(o)}.` : `Omsætningsaktiverne på ${a.kr(o)} er større end den kortfristede gæld på ${a.kr(k)}.`);
      if (c != null && r != null && c < 0 && r > 0) u.push(`Der er overskud, men driften har brugt ${a.kr(-c)} i penge.`);
      return u; }},
  {id:"pengestroem", navn:"Pengestrømme", kun:a => a.v(AN_CFO) != null && (a.v(AN_CFI) != null || a.v(AN_CFF) != null), graf:AN_CFO, grafnavn:"Pengestrømme fra driften", l:[["Penge fra driften", AN_CFO], ["Penge til og fra investeringer", AN_CFI], ["Penge til og fra ejere og långivere", AN_CFF], ["Ændring i likvider", AN_NET], ["Køb af materielle anlæg", AN_KAPEX], ["Betalte renter", AN_BRENTE], ["Betalt udbytte", AN_BUDB], ["Afdrag på leasing", "PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities"]],
    note:"Tallene står i virksomhedens egen pengestrømsopgørelse. Minus betyder som regel, at pengene er gået ud.",
    kom:a => { const c = a.v(AN_CFO), i = a.v(AN_CFI), f = a.v(AN_CFF), n = a.v(AN_NET), k = a.v(AN_KAPEX), ud = a.v(AN_BUDB), u = [], tot = Math.max(...[c, i, f].map(x => Math.abs(x || 0)));
      if (n != null && i != null && f != null && Math.abs(c + i + f - n) > .05 * tot) return ["Delene passer ikke med den samlede ændring. Derfor skriver vi ingen kommentarer."];
      const [, c1] = a.to(AN_CFO); u.push(c > 0 ? `Driften gav ${a.kr(c)} i penge.${c1 != null ? ` Året før var det ${a.kr(c1)}.` : ""}` : c < 0 ? `Driften brugte ${a.kr(-c)} i penge.${c1 != null ? ` Året før var tallet ${a.kr(c1)}.` : ""}` : "Driften gav hverken penge eller kostede penge.");
      if (k && c > 0) u.push(c >= Math.abs(k) ? `Efter køb af materielle anlæg for ${a.kr(Math.abs(k))} var der ${a.kr(c - Math.abs(k))} tilbage. Det har vi regnet ud.` : `Der blev købt materielle anlæg for ${a.kr(Math.abs(k))}. Det er mere, end driften gav.`);
      if (i > 0) u.push(`Investeringer gav ${a.kr(i)}. Der er altså solgt for mere, end der er købt for.`); else if (i < 0) u.push(`Investeringer kostede i alt ${a.kr(-i)}.`);
      if (f) u.push(f > 0 ? `Der kom ${a.kr(f)} mere ind fra ejere og långivere, end der gik ud til dem.` : `Der gik ${a.kr(-f)} mere ud til ejere og långivere, end der kom ind fra dem.`);
      if (ud) u.push(`Der er betalt ${a.kr(Math.abs(ud))} i udbytte.`);
      return u; }},
  {id:"gaeld", navn:"Gæld og finansiering", graf:AN_GAELD, grafnavn:"Gæld i alt", l:[["Gæld i alt", AN_GAELD], "Rentebærende gæld", "Nettorentebærende gæld", "Nettogæld i forhold til EBITDA", "Rentedækning", ["Finansielle omkostninger", "OtherFinanceExpenses FinanceCosts"], ["Leasinggæld, langfristet", "LongtermLeaseCommitments NoncurrentLeaseLiabilities"], ["Leasinggæld, kortfristet", "ShorttermLeaseCommitments CurrentLeaseLiabilities"]],
    kom:a => { const [g, g1] = a.to(AN_GAELD), b = a.n("Rentebærende gæld"), n = a.n("Nettorentebærende gæld"), d = a.n("Rentedækning"), u = [];
      if (g1 != null) u.push(`Gælden i alt er ${a.vej(g1, g)}.`);
      if (g > 0) u.push(b == null ? "Regnskabet viser ikke, hvor meget af gælden der er lån med renter. Derfor regner vi ikke nettogæld ud." : b === 0 ? "Regnskabet viser ingen lån hos banker, realkredit eller leasing." : `${a.kr(b)} er lån hos banker, realkredit eller andre långivere. Det er ${a.pct(b / g)} af al gæld.`);
      if (b > 0 && n < 0) u.push("De likvide beholdninger er større end lånene.");
      if (d != null) u.push(d < 1 ? "Resultatet af driften dækker ikke årets finansielle omkostninger." : `Resultatet af driften dækker de finansielle omkostninger ${hrP1(d)} gange.`);
      return u; }},
  {id:"arbejdskapital", navn:"Arbejdskapital", graf:"Nettoarbejdskapital", grafnavn:"Nettoarbejdskapital", l:["Nettoarbejdskapital", ["Varebeholdninger", HR_LAGER], ["Tilgodehavender fra salg", AN_DEB], ["Leverandørgæld", AN_LEV], "Tid før kunderne betaler", "Tid, varer ligger på lager", "Tid før leverandører får penge"],
    kom:a => { const [n, n1] = a.toN("Nettoarbejdskapital"), [t, t1] = a.to(AN_DEB), [v, v1] = a.to(HR_LAGER), [b, b1] = a.to(HR_BRUTTO), u = [], vb = b1 > 0 ? b / b1 - 1 : null;
      if (n1 != null) u.push(n > n1 ? `Der er bundet ${a.kr(n - n1)} mere i den daglige drift end året før.` : n < n1 ? `Der er bundet ${a.kr(n1 - n)} mindre i den daglige drift end året før.` : "Der er bundet lige så meget i den daglige drift som året før.");
      if (t1 > 0 && vb != null && t / t1 - 1 > vb + .1) u.push(`Tilgodehavender fra salg er vokset ${a.pct(t / t1 - 1)}. Bruttofortjenesten er ${vb >= 0 ? `vokset ${a.pct(vb)}` : `faldet ${a.pct(-vb)}`}.`);
      if (v1 > 0 && vb != null && v / v1 - 1 > vb + .1) u.push(`Varelageret er vokset ${a.pct(v / v1 - 1)}. Bruttofortjenesten er ${vb >= 0 ? `vokset ${a.pct(vb)}` : `faldet ${a.pct(-vb)}`}.`);
      return u; }},
  {id:"invest", navn:"Investeringer", graf:"PropertyPlantAndEquipment", grafnavn:"Materielle anlægsaktiver", l:[["Materielle anlægsaktiver", "PropertyPlantAndEquipment"], ["Immaterielle anlægsaktiver", "IntangibleAssets IntangibleAssetsAndGoodwill"], "Ændring i materielle anlæg", ["Køb af materielle anlæg", AN_KAPEX], ["Af- og nedskrivninger", HR_AFSKR]],
    kom:a => { const [p, p1] = a.to("PropertyPlantAndEquipment"), af = a.v(HR_AFSKR), k = a.v(AN_KAPEX), u = [];
      if (p1 != null && (p || p1)) u.push(`Materielle anlæg er ${a.vej(p1, p)}.${af ? ` Der er af- og nedskrevet ${a.kr(Math.abs(af))} i året.` : ""}`);
      if (k) u.push(`Der er købt materielle anlæg for ${a.kr(Math.abs(k))}.`); else if (p1 != null && p > p1) u.push("Regnskabet viser ikke, hvor meget der er købt for.");
      return u; }},
];
const AN_HIST = [["Bruttofortjeneste", HR_BRUTTO], ["Resultat af primær drift", HR_DRIFT], ["Årets resultat", "ProfitLoss"], ["Egenkapital", "Equity"], ["Aktiver i alt", "Assets"], ["Ansatte", "AverageNumberOfEmployees NumberOfEmployees", 1]];
const anN = navn => HR_NOEGLE.find(x => x[0] === navn);
// Alt, en regel må bruge. to og toN giver [i år, året før], og året før er tomt, når de to år ikke kan sammenlignes
function anTal(s){
  const lige = i => hrLige(s, i), v = (t, i = 0) => hrG(s, t, i) ?? null, n = (navn, i = 0) => hrN(s, anN(navn), i), pct = x => hrP1(100 * x) + " %", kb = x => hrTal(x) + " " + hrValuta(s);
  const to = t => { const a = v(t), b = v(t, 1); return [a, a != null && lige(0) ? b : null]; }, toN = navn => { const a = n(navn), b = s.aar[1] ? n(navn, 1) : null; return [a, a != null && lige(0) ? b : null]; };
  const vej = (f, nu) => { if (hrTal(f) === hrTal(nu)) return `uændret på ${kb(nu)}`; const p = f > 0 && nu > 0 ? Math.abs(nu / f - 1) : null; return `${nu > f ? "steget" : "faldet"} fra ${kb(f)} til ${kb(nu)}${p != null && p >= .005 && p < 10 ? ` (${pct(p)})` : ""}`; };
  const raekke = t => s.aar.map((_, i) => typeof t === "string" && anN(t) ? n(t, i) : v(t, i));
  return {v, n, to, toN, lige, pct, kr:kb, vej, raekke};
}
const anTom = l => l.every(x => x == null);
function anGraf(s, tal, navn, antal){   // stopper ved et år i en anden valuta
  const slut = antal ? -1 : s.aar.findIndex(a => a.valuta !== s.aar[0].valuta), n = Math.min(5, slut < 0 ? s.aar.length : slut), v = tal.slice(0, n), aar = s.aar.slice(0, n).map(a => a.slut.slice(0, 4)); if (n < 2 || v.filter(x => x != null).length < 2) return "";
  return `<figure class="angraf"><figcaption>${esc(navn)}${antal ? "" : ", " + esc(hrValuta(s))}</figcaption><svg class="hrg" viewBox="0 0 420 200" role="img" aria-label="${esc(navn + ": " + v.map((x, i) => aar[i] + " " + (x == null ? "ikke oplyst" : hrTal(x))).join(", "))}">${hrSoejler(v, 420, 134, y => hrTal(y), aar)}</svg></figure>`;
}
function anLinjer(s, a, l, to){
  const aar = s.aar.slice(0, to ? 2 : Math.min(innerWidth < 640 ? 5 : 10, s.aar.length)), va = i => s.aar[i].valuta !== s.aar[0].valuta;
  const rk = l.map(x => { const nk = typeof x === "string", n = nk && anN(x), t = a.raekke(nk ? x : x[1]).slice(0, aar.length); if (anTom(t)) return "";
    const post = nk ? null : hrFind(s, x[1]), skriv = (v, i) => v == null ? "–" : nk ? hrNt(n, v) : hrTal(v, x[2] ? 1 : hrEnh), knap = nk ? `data-n="${HR_NOEGLE.indexOf(n)}"` : post ? `data-ap="${esc(x[1])}"` : "disabled";
    return `<tr><th scope="row"><button type="button" ${knap}>${esc(nk ? x : x[0])}</button></th>${t.map((v, i) => `<td class="${v < 0 ? "neg" : ""}">${skriv(v, i)}${v != null && va(i) && !x[2] && !(nk && n[1] !== "k") ? " " + esc(s.aar[i].valuta) : ""}</td>`).join("")}</tr>`; }).join("");
  return rk && `<div class="hrt" tabindex="0" role="region" aria-label="Tal"><table><thead><tr><th scope="col">${esc(hrValuta(s))}</th>${aar.map(y => `<th scope="col">${esc(y.slut.endsWith("-12-31") ? y.slut.slice(0, 4) : dato(y.slut))}</th>`).join("")}</tr></thead><tbody>${rk}</tbody></table></div>`;
}
const anKom = l => l.length ? `<ul class="ankom">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
function anHistorik(s, a){
  const r = a.raekke("ProfitLoss").slice(0, 10), k = r.findIndex(x => x == null), l = k < 0 ? r : r.slice(0, k), u = [];
  if (l.length > 2 && !hrBland(s)){ const plus = l.filter(x => x > 0).length, top = l.indexOf(Math.max(...l)); u.push(plus === l.length ? `Der er overskud i alle ${l.length} år.` : plus ? `Der er overskud i ${plus} af ${l.length} år.` : `Der er ikke overskud i nogen af de ${l.length} år.`); if (plus && s.aar.slice(0, l.length).every(y => y.valuta === s.aar[0].valuta)) u.push(`Det højeste resultat er ${a.kr(l[top])} i ${s.aar[top].slut.slice(0, 4)}.`); }
  return u;
}
function hrAnalyse(){
  const s = hr.d.saet[hr.art], a = anTal(s), aaben = i => innerWidth >= 900 || i < 2, dele = ANALYSE.filter(x => !x.kun || x.kun(a)).map(x => { const tal = anLinjer(s, a, x.l, true); return tal && {...x, tal, komm:x.kom(a), g:anGraf(s, a.raekke(x.graf), x.grafnavn)}; }).filter(Boolean), hist = s.aar.length > 2 ? anLinjer(s, a, AN_HIST) : "";
  const adv = !s.aar[1] ? "Vi har kun ét år. Derfor er der ingen sammenligning." : !hrLige(s, 0) ? "De to nyeste år kan ikke sammenlignes direkte. De har ikke samme længde eller samme valuta. Derfor er der færre kommentarer." : "";
  return `<p class="note">Kommentarerne bliver skrevet efter faste regler og bygger kun på tallene i regnskabet. Tryk på en linje, og se regnestykket.</p>${adv ? `<p class="note"><b>${adv}</b></p>` : ""}
    ${dele.map((x, i) => `<details class="anl" id="an-${x.id}" ${aaben(i) ? "open" : ""}><summary>${x.navn}</summary><div class="angr">${x.g}<div>${anKom(x.komm)}${x.tal}${x.note ? `<p class="note">${x.note}</p>` : ""}</div></div>${broBlok(s, x.id)}</details>`).join("")}
    ${hist ? `<details class="anl" id="an-historik" ${aaben(9) ? "open" : ""}><summary>Historisk udvikling</summary>${anKom(anHistorik(s, a))}${hist}</details>` : ""}
    <p class="note">Mangler et nøgletal, står tallene bag det ikke i regnskabet. Mange mindre virksomheder skal ikke oplyse omsætning og pengestrømme. Analysen er ikke en kreditvurdering.</p>`;
}
