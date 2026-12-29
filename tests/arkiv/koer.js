// Den fulde testpakke: de gamle browsertests, der stadig passer til siden.
//   node tests/arkiv/koer.js            alle i aktuelle.txt
//   node tests/arkiv/koer.js wl kod     kun dem, du nævner
// De tager index.html herfra, men læser rigtige, åbne tal fra databasen. De skriver ikke i den.
// Kun to ad gangen, så databasen ikke bliver belastet. Brug den ikke, mens de natlige kørsler er i gang.
const {spawn} = require("child_process"), fs = require("fs"), path = require("path"), ud = path.join(__dirname, "ud"); fs.mkdirSync(ud, {recursive:true});
const alle = process.argv.length > 2 ? process.argv.slice(2) : fs.readFileSync(path.join(__dirname, "aktuelle.txt"), "utf8").split("\n").map(x => x.trim()).filter(x => x && !x.startsWith("#")), ko = [...alle], fejl = [];
const FEJL = /STOP|JSFEJL|^\w*Error:|Timeout \d+ms/m;
const en = n => new Promise(klar => {
  const t = Date.now(), p = spawn(process.execPath, [path.join(__dirname, n + ".js")], {cwd:ud, env:{HTTPS_PROXY:"", ...process.env}}); let s = "", stop = setTimeout(() => { s += "\nSTOP: over 90 sekunder"; p.kill("SIGKILL"); }, 90000);
  p.stdout.on("data", x => s += x); p.stderr.on("data", x => s += x);
  p.on("close", k => { clearTimeout(stop); const ok = k === 0 && !FEJL.test(s); if (!ok) fejl.push(n); fs.writeFileSync(path.join(ud, n + ".txt"), s); console.log(`${ok ? "ok  " : "FEJL"} ${n} ${Math.round((Date.now() - t) / 1000)} s${ok ? "" : ": " + (s.match(/.*(STOP|JSFEJL|Error:|Timeout).*/)?.[0] || "kode " + k).trim().slice(0, 160)}`); klar(); });
});
const arbejder = async () => { while (ko.length) await en(ko.shift()); };
Promise.all([arbejder(), arbejder()]).then(() => { console.log(`\n${alle.length - fejl.length} af ${alle.length} bestod.${fejl.length ? " Se tests/arkiv/ud/ for: " + fejl.join(", ") : ""}`); process.exit(fejl.length ? 1 : 0); });
