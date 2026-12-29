const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');const U='https://regnskabskompasset.dk/',W='./',F=JSON.parse(fs.readFileSync(W+'t100r.json'));(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
await Promise.all([320,390,1240].map(async w=>{const L=(...a)=>console.log(w,...a);try{const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:w==320?1:2});const p=await c.newPage();p.on('pageerror',e=>L('FEJL',e.message));


const st=async()=>{await p.waitForTimeout(700);return p.evaluate(()=>[location.hash,document.querySelector('#tTitel').textContent,document.querySelector('#tAntal').textContent,document.querySelectorAll('#tListe li').length,document.querySelector('#tFlere').hidden||document.querySelector('#tFlere').textContent,document.documentElement.scrollWidth].join(' | '))};
await p.goto(U+'#top/toemrere/dk/res');await p.waitForSelector('#tListe li a');L(await st());
await p.click('#tFlere');L(await st());if(w!=320)await p.locator('.topboks').screenshot({path:W+`t1-${w}.png`,clip:undefined});
if(w==390){await p.click('#tListe li:nth-child(60) a');await p.waitForSelector('.kf');L(await p.innerText('.kf'));await p.click('.tilbage');L('tilbage',await st());
await p.selectOption('#tSted','k-AARHUS');L(await st());await p.selectOption('#tSted','k-SAMSØ');L(await st());await p.selectOption('#tSted','dk');await p.click('#tFlere');L(await st())}
await p.locator('.plan').first().scrollIntoViewIfNeeded();if(w==390){await p.evaluate(()=>[...document.querySelectorAll('h3')].find(x=>/1 minut/.test(x.textContent)).scrollIntoView());await p.screenshot({path:W+'t2.png'})}
for(const cvr of w==390?[19685039,24256790]:w==320?[19685039]:[]){await p.goto('about:blank');await p.goto(U+'#'+cvr);await p.waitForSelector('#firma h3');await p.waitForTimeout(300);L(cvr,await p.innerText('#firma h2'),'>>',(await p.locator('.kf').count())?await p.innerText('.kf'):'ingen kort fortalt',await p.evaluate(()=>document.documentElement.scrollWidth));if(cvr==19685039)await p.screenshot({path:W+`t3-${w}.png`})}
}catch(e){L('STOP',e.message.slice(0,300))}}));await b.close()})()
