"""Databaserede artikler under /analyse, som ejeren har godkendt i Marketingkompasset. Bruges af byg_sider.py.
Teksterne og tallene er skrevet og kontrolleret, før de kommer hertil (redaktion.json). Her bliver der ikke regnet på noget.
Er filen der ikke, kommer der ingen artikler, og resten af hjemmesiden bliver bygget som før."""
import re

import byg_sider as b
import medie

ADRESSE = re.compile(r"[a-z0-9-]{3,70}")
FASTE = {"nye-virksomheder": "Nye og lukkede virksomheder", "hvorfor-lukker-virksomheder": "Hvorfor lukker virksomheder?", "typisk-regnskab": "Hvad tjener en typisk virksomhed?", "kommuner": "Kommunerne i tal"}


def hent():
    try:
        d = b.hent("redaktion.json")
        return [a for a in d["artikler"] if ADRESSE.fullmatch(a["slug"]) and a["slug"] not in FASTE]
    except (OSError, ValueError, KeyError, TypeError):
        print("Uden redaktion.json. Der er ingen godkendte artikler denne gang.")
        return []


def graf(g, titel):
    """Vandrette søjler. Længden står i tegningen, for siden tillader ikke style i teksten. Længden er tallet i forhold til det største. Tallet står altid som tekst"""
    maks = 100 if g["enhed"] == "%" else max(abs(v) for _, v in g["p"]) or 1   # procent bliver vist af hele 100, så små forskelle ikke ser store ud
    return f'<div class="boks sj" role="img" aria-label="{b.e(titel)}: {b.e(", ".join(f"{n} {b.tal(v, g["dec"])} {g["enhed"]}" for n, v in g["p"]))}">' + "".join(
        f'<p><span>{b.e(n)}</span><svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><rect width="{max(1, 100 * abs(v) / maks):.1f}" height="16"></rect></svg><span>{b.tal(v, g["dec"])} {b.e(g["enhed"])}</span></p>' for n, v in g["p"]) + "</div>"


def celle(x, findes):
    if not isinstance(x, dict):
        return b.e(x).replace(" t.DKK", "&nbsp;t.DKK").replace(" %", "&nbsp;%")
    return f'<a href="{b.e(x["u"])}">{b.e(x["t"])}</a>' if findes(x["u"]) else b.e(x["t"])


def uden_skjulte(a, skjult):
    """Har en virksomhed sagt nej tak til reklame, siden artiklen blev godkendt, kommer den af listen. Er der for få tilbage, er artiklen ikke med"""
    if not a.get("cvr"):
        return a
    dele = [{**d, "tabel": {**d["tabel"], "r": [r for r in d["tabel"]["r"] if not (isinstance(r[0], dict) and r[0]["u"].removeprefix("/virksomhed/") in skjult)]}} if d.get("tabel") else d for d in a["dele"]]
    return None if any(d.get("tabel") and len(d["tabel"]["r"]) < 5 for d in dele) else {**a, "dele": dele}


def en(a, andre, findes):
    """-> (krop, rækker til regneark)"""
    krop, ark = f'<p class="m">Udgivet {b.dato(a["dag"])}</p><p>{celle(a["ind"], findes)}</p>', None
    for d in a["dele"]:
        krop += f'<h2>{b.e(d["h"])}</h2>' + (graf(d["graf"], d["h"]) if d.get("graf") else "") + "".join(f"<p>{b.e(p)}</p>" for p in d.get("p", []))
        if d.get("tabel"):
            krop += medie.tabel(d["tabel"]["hoved"], [[celle(x, findes) for x in r] for r in d["tabel"]["r"]])
            ark = (ark or []) + [[b.e(d["h"])], d["tabel"]["hoved"]] + [[x["t"] if isinstance(x, dict) else x for x in r] for r in d["tabel"]["r"]] + [[]]
        krop += "".join(f'<p><a href="{b.e(u)}">{b.e(t)}</a></p>' for t, u in d.get("link", []) if findes(u))
    krop += '<h2>Sådan er tallene lavet</h2><ul>' + "".join(f"<li>{b.e(x)}</li>" for x in a["metode"]) + "</ul><h2>Det kan tallene ikke vise</h2><ul>" + "".join(f"<li>{b.e(x)}</li>" for x in a["graenser"]) + "</ul>"
    fra, til = a["periode"]
    krop += f'<p class="m">{"Regnskaberne blev offentliggjort i ugen op til " + b.dato(til) if a.get("uge") else "Regnskabsårene sluttede fra " + b.dato(fra) + " til " + b.dato(til)}. {b.e(a["kilde"])}</p>'
    andre = [(s, n) for s, n in andre if findes("/analyse/" + s)]
    if andre:
        krop += '<h2>Læs også</h2><ul class="g">' + "".join(f'<li><a href="/analyse/{s}">{b.e(n)}</a></li>' for s, n in andre) + "</ul>"
    return krop, ark


def byg(ud, art, skjult, findes, skriv):
    """Skriver artiklerne. findes(sti) siger, om et link fører til en side, vi har. -> [(sti, titel, tekst)] til oversigten"""
    art = [x for a in art if (x := uden_skjulte(a, skjult))]
    navne = FASTE | {a["slug"]: a["titel"] for a in art}
    egne = {"/analyse/" + s for s in navne}
    kan = lambda u: u in egne or findes(u)
    for a in art:
        sti = "/analyse/" + a["slug"]
        krop, ark = en(a, [(s, navne[s]) for s in a.get("andre", []) if s in navne], kan)
        if ark:
            medie.fil(ud, a["slug"], ark[0], ark[1:])
        org = {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}
        ld = b.ldjson({"@context": "https://schema.org", "@type": "Article", "headline": a["titel"], "description": a["meta"], "inLanguage": "da", "datePublished": a["dag"], "image": f"{b.URL}/deling/analyse.png", "author": org, "publisher": org, "mainEntityOfPage": b.URL + sti})
        skriv(sti, b.side(sti, a["seo"], a["meta"], f'<nav><a href="/analyse">Analyser</a></nav><h1>{b.e(a["titel"])}</h1>{krop}{medie.brug(a["slug"], a["titel"], a["dag"])}',
                          ld + medie.data_ld(a["slug"], a["titel"], a["meta"], a["dag"]) + b.krumme(("Analyser", "/analyse"), (a["titel"], "")), "deling/analyse.png"), a["dag"])
    return [("/analyse/" + a["slug"], a["titel"], a["ind"]) for a in sorted(art, key=lambda a: (a["dag"], a["slug"]), reverse=True)]
