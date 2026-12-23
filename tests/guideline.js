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
 // Whole pages still render at every stage.
 for(const w of[5,12,16,18,30,41])await p.evaluate(w=>{S=DEF();S.track='preg';S.lmp=addD(jNow(),-w*7-1);S.prof={r:{ces:1,rh:1,chr:1,sb:1},g:2,p:1,age:36,h:165,w0:60};UI={};render()},w);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/g.png',fullPage:true});
 const m=await open('midwife.html');
 const al=(w,s,tr)=>m.evaluate(([w,s,tr])=>{const n=new Date();const l=jOf(Date.now()-w*6048e5);return alerts({tr:tr||'preg',lmp:l,bd:tr?jOf(Date.now()-9*864e5):null,dl:[[Date.now(),s,3,7,'']]}).filter(a=>a[1].includes('علامت')).map(a=>a[0])},[w,s,tr]);
 assert.deepEqual(await al(30,{wl:1}),[2]);assert.deepEqual(await al(30,{bl:1}),[2]);assert.deepEqual(await al(10,{bl:1}),[1]);assert.deepEqual(await al(30,{bk:1}),[]);assert.deepEqual(await al(40,{bl:1},'post'),[]);
 const d=[await p.evaluate(()=>DP.length),await m.evaluate(()=>DP.length)];assert.equal(d[0],d[1]);
 assert.deepEqual(errs,[]);console.log('all guideline checks passed')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
