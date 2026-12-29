const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const ny=process.argv[2]!='live',U='https://regnskabskompasset.dk/';
const A={direktion:[{navn:'Kim Testesen',id:'81cee8963ded9416d6dbc399',rolle:'Direktør',siden:'2021-05-01'}],bestyrelse:[],ejere:[{navn:'Kim Testesen',id:'81cee8963ded9416d6dbc399',andel:'50-66,65 %'}],ansvarlige:[],stiftere:[{navn:'Kim Testesen'}]};
const B={roller:['Ejer, 50-66,65 %','Direktør'],detaljer:[{rolle:'Ejer, 50-66,65 %',siden:'2020-01-31',stemmer:'100 %'},{rolle:'Direktør',siden:'2021-05-01'}],andre:[{cvr:39747197,navn:'Priway ApS',by:'Kongens Lyngby',roller:['Direktør']}],flere:false};
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all([320,390,1240].flatMap(w=>(ny?['ny','gammel']:['live']).map(async m=>{const p=await b.newPage({viewport:{width:w,height:844}}),L=[w,m];p.on('pageerror',e=>L.push('JSFEJL '+e.message));let nede=false;
if(ny)await p.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
if(m=='ny')await p.route('**/clever-api*',r=>nede?r.fulfill({status:502,headers:{'access-control-allow-origin':'*'},body:'{}'}):r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(/person=/.test(r.request().url())?B:A)}));
try{await p.goto(U+'?x=1#35533729');const k=p.locator('#ejere .person');await k.first().waitFor({timeout:25000});L.push('navne',await k.count());
if(m!='ny')L.push('id-form',await k.first().getAttribute('data-p').then(x=>/^\d+$/.test(x)?'deltagernummer':/^[0-9a-f]{24}$/.test(x)?'mærke':'?'));
await k.first().focus();await p.keyboard.press('Enter');await p.waitForSelector('#ejere .andre .lukp',{timeout:15000});const n=await p.locator('#ejere .andre').first().locator('ul').first().locator('li').count();L.push('roller',n,'BRED',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
if(m=='ny'){await p.locator('#ejere').scrollIntoViewIfNeeded();await p.screenshot({path:`t7-${w}.png`})}
await p.keyboard.press('Escape');L.push('esc',!(await p.locator('#ejere .andre').first().isVisible()),await p.evaluate(()=>document.activeElement.className));await p.keyboard.press('Enter');await p.click('#ejere .lukp');L.push('luk',!(await p.locator('#ejere .andre').first().isVisible()));
if(m=='ny'){nede=true;await k.nth(1).click();await p.waitForSelector('.pfejl');L.push('fejl:',await p.innerText('.pfejl'),'regnskab vises',await p.locator('.tal').first().isVisible())}
}catch(e){L.push('STOP',e.message.slice(0,150))}console.log(L.join(' '))})));await b.close()})()
