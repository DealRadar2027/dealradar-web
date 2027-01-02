"""
Bygger hjemmesiden med en almindelig side til hver virksomhed, så Google kan læse den.

  python3 byg_sider.py _site [data.json]

Data er de åbne tal, som "dealradar" lægger i Supabase Storage hver nat (sider.json).
Sider:  /virksomhed/<cvr>   /liste/<branche>-<kommune>   /kommune/<kommune>   /region/<region>   /branche/<branche>   /virksomheder   /ordbog/<ord>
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
from datetime import date, timedelta
from pathlib import Path
from statistics import median

import ordbog

sys.modules.setdefault("byg_sider", sys.modules[__name__])   # medie bruger de samme funktioner som her
import medie
import pulsen as historier
import redaktion
import skole

BASE = "https://dczaokqolbcdsktqnjzk.supabase.co/storage/v1/object/public/toplister/"
URL = "https://regnskabskompasset.dk"
MINDST = 20_000   # færre virksomheder end det er en fejl, og så bliver den gamle side liggende
PLADS_MB = 900    # GitHub Pages har plads til 1.000 MB. Er der flere virksomheder end det, får dem med flest ansatte en side
HOEJST_DAGE = 550 # lister bruger højst så gamle regnskaber, som resten af siden. Virksomhedens egen side bliver, selv om regnskabet er ældre
GAMMEL_DAGE = 1095   # et regnskab, der er ældre end tre år, siger for lidt om virksomheden i dag til, at Google skal vise siden
TYPNOTE = "Typisk er medianen. Kun selskaber med ansatte og nyere regnskaber, med et regnskabsår på cirka 12 måneder, og kun hvor der er mindst 20. Regnskaber efter de internationale regler (IFRS) er ikke med, fordi de ofte gælder en hel koncern."
KORT_LISTE = 5    # kortere lister er til at bladre i, men ikke noget, Google skal vise
MINDST_TAL = 20   # typiske tal kræver mindst så mange selskaber
FASTE = ["CNAME", "t.js", "index.html", "persondata.html", "vilkaar.html", "signatur.html", "kort.json", "postnr.json", "kompas.png", "ikon.png", "robots.txt", "inter.woff2", "inter-licens.txt"]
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


# Logoet ligger i én fil. Stod det i hver side, ville det fylde over 80 MB i alt
LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g fill="none" stroke="#D8C3A0" stroke-linecap="round"><circle cx="24" cy="24" r="19.5" stroke-width="3"/></g><path d="M36.5 11.5 28 28 20 20Z" fill="#fff"/><path d="M11.5 36.5 20 20 28 28Z" fill="#D8C3A0"/><circle cx="24" cy="24" r="2.4" fill="#101F35"/></svg>'
CSS = """:root{color-scheme:light;--bg:#F7F7F5;--panel:#fff;--ink:#101F35;--muted:#586577;--line:#E0DDD5;--link:#765A2F}
@font-face{font-family:Inter;src:url(/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif}
header{background:#101F35}.w{max-width:820px;margin:0 auto;padding:0 20px}header a{display:inline-flex;align-items:center;gap:10px;min-height:64px;color:#fff;font-size:21px;font-weight:700;text-decoration:none}header img{width:32px;height:32px;flex:none}header i{font-size:0}header i::before{content:"";display:inline-block;width:14.9px;height:17.4px;margin-bottom:-2.9px;background:no-repeat url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2035%2041%22%3E%3Cpath%20d=%22M3.5%2036V3.5H16a8.4%208.4%200%200%201%200%2016.8H3.5%22%20fill=%22none%22%20stroke=%22%23fff%22%20stroke-width=%227%22/%3E%3Cpath%20d=%22M10%2018%2023%2019.5%2027.5%2027.5%2018.5%2030Z%22%20fill=%22%23fff%22/%3E%3Cpath%20d=%22M27.8%2027.3%2034%2040%2018.3%2030.2Z%22%20fill=%22%23D8C3A0%22/%3E%3C/svg%3E")}
main.w{padding-block:20px 40px}h1{font-size:clamp(24px,6vw,36px);line-height:1.15;margin:8px 0;overflow-wrap:anywhere}h2{font-size:20px;margin:28px 0 10px}
a{color:var(--link)}nav,.m{color:var(--muted);font-size:14px}.boks{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 18px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 0;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child>*{border:0}th{font-weight:400;color:var(--muted);padding-right:14px}td{text-align:right;font-weight:600;overflow-wrap:break-word}
ul,ol{margin:10px 0;padding-left:20px}li{padding:5px 0}.l li{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);padding:10px 0}.l{list-style:none;padding:0}.l li:last-child{border:0}.l span:last-child{text-align:right;flex:none;max-width:48%}
.k{display:inline-block;background:#D8C3A0;border:1px solid #A98349;color:#101F35;padding:13px 22px;border-radius:10px;font-weight:600;text-decoration:none;margin:18px 0 4px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:2px 18px;list-style:none;padding:0}
.br{overflow-x:auto}.tb tr:first-child th{font-size:13px;vertical-align:bottom}.tb tr:first-child th:not(:first-child){text-align:right;padding-right:0}.tb td,.tb th{padding-left:12px}.tb td:first-child,.tb th:first-child{padding-left:0}.tb td{white-space:nowrap}h3{font-size:17px;margin:18px 0 4px}details{border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:0 16px}summary{cursor:pointer;padding:12px 0;font-weight:600;color:var(--link)}.an{list-style:none;padding:0}.an li{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin:10px 0}
@media(max-width:640px){.st tr:first-child{display:none}.st tr{display:block;border-bottom:1px solid var(--line);padding:10px 0}.st tr:last-child{border:0}.st th,.st td{display:flex;justify-content:space-between;gap:12px;border:0;padding:3px 0!important}.st th{color:var(--ink);font-weight:600}.st td::before{content:attr(data-l);font-weight:400;color:var(--muted)}}
.kurve{width:100%;height:auto}.kurve line{stroke:var(--line)}.kurve text{font-size:12px;fill:var(--muted)}.kurve polyline{fill:none;stroke-width:2.5;stroke-linejoin:round}.l1{stroke:#101F35}.l2{stroke:#A98349;stroke-dasharray:5 3}.kn,.kl{display:inline-block;width:18px;border-top:3px solid #101F35;vertical-align:middle}.kl{border-top:3px dashed #A98349;margin-left:10px}
@media(max-width:640px){.kurve text{font-size:20px}}
.sj p{display:grid;grid-template-columns:minmax(0,30%) 1fr 74px;gap:12px;align-items:center;margin:9px 0;font-size:15px}.sj svg{display:block;width:100%;height:16px;background:var(--line);border-radius:0 4px 4px 0}.sj rect{fill:#A98349}.sj span:last-child{text-align:right;font-weight:600;white-space:nowrap}@media(max-width:640px){.sj p{grid-template-columns:1fr auto;gap:2px 10px}.sj svg{grid-column:1/3;grid-row:2}}
.rb{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 10px;font-size:13px;color:var(--muted)}footer{border-top:1px solid var(--line);color:var(--muted);font-size:14px;padding:18px 0 40px}
"""


TAELLER = "https://dczaokqolbcdsktqnjzk.supabase.co"   # t.js tæller sidevisninger dér


def regler(krop):
    """Siderne deler browserens lager med hovedsiden. Derfor må kun de scripts, vi selv har skrevet, køre her (CSP)."""
    s = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in re.findall(r"<script>(.*?)</script>", krop, re.S))
    # default-src 'none' stopper alt, der ikke er nævnt, også scripts. Linjen står på alle sider, så den er kort
    return f"""<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self'{s and ' ' + s};connect-src {TAELLER};style-src 'self';img-src 'self' data:;font-src 'self';base-uri 'none';form-action 'none'">"""


SLUT = re.compile(r"</(?:td|th|tr|li)>\s*(?=<(?:th|td|tr|li|/tr|/table|/ul|/ol)\b)")   # må udelades i HTML. Det sparer 45 MB i alt


GAASE = re.compile(r' ([a-z:-]+)="([^\s"\'=<>`]+)"')   # anførselstegn om et enkelt ord må udelades i HTML. Det sparer 30 MB i alt


def side(sti, titel, tekst, krop, ekstra="", billede="deling/firma.png"):
    dele = re.split(r"(<script.*?</script>)", hel_side(sti, titel, tekst, krop, ekstra, billede), flags=re.S)
    return "".join(x if i % 2 else GAASE.sub(r" \1=\2", x) for i, x in enumerate(dele))


def hel_side(sti, titel, tekst, krop, ekstra, billede):
    if not (Path(__file__).resolve().parent / billede).exists():   # et nyt område har ikke sit eget billede endnu
        billede = "deling/danmark.png"
    return f"""<!DOCTYPE html>
<html lang="da"><head><meta charset="utf-8">{regler(krop)}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titel)}</title><meta name="description" content="{e(tekst)}"><link rel="canonical" href="{URL}{sti}">
<meta property="og:image" content="{URL}/{billede}">{STORT_BILLEDE if billede != "deling/firma.png" else ""}
<link rel="icon" href="/kompas.png"><link rel="stylesheet" href="/side.css"><script src="/t.js" defer></script>{ekstra}</head><body>
<header><div class="w"><a href="/"><img src="/logo.svg" alt="" width="32" height="32"><span><i>R</i>egnskabskompasset</span></a></div></header>
<main class="w">{SLUT.sub("", krop)}</main>
<footer><div class="w">Data fra CVR og offentliggjorte regnskaber · <a href="/virksomheder">Alle områder</a> · <a href="/ordbog">Regnskabsordbog</a> · <a href="/erhvervspulsen">Erhvervspulsen</a> · <a href="/vilkaar.html">Vilkår</a> · <a href="/persondata.html">Persondata</a><br>Indeholder data, som benyttes i henhold til vilkår for brug af danske offentlige data. Vi er ikke en del af Erhvervsstyrelsen.</div></footer>
</body></html>
"""


STORT_BILLEDE = '<meta name="twitter:card" content="summary_large_image">'   # ikke på virksomhederne. Det ville fylde 10 MB
IKKE_GOOGLE = '<meta name="robots" content="noindex,follow">'


def krumme(*led):
    """Vejen ned til siden, som Google kan vise i søgningen. led: (navn, adresse)"""
    x = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i, "name": n, **({"item": URL + s} if i < len(led) else {})} for i, (n, s) in enumerate(led, 1)]}   # den sidste er siden selv
    return ldjson(x)


def ldjson(x):
    return '<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + "</script>"


def ordlink(navn, slug):
    return f'<a href="/ordbog/{slug}">{navn}</a>'


def sammenlign(r, frisk):
    """Kan årets resultat stå ved siden af andres? Nyere regnskab og et regnskabsår på cirka 12 måneder. skaevt: 1 = året er kortere eller længere, 2 = kun året før"""
    return r["periode_slut"] >= frisk and r.get("skaevt") != 1


def ude_nu():
    """CVR-numre på de virksomheder, der har en side på hjemmesiden lige nu. De må ikke miste den, når pladsen er trang."""
    try:
        laes = lambda u: urllib.request.urlopen(u, timeout=60).read().decode()
        return {int(c) for f in re.findall(r"<loc>([^<]*virksomheder[^<]*)", laes(URL + "/sitemap.xml")) for c in re.findall(r"/virksomhed/(\d+)<", laes(f))}
    except OSError as x:
        sys.exit(f"STOP: Der er ikke plads til alle, og listen over de sider, der er ude nu, kan ikke læses ({type(x).__name__}). Den gamle hjemmeside bliver liggende.")


def google_maa(r, idag):
    """Skal Google vise virksomhedens side? Siden findes altid, og alle links virker. Reglerne står i KVALITET.md"""
    if r["periode_slut"] < (idag - timedelta(days=GAMMEL_DAGE)).isoformat():
        return False
    return bool(r["resultat"] or r["egenkapital"] or r["brutto"])   # kun nuller giver ikke læseren noget


def typisk(alle, frisk):
    """Det typiske selskab i hver af CVR's egne brancher: (antal, årets resultat, soliditetsgrad). Uden koncerner og gamle regnskaber"""
    g = defaultdict(list)
    for r in alle:
        if sammenlign(r, frisk) and r["klasse"] != "IFRS":
            g[r["branche"]].append(r)
    ud = {}
    for b, x in g.items():
        sol = [r["soli"] for r in x if r["soli"] is not None and not kundernes(r)]
        if len(x) >= MINDST_TAL:
            ud[b] = len(x), median(r["resultat"] for r in x), median(sol) if len(sol) >= MINDST_TAL else None
    return ud


def kundernes(r):
    """Banker, forsikring og pension: det meste af værdierne er kundernes penge, så soliditet og omsætning siger noget andet end hos andre."""
    return r["b"] == "banker" or bool(r.get("kunder"))


def fakta_om(x, frisk):
    """Tal om et område eller en branche. x: alle virksomheder med side. Kun nyere regnskaber, og ingen koncerner i de typiske tal, for så tæller de samme penge to gange."""
    nye = [r for r in x if r["periode_slut"] >= frisk]
    egne = [r for r in nye if sammenlign(r, frisk) and r["klasse"] != "IFRS"]
    if len(egne) < MINDST_TAL:
        return ""
    sol = [r["soli"] for r in egne if r["soli"] is not None and not kundernes(r)]
    over = 100 * sum(r["resultat"] > 0 for r in egne) / len(egne)
    rk = [("Virksomheder med ansatte og regnskab hos os", tal(len(nye))), ("Har overskud", tal(over) + " %"), ("Typisk årsresultat", kr(median(r["resultat"] for r in egne)))]
    if len(sol) >= MINDST_TAL:
        rk.append(("Typisk soliditetsgrad", tal(median(sol), 1) + " %"))
    return '<h2>Det typiske</h2><div class="boks"><table>' + "".join(f'<tr><th>{a}</th><td>{b.replace(" ", "&nbsp;")}</td></tr>' for a, b in rk) + f"""</table></div>
<p class="m">Typisk betyder {ordlink("medianen", "median")}: Halvdelen ligger over, og halvdelen ligger under. Regnskaberne sluttede tidligst {dato(frisk)}. Regnskaber efter de internationale regler (IFRS) er ikke med i de typiske tal, fordi de ofte gælder en hel koncern. Regnskabsår, der ikke er på cirka 12 måneder, er heller ikke med.{" Holdingselskaber med ansatte er talt med." if any("holdingselskab" in (r.get("branche") or "").lower() for r in egne) else ""}</p>"""


def top10(fil, omraade, sider):
    """De ti øverste fra den samme kontrollerede liste som på hovedsiden.
    Kun dem med egen side: personligt ejede virksomheder hedder ofte det samme som ejeren, og personnavne skal ikke på Google"""
    t = [x for x in ((fil or {}).get("o", {}).get(omraade, {}).get("res") or {"t": []})["t"] if fil["s"][x[0]][0] in sider][:10]
    if len(t) < 5:
        return ""
    li, kon = "", False
    for i, (nr, v, *_) in enumerate(t, 1):
        s = fil["s"][nr]
        k = len(s) > 4 and s[4]
        kon |= bool(k)
        navn = f'<a href="/virksomhed/{s[0]}">{e(s[1])}</a>'
        li += f'<li><span>{i}. {navn}{" *" if k else ""}</span><span>{kr(v)}</span></li>'
    return f'<h2>{"Top 10" if len(t) == 10 else f"De {len(t)} øverste"}: Årets resultat</h2><div class="boks"><ol class="l">{li}</ol></div><p class="m">Kun virksomheder med ansatte og et regnskab, der er højst {HOEJST_DAGE} dage gammelt. Holdingselskaber er kun med, når de selv har mindst 50 ansatte.{" * Tallet dækker hele koncernen." if kon else ""}</p>'


def pulsen(puls, omraade):
    x = (puls or {}).get("o", {}).get(omraade)
    if not x or len(x["nye"]) < 13:
        return ""
    nye, luk = sum(x["nye"][-13:-1]), sum(x["luk"][-13:-1])
    md = lambda m: "januar februar marts april maj juni juli august september oktober november december".split()[int(m[5:]) - 1] + " " + m[:4]
    return f'<h2>Nye og lukkede</h2><div class="boks"><table><tr><th>Nye virksomheder</th><td>{tal(nye)}</td></tr><tr><th>Lukkede virksomheder</th><td>{tal(luk)}</td></tr></table></div><p class="m">Fra {md(puls["mdr"][-13])} til {md(puls["mdr"][-2])}. Alle virksomhedsformer er talt med. Kilde: CVR.</p>'


def ordbogen(skriv, art={}, mere={}):
    """mere: {ord: (titel, beskrivelse, html)} er et ekstra afsnit med rigtige tal"""
    li = "".join(f'<li><a href="/ordbog/{o[0]}">{e(o[1])}</a></li>' for o in sorted(ordbog.ORD, key=lambda o: adresse(o[1])))
    saet = {"@context": "https://schema.org", "@type": "DefinedTermSet", "@id": URL + "/ordbog", "name": "Regnskabsordbog", "inLanguage": "da", "hasDefinedTerm": [{"@type": "DefinedTerm", "name": o[1], "url": f"{URL}/ordbog/{o[0]}"} for o in ordbog.ORD]}
    skriv("/ordbog", side("/ordbog", "Regnskabsordbog: ord i et regnskab forklaret enkelt", f"{len(ordbog.ORD)} ord fra regnskaber, forklaret på almindeligt dansk med regnestykke og eksempel. Gratis.",
                          f'<h1>Regnskabsordbog</h1><p>Ord fra regnskaber, forklaret på almindeligt dansk. Hvert ord har et eksempel med opdigtede tal.</p><p><a href="/skole">Øv dig med opgaver i Regnskabsskolen</a></p><ul class="g">{li}</ul>', ldjson(saet), "deling/ordbog.png"))
    for slug, navn, kort, regn, eks, ikke, andre in ordbog.ORD:
        sti = "/ordbog/" + slug
        krop = f'<nav><a href="/ordbog">Regnskabsordbog</a></nav><h1>Hvad er {e(ordbog.spoerg(slug, navn))}?</h1><p>{e(kort)}{" " + ordbog.OGSAA[slug] if slug in ordbog.OGSAA else ""}</p>' + (f'<h2>Sådan regner man</h2><div class="boks"><p><b>{e(regn)}</b></p></div>' if regn else "") \
            + f'<h2>Eksempel</h2><p>{e(eks)}</p><h2>Vær opmærksom på</h2><p>{e(ikke)}</p>{mere[slug][2] if slug in mere else ""}<h2>Læs også</h2><ul>' + "".join(f"<li>{ordlink(e(ordbog.NAVN[a]), a)}</li>" for a in andre) + "</ul>" + historier.om_ord(art, slug) \
            + '<p><a class="k" href="/#soeg">Find en virksomhed, og se tallet</a></p><p class="m">Tallene i eksemplet er opdigtede. Teksten er en forklaring og ikke rådgivning.</p>'
        ld = {"@context": "https://schema.org", "@type": "DefinedTerm", "name": navn, "description": kort, "url": URL + sti, "inDefinedTermSet": URL + "/ordbog"}
        skriv(sti, side(sti, mere[slug][0] if slug in mere else f"Hvad er {ordbog.spoerg(slug, navn)}? Forklaring og eksempel", mere[slug][1] if slug in mere else kort if len(kort) < 156 else kort[:kort.rfind(". ", 0, 156) + 1] or kort[:152] + "…", krop, ldjson(ld) + krumme(("Regnskabsordbog", "/ordbog"), (navn, sti)), f"deling/ordbog-{slug}.png"))


def kort_fortalt(r):
    nu, foer, u = r["resultat"], r["resultat_forrige"], []
    ord_ = lambda v: "underskud" if v < 0 else "overskud"
    t = "Virksomheden gik i nul." if nu == 0 else f"Virksomheden fik et {ord_(nu)} på {kr(abs(nu))} efter skat."
    if r.get("skaevt") == 1:
        t += " Regnskabsåret er ikke på 12 måneder, så tallet kan ikke sammenlignes direkte med andre år."
    elif r.get("skaevt"):
        t += " Året før var ikke på 12 måneder, så de to år kan ikke sammenlignes direkte."
    elif foer is not None and foer > 0 and nu > 0:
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
                 else f"{tal(s)} % af værdierne er virksomhedens egne. " + ("Resten er mest kundernes penge og lån. Sådan er det hos banker." if r["b"] == "banker" else "Resten er mest penge, der er sat af til kunderne. Sådan er det hos forsikring og pension." if kundernes(r) else "Resten er lån og anden gæld."))
    n = r["ansatte"]
    if n is not None:
        u.append(f"Selve selskabet har {tal(n)} ansat{'' if n == 1 else 'te'}. Datterselskaber er ikke talt med." if r["klasse"] == "IFRS"
                 else f"Den har {tal(n)} ansat{'' if n == 1 else 'te'}.")
    return u


OPSLAG = {"Egenkapital": "egenkapital", "Soliditetsgrad": "soliditetsgrad", "Bruttofortjeneste": "bruttofortjeneste"}


def firma(r, brancher, naboer, har_liste, typ=None, google=True):
    sti, by, aar = f"/virksomhed/{r['cvr']}", r["bynavn"] or "", r["periode_slut"][:4]
    kommune = pynt(r["k"][2:]) if r["k"] else None
    branche = brancher[r["b"]]
    raekker = [("Årets resultat", kr(r["resultat"])), ("Resultat året før", kr(r["resultat_forrige"])), ("Egenkapital", kr(r["egenkapital"])),
               ("Balance", kr(r["balance"])), ("Soliditetsgrad", "Ikke oplyst" if r["soli"] is None else tal(r["soli"], 1) + " %"),
               *([] if kundernes(r) else [("Bruttofortjeneste", kr(r["brutto"])), ("Omsætning", kr(r["omsaetning"]))])]
    noter = []
    if r["klasse"] == "IFRS":
        # IFRS er kun et regelsæt. Først når filen selv viser en koncern, siger vi det
        noter.append("Koncernregnskab: Tallene dækker virksomheden og alle dens datterselskaber." if r.get("koncern") == 1
                     else "Regnskabet følger de internationale regnskabsregler (IFRS). " + ("Filen viser ikke tydeligt, om tallene er for hele koncernen. Se årsrapporten." if r.get("koncern") == 0 else "Tallene er ofte for en hel koncern. Se årsrapporten."))
    if r["valuta"] and r["valuta"] != "DKK":
        noter.append(f"Beløbene er omregnet fra {e(r['valuta'])} og er cirkatal.")
    hvor = lambda o: "hele landet" if o == "dk" else REGION[o] if o in REGION else f"{pynt(o[2:])} Kommune"
    sort = lambda p: (p[1] != "res", 0 if p[0].startswith("k-") else 1 if p[0].startswith("r-") else 2)
    hvad = "alle brancher" if r["b"] == "alle" else branche.lower() if branche[:2] != "IT" and branche != "VVS" else branche
    plads = "".join(f"<li>Nr. <b>{tal(n)}</b> af {tal(af)} i {e(hvor(o))}, målt på {'årets resultat' if m == 'res' else 'egenkapital'}</li>"
                    for o, m, n, af in sorted(r["plads"], key=sort))
    liste = f"/liste/{r['b']}-{adresse(r['k'][2:])}" if har_liste else None
    vej = '<a href="/virksomheder">Danmark</a>' + (f' › <a href="/kommune/{adresse(r["k"][2:])}">{e(kommune)}</a>' if r["k"] and r.get("kside", True) else "") \
        + (f' › <a href="{liste}">{e(branche)}</a>' if liste else "")
    fakta = [("CVR-nummer", r["cvr"]), ("Selskabsform", r["form"] or "Ikke oplyst"), ("Branche", r["branche"] or "Ikke oplyst"),
             ("By", " ".join(x for x in (r["postnr"], by) if x) or "Ikke oplyst"), ("Startet", dato(r["startdato"])), ("Ansatte i selve selskabet" if r["klasse"] == "IFRS" else "Ansatte", "Ikke oplyst" if r["ansatte"] is None else tal(r["ansatte"]))]
    tabel = lambda x: '<div class="boks"><table>' + "".join(f'<tr><th>{ordlink(a, OPSLAG[a]) if a in OPSLAG else e(a)}</th><td>{e(b)}</td></tr>' for a, b in x) + "</table></div>"
    fortalt = kort_fortalt(r)
    krop = f"""<nav>{vej}</nav><h1>{e(r['navn'])}</h1>
<p class="m">{e(r['branche'] or '')}{' · ' + e(by) if by else ''}{' · <span class="rb">Reklamebeskyttet</span>' if r['reklamebeskyttet'] else ''}</p>
<h2>Kort fortalt</h2><div class="boks"><ul>{''.join(f'<li>{e(x)}</li>' for x in fortalt)}</ul></div>
<a class="k" href="/#{r['cvr']}">Se årsrapporter, udvikling og ejere</a>
<h2>Regnskab {e(aar)}</h2><p class="m">Regnskabsåret sluttede {dato(r['periode_slut'])}.{' Offentliggjort ' + dato(r['offentliggjort']) + '.' if r.get('offentliggjort') else ''} {' '.join(noter)}</p>{tabel(raekker)}"""
    t = (typ or {}).get(r["branche"])
    if t and r["klasse"] != "IFRS" and r.get("skaevt") != 1:
        krop += f'<h2>Det typiske i branchen</h2><p class="m">{e(r["branche"])}: {ordlink("medianen", "median")} af {tal(t[0])} selskaber med ansatte.</p>' + tabel([("Årets resultat", kr(t[1]))] + ([("Soliditetsgrad", tal(t[2], 1) + " %")] if t[2] is not None else []))
    if plads:
        krop += f'<h2>Placering</h2><p class="m">Blandt {e(hvad)}. Kun virksomheder med ansatte og med overskud eller positiv egenkapital er talt med.</p><div class="boks"><ul>{plads}</ul></div>'
    if r.get("omtale"):
        krop += '<h2>Med i Erhvervspulsen</h2><ul>' + "".join(f'<li><a href="{s}">{e(n)}</a></li>' for s, n in r["omtale"]) + "</ul>"
    krop += f"<h2>Om virksomheden</h2>{tabel(fakta)}"
    if naboer:
        krop += f'<h2>Andre i {e(kommune)}</h2><div class="boks"><ul class="l">' + "".join(
            f'<li><a href="/virksomhed/{n["cvr"]}">{e(n["navn"])}</a><span>{kr(n["resultat"])}</span></li>' for n in naboer) + "</ul></div>"
        if liste:
            krop += f'<p><a href="{liste}">Se {e(hvad if r["b"] != "alle" else "flere")} i {e(kommune)}</a></p>'
    krop += '<p class="m">Tallene kommer fra virksomhedens eget offentliggjorte regnskab. De er ikke en kreditvurdering.</p>'
    led = [("Danmark", "/virksomheder")] + ([(kommune, "/kommune/" + adresse(r["k"][2:]))] if r["k"] and r.get("kside", True) else []) + ([(branche, liste)] if liste else [])
    ekstra = krumme(*led, (r["navn"], sti)) + ("" if google else IKKE_GOOGLE)
    beskriv = f"{r['navn']}{' i ' + by if by else ''}: {fortalt[0]} Se egenkapital, nøgletal og placering."
    return sti, side(sti, f"{r['navn']}: regnskab {aar} | CVR {r['cvr']}", beskriv, krop, ekstra)


def kontrol(ud):
    """Læser alle færdige sider igennem. Er der en fejl, stopper byggeriet, og den gamle hjemmeside bliver liggende."""
    ud, slags, titler, fejl = Path(ud), defaultdict(lambda: [0, 0, 0]), {}, []
    kort = {m for f in ud.glob("sitemap-*.xml") for m in re.findall(r"<loc>" + re.escape(URL) + r"([^<]+)</loc>", f.read_text())}
    billeder = set()
    findes = {"/" + str(f.relative_to(ud))[:-5] for f in ud.rglob("*.html")} | {"/" + str(f.relative_to(ud)) for m in (".", "analyse", "deling") for f in (ud / m).glob("*.*") if f.suffix != ".html" or m == "."} | {"/"}
    for f in ud.rglob("*.html"):
        sti = "/" + str(f.relative_to(ud))[:-5]
        if sti in ("/index", "/persondata", "/vilkaar", "/signatur", "/404"):
            continue
        t, x = f.read_text(), slags[sti.split("/")[1]]
        skjult = "noindex" in t
        x[0] += 1; x[1] += skjult; x[2] += len(t.encode())
        titel = re.search(r"<title>(.*?)</title>", t)
        for ok, hvad in ((t.count("<h1>") == 1, "skal have én overskrift"), (f'rel=canonical href={URL}{sti}>' in t, "canonical passer ikke"), ((sti in kort) != skjult, "sitemap og noindex passer ikke sammen"),
                         (titel and titel[1] and titler.setdefault(titel[1], sti) == sti or skjult, "titlen findes to gange"), (re.search(r'name=description content="[^"]{40,}', t), "beskrivelsen mangler")):
            if not ok:
                fejl.append(f"{sti}: {hvad}")
        billeder.update(re.findall(r"og:image content=" + re.escape(URL) + r"(/[^ >]+)", t))
        fejl += [f"{sti}: linket {l} findes ikke" for l in set(re.findall(r" (?:href|src)=\"?(/[^\s\"#?>]*)", t)) if l not in findes]
    fejl += [f"billedet {x} findes ikke" for x in billeder if x not in findes]
    fejl += [f"{s}: står i sitemap, men findes ikke" for s in kort if s not in findes]
    for f in fejl[:20]:
        print("FEJL", f)
    # Titler kan ramme to selskaber med samme navn, men de har hver sit CVR-nummer
    return fejl, {k: {"sider": a, "google": a - b, "kb": round(c / a / 1000, 1)} for k, (a, b, c) in sorted(slags.items())}


def main(ud, data=None):
    ud = Path(ud)
    d = json.loads(Path(data).read_text()) if data else hent_samlet()
    if len(d["v"]) < MINDST:
        sys.exit(f"STOP: kun {len(d['v'])} virksomheder i data. Hjemmesiden bliver ikke ændret.")
    brancher = {b[0]: b[1] for b in hent("brancher.json")}
    brancher["alle"] = "Andre brancher"
    alle = [dict(zip(d["felter"], v)) for v in d["v"]]
    for r in alle:
        r["soli"] = 100 * r["egenkapital"] / r["balance"] if r["balance"] and r["balance"] > 0 else None
    proeve = alle[::max(1, len(alle) // 400)]
    pr_side = sum(len(firma(r, brancher, proeve[:6] if r["k"] else [], bool(r["k"]))[1].encode()) for r in proeve) / len(proeve) + 90   # 90 er linjen i sitemap
    maks = int(PLADS_MB * 1e6 / pr_side)
    if len(alle) > maks:
        print(f"{len(alle) - maks} virksomheder får ikke en side, fordi der ikke er plads.")
        ude = ude_nu()   # en adresse, der er ude, går forud for en ny. Ellers giver den 404 hos Google
        alle = sorted(alle, key=lambda r: (int(r["cvr"]) not in ude, -(r["ansatte"] or 0), -(r["resultat"] or 0), r["cvr"]))[:maks]
    med_side, sider = {r["cvr"] for r in alle}, alle
    alle = [r for r in sider if (r["ansatte"] or 0) >= 1]   # dem uden ansatte beholder deres side, men er ikke med i lister og typiske tal
    frisk = (date.today() - timedelta(days=HOEJST_DAGE)).isoformat()
    puls, toplister = hent("puls.json"), {b: hent(b + ".json") for b in brancher}
    try:
        frem = hent("fremgang.json")
    except (OSError, ValueError):   # et ekstra afsnit må aldrig stoppe bygningen
        frem = None
        print("Uden fremgang.json. Afsnittet om fremgang er ikke med denne gang.")
    shutil.rmtree(ud, ignore_errors=True)
    for m in ("virksomhed", "liste", "kommune", "region", "branche", "ordbog", "analyse", "skole", "erhvervspulsen"):
        (ud / m).mkdir(parents=True)
    for f in FASTE:
        shutil.copy(f, ud / f)
    shutil.copytree("deling", ud / "deling")
    # Vejen ind for Google: et link i bunden af forsiden
    s = (ud / "index.html").read_text()
    a = '<a href="persondata.html">Persondata</a>'
    assert s.count(a) == 1
    (ud / "index.html").write_text(s.replace(a, '<a href="/virksomheder">Alle områder</a> · <a href="/erhvervspulsen">Erhvervspulsen</a> · <a href="/skole">Regnskabsskolen</a> · <a href="/ordbog">Regnskabsordbog</a> · <a href="/presse">Presse</a> · ' + a))
    (ud / "side.css").write_text(CSS)
    (ud / "logo.svg").write_text(LOGO)

    grupper, kommuner = defaultdict(list), defaultdict(set)
    for r in alle:
        if r["k"]:
            grupper[r["k"], r["b"]].append(r)
    samlet = defaultdict(list)
    for (k, b), x in grupper.items():
        samlet[k, b] += x
        if b in BYG:
            samlet[k, "byggeri"] += x
    adresser = []

    def skriv(sti, tekst, aendret=None, google=True):
        (ud / (sti[1:] + ".html")).write_text(tekst)
        if google:
            adresser.append((sti, aendret))

    art, firmaer = historier.hent(), {str(r["cvr"]): r["navn"] for r in sider}
    omtale = historier.omtale(art)
    skole.byg(skriv, art)
    historier.artikler(skriv, art, firmaer, {str(r["cvr"]) for r in sider if r["reklamebeskyttet"]})
    (ud / "ordbog.json").write_text(json.dumps(ordbog.ORD, ensure_ascii=False))   # til ordene på sociale medier, så forklaringerne kun står ét sted

    listenavn = {**brancher, **LISTENAVN}
    for (k, b), x in samlet.items():
        x = [r for r in x if sammenlign(r, frisk)]
        x.sort(key=lambda r: (-r["resultat"], r["cvr"]))
        if len(x) >= 3:
            kommuner[k].add(b)
            navn, sted = listenavn[b], pynt(k[2:])
            sti = f"/liste/{b}-{adresse(k[2:])}"
            top = x[:100]
            vis = len(x) >= KORT_LISTE and b != "alle"   # "Andre brancher" er en blandet restliste. Den er til at bladre i
            li = "".join(f'<li><span>{i}. <a href="/virksomhed/{r["cvr"]}">{e(r["navn"])}</a></span><span>{kr(r["resultat"])}</span></li>' for i, r in enumerate(top, 1))
            krop = f"""<nav><a href="/virksomheder">Danmark</a> › <a href="/kommune/{adresse(k[2:])}">{e(sted)}</a></nav><h1>{e(navn)} i {e(sted)}</h1>
<p>{'De 100 med det største resultat ud af ' + tal(len(x)) if len(x) > 100 else 'Her er ' + tal(len(x))} virksomheder med ansatte og regnskab hos os. De er sorteret efter årets resultat. Regnskabsår, der ikke er på cirka 12 måneder, er ikke med.</p><div class="boks"><ol class="l">{li}</ol></div>"""
            skriv(sti, side(sti, f"{navn} i {sted}: de største på årets resultat", f"{navn} i {sted}: {tal(len(top))} virksomheder sorteret efter årets resultat. Se overskud, egenkapital og regnskab for hver. Gratis.", krop,
                             krumme(("Danmark", "/virksomheder"), (sted, "/kommune/" + adresse(k[2:])), (navn, sti)) + ("" if vis else IKKE_GOOGLE), f"deling/kommune-{adresse(k[2:])}.png"), google=vis)
    for k, bs in sorted(kommuner.items()):
        sted, sti = pynt(k[2:]), f"/kommune/{adresse(k[2:])}"
        li = "".join(f'<li><a href="/liste/{b}-{adresse(k[2:])}">{e(listenavn[b])}</a> ({tal(len(samlet[k, b]))})</li>' for b in sorted(bs, key=lambda b: (b == "alle", listenavn[b])))
        skriv(sti, side(sti, f"Største og nye virksomheder i {sted}: se regnskaber", f"Se de største virksomheder i {sted} efter overskud, det typiske regnskab, nye og lukkede virksomheder og lister efter branche.",
                        f'<nav><a href="/virksomheder">Danmark</a></nav><h1>Virksomheder i {e(sted)}</h1>{top10(toplister["alle"], k, med_side)}{fakta_om([r for b in brancher for r in grupper.get((k, b), [])], frisk)}{medie.fordelt("Brancherne i " + e(sted), TYPNOTE, [(brancher[b], f"/liste/{b}-{adresse(k[2:])}" if b in bs else None, medie.typisk(grupper.get((k, b), []), frisk)) for b in sorted(brancher, key=lambda b: adresse(brancher[b])) if b != "alle"])}{medie.fremgang(frem, k, "i " + sted)}{medie.historik(puls, k) or pulsen(puls, k)}<h2>Vælg en branche</h2><ul class="g">{li}</ul>',
                        krumme(("Danmark", "/virksomheder"), (sted, sti)), f"deling/kommune-{adresse(k[2:])}.png"))
    kommuneliste = lambda ks: '<ul class="g">' + "".join(f'<li><a href="/kommune/{adresse(k[2:])}">{e(pynt(k[2:]))}</a></li>' for k in sorted(ks, key=lambda k: adresse(k[2:]))) + "</ul>"
    region = {r["k"]: r["r"] for r in alle if r["k"]}
    for g, navn in REGION.items():
        sti = "/region/" + g[2:]
        skriv(sti, side(sti, f"Største og nye virksomheder i {navn}: se regnskaber", f"Se de største overskud i {navn}, det typiske regnskab og nye og lukkede virksomheder. Gratis.",
                        f'<nav><a href="/virksomheder">Danmark</a></nav><h1>Virksomheder i {navn}</h1>{top10(toplister["alle"], g, med_side)}{fakta_om([r for r in alle if r["r"] == g], frisk)}{medie.fordelt("Brancherne i " + navn, TYPNOTE, [(brancher[b], "/branche/" + b, medie.typisk([r for r in alle if r["r"] == g and r["b"] == b], frisk)) for b in sorted(brancher, key=lambda b: adresse(brancher[b])) if b != "alle"])}{medie.fremgang(frem, g, "i " + navn)}{medie.historik(puls, g) or pulsen(puls, g)}<h2>Kommuner</h2>{kommuneliste([k for k in kommuner if region.get(k) == g])}',
                        krumme(("Danmark", "/virksomheder"), (navn, sti)), f"deling/region-{g[2:]}.png"))
    for b, navn in brancher.items():
        if b == "alle":
            continue
        dele = BYG | {"byggeri"} if b == "byggeri" else {b}
        sti, x = "/branche/" + b, [r for r in alle if r["b"] in dele]
        steder = sorted((k for k in kommuner if b in kommuner[k]), key=lambda k: adresse(k[2:]))
        skriv(sti, side(sti, f"{navn} i Danmark: de største og deres regnskaber", f"{navn} i Danmark: de største overskud, det typiske regnskab og lister for hver kommune. Gratis.",
                        f'<nav><a href="/virksomheder">Danmark</a></nav><h1>{e(navn)} i Danmark</h1>{top10(toplister[b], "dk", med_side)}{fakta_om(x, frisk)}{medie.fremgang(frem, "t:" + b, "i branchen")}{medie.fordelt("Regionerne", TYPNOTE, [(n, "/region/" + g[2:], medie.typisk([r for r in x if r["r"] == g], frisk)) for g, n in REGION.items()])}<h2>Vælg en kommune</h2><ul class="g">' + "".join(f'<li><a href="/liste/{b}-{adresse(k[2:])}">{e(pynt(k[2:]))}</a></li>' for k in steder) + "</ul>",
                        krumme(("Danmark", "/virksomheder"), (navn, sti)), f"deling/branche-{b}.png"))
    skriv("/virksomheder", side("/virksomheder", "Danske virksomheder: toplister, brancher og kommuner", "Se de største overskud i Danmark, det typiske regnskab, og find din kommune, region eller branche. Gratis.",
                                f'<h1>Danske virksomheder</h1>{top10(toplister["alle"], "dk", med_side)}{fakta_om(alle, frisk)}{medie.fremgang(frem, "dk", "i Danmark")}{pulsen(puls, "dk")}<h2>Regioner</h2><ul class="g">' + "".join(f'<li><a href="/region/{g[2:]}">{n}</a></li>' for g, n in REGION.items())
                                + '</ul><h2>Brancher</h2><ul class="g">' + "".join(f'<li><a href="/branche/{b}">{e(n)}</a></li>' for b, n in brancher.items() if b != "alle") + f"</ul><h2>Kommuner</h2>{kommuneliste(kommuner)}", billede="deling/danmark.png"))
    steder = {f"/region/{g[2:]}" for g in REGION} | {f"/kommune/{adresse(k[2:])}" for k in kommuner} | {f"/ordbog/{o[0]}" for o in ordbog.ORD}
    artikler = redaktion.byg(ud, redaktion.hent(), {str(r["cvr"]) for r in sider if r["reklamebeskyttet"]}, lambda u: u in steder or u.startswith("/virksomhed/") and u[12:] in firmaer, skriv)
    ordbogen(skriv, art, medie.god_soliditet(alle, brancher, frisk))
    analyser = medie.byg(ud, puls, alle, brancher, frisk, d.get("dato") or date.today().isoformat(), skriv, artikler)
    historier.oversigt(skriv, art, analyser, lambda sti: sti.removeprefix("/virksomhed/") in firmaer or (ud / (sti[1:] + ".html")).exists())
    typ, gemt = typisk(alle, frisk), 0
    for x in grupper.values():
        x.sort(key=lambda r: (-r["resultat"], r["cvr"]))
        for i, r in enumerate(x):
            r["i"] = i
    for r in sider:
        g = grupper[r["k"], r["b"]] if r["k"] and "i" in r else []
        naboer, har = [], False
        if len(g) > 1:
            i = r["i"]
            fra = max(0, min(i - 3, len(g) - 7))
            naboer = [x for x in g[fra:fra + 7] if x is not r]
            har = r["b"] in kommuner.get(r["k"], ())
        r["kside"], r["omtale"] = r["k"] in kommuner, omtale.get(str(r["cvr"]))
        vis = google_maa(r, date.today())
        gemt += not vis
        skriv(*firma(r, brancher, naboer, har, typ, vis), r.get("offentliggjort"), vis)
    (ud / "404.html").write_text(side("/404", "Siden findes ikke | Regnskabskompasset", "Siden findes ikke.",
        '<h1>Siden findes ikke</h1><p>Virksomheden kan være lukket, eller den har ingen ansatte eller intet nyt regnskab hos os.</p><a class="k" id="k" href="/#soeg">Søg efter en virksomhed</a>'
        # Alle aktive selskaber findes i søgningen, også dem uden egen side. Så adressen fører stadig til det rette selskab
        '<script>{const c=/^\\/virksomhed\\/(\\d{8})(\\.html)?\\/?$/.exec(location.pathname);if(c)location.replace("/#"+c[1])}</script>', '<meta name="robots" content="noindex">'))
    # Et sitemap for hver slags side, så Google Search Console kan vise, hvor mange af hver der er fundet. Google læser højst 50.000 adresser pr. fil
    slags = {"omraader": [("/", None)], "brancher": [], "ordbog": [], "skole": [], "analyser": [], "lister": [], "virksomheder": []}
    for sti, dag in adresser:
        m = sti.split("/")[1]
        slags[{"virksomhed": "virksomheder", "liste": "lister", "branche": "brancher", "ordbog": "ordbog", "skole": "skole", "analyse": "analyser", "erhvervspulsen": "analyser", "presse": "analyser"}.get(m, "omraader")].append((sti, dag))
    filer = [(navn if len(x) <= 45_000 else f"{navn}-{i // 45_000 + 1}", x[i:i + 45_000]) for navn, x in slags.items() for i in range(0, len(x), 45_000)]
    ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
    for navn, x in filer:
        (ud / f"sitemap-{navn}.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset {ns}>\n' + "".join(f"<url><loc>{URL}{s}</loc>{f'<lastmod>{d}</lastmod>' if d else ''}</url>\n" for s, d in x) + "</urlset>\n")
    (ud / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex {ns}>\n' + "".join(
        f"<sitemap><loc>{URL}/sitemap-{navn}.xml</loc></sitemap>\n" for navn, _ in filer) + "</sitemapindex>\n")
    fejl, rapport = kontrol(ud)
    if fejl:
        sys.exit(f"STOP: {len(fejl)} fejl i siderne. Hjemmesiden bliver ikke ændret.")
    print(json.dumps(rapport, ensure_ascii=False))
    (ud / "sider.json").write_text(json.dumps({"dato": date.today().isoformat(), "slags": rapport}))
    mb = sum(f.stat().st_size for f in ud.rglob("*.*") if f.is_file()) / 1e6
    if mb > 950:
        sys.exit(f"STOP: siderne fylder {mb:.0f} MB. GitHub Pages har plads til 1.000.")
    print(f"{len(sider)} virksomheder, {len(sider) - len(alle)} af dem uden ansatte, {gemt} af dem uden for Google, {len(adresser)} adresser i {len(filer)} sitemaps, {mb:.0f} MB")


if __name__ == "__main__":
    main(*sys.argv[1:])
