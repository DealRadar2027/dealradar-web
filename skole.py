"""Regnskabsskolen: små opgaver med opdigtede tal og facit. Alle facit bliver regnet ud af tallene her, så de altid passer.
Ordene bliver forklaret i Regnskabsordbogen (ordbog.py). Skriv ikke forklaringerne om igen her, men henvis til dem."""
import byg_sider as b

N = lambda v: b.tal(v)
T = lambda v: b.tal(v) + "&nbsp;t.DKK"
P = lambda v: b.tal(v) + "&nbsp;%"


def resultat(omsaetning=6000, varer=2500, andre=1700, loen=1300, afskrivninger=100, renter=40):
    ebitda = omsaetning - varer - andre - loen
    ebit = ebitda - afskrivninger
    foer = ebit - renter
    skat = round(foer * .22)
    return {"brutto": omsaetning - varer - andre, "ebitda": ebitda, "ebit": ebit, "foer": foer, "skat": skat, "res": foer - skat, "og": 100 * ebit / omsaetning}


def styrke(egenkapital, aktiver, omsaetningsaktiver, kort):
    return {"soli": 100 * egenkapital / aktiver, "likv": 100 * omsaetningsaktiver / kort, "gaeld": aktiver - egenkapital, "luft": omsaetningsaktiver - kort}


def penge(res=600, afskrivninger=150, tilgode=500, lager=300, leverandoer=100, koeb=400, laan=200, start=220):
    drift = res + afskrivninger - tilgode - lager + leverandoer
    i_alt = drift - koeb + laan
    return {"drift": drift, "i_alt": i_alt, "slut": start + i_alt}


