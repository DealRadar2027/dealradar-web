"""
Laver postnr.json: {"8600": [56.17, 9.55], ...}, midten af hvert dansk postnummer. Bruges til at søge inden for en afstand.
Kilde: GeoNames (CC BY 4.0), hentet som DK.txt. Kilden skal stå på siden. Kør igen, når der kommer nye postnumre:
  python3 lav_postnr.py DK.txt
"""
import json
import sys
from pathlib import Path

ud = {}
for linje in Path(sys.argv[1]).read_text(encoding="utf8").splitlines():
    f = linje.split("\t")
    nr, b, l = f[1], round(float(f[9]), 3), round(float(f[10]), 3)
    if len(nr) != 4 or not nr.isdigit() or nr in ud or not (54.5 < b < 57.8 and 8 < l < 15.2):
        raise SystemExit(f"Ser forkert ud: {linje}")
    ud[nr] = [b, l]
if len(ud) < 1100:
    raise SystemExit(f"Kun {len(ud)} postnumre")
Path(__file__).with_name("postnr.json").write_text(json.dumps(dict(sorted(ud.items())), separators=(",", ":")), encoding="utf8")
print(len(ud), "postnumre")
