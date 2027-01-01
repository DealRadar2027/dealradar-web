/* ---------- Hele regnskabet: alle offentliggjorte poster, år for år ---------- */
// Hentes først, når fanen Regnskab bliver åbnet. Svarer funktionen "regnskab" ikke, ser fanen ud som før
const HR_URL = `${SUPABASE_URL}/functions/v1/regnskab`, HR_DEL = [["resultat", "Resultat"], ["aktiver", "Aktiver"], ["passiver", "Passiver"], ["pengestroem", "Pengestrømme"], ["noegle", "Nøgletal"], ["analyse", "Analyse"], ["noter", "Tal fra noter"], ["andre", "Andre poster"], ["dok", "Årsrapporter"]];
let hr = null, hrEnh = 1000, hrAar = innerWidth < 640 ? 3 : 5;
const hrTal = (v, e = hrEnh) => (v / e).toLocaleString("da-DK", {maximumFractionDigits:0}).replace(/^-0$/, "0").replace("-", "−");
const hrValuta = s => "t." + s.aar[0].valuta;   // tusinde, fx t.DKK
const hrBland = s => new Set(s.aar.slice(0, hrAar || s.aar.length).map(a => a.valuta)).size > 1, hrVa = a => "t." + a.valuta, hrEens = s => s.aar[1]?.valuta === s.aar[0].valuta;
const hrArt = d => d.saet.selskab && !(d.ifrs && d.saet.koncern) ? "selskab" : "koncern";
const hrAnt = x => /^Ansatte/.test(x.navn);
// tags: flere navne for samme post. De store selskaber efter IFRS bruger andre navne end resten
const hrFind = (s, tags) => { const l = Object.values(s.afsnit).flat(); for (const t of tags.split(" ")) for (const r of l) if (r.celler.some(c => c?.tag === t)) return r; return tags === "CurrentAssets" ? s.afsnit.aktiver.find(r => r.navn === "Omsætningsaktiver i alt") : undefined; };
const hrG = (s, tag, i) => typeof tag === "object" ? hrSum(s, tag, i)?.v : hrFind(s, tag)?.celler[i]?.v;
// En sum af flere poster: {navn, plus, minus, noegle}. Mindst én post under plus skal være oplyst, og alle under minus og noegle.
// Er summen større end al gæld, er en post talt med to gange i datafilen. Så regner vi ikke
function hrSum(s, o, i){
  const post = (t, g) => { const r = hrFind(s, t), v = r?.celler[i]?.v; return v == null ? null : {r, navn:r.navn, v, g}; };
  const plus = [...new Map((o.plus || []).map(t => post(t, 1)).filter(Boolean).map(x => [x.r, x])).values()], minus = (o.minus || []).map(t => post(t, -1));
  const noegle = (o.noegle || []).map(k => { const n = HR_NOEGLE.find(x => x[0] === k), v = hrN(s, n, i); return v == null ? null : {n, navn:k, v, g:1}; });
  if (o.plus && !plus.length || minus.includes(null) || noegle.includes(null)) return null;
  const brutto = plus.reduce((a, x) => a + x.v, 0), loft = o.loft && hrG(s, o.loft, i); if (o.loft && (loft == null || brutto > loft * 1.001)) return null;
  const dele = [...plus, ...minus, ...noegle]; return {v:dele.reduce((a, x) => a + x.g * x.v, 0), dele};
}
const HR_AFSKR = "DepreciationAmortisationExpenseAndImpairmentLossesOfPropertyPlantAndEquipmentAndIntangibleAssetsRecognisedInProfitOrLoss DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss DepreciationAndAmortisationExpense AdjustmentsForDepreciationAndAmortisationExpenseAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss AdjustmentsForDepreciationAndAmortisationExpense", HR_DRIFT = "ProfitLossFromOrdinaryOperatingActivities ProfitLossFromOperatingActivities", HR_KG = "ShorttermLiabilitiesOtherThanProvisions CurrentLiabilities";
const hrDel = (a, b) => a == null || !(b > 0) ? null : a / b;
const HR_OMS = "Revenue RevenueFromContractsWithCustomers", HR_BRUTTO = "GrossProfitLoss GrossResult GrossProfit";
// [navn, art, forklaring, A, B, regnestykke, gruppe]. art: p = procent, x = gange, k = beløb, d = dage. B = "foer" er samme post året før.
// Regnestykket bliver både brugt her på siden og som formel i Excel-filen
const HR_LAAN = ["LongtermMortgageDebt", "LongtermDebtToBanks", "LongtermDebtToOtherCreditInstitutions", "LongtermLeaseCommitments", "LongtermEquityLoan SubordinateLoanCapital SubordinatedLiabilities", "LongtermBorrowings", "NoncurrentLeaseLiabilities",
  "ShorttermPartOfLongtermLiabilitiesOtherThanProvisions", "ShorttermMortgageDebt", "ShorttermDebtToBanks", "ShorttermDebtToCreditInstitutions", "ShorttermDebtToOtherCreditInstitutions", "ShorttermBorrowings CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings", "CurrentLeaseLiabilities"],
  HR_GAELD = "LiabilitiesOtherThanProvisions Liabilities", HR_LIKVID = "CashAndCashEquivalents Cash", HR_VARE = "RawMaterialsAndConsumablesUsed CostOfSales", HR_LAGER = "Inventories",
  HR_RENTE = {navn:"Rentebærende gæld", plus:HR_LAAN, loft:HR_GAELD}, HR_NETTO = {navn:"Nettorentebærende gæld", plus:HR_LAAN, minus:[HR_LIKVID], loft:HR_GAELD};
