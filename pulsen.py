"""Erhvervspulsen: historierne fra Facebook, Instagram og LinkedIn som faste sider, og lektionerne med rigtige tal i Regnskabsskolen.
Data kommer fra artikler.json, som dealradar/sociale/artikler.py laver. Beløbene er præcis dem fra opslaget. Teksten her siger kun det, tallene viser.
En historie, der hører til en side, vi har i forvejen (branche, region, virksomhed, ord), får ingen ny side. Oversigten linker dertil."""
import re
import urllib.error
import urllib.request

import byg_sider as b
import medie
import ordbog

SLAGS = {"national": "Landsliste", "kommune": "Kommuner", "branche": "Branche", "nyhed": "Nyt regnskab", "video": "Video", "laer": "Lær noget"}
# Billeder, når siden bliver delt. Uden tal, så de aldrig bliver for gamle. Bruges også af lav_deling.py
BILLED = {"pulsen": "Erhvervspulsen", "pulsen-stoerste-overskud-koncerner": "De største overskud i danske koncerner", "pulsen-stoerste-overskud-driftsselskaber": "De største overskud i danske driftsselskaber",
          "pulsen-stoerste-egenkapital-holdingselskaber": "De største egenkapitaler i holdingselskaber", "pulsen-flest-ansatte": "Selskaberne med flest ansatte", "pulsen-stoerste-omsaetning-koncerner": "De største omsætninger i koncerner",
          "pulsen-stoerste-fremgang-driftsselskaber": "Den største fremgang på et år", "pulsen-stoerste-egenkapital-driftsselskaber": "De største egenkapitaler i driftsselskaber", "pulsen-overskud-fem-aar-i-traek": "Stort overskud fem år i træk",
          "pulsen-stoerste-egenkapital-koncerner": "De største egenkapitaler i koncerner", "pulsen-egenkapital": "Fem års egenkapital i store koncerner", "pulsen-overskud-i-banker": "Overskud i danske banker",
          **{"pulsen-stoerste-overskud-region-" + g[2:]: "De største overskud i " + n for g, n in (("r-hovedstaden", "Region Hovedstaden"), ("r-sjaelland", "Region Sjælland"), ("r-syddanmark", "Region Syddanmark"), ("r-midtjylland", "Region Midtjylland"), ("r-nordjylland", "Region Nordjylland"))},
          "skole-koncern-eller-selskab": "Koncern eller selskab?", "skole-quiz-stoerste-egenkapital": "Quiz: Hvem har den største egenkapital?", "skole-laes-et-regnskab-med-fire-tal": "Læs et regnskab med fire tal"}


def hent():
    """Filen findes først efter den første natkørsel. Er siderne ude, må de ikke forsvinde, fordi filen ikke kan læses"""
    try:
        return b.hent("artikler.json")
    except urllib.error.HTTPError as fejl:
        if fejl.code not in (400, 404):
            raise
        try:
            with urllib.request.urlopen(b.URL + "/erhvervspulsen", timeout=30) as r:
                if "/erhvervspulsen/" not in r.read().decode():   # oversigten er ude, men endnu uden artikler
                    return {}
        except urllib.error.HTTPError as x:
            if x.code == 404:
                return {}
        raise RuntimeError("artikler.json mangler, men siderne er ude på hjemmesiden") from None


def billede(sti):
    navn = sti[1:].replace("erhvervspulsen/", "pulsen-").replace("skole/", "skole-")
    return "deling/" + next((x for x in (navn, "pulsen-egenkapital" if navn.startswith("pulsen-egenkapital-") else "") if x in BILLED), "pulsen") + ".png"


def omtale(art):
    """{cvr: [(adresse, titel)]}, så virksomhedens egen side kan linke til de artikler, den er med i"""
    ud = {}
    for sti, s in (art.get("sider") or {}).items():
        for c in s.get("cvr") or [r[0] for r in s["raekker"]]:
            ud.setdefault(str(c), []).append((sti, s["titel"]))
    return ud


def om_ord(art, slug):
    li = "".join(f'<li><a href="{sti}">{b.e(s["titel"])}</a></li>' for sti, s in sorted((art.get("sider") or {}).items()) if s.get("ord") == slug)
    return f"<h2>Se det med rigtige tal</h2><ul>{li}</ul>" if li else ""


def firmalink(c, navn, firmaer):
    return f'<a href="/virksomhed/{c}">{b.e(navn)}</a>' if str(c) in firmaer else b.e(navn)


tal = lambda t: int(re.sub(r"[^\d-]", "", str(t)))
by = lambda t: re.sub(r"^(København|Frederiksberg|Aarhus|Odense|Aalborg) .*", r"\1", t or "")


