"""Bygger Google-siderne af opdigtede tal, uden internet, og tjekker reglerne i KVALITET.md. Kør: python3 -B tests/sider_test.py"""
import json
import re
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import byg_sider as b
import medie as m

F = "cvr navn form branche b postnr bynavn k r startdato reklamebeskyttet ansatte periode_slut resultat resultat_forrige egenkapital balance brutto omsaetning klasse valuta plads offentliggjort skaevt koncern".split()
dag = lambda n: (date.today() - timedelta(days=n)).isoformat()


def v(i, **x):
    r = dict(cvr=str(90000000 + i), navn=f"Prøve {i} ApS", form="Anpartsselskab", branche="Prøvebranche", b="it", postnr="9999", bynavn="Prøveby", k="k-PRØVE-BY", r="r-midtjylland", startdato="2001-02-03",
             reklamebeskyttet=0, ansatte=3, periode_slut=dag(200), resultat=100 + i, resultat_forrige=50, egenkapital=400, balance=1000, brutto=900, omsaetning=None, klasse="B", valuta="DKK", plads=[], offentliggjort=dag(60), skaevt=None, koncern=None) | x
    return [r[f] for f in F]


virk = [v(i) for i in range(30)] + [v(40, periode_slut=dag(1200)), v(41, resultat=0, egenkapital=0, brutto=None), v(42, klasse="IFRS", resultat=9_000_000), v(43, navn='Citat "x=y" & <b> ApS'),
                                   v(44, periode_slut=dag(700)), v(45, skaevt=1, resultat=8_000_000), v(46, skaevt=2), v(47, ansatte=0, resultat=7_000_000), v(48, ansatte=None), v(49, klasse="IFRS", koncern=1)] + [v(50 + i, b="alle", branche="Andet") for i in range(9)] + [v(70 + i, b="banker", branche="Pengeinstitut") for i in range(3)]
