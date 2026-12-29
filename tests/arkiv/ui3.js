const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');const U='http://127.0.0.1:8098/';
const run=async(navn,fn,opt={})=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true,...opt});const p=await c.newPage();const e=[],t=[];
p.on('pageerror',x=>e.push(x.message));p.on('requestfinished',async r=>{if(r.url().includes('/rest/'))t.push([Math.round(r.timing().responseEnd),decodeURIComponent(r.url().split('v1/')[1]).slice(0,60)])});
const st=async n=>{await p.waitForTimeout(1300);console.log(navn,n,'|',await p.textContent('#krav'),'|',await p.textContent('#info'),'|',await p.textContent('#kAntal'),await p.textContent('#kMedian'),'|',await p.textContent('#fejl'),'| rk',await p.locator('#rows tr').count(),'flere',await p.locator('#flere').isVisible())};
const s=async o=>{await p.click('#nulstil');for(const[k,v]of Object.entries(o))v===true?await p.check('#'+k):await p.fill('#'+k,v);await p.click('.btn')};
await fn(p,s,st);t.sort((a,b)=>b[0]-a[0]);console.log(navn,'langsomst',JSON.stringify(t.slice(0,2)),'fejl',e);await b.close()};
Promise.all([
run('A',async(p,s,st)=>{await p.goto(U);await st('start');await s({branche:'tømrer',sted:'aarhus'});await st('tø+aa');await s({branche:'43',sted:'21'});await st('43+21');await s({branche:'findesikke'});await st('ingen');await s({q:'holding',sted:'aarhus'});await st('navn');
await s({q:'a,b)("\\%*',branche:'x"),(y',sted:"o'(,"});await st('sære');
await p.click('[data-p=vaekst]');await st('preset');await p.click('#flere');await st('flere');await p.click('[data-c=ansatte]');await st('sort ansatte');
await s({branche:'tømrer',sted:'aarhus'});const[d]=await Promise.all([p.waitForEvent('download'),p.click('#csv')]);await d.saveAs('ud.csv');const l=fs.readFileSync('ud.csv','utf8').split('\n');console.log('csv',l.length-1,'beskyttede',l.filter(x=>/;true;/.test(x)).length)}),
run('FALD',async(p,s,st)=>{await p.route(/radar_(brancher|steder)/,r=>r.fulfill({status:404,body:'{"message":"findes ikke"}'}));await p.goto(U);await s({branche:'tømrer',sted:'aarhus'});await st('uden lister')}),
run('TIMEOUT',async(p,s,st)=>{let n=0;await p.goto(U);await st('start');await p.route(/radar_alle/,r=>{n++;return n==1?r.fulfill({status:500,body:'{"message":"canceling statement due to statement timeout"}'}):r.continue()});await p.fill('#branche','tømrer');await p.click('.btn');await st('1 fejl');await p.unroute(/radar_alle/);await p.route(/radar_alle/,r=>r.fulfill({status:500,body:'{"message":"canceling statement due to statement timeout"}'}));await p.click('.btn');await st('alle fejl')}),
run('MOBIL',async(p,s,st)=>{await p.goto(U);await s({branche:'tømrer',sted:'aarhus'});await st('m');console.log('bredde',await p.evaluate(()=>document.documentElement.scrollWidth));await p.evaluate(()=>document.querySelector('main').scrollIntoView());await p.screenshot({path:'m3.png'})},{viewport:{width:390,height:700}})
]).catch(e=>console.log('TESTFEJL',e.message));
