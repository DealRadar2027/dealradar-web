# dealradar-web – instruktioner til Claude

Hjemmesiden regnskabskompasset.dk. **Arkivet er offentligt**: skriv aldrig nøgler, private oplysninger, kendte sikkerhedshuller eller interne planer her.
Reglerne for hele projektet, drift og sikkerhed står i `CLAUDE.md` i det private arkiv `dealradar`. Læs dem først, hvis du har adgang.
Kommunikér på dansk, kort og uden fagudtryk.

## Opbygning
- `index.html` bliver **samlet**. Ret i `kilde/`, og kør `python3 byg_index.py`. Læg begge dele op.
- `kilde/side.html` er siden, `kilde/stil.css` er designet, `kilde/kode/*.js` er koden. Filerne sættes sammen i rækkefølge efter navn og deler navne. To ting må ikke hedde det samme.
- Ingen frameworks og ingen byggeværktøjer. Kun HTML, CSS, JavaScript og SVG.
- `byg_sider.py` laver en almindelig side til hver virksomhed, så Google kan læse den. Den kører hver morgen.
- `medie.py` laver analyserne (`/analyse`), månedsrapporterne og pressesiden. Kun antal og typiske tal, aldrig omtale af én virksomhed.
- `lav_deling.py` laver billederne i `deling/`, som ses, når en side bliver delt. Kør den, når der kommer et nyt ord eller område.
- `KVALITET.md` har reglerne for, hvad Google må vise. `kontrol()` i `byg_sider.py` stopper bygningen, hvis en side bryder dem.
- `vagt.py` tjekker hver dag, at data er nye, og at siden svarer. Fejler noget, fejler "Driftsvagt" i GitHub.
- `persondata.html` og `signatur.html` er selvstændige sider.

| Fil i kilde/kode | Indhold |
|---|---|
| `1-soegning` | Opslag i databasen, søgning, krav, liste, CSV |
| `2-virksomhed`, `2b-regnskab`, `2c-excel`, `2d-koncern` | Virksomhedens side, hele regnskabet, Excel, koncerndiagram |
| `3-sammenlign`, `4-bladring` | Sammenligning, adresser (`#…`), bladring |
| `5-watchlist`, `5b-lister`, `5c-hele-listen`, `6-gemte-soegninger` | Login, watchlist, noter, lister |
| `5j-marketing` | Marketingkompasset, ejerens ugerapport |
| `7g-hvorfor` | "Mangler der en virksomhed på listen?" |
| `5i-morgen` | Morgenoverblik, regnskabskalender og egne grænser |
| `5e-kompas`, `5g-opdag`, `5f-moede` | Muligheder, Opdag og Mødeforberedelse |
| `5c2-regler` | Reglerne for en større ændring. Grænserne står i `kilde/regler.json` |
| `2e-analyse`, `2f-bro`, `2g-relationer` | Analyse, forklaring af resultat og likviditet, søsterselskaber |
| `3c-forbindelse`, `3d-lignende` | Hænger de sammen, lignende virksomheder |
| `5d-signaler` | "Værd at se på": reglerne for ændringer i regnskabet |
| `7-overblik` og `7b`–`7f` | Forside, toplister, widgets, felter og menu |
| `8-hurtig`, `8b-ny-udgave`, `9-start` | Hurtig søgning, besked om ny udgave, start |

Adresser: `#soeg`, `#12345678`, `#top/…`, `#lister/…`, `#mod/…`, `#koncern/…`, `#lignende/…`, `#moede/…`, `#watchlist/…`, `#raadgiver`, `#om-watchlist`, `#daekning`, `#menu`.

## Udgivelse
1. Lav en gren fra `origin/main`, og læg den op i GitHub.
2. Vent på, at `test` og `maa-udgives` er bestået for præcis den udgave.
3. Læg den samme udgave på `main` med et almindeligt push. Aldrig force, og aldrig en udgave, der ikke er testet.
4. "Byg hjemmesiden" kører selv og slutter med en prøve af den rigtige side.

`main` er låst med reglen "Kun testet kode på main" i GitHub. Et push uden beståede tests bliver afvist. Omgå den ikke. Ret fejlen.

`kilde/regler.json` og `tests/regler_proever.json` findes også i `dealradar`. Ret dem begge steder i samme ombæring. "Tjek" i `dealradar` sammenligner dem hver uge.

## Data
Siden læser `radar_alle`, `radar`, `radar_likviditet`, `regnskab_historik`, `forslag`, `regnskab_status`, to funktioner (`clever-api`, `regnskab`) og filerne i `toplister/`.
Brugerens egne data kræver login: `kunder`, `kunde_noter`, `soegninger`, `profiler`, `foelg`, `opgaver`, `nyheder`, `graenser`.
Nøglen i filen er den offentlige. Adgangen styres i databasen.

## Designsystem
- Farver ligger som variabler øverst i `kilde/stil.css`, lyst og mørkt. Skriv aldrig en farve direkte i en regel.
- Marineblå er bund og knapper, champagne er accent, bronze er links og det valgte. Ingen neon, farveforløb eller glaseffekter.
- Skrift: Inter, ligger her i arkivet. Hjørner: `--r` og `--r2`.
- Knapper: `btn` til det vigtigste, `ghost` til resten, `link` til det mindste. Trykflader er mindst 44 px.
- Mobil har menu i bunden. Test 320, 390, 768 og 1300.
- Bevægelse skal være rolig, stoppe uden for skærmen og respektere "reduceret bevægelse".

## Faste regler
- Alle beløb i **t.DKK** med `kr()`. Kun Penge-uret viser kroner.
- Mangler et tal, står der "Ikke oplyst". Et rigtigt nul er 0.
- Reklamebeskyttede får et roligt mærke og er ikke med i filer.
- Tal er aldrig en kreditvurdering. Reelle ejere vises aldrig. Personnavne må ikke stå på sider, Google kan finde, eller i adressen.
- Al tekst fra databasen skal gennem `esc()`.
- Ingen eksterne scripts, skrifter eller målinger.

## Test og udgivelse
1. Lav en gren: `claude/<emne>`.
2. `python3 byg_index.py && node --test tests/kritisk.test.js`. Se `tests/README.md`.
3. Se på siden på mobil og computer.
4. Læg på `main`. GitHub tester og udgiver selv, normalt på 3–5 minutter. Fejler testene, bliver intet udgivet.
5. Tjek den rigtige side.

**Vejen tilbage:** `git revert <commit>` på `main`.

## Kendte fælder
- `EBIT_KLAR` i `1-soegning.js` tænder EBIT-filteret. Mange tal mangler med vilje, fordi selskabet ikke oplyser dem.
- Bankandelen kommer fra `daekning.json`. Tallet i `side.html` er kun reserve.
- Ændringer regnes på hele kroner og rundes af bagefter. Teksten ligger i `RUND`.
- Databasen er af og til væk i få sekunder. `api()` prøver selv igen.
- Skift ikke navn på det, siden gemmer i browseren (`dealradar_…`). Så bliver folk logget ud.