mdr = [f"{a}-{x:02}" for a in (2023, 2024, 2025, 2026) for x in range(1, 13)][11:]
omr = lambda n: {"nye": [n + i for i in range(37)], "luk": [n - 100 + i for i in range(37)], "b": {"46-47": [500, 400, 300, 200]}, "f": {}, "s": {"konkurs": [60, 50]}}
puls = {"dato": "2026-12-31", "mdr": mdr, "o": {"dk": omr(5001), "k-PRØVE-BY": omr(200), "r-midtjylland": omr(900)}}
raekker = [dict(zip(F, x), soli=40) for x in virk]
tom = {"s": [], "o": {}}
b.MINDST, b.hent = 1, lambda n: {"brancher.json": [["it", "IT"], ["banker", "Banker"], ["byggeri", "Byggeri"], ["alle", "Alle"]], "puls.json": puls}.get(n, tom)
b.BYG = set()
with tempfile.TemporaryDirectory() as t:
    (Path(t) / "d.json").write_text(json.dumps({"felter": F, "v": virk}))
    ud = Path(t) / "ud"
    b.main(ud, Path(t) / "d.json")
    side = lambda s: (ud / (s + ".html")).read_text()
    firma = lambda i: side(f"virksomhed/{90000000 + i}")
    kort = "".join(f.read_text() for f in ud.glob("sitemap-*.xml"))
    for i, med in ((0, True), (40, False), (41, False), (42, True), (44, True)):   # gammelt og tomt regnskab: siden findes, men er ikke til Google
        assert ("noindex" not in firma(i)) == med == (f"/{90000000 + i}<" in kort), i
    assert "medianen</a> af 33 selskaber" in firma(0), re.findall("medianen.{40}", firma(0))      # uden koncernen og de to gamle
    assert "<td>115 t.DKK" in firma(0) and "Koncernregnskab" not in firma(42) and "ofte for en hel koncern" in firma(42) and "Koncernregnskab" in firma(49) and "Det typiske i branchen" not in firma(42) and "Det typiske i branchen" not in firma(70)
    # Skæve regnskabsår og virksomheder uden ansatte har en side, men er ikke med i lister og typiske tal
    it = side("liste/it-proeve-by")
    assert "90000046" in it and all(f"9000004{i}" not in it for i in (5, 7, 8)) and "ikke på 12 måneder" in firma(45) and "Det typiske i branchen" not in firma(45)
    assert "Året før var ikke på 12 måneder" in firma(46) and "% mere" not in firma(46) and "Den har 0 ansatte" in firma(47) and "Den har" not in firma(48)
    # Er pladsen for lille, går en side, der er ude, forud for en ny, også når den nye er større
    plads, b.PLADS_MB, b.ude_nu = b.PLADS_MB, 0.05, lambda: {90000003}
    b.main(Path(t) / "lille", Path(t) / "d.json"); n = len(list((Path(t) / "lille/virksomhed").glob("*.html"))); assert 3 <= n < 40 and (Path(t) / "lille/virksomhed/90000003.html").exists(), n
    b.PLADS_MB = plads
    # Regnskabsskolen: facit passer med tallene
    import skole as sk
    assert sk.resultat() == {"brutto": 1800, "ebitda": 500, "ebit": 400, "foer": 360, "skat": 79, "res": 281, "og": 100 * 400 / 6000} and sk.penge() == {"drift": 50, "i_alt": -150, "slut": 70}
    assert (lambda x: (x["soli"], x["likv"]))(sk.styrke(2000, 5000, 2400, 1600)) == (40, 150) and (lambda x: (x["soli"], x["likv"]))(sk.styrke(3000, 20000, 6000, 7500)) == (15, 80)
    assert side("skole/fra-salg-til-overskud").count("<details>") == 6 and "<loc>https://regnskabskompasset.dk/skole</loc>" in kort and 'href=/skole' in (ud / "index.html").read_text().replace('"', "")
    assert "&quot;x=y&quot; &amp; &lt;b&gt;" in firma(43)
    assert "Ikke oplyst" in firma(41) and "<th>Omsætning<td>Ikke oplyst" in firma(0)
    assert "noindex" in side("liste/alle-proeve-by") and "noindex" in side("liste/banker-proeve-by") and "noindex" not in side("liste/it-proeve-by")
    assert f"<lastmod>{dag(60)}</lastmod>" in kort and "<loc>https://regnskabskompasset.dk/ordbog</loc></url>" in kort
    for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', firma(43) + side("ordbog") + (ud / "index.html").read_text()):
        json.loads(x)
    # Analyserne: rigtige tal, ingen navne på virksomheder, og en ændring uden tal før bliver aldrig til nul
    assert m.aendring(110, 100) == "+10 %" and m.aendring(5, 0) == "Ikke oplyst" and m.flere(90, 100) == "10 % færre end året før"
    assert m.typisk([dict(r) for r in raekker[:19]], dag(550)) is None and m.typisk([dict(r) for r in raekker[:21]], dag(550))[0] == 21
    rap = side("analyse/2026-11"); assert "stiftet 5.036 virksomheder i Danmark i november 2026" in rap and "5.024 nye" in rap, rap[:1500]
    assert not (ud / "analyse/2026-12.html").exists() and not (ud / "analyse/2026-10.html").exists()
    csv = (ud / "analyse/nye-virksomheder.csv").read_text(); assert csv.count("\n") == 37 and "2026-12" not in csv   # den måned, vi er i, er ikke med
    for f in (ud / "analyse").glob("*.*"): assert "Prøve 1" not in f.read_text() and "9000000" not in f.read_text(), f
    assert "Ikke oplyst" in side("presse") and "Nye og lukkede i tre år" in side("kommune/proeve-by")
    # Kontrollen skal finde fejlene
    for fil, fra, til in (("virksomhed/90000001", "/virksomheder", "/findes-ikke"), ("virksomhed/90000002", "<h1>", "<h2>"), ("virksomhed/90000003", "canonical href=https://regnskabskompasset.dk/virksomhed/90000003", "canonical href=/x"),
                          ("virksomhed/90000004", "<meta charset", '<meta name="robots" content="noindex"><meta charset')):
        g = side(fil); assert fra in g, (fil, fra)
        (ud / (fil + ".html")).write_text(g.replace(fra, til)); assert b.kontrol(ud)[0], fil; (ud / (fil + ".html")).write_text(g)
    assert not b.kontrol(ud)[0]
print("Google-siderne: alt i orden")
