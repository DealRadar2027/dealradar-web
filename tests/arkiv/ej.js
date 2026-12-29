const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const W=ROD+'/',D=fs.readFileSync('../deno/ejere.json','utf8');
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
const lav=async(svar,fn,vej='#19685039')=>{const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});const p=await c.newPage();p.on('pageerror',e=>console.log('JSFEJL',e.message));
await p.route('https://dealradar2027.github.io/**',r=>{const f=new URL(r.request().url()).pathname.replace('/dealradar-web/','')||'index.html';return fs.existsSync(W+f)?r.fulfill({path:W+f}):r.abort()});
await p.route('**/functions/v1/ejere**',r=>r.fulfill(svar));await p.goto('https://dealradar2027.github.io/dealradar-web/'+vej,{waitUntil:'domcontentloaded'});await p.waitForTimeout(5000);
console.log(fn,await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('#ejere')?.innerText.replace(/\n+/g,' | ')]));
await (vej[0]=='#'&&fn=='ok'?p.locator('#ejere'):p).screenshot({path:'ej-'+fn+'.png'});};
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
await Promise.all([lav({status:200,headers:H,contentType:'application/json',body:D},'ok'),lav({status:404,headers:H,body:'{}'},'fejl'),lav({status:200,body:'{}'},'persondata','persondata.html')]);await b.close()})().catch(e=>console.log('STOP',e.message))
