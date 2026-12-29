const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),cr=require('crypto');const U='https://dealradar2027.github.io/dealradar-web/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});const p=await c.newPage();
p.on('pageerror',e=>console.log('JSFEJL',e.message));p.on('dialog',d=>{console.log('spørger:',d.message());d.accept()});
let K=[],N=[],id=1,chal,forny=0,udloeb=3600;const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
await c.route(/dealradar-web\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route('**/auth/v1/**',r=>{const q=r.request();if(q.method()=='OPTIONS')return sv(r,200,{});const u=q.url(),d=q.postData()?JSON.parse(q.postData()):{};
 if(u.includes('/otp')){console.log('otp create_user',d.create_user);if(d.email.startsWith('ukendt'))return sv(r,422,{msg:'Signups not allowed'});chal=d.code_challenge;return sv(r,200,{})}
 if(u.includes('pkce')){const ok=cr.createHash('sha256').update(d.code_verifier).digest('base64url')===chal;console.log('pkce ok',ok);return ok?sv(r,200,{access_token:'A1',refresh_token:'R1',expires_in:udloeb,user:{email:'test@example.com'}}):sv(r,400,{})}
 if(u.includes('refresh_token')){forny++;return sv(r,200,{access_token:'A2',refresh_token:'R2',expires_in:3600,user:{email:'test@example.com'}})}
 return sv(r,200,{})});
await c.route(/rest\/v1\/kunde/,r=>{const q=r.request(),m=q.method();if(m=='OPTIONS')return sv(r,200,{});if(!/^Bearer A/.test(q.headers().authorization||''))return sv(r,401,{});const u=new URL(q.url()),t=u.pathname.split('/').pop(),d=m=='POST'&&JSON.parse(q.postData());
 if(t=='kunder'){if(m=='GET'){const v=u.searchParams.get('cvr');return sv(r,200,K.filter(k=>!v||'eq.'+k.cvr==v).map(k=>({...k,kunde_noter:N.filter(n=>n.kunde_id==k.id).reverse()})))}
  if(m=='PATCH'){const d2=JSON.parse(q.postData());K.filter(k=>'eq.'+k.id==u.searchParams.get('id')).forEach(k=>Object.assign(k,d2));return sv(r,200,[])}if(m=='POST'){const k={id:id++,opfoelg:null,...d,oprettet:new Date().toISOString()};K.push(k);return sv(r,201,[k])}K=K.filter(k=>'eq.'+k.id!=u.searchParams.get('id'));return sv(r,200,[])}
 if(m=='POST'){const n={id:id++,...d,oprettet:new Date().toISOString()};N.push(n);return sv(r,201,[n])}N=N.filter(n=>'eq.'+n.id!=u.searchParams.get('id'));return sv(r,200,[])});
const tx=s=>p.innerText(s),v=ms=>p.waitForTimeout(ms);
try{await p.goto(U+'#raadgiver');await p.fill('#mail','test@example.com');await p.tap('#logind button');await v(400);await p.goto(U+'?code=abc');await v(900);
const aab=async c=>{await p.evaluate(c=>location.hash='#'+c,c);await p.waitForFunction(c=>document.querySelector('#firma').innerText.includes('CVR '+c)&&(document.querySelector('#paa')||document.querySelector('#note')),c)};
await aab('19685039');await p.tap('#paa');await p.waitForSelector('#type');await p.tap('#gemnote');console.log(await tx('#mit .svar'));await p.tap('[data-t=talt]');await p.tap('#gemnote');await p.waitForSelector('.note1');
await p.tap('[data-t=moede]');await p.fill('#note','Møde på kontoret. Vil gerne se på finansiering.');await p.tap('#gemnote');await p.waitForFunction(()=>document.querySelectorAll('.note1').length==2);await p.fill('#opf','2027-01-05');await p.dispatchEvent('#opf','change');await v(300);console.log(await tx('#mit .svar'),K[0].opfoelg);await p.evaluate(()=>document.querySelector('#mit').scrollIntoView());await p.screenshot({path:'log1.png'});
await aab('20406739');await p.tap('#paa');await p.waitForSelector('#type');await p.tap('[data-t=forsoegt]');await p.tap('#gemnote');await p.waitForSelector('.note1');await p.fill('#opf','2026-12-20');await p.dispatchEvent('#opf','change');await v(300);
await aab('45073866');await p.selectOption('#grund','overblik');await p.tap('#paa');await p.waitForSelector('#note');console.log('overblik: logknapper',await p.locator('#type').count());await p.selectOption('#grund','kunde');await p.waitForSelector('#type');console.log('skiftet',K[2].aarsag);
await p.tap('.faner a:nth-child(3)');await p.waitForSelector('.minliste li');await v(400);console.log(await tx('#mineFilter'),'|',await p.evaluate(()=>[...document.querySelectorAll('.minliste a')].map(a=>a.textContent)),await p.evaluate(()=>document.documentElement.scrollWidth));await p.screenshot({path:'log2.png'});await p.tap('[data-v=moede]');console.log(await p.locator('.minliste li').count());
}catch(e){console.log('STOP',e.message.slice(0,300))}await b.close()})()
