const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});const d=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
await Promise.all([320,390,1300].map(async w=>{const L=[w],c=await b.newContext({viewport:{width:w,height:844},ignoreHTTPSErrors:true});
await c.addInitScript(()=>localStorage.setItem('dealradar_login',JSON.stringify({a:'x',r:'y',u:Date.now()+36e5,mail:'a@example.com'})));
if(!live)await c.route(/regnskabskompasset\.dk\/(index\.html)?(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route(/auth\/v1\//,r=>sv(r,200,{}));
const K=[54562519,47458714].map((cvr,i)=>({id:i+1,cvr,aarsag:null,opfoelg:i?d(3):d(-1),oprettet:d(-9),kunde_noter:[],lister:[]}));
await c.route(/rest\/v1\/(soegninger|profiler|kunder|kunde_noter|nyheder|foelg|opgaver|rpc\/)/,r=>{const q=r.request();sv(r,200,q.method()=='GET'&&/v1\/kunder/.test(q.url())?K:[])});
const p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
try{await p.goto(U+'#watchlist');await p.waitForTimeout(3500);if(w<700){L.push('bund: '+(await p.innerText('#bund')).replace(/\n/g,' '))}else L.push('top: '+(await p.innerText('.faner')).replace(/\n/g,' '));
await p.click('#wNav [data-f=opfoelgning]');await p.waitForTimeout(400);L.push('titel '+await p.innerText('#wTitel'),'aktiv '+await p.locator('#bund [aria-current]').textContent().catch(()=>'-'),'faner overløb '+await p.evaluate(()=>wNav.scrollWidth-wNav.clientWidth),(await p.innerText('#opfDatoer')).replace(/\n/g,' ').slice(0,120));await p.screenshot({path:`op2${w}.png`});
if(w>700){await p.click('text=Menu');await p.waitForTimeout(300);L.push('menu '+(await p.innerText('.skufl >> nth=0')).replace(/\n/g,' '))}
L.push('BRED '+await p.evaluate(()=>document.documentElement.scrollWidth))}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(L.join('\n  '));await c.close()}));await b.close()})()
