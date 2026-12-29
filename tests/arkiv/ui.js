const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');(async()=>{
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:900},deviceScaleFactor:2,acceptDownloads:true});const p=await c.newPage();
const errs=[],t=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
p.on('requestfinished',async r=>{if(r.url().includes('/rest/'))t.push([Math.round(r.timing().responseEnd),(await r.response()).status(),decodeURIComponent(r.url().split('v1/')[1]).slice(0,40)])});
const st=async n=>{await p.waitForTimeout(2500);console.log(n,'|',await p.textContent('#info'),'|',await p.textContent('#kMedian'),'|',await p.textContent('#fejl'),'| links',await p.locator('#rows a').count())};
await p.goto('http://127.0.0.1:8098/');await st('start');
const s=async o=>{await p.click('#nulstil');for(const[k,v]of Object.entries(o))v===true?await p.check('#'+k):await p.fill('#'+k,v);await p.click('.btn')};
await s({});await st('alle');
await s({branche:'tømrer',sted:'aarhus',skjul:true});await st('tømrer aarhus skjul');console.log('mærker',await p.locator('.rb').count());
await s({branche:'62',sted:'8000'});await st('kode+postnr');await p.screenshot({path:'desktop.png'});console.log('mærker',await p.locator('.rb').count());
const[d]=await Promise.all([p.waitForEvent('download'),p.click('#csv')]);await d.saveAs('ud.csv');
const l=fs.readFileSync('ud.csv','utf8').split('\n');const i=l[0].replace('\ufeff','').split(';').indexOf('reklamebeskyttet');console.log('csv',l.length-1,'beskyttede',l.slice(1).filter(x=>/;true;/.test(x)).length,i);
await s({q:'a,b)("\\%*',branche:'x"),(y',sted:"o'(,"});await st('sære tegn');
await s({q:'10000003',regnskab:true});await st('cvr uden regnskab');
await s({branche:'vvs'});await p.click('[data-c=branche]');await st('sorter branche');
await p.setViewportSize({width:390,height:844});await s({branche:'tømrer',sted:'aarhus'});await p.waitForTimeout(1500);await p.screenshot({path:'mobil.png',fullPage:false});await p.locator('.scroll').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('main').scrollIntoView());await p.screenshot({path:'mobil2.png'});
console.log('sidebredde',await p.evaluate(()=>document.documentElement.scrollWidth));
t.sort((a,b)=>b[0]-a[0]);console.log('langsomste',t.slice(0,5));console.log('fejl',errs.filter(e=>!/fonts|ERR_/.test(e)));await b.close()})()
