const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();const U='http://127.0.0.1:8098/';
const one=async(n,vp,sc)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:sc,acceptDownloads:true});const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));const w=()=>p.waitForTimeout(1200);
const st=async t=>console.log(n,t,'|',await p.textContent('#krav'),'|',await p.textContent('#info'),'|',await p.textContent('#mere'),'| ekstra',await p.isVisible('#ekstra'),'| bredde',await p.evaluate(()=>document.documentElement.scrollWidth));
await p.goto(U);await w();await st('start');await p.fill('#branche','tømrer');await p.fill('#sted','aarhus');await p.click('.btn[type=submit]');await w();await st('søg');await p.screenshot({path:'ny-'+n+'.png'});
const[d]=await Promise.all([p.waitForEvent('download'),p.click('#csv')]);await d.saveAs('ud'+n+'.csv');const l=fs.readFileSync('ud'+n+'.csv','utf8').split('\n');console.log(n,'csv',l.length-1,'beskyttede',l.filter(x=>/;true;/.test(x)).length);
await p.click('#mere');await p.fill('#minAns','5');await p.check('#skjul');await p.click('.btn[type=submit]');await w();await st('ekstra');await p.click('#mere');await st('lukket');
await p.click('[data-p=vaekst]');await w();await st('vækst');await p.click('#nulstil');await w();await st('nulstil');
await p.locator('#rows a').first().click();await w();await p.click('#gem');await p.click('.tilbage');await w();await p.click('[data-p=gemte]');await w();await st('gemte');
await p.goto(U+'#10000600');await w();console.log(n,'beløb over kant',await p.evaluate(()=>{const k=document.querySelector('#lign .boks').getBoundingClientRect().right;return[...document.querySelectorAll('.lign .n')].filter(x=>x.getBoundingClientRect().right>k).length}),'antal',await p.locator('.lign li').count(),e)};
await Promise.all([one('mobil',{width:390,height:844},2),one('pc',{width:1280,height:800},1)]);await b.close()})()
