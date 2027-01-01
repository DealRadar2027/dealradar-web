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
                                   v(44, periode_slut=dag(700)), v(45, skaevt=1, resultat=8_000_000), v(46, skaevt=2), v(47, ansatte=0, resultat=7_000_000), v(48, ansatte=None), v(49, klasse="IFRS", koncern=1)] + [v(50 + i, b="alle", branche="Andet", reklamebeskyttet=int(i in (7, 8))) for i in range(9)] + [v(70 + i, b="banker", branche="Pengeinstitut") for i in range(3)]
mdr = [f"{a}-{x:02}" for a in (2023, 2024, 2025, 2026) for x in range(1, 13)][11:]
omr = lambda n: {"nye": [n + i for i in range(37)], "luk": [n - 100 + i for i in range(37)], "b": {"46-47": [500, 400, 300, 200]}, "f": {}, "s": {"konkurs": [60, 50]}}
frem = {"dato": "2026-12-31", "aar": "2025", "o": {"dk": [520, 440, 1000], "k-PRØVE-BY": [36, 10, 60], "k-ANDEN": [50, 1, 60], "r-midtjylland": [60, 30, 100]}, "b": {}, "t": {"it": [30, 60, 120]}}
puls = {"dato": "2026-12-31", "mdr": mdr, "o": {"dk": omr(5001), "k-PRØVE-BY": omr(200), "r-midtjylland": omr(900)}}
raekker = [dict(zip(F, x), soli=40) for x in virk]
tom = {"s": [], "o": {}}
top = lambda c, titel, **x: {"form": "top", "titel": titel, "maal": "Egenkapital", "enhed": "t.DKK", "ord": "egenkapital", "afgr": "Kun prøver.", "linje": None, "raekker": [[90000000 + i, f"Prøve {i} ApS", "København K", f"{9 - n}.000"] for n, i in enumerate(c)], "kilde": "Kilde: Prøve.", "dag": "2027-01-05"} | x
trin = lambda c: {"form": "trin", "titel": f"Prøvelektion {c}", "ord": "koncern", "cvr": [90000000 + i for i in c], "sider": [{"stor": "Hvem?", "liste": [["A", "Prøve 1"], ["B", "Prøve 2"]]}, {"stor": "Hint", "tekst": "Et hint."}, {"top": [["Prøve 2", "", "5"], ["Prøve 1", "", "4"]], "note": "Note."}, {"stor": "Prøv", "tekst": "Igen."}], "kilde": "Kilde: Prøve.", "dag": "2027-01-06"}
art = {"historier": [["2027-01-06", "Quiz", "laer", "/skole/quiz-a"], ["2027-01-05", "Liste", "national", "/erhvervspulsen/liste-a"], ["2027-01-04", "Nyt", "nyhed", "/virksomhed/11111111"]],
       "sider": {"/erhvervspulsen/liste-a": top((1, 2, 3, 4, 57), "Liste A"), "/erhvervspulsen/liste-b": top((57, 58, 1, 2), "Liste B"), "/skole/quiz-a": trin((1, 2)), "/skole/quiz-b": trin((1, 57)),
                 "/erhvervspulsen/aar-a": {"form": "aar", "titel": "År A", "ord": "egenkapital", "afgr": "Kun prøver.", "aar": ["2024", "2025"], "raekker": [[90000001, "Prøve 1 ApS", 10, 30], [90000002, "Prøve 2 ApS", 20, 25], [90000003, "Prøve 3 ApS", 5, 6]], "kilde": "Kilde: Prøve.", "dag": "2027-01-05"}}}
ra = lambda slug, **x: {"slug": slug, "titel": f"Artikel {slug}", "seo": f"Artikel om {slug} med tal", "meta": "En beskrivelse, der er lang nok til, at Google kan bruge den.", "ind": "64 % har overskud.", "dag": "2027-01-04", "periode": ["2025-06-30", "2027-01-01"], "metode": ["Metode."], "graenser": ["Grænse <b>."], "kilde": "Kilde: Prøve.",
     "andre": ["artikel-b", "findes-ikke", "nye-virksomheder"], "dele": [{"h": "Graf", "graf": {"enhed": "%", "dec": 1, "p": [["A & B", 50.0], ["C", 25.5]]}}, {"h": "Tabel", "tabel": {"hoved": ["Sted", "Antal"], "r": [[{"t": "Prøve-By", "u": "/kommune/proeve-by"}, "9 t.DKK"], [{"t": "Ukendt", "u": "/kommune/ukendt"}, "7"]]}, "link": [["Ordbogen", "/ordbog/egenkapital"], ["Væk", "/ordbog/findes-ikke"]]}]} | x
