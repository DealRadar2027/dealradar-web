const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const n=process.argv[2];const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const U='https://dealradar2027.github.io/dealradar-web/';
const ny=async vp=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:vp.width<500?2:1,isMobile:vp.width<500,hasTouch:vp.width<500});const p=await c.newPage();await p.route(u=>u.href.startsWith(U),r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(ROD+'/index.html')}));p.on('pageerror',e=>console.log('JSFEJL',e.message));return p};
const bred=async(p,t)=>console.log(t,'bredde',await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]),'info',await p.textContent('#info'));
await Promise.all([(async()=>{const p=await ny({width:390,height:844});await p.goto(U);await p.waitForTimeout(4500);await p.screenshot({path:n+'-m1.png'});await bred(p,'start');
await p.fill('#branche','tømrer');await p.fill('#sted','aarhus');await p.click('.btn[type=submit]');await p.waitForTimeout(3500);await p.screenshot({path:n+'-m2.png'});await bred(p,'søg');
await p.goto(U+'#19685039');await p.waitForTimeout(6000);await p.screenshot({path:n+'-m3.png',fullPage:true});await bred(p,'firma')})(),
(async()=>{const p=await ny({width:1280,height:800});await p.goto(U);await p.waitForTimeout(4500);await p.screenshot({path:n+'-pc.png'})})(),
(async()=>{const p=await ny({width:320,height:640});await p.goto(U);await p.waitForTimeout(4500);await bred(p,'320')})()]);await b.close()})().catch(e=>console.log('STOP',e.message))
