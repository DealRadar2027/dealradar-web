const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://127.0.0.1:8098/');await p.waitForTimeout(1200);
for(const v of['vaekst.desc','ansatte.desc','navn.asc']){await p.selectOption('#sorter',v);await p.waitForTimeout(1200);console.log(v,(await p.locator('#rows tr').first().innerText()).replace(/\n/g,' / '),'|',await p.textContent('#fejl'))}
await p.click('[data-p=vaekst]');await p.waitForTimeout(900);console.log('preset ->',await p.inputValue('#sorter'),e);await b.close()})()
