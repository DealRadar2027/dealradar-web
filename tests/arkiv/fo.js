const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),{execFileSync}=require('child_process'),fs=require('fs');const sql=process.argv[2]=='sql',U='https://regnskabskompasset.dk/',D='./pg12';
const lok=process.argv[3]!='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const go=async w=>{const p=await b.newPage({viewport:{width:w,height:844}});const f=[];p.on('pageerror',e=>f.push(e.message));
if(lok)await p.route(u=>u.href.split('#')[0]===U,r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
if(sql)await p.route('**/rpc/forslag**',r=>{const q=new URL(r.request().url()).searchParams.get('tekst');const o=execFileSync('psql',['-h',D,'-p','5499','-U','postgres','-d','postgres','-At','-v','q='+q],{input:"select coalesce(json_agg(x),'[]') from forslag(:'q') x"}).toString();r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:o})});
const L=[w];try{await p.goto(U);await p.waitForSelector('#tListe li');
const skriv=async(sel,q)=>{await p.fill(sel,'');await p.type(sel,q,{delay:40});await p.waitForTimeout(sql?700:2500);return (await p.locator(sel+'Forslag li').allInnerTexts()).slice(0,3).map(x=>x.replace(/\n/g,' / '))};
L.push(await skriv('#findq','jysk'));if(w==390)await p.screenshot({path:'fo1.png'});
L.push(await skriv('#findq','novo nordsik'));if(w!=320)await p.screenshot({path:'fo2-'+w+'.png'});
L.push('bred',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await skriv('#findq','2425');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForSelector('#firma h2',{timeout:15000});L.push('valgt',await p.innerText('#firma h2'));
await p.goto(U+'#soeg');await p.waitForTimeout(1500);L.push(await skriv('#q','danfos'));await p.locator('#qForslag [role=option]').first().click();await p.waitForSelector('#firma h2',{timeout:15000});await p.waitForTimeout(800);L.push(await p.innerText('#firma h2'));
await p.goto(U);await skriv('#findq','novo nordsik');await p.keyboard.press('Enter');await p.waitForTimeout(6000);L.push(p.url(),await p.innerText('#info'));
}catch(e){L.push('STOP',e.message.slice(0,250))}console.log(JSON.stringify(L),'fejl',f)};
await Promise.all([320,390,1240].map(go));await b.close()})()
