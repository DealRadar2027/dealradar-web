"""Analyser og presseside. Tallene er antal og typiske tal (medianer), aldrig en omtale af én bestemt virksomhed.
Bruges af byg_sider.py. Hver analyse har en fast adresse, en tabel, en fil til regneark, kilde og metode."""
import csv
import io
import re
from statistics import median, quantiles

import byg_sider as b

MD = "januar februar marts april maj juni juli august september oktober november december".split()
HOVED = {"01-03": "Landbrug, skovbrug og fiskeri", "10-33": "Industri og fremstilling", "41-43": "Bygge og anlæg", "46-47": "Handel", "49-53": "Transport og lager", "55-56": "Hoteller og restauranter",
         "58-60": "Forlag, film, radio og tv", "61-63": "Telefoni, IT og software", "64-66": "Finansiering og forsikring", "68-68": "Fast ejendom", "69-75": "Rådgivning, forskning og anden viden",
         "77-82": "Service til virksomheder og rejser", "85-85": "Undervisning", "86-88": "Sundhed, pleje og sociale tilbud", "90-93": "Kultur, sport og fritid", "94-96": "Foreninger, reparation og personlig service"}
AARSAG = {"konkurs": "Konkurs", "tvang": "Tvangsopløst", "likvidation": "Frivillig likvidation", "erklaering": "Lukket ved erklæring", "fusion": "Lagt sammen med en anden", "spaltning": "Delt op i andre"}
FOERSTE = "2026-11"   # den første månedsrapport. En måned får sin rapport, når den er helt slut, og den bliver liggende
CVRNOTE = "Kilde: CVR. Ny betyder, at virksomheden er stiftet i perioden. Lukket betyder, at den er ophørt i perioden. Alle virksomhedsformer er talt med. Tallene kan ændre sig lidt, når registreringer kommer for sent."
md = lambda m: MD[int(m[5:]) - 1] + " " + m[:4]


def aendring(nu, foer):
    if not foer:
        return "Ikke oplyst"
    p = 100 * (nu - foer) / foer
    return "0 %" if abs(p) < .05 else f"{'+' if p > 0 else '−'}{b.tal(abs(p), 1)} %"


def flere(nu, foer):
    """7,7 % flere end året før"""
    p = 100 * (nu - foer) / foer if foer else None
    return "" if p is None else "næsten lige så mange som året før" if abs(p) < .05 else f"{b.tal(abs(p), 1)} % {'flere' if p > 0 else 'færre'} end året før"


def tabel(hoved, raekker):
    """På telefonen bliver en bred tabel til kort med navnet på tallet foran"""
    st = len(hoved) > 3
    return f'<div class="boks br"><table class="tb{" st" if st else ""}"><tr>' + "".join(f"<th>{b.e(h)}</th>" for h in hoved) + "</tr>" + "".join(
        "<tr>" + f"<th>{r[0]}</th>" + "".join(f'<td data-l="{b.e(h)}">{x}</td>' if st else f"<td>{x}</td>" for h, x in zip(hoved[1:], r[1:])) + "</tr>" for r in raekker) + "</table></div>"


def kurve(mdr, nye, luk):
    """Nye og lukkede måned for måned. Tallene står også i tabellen under"""
    w, h, top = 720, 220, 10
    maks = max(nye + luk) * 1.05
    x = lambda i: 74 + i * (w - 90) / (len(mdr) - 1)
    y = lambda v: top + (h - top - 26) * (1 - v / maks)
    trin = next(t for t in (10, 50, 100, 500, 1000, 2000, 5000, 10000, 50000) if maks / t <= 6)
    linjer = "".join(f'<line x1="74" x2="{w - 10}" y1="{y(v):.0f}" y2="{y(v):.0f}"/><text x="68" y="{y(v) + 4:.0f}" text-anchor="end">{b.tal(v)}</text>' for v in range(0, int(maks), trin))
    aar = "".join(f'<text x="{x(i):.0f}" y="{h - 4}" text-anchor="middle">{m[:4]}</text>' for i, m in enumerate(mdr) if m.endswith("-01"))
    p = lambda l: " ".join(f"{x(i):.1f},{y(v):.1f}" for i, v in enumerate(l))
    return f'<p class="m"><b class="kn"></b> Nye virksomheder &nbsp; <b class="kl"></b> Lukkede virksomheder</p><svg class="kurve" viewBox="0 0 {w} {h}" role="img" aria-label="Kurve over nye og lukkede virksomheder pr. måned. Tallene står i tabellen."><g>{linjer}{aar}</g><polyline class="l2" points="{p(luk)}"/><polyline class="l1" points="{p(nye)}"/></svg>'


