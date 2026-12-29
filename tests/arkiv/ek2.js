const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1280].map(async w=>{const L=[w],mob=w<700,c=await b.newContext({viewport:{width:w,height:mob?844:900},hasTouch:mob,isMobile:mob}),p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
const n0=[];p.on('request',r=>{const m=r.url().match(/clever-api\?cvr=(\d+)$/);if(m)n0.push(m[1])});
const h2=async t=>p.waitForFunction(t=>document.querySelector('#fi h2')?.textContent===t&&!document.querySelector('#legale')?.textContent.includes('Henter'),t),bred=async n=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED '+n);const s=await p.evaluate(()=>[...document.querySelectorAll('#ejersti a,#ejersti button,a.er,#legale button')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<43.5).length);if(s)L.push('SMÅ '+s+' '+n)};
const st=()=>p.locator('#ejersti ol').innerText().then(x=>x.replace(/\n+/g,' > ')).catch(()=>'ingen sti');
try{
// fra en søgning med filter
await p.goto(U+'?e='+w+'#soeg');await p.waitForSelector('#rows a');await p.fill('#q','LEGO');await p.click('#f [type=submit]');await p.waitForFunction(()=>[...document.querySelectorAll('#rows a')].some(a=>a.hash==='#47458714'));
await p.waitForTimeout(1500);const raek=await p.evaluate(()=>[...document.querySelectorAll('#rows a')].map(a=>a.hash).join());
await p.locator('#rows a[href="#47458714"]').scrollIntoViewIfNeeded();const y0=await p.evaluate(()=>scrollY);await p.locator('#rows a[href="#47458714"]').click();await h2('LEGO SYSTEM A/S');L.push('sti start:',await st());
await p.click('#tilEjere');await p.waitForTimeout(700);L.push((await p.innerText('#legale')).replace(/\n+/g,' / ').slice(0,420));await bred('start');
await p.click('#legale a.er[href="#54562519"]');await h2('LEGO A/S');L.push('|',await st(),'|',await p.innerText('#ejersti p'));L.push('ejere:',(await p.innerText('.ejl')).replace(/\n+/g,' / '));await bred('2');
// strøg og taster i ejerområdet må ikke skifte
await p.focus('#legale a.er');await p.keyboard.press('ArrowRight');await p.waitForTimeout(300);L.push('taster:',await p.innerText('#fi h2'));
await p.click('#legale a.er[href="#28122454"]');await h2('LEGO Holding A/S');L.push('|',await st());await p.screenshot({path:`ek-${w}.png`});await p.locator('#legale').scrollIntoViewIfNeeded();await bred('3');
await p.goBack();await h2('LEGO A/S');await p.goForward();await h2('LEGO Holding A/S');L.push('frem ok');const g=await c.newPage();0;await g.close();
await p.click('#legale a.er');await p.waitForFunction(()=>location.hash==='#18591235');await p.waitForSelector('#legale .er,#legale .boks,#fi h2');await p.waitForTimeout(700);L.push('| 4 led:',await st());await bred('4');await p.click('#heleSti');L.push('hele:',await st());
await p.click('#ejersti a[data-led="1"]');await h2('LEGO A/S');L.push('spring:',await st());
await p.click('#legale a.er[href="#16632635"]');await p.waitForFunction(()=>location.hash==='#16632635');await p.waitForTimeout(1200);L.push('gren:',await st());
await p.click('#ejersti button[data-led="1"]');await h2('LEGO A/S');await p.click('#ejersti button[data-led="-1"]');await p.waitForFunction(()=>location.hash==='#soeg');await p.waitForTimeout(900);
L.push('| liste:',await p.inputValue('#q'),'samme rækker',raek===await p.evaluate(()=>[...document.querySelectorAll('#rows a')].map(a=>a.hash).join()),'rul',y0,await p.evaluate(()=>scrollY),'fokus',await p.evaluate(()=>document.activeElement.hash||document.activeElement.tagName));
L.push('opslag',n0.join(','));
const f=await c.newPage();if(!live)0;await f.goto(U+'?d='+w+'#28122454');await f.click('#pf-ejere');await f.waitForSelector('#legale .er');L.push('| direkte:',await f.locator('#ejersti').count());await f.close();
const gem=await p.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}));L.push('lager',gem.slice(0,160));
}catch(e){L.push('STOP',e.message.slice(0,260))}console.log(L.join(' ')+'\n')}));await b.close()})().catch(e=>console.log('STOP',e.message.slice(0,300)))
