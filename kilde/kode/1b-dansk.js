/* Søg med dine egne ord: faste regler oversætter en dansk sætning til de almindelige filtre. Ingen AI, og sætningen forlader ikke browseren.
   laesDansk(tekst) -> {f: felterne, sorter: rækkefølgen, hvis sætningen siger den, valgt: [grænser, vi selv har sat], kanIkke: [det, vi ikke kan søge på], ukendt: [ord, vi ikke forstod]}. Vi gætter ikke på resten. */
const DAORD = [   // [ord i sætningen, branchekode eller gruppe]. Længste udtryk først
  ["hoteller og restauranter", "55-56"], ["tømrer|snedker", "433200"], ["maler(?:firma|mester)?", "433410"], ["murer", "439100"], ["elektriker|elinstallatør|el-installatør", "432100"], ["vvs|blikkenslager", "432200"], ["tagdækker", "434100"], ["glarmester", "433420"],
  ["ejendomsmægler", "683110"], ["autoværksted|bilværksted|mekaniker", "9531"], ["pizzeria|pizzeriaer|pizza|grillbar", "56"], ["slagter", "472200"], ["apotek", "477300"], ["dyrlæge|dyreklinik", "750000"], ["fysioterapeut|fysioterapi", "869500"], ["psykolog", "869300"], ["optiker", "477410"], ["bedemand|bedemænd", "963000"], ["bager|bageri", "107120"], ["blomsterbutik|blomsterhandler", "477610"], ["køreskole", "855300"], ["supermarked", "4711"], ["flytte(?=firma)|flytning", "494200"], ["skønhedsklinik|kosmetolog", "962200"], ["børnehave", "889130"], ["nedrivning", "431100"], ["bilforhandler|brugtbil|biler|bilhandel", "478100"], ["banker|sparekasse|pengeinstitut", "641900"], ["revisor|revision|bogholder", "692000"], ["advokat", "691000"], ["arkitekt", "711100"], ["frisør", "962100"], ["tandlæge", "862300"], ["vognmand|vognmænd|lastbil", "494100"], ["anlægsgartner|gartner", "813000"], ["fitness|fitnesscent(?:er|re)", "931300"], ["vikarbureau", "782000"], ["holding", "6421"], ["rengøring", "812"], ["reklame|marketing|markedsføring", "73"],
  ["restaurant|café|cafe", "56"], ["hotel", "55"], ["engros|grossist", "46"], ["detail|detailhandel|butik|butikker", "47"], ["produktion|industri|fremstilling", "10-33"], ["bygge|byggeri|byggefirma|bygge- og anlæg|håndværk|håndværker|entreprenør", "41-43"], ["handel", "46-47"], ["transport|logistik|lager", "49-53"], ["it|software|tech", "61-63"], ["landbrug|landmand|landmænd|fiskeri", "01-03"], ["ejendom|ejendoms|fast ejendom", "68-68"], ["finans|forsikring", "64-66"], ["rådgivning|konsulent", "69-75"], ["læge|sundhed", "86-88"], ["undervisning", "85-85"], ["energi|forsyning", "35-35"]];
