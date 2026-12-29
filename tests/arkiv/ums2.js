const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:560},deviceScaleFactor:2});await p.goto('file://./um.html');await p.screenshot({path:'um2.png'});await b.close()})()
