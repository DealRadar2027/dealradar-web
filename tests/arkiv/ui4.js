const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();
const one=async(n,vp,sc)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:sc,acceptDownloads:true});const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://127.0.0.1:8098/');await p.waitForTimeout(1500);await p.fill('#q','Firma');await p.click('.btn');await p.waitForTimeout(1200);
console.log(n,await p.textContent('#info'),'kort synlig',await p.locator('.kort').first().isVisible(),'bredde',await p.evaluate(()=>document.documentElement.scrollWidth),'dato',await p.evaluate(()=>{const d=document.querySelector('#fra').getBoundingClientRect();return[d.right,d.height]}),e);
await p.fill('#fra','2025-01-01');
await p.fill('#q','10000001');await p.fill('#fra','');await p.click('.btn');await p.waitForTimeout(900);console.log(n,'flag:',(await p.locator('#rows td').first().innerText()).replace(/\n/g,' / '));
await p.fill('#q','Firma');await p.fill('#minAns','0');await p.click('.btn');await p.waitForTimeout(900);
const[d]=await Promise.all([p.waitForEvent('download'),p.click('#csv')]);await d.saveAs('ud4.csv');const l=fs.readFileSync('ud4.csv','utf8').split('\n');console.log('csv',l.length-1,l[0].slice(-20));
await p.click('[data-c=navn]');await p.waitForTimeout(900);await p.evaluate(()=>document.querySelector('main').scrollIntoView());await p.screenshot({path:n+'4.png'})};
await Promise.all([one('mobil',{width:390,height:700},1),one('pc',{width:1280,height:700},1)]);await b.close()})()