const HR_NOEGLE = [["Soliditetsgrad", "p", "Egenkapital delt med aktiver i alt", "Equity", "Assets", "A/B", "Styrke"], ["Likviditetsgrad", "p", "Omsætningsaktiver delt med kortfristet gæld", "CurrentAssets", HR_KG, "A/B", "Styrke"],
  ["Arbejdskapital", "k", "Omsætningsaktiver minus kortfristet gæld", "CurrentAssets", HR_KG, "A-B", "Styrke"], ["Gæld i forhold til egenkapital", "x", "Gæld i alt delt med egenkapital", "LiabilitiesOtherThanProvisions Liabilities", "Equity", "A/B", "Styrke"],
  ["Likviditet uden varelager", "p", "Omsætningsaktiver uden varebeholdninger, delt med kortfristet gæld", {navn:"Omsætningsaktiver uden varer", plus:["CurrentAssets"], minus:[HR_LAGER]}, HR_KG, "A/B", "Styrke"],
  ["Nettoarbejdskapital", "k", "Varebeholdninger plus tilgodehavender fra salg minus leverandørgæld. Viser, hvor mange penge der er bundet i den daglige drift", {navn:"Nettoarbejdskapital", plus:[HR_LAGER, "ShorttermTradeReceivables CurrentTradeReceivables"], minus:["ShorttermTradePayables TradeAndOtherCurrentPayablesToTradeSuppliers"]}, "", "A", "Styrke"],
  ["Rentebærende gæld", "k", "Gæld til banker, realkredit, andre långivere og leasing. Kun poster, der står for sig selv i regnskabet. Lån mellem selskaber i samme koncern er ikke med", HR_RENTE, "", "A", "Styrke"],
  ["Nettorentebærende gæld", "k", "Rentebærende gæld minus likvide beholdninger. Et minus betyder flere penge end lån", HR_NETTO, "", "A", "Styrke"],
  ["Rentedækning", "x", "Resultat af primær drift delt med finansielle omkostninger. Renter til tilknyttede virksomheder er ikke med, når de står for sig selv", HR_DRIFT, "OtherFinanceExpenses FinanceCosts", "-A/B", "Styrke"],
  ["Bruttomargin", "p", "Bruttofortjeneste delt med nettoomsætning", HR_BRUTTO, HR_OMS, "A/B", "Indtjening"], ["Overskudsgrad", "p", "Resultat af primær drift delt med nettoomsætning", HR_DRIFT, HR_OMS, "A/B", "Indtjening"],
  ["Resultatgrad", "p", "Årets resultat delt med nettoomsætning", "ProfitLoss", HR_OMS, "A/B", "Indtjening"],
  ["Afkastningsgrad", "p", "Resultat af primær drift delt med aktiver i alt ved årets slutning", HR_DRIFT, "Assets", "A/B", "Indtjening"], ["Egenkapitalens forrentning", "p", "Årets resultat delt med egenkapital ved årets slutning", "ProfitLoss", "Equity", "A/B", "Indtjening"],
  ["Udbytteandel", "p", "Foreslået udbytte for året delt med årets resultat", "ProposedDividendRecognisedInEquity ProposedDividend", "ProfitLoss", "A/B", "Indtjening"],
  ["EBITDA", "k", "Resultat af primær drift plus af- og nedskrivninger. Vi har selv regnet det ud", HR_DRIFT, HR_AFSKR, "A-B", "Indtjening"],
  ["EBITDA-margin", "p", "EBITDA delt med nettoomsætning", {navn:"EBITDA", noegle:["EBITDA"]}, HR_OMS, "A/B", "Indtjening"],
  ["Nettogæld i forhold til EBITDA", "x", "Nettorentebærende gæld delt med EBITDA. Viser, hvor mange års EBITDA gælden svarer til", HR_NETTO, {navn:"EBITDA", noegle:["EBITDA"]}, "A/B", "Indtjening"],
  ["Personaleomkostninger af bruttofortjenesten", "p", "Personaleomkostninger delt med bruttofortjeneste", "EmployeeBenefitsExpense", HR_BRUTTO, "-A/B", "Drift"],
  ["Omsætning pr. ansat", "k", "Nettoomsætning delt med det gennemsnitlige antal ansatte", HR_OMS, "AverageNumberOfEmployees", "A/B", "Drift"], ["Resultat pr. ansat", "k", "Årets resultat delt med det gennemsnitlige antal ansatte", "ProfitLoss", "AverageNumberOfEmployees", "A/B", "Drift"],
  ["Tid før kunderne betaler", "d", "Tilgodehavender fra salg ved årets slutning delt med nettoomsætning, gange årets dage. Moms i tilgodehavender er ikke trukket fra", "ShorttermTradeReceivables CurrentTradeReceivables", HR_OMS, "A/B*D", "Drift"],
  ["Tid, varer ligger på lager", "d", "Varebeholdninger ved årets slutning delt med vareforbrug, gange årets dage. Mangler vareforbrug, bruger vi produktionsomkostninger", HR_LAGER, HR_VARE, "A/-B*D", "Drift"],
  ["Tid før leverandører får penge", "d", "Leverandørgæld ved årets slutning delt med vareforbrug, gange årets dage. Mangler vareforbrug, bruger vi produktionsomkostninger. Moms er ikke trukket fra", "ShorttermTradePayables TradeAndOtherCurrentPayablesToTradeSuppliers", HR_VARE, "A/-B*D", "Drift"],
  ["Tid, pengene er bundet i driften", "d", "Tid på lager plus tid før kunderne betaler, minus tid før leverandører får penge", {navn:"Tid på lager og hos kunder", noegle:["Tid, varer ligger på lager", "Tid før kunderne betaler"]}, {navn:"Tid før leverandører får penge", noegle:["Tid før leverandører får penge"]}, "A-B", "Drift"],
  ["Vækst i omsætning", "p", "Nettoomsætning i år delt med året før, minus 1", HR_OMS, "foer", "A/B-1", "Vækst"], ["Vækst i bruttofortjeneste", "p", "Bruttofortjeneste i år delt med året før, minus 1", HR_BRUTTO, "foer", "A/B-1", "Vækst"],
  ["Vækst i aktiver", "p", "Aktiver i alt i år delt med året før, minus 1", "Assets", "foer", "A/B-1", "Vækst"], ["Vækst i egenkapital", "p", "Egenkapital i år delt med året før, minus 1", "Equity", "foer", "A/B-1", "Vækst"],
  ["Vækst i gæld", "p", "Gæld i alt i år delt med året før, minus 1", "LiabilitiesOtherThanProvisions Liabilities", "foer", "A/B-1", "Gæld, kapital og investering"], ["Ændring i gæld", "k", "Gæld i alt i år minus året før", "LiabilitiesOtherThanProvisions Liabilities", "foer", "A-B", "Gæld, kapital og investering"],
  ["Ændring i varelager", "k", "Varebeholdninger i år minus året før. Et plus betyder, at der er bundet flere penge i varer", "Inventories", "foer", "A-B", "Gæld, kapital og investering"], ["Ændring i tilgodehavender fra salg", "k", "Tilgodehavender fra salg i år minus året før. Et plus betyder, at kunderne skylder mere", "ShorttermTradeReceivables CurrentTradeReceivables", "foer", "A-B", "Gæld, kapital og investering"],
  ["Ændring i materielle anlæg", "k", "Materielle anlægsaktiver i år minus året før. Køb trækker op. Salg og afskrivninger trækker ned", "PropertyPlantAndEquipment", "foer", "A-B", "Gæld, kapital og investering"]];
const HR_BEREGN = {"A/B":(a, b) => b > 0 ? a / b : null, "-A/B":(a, b, d, n) => (n[4].startsWith("Other") ? b < 0 : b > 0) ? n[4].startsWith("Other") ? a / -b : -a / b : null, "A-B":(a, b) => a - b, "A":a => a, "A/-B*D":(a, b, d) => b < 0 ? a / -b * d : null, "A/B*D":(a, b, d) => b > 0 ? a / b * d : null, "A/B-1":(a, b) => b > 0 ? a / b - 1 : null};
// Vækst kræver to hele år i samme valuta. Ellers er sammenligningen skæv
const hrLige = (s, i) => s.aar[i + 1]?.valuta === s.aar[i].valuta && [i, i + 1].every(j => !s.aar[j].dage || Math.abs(s.aar[j].dage - 365) <= 20);
const hrN = (s, n, i) => { const foer = n[4] === "foer", a = hrG(s, n[3], i), b = foer ? hrLige(s, i) ? hrG(s, n[3], i + 1) : null : n[4] === "" ? 0 : hrG(s, n[4], i); if (a == null || b == null) return null;
  return n[0] === "EBITDA" && /^Adjust/.test(hrFind(s, n[4]).celler[i].tag) ? a + b : HR_BEREGN[n[5]](a, b, s.aar[i].dage || 365, n); };
