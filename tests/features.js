// Checks agenda, calendar file, symptom log, loss path, several children, two-phone sync, microphone tool and the midwife hand-over. Needs Playwright: node tests/features.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const APP=path.join(__dirname,'../app'),SH=process.env.SHOTS;
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(APP,path.basename(q.url));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(f))}).listen(0,'127.0.0.1');
 await new Promise(r=>srv.once('listening',r));const base=`http://127.0.0.1:${srv.address().port}/`;
 const br=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}),errs=[];
 const page=async(f,perm=['microphone','clipboard-read','clipboard-write'])=>{const c=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true,permissions:perm});c.setDefaultTimeout(15000);await c.route(u=>!u.href.startsWith(base),r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+f);return p};
 const shot=async(p,n)=>{if(SH)await p.screenshot({path:`${SH}/${n}.png`,fullPage:true})};
 const txt=p=>p.innerText('#main'),sub=async(p,v)=>{await p.click('#nav [data-v=log]');await p.click(`#main [data-a=sub][data-v=${v}]`)};
 try{
  // Data written by the released version still loads and gains the new fields.
  const p=await page('mother.html');
  await p.evaluate(()=>{const o=DEF();['ap','rx','rd','dl','ts','end','pfd','kid','kids','nm'].forEach(k=>delete o[k]);o.shr={pf:1,lg:1,kk:1,ep:0};o.lmp=addD(jNow(),-210);o.done={pv0:1};o.logs.preg=[{t:Date.now(),v:[70,120,80,null],gt:0}];o.prof={g:1,p:0,a:0,age:36,h:160,w0:60,r:{pe:1,rh:1}};localStorage.setItem('mama',JSON.stringify(o))});await p.reload();
  assert.deepEqual(await p.evaluate(()=>[S.done.pv0,S.logs.preg.length,S.ap.length,S.kids.length,S.shr.dl,S.end]),[1,1,0,0,0,null]);
  let t=await txt(p);assert(t.includes('هفته‌ی ۳۰')&&t.includes('آنتی')===false&&t.includes('ضد D'));assert(!t.includes('آسپرین'),'aspirin prompt is only for early pregnancy');
  assert.equal(await p.locator('.fig svg').count(),1);await p.click('.wkh [data-v="31"]');assert((await txt(p)).includes('هفته‌ی ۳۱'));await shot(p,'preg');
  await p.evaluate(()=>{S.lmp=addD(jNow(),-85);render()});assert((await txt(p)).includes('آسپرین'));await p.evaluate(()=>{S.lmp=addD(jNow(),-210);UI={};save();render()});

  // Agenda and calendar file.
  await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);$('apx').value='سونوگرافی؛ <img src=x onerror=boom()>, نوبت خیلی طولانی برای آزمایش شکستن خط در فایل تقویم گوشی';$('aph').value='10:30';const j=addD(jNow(),1);$('apy').value=j[0];$('apm').value=j[1];$('apd').value=j[2];A.apAdd();$('rxn').value='لووتیروکسین';$('rxh1').value='20:00';A.rxAdd()});
  assert.equal(await p.locator('#main img').count(),0);assert.deepEqual(await p.evaluate(()=>[S.ap.length,S.rx[0].h.join()]),[1,'08:00,20:00']);
  await p.click('[data-c=rxd]');assert.equal(await p.evaluate(()=>todayRx().filter(x=>x.ok).length),1);
  await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));const dl=p.waitForEvent('download');await p.click('[data-a=ics]');const d=await dl;assert.equal(d.suggestedFilename(),'hamrah-madar.ics');
  const ics=fs.readFileSync(await d.path(),'utf8');assert(ics.startsWith('BEGIN:VCALENDAR\r\n')&&ics.endsWith('END:VCALENDAR\r\n'));
  for(const l of ics.split('\r\n'))assert(Buffer.byteLength(l)<=75,'long line');
  const un=ics.replace(/\r\n /g,'');assert.equal(un.split('BEGIN:VEVENT').length,un.split('END:VEVENT').length);assert(/DTSTART:\d{8}T103000/.test(un)&&/DTEND:\d{8}T113000/.test(un)&&un.includes('RRULE:FREQ=DAILY;COUNT=90')&&un.includes('\\, نوبت'));
  assert.equal(new Set(un.match(/UID:.*/g)).size,un.match(/UID:.*/g).length);
  const tm=await p.evaluate(()=>icsD(addD(jNow(),1)));assert(un.includes('DTSTART:'+tm+'T1030'));assert(!(await p.evaluate(()=>buildIcs(true).t.replace(/\r\n /g,''))).includes('لووتیروکسین'));

  // Symptoms and tests.
  await sub(p,'sym');await p.selectOption('#dl_hd','3');await p.selectOption('#dlm','0');await p.click('[data-a=dlAdd]');t=await txt(p);assert(t.includes('امروز را به فردا')&&t.includes('۱۴۸۰')&&!t.includes('یا نوزاد'));
  await p.selectOption('#dl_hd','1');await p.selectOption('#dlm','3');await p.click('[data-a=dlAdd]');assert.equal(await p.evaluate(()=>S.dl.length),1,'same day is updated');assert(!(await txt(p)).includes('امروز را به فردا'));await shot(p,'sym');
  await sub(p,'tst');await p.fill('#tsx','هموگلوبین ۱۱٫۸ <b>x</b>');await p.click('[data-a=tsAdd]');assert((await txt(p)).includes('<b>x</b>'));
  await sub(p,'ex');await p.click('[data-a=pfGo]');await p.evaluate(()=>{UI.pf=Date.now()-101000});await p.waitForFunction(()=>S.pfd[dkey(Date.now())]==1);

  // Microphone: gated, silent about heart rate, released on leaving.
  await sub(p,'mic');assert(await p.isDisabled('[data-a=micGo]'));await shot(p,'mic');await p.click('[data-c=micC]');await p.click('[data-a=micGo]');await p.waitForFunction(()=>MIC&&$('mcl').style.width!='0%');await p.selectOption('[data-c=micV]','2');assert.equal(await p.evaluate(()=>Math.round(MIC.g.gain.value)),10);
  assert(!/BPM|ضربان در دقیقه/.test(await txt(p)));await p.evaluate(()=>{window.TR=MIC.st.getTracks()[0]});await p.click('#nav [data-v=home]');assert.deepEqual(await p.evaluate(()=>[MIC,TR.readyState]),[null,'ended']);
  await sub(p,'mic');assert(await p.isDisabled('[data-a=micGo]'),'consent is asked every time');
  await p.click('[data-c=micC]');await p.click('[data-a=micGo]');await p.waitForFunction(()=>MIC);await p.evaluate(()=>{MIC.s-=301000});await p.waitForFunction(()=>!MIC);
  await p.evaluate(()=>{S.sx={t:Date.now(),l:['m2']};render()});assert.equal(await p.locator('[data-a=micGo]').count(),0);assert((await txt(p)).includes('الان وقت گوش دادن با گوشی نیست'));
  await p.evaluate(()=>{S.sx=null;S.kh=[{t:Date.now(),n:6,min:120}];render()});assert.equal(await p.locator('[data-a=micGo]').count(),0);
  await p.evaluate(()=>{S.kh=[];S.lmp=addD(jNow(),-100);render()});assert.equal(await p.locator('[data-a=micGo]').count(),0);await p.evaluate(()=>{S.lmp=addD(jNow(),-210);save();render()});
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error(),{name:'NotAllowedError'}))});await p.click('[data-c=micC]');await p.click('[data-a=micGo]');await p.waitForFunction(()=>$('main').innerText.includes('اجازه‌ی میکروفن داده نشد'));

  // Backup round trip keeps everything.
  assert(await p.evaluate(()=>{const k=o=>JSON.stringify(o,Object.keys(o).sort()),a=JSON.parse(JSON.stringify(S)),b=clean(JSON.parse(JSON.stringify(S)));return ['ap','rx','rd','dl','ts','pfd','nm','kid','end'].every(x=>JSON.stringify(a[x])==JSON.stringify(b[x]))}));
  await p.evaluate(()=>{const r=clean({v:2,ap:[{i:'x'},null,5],rx:'a',dl:[{t:1,k:'zz'},{t:5,k:'preg',s:{hd:9,__proto__:1,constructor:2}}],ts:[{i:'0123456789abcdef',d:['a',1,1]}],end:{d:[0,0,0]},kids:[null,{id:'<b>',baby:[1404,1,1]}]});if(r.ap.length||r.rx.length||r.ts.length||r.end||r.kids[0].id)throw new Error('bad data accepted')});

  // Loss path.
  await p.click('#nav [data-v=home]');await p.click('[data-a=ui][data-v=los]');await p.click('[data-a=lossSet]');t=await p.innerText('body');for(const w of ['هفته‌ی ۳۰','جنین','فروشگاه','🤰','نوزاد دارید'])assert(!t.includes(w),'after loss: '+w);assert.equal(await p.locator('.fig').count(),0);assert(t.includes('ضد D')&&t.includes('۱۴۸۰'));await shot(p,'loss');
  assert(!(await p.evaluate(()=>buildIcs(false).t)).includes('pv'));assert.equal(await p.evaluate(()=>partnerTxt()),'');
  await p.evaluate(()=>{S.shr.dl=S.shr.ts=1;S.me.n='سارا';save()});const lossMsg=await p.evaluate(()=>shareText());assert(!lossMsg.split('کد برای')[0].includes('هفته'));
  await p.evaluate(()=>A.lossUndo());assert((await txt(p)).includes('هفته‌ی ۳۰'));const okMsg=await p.evaluate(()=>shareText());
  await p.evaluate(()=>{S.end={d:jNow()};A.newPreg()});assert.deepEqual(await p.evaluate(()=>[S.lmp,S.end,S.done.pv0,S.logs.preg.length,S.ts.length]),[null,null,undefined,0,1]);

  // Two children.
  const m=await page('mother.html');await m.evaluate(()=>{S.track='post';S.baby=addD(jNow(),-200);S.kid.n='علی';S.bl.u.push({t:Date.now(),k:0});S.done.vx1=1;S.done.pp0=1;S.done.bg0=1;S.sup[dkey(Date.now())]={ad:1,fe:1};save();render()});
  await shot(m,'post');await m.evaluate(()=>{$('kn2').value='رضا';A.kadd()});
  assert.deepEqual(await m.evaluate(()=>[S.kid.n,S.bl.u.length,S.done.vx1,S.done.pp0,S.done.bg0,S.sup[dkey(Date.now())]]),['رضا',0,undefined,1,1,{fe:1}]);const id2=await m.evaluate(()=>payload().id);await m.reload();
  await m.click('[data-a=ksw]');assert.deepEqual(await m.evaluate(()=>[S.kid.n,S.bl.u.length,S.done.vx1,S.sup[dkey(Date.now())].ad,S.kids[0].n,payload().id==S.id]),['علی',1,1,1,'رضا',true]);assert(/^[0-9a-f]{16}$/.test(id2));
  for(const a of [10,130,200,300,400,600]){await m.evaluate(a=>{S.baby=addD(jNow(),-a);render()},a);assert.equal(await m.locator('.fig svg').count(),1)}await m.evaluate(()=>{S.baby=addD(jNow(),-200);save();render()});
  await sub(m,'mom');assert((await txt(m)).includes('کف لگن'));await shot(m,'mom');await m.click('[data-a=noise]');await m.waitForFunction(()=>NOI);await m.click('[data-a=noise]');

  // Sync with an empty phone, then back; twins are not mixed; private records never leave.
  await m.evaluate(()=>{S.dl=[{t:Date.now(),k:'post',s:{hd:2},m:1,z:5,n:'راز'}];S.ap=[{i:'00000000000000aa',d:addD(jNow(),2),h:'09:00',x:'واکسن',p:'',n:'',ok:0,u:1}];save()});
  assert(!(await m.evaluate(()=>JSON.stringify(syData()))).includes('راز'));
  const send=async(q,pw)=>{await q.click('#nav [data-v=home]');await q.evaluate(()=>{navigator.share=null;return navigator.clipboard.writeText('')});await q.evaluate(pw=>{$('sy1').value=pw;A.syOut()},pw);for(let i=0;i<80;i++){const x=await q.evaluate(()=>navigator.clipboard.readText());if(x.includes(':END'))return x;await q.waitForTimeout(100)}throw new Error('no code')};
  const recv=async(q,c,pw)=>{await q.evaluate(([c,pw])=>{$('syc').value=c;$('sy2').value=pw;A.syIn()},[c,pw])};
  const c1=await send(m,'گل‌سرخ۱۲۳');assert(c1.includes('MAMAS1:')&&!c1.includes('علی'));
  const f=await page('mother.html');await recv(f,c1,'wrong-pass');await f.waitForFunction(()=>$('toast').textContent.includes('درست نیست'));await recv(f,c1,'گل‌سرخ123');await f.waitForSelector('[data-a=syOk]');await f.click('[data-a=syOk]');
  assert.deepEqual(await f.evaluate(()=>[S.track,S.kid.n,S.bl.u.length,S.ap.length,S.done.vx1,S.dl.length]),['post','علی',1,1,1,0]);
  await f.evaluate(()=>{BL('f').push({t:Date.now(),k:2,q:60,m:0});S.ap[0].ok=1;S.ap[0].u=9;save()});const c2=await send(f,'12345678');
  await m.click('[data-a=ksw]');assert.equal(await m.evaluate(()=>S.kid.n),'رضا');await recv(m,c2,'12345678');await m.waitForSelector('[data-a=syOk]');await m.click('[data-a=syOk]');
  assert.deepEqual(await m.evaluate(()=>[S.kid.n,S.bl.f.length,S.kids[0].n,S.kids[0].bl.f.length,S.kids[0].bl.u.length,S.ap.length,S.ap[0].ok,S.dl.length]),['رضا',0,'علی',1,1,1,1,1]);

  // Midwife app reads the new fields.
  const w=await page('midwife.html');await w.fill('#p1','123456');await w.fill('#p2','123456');await w.click('[data-a=setup]');await w.waitForFunction(()=>D&&D.ks&&D.ks.length==1);
  const open=async c=>{await w.click('#nav [data-v=imp]');await w.fill('#code',c);await w.click('[data-a=check]');await w.click('[data-a=savePend]');await w.waitForFunction(()=>VIEW=='pt');return w.innerText('#main')};
  t=await open(okMsg);assert(t.includes('علائم روزانه')&&t.includes('هموگلوبین')&&t.includes('هفته‌ی ۳۰'));assert.equal(await w.locator('#main b >> text=/^x$/').count(),0);await shot(w,'mw');
  t=await open(lossMsg);assert(t.includes('پایان بارداری')&&t.includes('ضد D')&&!t.includes('ثبت‌نشده:'));
  const kid=await m.evaluate(()=>shareText());t=await open(kid);assert(t.includes('کودک: رضا'));assert.equal(await w.evaluate(()=>Object.keys(D.pts).length),2);
  assert.deepEqual(errs,[]);console.log('all feature checks passed')
 }finally{await br.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
