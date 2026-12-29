const ROD=require('path').join(__dirname,'../..'),PRIVAT=process.env.DEALRADAR||ROD+'/../dealradar';
const {chromium}=require('playwright');const live=process.argv[3]=='live',W=process.argv[2].split(',').map(Number),U='https://regnskabskompasset.dk/';
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});await Promise.all(W.map(async w=>{const tlf=w<800,c=await b.newContext({viewport:{width:w,height:844},hasTouch:tlf,isMobile:tlf}),p=await c.newPage(),L=[w];p.on('pageerror',e=>L.push('JSFEJL '+e.message.slice(0,150)));
if(!live)await c.route(/regnskabskompasset\.dk\/(\?.*)?$/,r=>r.fulfill({path:ROD+'/index.html'}));
const T=20000,klar=async cvr=>{await p.waitForFunction(x=>location.hash==='#'+x&&!document.querySelector('#fi[aria-busy=true]')&&document.querySelector('#fi h2')&&document.querySelector('#fi .fakta').textContent.includes(x),String(cvr),{timeout:T})},pos=()=>p.innerText('#bladr b'),bred=async n=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))L.push('FOR BRED '+n)};
const strog=async(x0,x1,y0=null,dy=0)=>{const bx=await p.locator('#ovs .stort').boundingBox();y0??=bx.y+bx.height/2;await p.evaluate(([x0,x1,y,dy])=>{const el=document.elementFromPoint(x0,y),t=(x,y)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});const f=(n,x,y,l)=>el.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:l?[t(x,y)]:[],changedTouches:[t(x,y)]}));f('touchstart',x0,y,1);f('touchmove',(x0+x1)/2,y+dy/2,1);f('touchend',x1,y+dy,0)},[x0,x1,y0,dy])};
try{await p.goto(U+'?d='+w+'#top/alle/k-SILKEBORG/res');await p.waitForSelector('#tListe a[href="#34704074"]',{timeout:T});
const k=p.locator('#tListe a[href="#34704074"]');await k.scrollIntoViewIfNeeded();await p.evaluate(()=>scrollBy(0,37));const y0=await p.evaluate(()=>scrollY);await k.click();await klar(34704074);await p.waitForSelector('.pl li.foerst');
L.push(await pos(),(await p.innerText('.stort')).replace(/\n/g,' '),(await p.innerText('.pl')).replace(/\n/g,' '),'|',await p.innerText('.tilbage'));await bred('profil');await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`d1-${w}.png`});
const by=async()=>Math.round((await p.locator('#bladr').boundingBox()).y),b0=await by();
const nr3=await p.evaluate(()=>history.state.bl.l[2]);
if(tlf){await strog(w-60,w-60-150);await klar(nr3);L.push('strøg',await pos(),'y',b0,await by());await strog(60,220);await klar(34704074);L.push(await pos());
await strog(60,100);await strog(60,180,null,90);await strog(10,200);await p.waitForTimeout(300);L.push('korte/skrå/kant:',await pos())}
else{await p.keyboard.press('ArrowRight');await klar(nr3);L.push('pil',await pos());await p.keyboard.press('ArrowLeft');await klar(34704074);L.push(await pos())}
await p.locator('#bladr [data-d="1"]').focus();await p.keyboard.press('Enter');await klar(nr3);L.push('enter',await pos(),'fokus',await p.evaluate(()=>document.activeElement.dataset.d),'lyd',await p.textContent('#bladrSig'));
for(let i=0;i<4;i++)await p.click('#bladr [data-d="1"]',{timeout:5000});const m=await p.evaluate(()=>location.hash.slice(1));await klar(m);L.push('hurtigt',await pos());
if(w>=1024){L.push('liste',await p.locator('#bliste').isVisible(),await p.innerText('#bliste [aria-current] span'));await p.click('#bliste li:last-child a');await klar(await p.evaluate(()=>history.state.bl.l.at(-1)))}
else while(await p.getAttribute('#bladr [data-d="1"]','aria-disabled')!=='true'){await p.click('#bladr [data-d="1"]');await klar(await p.evaluate(()=>location.hash.slice(1)))}
L.push('sidst',await pos(),await p.getAttribute('#bladr [data-d="1"]','aria-disabled'));await bred('sidst');
await p.goBack();await p.waitForTimeout(900);L.push('tilbage',await p.evaluate(()=>location.hash),'rul',y0,await p.evaluate(()=>scrollY));
}catch(e){L.push('STOP',e.message.slice(0,200))}
console.log(L.join(' '));}));await b.close()})()
