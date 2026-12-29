const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:760,height:480},permissions:['clipboard-read','clipboard-write']});const p=await c.newPage();
await p.route('https://regnskabskompasset.dk/**',r=>r.fulfill({path:ROD+'/'+new URL(r.request().url()).pathname.slice(1)}));
await p.goto('https://regnskabskompasset.dk/signatur.html');await p.click('#kopi');console.log(await p.textContent('#svar'));
console.log((await p.evaluate(async()=>{const i=await navigator.clipboard.read();return (await (await i[0].getType('text/html')).text())})).slice(0,900));
await p.screenshot({path:'sig.png'});await p.setViewportSize({width:360,height:600});console.log('bred',await p.evaluate(()=>document.documentElement.scrollWidth));await b.close()})()
