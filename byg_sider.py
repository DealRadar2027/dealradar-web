"""
Bygger hjemmesiden med en almindelig side til hver virksomhed, så Google kan læse den.

  python3 byg_sider.py _site [data.json]

Data er de åbne tal, som "dealradar" lægger i Supabase Storage hver nat (sider.json).
Sider:  /virksomhed/<cvr>   /liste/<branche>-<kommune>   /kommune/<kommune>   /virksomheder
Kun virksomheder med ansatte og et læst regnskab. Ingen ejere eller ledelse: de vises kun på selve profilen.
"""
import base64
import hashlib
import html
import json
import re
import shutil
import sys
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

BASE = "https://dczaokqolbcdsktqnjzk.supabase.co/storage/v1/object/public/toplister/"
URL = "https://regnskabskompasset.dk"
MINDST = 20_000   # færre virksomheder end det er en fejl, og så bliver den gamle side liggende
MAKS = 180_000    # flere kan ikke være på GitHub Pages (1.000 MB). Så er det dem med flest ansatte, der får en side
FASTE = ["CNAME", "index.html", "persondata.html", "signatur.html", "kort.json", "kompas.png", "ikon.png", "robots.txt", "inter.woff2", "inter-licens.txt"]
REGION = {"r-hovedstaden": "Region Hovedstaden", "r-sjaelland": "Region Sjælland", "r-syddanmark": "Region Syddanmark",
          "r-midtjylland": "Region Midtjylland", "r-nordjylland": "Region Nordjylland"}
# Brancher, der er samlet af flere. Håndværkerne er også med på byggelisten
BYG = {"toemrere", "vvs", "elektrikere", "malere", "murere"}
LISTENAVN = {"byggeri": "Byggeri og håndværk", "butikker": "Andre butikker", "alle": "Andre brancher"}
e = lambda x: html.escape(str(x))


def hent(navn):
    with urllib.request.urlopen(BASE + navn, timeout=120) as r:
        return json.load(r)


def hent_samlet(forsoeg=8, pause=60):
    """Data ligger i flere filer, fordi Supabase højst tager 50 MB pr. fil. Den natlige kørsel skifter dem én ad gangen.
    Passer de ikke sammen, venter vi og prøver igen."""
    for n in range(forsoeg):
        if n:
            print("Datafilerne er ved at blive skiftet ud. Prøver igen om lidt.")
            time.sleep(pause)
        d = hent("sider.json")
        dele = [hent(f"sider-{i}.json") for i in range(1, d.get("dele", 0) + 1)]
        v = d["v"] + [r for x in dele for r in x["v"]]
        if all(x["dato"] == d["dato"] for x in dele) and d.get("antal", len(v)) == len(v):
            return {**d, "v": v}
    sys.exit("STOP: filerne med virksomheder passer ikke sammen. Hjemmesiden bliver ikke ændret.")


def tal(n, dec=0):
    s = f"{n:,.{dec}f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return s.rstrip("0").rstrip(",") if dec else s


def kr(t):   # t er i 1.000 kr.
    if t is None:
        return "Ikke oplyst"
    return tal(round(t)) + " t.DKK"


def dato(d):
    return ".".join(reversed(d.split("-"))) if d else "Ikke oplyst"


def pynt(navn):   # RINGKØBING-SKJERN -> Ringkøbing-Skjern
    return re.sub(r"[^\W\d_]+", lambda m: m[0].capitalize(), navn)


def adresse(tekst):
    for a, b in (("æ", "ae"), ("ø", "oe"), ("å", "aa")):
        tekst = tekst.lower().replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", tekst).strip("-")


LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#D8C3A0" stroke-linecap="round"><circle cx="24" cy="24" r="19.5" stroke-width="3"/></g><path d="M36.5 11.5 28 28 20 20Z" fill="#fff"/><path d="M11.5 36.5 20 20 28 28Z" fill="#D8C3A0"/><circle cx="24" cy="24" r="2.4" fill="#101F35"/></svg>'
CSS = """:root{color-scheme:light;--bg:#F7F7F5;--panel:#fff;--ink:#101F35;--muted:#586577;--line:#E0DDD5;--link:#765A2F}
@font-face{font-family:Inter;src:url(/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif}
header{background:#101F35}.w{max-width:820px;margin:0 auto;padding:0 20px}header a{display:inline-flex;align-items:center;gap:10px;min-height:64px;color:#fff;font-size:21px;font-weight:700;text-decoration:none}header svg{width:32px;height:32px;flex:none}header i{font-size:0}header i::before{content:"";display:inline-block;width:14.9px;height:17.4px;margin-bottom:-2.9px;background:no-repeat url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2035%2041%22%3E%3Cpath%20d=%22M3.5%2036V3.5H16a8.4%208.4%200%200%201%200%2016.8H3.5%22%20fill=%22none%22%20stroke=%22%23fff%22%20stroke-width=%227%22/%3E%3Cpath%20d=%22M10%2018%2023%2019.5%2027.5%2027.5%2018.5%2030Z%22%20fill=%22%23fff%22/%3E%3Cpath%20d=%22M27.8%2027.3%2034%2040%2018.3%2030.2Z%22%20fill=%22%23D8C3A0%22/%3E%3C/svg%3E")}
main.w{padding-block:20px 40px}h1{font-size:clamp(24px,6vw,36px);line-height:1.15;margin:8px 0;overflow-wrap:anywhere}h2{font-size:20px;margin:28px 0 10px}
a{color:var(--link)}nav,.m{color:var(--muted);font-size:14px}.boks{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 18px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 0;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child>*{border:0}th{font-weight:400;color:var(--muted);padding-right:14px}td{text-align:right;font-weight:600;overflow-wrap:anywhere}
ul,ol{margin:10px 0;padding-left:20px}li{padding:5px 0}.l li{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);padding:10px 0}.l{list-style:none;padding:0}.l li:last-child{border:0}.l span:last-child{text-align:right;flex:none;max-width:48%}
.k{display:inline-block;background:#D8C3A0;border:1px solid #A98349;color:#101F35;padding:13px 22px;border-radius:10px;font-weight:600;text-decoration:none;margin:18px 0 4px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:2px 18px;list-style:none;padding:0}
.rb{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 10px;font-size:13px;color:var(--muted)}footer{border-top:1px solid var(--line);color:var(--muted);font-size:14px;padding:18px 0 40px}
"""


def regler(krop):
    """Siderne deler browserens lager med hovedsiden. Derfor må kun de scripts, vi selv har skrevet, køre her (CSP)."""
    s = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in re.findall(r"<script>(.*?)</script>", krop, re.S))
    return f"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src {s or "'none'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'self'">"""


def side(sti, titel, tekst, krop, ekstra=""):
    return f"""<!DOCTYPE html>
<html lang="da"><head><meta charset="utf-8">{regler(krop)}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titel)}</title><meta name="description" content="{e(tekst)}"><link rel="canonical" href="{URL}{sti}">
<meta property="og:title" content="{e(titel)}"><meta property="og:description" content="{e(tekst)}"><meta property="og:url" content="{URL}{sti}"><meta property="og:image" content="{URL}/kompas.png">
<link rel="icon" href="/kompas.png"><link rel="stylesheet" href="/side.css">{ekstra}</head><body>
<header><div class="w"><a href="/">{LOGO}<span><i>R</i>egnskabskompasset</span></a></div></header>
<main class="w">{krop}</main>
<footer><div class="w">Data fra CVR og offentliggjorte regnskaber · <a href="/virksomheder">Alle områder</a> · <a href="/persondata.html">Persondata</a><br>Indeholder data, som benyttes i henhold til vilkår for brug af danske offentlige data. Vi er ikke en del af Erhvervsstyrelsen, og de har ikke godkendt eller anbefalet siden.</div></footer>
</body></html>
"""


def kort_fortalt(r):
    nu, foer, u = r["resultat"], r["resultat_forrige"], []
    ord_ = lambda v: "underskud" if v < 0 else "overskud"
    t = "Virksomheden gik i nul." if nu == 0 else f"Virksomheden fik et {ord_(nu)} på {kr(abs(nu))} efter skat."
    if foer is not None and foer > 0 and nu > 0:
        p = round(100 * (nu - foer) / foer)
        t += " Det er næsten det samme som året før." if p == 0 else f" Året før var det {kr(foer)}" if p > 900 \
            else f" Det er {tal(abs(p))} % {'mere' if p > 0 else 'mindre'} end året før."
    elif foer:
        t += f" Året før var det et {ord_(foer)} på {kr(abs(foer))}"
    u.append(t if t.endswith(".") else t + ".")
    s = r["soli"]
    if s is not None and s < 0:
        u.append("Virksomheden skylder mere, end den ejer. Egenkapitalen er altså negativ.")
    elif s is not None and s <= 100:
        u.append("Næsten alt er virksomhedens eget. Den har stort set ingen gæld." if s >= 99.5
                 else f"{tal(s)} % af værdierne er virksomhedens egne. " + ("Resten er mest kundernes penge og lån. Sådan er det hos banker." if r["b"] == "banker" else "Resten er lån og anden gæld."))
    n = r["ansatte"]
    u.append(f"Selve selskabet har {tal(n)} ansat{'' if n == 1 else 'te'}. Datterselskaberne er ikke talt med." if r["klasse"] == "IFRS"
             else f"Den har {tal(n)} ansat{'' if n == 1 else 'te'}.")
    return u