def sager():
    r, a, s, p = resultat(), styrke(2000, 5000, 2400, 1600), styrke(3000, 20000, 6000, 7500), penge()
    return [
        ("fra-salg-til-overskud", "Fra salg til overskud", "Følg pengene ned gennem et regnskab, fra omsætning til årets resultat.",
         "Café Prøve ApS har haft et almindeligt år. Den solgte for 6.000 t.DKK. Hvor meget er der tilbage, når alt er betalt?",
         [(["Post", "t.DKK"], [("Omsætning", N(6000)), ("Varer til køkkenet", N(2500)), ("Husleje, el og andre udgifter", N(1700)), ("Løn", N(1300)), ("Afskrivninger", N(100)), ("Renter", N(40)), ("Skat af resultatet før skat", "22 %")])],
         [("Hvad er bruttofortjenesten?", f"6.000 − 2.500 − 1.700 = <b>{T(r['brutto'])}</b>", "bruttofortjeneste"), ("Hvad er EBITDA?", f"1.800 − 1.300 = <b>{T(r['ebitda'])}</b>", "ebitda"), ("Hvad er EBIT?", f"500 − 100 = <b>{T(r['ebit'])}</b>", "ebit"),
          ("Hvad er årets resultat?", f"Før skat er der 400 − 40 = {T(r['foer'])}. Skatten er {T(r['skat'])}. Årets resultat er <b>{T(r['res'])}</b>.", "aarets-resultat"), ("Hvad er overskudsgraden?", f"400 ÷ 6.000 × 100 = <b>{b.tal(r['og'], 1)}&nbsp;%</b>", "overskudsgrad")],
         "Caféen solgte for 6.000 t.DKK, men kun 281 t.DKK blev til overskud. Et stort salg er altså ikke det samme som et stort overskud.",
         "Hvad sker der med årets resultat, hvis lønnen stiger med 10 %?", f"Lønnen stiger med 130 t.DKK. Resultatet før skat bliver 230 t.DKK, og årets resultat bliver <b>{T(resultat(loen=1430)['res'])}</b>. En lille stigning i lønnen kan altså fjerne en stor del af overskuddet."),
        ("hvem-staar-staerkest", "Hvem står stærkest?", "Sammenlign to virksomheder på soliditetsgrad og likviditetsgrad.",
         "Lille Prøve ApS og Store Prøve A/S laver det samme. Den store har mest egenkapital. Er den også den stærkeste?",
         [(["t.DKK ved årets slutning", "Lille Prøve", "Store Prøve"], [("Aktiver i alt", N(5000), N(20000)), ("Egenkapital", N(2000), N(3000)), ("Omsætningsaktiver", N(2400), N(6000)), ("Kortfristet gæld", N(1600), N(7500))])],
         [("Hvad er soliditetsgraden i de to selskaber?", f"Lille Prøve: 2.000 ÷ 5.000 × 100 = <b>{P(a['soli'])}</b>. Store Prøve: 3.000 ÷ 20.000 × 100 = <b>{P(s['soli'])}</b>", "soliditetsgrad"),
          ("Hvad er likviditetsgraden?", f"Lille Prøve: 2.400 ÷ 1.600 × 100 = <b>{P(a['likv'])}</b>. Store Prøve: 6.000 ÷ 7.500 × 100 = <b>{P(s['likv'])}</b>", "likviditetsgrad"),
          ("Hvor meget skylder de?", f"Lille Prøve: 5.000 − 2.000 = <b>{T(a['gaeld'])}</b>. Store Prøve: 20.000 − 3.000 = <b>{T(s['gaeld'])}</b>. Hensatte forpligtelser er talt med.", "passiver")],
         "Store Prøve har mest egenkapital i kroner. Men Lille Prøve har en større del af værdierne selv, og dens omsætningsaktiver er større end den kortfristede gæld. Målt på de to tal står den lille stærkest.",
         "Kan man nu sige, at Store Prøve er på vej mod problemer?", "Nej. Tallene gælder kun én dag på året. Store Prøve kan have en kassekredit, som ikke er brugt, eller lån, der bliver forlænget. Det er gode spørgsmål at stille, men ikke et svar."),
        ("overskud-uden-penge", "Overskud, men ingen penge", "Se, hvorfor en virksomhed kan tjene penge og alligevel mangle dem på kontoen.",
         "Tømrer Prøve ApS har overskud og mange nye kunder. Alligevel er kontoen næsten tom. Hvor blev pengene af?",
         [(["Post", "t.DKK"], [("Årets resultat", N(600)), ("Afskrivninger", N(150)), ("Kunderne skylder mere end sidste år", N(500)), ("Lageret er vokset", N(300)), ("Vi skylder leverandører mere end sidste år", N(100)), ("Ny varebil og maskiner", N(400)), ("Nyt lån i banken", N(200)), ("Penge på kontoen, da året begyndte", N(220))])],
         [("Hvor mange penge kom der ind fra driften?", f"600 + 150 − 500 − 300 + 100 = <b>{T(p['drift'])}</b>. Afskrivninger bliver lagt til, fordi de ikke er betalt i år.", "pengestroemme"),
          ("Hvor meget ændrede kontoen sig i alt?", f"50 − 400 + 200 = <b>{T(p['i_alt'])}</b>", "likvide-beholdninger"), ("Hvor mange penge er der ved årets slutning?", f"220 − 150 = <b>{T(p['slut'])}</b>", "likvide-beholdninger")],
         "Virksomheden tjente 600 t.DKK. Men pengene står hos kunderne og på lageret. Når man vokser, skal man ofte betale, før man selv får penge.",
         "Hvad var der sket, hvis kunderne ikke skyldte mere end året før?", f"Så var der kommet 500 t.DKK mere ind. Kontoen havde været på <b>{T(penge(tilgode=0)['slut'])}</b>."),
    ]


O = lambda ord_, slug: b.ordlink(ord_, slug)


