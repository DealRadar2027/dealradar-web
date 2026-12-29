const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');const U='https://regnskabskompasset.dk/',W='./',ny=JSON.parse(fs.readFileSync(W+'nye.json'))[0].cvr_nummer;(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
const d=n=>new Date(Date.now()+n*864e5).toISOString(),dd=n=>d(n).slice(0,10);
const K=[{id:1,cvr:19685039,aarsag:'kunde',opfoelg:dd(-1),kunde_noter:[{id:5,type:'moede',tekst:'Vil gerne se på finansiering.',oprettet:d(-2)},{id:6,type:'talt',tekst:null,oprettet:d(-3)}]},{id:2,cvr:ny,aarsag:null,opfoelg:dd(4),kunde_noter:[{id:7,type:'kunde',tekst:null,oprettet:d(-40)}]},{id:3,cvr:36213728,aarsag:'overblik',opfoelg:null,kunde_noter:[]}].map(x=>({...x,oprettet:d(-50)}));
await Promise.all([320,390,1240].map(async w=>{const L=(...a)=>console.log(w,...a);try{const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>L('FEJL',e.message));
await c.addInitScript(()=>localStorage.setItem('dealradar_login',JSON.stringify({token:'A1',access_token:'A1',refresh_token:'R1',forny:'R1',udloeb:Date.now()+36e5,expires_at:Date.now()/1000+3600,mail:'test@example.com'})));
await c.route('**/auth/v1/**',r=>sv(r,200,{access_token:'A1',refresh_token:'R1',expires_in:3600,user:{email:'test@example.com'}}));
await p.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route('**/rest/v1/soegninger**',r=>sv(r,200,[]));
await c.route(/rest\/v1\/kunde/,r=>{const v=new URL(r.request().url()).searchParams.get('cvr');return sv(r,200,K.filter(k=>!v||'eq.'+k.cvr==v))});
await p.goto(U+'#raadgiver');await p.waitForSelector('.felter');L((await p.innerText('#mineTal')).replace(/\n+/g,' '),'|',(await p.innerText('#mineFilter')).replace(/\n+/g,' '),await p.evaluate(()=>document.documentElement.scrollWidth));
if(w!=320)await p.screenshot({path:W+`ov-${w}.png`});
for(const v of['nyt','uge','nu']){await p.click(`#mineTal [data-v=${v}]`);L(v,(await p.innerText('#mineListe')).replace(/\n+/g,' / '))}
await p.goto(U+'#19685039');await p.reload();await p.waitForSelector('.ark summary');await p.waitForTimeout(1500);await p.click('.ark summary');L((await p.innerText('.ark')).replace(/\n+/g,' / '));await p.click('#spm button:nth-child(1)');await p.keyboard.type('Vi vil op på 25 %.');await p.click('#spm button:nth-child(3)');L(JSON.stringify(await p.inputValue('#note')),'fri knap',await p.isDisabled('#spm button:nth-child(1)'),await p.evaluate(()=>document.documentElement.scrollWidth));
if(w==390){await p.locator('#mit').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('#mit').scrollIntoView());await p.screenshot({path:W+'mode.png'});await p.goto(U+'#36213728');await p.reload();await p.waitForTimeout(3000);L('overblik uden spørgsmål',await p.locator('#spm').count())}
}catch(e){L('STOP',e.message.slice(0,200))}}));await b.close()})()