const hrP1 = v => v.toLocaleString("da-DK", {minimumFractionDigits:1, maximumFractionDigits:1}).replace(/^-0,0$/, "0,0").replace("-", "−");
const hrNt = (n, v) => v == null ? "–" : n[1] === "p" ? hrP1(v * 100) + " %" : n[1] === "x" ? hrP1(v) : n[1] === "d" ? hrTal(v, 1) + (Math.abs(Math.round(v)) === 1 ? " dag" : " dage") : hrTal(v);
// Danske navne til de poster hos de store selskaber, der ikke har en fast plads. Resten står med navnet fra filen
const HR_DANSK = {"OtherAdjustmentsForNoncashItems":"Andre poster uden betaling","GainsLossesOnCashFlowHedgesBeforeTax":"Gevinst og tab på sikring af pengestrømme, før skat","GainsLossesOnExchangeDifferencesOnTranslationBeforeTax":"Kursforskelle ved omregning, før skat","PurchaseOfTreasuryShares":"Køb af egne aktier","CancellationOfTreasuryShares":"Annullering af egne aktier","OtherComprehensiveIncomeThatWillBeReclassifiedToProfitOrLossNetOfTax":"Anden totalindkomst, der senere kommer med i resultatet","OtherComprehensiveIncomeThatWillNotBeReclassifiedToProfitOrLossNetOfTax":"Anden totalindkomst, der ikke kommer med i resultatet","OtherComprehensiveIncomeBeforeTaxGainsLossesOnRemeasurementsOfDefinedBenefitPlans":"Ny måling af pensionsordninger, før skat","IncreaseDecreaseThroughSharebasedPaymentTransactions":"Aktiebaseret aflønning","ComprehensiveIncomeAttributableToNoncontrollingInterests":"Totalindkomst til minoritetsinteresser","ComprehensiveIncomeAttributableToOwnersOfParent":"Totalindkomst til moderselskabets ejere","DividendsReceivedClassifiedAsInvestingActivities":"Modtaget udbytte (investeringer)","DividendsReceivedClassifiedAsOperatingActivities":"Modtaget udbytte (drift)","NoncurrentDerivativeFinancialLiabilities":"Langfristet gæld fra afledte finansielle instrumenter","NoncurrentDerivativeFinancialAssets":"Langfristede afledte finansielle instrumenter","IncomeTaxRelatingToComponentsOfOtherComprehensiveIncome":"Skat af anden totalindkomst","OtherComprehensiveIncomeBeforeTaxExchangeDifferencesOnTranslation":"Kursforskelle i anden totalindkomst, før skat","OtherComprehensiveIncomeBeforeTaxCashFlowHedges":"Sikring af pengestrømme i anden totalindkomst, før skat","IncomeTaxRelatingToCashFlowHedgesOfOtherComprehensiveIncome":"Skat af sikring af pengestrømme","CashFlowsFromUsedInOperatingAndInvestingActivities":"Pengestrømme fra drift og investeringer","IncomeTaxRelatingToComponentsOfOtherComprehensiveIncomeThatWillBeReclassifiedToProfitOrLoss":"Skat af det, der senere kommer med i resultatet","IncomeTaxRelatingToComponentsOfOtherComprehensiveIncomeThatWillNotBeReclassifiedToProfitOrLoss":"Skat af det, der ikke kommer med i resultatet","CashAndCashEquivalentsIfDifferentFromStatementOfFinancialPosition":"Likvider i pengestrømsopgørelsen","PurchaseOfPropertyPlantAndEquipmentAndPurchaseOfIntangibleAssetsClassifiedAsInvestingActivities":"Køb af materielle og immaterielle anlægsaktiver","ProceedsFromSalesOfPropertyPlantAndEquipmentAndProceedsFromSalesOfIntangibleAssetsClassifiedAsInvestingActivities":"Salg af materielle og immaterielle anlægsaktiver","IncreaseDecreaseThroughTransactionsWithOwners":"Transaktioner med ejerne","CurrentReceivablesFromSubsidaries":"Kortfristede tilgodehavender hos datterselskaber","IncreaseDecreaseThroughChangesInOwnershipInterestsInSubsidiariesThatDoNotResultInLossOfControl":"Ændrede ejerandele i datterselskaber","NoncurrentProvisionsForEmployeeBenefits":"Langfristede hensættelser til medarbejdere","ReclassificationAdjustmentsOnCashFlowHedgesBeforeTax":"Sikring af pengestrømme, flyttet til resultatet, før skat","ReclassificationAdjustmentsOnCashFlowHedgesBeforeTaxFinanceIncomeCost":"Sikring af pengestrømme, flyttet til finansielle poster, før skat","ProceedsFromSalesOfInvestmentsOtherThanInvestmentsAccountedForUsingEquityMethod":"Salg af andre investeringer","PurchaseOfInvestmentsOtherThanInvestmentsAccountedForUsingEquityMethod":"Køb af andre investeringer","AdjustmentsForLossesGainsOnDisposalOfNoncurrentAssets":"Regulering for tab og gevinst ved salg af anlægsaktiver","AdjustmentsForDecreaseIncreaseInWorkingCapital":"Ændring i arbejdskapital","CurrentTaxAssetsNoncurrent":"Langfristet tilgodehavende selskabsskat","CurrentAssetsOtherThanAssetsOrDisposalGroupsClassifiedAsHeldForSaleOrAsHeldForDistributionToOwners":"Omsætningsaktiver uden aktiver til salg","PurchaseOfFinancialInstrumentsClassifiedAsInvestingActivities":"Køb af finansielle instrumenter","ProceedsFromSalesOrMaturityOfFinancialInstrumentsClassifiedAsInvestingActivities":"Salg og udløb af finansielle instrumenter","OtherNoncurrentFinancialAssets":"Andre langfristede finansielle aktiver","DecreaseIncreaseThroughTaxOnSharebasedPaymentTransactions":"Skat af aktiebaseret aflønning","CurrentInvestments":"Kortfristede værdipapirer"};
/* Hvornår kan det næste regnskab ventes? Kun et regnestykke på de seneste fem afleveringer, aldrig en dom om, at nogen er for sent på den.
   Kræver tre hele år i træk med samme slutdato. Er et regnskab rettet, tæller den første udgave. */
function hrNaeste(dok, idag = Date.now()){
  const D = 864e5, foerst = new Map();
  for (const x of dok) if (x.start && x.slut && x.off){ const f = foerst.get(x.slut); if (!f || x.off < f.off) foerst.set(x.slut, x); }
  const l = [...foerst.values()].sort((a, b) => b.slut.localeCompare(a.slut)), brug = [];
  for (const x of l){
    const dage = (Date.parse(x.slut) - Date.parse(x.start)) / D + 1, vent = Math.round((Date.parse(x.off.slice(0, 10)) - Date.parse(x.slut)) / D), f = brug.at(-1);
    if (brug.length === 5 || dage < 350 || dage > 380 || vent < 1 || vent > 400 || f && Math.abs((Date.parse(f.slut) - Date.parse(x.slut)) / D - 365) > 3) break;
    brug.push({slut:x.slut, vent});
  }
  if (brug.length < 3) return null;
  const n = new Date(brug[0].slut + "T00:00Z"), m = n.getUTCMonth(), sidst = new Date(n.getTime() + D).getUTCDate() === 1;
  const slut = sidst ? Date.UTC(n.getUTCFullYear() + 1, m + 1, 0) : Date.UTC(n.getUTCFullYear() + 1, m, n.getUTCDate()), v = brug.map(x => x.vent), dag = t => new Date(t).toISOString().slice(0, 10);
  const fra = slut + Math.min(...v) * D, til = slut + Math.max(...v) * D;
  return {antal:brug.length, min:Math.min(...v), max:Math.max(...v), slut:dag(slut), fra:dag(fra), til:dag(til), forbi:idag > til + D};
}
const hrNaesteKort = n => n && !n.forbi ? `<p class="note">Næste regnskab ventes ${n.fra === n.til ? "omkring " + dato(n.fra) : `mellem ${dato(n.fra)} og ${dato(n.til)}`}. Det er et skøn ud fra de seneste ${n.antal} år.</p>` : "";
const hrNaesteLang = n => n ? `<div class="boks"><b>Hvornår kommer det næste?</b><p>De seneste ${n.antal} regnskaber blev offentliggjort ${n.min === n.max ? n.min : `${n.min} til ${n.max}`} dage efter årets slutning. ${n.forbi ? `Regnskabet til ${dato(n.slut)} har vi ikke fået endnu. Der kan være en almindelig grund, for eksempel et nyt regnskabsår.` : `Følger det næste samme mønster, kommer regnskabet til ${dato(n.slut)} ${n.fra === n.til ? "omkring " + dato(n.fra) : `mellem ${dato(n.fra)} og ${dato(n.til)}`}.`}</p><p class="note">Datoerne er vores regnestykke. De er ikke oplyst af virksomheden.</p></div>` : "";
// Store rapporter, der kun findes som webside, laver vi selv en PDF af om natten (rapportpdf.py i dealradar). Listen siger hvilke
const HR_EGEN = `${SUPABASE_URL}/storage/v1/object/public/rapporter/`;
async function hrEgnePdf(l, cvr){
  if (!l.some(x => x.web && !x.pdf)) return;
  try{ const {d} = await hentTop("rapportpdf");
    for (const x of l){ if (!x.web || x.pdf) continue;
      const n = x.web.split("/").pop().replace(/\.[^.]*$/, "").slice(-16); if (/^[\w-]{16}$/.test(n) && Object.hasOwn(d, n)) Object.assign(x, {pdf:`${HR_EGEN}${cvr}/${n}.pdf`, mb:d[n], web:null, lavet:true}); }
  }catch{}   // uden listen virker rapporterne som før
}
const hrDok = u => u.startsWith(HR_EGEN) ? u : `${HR_URL}?dok=${encodeURIComponent(u)}`;

