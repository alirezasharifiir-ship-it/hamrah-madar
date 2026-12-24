// Checks the child part against the "healthy child" booklet of the Ministry of Health. Page numbers are the printed ones of the non-physician booklet. Needs Playwright: node tests/child.js
const{chromium}=require('playwright'),path=require('path'),assert=require('assert');
(async()=>{const b=await chromium.launch();try{
 const errs=[],open=async f=>{const p=await(await b.newContext({viewport:{width:390,height:844}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+path.join(__dirname,'../app',f));return p};
 const p=await open('mother.html'),m=await open('midwife.html');
 const fv=(c,d,w)=>p.evaluate(a=>feverLevel(...a),[c,d,w]);
 assert.deepEqual([await fv(37.5,30,0),await fv(37.4,30,0),await fv(36.4,30,0),await fv(36.5,30,0),await fv(37.6,30,1),await fv(38,30,1),await fv(37.6,70,0),await fv(38,70,0),await fv(36,70,0),await fv(39,150,0),await fv(38,400,0)],[2,0,3,0,0,2,0,2,0,1,4]); // p.4
 const kid=(age,o)=>p.evaluate(([age,o])=>{S=clean(Object.assign({track:'post',baby:addD(jNow(),-age),sex:'m'},o));UI={};S.tab='home';render();return document.getElementById('main').textContent},[age,o]);
 const wt=(d,w)=>({t:Date.now()-d*864e5,v:[w,null,null,null],gt:0});
 let h=await kid(5,{birth:{ty:0,w:3400,ga:39},logs:{post:[wt(0,3.13)]}});assert(h.includes('بیش از ۷٪')&&!h.includes('بیش از ۱۰٪ است')&&!h.includes('معاینه‌ی شبکیه‌ی چشم لازم'));          // p.37
 h=await kid(5,{birth:{ty:0,w:3400,ga:39},logs:{post:[wt(0,3.0)]}});assert(h.includes('بیش از ۱۰٪ است'));
 h=await kid(5,{birth:{ty:0,w:3400,ga:39},logs:{post:[wt(0,3.2)]}});assert(!h.includes('کاهش وزن بیش از'));
 h=await kid(20,{birth:{ty:0,w:3400,ga:39},logs:{post:[wt(1,3.3)]}});assert(h.includes('به وزن تولد رسیده باشد'));
 h=await kid(20,{birth:{ty:0,w:3400,ga:39},logs:{post:[wt(12,3.3)]}});assert(!h.includes('به وزن تولد رسیده باشد'),'an early weight is not judged later');
 h=await kid(10,{birth:{ty:0,w:1900,ga:33}});assert(h.includes('و معاینه‌ی شبکیه‌ی چشم لازم است'));h=await kid(10,{birth:{ty:0,w:4200,ga:39}});assert(h.includes('تکرار نمونه‌ی پاشنه‌ی پا لازم است')); // p.20, 55
 const hl=()=>p.evaluate(()=>healthTab());
 await kid(75,{birth:{ty:0,w:2300,ga:38}});assert((await hl()).includes('قطره‌ی آهن</'.slice(0,9))&&(await p.evaluate(()=>smallB())));assert(/data-v="bi"/.test(await hl()));await kid(75,{birth:{ty:0,w:3300,ga:39}});assert(!/data-v="bi"/.test(await hl()));await kid(175,{});assert(/data-v="bi"/.test(await hl())); // p.19
 const z=(k,v)=>p.evaluate(a=>zTag(...a),[k,v]);
 assert((await z('wfa',1.2)).includes('احتمال اضافه‌وزن')&&(await z('wfa',.9)).includes('طبیعی')&&(await z('hca',2.5)).includes('طبیعی')&&(await z('hca',3.1)).includes('bad')&&(await z('lfa',-2.2)).includes('bad')); // p.5-8
 for(const k of['wfa','lfa','hca'])for(const v of[-3.5,-2.5,0,1.5,2.5,3.5])assert.equal((await z(k,v)).includes('>طبیعی<'),(await m.evaluate(a=>zLbl(...a),[k,v]))=='طبیعی',k+v);
 const gs=(a,b,d)=>p.evaluate(([a,b,d])=>{S=clean({track:'post',baby:addD(jNow(),-200),logs:{post:[{t:Date.now()-d*864e5,v:[a,null,null],gt:0},{t:Date.now(),v:[b,null,null],gt:0}]}});return growStop(S.logs.post[1])},[a,b,d]);
 assert((await gs(7,7,20)).includes('بیشتر نشده'));assert.equal(await gs(7,7.2,20),'');assert.equal(await gs(7,7,5),'');
 const t=await p.evaluate(()=>[JSON.stringify(FS),milkCard(),teethCard(),rulesCard(),JSON.stringify(FT)]);
 assert(t[0].includes('هم زرده و هم سفیده')&&!t[0].includes('پس از یک سالگی شروع')&&t[0].includes('۳ تا ۵ روز'));   // p.25, 29
 assert(t[1].includes('۴۸ ساعت')&&!t[1].includes('۴ روز'));assert(t[2].includes('۱۶ ماهگی'));                        // p.39, 13
 assert.deepEqual(await p.evaluate(()=>[DB[0],DB[8],DB.length]).then(x=>[x[0].slice(0,9),x[1].slice(0,5),x[2]]),['شیر نخورد','کبودی',12]);
 // Every tab renders at every age
 for(const a of[2,20,75,200,300,500,720])await p.evaluate(a=>{S=clean({track:'post',baby:addD(jNow(),-a),sex:'f',birth:{ty:0,w:2300,ga:35}});['home','log','guide'].forEach(function(t){S.tab=t;['day','grow','dev','hl','mom'].forEach(function(s){UI={spost:s};render()})})},a);
 if(process.env.SHOTS)for(const s of['hl','dev']){await p.evaluate(s=>{S.baby=addD(jNow(),-270);S.tab='log';UI={spost:s};render();document.querySelectorAll('details').forEach(d=>d.open=d.textContent.includes('🚩')||d.textContent.includes('🛟'))},s);await p.screenshot({path:process.env.SHOTS+'/kid-'+s+'.png',fullPage:true})}
 // Midwife
 const code=await p.evaluate(()=>{S=clean({track:'post',sex:'m',baby:addD(jNow(),-20),birth:{ty:0,w:3400,ga:39},logs:{post:[{t:Date.now()-864e5,v:[3.2,null,41],gt:0}]},bl:{tp:[{t:Date.now(),c:37.6,w:0}]}});return encodeCode(payload())});
 const al=await m.evaluate(c=>{D=fresh();const x=merge(decodeCode(c)).p;CUR=x.id;ptView();return alerts(x)},code),has=(l,s)=>assert(al.some(a=>a[0]==l&&a[1].includes(s)),s+JSON.stringify(al));
 has(2,'زیر بغل 37.6');has(1,'به وزن تولد نرسیده');has(1,'دور سر بزرگ');
 assert(!(await m.evaluate(()=>alerts({tr:'post',bd:jOf(Date.now()-20*864e5),tp:[[Date.now(),37.6,1]]}))).some(a=>a[1].includes('37.6')));
 assert.deepEqual(errs,[]);console.log('all child checks passed')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
