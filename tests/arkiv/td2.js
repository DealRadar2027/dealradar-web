const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[320,'','light'],[320,'#24256790','light'],[390,'','dark'],[390,'#soeg','dark'],[1300,'#soeg','light'],[768,'#soeg','light'],[320,'#soeg','light'],[390,'#24256790','light','regn']].map(async([w,h,m,x],i)=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true,colorScheme:m});const p=await c.newPage();const f=[];p.on('pageerror',e=>f.push(e.message));
try{await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/'+h,{timeout:25000});await p.waitForTimeout(6000);
if(h=='#soeg')await p.evaluate(()=>document.querySelector('.kravboks').open=true);
if(x){await p.locator('#sider, body').first().evaluate(()=>[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim()=='Regnskab')?.click());await p.waitForTimeout(14000)}
const o=await p.evaluate(()=>({bred:document.documentElement.scrollWidth,ud:[...document.querySelectorAll('.hb b,.kv b,.kravboks *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth-14||r.left<14)}).map(e=>e.textContent.slice(0,20)).slice(0,5),tab:(t=>t&&[t.scrollWidth,t.parentElement.clientWidth])([...document.querySelectorAll('table')].find(t=>t.offsetWidth))}));
await p.screenshot({path:`te${i}.png`,fullPage:true});console.log(w,h,JSON.stringify(o),'FEJL',f.join())}catch(e){console.log(w,h,'STOP',e.message.slice(0,150))}await c.close()}));await b.close()})()