function hrSoejler(v, W, H, tekst, aar){
  const o = v.slice().reverse(), k = o.map(x => x ?? 0), mx = Math.max(0, ...k), mn = Math.min(0, ...k), sp = mx - mn || 1, w = W / o.length, luft = tekst ? 22 : 1, y0 = luft + mx / sp * H;
  return o.map((x, i) => { const m = w * i + w / 2, b = w * (tekst ? .66 : .72), h = Math.abs(x ?? 0) / sp * H, t = x >= 0 ? y0 - h : y0;
    return (x == null ? tekst ? `<text x="${m}" y="${y0 - 8}" text-anchor="middle">?</text>` : "" : `<rect class="${x < 0 ? "m" : ""}" x="${m - b / 2}" y="${t}" width="${b}" height="${Math.max(1, h)}" rx="${tekst ? 3 : 0}"/>${tekst ? `<text class="t" x="${m}" y="${x >= 0 ? t - 7 : t + h + 16}" text-anchor="middle">${esc(tekst(x))}</text>` : ""}`)
      + (aar ? `<text x="${m}" y="${H + 62}" text-anchor="middle">${esc(aar[aar.length - 1 - i])}</text>` : ""); }).join("") + `<line x1="0" x2="${W}" y1="${y0}" y2="${y0}"/>`;
}

