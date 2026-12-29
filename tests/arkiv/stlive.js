const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',W='./';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([390,1240].map(async w=>{const L=(...a)=>console.log(w,...a);try{const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>L('FEJL',e.message));
await p.goto(U);await p.waitForSelector('#tListe li a');L((await p.innerText('#tListe')).replace(/\n+/g,' | ').slice(0,900),await p.evaluate(()=>document.documentElement.scrollWidth));if(w==390)await p.locator('.topboks').screenshot({path:W+'stl.png'});
for(const c of w==390?[24256790,22756214]:[10403782,24246930,54562519]){await p.goto(U+'?n='+c+'#'+c);await p.waitForSelector('#firma .tal');L(c,(await p.innerText('#firma')).split('Hvad betyder')[0].replace(/\n+/g,' | ').slice(0,900))}
}catch(e){L('STOP',e.message.slice(0,200))}}));await b.close()})()
