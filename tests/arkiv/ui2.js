const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://127.0.0.1:8098/');await p.waitForTimeout(1500);
await p.click('#nulstil');await p.fill('#branche','vvs');await p.click('.btn');await p.click('[data-c=branche]');await p.waitForTimeout(2500);
const f=()=>p.evaluate(()=>{const r=[...document.querySelectorAll('#rows tr')];return{n:r.length,unik:new Set(r.map(x=>x.querySelector('.meta').textContent)).size,medRegnskab:r.filter(x=>x.lastElementChild.textContent).length,links:r.filter(x=>x.querySelector('a')).length}});
console.log(await f());await p.click('#flere');await p.waitForTimeout(2000);console.log(await f(),await p.textContent('#info'),e);await b.close()})()
