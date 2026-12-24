// Learning section: right content per stage, no exercise with danger signs, breathing timer, pictures. node tests/education.js
const{chromium}=require('playwright'),path=require('path'),assert=require('assert');
(async()=>{const b=await chromium.launch();try{
 const errs=[],p=await(await b.newContext({viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('file://'+path.join(__dirname,'../app/mother.html'));
 const set=o=>p.evaluate(o=>{S=DEF();Object.assign(S,o);if(o.w)S.lmp=addD(jNow(),-o.w*7);if(o.d)S.baby=addD(jNow(),-o.d);UI={};save();render()},o),
  all=()=>p.evaluate(()=>{document.querySelectorAll('#main details').forEach(d=>d.open=true);return $('main').innerText}),shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/edu-'+n+'.png',fullPage:true})};
 // Pregnant: opened from the labour card.
 await set({track:'preg',w:30});await p.evaluate(()=>document.querySelectorAll('#main details').forEach(d=>d.open=true));await p.click('[data-a=edu]');let t=await all();
 for(const s of['زایمان فیزیولوژیک','بی‌اختیاری ادرار','۲۰ تا ۳۰ دقیقه','۶ تا ۹ بار','حق شماست','انوکساپارین','۱۵۰ دقیقه','جفت سرراهی','آغوز','۲۴ ساعت'])assert(t.includes(s),s);
 assert.equal(await p.locator('#main .fig svg').count(),5);assert(!t.includes('با توجه به پرونده‌ی شما، پیش از هر'));assert(!/undefined|NaN/.test(t));await shot('preg');
 // Breathing: 4 s in, 4 s out (7.5 a minute, inside the guide's 6 to 9), ends by itself.
 await p.click('[data-a=brGo]');assert((await p.innerText('#brw')).includes('دم'));
 assert.deepEqual(await p.evaluate(()=>[0,3,4,8,119].map(s=>{UI.br=Date.now()-s*1000-50;return brPhase()})),[['دم',4,1],['دم',1,1],['بازدم',4,1],['دم',4,2],['بازدم',1,15]]);
 await p.evaluate(()=>{UI.br=Date.now()-121e3;brTick()});assert.equal(await p.locator('#brw').count(),0);
 // High-risk file: ask first. Danger sign recorded: no exercise at all.
 for(const k of['pt','tw','chr','pe','vte']){assert(await p.evaluate(k=>RK.some(x=>x[0]==k),k),k);await p.evaluate(k=>{S.prof={g:1,p:0,a:0,age:28,h:160,w0:60,r:{[k]:1}};render()},k);assert((await all()).includes('پیش از هر ورزشی'))}
 await p.evaluate(()=>{S.sx={t:Date.now(),l:['m0']};render()});t=await all();assert(t.includes('ورزش نکنید')&&!t.includes('حرکت گربه'));assert.equal(await p.locator('[data-a=brGo]').count(),0);
 // After birth: breastfeeding and newborn, no labour texts; opened from the newborn card.
 await set({track:'post',d:10});await p.evaluate(()=>document.querySelectorAll('#main details').forEach(d=>d.open=true));await p.click('[data-a=edu]');t=await all();
 for(const s of['لب پایین به بیرون برگشته','تکان شدید ندهید','قولنج','۲۲ تا ۲۴','ترشح چرکی چشم'])assert(t.includes(s),s);assert(!t.includes('اپیدورال')&&!t.includes('حرکت گربه'));await shot('post');
 // Not offered before pregnancy or after a loss.
 await set({track:'pre',tab:'guide'});assert.equal(await p.locator('[data-a=gc][data-v=edu]').count(),0);await p.evaluate(()=>{UI.gc='edu';render()});assert(!(await all()).includes('زایمان فیزیولوژیک'));
 await set({track:'preg',w:20,tab:'guide'});await p.evaluate(()=>{S.end={d:jNow(),w:20};UI.gc='edu';render()});t=await all();assert(!t.includes('آغوز')&&!t.includes('زایمان فیزیولوژیک'));
 // Fits a narrow phone.
 await p.setViewportSize({width:320,height:700});for(const o of[{track:'preg',w:30,tab:'guide'},{track:'post',d:10,tab:'guide'}]){await set(o);await p.evaluate(()=>{UI.gc='edu';render()});await all();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 assert.deepEqual(errs,[]);console.log('all education checks passed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
