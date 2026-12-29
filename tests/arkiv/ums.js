const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:600}});await p.goto('file://'+__dirname+'/um.html');await p.screenshot({path:'um.png',fullPage:true});await b.close()})()