def firma(r, brancher, naboer, har_liste):
    sti, by, aar = f"/virksomhed/{r['cvr']}", r["bynavn"] or "", r["periode_slut"][:4]
    kommune = pynt(r["k"][2:]) if r["k"] else None
    branche = brancher[r["b"]]
    raekker = [("Årets resultat", kr(r["resultat"])), ("Resultat året før", kr(r["resultat_forrige"])), ("Egenkapital", kr(r["egenkapital"])),
               ("Balance", kr(r["balance"])), ("Soliditetsgrad", "Ikke oplyst" if r["soli"] is None else tal(r["soli"], 1) + " %"),
               *([] if r["b"] == "banker" else [("Bruttofortjeneste", kr(r["brutto"])), ("Omsætning", kr(r["omsaetning"]))])]
    noter = []
    if r["klasse"] == "IFRS":
        noter.append("Tallene dækker virksomheden og alle dens datterselskaber.")
    if r["valuta"] and r["valuta"] != "DKK":
        noter.append(f"Beløbene er omregnet fra {e(r['valuta'])} og er cirkatal.")
    hvor = lambda o: "hele landet" if o == "dk" else REGION[o] if o in REGION else f"{pynt(o[2:])} Kommune"
    sort = lambda p: (p[1] != "res", 0 if p[0].startswith("k-") else 1 if p[0].startswith("r-") else 2)
    hvad = "alle brancher" if r["b"] == "alle" else branche.lower() if branche[:2] != "IT" and branche != "VVS" else branche
    plads = "".join(f"<li>Nr. <b>{tal(n)}</b> af {tal(af)} i {e(hvor(o))}, målt på {'årets resultat' if m == 'res' else 'egenkapital'}</li>"
                    for o, m, n, af in sorted(r["plads"], key=sort))
    liste = f"/liste/{r['b']}-{adresse(r['k'][2:])}" if har_liste else None
    krumme = '<a href="/virksomheder">Danmark</a>' + (f' › <a href="/kommune/{adresse(r["k"][2:])}">{e(kommune)}</a>' if r["k"] else "") \
        + (f' › <a href="{liste}">{e(branche)}</a>' if liste else "")
    fakta = [("CVR-nummer", r["cvr"]), ("Selskabsform", r["form"] or "Ikke oplyst"), ("Branche", r["branche"] or "Ikke oplyst"),
             ("By", " ".join(x for x in (r["postnr"], by) if x) or "Ikke oplyst"), ("Startet", dato(r["startdato"])), ("Ansatte i selve selskabet" if r["klasse"] == "IFRS" else "Ansatte", tal(r["ansatte"]))]
    tabel = lambda x: '<div class="boks"><table>' + "".join(f'<tr><th scope="row">{e(a)}</th><td>{e(b)}</td></tr>' for a, b in x) + "</table></div>"
    fortalt = kort_fortalt(r)
    krop = f"""<nav>{krumme}</nav><h1>{e(r['navn'])}</h1>
<p class="m">{e(r['branche'] or '')}{' · ' + e(by) if by else ''}{' · <span class="rb">Reklamebeskyttet</span>' if r['reklamebeskyttet'] else ''}</p>
<h2>Kort fortalt</h2><div class="boks"><ul>{''.join(f'<li>{e(x)}</li>' for x in fortalt)}</ul></div>
<a class="k" href="/#{r['cvr']}">Se ejere, ledelse og mere</a>
<h2>Regnskab {e(aar)}</h2><p class="m">Regnskabsåret sluttede {dato(r['periode_slut'])}.{' Offentliggjort ' + dato(r['offentliggjort']) + '.' if r.get('offentliggjort') else ''} {' '.join(noter)}</p>{tabel(raekker)}"""
    if plads:
        krop += f'<h2>Placering</h2><p class="m">Blandt {e(hvad)}. Kun virksomheder med ansatte og med overskud eller positiv egenkapital er talt med.</p><div class="boks"><ul>{plads}</ul></div>'
    krop += f"<h2>Om virksomheden</h2>{tabel(fakta)}"
    if naboer:
        krop += f'<h2>Andre i {e(kommune)}</h2><div class="boks"><ul class="l">' + "".join(
            f'<li><a href="/virksomhed/{n["cvr"]}">{e(n["navn"])}</a><span>{kr(n["resultat"])}</span></li>' for n in naboer) + "</ul></div>"
        if liste:
            krop += f'<p><a href="{liste}">Se {e(hvad if r["b"] != "alle" else "flere")} i {e(kommune)}</a></p>'
    krop += '<p class="m">Tallene kommer fra virksomhedens eget offentliggjorte regnskab. De er ikke en kreditvurdering.</p>'
    ld = {"@context": "https://schema.org", "@type": "Organization", "name": r["navn"], "taxID": str(r["cvr"]), "url": URL + sti,
          "address": {"@type": "PostalAddress", "postalCode": r["postnr"], "addressLocality": by, "addressCountry": "DK"}}
    ekstra = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c") + "</script>"
    beskriv = f"{r['navn']}{' i ' + by if by else ''}: {fortalt[0]} Se egenkapital, nøgletal og placering."
    return sti, side(sti, f"{r['navn']}: regnskab {aar} | CVR {r['cvr']}", beskriv, krop, ekstra)


