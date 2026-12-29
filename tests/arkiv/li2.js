const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});const d=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
await Promise.all([[390,1],[391,1]].map(async([w,har])=>{const L=[w+' kolonne '+har],c=await b.newContext({viewport:{width:w,height:900}});
await c.addInitScript(()=>localStorage.setItem('dealradar_login',JSON.stringify({a:'x',r:'y',u:Date.now()+36e5,mail:'a@example.com'})));
if(!live)await c.route(/regnskabskompasset\.dk\/(index\.html)?(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
await c.route(/auth\/v1\//,r=>sv(r,200,{}));
const K=[[54562519,['Store']],[47458714,['Store','Billund']],[32562361,[]]].map(([cvr,lister],i)=>({id:i+1,cvr,aarsag:null,opfoelg:null,oprettet:d(-9),kunde_noter:[],...(har?{lister}:{})}));
await c.route(/rest\/v1\/(soegninger|profiler|kunder|kunde_noter|nyheder|foelg|opgaver|rpc\/)/,r=>{const q=r.request(),u=decodeURIComponent(q.url().split('/v1/')[1]);if(q.method()=='OPTIONS')return sv(r,200,{});if(q.method()!='GET'){L.push(q.method()+' '+u+' '+(q.postData()||''));if(u.startsWith('kunder')&&q.method()=='POST')for(const x of JSON.parse(q.postData()))K.push({id:K.length+1,opfoelg:null,oprettet:d(0),kunde_noter:[],...x});return sv(r,201,[{}])}
if(!har&&/lister/.test(u))return sv(r,400,{});const m=/cvr=eq\.(\d+)/.exec(u);sv(r,200,u.startsWith('kunder')?m?K.filter(x=>x.cvr==m[1]):K:[])});
// et selskab med nyt regnskab: lad som om Aarhus Vand kom i går
await c.route(/rest\/v1\/radar\?.*offentliggjort/,r=>sv(r,200,[{cvr_nummer:'32562361',offentliggjort:d(-1),periode_slut:'2025-12-31',resultat:148286,resultat_forrige:57211}]));
const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>L.push('JSFEJL '+e.message));
try{await p.goto(U+'#watchlist');await p.waitForSelector('[data-aendr]');if(har){await p.click('[data-aendr]');await p.waitForSelector('.aet',{timeout:20000});L.push((await p.innerText('#hrV')).replace(/\s+/g,' '));await p.screenshot({path:`li-a${w}.png`});await p.click('[data-luk]')}
await p.goto(U+'#watchlist/virksomheder');await p.waitForTimeout(800);L.push('lister synlige '+await p.isVisible('#lvS'));if(har){await p.selectOption('#lvS','Billund');L.push(await p.innerText('#mineListe a'))}
await p.click('#imp summary');if(w<700){await p.fill('#impTekst','10403782\n12345678, 45349918 tlf 86 12 34 56 cpr 0101011234 47458714');await p.click('#impFind')}else await p.setInputFiles('#impFil','liste.xlsx');
await p.waitForSelector('#impGem');L.push(await p.innerText('#impSvar'),(await p.innerText('.impl')).replace(/\s+/g,' '));if(har)await p.fill('#impListe','Møder i januar');await p.screenshot({path:`li-b${w}${har}.png`,fullPage:true});await p.click('#impGem');await p.waitForTimeout(2500);L.push(await p.innerText('#impSvar'));
await p.goto(U+'#47458714');await p.click('#pf-noter');await p.waitForTimeout(1200);L.push('felt '+(await p.innerText('#mitLister').catch(()=>'-')).replace(/\s+/g,' '));if(har){await p.fill('.lform input','Ny liste');await p.click('.lform button');await p.waitForTimeout(500);await p.locator('#mit').screenshot({path:`li-c${w}.png`})}
L.push('BRED '+await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}catch(e){L.push('svar '+await p.innerText('#impSvar').catch(()=>'?'));L.push('STOP '+e.message.slice(0,250))}console.log(L.join('\n  '))}));await b.close()})()
