const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const U='https://regnskabskompasset.dk';
const go=async w=>{const p=await b.newPage({viewport:{width:w,height:844}});const f=[];p.on('pageerror',e=>f.push(e.message));try{
await p.goto(U+'/liste/toemrere-silkeborg');const pad=await p.evaluate(()=>getComputedStyle(document.querySelector('main')).paddingTop);await p.click('.l a');await p.waitForURL('**/virksomhed/*');const n=await p.innerText('h1');
const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);await p.click('a.k');await p.waitForSelector('#firma h2',{timeout:20000});await p.waitForTimeout(3000);
console.log(w,pad,n,'->',await p.innerText('#firma h2'),'bred',o,'fejl',f.length);
await p.goto(U+'/');console.log(w,'forside',await p.locator('footer a',{hasText:'Alle områder'}).count());const r=await p.goto(U+'/virksomhed/99999999');console.log(w,r.status(),await p.innerText('h1'))}catch(e){console.log(w,'STOP',e.message.slice(0,200))}};
await Promise.all([320,390,1240].map(go));await b.close()})()
