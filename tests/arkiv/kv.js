const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');const live=process.argv[2]==='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const html=fs.readFileSync(ROD+'/index.html');
await Promise.all([[390,'20096098'],[1300,'32562361'],[320,'45349918'],[1300,'54562519'],[390,'41949031']].map(async([w,c])=>{const L=[];try{const p=await b.newPage({viewport:{width:w,height:1000}});p.setDefaultTimeout(15000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live)await p.route(u=>u.hostname==='regnskabskompasset.dk'&&u.pathname==='/',r=>r.fulfill({body:html,contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#'+c);await p.click('#pf-regnskab');await p.waitForSelector('.hrt');const R=async()=>(await p.innerText('#hrT tbody tr:last-child')).replace(/\s+/g,' ');
const N=async()=>p.$$eval('#helregn>.note',a=>a.map(x=>x.innerText.slice(0,70)).join(' | '));L.push(await R());
if(await p.locator('#hrByt').count()){await p.click('#hrByt');L.push('byt: '+(await p.innerText('.hrk'))+' '+await R());}
if(w>1000)await p.selectOption('#hrA','5');L.push(await N());await p.locator('#helregn').screenshot({path:`kv-${c}.png`});
for(const d of await p.$$eval('.hrf button',b=>b.map(x=>x.dataset.d))){await p.click(`.hrf [data-d=${d}]`);const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)L.push(d+' BRED '+o);if(d==='noter')L.push(await N());if(d==='noegle')L.push('minusnul '+/[-−]0,0/.test(await p.innerText('#hrT')))}
}catch(e){L.push('STOP '+e.message.slice(0,150))}console.log(w,c,L.join(' ; '))}));await b.close()})()
