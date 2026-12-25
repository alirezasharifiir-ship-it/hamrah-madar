// Learning section: right content per stage, no exercise with danger signs, breathing timer, pictures. node tests/education.js
const{chromium}=require('playwright'),path=require('path'),assert=require('assert');
(async()=>{const b=await chromium.launch();try{
 const errs=[],p=await(await b.newContext({viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('file://'+path.join(__dirname,'../app/mother.html'));
 const set=o=>p.evaluate(o=>{S=DEF();Object.assign(S,o);if(o.w)S.lmp=addD(jNow(),-o.w*7);if(o.d)S.baby=addD(jNow(),-o.d);UI={};save();render()},o),
  all=()=>p.evaluate(()=>{document.querySelectorAll('#main details').forEach(d=>d.open=true);return $('main').innerText}),shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/edu-'+n+'.png',fullPage:true})};
 // Pregnant: opened from the labour card.
 await set({track:'preg',w:30});await p.evaluate(()=>document.querySelectorAll('#main details').forEach(d=>d.open=true));await p.click('[data-a=edu]');let t=await all();
 for(const s of['زایمان فیزیولوژیک','بی‌اختیاری ادرار','۲۰ تا ۳۰ دقیقه','۶ تا ۹ بار','حق شماست','انوکساپارین','۱۵۰ دقیقه','جفت سرراهی','آغوز','۲۴ ساعت'])assert(t.includes(s),s);
 assert.equal(await p.locator('#main .fig svg image').count(),5);assert(await p.evaluate(()=>Promise.all(EXP.map(u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth);i.onerror=()=>r(0);i.src=u}))).then(a=>a.every(w=>w==720))));assert(!t.includes('با توجه به پرونده‌ی شما، پیش از هر'));assert(!/undefined|NaN/.test(t));await shot('preg');
 // Breathing: 4 s in, 4 s out (7.5 a minute, inside the guide's 6 to 9), ends by itself.
 await p.click('[data-a=brGo]');assert((await p.innerText('#brw')).includes('دم'));
 assert.deepEqual(await p.evaluate(()=>[0,3,4,8,119].map(s=>{UI.br=Date.now()-s*1000-50;return brPhase()})),[['دم',4,1],['دم',1,1],['بازدم',4,1],['دم',4,2],['بازدم',1,15]]);
 await p.evaluate(()=>{UI.br=Date.now()-121e3;brTick()});assert.equal(await p.locator('#brw').count(),0);
 // High-risk file: ask first. Danger sign recorded: no exercise at all.
 for(const k of['pt','tw','chr','pe','vte']){assert(await p.evaluate(k=>RK.some(x=>x[0]==k),k),k);await p.evaluate(k=>{S.prof={g:1,p:0,a:0,age:28,h:160,w0:60,r:{[k]:1}};render()},k);assert((await all()).includes('پیش از هر ورزشی'))}
 await p.evaluate(()=>{S.sx={t:Date.now(),l:['m0']};render()});t=await all();assert(t.includes('ورزش نکنید')&&!t.includes('حرکت گربه'));assert.equal(await p.locator('[data-a=brGo]').count(),0);
 // High blood pressure logged only in the diary, and the three conditions of this pregnancy, hide the moves; breathing stays.
 const bp=(...L)=>p.evaluate(L=>{S.sx=null;S.prof=null;S.logs.preg=L.map((x,i)=>({t:Date.now()-(L.length-i)*864e5,v:[null,x[0],x[1],null],gt:0}));UI={gc:'edu'};S.tab='guide';render()},L),
  hid=async()=>{const t=await all();return[!t.includes('حرکت گربه'),t.includes('ورزش‌ها نمایش داده نمی‌شود'),t.includes('در این بارداری فشار خون بالا ثبت کرده‌اید')]};
 await bp([110,70]);assert.deepEqual(await hid(),[false,false,false]);
 for(const x of[[140,85],[120,90],[165,112]]){await bp([125,80],x);assert.deepEqual(await hid(),[true,true,false],x.join())}
 await bp([131,70]);await p.evaluate(()=>{S.prof={g:1,p:0,a:0,age:28,h:160,w0:60,bs:100,bd:60,r:{}};render()});assert.deepEqual(await hid(),[true,true,false]);assert.equal(await p.locator('[data-a=brGo]').count(),1);
 await bp([145,92],[118,76]);assert.deepEqual(await hid(),[false,false,true]);
 await p.evaluate(()=>{S.logs.preg=[{t:Date.now()-400*864e5,v:[null,170,112,null],gt:0}];render()});assert.deepEqual(await hid(),[false,false,false]);
 for(const k of['plc','cvx','rom']){await bp();await all();await p.check('[data-c=exq][data-v='+k+']');assert.deepEqual(await hid(),[true,true,false],k);assert.equal((await all()).includes('همین حالا به بیمارستان دارای زایشگاه'),k=='rom');
  assert.equal(await p.evaluate(k=>clean(JSON.parse(JSON.stringify(S))).prof.r[k],k),1);await p.evaluate(()=>{S.tab='home';render();document.querySelectorAll('#main details').forEach(d=>d.open=true)});assert(await p.isChecked('#pr_'+k));assert(await p.isVisible('#pg'));await p.evaluate(()=>{S.tab='guide';render()});if(k=='plc')await shot('stop');await p.uncheck('[data-c=exq][data-v='+k+']');assert.deepEqual(await hid(),[false,false,false],k)}
 await p.evaluate(()=>{S.prof.r={plc:1,ces:1};A.newPreg()});assert.deepEqual(await p.evaluate(()=>S.prof.r),{ces:1});
 // After birth: breastfeeding and newborn, no labour texts; opened from the newborn card.
 await set({track:'post',d:10});await p.evaluate(()=>document.querySelectorAll('#main details').forEach(d=>d.open=true));await p.click('[data-a=edu]');t=await all();
 for(const s of['لب پایین به بیرون برگشته','تکان شدید ندهید','قولنج','۲۲ تا ۲۴','ترشح چرکی چشم'])assert(t.includes(s),s);assert(!t.includes('اپیدورال')&&!t.includes('حرکت گربه'));await shot('post');
 // Twins: first and open when ticked, last and closed otherwise; feeding card after birth, also for two children of one age.
 const first=()=>p.evaluate(()=>{const d=document.querySelector('#main details');return[d.querySelector('summary').textContent,d.open]}),tw=o=>p.evaluate(o=>{S.prof={g:1,p:0,a:0,age:28,h:160,w0:60,r:o};S.tab='guide';UI={gc:'edu'};render()},o);
 await set({track:'preg',w:30});await tw({tw:1});assert.deepEqual(await first(),['👯 بارداری دوقلو یا چندقلو',true]);t=await all();for(const s of['۶ تا ۱۴','هر چهار هفته','ص ۸۹','ص ۲۰۲','هم‌زمان شیر بدهید','پریناتولوژیست'])assert(t.includes(s),s);await shot('twins');
 assert((await p.evaluate(()=>kickCard())).includes('کم شدن حرکت یکی'));await tw({});assert(!(await first())[0].includes('👯'));assert((await all()).includes('بارداری دوقلو'));assert(!(await p.evaluate(()=>kickCard())).includes('چندقلویی'));
 await set({track:'post',d:10});await tw({});assert(!(await first())[0].includes('👯'));await tw({tw:1});assert.deepEqual(await first(),['👯 شیردهی و مراقبت دوقلو و چندقلو',true]);
 await tw({});await p.evaluate(()=>{S.kids=[kidNew('ب',S.baby)];render()});assert((await first())[0].includes('👯'));await p.evaluate(()=>{S.kids=[kidNew('ب',addD(S.baby,-900))];render()});assert(!(await first())[0].includes('👯'));
 // Not offered before pregnancy or after a loss.
 await set({track:'pre',tab:'guide'});assert.equal(await p.locator('[data-a=gc][data-v=edu]').count(),0);await p.evaluate(()=>{UI.gc='edu';render()});assert(!(await all()).includes('زایمان فیزیولوژیک'));
 await set({track:'preg',w:20,tab:'guide'});await p.evaluate(()=>{S.end={d:jNow(),w:20};UI.gc='edu';render()});t=await all();assert(!t.includes('آغوز')&&!t.includes('زایمان فیزیولوژیک'));
 // Fits a narrow phone.
 await p.setViewportSize({width:320,height:700});for(const o of[{track:'preg',w:30,tab:'guide'},{track:'post',d:10,tab:'guide'}]){await set(o);await p.evaluate(()=>{UI.gc='edu';render()});await all();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 assert.deepEqual(errs,[]);console.log('all education checks passed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