def top(s, firmaer):
    rk, enhed = s["raekker"], " " + (s["enhed"] or "ansatte")
    v = [tal(r[3]) for r in rk]
    ind = f"{rk[0][1]} ligger øverst med {rk[0][3]}{enhed}. Derefter kommer {rk[1][1]} med {rk[1][3]} og {rk[2][1]} med {rk[2][3]}."
    fakta = [f"Nummer 1 har {b.tal(v[0] / v[-1], 1)} gange så meget som nummer {len(v)}."] if v[-1] > 0 and v[0] >= 1.5 * v[-1] else []
    if (halv := sum(v[:3])) > sum(v) / 2:
        fakta.append(f"De tre øverste har tilsammen {round(100 * halv / sum(v))} % af beløbene på listen." if s["enhed"] else f"De tre øverste har tilsammen {round(100 * halv / sum(v))} % af de ansatte på listen.")
    steder = [by(r[2]) for r in rk]
    flest = max(set(steder), key=lambda x: (steder.count(x), x))
    if flest and steder.count(flest) > 1:
        fakta.append(f"{steder.count(flest)} af de {len(rk)} har adresse i {flest}.")
    li = "".join(f"<li><span>{i}. {firmalink(r[0], r[1], firmaer)}<br><span class=\"m\">{b.e(r[2])}</span></span><span>{r[3]}{b.e(' ' + s['enhed'] if s['enhed'] else '')}</span></li>" for i, r in enumerate(rk, 1))
    return ind, f'<p>{b.e(ind)}</p><h2>Top {len(rk)}: {b.e(s["maal"])}</h2>' + (f'<p class="m">{b.e(s["linje"])}</p>' if s.get("linje") else "") + f'<div class="boks"><ol class="l">{li}</ol></div>' \
        + (f"<h2>Det viser listen</h2><ul>{''.join(f'<li>{b.e(x)}</li>' for x in fakta)}</ul>" if fakta else "")


def aar(s, firmaer):
    rk, aa = s["raekker"], s["aar"]
    sidst, vaekst = max(rk, key=lambda r: r[-1]), max(rk, key=lambda r: r[-1] / r[2])
    ind = f"{sidst[1]} havde den største egenkapital i {aa[-1]} med {b.tal(sidst[-1])} t.DKK."
    if vaekst[-1] > vaekst[2]:
        ind += f" {'Den' if vaekst is sidst else vaekst[1]} har den største stigning i procent siden {aa[0]}: {b.tal(100 * (vaekst[-1] - vaekst[2]) / vaekst[2])}\u00a0%."
    return ind, f"<p>{b.e(ind)}</p><h2>År for år, t.DKK</h2>" + medie.tabel(["Koncern", *aa], [(firmalink(r[0], r[1], firmaer), *map(b.tal, r[2:])) for r in sorted(rk, key=lambda r: -r[-1])])


def trin(s, firmaer):
    foerst, *resten, slut = s["sider"]
    quiz = "liste" in foerst
    ind = "Gæt, før du ser svaret. Tallene er fra virksomhedernes egne årsrapporter." if quiz else foerst.get("tekst") or ""
    ud = f"<p>{b.e(ind)}</p>"
    if quiz:
        ud += f'<h2>{b.e(foerst["stor"])}</h2><ul>' + "".join(f"<li><b>{b.e(x)}</b>: {b.e(n)}</li>" for x, n in foerst["liste"]) + "</ul>"
    elif foerst["stor"] != s["titel"]:
        ud = f'<p><b>{b.e(foerst["stor"])}</b> {b.e(ind)}</p>'
    for x in resten:
        if "top" in x:
            ud += "<details><summary>Se svaret</summary><ol>" + "".join(f"<li><b>{b.e(r[0])}</b>: {b.e(r[-1])} t.DKK</li>" for r in x["top"]) + f'</ol><p class="m">{b.e(x["note"])}</p></details>'
        else:
            ud += f'<h2>{b.e((x["nr"] + ". " if x.get("nr") else "") + x["stor"])}</h2><p>{b.e(x.get("tekst") or "")}</p>' + (f'<div class="boks"><p><b>{b.e(x["regn"])}</b></p></div>' if x.get("regn") else "")
    if slut.get("tekst") and not quiz:
        ud += f'<h2>{b.e(slut["stor"])}</h2><p>{b.e(slut["tekst"])}</p>'
    li = "".join(f"<li>{firmalink(c, firmaer[str(c)], firmaer)}</li>" for c in s["cvr"] if str(c) in firmaer)
    return ind, ud + (f"<h2>Se hele regnskabet</h2><ul>{li}</ul>" if li else "")


def uden(s, skjult):
    """Er en virksomhed blevet reklamebeskyttet, efter historien blev lavet, tager vi den af listen og siger det"""
    if s["form"] == "trin":
        return None if any(str(c) in skjult for c in s["cvr"]) else s
    rk = [r for r in s["raekker"] if str(r[0]) not in skjult]
    vaek = len(s["raekker"]) - len(rk)
    return s if not vaek else None if len(rk) < 3 else {**s, "raekker": rk, "afgr": s["afgr"] + f" {vaek} {'virksomhed er' if vaek == 1 else 'virksomheder er'} taget af listen, fordi {'den' if vaek == 1 else 'de'} nu er reklamebeskyttet."}


