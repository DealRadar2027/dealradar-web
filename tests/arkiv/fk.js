const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',mob=process.argv[2]=='m';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const c=await b.newContext(mob?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900},deviceScaleFactor:2});
await c.addInitScript(()=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('dealradar_login',JSON.stringify({a:'A1',r:'R1',u:Date.now()+3600e3,mail:'test@example.com'}))}});
const p=await c.newPage(),L=(...a)=>console.log(mob?'M':'PC',...a);p.on('pageerror',e=>L('JSFEJL',e.message));p.on('dialog',d=>d.accept());
let K=[],N=[],id=1;const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};const sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route('**/auth/v1/**',r=>sv(r,200,{}));
await c.route(/rest\/v1\/radar_alle/,r=>{const u=new URL(r.request().url());let s=false;for(const k of['balance','soliditet'])if(u.searchParams.has(k)){if(u.searchParams.get('select')=='*')L('krav',k,u.searchParams.getAll(k));u.searchParams.delete(k);s=true}return s?r.continue({url:u.href}):r.continue()});
await c.route(/rest\/v1\/kunde/,r=>{const q=r.request(),m=q.method();if(m=='OPTIONS')return sv(r,200,{});const u=new URL(q.url()),t=u.pathname.split('/').pop();
 if(t=='kunder'){if(m=='GET'){const v=u.searchParams.get('cvr');return sv(r,200,K.filter(k=>!v||'eq.'+k.cvr==v).map(k=>({...k,kunde_noter:N.filter(n=>n.kunde_id==k.id)})))}if(m=='PATCH'){K.forEach(k=>'eq.'+k.id==u.searchParams.get('id')&&Object.assign(k,JSON.parse(q.postData())));return sv(r,200,[])}
 const k={id:id++,opfoelg:null,...JSON.parse(q.postData()),oprettet:new Date().toISOString()};K.push(k);return sv(r,201,[k])}return sv(r,200,[])});
try{await p.goto(U+'#raadgiver');await p.click('#findflere');await p.waitForSelector('[data-gem]',{timeout:15000});L('ekstra åben',await p.isVisible('#ekstra'));
await p.fill('#branche','tømrer');await p.fill('#sted','aarhus');await p.fill('#minBal','5000');await p.fill('#minSol','30');await p.fill('#maxRes','20000');await p.click('#f .btn');await p.waitForFunction(()=>/af \d/.test(document.querySelector('#info').textContent),{timeout:15000});
L(await p.innerText('#krav'),'|',await p.innerText('#info'));
const rb=p.locator('#rows tr:has(.ro) [data-gem]').first(),al=p.locator('#rows tr:not(:has(.ro)) [data-gem]').first();
await rb.click();await al.click();await p.waitForFunction(()=>document.querySelectorAll('.paaliste:disabled').length==2);L('gemt',JSON.stringify(K.map(k=>[k.cvr,k.aarsag])),'stadig på listen',p.url().endsWith('#soeg'));
await p.evaluate(()=>document.querySelector('#oversigt').scrollIntoView());await p.screenshot({path:`fk-${mob?'m':'pc'}.png`});L('bredde',await p.evaluate(()=>document.documentElement.scrollWidth));
await p.evaluate(c=>location.hash='#'+c,K[0].cvr);await p.waitForSelector('#grund');L((await p.innerText('#mit')).replace(/\n+/g,' | ').slice(0,330));await p.selectOption('#grund','kunde');await p.waitForSelector('#type');L('logknapper efter skift',await p.innerText('#type'));
await p.evaluate(()=>location.hash='#raadgiver');await p.waitForSelector('.minliste li a');L(await p.locator('.minliste li').count(),'på listen');await p.click('#logud');L(await p.innerText('#salg h2'));
await p.evaluate(()=>location.hash='#soeg');await p.waitForTimeout(500);L('knapper uden login',await p.locator('[data-gem]').count());
}catch(e){L('STOP',e.message.slice(0,300))}await b.close()})()
