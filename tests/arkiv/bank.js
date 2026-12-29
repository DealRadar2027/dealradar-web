const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live',U='https://regnskabskompasset.dk/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1240].map(async w=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:false});const p=await c.newPage(),L=[];p.on('pageerror',e=>L.push('JSFEJL '+e.message));
try{if(!live){await p.route(u=>u.host=='regnskabskompasset.dk'&&u.pathname=='/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
await p.route(/rest\/v1\/radar_alle\?select=\*/,async r=>{const x=await r.fetch();const j=await x.json();if(j[0]?.cvr_nummer==61126228)Object.assign(j[0],{resultat:23037000,egenkapital:181162000,balance:3753911000,soliditet:4.8,periode_slut:'2025-12-31',klasse:'IFRS'});await r.fulfill({json:j})})}
await p.goto(U+'#61126228');await p.waitForSelector('#firma h3',{timeout:20000});await p.waitForTimeout(2500);const t=await p.innerText('#firma');L.push(t.slice(0,1500).replace(/\n+/g,' | '));
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED');await p.screenshot({path:`bank-${w}.png`,fullPage:w!=1240});
await p.goto(U+'?x=1#top/banker/dk/res');await p.waitForTimeout(2500);L.push((await p.innerText('#tTitel'))+' '+(await p.innerText('#tAntal'))+' '+(await p.innerText('#tListe')).replace(/\n+/g,' ').slice(0,500));await p.locator('#tTitel').scrollIntoViewIfNeeded();await p.screenshot({path:`bankl-${w}.png`});
await p.goto(U+'?x=2#13590400');await p.waitForSelector('#firma .tal',{timeout:20000});L.push(/Bruttofortjeneste/.test(await p.innerText('#firma'))?'almindelig ok':'BRUTTO MANGLER');
}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(w,w==390?L.join('\n'):L.filter(x=>/JSFEJL|STOP|BRED|ok|MANGLER/.test(x)).join(' '))}));await b.close()})()
