const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const W=ROD+'/',T='../data/top/',U='https://dealradar2027.github.io/dealradar-web/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const lav=async(navn,mobil,fn)=>{const c=await b.newContext(mobil?{viewport:{width:mobil,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1240,height:900},deviceScaleFactor:2});const p=await c.newPage();p.on('pageerror',e=>console.log(navn,'JSFEJL',e.message));p.on('console',m=>m.type()=='error'&&console.log(navn,'KONSOL',m.text().slice(0,150)));
await p.route(/dealradar-web\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));try{await fn(p)}catch(e){console.log(navn,'STOP',e.message.slice(0,300))}};
const vent=p=>p.waitForTimeout(500);const br=p=>p.evaluate(()=>document.documentElement.scrollWidth),tit=p=>p.evaluate(()=>[document.querySelector('#tTitel').textContent,document.querySelector('#tAntal').textContent,document.querySelectorAll('#tListe li').length,location.hash]);
await Promise.all([
lav('mobil',390,async p=>{await p.goto(U);await p.waitForSelector('#tListe li');console.log('mobil',await br(p),await tit(p));await p.waitForTimeout(900);await p.screenshot({path:'live-m1.png'});await p.screenshot({path:'live-m1f.png',fullPage:true});
 await p.selectOption('#tBranche','toemrere');await p.selectOption('#tSted','k-SILKEBORG');await p.tap('[data-m=ek]');await p.waitForFunction(()=>/Tømrere.*Silkeborg/.test(document.querySelector('#tTitel').textContent));console.log('valg',await tit(p));await p.evaluate(()=>scrollTo(0,430));await p.waitForTimeout(200);await p.screenshot({path:'live-m2.png'});
 await p.locator('#tListe a').nth(2).tap();await p.waitForSelector('#firma h2');console.log('firma',await p.textContent('#firma h2'));await p.tap('.tilbage');await p.waitForTimeout(500);console.log('tilbage',await tit(p));
 await p.tap('#logo');await p.waitForTimeout(400);console.log('logo',await tit(p));
 await p.fill('#findq','jysk');await p.tap('#find button');await p.waitForFunction(()=>/Viser/.test(document.querySelector('#info').textContent),{timeout:9000});console.log('find',await p.textContent('#info'),await p.textContent('#krav'),await br(p));}),
lav('smal',320,async p=>{await p.goto(U+'#top/biler/jylland/vr');await p.waitForSelector('#tListe li');console.log('320',await br(p),await tit(p));}),
lav('pc',0,async p=>{await p.goto(U+'#top/restauranter/k-AARHUS/res');await p.waitForSelector('#tListe li');await p.waitForTimeout(600);console.log('pc',await br(p),await tit(p));await p.screenshot({path:'live-pc1.png'});
 await p.click('[data-o=fyn]');await p.waitForTimeout(400);console.log('fyn',await tit(p),await p.locator('path.valgt').count());await p.click('path[data-o="k-SILKEBORG"]');await p.waitForTimeout(400);console.log('kort',await tit(p));
 await p.click('.faner a:nth-child(2)');await p.waitForFunction(()=>/Viser/.test(document.querySelector('#info').textContent),{timeout:9000});console.log('soeg',await p.textContent('#info'),'tabel',await p.evaluate(()=>{const s=document.querySelector('.scroll');return [s.clientWidth,s.scrollWidth]}));
 await p.fill('#branche','tømrer');await p.fill('#sted','aarhus');await p.click('#f .btn');await p.waitForFunction(()=>/Typisk/.test(document.querySelector('#kMedian').textContent),{timeout:9000});console.log(await p.textContent('#info'),await p.textContent('#kMedian'));await p.screenshot({path:'live-pc2.png'});
 await p.click('.faner a:nth-child(3)');await p.waitForTimeout(300);await p.screenshot({path:'live-pc3.png'});})]);
await b.close()})()
