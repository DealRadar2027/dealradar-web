#!/usr/bin/env python3
"""
Driftsvagt: har nattens kørsler virket, og svarer hjemmesiden? Læser kun det, alle kan se. Bruger ingen hemmelige nøgler.
Fejler én ting, fejler kørslen i GitHub, og så giver GitHub besked. Kør selv: python3 vagt.py
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

SIDE = os.environ.get("VAGT_SIDE", "https://regnskabskompasset.dk/")
KODE = (Path(__file__).resolve().parent / "index.html").read_text()
BASE = os.environ.get("VAGT_BASE") or re.search(r'SUPABASE_URL = "([^"]+)', KODE)[1]
NOEGLE = re.search(r'SUPABASE_KEY = "([^"]+)', KODE)[1]   # den offentlige nøgle, som også ligger i siden
PAUSE = float(os.environ.get("VAGT_PAUSE", "20"))
IDAG = datetime.now(timezone.utc).date()


def hent(adresse, **hoved):
    for n in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(adresse, headers={"User-Agent": "regnskabskompasset-vagt", **hoved}), timeout=60) as r:
                return r.read().decode(), r.headers
        except (urllib.error.URLError, TimeoutError, OSError):
            if n == 2:
                raise
            time.sleep(PAUSE)


def alder(dag):
    return (IDAG - date.fromisoformat(dag[:10])).days


def krav(ok, tekst):
    if not ok:
        raise AssertionError(tekst)
    return tekst


def forside():
    t = hent(SIDE)[0]
    krav("Regnskabskompasset" in t and "async function visFirma" in t, "forsiden mangler sin kode")
    return "forsiden svarer"


def google_sider():
    krav("virksomheder" in hent(SIDE + "virksomheder")[0], "siden med alle områder er tom")
    return "siderne til Google svarer"


def cvr():
    d = json.loads(hent(BASE + "/storage/v1/object/public/toplister/daekning.json")[0])
    krav(d["ialt"] > 800_000, f"kun {d['ialt']} virksomheder")
    return krav(alder(d["dato"]) <= 1, f"CVR og toplister er fra {d['dato']}, {d['ialt']} virksomheder")


def puls():
    d = json.loads(hent(BASE + "/storage/v1/object/public/toplister/puls.json")[0])
    return krav(alder(d["dato"]) <= 1 and len(d["o"]) == 104, f"Erhvervspulsen er fra {d['dato']}")


def google_data():
    d = json.loads(hent(BASE + "/storage/v1/object/public/toplister/sider.json")[0])
    return krav(alder(d["dato"]) <= 1, f"data til Google-siderne er fra {d['dato']}")


def regnskaber():
    # Der bliver ikke sendt regnskaber hver dag, fx i julen. Derfor en uge
    d = json.loads(hent(BASE + "/rest/v1/radar_alle?select=offentliggjort&offentliggjort=not.is.null&order=offentliggjort.desc&limit=1", apikey=NOEGLE)[0])
    return krav(d and alder(d[0]["offentliggjort"]) <= 7, f"nyeste regnskab er fra {d and d[0]['offentliggjort']}")


def ejere():
    krav("ejere" in json.loads(hent(BASE + "/functions/v1/clever-api?cvr=24256790", apikey=NOEGLE)[0]), "opslag på ejere gav intet svar")
    return "opslag på ejere svarer"


def regnskab():
    krav(json.loads(hent(BASE + "/functions/v1/regnskab?cvr=24256790")[0]).get("saet"), "hele regnskabet gav intet svar")
    return "hele regnskabet svarer"


def nye_kan_aabnes():
    """Brugerne får besked om nye regnskaber. Så skal de også kunne åbnes. Tjekker de fem nyeste."""
    d = json.loads(hent(BASE + "/rest/v1/radar_alle?select=cvr_nummer,periode_slut,offentliggjort&offentliggjort=not.is.null&klasse=neq.IFRS"
                        "&order=offentliggjort.desc&limit=5", apikey=NOEGLE)[0])
    lukkede = []
    for r in d:
        x = json.loads(hent(BASE + f"/functions/v1/regnskab?cvr={r['cvr_nummer']}&nyest={r['offentliggjort'][:10]}")[0])
        if not any(a["slut"] >= r["periode_slut"] for s in (x.get("saet") or {}).values() for a in s["aar"]):
            lukkede.append(r["cvr_nummer"])
    krav(d and not lukkede, f"nye regnskaber kan ikke åbnes: {lukkede}")
    return f"de {len(d)} nyeste regnskaber kan åbnes"


def main():
    fejl = 0
    for f in (forside, google_sider, cvr, puls, google_data, regnskaber, ejere, regnskab, nye_kan_aabnes):
        try:
            print("OK    ", f())
        except Exception as e:   # én fejl må ikke skjule de andre
            fejl += 1
            t = f"{f.__name__}: {e}"[:300]
            print("FEJL  ", t)
            if os.environ.get("GITHUB_ACTIONS"):
                print(f"::error title=Driftsvagt::{t}")
    sys.exit(1 if fejl else 0)


if __name__ == "__main__":
    main()
