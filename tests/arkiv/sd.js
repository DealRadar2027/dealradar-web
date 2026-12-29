const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const V=['virksomhed/39747197','virksomhed/24256790','virksomhed/22756214','kommune/silkeborg','liste/toemrere-silkeborg','virksomheder'];
for(const w of[320,390,1240]){const p=await b.newPage({viewport:{width:w,height:844}});for(const v of V){const r=await p.goto('http://127.0.0.1:8123/'+v);console.log(w,v,r.status(),await p.title(),await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
if(w==390)await p.screenshot({path:'sd-'+v.replace('/','-')+'.png'});}await p.close()}await b.close()})()
