const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1440].map(async w=>{const o=[],f=[];try{const c=await b.newContext({viewport:{width:w,height:844},ignoreHTTPSErrors:true}),p=await c.newPage();p.on('pageerror',e=>f.push(e.message.slice(0,150)));
if(!live)await p.route(u=>u.hostname=='regnskabskompasset.dk'&&u.pathname=='/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
await p.goto('https://regnskabskompasset.dk/');await p.waitForTimeout(3500);
const se=async n=>o.push(n+': '+await p.evaluate(()=>{const L=document.querySelector('#linje');return L.hidden?'skjult':document.querySelector('#linjeHvor').textContent+' '+L.querySelectorAll('ul:first-child li').length+' '+L.querySelector('li')?.innerText.replace(/\s+/g,' ')+' '+L.className+' '+Math.round(L.querySelector('ul').offsetWidth)+'/'+document.querySelector('.lrude').offsetWidth}));
await se('start');for(const k of ['k-SILKEBORG','k-SAMSØ','r-midtjylland','dk','k-SILKEBORG']){await p.selectOption('#tSted',k).catch(e=>o.push('X'+k));await p.waitForTimeout(1300);await se(k)}
await p.evaluate(()=>{document.querySelector('#linje').scrollIntoView({block:'center'})});await p.waitForTimeout(400);await (await p.$('#linje')).screenshot({path:`li${w}.png`});o.push('over '+await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
}catch(e){o.push('STOP '+e.message.slice(0,200))}console.log(w,o.join('\n   '),'FEJL',f)}));await b.close()})()