def main(ud, data=None):
    ud = Path(ud)
    d = json.loads(Path(data).read_text()) if data else hent_samlet()
    if len(d["v"]) < MINDST:
        sys.exit(f"STOP: kun {len(d['v'])} virksomheder i data. Hjemmesiden bliver ikke ændret.")
    brancher = {b[0]: b[1] for b in hent("brancher.json")}
    brancher["alle"] = "Andre brancher"
    alle = [dict(zip(d["felter"], v)) for v in d["v"]]
    if len(alle) > MAKS:
        print(f"{len(alle) - MAKS} virksomheder får ikke en side, fordi der ikke er plads.")
        alle = sorted(alle, key=lambda r: (-r["ansatte"], -(r["resultat"] or 0), r["cvr"]))[:MAKS]
    shutil.rmtree(ud, ignore_errors=True)
    for m in ("virksomhed", "liste", "kommune"):
        (ud / m).mkdir(parents=True)
    for f in FASTE:
        shutil.copy(f, ud / f)
    # Vejen ind for Google: et link i bunden af forsiden
    s = (ud / "index.html").read_text()
    a = '<a href="persondata.html">Persondata</a>'
    assert s.count(a) == 1
    (ud / "index.html").write_text(s.replace(a, '<a href="/virksomheder">Alle områder</a> · ' + a))
    (ud / "side.css").write_text(CSS)

    grupper, kommuner = defaultdict(list), defaultdict(set)
    for r in alle:
        r["soli"] = 100 * r["egenkapital"] / r["balance"] if r["balance"] and r["balance"] > 0 else None
        if r["k"]:
            grupper[r["k"], r["b"]].append(r)
    samlet = defaultdict(list)
    for (k, b), x in grupper.items():
        samlet[k, b] += x
        if b in BYG:
            samlet[k, "byggeri"] += x
    adresser = []

    def skriv(sti, tekst, aendret=None):
        (ud / (sti[1:] + ".html")).write_text(tekst)
        adresser.append((sti, aendret))

    listenavn = {**brancher, **LISTENAVN}
    for (k, b), x in samlet.items():
        x.sort(key=lambda r: (-r["resultat"], r["cvr"]))
        if len(x) >= 3:
            kommuner[k].add(b)
            navn, sted = listenavn[b], pynt(k[2:])
            sti = f"/liste/{b}-{adresse(k[2:])}"
            top = x[:100]
            li = "".join(f'<li><span>{i}. <a href="/virksomhed/{r["cvr"]}">{e(r["navn"])}</a></span><span>{kr(r["resultat"])}</span></li>' for i, r in enumerate(top, 1))
            krop = f"""<nav><a href="/virksomheder">Danmark</a> › <a href="/kommune/{adresse(k[2:])}">{e(sted)}</a></nav><h1>{e(navn)} i {e(sted)}</h1>
<p>{'De 100 med det største resultat ud af ' + tal(len(x)) if len(x) > 100 else 'Her er ' + tal(len(x))} virksomheder med ansatte og regnskab hos os. De er sorteret efter årets resultat.</p><div class="boks"><ol class="l">{li}</ol></div>"""
            skriv(sti, side(sti, f"{navn} i {sted}: de største på årets resultat", f"Se {tal(len(top))} virksomheder i {sted}: {navn.lower() if b != 'it' else navn}. Sorteret efter årets resultat, med regnskab og nøgletal.", krop))
    for k, bs in sorted(kommuner.items()):
        sted, sti = pynt(k[2:]), f"/kommune/{adresse(k[2:])}"
        li = "".join(f'<li><a href="/liste/{b}-{adresse(k[2:])}">{e(listenavn[b])}</a> ({tal(len(samlet[k, b]))})</li>' for b in sorted(bs, key=lambda b: (b == "alle", listenavn[b])))
        skriv(sti, side(sti, f"Virksomheder i {sted}: regnskaber og toplister", f"Find virksomheder i {sted} efter branche, og se deres regnskaber. Gratis.",
                        f'<nav><a href="/virksomheder">Danmark</a></nav><h1>Virksomheder i {e(sted)}</h1><p>Vælg en branche.</p><ul class="g">{li}</ul>'))
    li = "".join(f'<li><a href="/kommune/{adresse(k[2:])}">{e(pynt(k[2:]))}</a></li>' for k in sorted(kommuner, key=lambda k: adresse(k[2:])))
    skriv("/virksomheder", side("/virksomheder", "Danske virksomheder efter kommune | Regnskabskompasset", "Vælg en kommune, og se virksomhedernes regnskaber og placering. Gratis.",
                                f'<h1>Danske virksomheder</h1><p>Vælg en kommune.</p><ul class="g">{li}</ul>'))
    for x in grupper.values():
        x.sort(key=lambda r: (-r["resultat"], r["cvr"]))
        for i, r in enumerate(x):
            r["i"] = i
    for r in alle:
        g = grupper[r["k"], r["b"]] if r["k"] else []
        naboer, har = [], False
        if len(g) > 1:
            i = r["i"]
            fra = max(0, min(i - 3, len(g) - 7))
            naboer = [x for x in g[fra:fra + 7] if x is not r]
            har = r["b"] in kommuner[r["k"]]
        skriv(*firma(r, brancher, naboer, har), r.get("offentliggjort"))
    (ud / "404.html").write_text(side("/404", "Siden findes ikke | Regnskabskompasset", "Siden findes ikke.",
        '<h1>Siden findes ikke</h1><p>Virksomheden kan være lukket, eller den har ingen ansatte eller intet nyt regnskab hos os.</p><a class="k" id="k" href="/#soeg">Søg efter en virksomhed</a>'
        # Alle aktive selskaber findes i søgningen, også dem uden egen side. Så adressen fører stadig til det rette selskab
        '<script>{const c=/^\\/virksomhed\\/(\\d{8})(\\.html)?\\/?$/.exec(location.pathname);if(c)location.replace("/#"+c[1])}</script>', '<meta name="robots" content="noindex">'))
    # Google læser højst 50.000 adresser pr. fil
    dele = [[("/", None)] + adresser[:44_999]] + [adresser[i:i + 45_000] for i in range(44_999, len(adresser), 45_000)]
    ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
    for i, x in enumerate(dele, 1):
        (ud / f"sitemap-{i}.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset {ns}>\n' + "".join(f"<url><loc>{URL}{s}</loc>{f'<lastmod>{d}</lastmod>' if d else ''}</url>\n" for s, d in x) + "</urlset>\n")
    (ud / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex {ns}>\n' + "".join(
        f"<sitemap><loc>{URL}/sitemap-{i}.xml</loc></sitemap>\n" for i in range(1, len(dele) + 1)) + "</sitemapindex>\n")
    mb = sum(f.stat().st_size for f in ud.rglob("*.*") if f.is_file()) / 1e6
    if mb > 950:
        sys.exit(f"STOP: siderne fylder {mb:.0f} MB. GitHub Pages har plads til 1.000.")
    print(f"{len(alle)} virksomheder, {len(adresser)} sider, {len(dele)} sitemaps, {mb:.0f} MB")


if __name__ == "__main__":
    main(*sys.argv[1:])
