const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1240].map(async w=>{const c=await b.newContext({viewport:{width:w,height:844}});const p=await c.newPage(),L=[w],f=[],A=[];p.on('pageerror',e=>f.push(e.message));
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};const sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
const S={access_token:'A',refresh_token:'R',expires_in:3600,user:{email:'test@example.com'}};
await c.route('**/auth/v1/**',r=>{const q=r.request();if(q.method()=='OPTIONS')return sv(r,200,{});const u=q.url().split('/v1/')[1].split('&')[0],d=JSON.parse(q.postData()||'{}');A.push(q.method()+' '+u.split('?redirect')[0]+' '+Object.keys(d));
 if(u.includes('password'))return d.password=='rigtig-kode'?sv(r,200,S):sv(r,400,{error_code:'invalid_credentials',msg:'Invalid login credentials'});if(u.startsWith('otp'))return sv(r,422,{msg:'Signups not allowed for otp'});if(u.includes('pkce'))return sv(r,200,S);return sv(r,200,{})});
await c.route(/rest\/v1\/(soegninger|profiler|kunder|nyheder)/,r=>sv(r,200,[]));
const sv2=async()=>{await p.waitForFunction(()=>!/…$/.test(document.querySelector('#logindSvar').textContent)&&document.querySelector('#logindSvar').textContent);return p.innerText('#logindSvar')};
try{await p.goto(U+'#raadgiver');await p.waitForTimeout(800);await p.screenshot({path:'kodA-'+w+'.png'});L.push('bred',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await p.fill('#mail','test@example.com');await p.fill('#adgang','forkert');await p.click('#logind button');L.push(await sv2());
await p.click('#glemt');await p.waitForSelector('#logindSvar.sendt');L.push((await sv2()).slice(-40));
await p.click('[data-v=ny]');await p.fill('#adgang','kort');await p.locator('#logind button').click();L.push('for kort stoppet',!A.some(x=>x.includes('signup')));await p.fill('#adgang','');await p.type('#adgang','lang-nok-kode');await p.click('#logind button');await p.waitForSelector('#logindSvar.sendt');L.push((await sv2()).slice(-60),await p.inputValue('#adgang')==='');await p.screenshot({path:'kodB-'+w+'.png'});
await p.click('[data-v=ind]');await p.fill('#adgang','rigtig-kode');await p.keyboard.press('Enter');await p.waitForSelector('#mine:not([hidden])');L.push(await p.innerText('[data-side=raadgiver]'));
await p.click('#kodeBoks summary');await p.fill('#nk','ny-lang-kode-1');await p.check('#visNk');await p.locator('#kodeBoks').screenshot({path:'kodC-'+w+'.png'});await p.click('#nyKode button');await p.waitForFunction(()=>/gemt\./.test(document.querySelector('#nkSvar').textContent));L.push(await p.innerText('#nkSvar'),'bred',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await p.click('#logud');await p.evaluate(()=>{localStorage.dealradar_nykode='1';localStorage.dealradar_kode='"v"'});await p.goto(U+'?code=abc');await p.waitForSelector('#kodeBoks[open]');L.push('link åbner kode-boks',A.slice(-3).join(' / '))}catch(e){L.push('STOP',e.message.slice(0,250))}console.log(JSON.stringify(L),f)}));await b.close()})()