def fil(ud, navn, hoved, raekker):
    s = io.StringIO()
    csv.writer(s, delimiter=";").writerows([hoved] + raekker)
    (ud / "analyse" / (navn + ".csv")).write_text("\ufeff" + s.getvalue())


def brug(slug, titel, dato):
    return f"""<h2>Brug tallene</h2><p>Du må gerne bruge og citere tallene. Skriv: <b>Kilde: Regnskabskompasset.dk, beregnet på data fra CVR og offentliggjorte regnskaber.</b></p>
<p><a href="/analyse/{slug}.csv">Hent tallene til Excel</a> · <a href="/presse">Presse og metode</a></p><p class="m">Opdateret {b.dato(dato)}. Tallene er statistik og ikke rådgivning.</p>"""


def data_ld(slug, titel, tekst, dato):
    return b.ldjson({"@context": "https://schema.org", "@type": "Dataset", "name": titel, "description": tekst, "url": f"{b.URL}/analyse/{slug}", "inLanguage": "da", "dateModified": dato, "isAccessibleForFree": True,
                     "creator": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}, "distribution": [{"@type": "DataDownload", "encodingFormat": "text/csv", "contentUrl": f"{b.URL}/analyse/{slug}.csv"}]})


def typisk(x, frisk):
    """(antal, andel med overskud, typisk resultat, typisk soliditetsgrad) eller None ved for få. Uden koncerner"""
    x = [r for r in x if b.sammenlign(r, frisk) and r["klasse"] != "IFRS"]
    if len(x) < b.MINDST_TAL:
        return None
    sol = [r["soli"] for r in x if r["soli"] is not None and r["b"] != "banker"]
    return len(x), 100 * sum(r["resultat"] > 0 for r in x) / len(x), median(r["resultat"] for r in x), median(sol) if len(sol) >= b.MINDST_TAL else None


def god_soliditet(alle, brancher, frisk):
    """Svar på "Hvad er en god soliditetsgrad?" med rigtige tal. Viser, hvordan det ser ud, og siger aldrig, hvad en bestemt virksomhed er værd"""
    u = [r for r in alle if b.sammenlign(r, frisk) and r["klasse"] != "IFRS" and r["soli"] is not None and r["b"] != "banker" and not re.search("holding|hovedsæde", r["branche"] or "", re.I)]   # samme udvalg som artiklerne
    gr = [(navn, k, [r["soli"] for r in u if r["b"] in (b.BYG | {"byggeri"} if k == "byggeri" else {k})]) for k, navn in brancher.items() if k not in ("alle", "banker")]
    gr = sorted(((n, k, median(x)) for n, k, x in gr if len(x) >= 100), key=lambda x: -x[2])
    if len(u) < 1000 or len(gr) < 3:   # for få tal: så er siden den almindelige
        return {}
    lav, midt, hoej = quantiles([r["soli"] for r in u], n=4)
    p = lambda x: b.tal(x, 1) + "&nbsp;%"
    return {"soliditetsgrad": ("Hvad er en god soliditetsgrad? Tal fra danske brancher", f"Den typiske soliditetsgrad i danske selskaber med ansatte er {b.tal(midt, 1)} %. Se tallet for hver branche, og lær at vurdere soliditeten.",
        f"""<h2>Hvad er en god soliditetsgrad?</h2><p>Der er ikke ét rigtigt tal. Den typiske soliditetsgrad er {p(midt)} blandt {b.tal(len(u))} danske selskaber med ansatte. Halvdelen af dem ligger mellem {p(lav)} og {p(hoej)}. Brancherne er forskellige, så sammenlign helst med den samme branche.</p>
<h3>Typisk soliditetsgrad i brancherne</h3>""" + tabel(["", "Typisk soliditetsgrad"], [(f'<a href="/branche/{k}">{b.e(n)}</a>', p(m)) for n, k, m in gr]) + f"""<h2>Sådan vurderer du en virksomheds soliditet</h2><ol><li>Find soliditetsgraden, og sammenlign med branchen.</li><li>Se på flere år. Går den op eller ned?</li><li>Se også på {b.ordlink("egenkapitalen", "egenkapital")} i kroner. En lille virksomhed kan have en høj procent og stadig ikke ret mange penge at stå imod med.</li><li>Se på {b.ordlink("likviditetsgraden", "likviditetsgrad")}. En solid virksomhed kan godt mangle penge lige nu.</li><li>Er tallet under nul, er gælden større end det, virksomheden ejer. Læs om {b.ordlink("kapitaltab", "kapitaltab")}.</li></ol>
<p class="m">Typisk er {b.ordlink("medianen", "median")}. Kun selskaber med ansatte og et regnskab, der sluttede tidligst {b.dato(frisk)}. Banker, holdingselskaber, hovedsæder og regnskaber efter de internationale regler (IFRS) er ikke med. Brancher med under 100 selskaber er ikke vist. Tallet er ikke en kreditvurdering.</p>""")}