const DAFORM = [["enkeltmandsvirksomhed(?:er)?", "ENK"], ["anpartsselskab(?:er)?|aps(?:'?er)?", "ApS"], ["aktieselskab(?:er)?|a/s(?:'?er)?", "AS"], ["interessentskab(?:er)?|i/s", "IS"], ["kommanditselskab(?:er)?|k/s", "KS"], ["foreninger", "FOR"], ["fonde", "FON"]];
const DAMAAL = [   // [ord, felt fra, felt til, enhed, det vi kalder højt, hvad det hedder]
  ["egenkapital(?:en)?", "minEk", null, "kr", 5000, "Høj egenkapital"], ["soliditet(?:sgrad)?(?:en)?", "minSol", null, "%", 40, "Høj soliditetsgrad"], ["likvide (?:midler|beholdninger|penge)|likvider|kontanter|penge i banken", "minLikvider", null, "kr", 1000, "Mange likvide midler"], ["værdipapirer(?:ne)?|aktier (?:og|eller) obligationer", "minPapir", null, "kr", 1000, "Mange værdipapirer"], ["likviditet(?:sgrad)?(?:en)?", "minLikv", null, "%", 150, "Høj likviditetsgrad"], ["afkast(?:ningsgrad)?(?:en)?", "minAfk", null, "%", 10, "Højt afkast"],
  ["balance(?:sum)?(?:n|en)?", "minBal", "maxBal", "kr", 10000, "Stor balance"], ["bruttofortjenesten?|bruttoresultat(?:et)?", "minBrutto", "maxBrutto", "kr", 5000, "Høj bruttofortjeneste"], ["ebit|primær drift|primært resultat", "minEbit", null, "kr", 1000, "Højt primært resultat"],
  ["årets resultat|resultat(?:et)?|overskud(?:det)?|indtjening(?:en)?", "minRes", "maxRes", "kr", 1000, "Højt resultat"]];
