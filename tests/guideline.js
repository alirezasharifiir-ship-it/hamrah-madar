// Checks texts and warnings that follow the national guideline (4th revision, 1403). Page numbers are the printed ones. Needs Playwright: node tests/guideline.js
const{chromium}=require('playwright'),path=require('path'),assert=require('assert');
(async()=>{const b=await chromium.launch();try{
 const errs=[],open=async f=>{const p=await(await b.newContext({viewport:{width:390,height:844}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+path.join(__dirname,'../app',f));return p};
 const p=await open('mother.html');
 const at=(w,s)=>p.evaluate(([w,s])=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7);return syWarn({s:s,m:3,z:7})},[w,s]);
 const red=h=>h.includes('note bad'),yel=h=>h.includes('note warn');
 let h=await at(30,{wl:1});assert(red(h)&&h.includes('کیسه‌ی آب'));                 // p.64
 h=await at(10,{bl:1});assert(!red(h)&&yel(h));h=await at(10,{bl:2});assert(red(h)); // p.94
 h=await at(25,{bl:1});assert(red(h));                                               // p.95
 h=await p.evaluate(()=>{S=DEF();S.track='post';S.baby=addD(jNow(),-10);return[syWarn({s:{bl:1},m:3}),syWarn({s:{sw:3},m:3}),SYT.post.includes('sw')]});assert(!red(h[0])&&red(h[1])&&h[2]);
 // Weight: 1.5 kg or more within a week (p.39, 49), from the second trimester.
 const wg=(w,d,g)=>p.evaluate(([w,d,g])=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7);const t=Date.now(),e={t:t,v:[70+g,null,null,null],gt:0};S.logs.preg=[{t:t-d*864e5,v:[70,null,null,null],gt:0},e];return logWarn('preg',e)},[w,d,g]);
 assert((await wg(28,6,1.8)).includes('1.8'));assert.equal(await wg(28,6,1),'');assert.equal(await wg(28,20,2),'');assert.equal(await wg(9,6,2),'');
 const rk=(w,r)=>p.evaluate(([w,r])=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7);S.prof=Object.assign({r:r},{g:2,p:1,age:28,h:165,w0:60});return riskCard(w)},[w,r]);
 assert((await rk(6,{ces:1})).includes('۵ تا ۷'));assert(!(await rk(20,{ces:1})).includes('۵ تا ۷'));
 h=await rk(12,{chr:1});assert(h.includes('آسپرین')&&h.includes('تیروئید'));assert(!(await rk(12,{pe:1})).includes('تیروئید'));assert((await rk(12,{rh:1})).includes('کومبس'));
 assert((await p.evaluate(()=>WKS[18][5])).includes('۱۶ تا ۱۸'));
 assert.equal(await p.evaluate(()=>DP[11]),'افکار آسیب زدن به خود','stored danger codes keep their meaning');
 // ----- Audit fixes of version 2.4 -----
 const gl=(g,t)=>p.evaluate(([g,t])=>glLevel(g,t),[g,t]),nt=(v,gt,o)=>p.evaluate(([v,gt,o])=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-26*7);S.prof=Object.assign({r:{},g:2,p:1,a:0,age:28,h:165,w0:60},o);const e={t:Date.now(),v:v,gt:gt};S.logs.preg=[e];return logWarn('preg',e)},[v,gt,o]);
 assert.deepEqual([await gl(88,0),await gl(92,0),await gl(126,0),await gl(119,2),await gl(125,2),await gl(200,2),await gl(65,0)],[0,1,2,0,1,2,3]); // p.99, 101
 h=await nt([null,null,null,300],0);assert(red(h)&&h.includes('خیلی بالاست'));h=await nt([null,null,null,94],0);assert(yel(h)&&!red(h));
 h=await nt([null,125,85,null],0,{bs:95,bd:60});assert(yel(h)&&h.includes('95/60'),h);assert.equal(await nt([null,120,72,null],0,{bs:95,bd:60}),'');   // p.37
 assert(red(await nt([null,165,100,null],0,{bs:95,bd:60})));
 assert.deepEqual(await p.evaluate(()=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-30*7);const w=x=>Date.now()-(30-x)*6048e5;S.logs.preg=[{t:w(10),v:[60,100,60,null],gt:0},{t:w(28),v:[70,132,70,null],gt:0}];const a=bpBase();S.logs.preg.shift();return[a,bpBase()]}),[[100,60],null]);
 h=await rk(30,{});assert(!h.includes('۳۸ تا ۳۹'));
 const ro=(w,r,o)=>p.evaluate(([w,r,o])=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7);S.prof=Object.assign({r:r,g:2,p:1,age:28,h:165,w0:60},o);return riskCard(w)},[w,r,o]);
 assert((await ro(30,{},{age:36})).includes('۳۸ تا ۳۹'));assert((await ro(14,{sb:1},{age:36})).includes('آسپرین'));assert((await ro(14,{lbw:1},{age:36})).includes('آسپرین'));assert(!(await ro(14,{},{age:36})).includes('آسپرین')); // p.126
 h=await ro(20,{vte:1},{});assert(h.includes('پیشگیری از لخته'));assert((await ro(20,{smk:1,var:1},{})).includes('واریس'));
 h=await at(30,{ob:2,db:2,cg:1});assert(red(h));h=await at(30,{ob:1,db:1,cg:1});assert(yel(h)&&!red(h));assert(!(await at(30,{db:1})).includes('قلب')); // p.63
 assert((await p.evaluate(()=>supCard(20))).includes('ویتامین ث'));
 // Texts
 const tx=await p.evaluate(()=>[PV[3].join(),WKS[11][5],JSON.stringify(VX),DM.slice(0,11).length,DM[10],DM.length]);
 assert(!tx[0].includes('در صورت تجویز')&&tx[1].includes('متخصص زنان')&&tx[2].includes('۵ تا ۶ سالگی')&&tx[4]=='افکار آسیب زدن به خود یا نوزاد');
 // Mother's own pressure and temperature after birth: form, storage, report, midwife view
 await p.evaluate(()=>{S=clean({track:'post',baby:addD(jNow(),-12),prof:{g:1,p:1,age:30,h:165,w0:60,bs:110,bd:70,r:{gdm:1,vte:1}}});S.tab='log';UI={};render()});
 if(!await p.locator('#mbs').count())await p.evaluate(()=>{const b=[...document.querySelectorAll('[data-a]')].find(x=>/مادر/.test(x.textContent)&&x.dataset.a!='tab');b&&b.click()});
 await p.fill('#mbs','۱۵۰');await p.click('[data-a=mbAdd]');assert.equal(await p.evaluate(()=>S.mb.length),0,'one number alone is refused');
 await p.fill('#mbs','۱۵۰');await p.fill('#mbd','۹۵');await p.fill('#mbc','۳۸.۶');await p.click('[data-a=mbAdd]');
 h=await p.content();assert(h.includes('تب پس از زایمان')&&h.includes('۱۴۰/۹۰ یا بالاتر'));
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/mb.png',fullPage:true});
 assert((await p.evaluate(()=>riskCard(0))).includes('روز ۳۰ تا ۴۲'));
 const back=await p.evaluate(()=>clean(JSON.parse(JSON.stringify(S))));assert.deepEqual([back.mb[0].s,back.mb[0].d,back.mb[0].c,back.prof.bs],[150,95,38.6,110]);
 assert.deepEqual(await p.evaluate(()=>clean({mb:[{t:1,s:'<b>',d:3},{t:0,c:37},'x',null,{t:5,c:37}],prof:{bs:'<img>',bd:9}}).mb.length),1);
 const code=await p.evaluate(()=>encodeCode(payload()));await p.evaluate(()=>{S.shr.lg=0});assert.deepEqual(await p.evaluate(()=>[payload().mb,payload().bb]),[undefined,undefined],'not sent when the mother turned it off');
 // Whole pages still render at every stage.
 for(const w of[5,12,16,18,30,41])await p.evaluate(w=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7-1);S.prof={r:{ces:1,rh:1,chr:1,sb:1},g:2,p:1,age:36,h:165,w0:60};UI={};render()},w);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/g.png',fullPage:true});
 const m=await open('midwife.html');
 const al=(w,s,tr)=>m.evaluate(([w,s,tr])=>{const n=new Date();const l=jOf(Date.now()-w*6048e5);return alerts({tr:tr||'preg',lmp:l,bd:tr?jOf(Date.now()-9*864e5):null,dl:[[Date.now(),s,3,7,'']]}).filter(a=>a[1].includes('علامت')).map(a=>a[0])},[w,s,tr]);
 assert.deepEqual(await al(30,{wl:1}),[2]);assert.deepEqual(await al(30,{bl:1}),[2]);assert.deepEqual(await al(10,{bl:1}),[1]);assert.deepEqual(await al(30,{bk:1}),[]);assert.deepEqual(await al(40,{bl:1},'post'),[]);
 const mv=await m.evaluate(c=>{D=fresh();const x=merge(decodeCode(c)).p;CUR=x.id;VIEW='pt';return{a:alerts(x),h:ptView(),bb:x.bb,mb:x.mb.length}},code);
 assert(mv.a.some(x=>x[0]==2&&x[1].includes('تب مادر'))&&mv.a.some(x=>x[1].includes('۱۴۰/۹۰'))&&mv.a.some(x=>x[1].includes('لخته')),JSON.stringify(mv.a));assert(mv.h.includes('150/95')&&mv.h.includes('110/70')&&mv.mb==1);
 const ma=(o)=>m.evaluate(o=>alerts(Object.assign({tr:'preg',lmp:jOf(Date.now()-26*6048e5)},o)).map(a=>a[0]+a[1]).join('|'),o),nw=Date.now();
 assert(/2[^|]*قند خیلی بالا/.test(await ma({lg:[[nw,null,null,null,300,0]]})));assert((await ma({lg:[[nw,null,125,85,null,0]],bb:[95,60]})).includes('بالاتر از مبنا'));assert(!(await ma({lg:[[nw,null,125,85,null,0]]})).includes('فشار'));
 assert((await ma({tr:'post',bd:null,lg:[[nw,null,165,112,null,0]]})).includes('۱۶۰/۱۱۰'),'a reading just before birth still counts');
 assert((await ma({dl:[[nw,{ob:2,db:2,cg:1},3,7,'']]})).includes('علائم قلبی'));
 for(const L of['DM','DB','SYK','RKK'])assert.deepEqual(await p.evaluate(L=>L=='SYK'?Object.keys(SY):L=='RKK'?RK.map(x=>x[0]):window[L].length,L),await m.evaluate(L=>L=='SYK'?Object.keys(SY):L=='RKK'?Object.keys(RK):window[L].length,L),L+' is the same in both apps');
 const d=[await p.evaluate(()=>DP.length),await m.evaluate(()=>DP.length)];assert.equal(d[0],d[1]);
 assert.deepEqual(errs,[]);console.log('all guideline checks passed')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
