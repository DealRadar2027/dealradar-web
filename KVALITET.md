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
