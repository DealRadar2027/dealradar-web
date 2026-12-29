const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[320,'lys'],[390,'moerk'],[768,'lys'],[1024,'moerk'],[1440,'lys']].map(async([w,t])=>{const n=w+t,f=[],o=[];try{const p=await b.newPage({viewport:{width:w,height:844},ignoreHTTPSErrors:true});p.on('pageerror',e=>f.push(e.message));await p.addInitScript(t=>{localStorage.setItem('tema',t);if(!localStorage.getItem('hjem'))localStorage.setItem('hjem','k-SILKEBORG')},t);
if(!live)await p.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(ROD+'/index.html','utf8')}));
const pc=w>=760;const nav=[];for(let i=0;i<3;i++){await p.goto('https://regnskabskompasset.dk/?'+i);await p.waitForSelector('.sknavn',{timeout:20000});nav.push(await p.textContent('.sknavn'))}o.push(nav.join('>'));if(new Set(nav).size<3)f.push('SAMME');
const br=async s=>{const x=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(x>0)f.push('BRED '+s+x)};await br('f');
await p.waitForTimeout(800);const aabn=async()=>{if(pc)await p.click('#skufKnap');else{await p.click('#bund [data-b=menu]');await p.waitForSelector('#menuFold');if(!await p.isVisible('#menuHop'))await p.click('#menuFold')}};
await aabn();await p.waitForTimeout(350);await br('m');await p.screenshot({path:`me-${n}.png`,fullPage:!pc});
if(pc){await p.keyboard.press('Escape');if(await p.evaluate(()=>skuffe.open))f.push('ESC');}
for(const [id,fraFirma] of [['kamp'],['toplister'],['loeb'],['spil'],['forstaa'],['nye',1],['duel'],['plus']]){if(fraFirma){await p.evaluate(()=>location.hash='#26642469');await p.waitForSelector('#firma h2, #firma h1',{timeout:15000})}
await aabn();await p.click((pc?'#skufHop':'#menuHop')+` [data-hop=${id}]`);await p.waitForTimeout(3600);const y=await p.evaluate(i=>{const e=document.getElementById(i);return [Math.round(e.getBoundingClientRect().top),e.hidden,Math.round(document.documentElement.scrollHeight-innerHeight-scrollY)]},id);o.push(id+':'+y[0]);if(y[1]||(Math.abs(y[0]-16)>8&&y[2]>5))f.push('HOP '+id+' '+y)}
o.push(p.url().slice(28));await p.goBack();await p.waitForTimeout(500);
}catch(e){f.push('STOP '+e.message.slice(0,250))}console.log(n,o.join(' ~ '),'\nFEJL',f.join(' ; ')||'ingen')}));await b.close()})()
