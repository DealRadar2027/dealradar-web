"""Laver billederne, der ses, når en side bliver delt. De har ingen tal, så de bliver aldrig for gamle.
Kør, når der kommer et nyt område eller et nyt ord:  NODE_PATH=$(npm root -g) python3 -B lav_deling.py
Uden nye billeder stopper byg_sider.py, hvis en side peger på et billede, der mangler."""
import json
import subprocess
import tempfile
from pathlib import Path

import byg_sider as b
import ordbog
import pulsen

brancher = b.hent("brancher.json")
kommuner = sorted({r[2:] for r in b.hent("alle.json")["o"] if r.startswith("k-")})
B = [("forside", "Find og forstå danske virksomhedsregnskaber", "Gratis og uden login"), ("skole", "Regnskabsskolen", "Lær at læse et regnskab med opgaver og facit"), ("firma", "Se regnskabet forklaret", "Årets resultat, egenkapital og nøgletal"),
     ("danmark", "Danske virksomheder", "Toplister, brancher og kommuner"), ("analyse", "Analyser af dansk erhvervsliv", "Tal, som alle må citere"), ("ordbog", "Regnskabsordbog", "Svære ord forklaret enkelt")] \
    + [("kommune-" + b.adresse(k), "Virksomheder i " + b.pynt(k), "Overskud, brancher og nye virksomheder") for k in kommuner] \
    + [("region-" + g[2:], "Virksomheder i " + n, "Overskud, brancher og nye virksomheder") for g, n in b.REGION.items()] \
    + [("branche-" + x[0], x[1], "Toplister og typiske regnskaber") for x in brancher if x[0] != "alle"] + [("ordbog-" + o[0], o[1], "Forklaret enkelt i Regnskabsordbogen") for o in ordbog.ORD] \
    + [(k, n, "Med rigtige tal fra årsrapporter" if k.startswith("skole") else "Historier om danske virksomheder" if k == "pulsen" else "Erhvervspulsen. Se listen og kilden") for k, n in pulsen.BILLED.items()]
JS = """const {chromium}=require('playwright'),fs=require('fs');(async()=>{const [f,ud]=process.argv.slice(2),B=JSON.parse(fs.readFileSync(f+'/b.json')),b=await chromium.launch(),e=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const L=fs.readFileSync(f+'/logo.svg','utf8'),I=fs.readFileSync('inter.woff2').toString('base64');
await Promise.all([0,1,2,3].map(async n=>{const p=await b.newPage({viewport:{width:1200,height:630}});await p.setContent(`<style>@font-face{font-family:I;src:url(data:font/woff2;base64,${I});font-weight:100 900}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#101F35;color:#fff;font-family:I;padding:70px 80px;position:relative;overflow:hidden}.l{display:flex;align-items:center;gap:20px;font-size:38px;font-weight:700}.l svg{width:62px;height:62px}.l b{color:#D8C3A0;font-weight:700}h1{position:absolute;left:80px;right:80px;top:210px;font-size:84px;line-height:1.08;letter-spacing:-.025em;overflow-wrap:break-word}p{position:absolute;left:80px;bottom:66px;font-size:36px;color:#D8C3A0}i{position:absolute;left:0;bottom:0;width:100%;height:14px;background:#D8C3A0}</style><div class=l>${L}<span>Regnskabs<b>kompasset</b></span></div><h1></h1><p></p><i></i>`);await p.evaluate(()=>document.fonts.ready);
for(let i=n;i<B.length;i+=4){await p.evaluate(([t,u])=>{const h=document.querySelector('h1');h.textContent=t;document.querySelector('p').textContent=u;let s=84;do h.style.fontSize=s+'px';while((h.scrollHeight>290||h.scrollWidth>h.clientWidth)&&--s>40)},B[i].slice(1));await p.screenshot({path:ud+'/'+B[i][0]+'.png'})}}));await b.close()})()"""
if __name__ == "__main__":
    ud = Path("deling")
    ud.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        (Path(t) / "b.json").write_text(json.dumps(B))
        (Path(t) / "logo.svg").write_text(b.LOGO)
        (Path(t) / "l.js").write_text(JS)
        subprocess.run(["node", str(Path(t) / "l.js"), t, str(ud)], check=True)
    from PIL import Image
    for f in ud.glob("*.png"):   # få farver, så billederne fylder en fjerdedel
        Image.open(f).convert("RGB").quantize(32, dither=0).save(f, optimize=True)
    print(len(B), "billeder,", round(sum(f.stat().st_size for f in ud.glob("*.png")) / 1e6, 1), "MB")