def fordelt(titel, note, raekker):
    """Tabel med det typiske for hver branche eller hvert område. raekker: (navn, adresse, typisk)"""
    r = [(n, a, t) for n, a, t in raekker if t]
    if len(r) < 3:
        return ""
    return f"<h2>{titel}</h2>" + tabel(["", "Virksomheder", "Har overskud", "Typisk årsresultat"], [
        (f'<a href="{a}">{b.e(n)}</a>' if a else b.e(n), b.tal(t[0]), b.tal(t[1]) + "&nbsp;%", b.kr(t[2]).replace(" ", "&nbsp;")) for n, a, t in r]) + f'<p class="m">{note}</p>'


def fremgang(f, noegle, hvor):
    """Hvor mange fik et bedre resultat end året før (fremgang.json). noegle er et sted (k-, r-, dk) eller "t:" og en branche fra toplisterne. Mangler tallet, står der ingenting."""
    x = ((f or {}).get("t") or {}).get(noegle[2:]) if noegle.startswith("t:") else ((f or {}).get("o") or {}).get(noegle)
    if not x:
        return ""
    pct = lambda y: round(100 * y / x[2])
    plads = ""
    if noegle.startswith("k-"):
        alle = sorted(((k, y) for k, y in f["o"].items() if k.startswith("k-")), key=lambda z: (-z[1][0] / z[1][2], -z[1][2]))
        plads = f'<p>Det er <b>nr. {[k for k, _ in alle].index(noegle) + 1} af {len(alle)}</b> kommuner.</p>'
    return (f'<h2>Så mange gik frem</h2><p><b>{pct(x[0])} %</b> af selskaberne {b.e(hvor)} fik et bedre resultat end året før. <b>{pct(x[1])} %</b> fik et dårligere.</p>{plads}'
            f'<p class="m">{b.tal(x[2])} selskaber med regnskab, der slutter i {b.e(f["aar"])}, og to hele regnskabsår. Banker, holdingselskaber og hele koncerner er ikke med. En lille ændring tæller lige så meget som en stor.</p>')


def historik(puls, o):
    """Nye og lukkede i tre hele år bagud"""
    x = (puls or {}).get("o", {}).get(o)
    if not x or len(x["nye"]) < 37:
        return ""
    dele = [slice(-13, -1), slice(-25, -13), slice(-37, -25)]
    n, l = [sum(x["nye"][d]) for d in dele], [sum(x["luk"][d]) for d in dele]
    m = puls["mdr"]
    return "<h2>Nye og lukkede i tre år</h2>" + tabel(["12 måneder til", "Nye", "Lukkede"], [(md(m[-2 - 12 * i]).capitalize(), b.tal(n[i]), b.tal(l[i])) for i in range(3)]) \
        + f'<p class="m">Nye virksomheder det seneste år: {flere(n[0], n[1])}. {CVRNOTE}</p>'