def hvorfor():
    """Artiklen til opgaven om overskud og penge. Tallene er opdigtede og bliver regnet sammen her"""
    foer, nu = {"res": 450, "lager": 1200, "kunder": 1500, "likv": 800}, {"res": 650, "lager": 2400, "kunder": 2700, "likv": 200}
    rk = "".join(f"<tr><th>{n}</th><td>{N(foer[k])}</td><td>{N(nu[k])}</td></tr>" for n, k in (("Årets resultat", "res"), ("Varer på lager", "lager"), ("Kunderne skylder", "kunder"), ("Penge i banken og kassen", "likv")))
    return f"""<h2>Derfor er overskud ikke det samme som penge i banken</h2>
<p>{O("Årets resultat", "aarets-resultat")} viser indtægter minus udgifter og skat. En regning tæller med som indtægt, når varen er leveret, også selv om kunden ikke har betalt. {O("Likvide beholdninger", "likvide-beholdninger")} viser, hvor mange penge der faktisk er.</p>
<h3>Tre steder, pengene kan være</h3><ol><li><b>Hos kunderne.</b> Virksomheden har solgt mere, men {O("kunderne skylder", "tilgodehavender")} stadig pengene.</li><li><b>På lageret.</b> Der er købt {O("varer", "varebeholdninger")}, som ikke er solgt endnu.</li><li><b>I nye maskiner eller i banken.</b> {O("Investeringer", "investeringer")} og afdrag på lån tager penge fra kontoen, uden at overskuddet falder lige så meget.</li></ol>
<h3>Et eksempel over to år</h3><div class="boks br"><table class="tb"><tr><th>t.DKK</th><th>2024</th><th>2025</th></tr>{rk}</table></div>
<p>Overskuddet er steget med {T(nu["res"] - foer["res"])}. Alligevel er der {T(foer["likv"] - nu["likv"])} mindre i banken. Lageret og det, kunderne skylder, er til gengæld vokset med {T(nu["lager"] + nu["kunder"] - foer["lager"] - foer["kunder"])}. Det kan være en del af forklaringen. Skal man vide det helt sikkert, skal man se på {O("pengestrømmene", "pengestroemme")}.</p>
<h3>Se efter de her tal</h3><p>Årets resultat, likvide beholdninger, varer på lager, tilgodehavender og {O("kortfristet gæld", "kortfristet-gaeld")}. Sammenlign flere år. Et regnskab viser, hvordan det så ud, da året sluttede, og ikke hvordan det ser ud i dag.</p>
"""


TITEL = {"overskud-uden-penge": "Hvorfor er overskud ikke penge i banken? Forklaring og opgave"}
GUIDE = ("laes-et-regnskab", "Læs et årsregnskab på fem minutter", "Fem trin, der giver dig overblik over en virksomheds regnskab.")


def guide():
    trin = [("Find regnskabet", 'Søg på firmaets navn eller CVR-nummer på <a href="/#soeg">Regnskabskompasset</a>. Det er gratis. Selskaber skal normalt offentliggøre deres regnskab. Det skal enkeltmandsvirksomheder ikke, så der er ofte ingen tal.'),
            ("Tjek, hvad tallene dækker", f'Se, om tallene gælder ét selskab eller en hel {O("koncern", "koncern")}. Se også, om {O("regnskabsperioden", "regnskabsperiode")} er 12 måneder. Ellers kan du ikke sammenligne med året før.'),
            ("Se, om virksomheden tjener penge", f'{O("EBITDA", "ebitda")} er resultatet af driften, før slid på maskiner og bygninger er trukket fra. {O("EBIT", "ebit")} er efter. {O("Årets resultat", "aarets-resultat")} er det, der er tilbage, når renter og skat også er trukket fra. Mangler {O("omsætningen", "omsaetning")}, er det ikke en fejl. Mindre selskaber må gerne nøjes med at vise {O("bruttofortjenesten", "bruttofortjeneste")}.'),
            ("Se, hvor stærk den er", f'{O("Egenkapital", "egenkapital")} er forskellen mellem det, den har, og det, den skylder. {O("Soliditetsgraden", "soliditetsgrad")} viser, hvor stor en del af det hele egenkapitalen er. {O("Likviditetsgraden", "likviditetsgrad")} viser, om den har nok til at betale det, der snart forfalder.'),
            ("Sammenlign", 'Et tal alene siger ikke ret meget. Se på flere år, og se på <a href="/virksomheder">andre i samme branche</a>. En butik og en softwarevirksomhed har helt forskellige tal, uden at den ene er dårligere.')]
    krop = "".join(f"<h2>{i}. {n}</h2><p>{t}</p>" for i, (n, t) in enumerate(trin, 1))
    return f"""<nav><a href="/skole">Regnskabsskolen</a></nav><h1>{GUIDE[1]}</h1><p>Du behøver ikke læse det hele. Fem trin giver dig et godt overblik.</p>{krop}
<p>Vil du i dybden, så <a href="/skole/undersoeg-en-virksomheds-oekonomi">undersøg virksomhedens økonomi i fem trin</a>.</p>
<h2>Det kan et regnskab ikke fortælle</h2><div class="boks"><p>Det viser, hvordan det gik, og hvordan det så ud, da året sluttede. Der kan være sket meget siden. Mangler et tal, skriver vi "Ikke oplyst". Det betyder ikke nul.</p></div>
<p><a class="k" href="/skole/fra-salg-til-overskud">Prøv selv: opgave med facit</a></p><p class="m">Artiklen er undervisning og ikke rådgivning.</p>"""


