const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([[320,0],[390,1],[768,0],[1440,0]].map(async([w,m])=>{const o=[],f=[];let gemt=[],pat=[];try{
const c=await b.newContext({viewport:{width:w,height:844},colorScheme:m?'dark':'light',ignoreHTTPSErrors:true}),p=await c.newPage();p.on('pageerror',e=>f.push(e.message.slice(0,150)));p.on('console',m=>/rror/.test(m.text())&&console.log(m.text().slice(0,200)));
if(!live)await p.route(u=>u.hostname=='regnskabskompasset.dk'&&u.pathname=='/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
await p.route('**/rest/v1/{kunder,kunde_noter,opgaver,profiler,nyheder,soegninger,foelg}**',r=>{const q=r.request(),u=q.url();if(/\/kunder/.test(u)&&q.method()=='POST'){gemt.push(...q.postDataJSON());return r.fulfill({status:201,body:'',contentType:'application/json'})}if(/\/kunder/.test(u)&&q.method()=='PATCH'){pat.push(u+q.postData());return r.fulfill({status:204,body:''})}return r.fulfill({contentType:'application/json',body:/\/kunder/.test(u)?JSON.stringify(gemt.map((x,i)=>({id:i+1,lister:[],...x}))):'[]'})});
await p.goto('https://regnskabskompasset.dk/#soeg');await p.waitForTimeout(3000);
o.push('boks åben '+await p.$eval('#kravBoks',x=>x.open));if(!await p.$eval('#kravBoks',x=>x.open))await p.click('#kravBoks summary');
await p.fill('#sted','Silkeborg');await p.fill('#minRes','500000');await p.fill('#minSol','30');await p.fill('#minBal','2000000');await p.fill('#minAns','5');await p.press('#minAns','Tab');await p.waitForTimeout(500);await p.click('#basis .btn');await p.waitForTimeout(3500);
o.push(await p.innerText('#info'),await p.innerText('#tilW'),(await p.innerText('#krav')).replace(/\n/g,' '));
await p.click('#tilW');o.push((await p.innerText('#tilWb')).slice(0,80));
await p.evaluate(()=>{localStorage.dealradar_login=JSON.stringify({a:'A1',r:'R',u:Date.now()+9e6,mail:'a@b.dk'})});
gemt=[{cvr:1,lister:['Gammel']}];await p.reload();await p.waitForTimeout(3000);
if(!(await p.innerText('#krav')).includes('30'))o.push('SØGNING TABT EFTER GENINDLÆS');
if(!await p.$eval('#kravBoks',x=>x.open))await p.click('#kravBoks summary');
await p.fill('#sted','Silkeborg');await p.fill('#minRes','500000');await p.fill('#minSol','30');await p.fill('#minBal','2000000');await p.fill('#minAns','5');await p.click('#basis .btn');await p.waitForTimeout(3000);
await p.click('#tilW');await p.waitForTimeout(500);await p.fill('#tilWnavn','Prøveliste');await p.evaluate(()=>document.querySelector('#tilW').scrollIntoView());await p.screenshot({path:`lm${w}.png`});
await p.click('#tilWgo');await p.waitForTimeout(3500);o.push((await p.innerText('#tilWb')),'gemt '+(gemt.length-1)+' rb '+gemt.filter(x=>x.aarsag=='overblik').length+' liste '+gemt.filter(x=>x.lister?.[0]=='Prøveliste').length);
await p.fill('#minRes','');await p.fill('#minSol','');await p.fill('#minBal','');await p.fill('#minAns','');await p.click('#basis .btn');await p.waitForTimeout(3500);await p.click('#tilW');await p.waitForTimeout(400);o.push('stor: '+(await p.innerText('#tilWb')).slice(0,150));

await p.evaluate(()=>document.querySelector('#kravBoks').scrollIntoView());await p.screenshot({path:`ll${w}.png`});
const sc=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);o.push('over '+sc);
}catch(e){o.push('STOP '+e.message.slice(0,250))}console.log(w,o.join(' | '),'FEJL',f)}));await b.close()})()
