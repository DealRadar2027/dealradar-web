const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live',U='https://regnskabskompasset.dk/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1240].map(async w=>{const p=await b.newPage({viewport:{width:w,height:900}}),L=[],off=[];p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live){await p.route(u=>u.host=='regnskabskompasset.dk'&&u.pathname=='/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
await p.route(/offentliggjort=/,async r=>{const u=new URL(r.request().url());off.push(...u.searchParams.getAll('offentliggjort'));u.searchParams.delete('offentliggjort');await r.fulfill({response:await r.fetch({url:u.toString()})})})}
const info=()=>p.innerText('#info'),klar=async()=>{await p.waitForFunction(()=>!/Henter/.test(document.querySelector('#info').textContent)&&document.querySelector('#info').textContent,null,{timeout:25000});await p.waitForTimeout(300)};
const skriv=async t=>{await p.fill('#q','');await p.type('#q',t,{delay:15});await p.waitForTimeout(2600);return p.locator('#qForslag li').allInnerTexts()};
try{await p.goto(U+'?t='+Math.random()+'#soeg');await p.waitForSelector('#q');await klar();
for(const q of ['Priw','Priwai','39 74 71 97','3974'])L.push(q+' → '+(await skriv(q)).map(x=>x.replace(/\n/g,' ')).join(' | ').slice(0,q=='3974'?900:120));
await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await p.waitForTimeout(500);await klar();L.push('se alle: '+await info()+' krav '+await p.innerText('#krav'));
L.push('CVR ok '+(await (async()=>{await p.fill('#q','39747198');await p.keyboard.press('Escape');await p.click('#f button[type=submit]');await p.waitForTimeout(400);await klar();return info()})()));
await p.click('[data-p=nye]');await p.waitForTimeout(400);await p.fill('#sted','Silkeborg');await p.click('#f button[type=submit]');await p.waitForTimeout(400);await klar();await p.waitForTimeout(1500);L.push('7 dage: '+await info()+' | '+await p.innerText('#krav')+' | '+[...new Set(off)]);
if(live){L.push('datoer '+await p.evaluate(()=>document.querySelectorAll('#rows tr').length))}
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED');await p.screenshot({path:`t2-${w}.png`});
await p.goto(U+'?p=1#39747197');await p.waitForSelector('#firma .tal');L.push('profil: '+(await p.innerText('#firma')).match(/Nyeste regnskab[\s\S]{0,70}/)[0].replace(/\n+/g,' | '));
}catch(e){L.push('STOP '+e.message.slice(0,250))}console.log(w,w==390?L.join('\n'):L.filter(x=>/JSFEJL|STOP|BRED|profil|7 dage/.test(x)).join(' ; '))}));await b.close()})()