# Sider, der svarer direkte på det, folk spørger Google og AI-tjenester om. Svaret står først. Den officielle kilde bliver altid nævnt.
def svarsider():
    find = f"""<p>Du kan finde danske virksomheders regnskaber gratis to steder. Den originale årsrapport ligger i CVR hos Erhvervsstyrelsen. På <a href="/#soeg">Regnskabskompasset</a> kan du se tallene år for år og åbne årsrapporten. Ingen af stederne kræver, at du betaler eller logger ind.</p>
<h2>Sådan finder du et regnskab</h2><ol><li>Skriv virksomhedens navn eller CVR-nummer i <a href="/#soeg">søgefeltet</a>.</li><li>Vælg virksomheden på listen. Er der flere med næsten samme navn, så se på byen og CVR-nummeret.</li><li>Se tallene, eller åbn årsrapporten.</li></ol>
<h2>Hvad er forskellen på de to steder?</h2><ul><li><b>CVR hos Erhvervsstyrelsen</b> er det officielle register. Her ligger den originale årsrapport.</li><li><b>Regnskabskompasset</b> bruger tallene fra CVR. Vi viser dem år for år, forklarer dem på almindeligt dansk og sammenligner med branchen, når der er tal nok.</li></ul>
<p>Skal du bruge regnskabet som dokumentation, så brug originalen fra CVR.</p>
<h2>Hvorfor kan jeg ikke finde et regnskab?</h2><ul><li><b>Det er en enkeltmandsvirksomhed.</b> Den skal normalt ikke offentliggøre sit regnskab.</li><li><b>Selskabet er nyt.</b> Det første regnskab kommer først, når det første regnskabsår er slut.</li><li><b>Tallene mangler hos os.</b> Nogle regnskaber kan ikke læses automatisk. Så skriver vi "Ikke oplyst".</li></ul>
<h2>Hvorfor er der ingen omsætning?</h2><p>Mindre selskaber må gerne nøjes med at vise {O("bruttofortjenesten", "bruttofortjeneste")}. Det er ikke en fejl. Læs mere om {O("omsætning", "omsaetning")}.</p>"""
    raekker = [("aarets-resultat", "Årets resultat", "Tjener virksomheden penge?"), ("bruttofortjeneste", "Bruttofortjeneste", "Går det frem eller tilbage?"), ("ebit", "EBIT", "Giver driften overskud, før renter og skat?"), ("egenkapital", "Egenkapital", "Hvor meget er tilbage, når gælden er trukket fra?"), ("soliditetsgrad", "Soliditetsgrad", "Hvor stor en del har virksomheden selv betalt?"), ("likviditetsgrad", "Likviditetsgrad", "Kan den betale det, der snart forfalder?"), ("kortfristet-gaeld", "Kortfristet gæld", "Hvad skal betales inden for et år?")]
    oek = f"""<p>Du undersøger en dansk virksomheds økonomi ved at se på tre til fem års regnskaber og sammenligne dem med andre i samme branche. Tallene er gratis. Du finder dem på <a href="/#soeg">Regnskabskompasset</a> eller som årsrapport i CVR hos Erhvervsstyrelsen.</p>
<h2>1. Find den rigtige virksomhed</h2><p>Brug CVR-nummeret, hvis du har det. Mange navne ligner hinanden. Se også, om firmaet er en del af en {O("koncern", "koncern")}. Så kan pengene ligge i et andet selskab.</p>
<h2>2. Se på de her tal</h2><ul>{"".join(f"<li><b>{O(n, s)}:</b> {q}</li>" for s, n, q in raekker)}</ul>
<h2>3. Se på flere år</h2><p>Ét år kan være påvirket af noget, der kun sker én gang, for eksempel et salg af en bygning. Se, om tallene går samme vej over flere år. Tjek, at {O("regnskabsperioden", "regnskabsperiode")} er lige lang hvert år.</p>
<h2>4. Sammenlign med branchen</h2><p>En butik og et softwarefirma har helt forskellige tal. Se <a href="/virksomheder">brancher og områder</a>, og brug de typiske tal som målestok.</p>
<h2>5. Læs det, tallene ikke viser</h2><p>Læs ledelsens beretning i årsrapporten og revisorens erklæring, hvis der er en. Der kan stå noget om usikkerhed, gæld eller ting, der er sket efter årets slutning.</p>
<h2>Det skal du passe på</h2><ul><li>Et regnskab er et billede af fortiden. Der kan være sket meget siden.</li><li>Et tal, der mangler, er ikke det samme som nul.</li><li>Et godt nøgletal er ikke en garanti. Brug regnskabet sammen med andre oplysninger.</li></ul>
<p><a href="/skole/{GUIDE[0]}">{GUIDE[1]}</a></p>"""
    opl = f"""<p>Oplysninger om danske virksomheder ligger i CVR, som er det officielle register hos Erhvervsstyrelsen. Det er gratis og åbent for alle. <a href="/#soeg">Regnskabskompasset</a> samler oplysningerne fra CVR og regnskaberne ét sted og forklarer dem på almindeligt dansk.</p>
<h2>Det kan du finde gratis</h2><ul><li><b>Grunddata:</b> navn, CVR-nummer, adresse, branche, virksomhedsform og startdato.</li><li><b>Regnskaber:</b> årsrapporter for de selskaber, der skal offentliggøre dem. Se <a href="/skole/find-regnskaber-gratis">hvordan du finder dem</a>.</li><li><b>Ledelse og ejere:</b> direktion, bestyrelse og de ejere, der er registreret offentligt.</li><li><b>Status:</b> om virksomheden er aktiv, under konkurs eller lukket.</li><li><b>Ansatte:</b> cirka hvor mange der arbejder der.</li></ul>
<h2>Det kan du ikke finde</h2><ul><li><b>Regnskab for enkeltmandsvirksomheder.</b> De skal normalt ikke offentliggøre det.</li><li><b>Omsætning for alle.</b> Mindre selskaber må gerne nøjes med {O("bruttofortjenesten", "bruttofortjeneste")}.</li><li><b>Hvordan det går lige nu.</b> Et regnskab viser, hvordan det så ud, da året sluttede.</li></ul>
<h2>Andre officielle steder</h2><ul><li><b>Statstidende</b> har meddelelser om for eksempel konkurser.</li><li><b>Tinglysningen</b> viser, hvem der ejer en ejendom, og hvilke lån der er i den.</li><li><b>Danmarks Statistik</b> har tal for hele brancher, men ikke for den enkelte virksomhed.</li></ul>
<h2>Sådan kommer du i gang</h2><ol><li>Søg på navn eller CVR-nummer.</li><li>Tjek adressen, så du har den rigtige.</li><li>Se status, ledelse og regnskab.</li></ol><p>Vil du vurdere tallene, så <a href="/skole/undersoeg-en-virksomheds-oekonomi">undersøg økonomien i fem trin</a>.</p>"""
    bran = f"""<p>Du kan finde gratis danske tal for brancher hos Danmarks Statistik og på Regnskabskompasset. Danmarks Statistik har den officielle statistik for hele brancher. Vi regner på de enkelte selskabers regnskaber, så du kan sammenligne en virksomhed med andre som den.</p>
<h2>Gratis analyser på Regnskabskompasset</h2><ul><li><b>Hvad tjener en typisk virksomhed?</b> Overskud, resultat og {O("soliditetsgrad", "soliditetsgrad")} i hver branche.</li><li><b>Nye og lukkede virksomheder</b> måned for måned.</li><li><b>Konkurser og lukkede virksomheder</b> med årsager.</li><li><a href="/virksomheder">Brancher og områder</a> med lister og typiske tal.</li></ul><p><a href="/analyse">Se alle analyserne</a>. Tallene kan hentes til Excel, og du må gerne citere dem med kilde.</p>
<h2>Det skal du se efter i en brancheanalyse</h2><ul><li><b>Hvem er med?</b> Er det alle virksomheder eller kun dem med ansatte?</li><li><b>Er det et gennemsnit eller en {O("median", "median")}?</b> Få meget store selskaber kan trække et gennemsnit langt op.</li><li><b>Hvor nye er tallene?</b> Regnskaber kommer først flere måneder efter, at året er slut.</li><li><b>Hvad hører til branchen?</b> Branchen er den, virksomheden selv har oplyst i CVR.</li></ul>"""
    return [("find-oplysninger-om-en-virksomhed", "Hvor finder jeg oplysninger om danske virksomheder?", "Find oplysninger om danske virksomheder gratis", "Se, hvad du kan finde gratis om en dansk virksomhed: regnskab, ejere, ledelse og status. Og hvad der ikke er offentligt.", opl),
            ("find-brancheanalyser", "Hvor finder jeg danske brancheanalyser?", "Find gratis danske brancheanalyser og branchetal", "Gratis danske tal for brancher: hvor du finder dem, hvad de viser, og hvad du skal se efter, før du bruger dem.", bran),
            ("find-regnskaber-gratis", "Hvor finder jeg danske virksomheders regnskaber gratis?", "Find danske virksomheders regnskaber gratis", "Danske regnskaber er gratis i CVR og på Regnskabskompasset. Se trin for trin, hvordan du finder dem, og hvorfor nogle virksomheder ikke har et.", find),
            ("undersoeg-en-virksomheds-oekonomi", "Hvordan undersøger jeg en dansk virksomheds økonomi?", "Undersøg en dansk virksomheds økonomi i fem trin", "Fem trin til at undersøge en dansk virksomheds økonomi: find regnskabet, se på syv tal, sammenlign over flere år og med branchen.", oek)]


