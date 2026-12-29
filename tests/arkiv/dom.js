const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>console.log('JSFEJL',e.message));p.on('console',m=>m.type()=='error'&&console.log('KONSOL',m.text().slice(0,160)));
try{await p.goto(U);await p.waitForSelector('#tListe li',{timeout:12000});console.log('toplister',await p.locator('#tListe li').count(),'kort',await p.locator('#kort path').count());
await p.goto(U+'#19685039');await p.waitForFunction(()=>/Direktion|Bestyrelse|Ejere/.test(document.querySelector('#ejere')?.innerText||''),{timeout:12000});console.log('ejere ok',await p.textContent('#firma h2'));
await p.goto(U+'#soeg');await p.fill('#branche','tømrer');await p.fill('#sted','aarhus');await p.click('#f .btn');await p.waitForFunction(()=>/Viser/.test(document.querySelector('#info').textContent),{timeout:12000});console.log(await p.textContent('#info'));
await p.goto(U+'persondata.html');console.log(await p.title());
}catch(e){console.log('STOP',e.message.slice(0,200))}await b.close()})()