def rapport(ud, puls, m, skriv):
    i, dk = puls["mdr"].index(m), puls["o"]["dk"]
    n, l = dk["nye"][i], dk["luk"][i]
    foer = i - 12 if i >= 12 else None
    slug, navn = m, md(m)
    titel = f"Erhvervslivet i {navn}: nye og lukkede virksomheder"
    saetning = f"Der blev stiftet {b.tal(n)} virksomheder i Danmark i {navn}, og {b.tal(l)} lukkede."
    sammen = f" Året før var det {b.tal(dk['nye'][foer])} nye og {b.tal(dk['luk'][foer])} lukkede." if foer is not None else ""
    omr = [(k, x["nye"][i], x["nye"][foer] if foer is not None else None, x["luk"][i]) for k, x in puls["o"].items() if k[1:2] == "-"]
    reg = [(f'<a href="/region/{k[2:]}">{b.REGION[k]}</a>', b.tal(a), aendring(a, f), b.tal(c)) for k, a, f, c in omr if k in b.REGION]
    kom = sorted((x for x in omr if x[0].startswith("k-")), key=lambda x: (-x[1], x[0]))
    hoved = ["Område", "Nye", "Nye i forhold til året før", "Lukkede"]
    krop = f"""<nav><a href="/analyse">Analyser</a></nav><h1>Erhvervslivet i {navn}</h1><p>{saetning}{sammen}</p>
<h2>Hele landet</h2>{tabel(["", navn.capitalize(), "Året før" if foer is not None else "", "Ændring"], [("Nye virksomheder", b.tal(n), b.tal(dk["nye"][foer]) if foer is not None else "", aendring(n, dk["nye"][foer]) if foer is not None else ""), ("Lukkede virksomheder", b.tal(l), b.tal(dk["luk"][foer]) if foer is not None else "", aendring(l, dk["luk"][foer]) if foer is not None else "")])}
<h2>Regioner</h2>{tabel(hoved, reg)}<h2>Flest nye virksomheder: 10 kommuner</h2>{tabel(hoved, [(f'<a href="/kommune/{b.adresse(k[2:])}">{b.e(b.pynt(k[2:]))}</a>', b.tal(a), aendring(a, f), b.tal(c)) for k, a, f, c in kom[:10]])}
<p class="m">Store kommuner har flest. Listen siger ikke noget om, hvor det går bedst. {CVRNOTE}</p>{brug(slug, titel, puls["dato"])}"""
    fil(ud, slug, ["omraade", "nye", "nye_aaret_foer", "lukkede"], [["Danmark", n, dk["nye"][foer] if foer is not None else "", l]] + [[b.REGION.get(k) or b.pynt(k[2:]), a, "" if f is None else f, c] for k, a, f, c in sorted(omr)])
    ld = b.ldjson({"@context": "https://schema.org", "@type": "Article", "headline": titel, "description": saetning, "inLanguage": "da", "dateModified": puls["dato"], "image": f"{b.URL}/deling/analyse.png",
                   "author": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}, "publisher": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}, "mainEntityOfPage": f"{b.URL}/analyse/{slug}"})
    skriv("/analyse/" + slug, b.side("/analyse/" + slug, titel, saetning + " Se tal for regioner og kommuner.", krop, ld + b.krumme(("Analyser", "/analyse"), (navn.capitalize(), "")), "deling/analyse.png"))
    return "/analyse/" + slug, f"Erhvervslivet i {navn}", saetning