firmaliste = lambda c: [{"h": "Liste", "tabel": {"hoved": ["Selskab", "Tal"], "r": [[{"t": "X", "u": f"/virksomhed/{90000000 + i}"}, "1"] for i in c]}}]
red = {"artikler": [ra("artikel-a"), ra("artikel-b"), ra("typisk-regnskab"), ra("../ond"), ra("med-skjult", cvr=[1], dele=firmaliste((57, 58, 1, 2, 3)))]}
b.MINDST, b.hent = 1, lambda n: {"brancher.json": [["it", "IT"], ["banker", "Banker"], ["byggeri", "Byggeri"], ["alle", "Alle"]], "puls.json": puls, "fremgang.json": frem, "artikler.json": art, "redaktion.json": red}.get(n, tom)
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
    # Hvor mange gik frem: kommune med plads, region, branche og hele landet. Mangler filen eller tallet, står der ingenting
    x = side("kommune/proeve-by"); assert "<b>60 %</b> af selskaberne i Prøve-By fik et bedre resultat" in x and "nr. 2 af 2</b> kommuner" in x and "<b>17 %</b> fik et dårligere" in x and "60 selskaber med regnskab, der slutter i 2025" in x
    assert "<b>60 %</b> af selskaberne i Region Midtjylland" in side("region/midtjylland") and "<b>25 %</b> af selskaberne i branchen" in side("branche/it") and "Så mange gik frem" not in side("branche/banker") + side("region/hovedstaden") and "<b>52 %</b> af selskaberne i Danmark" in side("virksomheder")
    assert b.medie.fremgang(None, "k-PRØVE-BY", "x") == "" == b.medie.fremgang({"aar": None, "o": {}, "b": {}, "t": {}}, "t:it", "x")
    # Er pladsen for lille, går en side, der er ude, forud for en ny, også når den nye er større
    plads, b.PLADS_MB, b.ude_nu = b.PLADS_MB, 0.05, lambda: {90000003}
    b.main(Path(t) / "lille", Path(t) / "d.json"); n = len(list((Path(t) / "lille/virksomhed").glob("*.html"))); assert 3 <= n < 40 and (Path(t) / "lille/virksomhed/90000003.html").exists(), n
    b.PLADS_MB = plads
    # Regnskabsskolen: facit passer med tallene
    import skole as sk
    assert sk.resultat() == {"brutto": 1800, "ebitda": 500, "ebit": 400, "foer": 360, "skat": 79, "res": 281, "og": 100 * 400 / 6000} and sk.penge() == {"drift": 50, "i_alt": -150, "slut": 70}
    assert (lambda x: (x["soli"], x["likv"]))(sk.styrke(2000, 5000, 2400, 1600)) == (40, 150) and (lambda x: (x["soli"], x["likv"]))(sk.styrke(3000, 20000, 6000, 7500)) == (15, 80)
    g, h = side("skole/laes-et-regnskab"), side("skole/overskud-uden-penge")
    assert g.count("<h2>") == 6 and "/skole/laes-et-regnskab" in side("skole") and "/skole/laes-et-regnskab<" in kort and "vokset med 2.400&nbsp;t.DKK" in h and "600&nbsp;t.DKK mindre" in h and "<title>Hvorfor er overskud" in h
    for s in ("find-regnskaber-gratis", "undersoeg-en-virksomheds-oekonomi", "find-oplysninger-om-en-virksomhed"):   # svarer på det, folk spørger om, og nævner den officielle kilde
        x = side("skole/" + s); assert "Erhvervsstyrelsen" in x and "/skole/" + s + "<" in kort and "/skole/" + s in side("skole") and "noindex" not in x, s
    assert "Danmarks Statistik" in side("skole/find-brancheanalyser") and "går konkurs i Danmark?" in side("analyse/hvorfor-lukker-virksomheder")
    import medie as me   # god soliditet: rigtige tal, og intet uden nok selskaber
    R = [{"b": ("a1", "b1", "c1", "banker")[i % 4], "soli": i % 100, "klasse": "B", "branche": "Drift af holdingselskab" if i % 40 == 0 else "Byg"} for i in range(4000)]; gem, me.b.sammenlign = me.b.sammenlign, lambda r, f: True
    g = me.god_soliditet(R, {"a1": "Å & co", "b1": "B", "c1": "C", "banker": "Bank"}, "2025-07-01")["soliditetsgrad"]; me.b.sammenlign = gem
    assert "2.900 danske selskaber" in g[2] and "Å &amp; co" in g[2] and "/branche/banker" not in g[2] and len(g[0]) <= 60 and len(g[1]) <= 160 and "ikke en kreditvurdering" in g[2], g
    assert me.god_soliditet([], {}, "2025-07-01") == {} and "god soliditetsgrad" not in side("ordbog/soliditetsgrad")
    assert side("skole/fra-salg-til-overskud").count("<details>") == 6 and "<loc>https://regnskabskompasset.dk/skole</loc>" in kort and 'href=/skole' in (ud / "index.html").read_text().replace('"', "")
    # Erhvervspulsen: samme tal som opslaget, fast adresse, kilde, links begge veje. Nye reklamebeskyttede ryger af listen
    l = side("erhvervspulsen/liste-a")
    assert "9.000 t.DKK" in l and "Kilde: Prøve." in l and "Udgivet 05.01.2027" in l and "/virksomhed/90000001" in l and "/ordbog/egenkapital" in l and "Prøve 57" not in l and "1 virksomhed er taget af listen" in l and "4 af de 4 har adresse i København" in l
    assert "noindex" in side("erhvervspulsen/liste-b") and "9.000" not in side("erhvervspulsen/liste-b") and "/erhvervspulsen/liste-b<" not in kort and "/erhvervspulsen/liste-a</loc><lastmod>2027-01-05" in kort
    assert "Prøve 1 ApS har den største egenkapital" not in side("erhvervspulsen/aar-a") and "Den har den største stigning i procent siden 2024: 200" in side("erhvervspulsen/aar-a")
    assert "Se svaret" in side("skole/quiz-a") and "noindex" in side("skole/quiz-b") and "Med i Erhvervspulsen" in firma(1) and "/erhvervspulsen/liste-a" in firma(1) and "Med i Erhvervspulsen" not in firma(5)
    o = side("erhvervspulsen"); assert "/skole/quiz-a" in o and "/virksomhed/11111111" not in o and "/analyse/nye-virksomheder" in o and "Lær med rigtige virksomheder" in side("skole") and "Se det med rigtige tal" in side("ordbog/egenkapital")
    import pulsen, unittest.mock as um; assert all((Path(b.__file__).parent / "deling" / (k + ".png")).exists() for k in pulsen.BILLED) and pulsen.billede("/erhvervspulsen/noget-nyt") == "deling/pulsen.png"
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
    # Godkendte artikler: links kun til sider, vi har, graf og tabel, og med i oversigten. En liste med for få tilbage bliver ikke vist
    import redaktion as rd
    a = side("analyse/artikel-a"); assert "/kommune/proeve-by" in a and "/kommune/ukendt" not in a and "Ukendt" in a and "/ordbog/findes-ikke" not in a and "/analyse/artikel-b" in a and "/analyse/findes-ikke" not in a and "A &amp; B" in a and "width=25.5 " in a and "25,5 %" in a and "Grænse &lt;b&gt;" in a and "9&nbsp;t.DKK" in a
    assert "/analyse/artikel-a<" in kort and "/analyse/artikel-a" in side("analyse") and "/analyse/artikel-a" in o and not (ud / "analyse/med-skjult.html").exists() and "Artikel typisk" not in side("analyse") and "Sted;Antal" in (ud / "analyse/artikel-a.csv").read_text() and not list(ud.glob("ond*"))
    for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', a): json.loads(x)
    assert len(rd.uden_skjulte(ra("x", cvr=[1], dele=firmaliste(range(1, 8))), {"90000002"})["dele"][0]["tabel"]["r"]) == 6 and rd.uden_skjulte(ra("x"), {"1"})
    with um.patch.object(b, "hent", side_effect=OSError): assert rd.hent() == []
    # Kontrollen skal finde fejlene
    for fil, fra, til in (("virksomhed/90000001", "/virksomheder", "/findes-ikke"), ("virksomhed/90000002", "<h1>", "<h2>"), ("virksomhed/90000003", "canonical href=https://regnskabskompasset.dk/virksomhed/90000003", "canonical href=/x"),
                          ("virksomhed/90000004", "<meta charset", '<meta name="robots" content="noindex"><meta charset')):
        g = side(fil); assert fra in g, (fil, fra)
        (ud / (fil + ".html")).write_text(g.replace(fra, til)); assert b.kontrol(ud)[0], fil; (ud / (fil + ".html")).write_text(g)
    assert not b.kontrol(ud)[0]
print("Google-siderne: alt i orden")