// Det hentede regnskab for den virksomhed, man ser på, så det kun bliver hentet én gang
let hrLager = null;
function hrHentTal(cvr){
  if (hrLager?.cvr !== String(cvr)){ const x = hrLager = {cvr:String(cvr)}; x.p = fetch(`${HR_URL}?cvr=${cvr}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(40000)}).then(async s => { if (!s.ok && s.status !== 404 && s.status !== 401) throw 0; return s.ok ? s.json() : null; }); x.p.catch(() => { if (hrLager === x) hrLager = null; }); }
  return hrLager.p;
}
/* Ti år på virksomhedens side. Tallene kommer fra hele regnskabet hos Erhvervsstyrelsen og bliver ikke gemt hos os.
   Kun når det nyeste år er præcis det samme tal, som vi viser i forvejen. Så blander vi aldrig koncern og selskab. Svarer null, når der ikke er flere år end de fem */
function hrTiAar(r, d){
  const ens = (a, b) => a != null && b != null && Math.abs(a - b) <= 1, sidst = +r.periode_slut.slice(0, 4), K = v => v == null ? null : Math.round(v / 1000);
  for (const s of Object.values(d?.saet || {})){
    const res = i => hrG(s, "ProfitLoss", i), ek = i => hrG(s, "Equity", i), bal = i => hrG(s, "Assets EquityAndLiabilities", i);
    if (s.aar[0]?.slut !== r.periode_slut || s.aar[0].valuta !== "DKK" || !ens(K(res(0)), r.resultat) || !ens(K(ek(0)), r.egenkapital)) continue;
    const rk = [], tjek = [], rettet = [], ny = (t, i) => { const c = hrFind(s, t)?.celler[i]; return c && c.rettet != null && !ens(K(c.rettet), K(c.v)); };
    for (let y = sidst - 9; y <= sidst; y++){
      const i = s.aar.map((a, j) => [a, j]).filter(([a]) => +a.slut.slice(0, 4) === y && a.valuta === "DKK").sort((a, b) => (b[0].dage || 365) - (a[0].dage || 365))[0]?.[1];
      if (i == null){ if (rk.length) rk.push({y, v:[null, null, null]}); continue; }
      if (s.aar[i].tjek.some(t => !t.ok)) tjek.push(y);
      if (["ProfitLoss", "Equity", "Assets EquityAndLiabilities"].some(t => ny(t, i))) rettet.push(y);
      const e = ek(i), b = bal(i); rk.push({y, md:Math.round((s.aar[i].dage || 365) / 30.4), v:[K(res(i)), K(e), b > 0 && e != null ? 100 * e / b : null]});
    }
    return rk.length > 5 ? {rk, tjek, rettet} : null;
  }
  return null;
}

async function hentRegnskab(){
  const A = $("helregn"); if (!A || A.dataset.i) return;
  A.dataset.i = 1; const cvr = A.dataset.cvr, her = () => $("helregn") === A;
  A.innerHTML = '<p class="note" role="status">Henter hele regnskabet…</p>';
  try{
    const d = await hrHentTal(cvr); if (!her()) return;
    if (!d){ A.innerHTML = ""; return; }   // funktionen er ikke lagt ind i Supabase endnu
    await hrEgnePdf(d.dok, cvr); if (!her()) return;
    if (!d.dok.length){ A.innerHTML = UDEN_PLIGT[A.dataset.form] ? "" : cvrVej(cvr, "Vi har ikke fundet en årsrapport."); return; }
    for (const s of Object.values(d.saet)) for (const x of s.afsnit.andre || []) x.navn = HR_DANSK[x.celler.find(Boolean)?.tag] || x.navn;
    hr = {d, bank:!!A.dataset.bank, art:hrArt(d), del:Object.keys(d.saet).length ? "resultat" : "dok", q:"", nul:false, i:null};
    visLive(d); tegnRegnskab(); hrTop();
  }catch{
    if (!her()) return;
    A.innerHTML = '<h3>Hele regnskabet</h3><p>Regnskabet kunne ikke hentes lige nu.</p><button class="ghost" type="button" id="hrIgen">Prøv igen</button>' + cvrVej(cvr, "Virker det stadig ikke?");
    $("hrIgen").onclick = () => { delete A.dataset.i; hentRegnskab(); };
  }
}
const hrHoved = s => { const n = hrAar || s.aar.length, md = a => Math.round((a.dage || 365) / 30.4);
  return `<thead><tr><th scope="col">${hrBland(s) ? "Tusinde" : esc(hrValuta(s))}</th>${s.aar.slice(0, n).map(a => `<th scope="col">${esc(a.slut.endsWith("-12-31") ? a.slut.slice(0, 4) : dato(a.slut))}<small>${Math.abs(md(a) - 12) > 0 ? md(a) + " måneder" : "12 måneder"}${hrBland(s) ? "<br>" + esc(hrVa(a)) : ""}</small></th>`).join("")}<th scope="col">Ændring<small>seneste år</small></th><th scope="col" class="sp">Udvikling</th></tr></thead>`; };
const hrSpark = (v, s) => { const j = s ? s.aar.findIndex(a => a.valuta !== s.aar[0].valuta) : -1; if (j > 0) v = v.slice(0, j); return `<td class="sp"><svg viewBox="0 0 80 26" width="80" height="26" aria-hidden="true">${hrSoejler(v.slice(0, 5), 80, 24)}</svg></td>`; };
function hrTabel(){
  const s = hr.d.saet[hr.art], n = hrAar || s.aar.length;
  if (hr.del === "noegle") return `<div class="hrt" tabindex="0" role="region" aria-label="Nøgletal"><table>${hrHoved(s)}<tbody>${HR_NOEGLE.map((x, i) => { const v = s.aar.map((_, j) => hrN(s, x, j)), bel = x[1] === "k", d = v[0] == null || v[1] == null || bel && !hrEens(s) ? null : v[0] - v[1];
    if (v.slice(0, n).every(y => y == null)) return "";
    return `<tr><th scope="row"><button type="button" data-n="${i}">${x[0]}</button></th>${v.slice(0, n).map(y => `<td class="${y < 0 ? "neg" : ""}">${hrNt(x, y)}</td>`).join("")}<td>${d == null ? "–" : (d > 0 ? "+" : "") + (x[1] === "p" ? hrNt(x, d).replace(" %", " point") : hrNt(x, d))}</td>${hrSpark(v, bel ? s : null)}</tr>`; }).join("")}</tbody></table></div>`;
  const q = hr.q.trim().toLowerCase(), l = s.afsnit[hr.del].map((x, i) => [x, i]).filter(([x]) => x.navn.toLowerCase().includes(q) && x.celler.slice(0, n).some(Boolean) && !(hr.nul && x.celler.every(c => !c?.v)));
  if (!l.length) return "<p>Ingen poster passer.</p>";
  return `<div class="hrt" tabindex="0" role="region" aria-label="${esc(HR_DEL.find(x => x[0] === hr.del)[1])}"><table>${hrHoved(s)}<tbody>${l.map(([x, i]) => { const e = hrAnt(x) ? 1 : hrEnh, a = x.celler[0], b = x.celler[1], d = a && b && (hrEens(s) || hrAnt(x)) ? a.v - b.v : null;
    return `<tr class="n${x.niveau}"><th scope="row"><button type="button" data-r="${i}">${esc(x.navn)}</button></th>${x.celler.slice(0, n).map(c => `<td class="${c?.v < 0 && x.niveau ? "neg" : ""}">${c ? hrTal(c.v, e) + (c.rettet !== undefined && hrTal(c.rettet, e) !== hrTal(c.v, e) ? "*" : "") : "–"}</td>`).join("")}<td class="${hr.del === "resultat" && d && hrTal(d, e) !== "0" ? d < 0 ? "neg" : "pos" : ""}">${d == null ? "–" : (d > 0 ? "+" : "") + hrTal(d, e)}</td>${hrSpark(x.celler.map(c => c ? c.v : null), hrAnt(x) ? null : s)}</tr>`; }).join("")}</tbody></table></div>`;
}
// Banker: det nyeste år er læst i bankens rapporter og findes ikke som datafil. Så står de tal, vi har, over tabellen
function hrBankAar(s){
  const {slut, nytal} = $("helregn").dataset; if (!nytal || !(slut > s.aar[0].slut) || hr.del === "noter" || hr.del === "andre") return ""; const y = slut.slice(0, 4);
  return `<div class="boks" id="hrBank"><p><b>${y}</b><br>${esc(nytal)}</p><p class="note">Tallene har vi læst i bankens egne rapporter hos Erhvervsstyrelsen. Hele regnskabet for ${y} findes ikke som en fil, vi kan læse. Tabellen herunder går derfor kun til og med ${s.aar[0].slut.slice(0, 4)}.</p></div>`;
}
function hrNoter(){
  const s = hr.d.saet[hr.art], u = [], aar = a => a.slut.slice(0, 4), fejl = s.aar.slice(0, hrAar || s.aar.length).filter(a => a.tjek.some(t => !t.ok));
  if (fejl.length) u.push(`<b class="hra">Tjek tallene for ${fejl.map(aar).join(", ")}.</b> En sum i datafilen stemmer ikke med delene. Vi viser tallene, som de står, og retter dem ikke. Se årsrapporten.`);
  if (hr.d.fejl.length) u.push(`Regnskabet for ${hr.d.fejl.map(x => x.slice(0, 4)).join(", ")} kunne ikke læses.`);
  if (hr.d.ifrs) u.push(`Virksomheden følger de internationale regnskabsregler (IFRS). ${hr.art !== "koncern" ? "Tallene er kun for selskabet selv." : hr.d.koncernSikker === false ? "Filen siger ikke tydeligt, om tallene er for hele koncernen eller kun selskabet. Se årsrapporten." : "Tallene er for hele koncernen."}`);
  const {slut:nyest, nytal} = $("helregn").dataset;
  if (nyest && nyest > s.aar[0].slut && !nytal) u.push(`Tallene her går til og med ${aar(s.aar[0])}. Vi har ikke en datafil med hele regnskabet for ${nyest.slice(0, 4)}.`);
  if (hr.d.andreRegler?.length) u.push(`Selskabet har skiftet regnskabsregler. ${hr.d.andreRegler.map(x => x.slice(0, 4)).join(", ")} kan derfor ikke stå ved siden af de andre år. Se årsrapporten.`);
  const saer = s.aar.filter(a => a.dage && Math.abs(a.dage - 365) > 20).map(aar); if (saer.length) u.push(`Regnskabet for ${saer.join(", ")} dækker ikke et helt år. Pas på, når du sammenligner.`);
  if (hrBland(s)) u.push('<b class="hra">Årene er ikke i samme valuta</b> og kan ikke sammenlignes direkte.');
  if (hr.del === "resultat" && !hr.d.ifrs && hrG(s, "Revenue", 0) == null) u.push("Selskabet oplyser ikke nettoomsætningen. Det må mindre selskaber gerne lade være med.");
  if (s.afsnit[hr.del]?.some(x => x.beregnet)) u.push('"Ikke fordelt i filen" har vi regnet ud. Beløbet indgår i summen, men mangler som egen post i datafilen. Se årsrapporten.');
  const e = hrEnh, vist = (s.afsnit[hr.del] || []).some(x => x.celler.slice(0, hrAar || s.aar.length).some(c => c && c.rettet !== undefined && hrTal(c.rettet, hrAnt(x) ? 1 : e) !== hrTal(c.v, hrAnt(x) ? 1 : e)));
  if (vist) u.push('Tal med * er ændret i regnskabet året efter. Tryk på posten for at se det nye tal.');
  if (hr.del === "noter" && s.afsnit.noter.some(hrAnt)) u.push('Antal ansatte er her gennemsnittet fra regnskabet. Øverst på siden står det nyeste tal fra CVR, og det kan være et andet.');
  if (hr.del === "andre") u.push(`Poster, der ikke har en fast plads i vores opstilling. De står med fortegnet fra datafilen, og nogle har det engelske navn derfra.`);
  if (hr.del === "noegle") { u.push("Tryk på et nøgletal for at se regnestykket. Tallene er ikke en kreditvurdering."); const mgl = HR_NOEGLE.filter(x => s.aar.slice(0, hrAar || s.aar.length).every((_, j) => hrN(s, x, j) == null)).map(x => x[0]); if (mgl.length) u.push("Kan ikke regnes ud, fordi tal mangler: " + mgl.join(", ") + "."); }
  if (hr.del !== "noegle") u.push(RUND);
  u.push('– betyder "Ikke oplyst". 0 betyder, at selskabet har oplyst nul. Tal fra Erhvervsstyrelsen.');
  return u.map(x => `<p class="note">${x}</p>`).join("");
}
// Vi viser altid rapporten hos os selv. Kun når det ikke kan lade sig gøre, får man vejen til CVR
const cvrVej = (cvr, t) => `<p class="note hrcvr">${t} <a href="https://datacvr.virk.dk/enhed/virksomhed/${encodeURIComponent(cvr)}" target="_blank" rel="noopener">Se regnskaberne i CVR</a></p>`;
async function hrHent(x, knap){
  const A = $("helregn"), navn = `${filNavn(A.dataset.navn)}-${A.dataset.cvr}-aarsrapport-${x.slut}`; if (A.dataset.rb || knap.disabled) return;
  knap.disabled = true; knap.textContent = "Henter…";
  try{ const r = await fetch(hrDok(x.pdf || x.web), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(90000)}); if (!r.ok) throw new Error(r.status); hentFilNed(await r.blob(), navn + (x.pdf ? ".pdf" : ".xhtml")); knap.textContent = "Filen er hentet"; }
  catch(e){ console.error(e); knap.textContent = "Prøv igen om lidt"; }
  knap.disabled = false;
}
// Øverst ved regnskabet: læs det nyeste, og hent de to nyeste. Resten ligger under "Årsrapporter"
const hrKanHentes = x => x.pdf || x.web && !(x.mb > HENT_MB);
function hrTop(){
  const T = $("rapTop"), A = $("helregn"), l = hr.d.dok.map((x, i) => [x, i]); if (!T || !A) return;
  const laes = l.find(([x]) => x.web || x.pdf), hent = A.dataset.rb ? [] : l.filter(([x]) => hrKanHentes(x)).slice(0, 2), aar = x => esc(x.slut.slice(0, 4));
  T.innerHTML = `<h4>Årsrapporten</h4><div class="rapk">${!laes ? "" : !laes[0].web && matchMedia("(pointer:coarse)").matches ? `<a class="btn" href="${esc(hrDok(laes[0].pdf))}" target="_blank" rel="noopener">Læs ${aar(laes[0])}</a>` : `<button type="button" class="btn" data-l="${laes[1]}">Læs ${aar(laes[0])}</button>`}${hent.map(([x, i]) => `<button type="button" class="ghost" data-h="${i}" aria-label="Hent årsrapport ${aar(x)}">Hent ${aar(x)}${x.mb > 25 ? " (stor fil)" : ""}</button>`).join("")}<button type="button" class="ghost" data-alle>Se alle ${l.length}</button></div>${A.dataset.rb || hent.length > 1 || l.length < 2 ? "" : cvrVej(A.dataset.cvr, "Den nyeste rapport er for stor til at hente her.")}`;
  T.onclick = e => {
    const k = e.target.closest("button"); if (!k) return;
    if (k.dataset.h) hrHent(hr.d.dok[k.dataset.h], k); else if (k.dataset.l) hrLaes(hr.d.dok[k.dataset.l]);
    else { hr.del = "dok"; tegnRegnskab('[data-d="dok"]'); $("helregn").scrollIntoView({block:"start"}); }
  };
}
function hrRapporter(){
  const l = hr.d.dok, z = $("helregn").dataset.rb ? 0 : hrTilZip().length;
  return `${$("helregn").dataset.pr ? "" : hrNaesteLang(hrNaeste(l))}${z > 1 ? `<p><button type="button" class="ghost" id="hrZ">Hent de ${z} nyeste i én fil</button></p>` : ""}<div class="hrd">${l.map((x, i) => `<div><b>Årsrapport ${esc(x.slut.slice(0, 4))}${x.rettet ? ' <span class="rb ro">Rettet</span>' : ""}<small>${x.start ? esc(dato(x.start)) + " til " : "Slut "}${esc(dato(x.slut))}. Offentliggjort ${esc(dato(x.off.slice(0, 10)))}</small></b>${x.web || x.pdf ? `<button type="button" class="ghost" data-l="${i}">Læs rapporten</button>` : ""}${x.pdf ? `<a href="${esc(hrDok(x.pdf))}" target="_blank" rel="noopener">Åbn PDF</a>` : ""}${$("helregn").dataset.rb || !hrKanHentes(x) ? "" : `<button type="button" class="ghost" data-h="${i}" aria-label="Hent årsrapport ${esc(x.slut.slice(0, 4))}">Hent</button>`}</div>`).join("")}</div>
    <p class="note">Det er de originale rapporter, som selskabet selv har sendt til Erhvervsstyrelsen.${l.some(x => x.lavet) ? " De store webrapporter har vi lavet om til PDF, så de er nemme at åbne. Billederne er gjort mindre. Tekst og tal er de samme." : ""}${l.some(x => !x.pdf) ? " De nyeste rapporter findes kun som webrapport og ikke som PDF. En hentet webrapport åbner i din browser." : ""}</p>${l.some(x => !hrKanHentes(x)) ? cvrVej($("helregn").dataset.cvr, "En eller flere rapporter er for store til at hente her.") : ""}`;
}
function tegnRegnskab(fokus){
  const A = $("helregn"), {d} = hr, s = d.saet[hr.art]; if (!A) return;
  const dele = HR_DEL.filter(([k]) => k === "dok" || s && (k === "noegle" || k === "analyse" && !hr.bank || s.afsnit[k]?.length));
  if (!dele.some(x => x[0] === hr.del)) hr.del = dele[0][0];
  A.innerHTML = `<h3>${s ? "Hele regnskabet" : "Årsrapporter"}</h3>${hr.del === "dok" || A.dataset.pr ? "" : hrNaesteKort(hrNaeste(d.dok))}
    ${s ? "" : `<p>${d.status === "ifrs" ? "Virksomheden bruger de internationale regnskabsregler. Vi kan ikke vise alle dens poster endnu, men du kan læse rapporterne her." : d.status === "uden_tal" ? "Regnskaberne findes ikke som datafil. Du kan læse rapporterne her." : "Vi kunne ikke læse tallene i datafilerne. Du kan læse rapporterne her."}</p>`}
    ${dele.length > 1 ? `<div class="hrf" role="group" aria-label="Del af regnskabet">${dele.map(([k, t]) => `<button type="button" data-d="${k}" aria-pressed="${k === hr.del}">${t}</button>`).join("")}</div>` : ""}
    ${hr.del !== "dok" && Object.keys(d.saet).length > 1 ? `<p class="hrk">${hr.art === "koncern" ? "Du ser <b>hele koncernen</b>, altså selskabet og dets datterselskaber." : "Du ser <b>kun selskabet selv</b>. Der er også tal for hele koncernen."} <button type="button" class="link" id="hrByt">${hr.art === "koncern" ? "Vis kun selskabet" : "Vis hele koncernen"}</button></p>` : ""}
    ${hr.del === "dok" ? hrRapporter() : hr.del === "analyse" ? hrAnalyse() : `${hrBankAar(s)}<div class="hrv">${hr.del === "noegle" ? "" : `<input type="search" id="hrQ" value="${esc(hr.q)}" placeholder="Find en post" aria-label="Find en post">`}
      <select id="hrA" aria-label="Antal år">${[[3, "3 år"], [5, "5 år"], [0, `Alle ${s.aar.length} år`]].filter(([n]) => n ? s.aar.length >= n || n === 3 : s.aar.length > 5).map(([n, t]) => `<option value="${n}" ${n === hrAar ? "selected" : ""}>${t}</option>`).join("")}</select>
      ${hr.del === "noegle" ? "" : `<label><input type="checkbox" id="hrN" ${hr.nul ? "checked" : ""}>Skjul nuller</label>`}</div><div id="hrT">${hrTabel()}</div>${A.dataset.rb ? '<p class="note">Virksomheden er reklamebeskyttet. Derfor kan regnskabet ikke hentes som fil.</p>' : '<p><button type="button" class="ghost" id="hrX">Hent til Excel</button></p>'}${hrNoter()}`}`;
  if (fokus) A.querySelector(fokus)?.focus({preventScroll:true});
  const v = A.querySelector('.hrf [aria-pressed="true"]'); if (v){ const f = v.parentNode; if (f.scrollWidth > f.clientWidth) f.scrollLeft = v.offsetLeft - f.offsetLeft - 40; }
}
// Én post i dybden: kurve, tal for hvert år og hvor de kommer fra
function hrPost(x){
  const s = hr.d.saet[hr.art], W = Math.min(520, innerWidth - 72), n = Math.min(10, s.aar.length), ens = s.aar.findIndex(a => a.valuta !== s.aar[0].valuta), g = ens < 0 || hrAnt(x) ? n : Math.min(n, ens), v = x.celler.slice(0, n), e = hrAnt(x) ? 1 : hrEnh, val = hrAnt(x) ? "" : " " + hrValuta(s);
  hrVindue(`<h2>${esc(x.navn)}</h2><p class="note">${hrAnt(x) ? "Antal" : val.trim()}</p><svg class="hrg" viewBox="0 0 ${W} 200" role="img" aria-label="${esc(x.navn + ": " + v.slice(0, g).map((c, i) => s.aar[i].slut.slice(0, 4) + " " + (c ? hrTal(c.v, e) + val : "ikke oplyst")).join(", "))}">${hrSoejler(v.slice(0, g).map(c => c ? c.v : null), W, 134, y => hrTal(y, e), s.aar.slice(0, g).map(a => a.slut.slice(0, 4)))}</svg>
    <div class="hrd">${v.map((c, i) => { const a = s.aar[i], val = hrAnt(x) ? "" : " " + hrVa(a), k = hr.d.dok.findIndex(y => y.slut === a.slut); return `<div><b>${esc(a.slut.slice(0, 4))}: ${c ? hrTal(c.v, e) + esc(val) : "Ikke oplyst"}<small>${c?.beregnet ? "Regnet ud af os. " : ""}${a.kunSammenligning ? "Fra regnskabet året efter. " : ""}${c?.rettet !== undefined ? `Ændret til ${hrTal(c.rettet, e)}${esc(val)} i regnskabet året efter. ` : ""}${c?.uens ? "Posten står med to forskellige tal i datafilen. " : ""}</small></b>${k >= 0 ? `<button type="button" class="ghost" data-l="${k}">Se rapporten</button>` : ""}</div>`; }).join("")}</div>
    ${x.beregnet ? "" : `<p class="note">Navn i datafilen: ${esc([...new Set(x.celler.map(c => c?.tag).filter(Boolean))].join(", "))}</p>`}`);
}
function hrRegnestykke(n){
  const s = hr.d.saet[hr.art], v = s.aar.map((_, i) => hrN(s, n, i)), W = Math.min(520, innerWidth - 72), ens = s.aar.findIndex(a => a.valuta !== s.aar[0].valuta), bel = n[1] === "k", m = Math.min(5, bel && ens > 0 ? ens : v.length), val = hrValuta(s), led = (t, j = 0) => { if (t === "") return ""; if (typeof t === "object"){ const o = hrSum(s, t, j), vis = x => x.n && x.n[1] !== "k" ? hrNt(x.n, x.v) : hrTal(x.v) + " " + esc(val); return o ? o.dele.map(x => `<div><b>${x.g < 0 ? "Minus " + esc(x.navn[0].toLowerCase() + x.navn.slice(1)) : esc(x.navn)}</b><span>${vis(x)}</span></div>`).join("") : t.navn === n[0] ? "" : `<div><b>${esc(t.navn)}</b><span>Kan ikke regnes ud</span></div>`; } const r = hrFind(s, t), y = hrG(s, t, j); return `<div><b>${r ? esc(r.navn) : t === HR_OMS ? "Nettoomsætning" : "Post i regnskabet"}${n[4] === "foer" ? ", " + esc(s.aar[j]?.slut.slice(0, 4) || "året før") : ""}</b><span>${y == null ? "Ikke oplyst" : hrTal(y, r && hrAnt(r) ? 1 : hrEnh) + (r && hrAnt(r) ? "" : " " + esc(val))}</span></div>`; };
  hrVindue(`<h2>${n[0]}</h2><p>${n[2]}.</p>${v.some(y => y != null) ? `<svg class="hrg" viewBox="0 0 ${W} 200" role="img" aria-label="${esc(n[0] + ": " + v.slice(0, m).map((y, i) => s.aar[i].slut.slice(0, 4) + " " + hrNt(n, y)).join(", "))}">${hrSoejler(v.slice(0, m), W, 134, y => hrNt(n, y), s.aar.slice(0, m).map(a => a.slut.slice(0, 4)))}</svg>` : ""}
    <h3>Regnestykket for ${esc(s.aar[0].slut.slice(0, 4))}</h3><div class="hrd">${led(n[3])}${n[4] === "foer" ? led(n[3], 1) : led(n[4])}<div><b>${n[0]}</b><b class="r">${bel && v[0] != null ? hrTal(v[0]) + " " + esc(val) : hrNt(n, v[0]).replace("–", "Kan ikke regnes ud")}</b></div></div>`);
}
function hrVindue(html, stor){
  const D = $("hrV"); D.className = stor ? "stor" : ""; D.innerHTML = `<button type="button" class="ghost luk" data-luk>Luk</button>${html}`; if (!D.open) D.showModal(); D.scrollTop = 0;
}
// En telefon kan ikke klare rapporter på 50 MB, men næsten det hele er billeder. Her bliver de store billeder skiftet ud med et tomt,
// mens filen bliver hentet, så de aldrig fylder i telefonen. Tekst, tal og skrifttyper er urørte
const HR_TOMT = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", HR_BILLEDE = 40000;
function hrUdenBilleder(svar, frem){ return (async () => {
  const L = svar.body.getReader(), D = new TextDecoder(), ud = [], START = /data:image\/(?:png|jpe?g|gif|webp);base64,/i; let rest = "", bil = null, smidt = false, n = 0, fjernet = 0, vist = 0;
  const tag = (t, slut) => {
    rest += t;
    for (;;){
      if (bil !== null){   // midt i et billede: find det tegn, der ikke hører til billedet
        const i = rest.search(/[^A-Za-z0-9+\/=]/); const del = i < 0 ? rest : rest.slice(0, i);
        if (!smidt && bil.length + del.length > HR_BILLEDE){ smidt = true; bil = ""; fjernet++; ud.push(HR_TOMT); } else if (!smidt) bil += del;
        rest = i < 0 ? "" : rest.slice(i); if (i < 0 && !slut) return;
        if (!smidt) ud.push(bil); bil = null; smidt = false; if (i < 0) return;
      }
      const m = START.exec(rest);
      if (!m){ const gem = slut ? 0 : 40; if (rest.length > gem){ ud.push(rest.slice(0, rest.length - gem)); rest = gem ? rest.slice(-gem) : ""; } return; }
      ud.push(rest.slice(0, m.index)); bil = m[0]; rest = rest.slice(m.index + m[0].length);
    }
  };
  for (;;){ const {done, value} = await L.read(); if (done) break; n += value.length; tag(D.decode(value, {stream:true})); if (n - vist > 3e6){ vist = n; frem?.(Math.round(n / 1e6)); } }
  tag(D.decode(), true); return {tekst:ud.join(""), fjernet};
})(); }
// Rapporten bliver vist i en lukket ramme. Intet i den kan køre kode eller hente noget udefra
async function hrLaes(x, ja){
  const titel = `<h2>Årsrapport ${esc(x.slut.slice(0, 4))}</h2>`, tlf = matchMedia("(pointer:coarse)").matches;
  if (!x.web){
    if (tlf){ hrVindue(`${titel}<p>Rapporten er en PDF. Den åbner i et nyt vindue på telefonen.</p><p><a class="btn hrb" href="${esc(hrDok(x.pdf))}" target="_blank" rel="noopener">Åbn PDF</a></p>`); return; }
    hrVindue(`${titel}<iframe class="pdf" title="Årsrapport ${esc(x.slut.slice(0, 4))}" src="${esc(hrDok(x.pdf))}"></iframe>`, true); return;
  }
  const let_ = tlf && x.mb > 15;
  if (x.mb > 70 || x.mb > 15 && !tlf && !ja){
    hrVindue(`${titel}<p>Rapporten fylder ca. ${x.mb} MB. ${x.mb > 70 ? "Det er for meget til, at vi kan vise den her." : "Det kan tage lidt tid at åbne den."}</p><p>Tallene fra regnskabet finder du under de andre knapper, fx Resultat og Nøgletal.</p>${x.mb <= 70 ? '<button type="button" class="btn hrb" id="hrJa">Åbn rapporten</button>' : cvrVej(hr.d.cvr || $("helregn").dataset.cvr, "Du kan åbne rapporten hos Erhvervsstyrelsen.")}`);
    if ($("hrJa")) $("hrJa").onclick = () => hrLaes(x, true); return;
  }
  hrVindue(`${titel}<p role="status" id="hrFrem">Henter rapporten…${let_ ? " Det er en stor fil, så det kan tage lidt tid." : ""}</p>`, true); const D = $("hrV"), nr = D.dataset.nr = String(Math.random());
  try{
    const r = await fetch(hrDok(x.web), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(let_ ? 180000 : 90000)}); if (!r.ok) throw 0;
    const {tekst, fjernet} = let_ && r.body ? await hrUdenBilleder(r, mb => { if (D.open && D.dataset.nr === nr && $("hrFrem")) $("hrFrem").textContent = `Henter rapporten… ${mb} MB`; }) : {tekst:await r.text(), fjernet:0};
    if (!D.open || D.dataset.nr !== nr) return;
    const bred = Math.min(2000, Math.max(860, 16 + (parseFloat(/\.w0\{width:([\d.]+)px/.exec(tekst)?.[1]) || 0)));   // så brede sider ikke bliver skåret af
    const dok = new DOMParser().parseFromString(tekst, "application/xhtml+xml"); if (dok.querySelector("parsererror")) throw 0;
    dok.querySelectorAll("script,iframe,object,embed,form,base,meta,link").forEach(e => e.remove());
    // Filen skal vises som den XHTML, den er. Læst som almindelig HTML falder siderne fra hinanden
    const NS = "http://www.w3.org/1999/xhtml", hoved = dok.querySelector("head") || dok.documentElement.insertBefore(dok.createElementNS(NS, "head"), dok.documentElement.firstChild), regel = dok.createElementNS(NS, "meta"), hvid = dok.createElementNS(NS, "style");
    regel.setAttribute("http-equiv", "Content-Security-Policy"); regel.setAttribute("content", "default-src 'none';style-src 'unsafe-inline';img-src data:;font-src data:"); hoved.prepend(regel);
    hvid.textContent = "html{background:#fff}"; hoved.prepend(hvid);
    // Hvid tekst stod oven på et billede, der nu er væk. Den får en farve, man kan se
    if (fjernet) dok.querySelectorAll("style").forEach(s => { s.textContent = s.textContent.replace(/(\.fc[0-9a-f]+\{color:)(?:rgb\((?:2[2-5]\d,?){3}\)|white|#fff(?:fff)?)/gi, "$1#5b6675"); });
    const adr = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(dok)], {type:"application/xhtml+xml"}));
    if (!D.open || D.dataset.nr !== nr) return;
    hrVindue(`${titel}${fjernet ? '<p class="note" id="hrLet">Vist uden store billeder, så den kan åbnes på en telefon. Forsiden og figurer kan være tomme. Tryk på Hent for at få hele rapporten.</p>' : ""}<div class="hrz"><button type="button" class="ghost" data-z="-1" aria-label="Gør mindre">−</button><button type="button" class="ghost" data-z="1" aria-label="Gør større">+</button></div><div class="hrr"><iframe sandbox="" title="Årsrapport ${esc(x.slut.slice(0, 4))}"></iframe></div>`, true);
    const R = D.querySelector(".hrr"), F = R.firstChild; let z = Math.min(1, R.clientWidth / bred);
    const maal = () => { F.style.width = Math.max(bred, R.clientWidth / z) + "px"; F.style.height = R.clientHeight / z + "px"; F.style.transform = `scale(${z})`; };
    F.onload = () => URL.revokeObjectURL(adr); F.src = adr; maal();
    D.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { z = Math.max(.3, Math.min(2.5, z * (b.dataset.z > 0 ? 1.25 : .8))); maal(); });
  }catch{ if (D.open && D.dataset.nr === nr) hrVindue(`${titel}<p>Rapporten kunne ikke åbnes lige nu. Prøv igen om lidt.</p>${x.pdf ? `<p><a class="btn hrb" href="${esc(hrDok(x.pdf))}" target="_blank" rel="noopener">Åbn PDF</a></p>` : ""}`); }
}
$("firma").addEventListener("click", e => {
  if (!e.target.closest("#helregn")) return; const b = e.target.closest("button"), t = e.target.closest("tbody tr")?.querySelector("button"), k = b || t; if (!k) return;
  if (k.id === "hrX") return hrExcel(k);
  if (k.id === "hrZ") return hrZip(k);
  if (k.dataset.h) return hrHent(hr.d.dok[k.dataset.h], k);
  if (k.id === "hrByt"){ hr.art = hr.art === "koncern" ? "selskab" : "koncern"; tegnRegnskab("#hrByt"); }
  else if (k.dataset.d){ hr.del = k.dataset.d; hr.q = ""; tegnRegnskab(`[data-d="${k.dataset.d}"]`);
    if (innerWidth <= 640) document.querySelector("#helregn .hrf")?.nextElementSibling?.scrollIntoView({block:"start"}); }
  else if (k.dataset.ap) hrPost(hrFind(hr.d.saet[hr.art], k.dataset.ap)); else if (k.dataset.r) hrPost(hr.d.saet[hr.art].afsnit[hr.del][k.dataset.r]); else if (k.dataset.n) hrRegnestykke(HR_NOEGLE[k.dataset.n]); else if (k.dataset.l) hrLaes(hr.d.dok[k.dataset.l]);
});
$("firma").addEventListener("keydown", e => { if (e.target.closest("#helregn") && /^Arrow(Left|Right)$/.test(e.key)) e.stopPropagation(); });
$("firma").addEventListener("input", e => { if (e.target.id === "hrQ"){ hr.q = e.target.value; $("hrT").innerHTML = hrTabel(); } });
$("firma").addEventListener("change", e => {
  const i = e.target.id, v = e.target.value;
  if (i === "hrA") hrAar = +v; else if (i === "hrN") hr.nul = e.target.checked; else return;
  tegnRegnskab("#" + i);
});
$("hrV").addEventListener("click", e => { if (e.target === $("hrV") || e.target.closest("[data-luk]")) $("hrV").close(); else { const l = e.target.closest("[data-l]"); if (l) hrLaes(hr.d.dok[l.dataset.l]); } });
$("hrV").addEventListener("close", () => { $("hrV").innerHTML = ""; });
addEventListener("hashchange", () => { if ($("hrV").open) $("hrV").close(); });
