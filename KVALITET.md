# Hvilke sider må Google vise?

`byg_sider.py` følger reglerne hver dag. Siderne findes altid for læseren. Reglerne styrer kun, om de er med i Google og i sitemap.

| Slags | Google må vise den, når |
|---|---|
| Virksomhed | den har ansatte, et læst regnskab, der er højst tre år gammelt, og mindst ét tal, der ikke er nul (resultat, egenkapital eller bruttofortjeneste) |
| Personligt ejet virksomhed | aldrig. Navnet er ofte ejerens, og den får ingen side |
| Branche i en kommune | der er mindst fem virksomheder. Restlisten "Andre brancher" er aldrig med |
| Kommune, region, branche, ordbog | altid |

- Lister og typiske tal bruger højst 550 dage gamle regnskaber. Ældre regnskaber bliver på virksomhedens egen side.
- Typiske tal kræver mindst 20 selskaber. Koncernregnskaber er ikke med i dem.
- Mangler et tal, står der "Ikke oplyst". Det bliver aldrig til nul.
- `lastmod` i sitemap er den dag, regnskabet blev offentliggjort. Andre sider har ingen dato.
- Før hver udgivelse læser `kontrol()` alle siderne: én overskrift, rigtig canonical, egen titel, beskrivelse, links, der findes, og at sitemap og noindex passer sammen. Fejler én side, bliver den gamle hjemmeside liggende.
- Antal og størrelse for hver slags ligger i `/sider.json`.

## Regler fra 31. december 2026, anden runde
- **Stabile adresser:** En virksomhed, der har haft en side, beholder den, så længe den er aktiv og har et regnskab. Det gælder også uden ansatte. Den er så ikke med i lister og typiske tal.
- **Trang plads:** Sider, der allerede er ude, går forud for nye. Kan listen over dem ikke læses, stopper byggeriet.
- **Lukkede virksomheder:** Siden forsvinder. Adressen svarer 404 til Google og sender mennesker videre til søgningen.
- **Regnskabsår:** Er året ikke på cirka 12 måneder, er resultatet ikke med i lister og typiske tal. Siden skriver det.
- **Koncern:** IFRS er kun et regelsæt. Siden skriver først "Koncernregnskab", når regnskabsfilen selv viser det. Alle IFRS-regnskaber er ude af de typiske tal.
- **Regnskabsskolen:** Opdigtede tal. Facit bliver regnet ud i skole.py og prøvet i tests/sider_test.py. Ord bliver forklaret i ordbogen og ikke to steder.

## Erhvervspulsen og lektioner med rigtige tal
- `pulsen.py` laver siderne ud fra `artikler.json`. Historierne er de samme som på Facebook, Instagram og LinkedIn, med præcis de samme tal.
- En historie får kun sin egen side, hvis vi ikke har en i forvejen. Branche, kommune, nyt regnskab og ord linker til den side, der findes.
- Kommer historien igen, bliver siden opdateret. Adressen er den samme.
- Hver side har kilde, metode, dato, delingsbillede og links til virksomhederne og ordbogen.
- Er en virksomhed blevet reklamebeskyttet siden, bliver den taget af listen. Er der for få tilbage, viser siden ingen tal og er ikke til Google.
- Teksten siger kun, hvad tallene viser. Ingen årsager og ingen vurdering.

## Søgeord
ChatGPTs bank med 200 søgeord er holdt op mod siderne 31. december 2026. Vi laver ikke en side pr. søgeord. Ét emne har én side, og titlen er skrevet, som folk spørger. Ordbogen fik 11 nye ord samme dag. Debitorer og varelager står under tilgodehavender og varebeholdninger. Driftskapital står under nettoarbejdskapital, så ingen får to sider om det samme.
