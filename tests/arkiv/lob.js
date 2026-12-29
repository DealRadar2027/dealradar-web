const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1300].map(async w=>{const L=[w],c=await b.newContext({viewport:{width:w,height:900},ignoreHTTPSErrors:true});await c.addInitScript(()=>localStorage.setItem('hjem','SILKEBORG'));const p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
const vis=async()=>{await p.waitForTimeout(1800);return (await p.evaluate(()=>kBrV.options[kBrV.selectedIndex].text+' | '+kT.textContent+' | '))+(await p.innerText('.khj')).replace(/\s+/g,' ').slice(0,90)+(await p.innerText('#kSvar'))};
try{if(!live)await p.route('https://regnskabskompasset.dk/',r=>r.fulfill({path:ROD+'/index.html',contentType:'text/html'}));
await p.goto('https://regnskabskompasset.dk/');await p.waitForSelector('#kBrV option',{state:'attached'});L.push(await vis(),await p.evaluate(()=>[...kBrV.options].map(o=>o.text).join(', ')));
await p.selectOption('#kBrV','vvs');L.push(await vis());await p.selectOption('#kBrV','alle');L.push(await vis());
await p.selectOption('#kA select',{index:1});await p.click('#kStart');await p.waitForTimeout(7000);L.push('runder '+await p.locator('#kRunder li').count());
await p.selectOption('#tBranche','malere');L.push('side→malere '+await vis());await p.selectOption('#kBrV','alle');L.push('→alle '+await vis(),'tBranche '+await p.inputValue('#tBranche'));
await p.locator('#kamp').screenshot({path:`lob${w}.png`});L.push('BRED '+await p.evaluate(()=>document.documentElement.scrollWidth))}catch(e){L.push('STOP '+e.message.slice(0,200))}console.log(L.join('\n  '))}));await b.close()})()
