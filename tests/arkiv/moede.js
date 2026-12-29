const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all(['45349918','20096098','54562519','47458714','32562361'].map(async c=>{const L=['== '+c];try{const w=c==='54562519'?390:1300;const p=await b.newPage({viewport:{width:w,height:1000}});p.setDefaultTimeout(20000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
await p.goto('https://regnskabskompasset.dk/#'+c);await p.waitForSelector('#pf-regnskab');await p.waitForTimeout(2500);const T=async s=>(await p.innerText(s)).replace(/\s+/g,' ');
L.push('TOP '+(await T('#firma')).slice(0,1300));await p.screenshot({path:`mo-${c}.png`});
await p.click('#pf-regnskab');await p.waitForSelector('#helregn .hrf');L.push('REGN '+(await T('#pp-regnskab')).slice(0,1100));L.push('NOTER '+(await p.$$eval('#helregn>.note',a=>a.map(x=>x.innerText).join(' | '))));
await p.locator('#helregn').screenshot({path:`mo-${c}-r.png`});await p.click('.hrf [data-d=noegle]');L.push('NOEGLE '+(await T('#hrT tbody')).slice(0,500));
if(await p.locator('.hrf [data-d=noter]').count()){await p.click('.hrf [data-d=noter]');L.push('NOTETAL '+(await T('#hrT tbody')).slice(0,250))}
if(await p.locator('#hrK').count()){L.push('valg '+(await T('#hrK')))}
await p.click('#pf-ejere');await p.waitForTimeout(3500);L.push('EJERE '+(await T('#pp-ejere')).slice(0,420));
}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(L.join('\n'))}));await b.close()})()