def byg(ud, puls, alle, brancher, frisk, dag, skriv, artikler=()):
    """Skriver analyserne og pressesiden. Mangler der tal til en analyse, bliver den udeladt."""
    (ud / "analyse").mkdir(exist_ok=True)
    liste, dk = [], (puls or {}).get("o", {}).get("dk")

    def lav(slug, titel, tekst, h1, krop, hoved, raekker):
        fil(ud, slug, hoved, raekker)
        skriv("/analyse/" + slug, b.side("/analyse/" + slug, titel, tekst, f'<nav><a href="/analyse">Analyser</a></nav><h1>{h1}</h1>{krop}{brug(slug, titel, dag)}', data_ld(slug, titel, tekst, dag) + b.krumme(("Analyser", "/analyse"), (h1, "")), "deling/analyse.png"))
        liste.append(("/analyse/" + slug, h1, tekst))

    if dk and len(dk["nye"]) >= 37:
        m, n, l = puls["mdr"], dk["nye"], dk["luk"]
        nu, foer = sum(n[-13:-1]), sum(n[-25:-13])
        lnu, lfoer = sum(l[-13:-1]), sum(l[-25:-13])
        til = f"{md(m[-13])} til {md(m[-2])}"
        lav("nye-virksomheder", "Nye og lukkede virksomheder i Danmark måned for måned", f"Se, hvor mange virksomheder der åbner og lukker i Danmark hver måned, med tal for tre år, brancher og regioner. Gratis.", "Nye og lukkede virksomheder i Danmark",
            f"<p>Fra {til} blev der stiftet {b.tal(nu)} virksomheder. Det er {flere(nu, foer)}. {b.tal(lnu)} lukkede, og det er {flere(lnu, lfoer)}.</p>{kurve(m[:-1], n[:-1], l[:-1])}"
            + "<h2>Brancher</h2>" + tabel(["", "Nye", "I forhold til året før", "Lukkede"], [(b.e(v), b.tal(x[0]), aendring(x[0], x[1]), b.tal(x[2])) for k, v in HOVED.items() if (x := dk["b"].get(k))])
            + f'<p class="m">12 måneder fra {til}. En del virksomheder har ingen oplyst branche og er kun med i det samlede tal. Holdingselskaber hører til finansiering og forsikring.</p>'
            + "<h2>Regioner</h2>" + tabel(["", "Nye", "I forhold til året før", "Lukkede"], [(f'<a href="/region/{k[2:]}">{v}</a>', b.tal(sum(x["nye"][-13:-1])), aendring(sum(x["nye"][-13:-1]), sum(x["nye"][-25:-13])), b.tal(sum(x["luk"][-13:-1]))) for k, v in b.REGION.items() if (x := puls["o"].get(k))])
            + "<h2>Måned for måned</h2>" + tabel(["", "Nye", "Lukkede"], [(md(a).capitalize(), b.tal(c), b.tal(d)) for a, c, d in list(zip(m, n, l))[-2:-26:-1]]) + f'<p class="m">{CVRNOTE} December har ofte mange lukninger. Den måned, vi er i, er ikke med.</p>',
            ["maaned", "nye", "lukkede"], [list(x) for x in zip(m[:-1], n[:-1], l[:-1])])
        if dk.get("s"):
            r = sorted(((AARSAG[k], *v) for k, v in dk["s"].items() if k in AARSAG), key=lambda x: -x[1])
            konk = dk["s"].get("konkurs")
            lav("hvorfor-lukker-virksomheder", "Konkurser og lukkede virksomheder i Danmark: tal og årsager", "Hvor mange virksomheder går konkurs i Danmark, og hvor mange lukker frivilligt? Se tallene for et år og året før.", "Hvorfor lukker virksomheder?",
                f"<p>Fra {til} lukkede {b.tal(lnu)} virksomheder i Danmark. " + (f"{b.tal(konk[0])} af dem lukkede efter en konkurs. Året før var det {b.tal(konk[1])}." if konk else "") + "</p>"
                + (f"<h2>Hvor mange virksomheder går konkurs i Danmark?</h2><p>{b.tal(konk[0])} virksomheder lukkede efter en konkurs på 12 måneder. Det er cirka {b.tal(round(konk[0] / 12))} om måneden og {b.tal(100 * konk[0] / lnu, 1)} % af alle, der lukkede.</p><h2>Alle årsager</h2>" if konk and lnu else "")
                + tabel(["Årsag", "12 måneder", "Året før", "Ændring"], [(a, b.tal(x), b.tal(y), aendring(x, y)) for a, x, y in r])
                + f"<p>De øvrige har ikke en af disse årsager i CVR. Mange af dem er enkeltmandsvirksomheder.</p><p class='m'>Tallet for konkurs er virksomheder, der er helt lukket efter en konkurs. Det er ikke det samme som antallet af nye konkurser i perioden. {CVRNOTE}</p>".replace("class='m'", 'class="m"'),
                ["aarsag", "12_maaneder", "aaret_foer"], [list(x) for x in r])
    gr = [(navn, "/branche/" + k, typisk([r for r in alle if r["b"] in (b.BYG | {"byggeri"} if k == "byggeri" else {k})], frisk)) for k, navn in brancher.items() if k != "alle"]
    gr = [x for x in gr if x[2]]
    hele = typisk(alle, frisk)
    if hele and len(gr) >= 3:
        gr.sort(key=lambda x: b.adresse(x[0]))
        lav("typisk-regnskab", "Hvad tjener en typisk dansk virksomhed? Tal for hver branche", "Se, hvor mange virksomheder der har overskud, det typiske årsresultat og den typiske soliditetsgrad i danske brancher. Gratis.", "Hvad tjener en typisk virksomhed?",
            f"<p>{b.tal(hele[1])} % af {b.tal(hele[0])} danske virksomheder med ansatte har overskud i deres nyeste regnskab. Det typiske årsresultat er {b.kr(hele[2])} efter skat" + (f", og den typiske {b.ordlink('soliditetsgrad', 'soliditetsgrad')} er {b.tal(hele[3], 1)} %" if hele[3] is not None else "") + ".</p>"
            + "<h2>Brancher</h2>" + tabel(["", "Virksomheder", "Har overskud", "Typisk årsresultat", "Typisk soliditetsgrad"], [(f'<a href="{a}">{b.e(n)}</a>', b.tal(t[0]), b.tal(t[1]) + "&nbsp;%", b.kr(t[2]).replace(" ", "&nbsp;"), "Ikke oplyst" if t[3] is None else b.tal(t[3], 1) + "&nbsp;%") for n, a, t in gr])
            + f'<p class="m">Typisk er {b.ordlink("medianen", "median")}: Halvdelen ligger over, og halvdelen ligger under. Kun selskaber med ansatte og et regnskab, der sluttede tidligst {b.dato(frisk)}. Regnskaber efter de internationale regler (IFRS) er ikke med, fordi de ofte gælder en hel koncern. Personligt ejede virksomheder og regnskabsår, der ikke er på cirka 12 måneder, er heller ikke med.</p>',
            ["branche", "virksomheder", "andel_med_overskud_pct", "typisk_aarsresultat_tdkk", "typisk_soliditetsgrad_pct"], [[n, t[0], round(t[1], 1), round(t[2]), "" if t[3] is None else round(t[3], 1)] for n, a, t in gr])
    kom = {}
    for r in alle:
        if r["k"]:
            kom.setdefault(r["k"], []).append(r)
    ko = [(b.pynt(k[2:]), "/kommune/" + b.adresse(k[2:]), typisk(x, frisk), k) for k, x in kom.items()]
    ko = sorted((x for x in ko if x[2]), key=lambda x: b.adresse(x[0]))
    if len(ko) >= 3 and dk:
        def nye(k):
            x = puls["o"].get(k)
            return (sum(x["nye"][-13:-1]), sum(x["nye"][-25:-13])) if x and len(x["nye"]) >= 25 else (None, None)
        lav("kommuner", "Danske kommuner sammenlignet: overskud og nye virksomheder", "Sammenlign virksomhederne i alle kommuner: hvor mange der har overskud, det typiske årsresultat og nye virksomheder. Gratis.", "Kommunerne i tal",
            "<p>Her kan du sammenligne virksomhederne i din kommune med resten af landet. Listen er i alfabetisk rækkefølge.</p>"
            + tabel(["", "Har overskud", "Typisk årsresultat", "Nye på 12 måneder", "I forhold til året før"], [(f'<a href="{a}">{b.e(n)}</a>', b.tal(t[1]) + "&nbsp;%", b.kr(t[2]).replace(" ", "&nbsp;"), "Ikke oplyst" if nye(k)[0] is None else b.tal(nye(k)[0]), aendring(*nye(k)) if nye(k)[0] is not None else "Ikke oplyst") for n, a, t, k in ko])
            + f'<p class="m">Overskud og årsresultat: kun selskaber med ansatte og et regnskab, der sluttede tidligst {b.dato(frisk)}. Regnskaber efter de internationale regler (IFRS) er ikke med, fordi de ofte gælder en hel koncern. I små kommuner kan få virksomheder flytte tallet meget. {CVRNOTE}</p>',
            ["kommune", "virksomheder", "andel_med_overskud_pct", "typisk_aarsresultat_tdkk", "nye_12_mdr", "nye_aaret_foer"], [[n, t[0], round(t[1], 1), round(t[2]), *("" if v is None else v for v in nye(k))] for n, a, t, k in ko])
    rap = [rapport(ud, puls, m, skriv) for m in reversed(puls["mdr"][:-1]) if m >= FOERSTE] if dk and len(dk["nye"]) >= 37 else []
    kort = lambda l: "".join(f'<li><a href="{s}"><b>{b.e(n)}</b></a><br><span class="m">{b.e(t)}</span></li>' for s, n, t in l)
    skriv("/analyse", b.side("/analyse", "Analyser af dansk erhvervsliv: nye virksomheder, konkurser og regnskaber", "Gratis tal om danske virksomheder: nye og lukkede, konkurser, typiske regnskaber og kommuner. Du må gerne citere dem.",
                             f'<h1>Analyser af dansk erhvervsliv</h1><p>Tal, som alle må bruge. De bliver regnet ud fra CVR og virksomhedernes egne regnskaber.</p><ul class="an">{kort(liste)}</ul>' + (f'<h2>Artikler</h2><ul class="an">{kort(artikler)}</ul>' if artikler else "") + (f'<h2>Måned for måned</h2><ul class="an">{kort(rap)}</ul>' if rap else "") + '<p><a href="/presse">Presse og metode</a></p>', billede="deling/analyse.png"))
    presse(skriv, hele, len(alle))
    return list(artikler) + liste + rap


