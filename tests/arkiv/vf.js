const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[320],[390],[1300]].map(async([w])=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true,hasTouch:w<500});const p=await c.newPage();p.setDefaultTimeout(9000);const f=[],o=[];let u='';p.on('pageerror',e=>f.push(e.message));p.on('request',r=>{if(/radar_alle/.test(r.url()))u=decodeURIComponent(r.url())});
const n=s=>p.locator(s+' [role=option]').count(),svar=async()=>{await p.waitForTimeout(3500);return(await p.locator('main:visible').innerText()).match(/Viser .*?af [\d.]+/)?.[0]+' | '+(await p.locator('#krav').innerText()).replace(/\n/g,' ')};
try{if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#soeg');await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelector('.kravboks').open=true);
await p.click('#branche');await p.waitForTimeout(500);o.push('grupper '+await n('#brancheForslag'));
await p.locator('#brancheForslag [role=option]',{hasText:'Bygge og anlæg'}).click();await p.waitForTimeout(300);o.push('byg under '+await n('#brancheForslag'));await p.screenshot({path:`vf${w}a.png`});
await p.locator('#brancheForslag [role=option]').nth(0).click();o.push('tilbage '+await n('#brancheForslag'));await p.fill('#branche','transport');await p.waitForTimeout(300);o.push('transport '+await n('#brancheForslag'));
await p.fill('#branche','');await p.waitForTimeout(150);await p.evaluate(()=>document.activeElement.blur());await p.click('#udenQ');await p.waitForTimeout(400);o.push('uden '+await n('#udenQForslag'));await p.screenshot({path:`vf${w}b.png`});
await p.locator('#udenQForslag [role=option]').nth(0).click();o.push(await svar());
await p.click('#udenQ');await p.fill('#udenQ','foren');await p.waitForTimeout(300);await p.locator('#udenQForslag [role=option]').nth(0).click();o.push(await svar());
await p.click('#udenQ');await p.fill('#udenQ','tand');await p.waitForTimeout(300);await p.screenshot({path:`vf${w}c.png`});await p.press('#udenQ','ArrowDown');await p.press('#udenQ','Enter');o.push(await svar());
for(const x of ['UDL','REST']){await p.selectOption('#form',x);o.push(x+' '+await svar())}o.push('bred '+await p.evaluate(()=>document.documentElement.scrollWidth));
}catch(x){o.push('STOP '+x.message.slice(0,200))}console.log(w,o.join('\n  '),'\n  FEJL',f.join());await c.close()}));await b.close()})()
