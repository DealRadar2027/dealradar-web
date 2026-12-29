const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
// eksisterende bruger: Min konto i bunden, konto, afmelding, gammelt link. Alt privat er efterlignet
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([390,1280].map(async w=>{const c=await b.newContext({viewport:{width:w,height:844}}),p=await c.newPage(),L=[w];p.setDefaultTimeout(12000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));const skriv=[];
const sv=(r,j)=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(j)});
await c.route(/rest\/v1\/(kunde|foelg|opgaver|nyheder|profiler|soegninger|rpc\/(lav|afmeld))/,r=>{const q=r.request();if(!['GET','OPTIONS'].includes(q.method()))skriv.push(q.method()+' '+new URL(q.url()).pathname);if(/afmeld/.test(q.url()))return sv(r,true);return sv(r,[])});
await c.route(/auth\/v1\//,r=>{const u=r.request().url();if(/token/.test(u))return sv(r,{access_token:'x',refresh_token:'y',expires_in:3600,user:{id:'1',email:'test@example.com'}});return sv(r,{})});
try{await p.goto(U+'?m='+w+'#raadgiver');await p.waitForSelector('#logind');L.push('gammelt link ok',await p.locator('#retur').isVisible());await p.fill('#mail','test@example.com');await p.fill('#adgang','opdigtet-kode');await p.click('#logind button[type=submit]');await p.waitForSelector('#mine h2');L.push(await p.innerText('#mine h2'));
if(!await p.evaluate(()=>document.querySelector('#konto').open))await p.click('#konto summary');await p.waitForTimeout(800);L.push('slet synlig',await p.locator('#sletMig').isVisible(),'ugemail/nyhed',await p.locator('#kNyt').isVisible());await p.click('#kodeBoks summary');L.push('kode',await p.locator('#nk').isVisible());
await p.click('.logo');await p.waitForSelector('#tListe li');L.push('bund:',await p.innerText('footer a[href="#raadgiver"]'),'faner',(await p.innerText('.faner')).replace(/\n/g,'|'));await p.click('footer a[href="#raadgiver"]');await p.waitForSelector('#mine h2');
await p.click('#logud');await p.waitForSelector('#logind');L.push('logget ud');await p.waitForTimeout(1500);
await p.goto(U+'?a='+w+'#afmeld-00000000-0000-4000-8000-000000000000');await p.click('#afmeldKnap');await p.waitForTimeout(500);L.push('afmeld:',await p.innerText('#afmeldTekst'),'skrevet:',skriv.join(','));
}catch(e){L.push('STOP',e.message.slice(0,250))}console.log(L.join(' '))}));await b.close()})()
