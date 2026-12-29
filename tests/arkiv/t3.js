const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1240].map(async w=>{const c=await b.newContext({viewport:{width:w,height:844}});let p=await c.newPage();const L=[],Q=[];const nyP=x=>{x.on('pageerror',e=>L.push('JSFEJL '+e.message));x.on('request',r=>/radar_alle\?/.test(r.url())&&Q.push(decodeURIComponent(r.url())))};nyP(p);
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
let hvem='a';await c.route('**/auth/v1/**',r=>sv(r,200,{access_token:'A',refresh_token:'R',expires_in:3600,user:{id:hvem,email:hvem+'@example.com'}}));
await c.route(/rest\/v1\/(soegninger|profiler|kunder|nyheder)/,r=>sv(r,200,[]));
const klar=async()=>{await p.waitForTimeout(500);await p.waitForFunction(()=>{const t=document.querySelector('#info').textContent;return t&&!/Henter/.test(t)},null,{timeout:25000})};
const st=async()=>(await p.innerText('#krav'))+' ['+(await p.innerText('#info'))+'] '+await p.evaluate(()=>location.hash);
const bred=async n=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED '+n)};
const ind=async()=>{await p.fill('#mail','x@example.com');await p.fill('#adgang','opdigtet-kode');await p.click('#logind button[type=submit]');await p.waitForTimeout(1200)};
try{await p.goto(U+'?v='+Math.random());await p.waitForSelector('#kort path');await p.waitForTimeout(800);
await p.locator('#kort path[data-o="k-SILKEBORG"]').dispatchEvent('click');await p.waitForTimeout(1200);await p.click('#hvem summary');L.push('HVEM '+(await p.innerText('#hvem')).replace(/\n+/g,' / '));await bred('hvem');await p.locator('#hvem').scrollIntoViewIfNeeded();await p.screenshot({path:`t3a-${w}.png`});
await p.click('#soegOmr');await klar();await p.waitForTimeout(2500);L.push('1 '+await st());
await p.fill('#branche','tømrer');await p.click('[data-p=nye]');await klar();L.push('2 '+await st());L.push('  '+Q.filter(q=>/offentl/.test(q)).pop()?.slice(60,330));await bred('soeg');await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`t3b-${w}.png`});
await p.click('[data-side=raadgiver]');await p.waitForTimeout(300);L.push('retur-link '+await p.innerText('#retur'));await bred('login');
await p.click('#retur a');await p.waitForTimeout(500);L.push('uden login '+await st());
await p.click('[data-side=raadgiver]');await ind();await klar();L.push('efter login '+await st()+' fane '+await p.innerText('[data-side=raadgiver]'));
// log ud, anden bruger
await p.click('[data-side=raadgiver]');await p.click('#logud');await p.waitForTimeout(2500);L.push('lager efter logud '+await p.evaluate(()=>JSON.stringify(Object.keys(localStorage))));
await p.click('[data-side=soeg]');await klar();L.push('anden bruger '+await st());
// profil + mail-link i ny fane
await p.evaluate(()=>location.hash='#39747197');await p.waitForSelector('#firma .tal');await p.click('[data-side=raadgiver]');await p.waitForTimeout(300);
await p.evaluate(()=>localStorage.setItem('dealradar_kode','"x"'));hvem='b';const p2=await c.newPage();nyP(p2);await p2.goto(U+'?code=abc');await p2.waitForSelector('#firma .tal',{timeout:15000});L.push('ny fane profil '+await p2.evaluate(()=>location.href)+' '+(await p2.innerText('#firma h2')).slice(0,30));p=p2;
// Priway i egen kommune
await p.evaluate(()=>location.hash='#top/alle/k-LYNGBY-TAARBÆK/res');await p.waitForTimeout(1500);await p.click('#hvem summary');await p.click('#soegOmr');await klar();await p.fill('#q','priway');await p.keyboard.press('Escape');await p.fill('#q','priway');await p.click('#f button[type=submit]');await klar();L.push('Priway '+await st()+' '+(await p.innerText('#rows')).slice(0,40).replace(/\n/g,' '));
for(const o of ['k-BORNHOLM','r-midtjylland','k-FINDESIKKE']){await p.evaluate(o=>{localStorage.setItem('dealradar3',JSON.stringify({f:{omr:o},sort:{col:'resultat',dir:'desc'}}));},o);await p.goto(U+'?o='+Math.random()+'#soeg');const t=Date.now();await klar().catch(()=>{});await p.waitForTimeout(o=='k-FINDESIKKE'?500:3000);L.push(o+' '+await st()+' rækker '+await p.locator('#rows tr').count()+' '+(await p.locator('.err:visible,#err:visible,[role=alert]:visible').allInnerTexts()).join('|'))}
}catch(e){L.push('STOP '+e.message.slice(0,300))}console.log('=='+w+'\n'+(w==390?L.join('\n'):L.filter(x=>/JSFEJL|STOP|BRED|efter login|Priway|ny fane|FINDES/.test(x)).join('\n')))}));await b.close()})()
