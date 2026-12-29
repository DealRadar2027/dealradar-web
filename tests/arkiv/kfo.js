const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[390,'light'],[1300,'light'],[1300,'dark']].map(async([w,m])=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true,colorScheme:m});const p=await c.newPage();const f=[];p.on('pageerror',e=>f.push(e.message));try{
if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#29400997');const e=p.locator('.fortalt');await e.waitFor({timeout:20000});await p.waitForTimeout(3000);await e.locator('summary').click();
console.log(w,m,await e.evaluate(x=>{const s=getComputedStyle(x),l=getComputedStyle(x.querySelector('li'));return[s.backgroundColor,l.color,l.textAlign].join(' | ')}),(await e.innerText()).slice(0,260).replace(/\n/g,' / '),'FEJL',f.join());await e.screenshot({path:`kfo${w}${m}.png`})}catch(x){console.log(w,m,'STOP',x.message.slice(0,150))}}));await b.close()})()
