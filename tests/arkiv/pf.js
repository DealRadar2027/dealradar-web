const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[320,'light'],[390,'light'],[768,'light'],[1300,'light']].map(async([w,m])=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true,hasTouch:w<500});const p=await c.newPage();const f=[],o=[];p.on('pageerror',e=>f.push(e.message));try{
if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#29400997');await p.locator('#pFaner').waitFor({timeout:20000});await p.waitForTimeout(3500);await p.screenshot({path:`pf${w}a.png`});
o.push('faner y='+await p.evaluate(()=>Math.round(document.querySelector('#pFaner').getBoundingClientRect().top)),'histknap '+await p.locator('#histKnap').isVisible());
await p.click('#alletal');await p.waitForSelector('#helregn table',{timeout:15000});await p.waitForTimeout(700);o.push('valgt '+await p.locator('[role=tab][aria-selected=true]').innerText());await p.screenshot({path:`pf${w}b.png`});
o.push('tabel y='+await p.evaluate(()=>Math.round(document.querySelector('#helregn table').getBoundingClientRect().top)));
await p.click('#pf-ejere b');o.push('ejere '+await p.locator('#pp-ejere').isVisible());await p.press('#pf-ejere','ArrowRight');o.push('pil '+await p.locator('#pp-noter').isVisible());await p.press('#pf-noter','ArrowRight');o.push('rundt '+await p.locator('#ovs').isVisible(),'bred '+await p.evaluate(()=>document.documentElement.scrollWidth));
}catch(x){o.push('STOP '+x.message.slice(0,200))}console.log(w,o.join(' ~ '),'FEJL',f.join());await c.close()}));await b.close()})()
