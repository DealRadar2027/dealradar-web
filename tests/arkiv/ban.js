const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1300].map(async w=>{const L=[w],c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true,acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
try{if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#soeg');await p.waitForSelector('#rows a');await p.evaluate(()=>document.querySelectorAll('details.kravboks').forEach(d=>d.open=true));
for(const v of ['Jyske Bank','AL Sydbank','*']){await p.selectOption('#bank',v);await p.waitForTimeout(2500);L.push(v+': '+await p.innerText('#info')+' | '+(await p.innerText('#krav')).replace(/\n/g,' '))}
L.push('note '+await p.isVisible('#bankNote'));await p.locator('#f').screenshot({path:`ba${w}.png`});
const h=await p.locator('#rows a').first().getAttribute('href');await p.goto('https://regnskabskompasset.dk/'+h);await p.waitForSelector('.fakta');L.push((await p.innerText('.fakta')).replace(/\n/g,' | '));
await p.goto('https://regnskabskompasset.dk/#soeg');await p.waitForTimeout(1500);await p.click('#nulstil');await p.waitForTimeout(800);L.push('efter nulstil '+await p.isVisible('#bankNote'));L.push('husket: '+await p.inputValue('#bank'),'BRED '+await p.evaluate(()=>document.documentElement.scrollWidth))}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(L.join('\n  '))}));await b.close()})()
