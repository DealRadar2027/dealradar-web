const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([390,1440].map(async w=>{const f=[];try{const c=await b.newContext({viewport:{width:w,height:844},ignoreHTTPSErrors:true}),p=await c.newPage();p.on('pageerror',e=>f.push(e.message.slice(0,120)));
await p.addInitScript(()=>{try{localStorage.hjem='k-SILKEBORG'}catch{}});await p.goto('https://regnskabskompasset.dk/');await p.waitForTimeout(3500);
for(let y=0;y<9;y++){await p.mouse.wheel(0,1400);await p.waitForTimeout(350)}
console.log(w,'AFSNIT',await p.evaluate(()=>[...document.querySelectorAll('#forside section,#forside .boks,#forside>div')].filter(x=>x.offsetHeight>40&&x.querySelector('h2,h3')).map(x=>(x.id||'-')+': '+x.querySelector('h2,h3').innerText.slice(0,60)).join('\n   ')));
console.log(w,'MENU',await p.evaluate(()=>[...document.querySelectorAll('nav a, dialog a, dialog button, .menu a')].map(x=>x.textContent.trim().replace(/\s+/g,' ').slice(0,32)).filter((x,i,a)=>x&&a.indexOf(x)===i).join(' | ')),f)
await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`alt${w}.png`,fullPage:true});
}catch(e){console.log('STOP',e.message.slice(0,200))}}));await b.close()})()
