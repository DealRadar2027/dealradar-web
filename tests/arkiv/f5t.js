const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live',U='https://regnskabskompasset.dk/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1280].map(async w=>{const L=[w],c=await b.newContext({viewport:{width:w,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
try{await p.goto(U+'#top/alle/k-SILKEBORG/res');await p.waitForSelector('#tListe li a');await p.selectOption('#tMaal','fem');await p.waitForFunction(()=>/fem år i træk/.test(document.querySelector('#tAntal').textContent));await p.waitForTimeout(600);
L.push(await p.innerText('#tKicker'),await p.innerText('#tAntal'),(await p.innerText('#tListe')).replace(/\s*\n\s*/g,' ').slice(0,700));L.push('bred',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));await (await p.$('#toplister')).screenshot({path:`f5t-${w}.png`});
L.push('minus-kort',(await p.innerText('#pListe')).replace(/\s*\n\s*/g,' ').slice(0,110));
await p.click('#tListe li a');await p.waitForSelector('#plads');await p.waitForTimeout(2500);L.push('PROFIL',(await p.innerText('#plads')).replace(/\s*\n\s*/g,' ').slice(0,260),'mærke:',await p.locator('#femaar .pille').count());
await p.goto(U+'?b#top/banker/dk/fem');await p.waitForTimeout(2000);L.push('BANK',await p.innerText('#tListe'));
await p.goto(U+'?c#top/toemrere/dk/fem/100');await p.waitForTimeout(3000);L.push('100:',await p.locator('#tListe li').count(),await p.innerText('#tAntal'));
}catch(e){L.push('STOP',e.message.slice(0,250))}console.log(w==390?L.join(' | '):[w,...L.filter(x=>/STOP|FEJL|true/.test(x))].join(' '))}));await b.close()})()