def byg(skriv, art):
    svar = svarsider()
    for slug, navn, titel, tekst, krop in svar:
        sti = "/skole/" + slug
        ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": navn, "description": tekst, "url": b.URL + sti, "inLanguage": "da", "isAccessibleForFree": True, "learningResourceType": "Vejledning", "educationalLevel": "Begynder", "publisher": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}}
        skriv(sti, b.side(sti, titel, tekst, f'<nav><a href="/skole">Regnskabsskolen</a></nav><h1>{navn}</h1>{krop}<p><a class="k" href="/#soeg">Find en virksomhed</a></p><p class="m">Siden er en vejledning og ikke rådgivning.</p>', b.ldjson(ld) + b.krumme(("Regnskabsskolen", "/skole"), (navn, sti)), "deling/skole.png"))
    sti = "/skole/" + GUIDE[0]
    ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": GUIDE[1], "description": GUIDE[2], "url": b.URL + sti, "inLanguage": "da", "isAccessibleForFree": True, "learningResourceType": "Vejledning", "educationalLevel": "Begynder", "publisher": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}}
    skriv(sti, b.side(sti, "Sådan læser du et årsregnskab på fem minutter", "Fem trin til at forstå en virksomheds regnskab: hvad tallene dækker, om den tjener penge, hvor stærk den er, og hvordan du sammenligner.", guide(), b.ldjson(ld) + b.krumme(("Regnskabsskolen", "/skole"), (GUIDE[1], sti)), "deling/skole.png"))
    rigtige = "".join(f'<li><a href="{sti}">{b.e(s["titel"])}</a></li>' for sti, s in sorted((art.get("sider") or {}).items()) if sti.startswith("/skole/"))   # fra Erhvervspulsens historier
    rigtige = f"<h2>Lær med rigtige virksomheder</h2><ul>{rigtige}</ul>" if rigtige else ""
    sag = sager()
    punkt = "".join(f'<li><a href="/skole/{x[0]}">{x[1]}</a><br>{x[2]}</li>' for x in sag)
    skriv("/skole", b.side("/skole", "Regnskabsskolen: lær at læse et regnskab med opgaver", "Gratis opgaver i at læse et regnskab, med opdigtede tal, regnestykker og facit. Til undervisning og til dig, der vil lære det selv.",
          f"""<h1>Regnskabsskolen</h1><p>Lær at læse et regnskab med små opgaver. Hver opgave tager cirka 10 minutter. Tallene er opdigtede, og der er facit til det hele.</p><h2>Start her</h2><p><a href="/skole/{GUIDE[0]}">{GUIDE[1]}</a><br>{GUIDE[2]}</p>{"".join(f'<p><a href="/skole/{x[0]}">{x[1]}</a></p>' for x in svar)}<h2>Opgaver</h2><ol>{punkt}</ol>{rigtige}
<h2>Prøv bagefter med et rigtigt regnskab</h2><p>Find en virksomhed, du kender. Se, om du kan genkende tallene.</p><p><a class="k" href="/#soeg">Find en virksomhed</a></p>
<h2>Til undervisere</h2><p>Du må gerne bruge opgaverne i undervisning. Skriv: <b>Kilde: Regnskabskompasset.dk</b>. Ordene bliver forklaret i <a href="/ordbog">Regnskabsordbogen</a>.</p>""", billede="deling/skole.png"))
    for nr, (slug, navn, kort, start, tabeller, spm, laer, ekstra, svar) in enumerate(sag):
        sti, naeste = "/skole/" + slug, sag[(nr + 1) % len(sag)]
        tab = "".join('<div class="boks br"><table class="tb"><tr>' + "".join(f"<th>{h}</th>" for h in hoved) + "</tr>" + "".join(f"<tr><th>{r[0]}</th>" + "".join(f"<td>{c}</td>" for c in r[1:]) + "</tr>" for r in rk) + "</table></div>" for hoved, rk in tabeller)
        li = "".join(f'<h3>{i}. {q}</h3><details><summary>Se svaret</summary><p>{f}</p><p class="m">Læs mere om {b.ordlink(b.ordbog.NAVN[o].lower() if o != "ebit" and o != "ebitda" else b.ordbog.NAVN[o], o)}.</p></details>' for i, (q, f, o) in enumerate(spm, 1))
        ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": navn, "description": kort, "url": b.URL + sti, "inLanguage": "da", "isAccessibleForFree": True, "learningResourceType": "Opgave med facit", "educationalLevel": "Begynder", "publisher": {"@type": "Organization", "name": "Regnskabskompasset", "url": b.URL}}
        skriv(sti, b.side(sti, TITEL.get(slug) or f"{navn}: opgave i at læse et regnskab, med facit", f"{kort} Gratis opgave med opdigtede tal, regnestykker og facit.",
              f"""<nav><a href="/skole">Regnskabsskolen</a></nav><h1>{navn}</h1><p>{start}</p><h2>Tallene</h2>{tab}<h2>Opgaver</h2>{li}
<h2>Det skal du huske</h2><div class="boks"><p>{laer}</p></div>{hvorfor() if slug == "overskud-uden-penge" else ""}<h2>Tænk videre</h2><p>{ekstra}</p><details><summary>Se et svar</summary><p>{svar}</p></details>
<p><a class="k" href="/skole/{naeste[0]}">Næste opgave: {naeste[1]}</a></p><p class="m">Virksomhederne og tallene er opdigtede. Opgaven er undervisning og ikke rådgivning.</p>""", b.ldjson(ld) + b.krumme(("Regnskabsskolen", "/skole"), (navn, sti)), "deling/skole.png"))
