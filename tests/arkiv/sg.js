const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,768,1280].map(async w=>{const c=await b.newContext({viewport:{width:w,height:w<700?844:900}}),p=await c.newPage(),L=[w];let sidst='';p.on('pageerror',e=>L.push('JSFEJL '+e.message));p.on('request',r=>{if(/radar_alle\?select=\*/.test(r.url()))sidst=decodeURIComponent(r.url())});
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
const bred=async n=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED '+n)},klar=async()=>{await p.waitForTimeout(300);await p.waitForFunction(()=>{const t=document.querySelector('#info').textContent;return t&&!/Henter/.test(t)},null,{timeout:20000});await p.waitForTimeout(250)};
const krav=async()=>(await p.locator('#krav .kravk').allInnerTexts()).join(',').replace(/\n/g,'');
try{await p.goto(U+'?s='+w+'#soeg');await klar();await bred('start');await p.screenshot({path:`sg0-${w}.png`});
await p.fill('#sted','Silkeborg');await p.keyboard.press('Escape');if(!await p.inputValue('#sted'))await p.fill('#sted','Silkeborg');await p.click('#mere');await p.fill('#minRes','5000000');L.push(await p.innerText('#minResH'));await p.locator('#maxRes').focus();L.push(await p.inputValue('#minRes'));await p.screenshot({path:`sg1-${w}.png`,fullPage:true});await bred('filtre');
await p.locator('#ekstra>.btn').click();await klar();L.push(await krav(),sidst.match(/resultat=gte\.[^&]*/)?.[0],await p.innerText('#info'));
if(await p.locator('#rows a').first().isVisible())L.push('1.:',await p.locator('#rows a').first().innerText());await bred('liste');await p.locator('#krav').scrollIntoViewIfNeeded();await p.screenshot({path:`sg2-${w}.png`});
await p.reload();await klar();L.push('genindlæst',await p.inputValue('#minRes'),await krav());
L.push('lukket',await p.locator('#ekstra').isHidden());if(await p.locator('#ekstra').isHidden())await p.click('#mere');await p.fill('#minRes','900.000.000.000');await p.locator('#ekstra>.btn').click();await klar();L.push('nul:',await p.locator('#tomt').isVisible(),(await p.locator('#tomKrav').innerText()).replace(/\n/g,''));await p.locator('#tomt').scrollIntoViewIfNeeded();await p.screenshot({path:`sg3-${w}.png`});
await p.click('#tomKrav [data-fjern=minRes]');await klar();L.push('fjernet:',await krav(),await p.innerText('#info'),await p.locator('#tomt').isVisible());
if(await p.locator('#ekstra').isHidden())await p.click('#mere');await p.fill('#maxRes','-1.500.000');await p.locator('#ekstra>.btn').click();await klar();L.push(sidst.match(/resultat=lte\.[^&]*/)?.[0]);
await p.click('#nulstil');await klar();L.push('nulstil:',(await krav())||'tom',await p.inputValue('#sted')||'tom');
await p.click('[data-p=generation]');await klar();L.push(await krav(),sidst.match(/brutto=[^&]*/)?.[0],'folder åbne',await p.locator('#ekstra details[open]').count());
await p.click('#visPerson');L.push('person',await p.locator('#pNavn').isVisible());await bred('person');
}catch(e){L.push('STOP',e.message.slice(0,250))}console.log(L.join(' | '))}));await b.close()})()
