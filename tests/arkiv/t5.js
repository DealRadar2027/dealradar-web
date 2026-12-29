const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const U='https://regnskabskompasset.dk/',live=process.argv[2]=='live';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1240].map(async w=>{const c=await b.newContext({viewport:{width:w,height:844}}),p=await c.newPage(),L=[w],W=[];p.on('pageerror',e=>L.push('JSFEJL '+e.message));
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},sv=(r,s,j)=>r.fulfill({status:s,headers:H,contentType:'application/json',body:JSON.stringify(j)});
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
let mangler=false,foelg=[],nid=1,kunder=[{id:1,cvr:39747197,aarsag:'kunde',opfoelg:null,oprettet:'2026-12-01T10:00Z',kunde_noter:[]},{id:2,cvr:24256790,aarsag:'kunde',opfoelg:'2027-01-15',oprettet:'2026-12-01T10:00Z',kunde_noter:[]}];
const soeg=[{id:7,navn:'Tømrere i Silkeborg',krav:{branche:'tømrer',omr:'k-SILKEBORG'},kendt:null,set_den:'2026-12-26T10:00Z'}];
const opg=[{id:1,cvr:39747197,periode_slut:'2025-12-31',offentliggjort:'2026-07-07',rettet:null,kilder:['liste','soeg:7'],status:'ny'},{id:2,cvr:24256790,periode_slut:'2025-12-31',offentliggjort:'2026-02-04',rettet:'2026-03-01',kilder:['liste'],status:'ny'}];
await c.route(/rest\/v1\/(soegninger|profiler|kunder|kunde_noter|nyheder|foelg|opgaver|rpc\/lav_opgaver)/,r=>{const q=r.request(),m=q.method(),u=decodeURIComponent(q.url().split('/v1/')[1]),d=JSON.parse(q.postData()||'null');if(m=='OPTIONS')return sv(r,200,{});if(m!='GET')W.push(m+' '+u.slice(0,60)+' '+JSON.stringify(d).slice(0,90));
if(u.startsWith('foelg')){if(mangler)return sv(r,404,{});if(m=='POST'){foelg.push({id:nid++,soegning_id:d.soegning_id,siden:'2026-07-01'});return sv(r,201,[])}if(m=='DELETE'){foelg=foelg.filter(x=>'id=eq.'+x.id!=u.split('?')[1]);return sv(r,200,[])}return sv(r,200,foelg)}
if(u.startsWith('opgaver')){if(m=='PATCH'){opg.find(x=>u.endsWith('eq.'+x.id)).status=d.status;return sv(r,200,[])}return sv(r,200,foelg.length?opg:[])}
if(u.startsWith('kunder')){if(m=='PATCH'){Object.assign(kunder.find(x=>u.includes('id=eq.'+x.id)),d);return sv(r,200,[])}const f=u.match(/cvr=eq\.(\d+)/);return sv(r,200,f?kunder.filter(x=>x.cvr==f[1]):kunder)}
return sv(r,200,u.startsWith('soegninger')?soeg:[])});
await c.route(/[?&]offentliggjort=gte/,async r=>{if(!/radar_alle/.test(r.request().url()))return r.continue();const u=new URL(r.request().url());W.push('SØG '+u.searchParams.get('offentliggjort')+' '+u.searchParams.get('kommune'));return sv(r,200,[{cvr_nummer:39747197}])});
try{await p.addInitScript(()=>localStorage.setItem('dealradar_login',JSON.stringify({a:'A',r:'R',u:Date.now()+9e6,mail:'test@example.com'})));
await p.goto(U+'?t='+Math.random()+'#raadgiver');await p.waitForSelector('#foelgListe',{timeout:20000});await p.waitForTimeout(500);L.push('START '+(await p.innerText('#opgaver')).replace(/\n+/g,' / '));
await p.click('#foelgListe');await p.waitForSelector('.opg li',{timeout:15000});L.push('OPG '+(await p.innerText('.opg')).replace(/\n+/g,' / '));
await p.click('#soegListe [data-g=foelg]');await p.waitForFunction(()=>/Følger/.test(document.querySelector('#soegListe [data-g=foelg]').textContent));
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED');await p.locator('#opgaver').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('#opgaver').scrollIntoView());await p.screenshot({path:`t5-${w}.png`});
await p.locator('.opg li').first().locator('[data-o=dato]').click();await p.waitForTimeout(5000);L.push('EFTER DATO '+(await p.locator('.opg li').first().innerText()).match(/Du har allerede[^\n]*/)+' novo uændret '+kunder[1].opfoelg);
await p.locator('.opg li').first().locator('[data-o=faerdig]').click();await p.waitForTimeout(400);L.push('ny '+await p.locator('#opgaver > .opg li').count()+' færdig '+await p.innerText('#opgaver details summary'));
await p.click('#foelgListe');await p.waitForTimeout(500);L.push('slået fra: '+await p.innerText('#foelgListe')+' | følger tilbage '+JSON.stringify(foelg));
mangler=true;await p.reload();await p.waitForTimeout(3500);L.push('uden tabel skjult '+!(await p.isVisible('#opgaver'))+' '+!(await p.isVisible('[data-g=foelg]'))+' liste '+await p.locator('#mineListe li').count());
}catch(e){L.push('STOP '+e.message.slice(0,250))}console.log(w==390?L.concat(W).join('\n'):L.filter(x=>/^\d+$|STOP|BRED|JSFEJL|EFTER|slået|uden tabel/.test(x)).join(' ; '))}));await b.close()})()