def artikler(skriv, art, firmaer, skjult=()):
    alle = art.get("sider") or {}
    for sti, s in sorted(alle.items()):
        afd = ("Regnskabsskolen", "/skole") if sti.startswith("/skole/") else ("Erhvervspulsen", "/erhvervspulsen")
        titel, s = s["titel"], uden(s, set(skjult))
        if not s:   # adressen lever videre, men uden tal, til historien bliver lavet igen
            skriv(sti, b.side(sti, titel, "Siden får nye tal, næste gang historien bliver lavet.", f'<nav><a href="{afd[1]}">{afd[0]}</a></nav><h1>{b.e(titel)}</h1><p>Siden får nye tal, næste gang historien bliver lavet.</p>', b.IKKE_GOOGLE, billede(sti)), google=False)
            continue
        ind, krop = {"top": top, "aar": aar, "trin": trin}[s["form"]](s, firmaer)
        ordet = next((o for o in ordbog.ORD if o[0] == s.get("ord")), None)
        if s["form"] != "trin":
            if ordet:
                krop += f'<h2>Hvad betyder tallet?</h2><p>{b.e(ordet[2])} {b.ordlink("Læs mere i ordbogen", ordet[0])}</p>'
            krop += f'<h2>Sådan er listen lavet</h2><p>{b.e(s["afgr"])}</p>'
        elif ordet:
            krop += f'<p>{b.ordlink("Læs mere om " + (ordet[1] if ordet[1].isupper() else ordet[1].lower()), ordet[0])}</p>'
        andre = [x for x in sorted(alle, key=lambda x: (alle[x].get("ord") != s.get("ord"), x)) if x != sti and x.split("/")[1] == sti.split("/")[1]][:5]
        if andre:
            krop += '<h2>Læs også</h2><ul class="g">' + "".join(f'<li><a href="{x}">{b.e(alle[x]["titel"])}</a></li>' for x in andre) + "</ul>"
        krop = f'<nav><a href="{afd[1]}">{afd[0]}</a></nav><h1>{b.e(titel)}</h1><p class="m">Udgivet {b.dato(s["dag"])}</p>{krop}<p class="m">{b.e(s["kilde"])} Tallene er statistik og ikke rådgivning eller en kreditvurdering. <a href="/presse">Metode og rettelser</a></p>'
        org = {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}
        ld = b.ldjson({"@context": "https://schema.org", "@type": "Article", "headline": titel, "description": ind, "inLanguage": "da", "datePublished": s["dag"], "image": f"{b.URL}/{billede(sti)}", "author": org, "publisher": org, "mainEntityOfPage": b.URL + sti})
        kort = ind if len(ind) < 156 else ind[:ind.rfind(". ", 0, 156) + 1] or ind[:152] + "…"
        if len(kort) < 60:
            kort = f"{titel}. {kort} Med rigtige tal, kilde og forklaring."
        skriv(sti, b.side(sti, titel + (" | Regnskabsskolen" if afd[1] == "/skole" else ": top 10 med tal og kilde" if s["form"] == "top" else ""), kort, krop, ld + b.krumme(afd, (titel, sti)), billede(sti)), s["dag"])


def oversigt(skriv, art, analyser, findes):
    alle = art.get("sider") or {}
    ny = "".join(f'<li><a href="{sti if findes(sti) else "/virksomheder"}"><b>{b.e(titel)}</b></a><br><span class="m">{SLAGS.get(serie, "Historie")} · {b.dato(dag)}</span></li>' for dag, titel, serie, sti in (art.get("historier") or [])[:20])
    faste = "".join(f'<li><a href="{sti}">{b.e(s["titel"])}</a></li>' for sti, s in sorted(alle.items(), key=lambda x: x[1]["titel"]) if sti.startswith("/erhvervspulsen/"))
    an = "".join(f'<li><a href="{s}"><b>{b.e(n)}</b></a><br><span class="m">{b.e(t)}</span></li>' for s, n, t in analyser)
    krop = '<h1>Erhvervspulsen</h1><p>Historier om danske virksomheder, fortalt med tal fra deres egne regnskaber og CVR. Hver historie har kilde og metode.</p>' + (f'<h2>Seneste historier</h2><ul class="an">{ny}</ul>' if ny else "") \
        + (f'<h2>Lister og udvikling</h2><ul class="g">{faste}</ul>' if faste else "") + (f'<h2>Analyser, du må bruge</h2><ul class="an">{an}</ul>' if an else "") \
        + '<h2>Se det lokalt</h2><p>Følg nye og lukkede virksomheder i din egen kommune, måned for måned.</p><p><a class="k" href="/#puls">Se din kommune</a></p><p><a href="/skole">Regnskabsskolen</a> · <a href="/ordbog">Regnskabsordbogen</a> · <a href="/presse">Presse og metode</a></p>'
    skriv("/erhvervspulsen", b.side("/erhvervspulsen", "Erhvervspulsen: historier om danske virksomheder med tal", "Toplister, nye regnskaber og analyser af dansk erhvervsliv. Alle tal har kilde og metode. Gratis at læse og citere.", krop, billede="deling/pulsen.png"))
