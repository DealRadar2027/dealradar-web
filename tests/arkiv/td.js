const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[3]=='live',w=+process.argv[2];(async()=>{const b=await chromium.launch({proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
await Promise.all([['',4500],['#24256790',9000],['#41949031',9000],['#top/k-SILKEBORG',4000],['#mod/24256790/41949031',6000],['#om-watchlist',7000],['#daekning',2500],['#soeg',4000]].map(async([h,t],i)=>{const c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true});const p=await c.newPage();const f=[];p.on('pageerror',e=>f.push(e.message));
try{if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/'+h,{timeout:25000});await p.waitForTimeout(t);
const o=await p.evaluate(()=>{const s=document.body.innerText;return{mio:[...new Set([...s.matchAll(/.{0,45}(mio\.|mia\.|[\d.]+ kr\b).{0,20}/g)].map(x=>x[0]))].slice(0,12),t:(s.match(/t\.DKK/g)||[]).length,bred:document.documentElement.scrollWidth,ex:s.match(/.{0,40}t\.DKK/)?.[0]}});
await p.screenshot({path:`td${w}-${i}.png`,fullPage:true});console.log(w,h,JSON.stringify(o),'FEJL',f.join())}catch(e){console.log(w,h,'STOP',e.message.slice(0,150),f.join())}await c.close()}));await b.close()})()
