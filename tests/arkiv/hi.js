const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
// Lokal side mod opdigtede svar (eller "live" = ægte side og funktion)
const {chromium}=require('playwright'),fs=require('fs');const live=process.argv[2]=='live';(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const roller=[{rolle:'Direktør',fra:'2011-03-17',til:'2018-02-19'},{rolle:'Ejer, 100 %',fra:'2011-03-17',til:'2017-11-01'}],tidl=[{cvr:22222222,navn:'Opdigtet Lukket ApS',lukket:'2020-05-05',roller:roller.slice(0,1)},{cvr:13590400,navn:'Opdigtet Aktiv A/S med et meget langt navn til test',lukket:null,roller}];
const hist=[{dato:'2025-01-01',slags:'branche',titel:'Ny branche',fra:'Detailhandel med personbiler, varebiler og minibusser',til:'Detailhandel med motorkøretøjer'},{dato:'2018-02-19',slags:'ledelse',titel:'Tiltrådt',til:'Direktør',hvem:{navn:'Test Testesen',id:'m1'}},{dato:'2017-11-01',slags:'ejer',titel:'Ikke længere ejer',hvem:{navn:'Opdigtet Holding ApS',cvr:22222222}},...Array.from({length:20},(_,i)=>({dato:'2010-01-'+String(i+1).padStart(2,'0'),slags:'ledelse',titel:'Fratrådt',fra:'Medlem af bestyrelsen',hvem:{navn:'Prøve Person '+i,id:'x'+i}}))];
await Promise.all([[320,'light'],[390,'dark'],[768,'light'],[1300,'dark']].map(async([w,m])=>{const c=await b.newContext({viewport:{width:w,height:844},colorScheme:m,ignoreHTTPSErrors:true}),p=await c.newPage(),f=[];p.on('pageerror',e=>f.push(e.message));
try{if(!live){await p.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html','utf8')}));
await p.route(/functions\/v1\/clever-api/,r=>{const q=new URL(r.request().url()).searchParams;let d;if(q.get('navn'))d={personer:[{navn:'Test Testesen',antal:0,selskaber:[],tidligereAntal:2,tidligere:tidl}],flere:false};else if(q.has('historik'))d={haendelser:hist,flere:false};else if(q.get('person'))d={detaljer:[],her:roller,andre:[],tidligere:tidl};else return r.continue();r.fulfill({json:d,headers:{'access-control-allow-origin':'*'}})})}
await p.goto('https://regnskabskompasset.dk/#33576943');await p.waitForSelector('#pf-ejere',{timeout:20000});await p.click('#pf-ejere');await p.waitForTimeout(1200);
await p.click('#hlog>summary');await p.waitForSelector('.hlog li',{timeout:15000});const n=await p.locator('.hlog li').count();
const pk=p.locator('.hlog .person').first();await pk.click();await p.waitForSelector('#hlog .andre .tidl, #hlog .andre p',{timeout:15000});await p.waitForTimeout(700);
const t=await p.locator('#hlog .andre').first().innerText();const s=p.locator('#hlog .tidl summary').first();if(await s.count())await s.click();
await p.screenshot({path:`hi${w}.png`,fullPage:true});
await p.locator('[data-h=selskab]').click();const ns=await p.locator('.hlog li').count();
const leg=await p.locator('#legale .person').count();
const br=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
console.log(w,m,'linjer',n,'selskab',ns,'legale',leg,'over',br,JSON.stringify(live?t.replace(/[A-ZÆØÅ][a-zæøå]+ [A-ZÆØÅ]\S+/g,'~').slice(0,260):t.slice(0,260)),'FEJL',f);
}catch(e){console.log(w,'STOP',e.message.slice(0,300),f)}}));await b.close()})()
