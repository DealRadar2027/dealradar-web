const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
// opdigtede ejere: to grene, løkke, manglende tal, udland, person, tomt, fejl, langsomt svar
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
const S=(cvr,navn,andel,stemmer)=>({type:'selskab',cvr,navn,andel,stemmer,siden:'2020-01-01'}),T={direktion:[],bestyrelse:[],ansvarlige:[],stiftere:[]};
const A=47458714,B=54562519,C=28122454,D=16632635;let fejl=2;
const svar={[A]:{ejere:[S(B,'Test B','50-66,65 %',null),S(C,'Test B','25-33,32 %','5-9,99 %')]},[B]:{ejere:[S(A,'Test A','100 %','100 %'),{type:'andet',navn:'Test Udland Ltd',andel:null,stemmer:'5-9,99 %'}]},[C]:{ejere:[{type:'person',id:'a'.repeat(24),navn:'Test Testesen',andel:'100 %',stemmer:'100 %',siden:'2020-01-01'}],direktion:[{type:'person',id:'a'.repeat(24),navn:'Test Testesen',rolle:'Direktør'}]},[D]:{ejere:[]}};
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,1280].map(async w=>{const L=[w],mob=w<700,c=await b.newContext({viewport:{width:w,height:844},hasTouch:mob,isMobile:mob}),p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));let n=0,sen=0;
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route(/clever-api\?cvr=\d+$/,async r=>{const v=+r.request().url().match(/cvr=(\d+)/)[1];if(v===24256790&&n++<1)return r.fulfill({status:502,json:{fejl:'x'}});if(v===24256790)return r.fulfill({status:200,json:{...T,ejere:[]}});if(sen)await new Promise(j=>setTimeout(j,sen));r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json:{...T,...(svar[v]||{ejere:[]}),hentet:'2026-12-27T10:00:00Z'}}).catch(()=>{})});
const klar=v=>p.waitForFunction(v=>location.hash==='#'+v&&document.querySelector('#fi .fakta')?.textContent.includes('CVR '+v)&&document.querySelector('#fi h2')&&document.querySelector('#legale h3')&&!document.querySelector('#legale').textContent.includes('Henter'),v),J=async()=>(await p.innerText('#legale')).split('Vi viser')[0].replace(/\n+/g,' / ');
const st=()=>p.locator('#ejersti ol').innerText().then(x=>x.replace(/\n+/g,' > ')).catch(()=>'ingen sti');
try{await p.goto(U+'?m='+w+'#'+A);await klar(A);L.push('to grene, samme navn:',await J());
await p.click(`#legale a[href="#${B}"]`);await klar(B);L.push('\n sætning:',await p.innerText('#ejersti p'),'\n løkke+udland:',await J());await p.locator('#legale').scrollIntoViewIfNeeded();await p.screenshot({path:`ekm-${w}.png`});
const h=await p.evaluate(()=>history.length);await p.click(`#legale a[href="#${A}"]`);await klar(A);L.push('\n genvej: sti',await st(),'historik vokser ikke',h===await p.evaluate(()=>history.length));
await p.click(`#legale a[href="#${C}"]`);await klar(C);L.push('\n person:',await J(),'knapper i ejere',await p.locator('#legale .person').count());L.push('person i historik',await p.evaluate(()=>/Testesen/.test(JSON.stringify(history.state)+location.href+document.title+JSON.stringify(localStorage)+JSON.stringify(sessionStorage))));
// langsomt svar må ikke lande på et andet selskab
sen=1500;await p.goBack();await p.waitForTimeout(500);await p.goForward();await p.waitForTimeout(600);await p.goBack();await p.waitForTimeout(3500);sen=0;L.push('\n langsomt:',await p.innerText('#legale h3'),'|',await p.innerText('#fi h2'));
await p.evaluate(()=>location.hash='#16632635');await klar(D);L.push('\n tomt:',await J());
await p.evaluate(()=>location.hash='#24256790');await klar(24256790);L.push('\n fejl:',await J());await p.click('#igenE');await p.waitForTimeout(700);L.push('prøv igen:',await J());
L.push('for bred',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
// fra toplisten: bladr på listen, så frem i den gamle vej
await p.goto(U+'?t='+w);await p.waitForSelector('#tListe a');await p.locator('#tListe a').nth(1).click();await p.waitForSelector('#bladr');await p.waitForTimeout(800);const l0=await p.innerText('#fi h2');await p.waitForSelector('#legale h3');
await p.evaluate(()=>{const a=document.createElement('a');a.href='#28122454';a.dataset.ejer='Test C';a.dataset.i='Start';document.querySelector('#legale').append(a);a.click()});await klar(C);await p.goBack();await p.waitForSelector('#bladr');await p.waitForTimeout(400);
await p.click('#bladr [data-d="1"]');await p.waitForTimeout(1500);const l1=await p.innerText('#fi h2');await p.goForward();await klar(C);L.push('\n bladret:',l0,'->',l1,'frem:',await st());await p.click('#ejersti button[data-led="0"]');await p.waitForTimeout(1500);L.push('led tilbage:',await p.innerText('#fi h2'));
await p.goto(U+'?t2='+w);await p.waitForSelector('#tListe a');await p.waitForTimeout(500);await p.locator('#tListe a').nth(1).focus();await p.keyboard.press('Enter');await p.waitForSelector('#bladr');await p.goBack();await p.waitForTimeout(1200);L.push('fokus topliste:',await p.evaluate(()=>document.activeElement.textContent.slice(0,40)));
}catch(e){L.push('STOP',e.message.slice(0,260))}console.log(L.join(' ')+'\n')}));await b.close()})().catch(e=>console.log('STOP',e.message.slice(0,300)))
