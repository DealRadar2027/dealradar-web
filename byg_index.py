"""
Samler index.html af delene i mappen kilde/. Ret i delene, ikke i index.html.

  python3 byg_index.py          samler index.html
  python3 byg_index.py --tjek   fejler, hvis index.html ikke passer med delene

Besøgende henter stadig kun én fil. Det er hurtigst og kan ikke komme ud af takt.
side.html har linjerne @@STIL og @@KODE. Koden er filerne i kilde/kode i rækkefølge efter navn.
"""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

her = Path(__file__).parent
side = (her / "kilde/side.html").read_text()
stil = (her / "kilde/stil.css").read_text()
kode = "".join(f.read_text() for f in sorted((her / "kilde/kode").glob("*.js")))
regler = json.loads((her / "kilde/regler.json").read_text())   # de samme grænser som i den natlige kørsel
if "--robot" in sys.argv:   # kun til testen: en udgave med en opdigtet nøgle, som bliver skrevet til en anden fil
    assert kode.count('const TURNSTILE = "";') == 1
    kode = kode.replace('const TURNSTILE = "";', 'const TURNSTILE = "proeve";')
kode = f"const REGLER = {json.dumps(regler, ensure_ascii=False)};\n" + kode
assert side.count("@@STIL\n") == side.count("@@KODE\n") == 1
ud = side.replace("@@STIL\n", stil).replace("@@KODE\n", kode)
# Browseren må kun køre de scripts, der står i filen her, og kun hente data fra vores egen side og Supabase. Fremmed kode bliver stoppet.
# Stilarter må stå i koden (unsafe-inline), for det bruger siden mange steder. blob: er til årsrapporten og filer, man henter
scripts = re.findall(r"<script>(.*?)</script>", ud, re.S)
base = re.search(r'SUPABASE_URL = "(https://[a-z]+\.supabase\.co)"', ud)[1]
# Tjek mod robotter: kun når der står en nøgle i koden, må siden hente noget hos Cloudflare
cf = " https://challenges.cloudflare.com" if re.search(r'const TURNSTILE = "[^"]+"', ud) else ""
haesh = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in scripts)
assert ud.count("@@CSP\n") == 1
ud = ud.replace("@@CSP\n", f"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' {haesh}{cf}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' {base}; frame-src blob: {base}{cf}; manifest-src 'self'; base-uri 'none'; form-action 'self'">\n""")
# byg_sider.py sætter et link ind ved netop dette stykke. Står det flere steder, fejler udgivelsen
assert ud.count('<a href="persondata.html">Persondata</a>') == 1
# To ting med samme navn i koden overskriver hinanden eller stopper hele siden
navne = re.findall(r"^(?:const|let|class|(?:async )?function) ([\w$]+)", kode, re.M)
assert len(navne) == len(set(navne)), "Samme navn to gange: " + ", ".join(sorted({n for n in navne if navne.count(n) > 1}))
if "--robot" in sys.argv:
    Path(sys.argv[sys.argv.index("--robot") + 1]).write_text(ud); sys.exit()
if "--tjek" in sys.argv:
    if (her / "index.html").read_text() != ud:
        sys.exit("index.html passer ikke med delene i kilde/. Kør: python3 byg_index.py")
    print("index.html passer med delene")
else:
    (her / "index.html").write_text(ud)
    print(f"index.html: {len(ud.encode()) // 1024} KB")
