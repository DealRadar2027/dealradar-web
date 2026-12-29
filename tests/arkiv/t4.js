const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live',S='./sm/site',U='https://regnskabskompasset.dk';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1240].map(async w=>{const L=[w];
const mk=async js=>{const c=await b.newContext({viewport:{width:w,height:844},javaScriptEnabled:js});if(!live)await c.route(u=>u.host=='regnskabskompasset.dk',r=>{const s=new URL(r.request().url()).pathname;for(const f of [S+s,S+s+'.html',S+s+'index.html'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,contentType:'text/html',body:fs.readFileSync(S+'/404.html','utf8')})});return c.newPage()};
try{const p=await mk(false);await p.goto(U+'/virksomhed/24256790');L.push('uden JS: '+(await p.innerText('main')).replace(/\s+/g,' ').slice(60,330));
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED');await p.reload();L.push(await p.innerText('h1'));
await p.goto(U+'/virksomhed/39747197');L.push('Priway uden JS: '+await p.innerText('h1'));
const q=await mk(true);q.on('pageerror',e=>L.push('JSFEJL '+e.message));await q.goto(U+'/virksomhed/39747197');await q.waitForSelector('#firma .tal',{timeout:20000});L.push('Priway: '+q.url()+' '+(await q.innerText('#firma h2')).slice(0,20));
await q.goto(U+'/#24256790');await q.waitForSelector('#firma .tal');L.push('gammelt link: '+(await q.innerText('#firma h2')).slice(0,20));
await q.goto(U+'/virksomhed/24256790');await q.click('a.k');await q.waitForSelector('#firma .tal');L.push('knap: '+q.url());
}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(w==390?L.join('\n'):w+' '+L.filter(x=>/STOP|BRED|JSFEJL|Priway:|knap/.test(x)).join(' ; '))}));await b.close()})()
