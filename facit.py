"""
Er tallene i vores database de samme som i de originale regnskaber? Bruges af vagt.yml hver dag. Læser kun offentlige data.
Databasen (søgning, virksomhedens side, lister og brancher) bliver fyldt om natten. Den fulde regnskabsvisning læser filen direkte
hos Erhvervsstyrelsen med en anden kode. Er de to enige, er tallene med stor sandsynlighed rigtige. Hver dag er det nye selskaber.
"""
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

POSTER = {"resultat": ["Årets resultat"], "brutto": ["Bruttofortjeneste"], "egenkapital": ["Egenkapital i alt"], "balance": ["Aktiver i alt"],
          "omsaetning": ["Nettoomsætning"], "ebit": ["Resultat af primær drift", "Resultat af drift"]}
KOMMUNER = ["SILKEBORG", "AALBORG", "ODENSE", "ESBJERG", "ROSKILDE", "HORSENS", "VIBORG", "AARHUS", "HERNING", "SLAGELSE", "GLADSAXE"]


def fra_filen(svar, klasse, slut):
    """{post: hele beløb} for regnskabsåret, eller None, når filen ikke har året."""
    s = svar.get("saet") or {}
    s = s.get("koncern") if klasse == "IFRS" and "koncern" in s else s.get("selskab") or s.get("koncern")
    i = next((i for i, a in enumerate(s["aar"]) if a["slut"] == slut), None) if s else None
    if i is None:
        return None
    ud = {}
    for afsnit in s["afsnit"].values():
        for p in afsnit:
            if p["celler"][i]:
                ud.setdefault(p["navn"], p["celler"][i]["v"])
    return {k: next((ud[n] for n in navne if n in ud), None) for k, navne in POSTER.items()}


def forskelle(raekke, filen):
    """(antal sammenlignet, [(post, fil, database)]). Mangler tallet begge steder, tæller det ikke. Mangler det kun ét sted, er det en forskel."""
    n, ud = 0, []
    for k, v in filen.items():
        if v is None and raekke[k] is None:
            continue
        n += 1
        if v is None or raekke[k] is None or abs(v / 1000 - raekke[k]) > 1:
            ud.append((k, v, raekke[k]))
    return n, ud


def main():
    html = (Path(__file__).parent / "index.html").read_text()
    base, noegle = (re.search(rf'SUPABASE_{x} = "([^"]+)"', html)[1] for x in ("URL", "KEY"))

    def hent(sti):
        with urllib.request.urlopen(urllib.request.Request(base + sti, headers={"apikey": noegle}), timeout=50) as r:
            return json.load(r)
    dag = date.today().toordinal()
    fra = 10_000_000 + dag * 7_919_993 % 32_000_000   # et nyt sted i rækken af CVR-numre hver dag
    felter = "cvr_nummer,klasse,periode_slut," + ",".join(POSTER)
    faelles = f"/rest/v1/radar_alle?select={felter}&periode_slut=not.is.null&valuta=is.null&tjek_tal=is.false&order=cvr_nummer&cvr_nummer=gt.{fra}"
    valg = [x for f in ("klasse=eq.IFRS&limit=2", *(f"klasse=eq.{k}&kommune=eq.{urllib.parse.quote(KOMMUNER[(dag + i) % len(KOMMUNER)])}&limit={n}" for i, (k, n) in enumerate((("B", 6), ("C", 4)))))
            for x in hent(f"{faelles}&{f}")]

    def proev(x):
        try:
            return x, hent(f"/functions/v1/regnskab?cvr={x['cvr_nummer']}")
        except (OSError, ValueError) as e:
            return x, e
    tal, uens, set_ = 0, 0, 0
    with ThreadPoolExecutor(3) as ex:
        for x, svar in ex.map(proev, valg):
            filen = None if isinstance(svar, Exception) else fra_filen(svar, x["klasse"], x["periode_slut"])
            if filen is None:
                print(f"{x['cvr_nummer']}: kunne ikke sammenlignes ({svar if isinstance(svar, Exception) else 'filen har ikke året ' + x['periode_slut']})")
                continue
            n, f = forskelle(x, filen)
            set_, tal, uens = set_ + 1, tal + n, uens + bool(f)
            for post, a, b in f:
                print(f"{x['cvr_nummer']} {x['periode_slut']} {post}: filen {a}, databasen {b} (1.000 kr.)")
    print(f"Facit: {set_} af {len(valg)} selskaber og {tal} tal sammenlignet. {uens} selskaber med forskelle.")
    # Ét selskab kan have sendt et rettet regnskab ind, siden databasen blev fyldt i nat
    if uens > 1 or valg and set_ < len(valg) / 3:
        sys.exit("FEJL: tallene i databasen passer ikke med de originale regnskaber, eller for få kunne sammenlignes")


if __name__ == "__main__":
    main()
