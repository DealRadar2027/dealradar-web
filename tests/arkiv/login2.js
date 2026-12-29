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
  if(m=='POST'){const k={id:id++,...d,oprettet:new Date().toISOString()};K.push(k);return sv(r,201,[k])}K=K.filter(k=>'eq.'+k.id!=u.searchParams.get('id'));return sv(r,200,[])}
 if(m=='POST'){const n={id:id++,...d,oprettet:new Date().toISOString()};N.push(n);return sv(r,201,[n])}N=N.filter(n=>'eq.'+n.id!=u.searchParams.get('id'));return sv(r,200,[])});
const tx=s=>p.innerText(s),v=ms=>p.waitForTimeout(ms);
try{await p.goto(U+'#raadgiver');await p.fill('#mail','test@example.com');await p.tap('#logind button');await v(400);await p.goto(U+'?code=abc');await v(900);
await p.evaluate(()=>location.hash='#45073866');await p.waitForSelector('#paa');console.log('grund',await p.locator('#grund').count());await p.tap('#paa');console.log(await tx('.svar'),K.length);await p.evaluate(()=>document.querySelector('#mit').scrollIntoView());await p.screenshot({path:'lg4.png'});await p.selectOption('#grund','overblik');await p.tap('#paa');await p.waitForSelector('#note');console.log(await tx('#mit'),K[0].aarsag);
}catch(e){console.log('STOP',e.message.slice(0,300))}await b.close()})()