def presse(skriv, hele, antal):
    skriv("/presse", b.side("/presse", "Presse: kilder, metode og logo | Regnskabskompasset", "Her er kilder, metode, logo og kontakt til dig, der vil skrive om eller bruge tal fra Regnskabskompasset.", f"""<h1>Presse og metode</h1>
<p>Regnskabskompasset er en gratis dansk hjemmeside, hvor alle kan finde virksomheder og forstå deres regnskaber.</p>
<h2>Brug vores tal</h2><p>Du må gerne citere tal og analyser. Skriv kilden sådan: <b>Kilde: Regnskabskompasset.dk, beregnet på data fra CVR og offentliggjorte regnskaber.</b> Link gerne til den side, tallet kommer fra.</p><p><a href="/analyse">Se alle analyser</a></p>
<h2>Kilder</h2><ul><li>Navn, branche, sted, ansatte og status kommer fra CVR.</li><li>Tal om økonomi kommer fra de regnskaber, virksomhederne selv har offentliggjort hos Erhvervsstyrelsen.</li><li>Data bliver hentet hver nat.</li></ul>
<h2>Sådan regner vi</h2><ul><li>Lister og typiske tal bruger kun regnskaber, der er højst {b.HOEJST_DAGE} dage gamle.</li><li>Typisk betyder {b.ordlink("medianen", "median")}. Så få meget store virksomheder ikke trækker tallet skævt.</li><li>Typiske tal kræver mindst {b.MINDST_TAL} selskaber.</li><li>Koncernregnskaber er ikke med i typiske tal, for så ville de samme penge tælle to gange.</li><li>Et tal, der mangler, bliver ikke til nul. Der står "Ikke oplyst".</li><li>Beløb i anden valuta er regnet om til kroner og er cirkatal.</li></ul>
<h2>Det skal du vide</h2><ul><li>Ikke alle virksomheder skal offentliggøre et regnskab. Enkeltmandsvirksomheder skal normalt ikke.</li><li>Vi læser regnskaberne automatisk. Der kan være fejl. Tjek altid virksomhedens egen årsrapport, før du skriver om én bestemt virksomhed.</li><li>Vores tal er ikke en kreditvurdering.</li></ul>
<h2>Fejl og rettelser</h2><p>Skriv til os, hvis et tal er forkert. Send gerne CVR-nummer og link. Er fejlen vores, retter vi den. Står fejlen i CVR eller i regnskabet, skal virksomheden rette den der. Så følger vores side med. Retter vi en analyse, så tallet får en anden betydning, skriver vi det på siden.</p>
<h2>Logo</h2><p><a href="/kompas.png">Hent logoet som billede</a> · <a href="/logo.svg">Hent logoet som SVG</a></p><p class="m">Brug logoet, som det er, når du omtaler os. Det må ikke se ud, som om vi anbefaler dig eller dit produkt.</p>
<h2>Kontakt</h2><p><a href="mailto:kontakt@regnskabskompasset.dk">kontakt@regnskabskompasset.dk</a></p>""", billede="deling/analyse.png"))
