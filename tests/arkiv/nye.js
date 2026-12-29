const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
// node nye.js [live]: tester "Nye regnskaber lige nu" med de rigtige lister
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live',U='https://regnskabskompasset.dk/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1240].map(async w=>{const p=await b.newPage({viewport:{width:w,height:900}}),L=[];p.on('pageerror',e=>L.push('JSFEJL '+e.message));
if(!live)await p.route(u=>u.host=='regnskabskompasset.dk'&&u.pathname=='/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
const T=async()=>(await p.innerText('#nye')).replace(/\n+/g,' | ');
try{await p.goto(U+'?n='+Math.random());await p.waitForSelector('#nListe li',{timeout:20000});await p.waitForTimeout(500);L.push(await T());
await p.locator('#nye').scrollIntoViewIfNeeded();await p.locator('#nye').screenshot({path:`nye-${w}.png`});
await p.click('#nMaal [data-m=vr]');L.push('FREMGANG '+(await T()).slice(0,700));
if(await p.isVisible('#nFlere')){await p.click('#nFlere');L.push('flere: '+await p.locator('#nListe li').count())}
await p.selectOption('#tSted','k-SILKEBORG');await p.waitForTimeout(700);L.push('SILKEBORG '+(await T()).slice(0,400));
await p.selectOption('#tSted','k-FANØ').catch(()=>L.push('ingen Fanø'));await p.waitForTimeout(700);L.push('FANØ '+(await T()).slice(0,250));
await p.selectOption('#tSted','dk');await p.waitForTimeout(500);await p.locator('#nListe a').first().click();await p.waitForSelector('#firma .tal',{timeout:20000});L.push('åbner '+await p.innerText('#firma h2'));
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED')}catch(e){L.push('STOP '+e.message.slice(0,200))}
console.log(w,w==390?L.join('\n'):L.filter(x=>/JSFEJL|STOP|BRED|åbner/.test(x)).join(' '))}));await b.close()})()
