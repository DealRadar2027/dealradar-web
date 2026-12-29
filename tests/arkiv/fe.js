const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});await Promise.all([[390,844],[1300,950]].map(async([w,h])=>{const c=await b.newContext({viewport:{width:w,height:h},ignoreHTTPSErrors:true,acceptDownloads:true,hasTouch:w<500});const p=await c.newPage();const f=[];let sidst='';p.on('pageerror',e=>f.push(e.message));p.on('request',r=>{if(/radar_alle\?/.test(r.url())&&/limit=100/.test(r.url()))sidst=decodeURIComponent(r.url().split('?')[1]).slice(9,700)});const o=[];
const info=async()=>{await p.waitForFunction(()=>/af|matcher|Viser/.test(document.getElementById('info').textContent),{timeout:15000});await p.waitForTimeout(1800);return p.evaluate(()=>document.getElementById('info').textContent+' | '+[...document.querySelectorAll('#krav .kravk')].map(x=>x.textContent).join(' + '))};
try{if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/#soeg',{timeout:20000});await p.waitForTimeout(1500);
await p.click('#sted');await p.fill('#sted','');await p.type('#sted','silke');await p.waitForTimeout(700);o.push('STED '+await p.evaluate(()=>document.getElementById('stedForslag').innerText.replace(/\n/g,' / ').slice(0,160)));await p.screenshot({path:'fe'+w+'a.png'});
await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');o.push(await info(),sidst.slice(0,230));
await p.click('#branche');await p.waitForTimeout(500);o.push('BR tom '+await p.locator('#brancheForslag li').count());await p.type('#branche','tømr');await p.waitForTimeout(500);await p.screenshot({path:'fe'+w+'b.png'});await p.locator('#brancheForslag li').last().click();o.push(await info()+' felt='+await p.inputValue('#branche'));
await p.click('#branche');await p.fill('#branche','');await p.keyboard.press('Enter');
await p.evaluate(()=>document.getElementById('kravBoks').open=true);o.push(await info());
await p.click('#fravalg [data-v="6421"]');o.push(await info());await p.click('#fravalg [data-v="68-68"]');o.push(await info());await p.click('#fravalg [data-v="ENK"]');o.push(await info(),sidst.slice(0,600));
await p.type('#udenQ','restaur');await p.waitForTimeout(500);await p.locator('#udenQ').scrollIntoViewIfNeeded();await p.screenshot({path:'fe'+w+'c.png'});await p.locator('#udenQForslag li').first().click();o.push(await info());
await p.click('[data-fjern="uden:6421"]');o.push(await info());
await p.fill('#fraAar','2015');await p.fill('#minRes','1000');await p.press('#minRes','Enter');o.push(await info());
const [d]=await Promise.all([p.waitForEvent('download',{timeout:20000}),p.click('#excel')]);await d.saveAs('fe'+w+'.xlsx');await p.waitForTimeout(300);o.push(await p.textContent('#filSvar'));await p.locator('#kravBoks').scrollIntoViewIfNeeded();await p.screenshot({path:'fe'+w+'d.png'});
if(w>500){const [e]=await Promise.all([p.waitForEvent('download',{timeout:20000}),p.click('#csv')]);await e.saveAs('fe.csv')}
o.push('bred '+await p.evaluate(()=>document.documentElement.scrollWidth));
}catch(e){o.push('STOP '+e.message.slice(0,250));await p.screenshot({path:'fe'+w+'x.png'})}console.log(w+'\n  '+o.join('\n  '),'\n  FEJL',f.join())}));await b.close()})()
