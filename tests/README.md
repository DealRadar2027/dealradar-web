# Tests af hjemmesiden

Alt i mappen er til udvikling. Besøgende henter det ikke. Brug kun opdigtede brugere, noter og personer her: arkivet er offentligt.

## 1. Kritiske tests (knap et minut)
```
cd tests && npm ci && npx playwright install chromium && cd ..
node --test tests/kritisk.test.js
```
De bruger en opdigtet database i `hjaelp.js` og kontakter aldrig den rigtige. De dækker:
bredder fra 320 til 1300, lyst og mørkt, alle sider, søgning, bank, tal og manglende tal, mærker, farlige firmanavne, databasefejl, login, noter, CPR-stop, log ud, Excel, CSV og hemmelige nøgler. Desuden filtre, toplister, brancher, sammenligning, koncerndiagram, analyse, mødeforberedelse, Mulighedskompasset (også dubletter og reklamebeskyttelse) og langsomme svar.

De dækker ikke: rigtigt login og rigtig mail, Safari, en rigtig telefon, og mange brugere på én gang.

De kører af sig selv i GitHub, når en gren bliver lagt op, og før hver udgivelse. **Fejler én, bliver siden ikke udgivet.** Den gamle udgave bliver liggende.

## 2. Opdager testene fejl?
```
bash tests/sabotage.sh
```
Laver en kopi af siden, ødelægger fem ting én ad gangen og kræver, at testene opdager det. Kører også i GitHub.

## 3. Fuld testpakke (omkring 10 minutter, 84 tests)
```
node tests/arkiv/koer.js
```
De browsertests, der blev skrevet, mens siden blev bygget. De læser rigtige, åbne tal fra databasen, men skriver ikke i den.
Kør den før store ændringer, ikke mens de natlige kørsler er i gang, og ikke i GitHub hver gang.

- `aktuelle.txt`: dem, der passer til siden i dag.
- `historiske.txt`: dem, der ikke gør, og hvorfor. De er gemt for at kunne se, hvordan noget blev testet. Brug dem som skabelon.
- Mange af dem skriver bare, hvad de ser. "ok" betyder kun, at testen kom igennem uden fejl. Læs teksten i `ud/`, hvis du vil være sikker.
- `live` efter navnet tester den rigtige side: `node tests/arkiv/ban.js live`.

## Ny funktion?
Skriv en test i `kritisk.test.js`, hvis den må stoppe en udgivelse. Tilføj nye opdigtede data i `hjaelp.js`.
Ændrer databasen svarene, så ret dem også dér.
Tests i Safari findes ikke. Prøv selv vigtige ændringer på en iPhone.
