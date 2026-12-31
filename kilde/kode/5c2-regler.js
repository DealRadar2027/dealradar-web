/* ---------- Reglerne for, hvornår en ændring i et regnskab er stor nok til at komme med ----------
   Grænserne står i kilde/regler.json (REGLER). Den natlige kørsel bruger den samme fil og de samme prøver (tests/regler_proever.json).
   p er en række fra radar_poster. Svaret er {emne: [før, nu]}. Mangler et tal, kommer emnet ikke med. Et tomt felt er aldrig 0. */
// Toplister, signaler og opslag bruger højst så gamle regnskaber. Samme tal som i den natlige kørsel (alder.py).
// Søgningen og virksomhedens egen side bruger det ikke som filter. Dér skal ældre regnskaber stadig kunne findes og åbnes
const HOEJST_DAGE = 550, forGammelt = slut => !!slut && slut < new Date(Date.now() - HOEJST_DAGE * 864e5).toISOString().slice(0, 10);
const steget = (a, b, andel, mindst) => a != null && b != null && a > 0 && b - a >= mindst && b >= (1 + andel) * a;
function regelEmner(p){
  const ud = {}; if (!p?.nye_poster || p.valuta && p.valuta !== "DKK") return ud;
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
  if (r.type === "vaekstek") return "Bruttofortjenesten er steget som under Vækst, men egenkapitalen er den samme eller mindre.";
  return r.type === "likvid" ? `Mindst ${m}, mindst ${p} af balancen og mere end den kortfristede gæld.` : `${r.type === "steget" ? "Steget" : r.type === "faldet" ? "Faldet" : "Ændret"} mindst ${p} og mindst ${m}.`;
}