const DATAL = {to:2, tre:3, fire:4, fem:5}, DAFYLD = new Set("find findes vis mig alle virksomhed virksomheder virksomheden selskab selskaber firma firmaer med og der som har haft er i en et de den det danske dansk gerne jeg vi leder efter søger søg fx samt på af hvor kan vil se også deres mit min nogle nogen inden for indenfor branchen brancher ligger bor hører til hele landet danmark kommune kommunen by byen lige nu året årene seneste sidste kun aktive, lokale lokal lister liste over men".split(" "));
// Almindelige ord, der aldrig er en branche. Ellers finder "uden gæld" brancher med "uden" i navnet
const DAIKKE = new Set("uden under over mere mest mindre mindst flere flest færre stor stort store største små mindste god gode bedre bedst bedste dårlig høj højt lav lavt lidt meget halv halve halvanden million millioner penge tjener tjent tabt taber vokser vokset voksende vækst hurtig hurtige hurtigt hurtigst stigende faldende faldet falder ændret gæld gældfri bank banken bruger brugt kunde kunder hos arbejdsgiver arbejdsgivere arbejdsplads arbejdspladser ansat ansatte ledelse direktør ejer ejere unge gamle ældre ældste yngste nær tæt eller både enten samt andre anden andet hver hvad hvem hvorfor mellem før efter siden skal skulle kunne ville været bliver blevet drift drives fremgang krise konkurs solide solid sunde sund stabil stabile rige rig aktiver passiver udbytte betaler skat international eksport familieejet familieejede kvindelig lukket lukkede".split(" "));
// Egne, der ikke er en kommune, by eller region hos os
const DAEGN = "nordsjælland|sydsjælland|vestsjælland|midtsjælland|storkøbenhavn|sønderjylland|sydjylland|vestjylland|østjylland|trekantområdet|lolland-falster|sydfyn|nordfyn";
const DAREG = {hovedstaden:"r-hovedstaden", "region sjælland":"r-sjaelland", midtjylland:"r-midtjylland", nordjylland:"r-nordjylland", syddanmark:"r-syddanmark", jylland:"jylland", fyn:"fyn", sjælland:"sjaelland", bornholm:"k-BORNHOLM"};
const daEsc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"), DAW = "(?<![\\p{L}\\d])", DAS = "(?![\\p{L}\\d])";
function laesDansk(tekst, {noegle = true, traek = true, penge = true, papir = true, bankv = true, lagerv = true} = {}){
  let t = " " + tekst.toLowerCase().normalize("NFC").replace(/en halv million/g, "500.000 kr").replace(/halvanden million/g, "1,5 mio").replace(/(?<![\p{L}\d])en million/gu, "1 million").replace(/(?<![\p{L}\d])kbh\.?(?![\p{L}\d])/gu, "københavn").replace(/[!?;:"“”]/g, " ").replace(/[.,](?=\s|$)/g, " ").replace(/\s+/g, " ").trim() + " "; let sorter = null; const f = {}, valgt = [], kanIkke = [], brug = (re, g) => { let ramt = false; t = t.replace(new RegExp(re, "u"), (...x) => { const v = g(...x); if (v === false) return x[0]; ramt = true; return " | "; }); return ramt; };
  const tal = s => Number(s.replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", ".")), T = "(\\d[\\d.]*(?:,\\d+)?)", E = "\\s*(mia\\.?|milliard(?:er)?|mio\\.?|million(?:er)?|t\\.?\\s?dkk|t\\.?\\s?kr\\.?|tkr\\.?|tusind(?:e)?|kr\\.?|kroner|dkk|%|procent|pct\\.?)?(?:\\s*(?:kr\\.?|kroner|dkk))?";
  const kroner = (v, e = "") => Math.round(tal(v) * (/^mia|^mill?iard/.test(e) ? 1e6 : /^mio|^million/.test(e) ? 1e3 : /^(kr|dkk)/.test(e) ? 1e-3 : 1));   // uden enhed er det t.DKK, som resten af siden
  const FRA = "(?:over|mindst|min\\.?|minimum|mere end|flere end|større end|højere end|fra|på mindst|på over)", TIL = "(?:under|højst|max\\.?|maks\\.?|maksimalt|mindre end|færre end|lavere end|op til|på højst|på under)", OG = "(?:på |i |med )?";
  let km = null;   // afstanden bliver brugt, når vi har fundet stedet
  brug(DAW + "(?:inden for |indenfor |højst |max |under )?\\d+\\s*(?:km|kilometer)" + DAS + "(?:\\s+(?:fra|af|omkring|rundt om|i))?", x => { km = Number(x.match(/\d+/)[0]); });
  brug(DAW + "(?:(?:over|mindst|under|højst|stigende|voksende|høj|mere end)\\s+)?omsætning(?:en)?" + "(?:\\s+(?:over|på mindst|mindst|under|på over|fra|på)\\s+" + T + E + ")?" + DAS, () => { kanIkke.push("Omsætning. De fleste små selskaber oplyser den ikke. Prøv bruttofortjeneste"); });
  // Fald, konkurs og andet, vi ikke kan søge på. Skal læses først, så "faldende overskud" ikke bliver til "overskud"
  brug(DAW + "(?:faldende|faldet|lavere|dårligere|fald i(?: årets)?) (?:årets )?(?:resultat(?:et)?|overskud(?:det)?|indtjening(?:en)?|bruttofortjenesten?|omsætning(?:en)?|egenkapital(?:en)?|gæld(?:en)?)" + DAS, x => { kanIkke.push(`“${x.trim()}”. Vi kan søge på vækst, men ikke på fald`); });
  brug(DAW + "(?:uden|ikke|undtagen)(?: under)? konkurs(?:er|ramte)?" + DAS, () => { f.udenForm = "PROC"; });
  brug(DAW + "(?:(?:gået |der er gået |er )?(?:under|på vej mod|gået) konkurs|konkurs(?:er|ramte|boer)?)" + DAS, () => { kanIkke.push("Konkurser. Se antallet under Erhvervspulsen"); });
  brug(DAW + "(?:negativ(?:e)? egenkapital|egenkapital(?:en)? (?:er )?(?:negativ|under (?:0|nul)))" + DAS, () => { kanIkke.push("Negativ egenkapital. Vi kan kun søge på, hvor stor den mindst skal være"); });
  brug(DAW + "(?:stor|høj|meget|mest|tung) gæld(?:sætning)?" + DAS, () => { kanIkke.push("Stor gæld. Du kan søge på vækst i gæld"); });
  brug(DAW + "(?:uden|ingen) gæld|gældfrie?" + DAS, () => { f.minSol = "90"; valgt.push("Uden gæld betyder her en soliditetsgrad på mindst 90 %"); });
  brug(DAW + "(?:tæt på|nær|i nærheden af) (?:mig|os)|i nærheden" + DAS, () => { kanIkke.push("“Nær mig”. Skriv din by eller dit postnummer"); });
  brug(DAW + `(?:i |på |fra )?(?:${DAEGN})` + DAS, x => { kanIkke.push(`${x.trim().replace(/^(?:i|på|fra) /, "").replace(/^./, c => c.toUpperCase())}. Vælg en by og en afstand i stedet`); });
  // Bank. Kun de banker, vi har på listen
  for (const b of [...BANKNAVNE].sort((a, c) => c.length - a.length)) if (!f.bank && t.includes(b.toLowerCase())) brug(DAW + `(?:(?:der |som )?(?:er )?(?:kunder?|bruger|har|med)?\\s*(?:hos|i|ved)?\\s*)${daEsc(b.toLowerCase())}(?: som bank)?` + DAS, () => { f.bank = b; });
  // Rækkefølge
  const SORT = [["(?:flest|mange) (?:ansatte|medarbejdere)|største arbejdspladser|største arbejdsgivere", "ansatte", "flest ansatte"], ["(?:størst|største|mest|højeste) egenkapital", "egenkapital", "størst egenkapital"], ["(?:størst|største|højeste) bruttofortjeneste", "brutto", "størst bruttofortjeneste"],
    ["(?:de )?(?:hurtigst|mest) voksende|(?:der |som )?vokser (?:hurtigst|mest|hurtigt)|(?:størst|højest|største|højeste) vækst|hurtig vækst", "vaekst", "størst vækst i bruttofortjeneste"], ["(?:de )?(?:største|bedste|rigeste)(?: (?:års)?resultat(?:er)?| overskud)?|mest overskud|tjener (?:mest|flest penge)", "resultat", "størst resultat"]];
  for (const [o, col, navn] of SORT) if (!sorter) brug(DAW + `(?:${o})` + DAS, () => { sorter = {col, dir:"desc"}; valgt.push(`Øverst står dem med ${navn}`); });
  brug(DAW + "(?:(?:der |som )(?:er )?i vækst|i vækst|(?:der |som )?vokser|voksende(?= (?:\\| )?(?:virksomheder|selskaber|firmaer)))" + DAS, () => { f.minVaekst = "10"; valgt.push("I vækst betyder her mindst 10 % vækst i bruttofortjeneste"); });
  if (sorter?.col === "vaekst" && f.minVaekst == null) f.minVaekst = "0";
  // Uden noget
  brug(DAW + "(?:uden|ikke|undtagen) (?:reklamebeskyttede?|reklamebeskyttelse)" + DAS, () => { f.skjul = true; });
  brug(DAW + "(?:uden|ikke|undtagen) holding(?:selskab(?:er)?)?" + DAS, () => { f.uden = "6421"; });
  for (const [o, k] of DAFORM) brug(DAW + `(?:uden|ikke|undtagen) (?:${o})` + DAS, () => { f.udenForm = [f.udenForm, k].filter(Boolean).join(","); });
  brug(DAW + "(?:ikke|undtagen|uden for|udenfor|bortset fra)(?: (?:i|på|fra))? (?:region )?[\\p{L}-]+" + DAS, x => { if (!/ (?:i|på|fra|for|udenfor) /.test(x)) return false; kanIkke.push(`“${x.trim()}”. Vi kan ikke vælge steder fra`); });
  // Antal ansatte
  const A = "\\s*(?:ansatte|medarbejdere|ansat)" + DAS;
  brug(DAW + "mellem " + T + " og " + T + A, (_, a, b) => { f.minAns = String(tal(a)); f.maxAns = String(tal(b)); }) || brug(DAW + T + "\\s*(?:-|–|til)\\s*" + T + A, (_, a, b) => { f.minAns = String(tal(a)); f.maxAns = String(tal(b)); });
  brug(DAW + `(${FRA}) ` + T + A, (_, o, a) => { f.minAns = String(tal(a) + (/over|end/.test(o) ? 1 : 0)); }); brug(DAW + `(${TIL}) ` + T + A, (_, o, a) => { f.maxAns = String(tal(a) - (/under|end/.test(o) ? 1 : 0)); });
  brug(DAW + "(?:ansatte|medarbejdere) (?:over|mere end|flere end) " + T + DAS, (_, a) => { f.minAns = String(tal(a) + 1); }); brug(DAW + "(?:uden|ingen|0) (?:ansatte|medarbejdere)" + DAS, () => { f.maxAns = "0"; });
  brug(DAW + T + "\\+" + A, (_, a) => { f.minAns = String(tal(a)); }); if (f.minAns == null && f.maxAns == null) brug(DAW + T + A, (_, a) => { f.minAns = String(tal(a)); valgt.push(`${fmt(tal(a))} ansatte læser vi som mindst ${fmt(tal(a))}`); });
  // Overskud flere år i træk
  if (traek) brug(DAW + "(?:overskud|positiv(?:t)? (?:indtjening|resultat)|tjent penge)?(?: de sidste| i)? ?(to|tre|fire|fem|[2-5]) år i træk" + DAS, (_, n) => { f.traek = String(DATAL[n] || n); });
  // Vækst
  const OP = "(?:stigende|voksende|vækst i(?: årets)?|øget|større)";
  const vaekst = (re, felt, navn, ny) => brug(DAW + `${OP} (?:${re})` + DAS, () => { if (ny && !noegle){ kanIkke.push(navn + " kan ikke søges endnu. Tallene er på vej"); return; } f[felt] = "10"; valgt.push(`${navn} betyder her mindst 10 %`); });
  vaekst("anlægs?investeringer|investeringer|materielle anlæg(?:saktiver)?|anlæg", "minAnlV", "Vækst i anlæg", true);
  if (bankv) vaekst("bankgæld(?:en)?|gæld(?:en)? til banken", "minBankV", "Vækst i bankgæld");
  else if (vaekst("bankgæld(?:en)?", "minGaeldV", "Vækst i gæld", true) && f.minGaeldV) kanIkke.push("Bankgæld for sig. Vi har brugt den samlede gæld");
  if (lagerv) vaekst("varelag(?:er|re)(?:et)?|lager(?:et)?|varebeholdning(?:er|en)?", "minLagerV", "Vækst i varelager");
  else brug(DAW + `${OP} (?:varelag(?:er|re)(?:et)?|lager(?:et)?|varebeholdning(?:er|en)?)` + DAS, () => { kanIkke.push("Vækst i varelager kan ikke søges endnu. Tallene er på vej"); });
  vaekst("gæld(?:en)?", "minGaeldV", "Vækst i gæld", true); vaekst("bruttofortjenesten?|bruttoresultat", "minVaekst", "Vækst i bruttofortjeneste");
  if (traek) vaekst("resultat(?:et)?|overskud(?:det)?|indtjening(?:en)?", "minResV", "Vækst i årets resultat");
  // Beløb og procenter
  for (const [o, fra, til, enhed, hoej, navn] of DAMAAL){
    if (["minLikv", "minAfk"].includes(fra) && !noegle || fra === "minLikvider" && !penge || fra === "minPapir" && !papir){ brug(DAW + `(?:(?:høj|højt|god|store?|mange|${FRA})\\s+)?(?:${o})(?:\\s+(?:${FRA}|på)\\s+${T}${E})?` + DAS, () => { kanIkke.push(navn.replace(/^(?:Højt?|Mange) /, "").replace(/^./, c => c.toUpperCase()) + " kan ikke søges endnu. Tallene er på vej"); }); continue; }
    const saet = (felt, v, e) => { if (!felt) return false; f[felt] = String(enhed === "%" ? tal(v) : kroner(v, e)); };
    if (til) brug(DAW + `(?:${o}) ${OG}mellem ${T}${E} og ${T}${E}`, (_, a, ae, b, be) => { saet(fra, a, ae || be); saet(til, b, be); });
    brug(DAW + `(?:${o}) ${OG}${FRA} (-?)${T}${E}`, (_, m, a, e) => { saet(fra, a, e); if (m) f[fra] = "-" + f[fra]; }) || brug(DAW + `${FRA} ${T}${E} (?:i |kroner i |kr\\.? i )?(?:${o})` + DAS, (_, a, e) => saet(fra, a, e));
    brug(DAW + `(?:${o}) ${OG}${TIL} ${T}${E}`, (_, a, e) => saet(til, a, e)) || brug(DAW + `${TIL} ${T}${E} (?:i |kroner i |kr\\.? i )?(?:${o})` + DAS, (_, a, e) => saet(til, a, e));
    if (f[fra] == null && !(til && f[til] != null)) brug(DAW + `(?:${o}) (?:på|om) ${T}${E}`, (_, a, e) => { saet(fra, a, e); valgt.push(`“På” læser vi som mindst ${enhed === "%" ? f[fra] + " %" : kr(Number(f[fra]))}`); });
    brug(DAW + `(?:høje?|højt|store?|stort|mange|god|godt|solid|stærk) (?:${o})` + DAS, () => { f[fra] = String(hoej); valgt.push(`${navn} betyder her mindst ${enhed === "%" ? hoej + " %" : kr(hoej)}`); });
  }
  brug(DAW + "(?:økonomisk )?(?:solide?|sunde?|velkonsoliderede?)" + DAS, () => { f.minSol ??= "40"; valgt.push("Solid betyder her en soliditetsgrad på mindst 40 %"); });
  brug(DAW + `(?:(?:højt?|store?|stort) )?udbytter?(?: (?:${FRA}|på) ${T}${E})?` + DAS, () => { kanIkke.push("Udbytte kan ikke søges endnu"); });
  brug(DAW + "(?:lav|lille|lidt|ikke meget|begrænset) (?:gældsætning|gæld)" + DAS, () => { f.minSol ??= "40"; valgt.push("Lav gæld betyder her en soliditetsgrad på mindst 40 %"); });
  brug(DAW + "(?:positiv(?:t)? (?:indtjening|resultat|bundlinje)|(?:har |med |giver )?overskud|tjener penge|sorte tal)" + DAS, () => { f.positiv = true; });
  brug(DAW + "(?:underskud|negativt? (?:resultat|indtjening)|røde tal|taber penge|(?:har )?tabt penge)" + DAS, () => { f.maxRes = "-1"; });
  // Alder og regnskab
  const aar = new Date().getFullYear();
  brug(DAW + "(?:stiftet|startet|grundlagt|oprettet) (?:efter|siden|fra) ((?:19|20)\\d\\d)" + DAS, (x, y) => { f.fraAar = String(Number(y) + (/ efter /.test(x) ? 1 : 0)); }); brug(DAW + "(?:stiftet|startet|grundlagt|oprettet) før ((?:19|20)\\d\\d)" + DAS, (_, y) => { f.tilAar = String(y - 1); }); brug(DAW + "(?:stiftet|startet|grundlagt|oprettet) i ((?:19|20)\\d\\d)" + DAS, (_, y) => { f.fraAar = f.tilAar = y; });
  brug(DAW + "(?:nye regnskaber|nyt regnskab)(?: (?:denne|den sidste|sidste) uge)?" + DAS, x => { f[/uge/.test(x) ? "syv" : "tredive"] = true; });
  brug(DAW + "(?:nystartede|nye|nystiftede)(?= (?:\\| )?(?:virksomheder|selskaber|firmaer))", () => { f.fraAar = String(aar - 1); valgt.push(`Nye betyder her stiftet i ${aar - 1} eller senere`); });
  brug(DAW + "(?:fra før|ældre end(?: fra)?|før) ((?:19|20)\\d\\d)" + DAS, (_, y) => { f.tilAar = String(y - 1); });
  brug(DAW + "(?:unge|yngre)" + DAS, () => { f.fraAar ??= String(aar - 5); valgt.push(`Unge betyder her stiftet i ${f.fraAar} eller senere`); }); brug(DAW + "gamle" + DAS, () => { if (f.tilAar == null){ f.tilAar = String(aar - 30); valgt.push(`Gamle betyder her stiftet i ${f.tilAar} eller før`); } });
  // Størrelse
  for (const [o, i] of [["mikro(?:virksomheder)?", 0], ["mellemstore", 2], ["små", 1], ["mindre(?= (?:\\| )?(?:virksomheder|selskaber|firmaer))", 1], ["store", 3]]) if (f.minAns == null && f.maxAns == null) brug(DAW + o + DAS, () => { f.minAns = STOER[i][0]; f.maxAns = STOER[i][1]; valgt.push(`${i === 1 ? "Små" : STOER[i][2]} betyder her ${STOER[i][3]}`); });
  // Sted. Længste navn først, så "Ringkøbing-Skjern" ikke bliver til Skjern
  const navne = new Map([...(steder || []).flatMap(x => [x.kommune && penKommune(x.kommune).replace(/ Kommune$/, ""), x.bynavn]).filter(Boolean).map(n => [n.toLowerCase(), n])]);
  for (const [o, v] of Object.entries(DAREG)) if (!f.omr) brug(DAW + `(?:(?:i|på|fra|ved|hele) )?(?:region )?${o}` + DAS, x => { f.omr = o === "sjælland" && /region/.test(x) ? "r-sjaelland" : v; });
  if (!f.omr) brug(DAW + "(?:i|på|fra|ved|omkring|nær) (\\d{4})" + DAS, (_, nr) => { if (!(steder || []).some(x => x.postnr === nr)) return false; f.sted = nr; });
  if (!f.omr && !f.sted) for (const [l, n] of [...navne].sort((a, b) => b[0].length - a[0].length)) if (t.includes(l) && brug(DAW + `(?:i|på|fra|ved|omkring|nær) ${daEsc(l)}s?( kommune)?` + DAS, (_, k) => { f.sted = n + (k ? " Kommune" : ""); })) break;
  // Ét sted ad gangen. Det næste bliver sagt højt i stedet for at stå som et ukendt ord
  if (f.sted && km == null){ const r = t.replace(/\s+/g, " "), m = r.match(/\| (?:og|eller|samt) (?:i |ved )?([\p{L}][\p{L} -]*)/u), by = m && [...navne].sort((a, b) => b[0].length - a[0].length).find(([l]) => (m[1] + " ").startsWith(l + " ")); if (by){ t = r.replace(new RegExp(`(?:og|eller|samt) (?:i |ved )?${daEsc(by[0])}`), ""); kanIkke.push(`Flere steder på én gang. Vi søger i ${f.sted} og ikke i ${by[1]}`); } }
  if (km != null && !f.omr && !f.sted){ t = t.replace(/\s+/g, " "); const m = t.match(/\|\s+(\d{4})(?=\s)/); if (m && (steder || []).some(x => x.postnr === m[1])){ f.sted = m[1]; t = t.replace(m[0], "| "); }
    else for (const [l, n] of [...navne].sort((a, b) => b[0].length - a[0].length)) if (t.includes("| " + l) && brug(`\\|\\s+${daEsc(l)}( kommune)?` + DAS, (_, k) => { f.sted = n + (k ? " Kommune" : ""); })) break; }
  if (km != null){ const v = [5, 10, 20, 30, 50].find(x => x >= km); if (!f.sted) kanIkke.push("Afstand i kilometer uden en by eller et postnummer"); else if (!v) kanIkke.push("Mere end 50 km. Vælg en region i stedet"); else { f.km = String(v); if (v !== km) valgt.push(`Vi søger inden for ${v} km, det nærmeste vi kan vælge`); } }
  // Form og branche
  for (const [o, k] of DAFORM) if (!f.form) brug(DAW + `(?:${o})` + DAS, () => { f.form = k; });
  const V = "(?:s?-?(?:virksomhed(?:er)?|firma(?:er)?|selskab(?:er)?|branchen|mestre|mester|kontorer|kontor|bureauer|kæder))?(?:er|e|r|ne|s)?";
  for (const [o, k] of DAORD) if (!f.branche) brug(DAW + `(?:${o})${V}` + DAS, () => { f.branche = k; });
  let ukendt = t.replace(/\|/g, " ").split(/\s+/).filter(o => o && !DAFYLD.has(o));
  if (!f.branche) for (const o of ukendt){
    if (DAIKKE.has(o) || /\d/.test(o)) continue;   // står ordet i et af de officielle branchenavne, søger vi på det
    const s = o.replace(/s?(?:virksomhed(?:er)?|firma(?:er)?|selskab(?:er)?)$/, "").replace(/(?:er|e)$/, ""); if (s.length < 4 || !(brancher || []).some(b => new RegExp(DAW + daEsc(ens(s)), "u").test(ens(b.branche)))) continue;
    f.branche = s; ukendt = ukendt.filter(x => x !== o); break;
  }
  return {f, sorter, valgt, kanIkke, ukendt:[...new Set(ukendt)]};
}
const daMulig = {noegle:false, traek:false, penge:false, papir:false, bankv:false, lagerv:false};   // sættes af daekning.json, når tallene er klar
$("daForm").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "daQ"){ e.preventDefault(); daSoeg(); } });
$("daForm").addEventListener("click", e => { const b = e.target.closest("[data-da]"); if (b){ $("daQ").value = b.textContent.trim(); daSoeg(); } else if (e.target.id === "daKnap") daSoeg(); });
async function daSoeg(){
  const q = $("daQ").value.trim(); if (!q) return; $("daSvar").innerHTML = "<p>Læser…</p>"; await listerKlar().catch(() => {}); await topKlar.catch(() => {});
  const {f, sorter, valgt, kanIkke, ukendt} = laesDansk(q, daMulig), raek = sorter && (letSort(sorter) || kanSortere(fuldForm(f))) ? sorter : null, k = kravDele(f), linje = (o, l) => l.length ? `<p><b>${o}</b> ${l.map(esc).join(". ")}.</p>` : "";
  if (sorter && !raek){ valgt.splice(valgt.findIndex(x => /^Øverst/.test(x)), 1); kanIkke.push("Rækkefølgen. Den kræver også en branche eller et sted"); }   // for tungt for databasen på hele landet
  $("daSvar").innerHTML = (k.length ? linje("Vi søger på:", k.map(x => x[1])) : raek ? "" : "<p><b>Vi fandt ingen krav, vi kan søge på.</b> Prøv et af eksemplerne.</p>") + linje("Vi har selv valgt en grænse:", valgt) + linje("Det kan vi ikke søge på:", kanIkke) + linje("Det forstod vi ikke:", ukendt.map(x => `“${x}”`)) + (k.length ? '<p class="note">Er det ikke det, du mente, så ret kravene herunder.</p>' : "");
  if (!k.length && !raek) return; stedAuto = ""; $("stedNote").hidden = true; writeForm(f); brValg(); sort = raek || {col:"resultat", dir:"desc"}; nySoeg();
}
