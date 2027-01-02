/* ---------- Reglerne for, hvornår en ændring i et regnskab er stor nok til at komme med ----------
   Grænserne står i kilde/regler.json (REGLER). Den natlige kørsel bruger den samme fil og de samme prøver (tests/regler_proever.json).
   p er en række fra radar_poster. Svaret er {emne: [før, nu]}. Mangler et tal, kommer emnet ikke med. Et tomt felt er aldrig 0. */
// Toplister, signaler og opslag bruger højst så gamle regnskaber. Samme tal som i den natlige kørsel (alder.py).
// Søgningen og virksomhedens egen side bruger det ikke som filter. Dér skal ældre regnskaber stadig kunne findes og åbnes
const HOEJST_DAGE = 550, forGammelt = slut => !!slut && slut < new Date(Date.now() - HOEJST_DAGE * 864e5).toISOString().slice(0, 10);
const steget = (a, b, andel, mindst) => a != null && b != null && a > 0 && b - a >= mindst && b >= (1 + andel) * a;
// Lægger resultatet for to, tre og fire år siden på p. aar er rækkerne fra regnskab_historik. Skæve år, koncerntal og huller stopper.
// Som i den natlige kørsel (muligheder.tidligere_aar): kun selskaber med mindst fire tidligere år i kroner
function tidligereAar(p, aar){
  const md = d => +d.slice(0, 4) * 12 + +d.slice(5, 7); if (!aar?.length || !p.periode_slut) return p;
  const nu = md(p.periode_slut), ud = {...p, maaneder_f:aar.find(a => a[0] && md(a[0]) === nu - 12)?.[1] ?? null}; if (aar.length < 4) return ud;
  for (const i of [2, 3, 4]){
    const x = aar.find(a => a[0] && md(a[0]) === nu - 12 * i); if (!x || x[2] == null || x[6] || !(x[1] >= 11 && x[1] <= 13) || x[3] != null && x[4] != null && x[3] > 1.05 * Math.max(x[4], 0) + 10) break;
    ud["resultat_" + i] = x[2];
  }
  return ud;
}
// Er alt, selskabet ejer, 300 til 3.000 gange større eller mindre end året før, er det ene år næsten altid skrevet i tusinder. Så bruger vi ikke de to år
const enhedSkifter = p => p.balance > 0 && p.balance_f > 0 && (f => f >= 300 && f <= 3000)(Math.max(p.balance, p.balance_f) / Math.min(p.balance, p.balance_f));
function regelEmner(p){
  const ud = {}; if (!p?.nye_poster || p.valuta && p.valuta !== "DKK" || enhedSkifter(p)) return ud;
  for (const [id, r] of Object.entries(REGLER.emner)){
    const k = r.poster.filter(x => p[x] != null && p[x + "_f"] != null), sum = e => k.reduce((s, x) => s + p[x + e], 0), a = k.length ? sum("_f") : null, b = k.length ? sum("") : null;
    let ja = false;
    if (r.type === "steget"){
      ja = steget(a, b, r.andel, r.mindst) && a >= (r.fra || 0);
      if (ja && r.over_brutto != null) ja = b / a - 1 > (p.brutto_f > 0 && p.brutto != null ? p.brutto / p.brutto_f - 1 : 0) + r.over_brutto;
    } else if (r.type === "faldet") ja = a > 0 && a >= (r.fra || 0) && b != null && b >= (r.gulv ?? -Infinity) && b <= (1 - r.andel) * a && a - b >= r.mindst;
    else if (r.type === "aendret") ja = a != null && Math.min(a, b) >= 0 && Math.abs(b - a) >= Math.max(r.mindst, r.andel * a);
    else if (r.type === "likvid"){   // mere end den kortfristede gæld og en stor del af balancen. Mere end hele balancen kan ikke passe
      const l = p.likvider; if (l != null && l >= r.mindst && p.balance > 0 && p.kortfristet_gaeld != null && l >= r.andel * p.balance && p.kortfristet_gaeld < l && l <= p.balance * 1.01 + 2) ud[id] = [p.likvider_f ?? null, l];
      continue;
    }
    else if (r.type === "kort"){   // ikke en ændring, men to tal fra det samme regnskab: [omsætningsaktiver, kortfristet gæld]
      const o = p.omsaetningsaktiver, g = p.kortfristet_gaeld; if (o != null && g != null && o >= 0 && g - o >= r.mindst && o < (1 - r.andel) * g) ud[id] = [o, g];
      continue;
    } else if (r.type === "vaekstek"){   // [egenkapital før, egenkapital nu] hos dem, der har væksten
      if (ud.vaekst && p.egenkapital_f > 0 && p.egenkapital != null && p.egenkapital <= p.egenkapital_f) ud[id] = [p.egenkapital_f, p.egenkapital];
      continue;
    }
    else if (r.type === "netto"){   // tager også gælden til leverandører med. Så siger "bundet" det samme med færre tal og kommer ikke med
      const s = nettoArb(p); if (s.ja){ ud[id] = [s.foer, s.nu]; delete ud.bundet; }
      continue;
    }
    else if (r.type === "traek"){   // [før det første fald, nu, antal år med fald]. resultat_2 er for to år siden. Se tidligereAar
      const t = [p.resultat, p.resultat_f, p.resultat_2, p.resultat_3, p.resultat_4]; let n = 0; while (n < 4 && t[n] != null && t[n + 1] != null && t[n] < t[n + 1]) n++;
      if (n >= r.aar && t[n] > 0 && t[n] - t[0] >= Math.max(r.mindst, r.andel * t[n])) ud[id] = [t[n], t[0], n];
      continue;
    }
    if (ja) ud[id] = [a, b];
  }
  return ud;
}
// "+1.200 t.DKK, +35 %". Procent kun, når tallet før var over nul. Ellers siger den ikke noget rigtigt
function aendr(a, b, enhed = kr){ return a == null || b == null || a === b ? "" : ` (${b > a ? "+" : "−"}${enhed(Math.abs(b - a))}${a > 0 && b >= 0 ? `, ${b > a ? "+" : "−"}${fmt(Math.round(100 * Math.abs(b - a) / a))} %` : ""})`; }
// Den samme grænse skrevet som tekst, så forklaringen altid passer med reglen
function regelTekst(id){
  const r = REGLER.emner[id], p = fmt(100 * r.andel) + " %", m = id === "ansatte" ? `${r.mindst} personer` : `${fmt(r.mindst)} t.DKK`;
  if (r.type === "kort") return `Kortfristet gæld er mindst ${m} større end omsætningsaktiverne, som dækker under ${fmt(100 - 100 * r.andel)} % af gælden.`;
  if (r.type === "netto") return `Lager og penge til gode fra salg, minus gæld til leverandører, er steget mindst ${p} og mindst ${m}. Alle tre tal skal stå i regnskabet i begge år.`;
  if (r.type === "traek") return `Årets resultat er faldet mindst ${r.aar} år i træk, i alt mindst ${p} og mindst ${m}. Kræver regnskaber for fem år.`;
  if (r.type === "vaekstek") return "Bruttofortjenesten er steget som under Vækst, men egenkapitalen er den samme eller mindre.";
  return r.type === "likvid" ? `Mindst ${m}, mindst ${p} af balancen og mere end den kortfristede gæld.` : `${r.type === "steget" ? "Steget" : r.type === "faldet" ? "Faldet" : "Ændret"} mindst ${p} og mindst ${m}.`;
}
/* Nettoarbejdskapital: varelager + tilgodehavender fra salg − leverandørgæld. Samme regnestykke som i Nøgletal (2b-regnskab.js).
   Samme svar som muligheder.nettoarb i den natlige kørsel.
   p er en række fra radar_poster og maaneder_f, som er længden på året før (findes i regnskab_historik).
   Kan tallene ikke bruges, er svaret {stop:hvorfor}. Et tomt felt er aldrig 0. pct er tom, når tallet før ikke er over 0 */
const NETTO = [["debitorer", 1], ["varelager", 1], ["leverandoerer", -1]];
function nettoArb(p){
  const r = REGLER.emner.netto, dage = (Date.parse(p.periode_slut) - Date.parse(p.periode_start)) / 864e5 + 1;
  if (!p.nye_poster || NETTO.some(([k]) => p[k] == null || p[k + "_f"] == null)) return {stop:"mangler"};
  if (p.valuta && p.valuta !== "DKK") return {stop:"valuta"};
  if (p.klasse === "IFRS") return {stop:"koncern"};
  if (enhedSkifter(p)) return {stop:"enhed"};
  if (!(dage >= 350 && dage <= 380) || !(p.maaneder_f >= 11 && p.maaneder_f <= 13)) return {stop:"periode"};
  const sum = e => NETTO.reduce((s, [k, f]) => s + f * p[k + e], 0), foer = sum("_f"), nu = sum("");
  return {foer, nu, aendring:nu - foer, pct:foer > 0 ? 100 * (nu - foer) / foer : null, dele:NETTO.map(([k, f]) => f * (p[k] - p[k + "_f"])), ja:steget(foer, nu, r.andel, r.mindst)};
}
