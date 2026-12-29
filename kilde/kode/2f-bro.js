/* ---------- To forklaringer på fanen Analyse: fra sidste års resultat til årets, og fra resultat til penge i kassen ----------
   Kun tal, der står i regnskabet. Resten samles i "Øvrigt", så regnestykket altid går op. Er resten for stor, viser vi ikke noget. */
const BRO_BRUTTO = "GrossProfitLoss GrossResult GrossProfit", BRO_NETTO = "ResultsFromNetFinancials", BRO_FIN = ["OtherFinanceIncome FinanceIncome", "OtherFinanceExpenses FinanceCosts"], BRO_SKAT = "TaxExpense TaxExpenseOnOrdinaryActivities IncomeTaxExpenseContinuingOperations";
// Fra året før til i år: {fra, til, trin:[[navn, ændring]], rest} eller null
function broResultat(s){
  if (!s.aar[1] || !hrLige(s, 0)) return null;
  const r = s.afsnit.resultat || [], har = (x, i) => x?.celler[i]?.v ?? null, find = t => { for (const g of t.split(" ")){ const x = r.find(y => y.celler.some(c => c?.tag === g)); if (x) return x; } }, slut = find("ProfitLoss"); if (har(slut, 0) == null || har(slut, 1) == null) return null;
  const b = find(BRO_BRUTTO), start = b && har(b, 0) != null && har(b, 1) != null ? r.indexOf(b) : -1, netto = find(BRO_NETTO), enkelte = BRO_FIN.some(t => { const x = find(t); return har(x, 0) != null || har(x, 1) != null; });
  // Overskrifter og summer er ikke trin. Bruttofortjenesten er, for den samler linjerne over sig
  const linjer = r.filter((x, i) => i > start && i < r.indexOf(slut) && !x.niveau && !(x === netto && enkelte)); if (start >= 0) linjer.unshift(b); else { const o = find(HR_OMS); if (o && !linjer.includes(o)) linjer.unshift(o); }
  const trin = linjer.map(x => [x.navn + (har(x, 0) == null || har(x, 1) == null ? " (står kun i det ene år)" : ""), (har(x, 0) || 0) - (har(x, 1) || 0)]).filter(x => x[1]), fra = har(slut, 1), til = har(slut, 0), rest = til - fra - trin.reduce((a, x) => a + x[1], 0);
  return {fra, til, trin, rest};
}
// Fra årets resultat til ændringen i likvide beholdninger. Den indirekte metode, regnet på de to balancer. Ikke en officiel pengestrømsopgørelse.
// Penge = egenkapital + gæld og hensættelser - alt andet, virksomheden ejer. Derfor går regnestykket altid op. En post får kun sin egen linje, når den står i begge år
function broLikvid(s){
  if (!s.aar[1] || !hrLige(s, 0)) return null;
  const v = (t, i) => hrG(s, t, i) ?? null, d = t => { const a = v(t, 0), b = v(t, 1); return a == null || b == null ? null : a - b; };
  const til = d(HR_LIKVID), res = v("ProfitLoss", 0), ek = d("Equity"), akt = d("Assets"), oms = d("CurrentAssets"); if ([til, res, ek, akt, oms].includes(null)) return null;
  const t = [["Årets resultat", res]], add = (navn, x) => { if (x) t.push([navn, x]); }, af = v(HR_AFSKR, 0), lager = d(HR_LAGER), deb = d(AN_DEB), lev = d(AN_LEV), laan = d(HR_RENTE);
  if (af) add("Af- og nedskrivninger, der ikke koster penge", Math.abs(af));
  add("Varelager", -(lager || 0)); add("Tilgodehavender fra salg", -(deb || 0)); add("Leverandørgæld", lev || 0);
  add("Andre tilgodehavender og værdipapirer", -(oms - til - (lager || 0) - (deb || 0)));
  add(af ? "Anlæg: køb minus salg og værdiændringer" : "Anlæg: køb, salg, afskrivninger og værdiændringer", -(akt - oms + Math.abs(af || 0)));
  add("Lån med renter", laan || 0); add(laan == null ? "Lån, anden gæld og hensættelser" : "Anden gæld og hensættelser", akt - ek - (lev || 0) - (laan || 0));
  add("Udbytte og andre ændringer i egenkapitalen", ek - res);
  return {fra:v(HR_LIKVID, 1), til:v(HR_LIKVID, 0), trin:t, rest:til - t.reduce((a, x) => a + x[1], 0)};
}
// Resten må højst være en tiendedel af alle bevægelserne lagt sammen
const broGod = b => { const sum = b ? b.trin.reduce((a, x) => a + Math.abs(x[1]), 0) : 0; return sum > 0 && Math.abs(b.rest) <= sum / 10; };
// Et vandfald: hver linje begynder, hvor den forrige slap. Små linjer bliver lagt sammen, så billedet kan læses
function broTegn(s, b, start, slut, navn){
  const kb = x => hrTal(x) + " " + hrValuta(s), sum = b.trin.reduce((a, x) => a + Math.abs(x[1]), 0), lille = x => Math.abs(x[1]) < sum * .015, smaa = b.trin.filter(lille), l = smaa.length > 1 ? b.trin.filter(x => !lille(x)) : [...b.trin];
  const o = b.rest + (smaa.length > 1 ? smaa.reduce((a, x) => a + x[1], 0) : 0); if (Math.round(o / hrEnh)) l.push([smaa.length > 1 ? "Mindre poster og øvrigt" : "Øvrigt", o]);
  let p = b.fra; const r = [[start, null, 0, b.fra], ...l.map(([n, x]) => { const y = [n, x, p, p + x]; p += x; return y; }), [slut, null, 0, b.til]], min = Math.min(...r.flatMap(x => [x[2], x[3]])), max = Math.max(...r.flatMap(x => [x[2], x[3]])), X = v => max > min ? 100 * (v - min) / (max - min) : 0, f = v => v.toFixed(2) + "%";
  return `<p class="note brot">${esc(navn)}, ${esc(hrValuta(s))}</p><ul class="bro">${r.map(([n, x, a, c]) => `<li class="${x == null ? "brosum" : x < 0 ? "ned" : "op"}"><span class="bron">${esc(n)}</span><svg aria-hidden="true"><line x1="${f(X(0))}" x2="${f(X(0))}" y1="0" y2="100%"/><rect x="${f(Math.min(99.4, X(Math.min(a, c))))}" width="${f(Math.max(.6, Math.abs(X(c) - X(a))))}" y="4" height="14" rx="2"/></svg><b>${x == null ? hrTal(c) : (x > 0 ? "+" : "") + hrTal(x)}</b></li>`).join("")}</ul>`;
}
function broBlok(s, emne){
  const y = i => s.aar[i].slut.endsWith("-12-31") ? s.aar[i].slut.slice(0, 4) : dato(s.aar[i].slut);
  if (emne === "indtjening"){
    const b = broResultat(s); if (!broGod(b)) return "";
    const st = [...b.trin].sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]))[0];
    return `<div class="brob"><h4>Hvad ændrede resultatet?</h4><p>Den største ændring er i linjen “${esc(st[0])}”. Den trak resultatet ${st[1] > 0 ? "op" : "ned"} med ${esc(hrTal(Math.abs(st[1])) + " " + hrValuta(s))}.</p>${broTegn(s, b, "Resultat " + y(1), "Resultat " + y(0), "Fra resultatet i " + y(1) + " til " + y(0))}<p class="note">Vi har trukket året før fra i år på hver linje i regnskabet. Regnskabet siger ikke altid, hvorfor en linje er ændret.</p></div>`;
  }
  if (emne === "likviditet"){
    const b = broLikvid(s); if (!broGod(b)) return "";
    return `<div class="brob"><h4>Hvor blev pengene af?</h4><p>Årets resultat var ${esc(hrTal(b.trin[0][1]) + " " + hrValuta(s))}. De likvide beholdninger ændrede sig med ${esc(hrTal(b.til - b.fra) + " " + hrValuta(s))}.</p>${broTegn(s, b, "Likvide beholdninger " + y(1), "Likvide beholdninger " + y(0), "Fra resultat til penge")}<p class="note"><b>Vores beregning, ikke en officiel pengestrømsopgørelse.</b> Plus betyder, at der kom flere penge i kassen. Vi sammenligner de to balancer. Køb af virksomheder, valuta og opskrivninger kan flytte tallene, uden at der er betalt penge.</p></div>`;
  }
  return "";
}
