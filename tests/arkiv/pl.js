const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live',U='https://regnskabskompasset.dk/',W='./';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const T=await (await fetch('https://dczaokqolbcdsktqnjzk.supabase.co/storage/v1/object/public/toplister/toemrere.json')).json().catch(()=>null);
const l=T?.o['k-SILKEBORG'].res;const cvr=l?T.s[l.t[2][0]][0]:24256790;console.log('valgt',cvr,l&&[l.n,l.t[2][1]]);
await Promise.all([320,390,1240].map(async w=>{const L=(...a)=>console.log(w,...a);try{const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>L('FEJL',e.message));
if(!live)await p.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await p.goto(U);await p.waitForSelector('#tListe li a');L('bredde',await p.evaluate(()=>document.documentElement.scrollWidth));if(w==390)await p.screenshot({path:W+'pl1.png'});
for(const n of w==320?[cvr]:[cvr,24256790,22756214]){await p.goto(U+'?n='+n+'#'+n);await p.waitForSelector('#plads .plads');L(n,(await p.innerText('#plads')).replace(/\n+/g,' | '),await p.evaluate(()=>document.documentElement.scrollWidth));
if(w==390&&n==cvr){await p.screenshot({path:W+'pl2.png'});
await p.evaluate(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:async d=>{window.delt=d},configurable:true})});await p.click('#delplads');await p.waitForTimeout(800);const d=await p.evaluate(()=>new Promise(o=>{const f=new FileReader();f.onload=()=>o([f.result,window.delt.text]);f.readAsDataURL(window.delt.files[0])}));require('fs').writeFileSync(W+'pl3.png',Buffer.from(d[0].split(',')[1],'base64'));L('delt',d[1]);await p.click('#plads a');await p.waitForSelector('#tListe li a');L('liste',await p.innerText('#tTitel'))}}
}catch(e){L('STOP',e.message.slice(0,250))}}));await b.close()})()
