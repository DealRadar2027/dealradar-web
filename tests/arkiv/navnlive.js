const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright'),fs=require('fs');const W=ROD+'/',U='https://dealradar2027.github.io/dealradar-web/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});
for(const [n,w,h,hash] of [['m1',390,844,''],['m2',390,844,'#raadgiver'],['s',320,700,''],['pc',1240,800,'']]){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});p.on('pageerror',e=>console.log(n,'JSFEJL',e.message));
await p.goto(U+hash);if(!hash)await p.waitForSelector('#tListe li',{timeout:12000}).catch(()=>console.log(n,'ingen liste'));await p.waitForTimeout(600);
console.log(n,'bredde',await p.evaluate(()=>document.documentElement.scrollWidth),'logohøjde',await p.evaluate(()=>document.querySelector('#logo').offsetHeight),await p.title());await p.screenshot({path:'navnlive-'+n+'.png'});}
await b.close()})()
