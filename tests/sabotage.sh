#!/bin/bash
# Prøver, om de kritiske tests opdager fejl. Laver en kopi af siden, ødelægger én ting ad gangen og kræver, at testene fejler.
# Browserens regler (CSP) bliver fjernet i kopien, ellers ville de stoppe koden, før testene ser fejlen.
# Den rigtige side bliver ikke rørt. Kør: bash tests/sabotage.sh
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); ind=0
proev(){ # navn, hvad der findes, hvad det bliver til, hvilken test der skal opdage det
  local D="$T/$1"; mkdir -p "$D"; cp index.html persondata.html vilkaar.html kort.json inter.woff2 kompas.png ikon.png "$D/"
  F="$2" N="$3" python3 -c "import os,re,sys;p=sys.argv[1];s=open(p).read();a=os.environ['F'];assert a in s,'findes ikke længere: '+a;s=re.sub(r'<meta http-equiv=.Content-Security-Policy[^>]*>','',s);open(p,'w').write(s.replace(a,os.environ['N']))" "$D/index.html" || return 1
  if SIDE="$D" node --test --test-name-pattern="$4" tests/kritisk.test.js >"$T/$1.txt" 2>&1; then echo "IKKE OPDAGET: $1"; return 1; fi
  grep -q '^not ok' "$T/$1.txt" || grep -q 'fail [1-9]' "$T/$1.txt" || { echo "TESTEN KØRTE IKKE: $1"; return 1; }
  echo "opdaget: $1"; }
proev kodefejl 'visLogin(); vis();' 'visLogin(); findesIkke();' 'Alle sider' & P1=$!
proev kroner ' + " t.DKK"' ' + " kr."' 'Tal:' & P2=$!
proev cpr 'if (harCpr(tekst))' 'if (false)' 'Watchlist' & P3=$!
wait $P1 || ind=1; wait $P2 || ind=1; wait $P3 || ind=1
proev noegle '</body>' '<!-- sb_secret_opdigtet --></body>' 'hemmelige' & P1=$!
proev udenlogin 'const login = () => laes(LOGIN);' 'const login = () => ({a:"x"});' 'Uden login' & P2=$!
wait $P1 || ind=1; wait $P2 || ind=1
rm -rf "$T"; exit $ind
