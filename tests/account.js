// Checks the optional online account end to end against the real PHP API with a temporary SQLite database. Needs php-cli with pdo_sqlite and Playwright: node tests/account.js
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{spawn,execFileSync}=require('child_process');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hm-')),web=path.join(tmp,'web'),data=path.join(tmp,'data');fs.mkdirSync(data);
 for(const d of['app','api'])fs.cpSync(path.join(__dirname,'..',d),path.join(web,d),{recursive:true});
 const cfg=f=>fs.writeFileSync(path.join(web,'api/config.php'),`<?php return ['dsn'=>'sqlite:${f}'];`),db=path.join(data,'m.sqlite');try{fs.unlinkSync(path.join(web,'api/config.php'))}catch(e){}
 const port=20000+Math.floor(Math.random()*20000),base=`http://127.0.0.1:${port}`,php=spawn('php',['-d','opcache.enable=0','-S',`127.0.0.1:${port}`,'-t',web],{stdio:'ignore',env:{...process.env,PHP_CLI_SERVER_WORKERS:'4'},detached:true});
 const br=await chromium.launch(),errs=[];
 try{
  for(let i=0;i<50;i++){try{await fetch(base);break}catch(e){await new Promise(r=>setTimeout(r,100))}}
  const call=async(a,d,tok,h)=>{const r=await fetch(`${base}/api/index.php?a=${a}`,{method:'POST',headers:Object.assign({'X-App':'1'},tok?{'X-Token':tok}:{},h),body:JSON.stringify(d||{})});return{s:r.status,j:await r.json()}};
  const phone=async()=>{const c=await br.newContext({viewport:{width:390,height:844}});await c.route(u=>!u.href.startsWith(base),r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+'/app/mother.html');return p};
  const acc=p=>p.click('#hdr [data-v=acc]'),idle=p=>p.waitForFunction(()=>!ABUSY),txt=p=>p.innerText('#main');
  const fill=(p,o)=>p.evaluate(o=>{document.querySelectorAll('#main details').forEach(d=>d.open=true);for(const k in o)$(k).value=o[k]},o);
  // Not set up, or badly set up: the app stays usable and says so.
  assert.equal((await call('ping')).j.e,'setup');let a=await phone();await acc(a);await a.waitForSelector('[data-a=acPing]');assert((await txt(a)).includes('در دسترس نیست'));
  cfg(path.join(web,'bad.sqlite'));assert.equal((await call('ping')).s,500,'a database inside the public folder is refused');assert(!fs.existsSync(path.join(web,'bad.sqlite')));
  cfg(db);await a.click('[data-a=acPing]');await a.waitForSelector('#acph');
  // Sign up with existing data.
  await a.evaluate(()=>{S.lmp=addD(jNow(),-100);S.me.n='مادر آزمایشی';S.me.im='data:image/jpeg;base64,'+'QUJD'.repeat(3000);S.dl=[{t:Date.now(),k:'preg',s:{na:1},m:3,z:7,n:'یادداشت محرمانه'}];save();render()});
  await fill(a,{acph:'09120000001',acpw:'12345678',acp2:'12345678'});await a.click('[data-a=acUp]');assert(await a.evaluate(()=>$('toast').className.includes('bad')),'digits-only password is refused');
  await fill(a,{acph:'۰۹۱۲۰۰۰۰۰۰۱',acpw:'گل‌سرخ123',acp2:'گل‌سرخ123'});await a.click('[data-a=acUp]');assert(await a.evaluate(()=>$('toast').textContent.includes('مال کیست')&&!ACC),'asks whose data it is');await a.check('#acmy');await a.click('[data-a=acUp]');assert(await a.evaluate(()=>$('toast').textContent.includes('حریم خصوصی')&&!ACC),'no account without consent');await a.check('#acag');await a.click('[data-a=acUp]');await a.waitForSelector('#acrc');await idle(a);
  const code=await a.innerText('#acrc');assert(/^([0-9A-Z]{5}-){4}[0-9A-Z]{5}$/.test(code));if(process.env.SHOTS)await a.screenshot({path:process.env.SHOTS+'/acc-code.png'});await a.click('[data-a=acOk]');
  let st=await a.evaluate(()=>[ACC.rev,ACC.er,ACC.h==aFp()]);assert.deepEqual(st,[1,'',true]);if(process.env.SHOTS)await a.screenshot({path:process.env.SHOTS+'/acc.png',fullPage:true});
  // Nothing readable and no secret reaches the server.
  const dk=await a.evaluate(()=>ACC.dk),tok=await a.evaluate(()=>ACC.tok),dump=()=>fs.readdirSync(data).map(f=>fs.readFileSync(path.join(data,f)).toString('utf8')).join('');
  let D=dump();for(const x of['QUJDQUJD','محرمانه','مادر آزمایشی','گل‌سرخ',dk,tok,code,code.replace(/-/g,'')])assert(!D.includes(x),'leak: '+x);assert(D.includes('989120000001'));
  // Second phone: wrong password, then sign in and get the data back.
  const b=await phone();await acc(b);await b.waitForSelector('#acph');await b.click('[data-a=acM][data-v=in]');await fill(b,{acph:'09120000001',acpw:'غلط-غلط-غلط'});await b.click('[data-a=acIn]');await b.waitForFunction(()=>$('toast').textContent.includes('درست نیست'));await idle(b);
  await fill(b,{acph:'+98 912 000 0001',acpw:'گل‌سرخ123'});await b.click('[data-a=acIn]');await b.waitForFunction(()=>S.dl.length==1);await idle(b);assert.equal(await b.evaluate(()=>S.me.n),'مادر آزمایشی');assert.equal(await b.evaluate(()=>S.me.im&&S.me.im.length),12023,'photo comes back with the account');
  // Automatic upload, then a conflict on the other phone that is never resolved silently.
  await b.evaluate(()=>{S.me.n='از گوشی دوم';save();clearTimeout(ATM);ATM=0;aAuto()});await b.waitForFunction(()=>ACC.rev==2&&!ABUSY);
  await a.evaluate(()=>{S.me.n='از گوشی اول';save();clearTimeout(ATM);ATM=0;aAuto()});await a.waitForFunction(()=>ACC.cf==1&&!ABUSY);assert.equal(await a.evaluate(()=>S.me.n),'از گوشی اول');
  await a.waitForSelector('[data-a=acMine]');await a.click('#nav [data-v=home]');assert((await txt(a)).includes('پشتیبان خودکار متوقف'));await acc(a);await a.click('[data-a=acMine]');await a.waitForFunction(()=>!ACC.cf&&ACC.rev==3&&!ABUSY);
  await b.reload();await b.waitForFunction(()=>ACC.cf==1);await acc(b);await b.click('[data-a=acGet]');await b.waitForFunction(()=>S.me.n=='از گوشی اول'&&!ACC.cf);await idle(b);
  // Shared phone: a second mother starts empty, and leaving can clear the phone.
  const s=await phone();await s.evaluate(()=>{S.lmp=addD(jNow(),-100);S.me.n='نفر اول';save();localStorage.setItem('mama_prev','نفر اول')});await acc(s);await s.waitForSelector('#acnw');if(process.env.SHOTS)await s.screenshot({path:process.env.SHOTS+'/own.png',fullPage:true});
  await fill(s,{acph:'09120000077',acpw:'رمز نفر دوم',acp2:'رمز نفر دوم'});await s.check('#acnw');await s.check('#acag');await s.click('[data-a=acUp]');await s.waitForSelector('#acrc');await idle(s);
  assert.deepEqual(await s.evaluate(()=>[S.me.n,!!S.lmp,S.me.ph,ACC.rev,JSON.stringify(localStorage).includes('نفر اول')]),['',false,'09120000077',1,false]);
  await s.click('[data-a=acOk]');await s.evaluate(()=>{S.lmp=addD(jNow(),-50);S.me.n='نفر دوم';save()});
  await s.route('**/api/index.php?a=put',r=>r.abort(),{times:1});await s.click('[data-a=acOutW]');await s.waitForFunction(()=>$('toast').textContent.includes('چیزی پاک نشد'));await idle(s);assert(await s.evaluate(()=>!!ACC&&S.me.n=='نفر دوم'),'failed backup never clears');
  await s.click('[data-a=acOutW]');await s.waitForFunction(()=>!ACC&&!ABUSY);assert(await s.evaluate(()=>!JSON.stringify(localStorage).includes('نفر دوم')));
  await s.click('[data-a=acM][data-v=in]');await fill(s,{acph:'09120000077',acpw:'رمز نفر دوم'});await s.click('[data-a=acIn]');await s.waitForFunction(()=>S.me.n=='نفر دوم'&&!!S.lmp);await idle(s);await fill(s,{acd:'رمز نفر دوم'});await s.click('[data-a=acDel]');await s.waitForFunction(()=>!ACC&&!ABUSY);
  // A reply lost on the way is not a conflict.
  await a.evaluate(()=>{S.me.n='پاسخ گم‌شده';save();clearTimeout(ATM);ATM=0});await a.route('**/api/index.php?a=put',async r=>{await r.fetch();await r.abort()},{times:1});await a.evaluate(()=>aAuto());await a.waitForFunction(()=>ACC.er=='net'&&!ABUSY);
  await a.evaluate(()=>aAuto());await a.waitForFunction(()=>ACC.er==''&&!ABUSY);assert.deepEqual(await a.evaluate(()=>[ACC.cf,ACC.rev]),[0,5]);
  // Too big for the server: retried without the album, and the album on the phone survives a restore.
  await a.evaluate(()=>{const o=api;window.__api=o;api=function(x,d){return x=='put'&&d.body.length>150000?Promise.reject({e:'big'}):o(x,d)};S.album=[{t:'x',n:'y',d:'',au:'',img:'data:image/jpeg;base64,'+'A'.repeat(200000)}];S=clean(S);save();clearTimeout(ATM);ATM=0;aAuto()});
  const al=await a.evaluate(()=>S.album.length);if(al){await a.waitForFunction(()=>ACC.na==1&&!ABUSY);await a.evaluate(()=>A.acGet(''));await a.waitForFunction(()=>!ABUSY);assert.equal(await a.evaluate(()=>S.album.length),al)}else console.log('note: album sample was not accepted');
  await a.evaluate(()=>{api=window.__api});
  // Previous versions.
  execFileSync('php',['-r',`$p=new PDO('sqlite:${db}');$p->exec("PRAGMA busy_timeout=4000");for($i=1;$i<8;$i++)$p->exec("INSERT INTO backups SELECT uid,'2020-01-0$i',rev,1577836800,body FROM backups WHERE d>'2021' AND uid=(SELECT id FROM users WHERE ph='989120000001') LIMIT 1");`]);
  await a.click('[data-a=acNow]');await idle(a);await a.click('[data-a=acList]');await a.waitForFunction(()=>ALS);assert.equal(await a.evaluate(()=>ALS.length),5);await a.click('[data-a=acGet][data-v="2020-01-05"]');await a.waitForFunction(()=>!ALS&&!ABUSY);
  // Change password: the other phone is signed out, old password and old code stop working.
  await fill(a,{aco:'گل‌سرخ123',acpw:'رمز-تازه-۵۵',acp2:'رمز-تازه-55'});await a.click('[data-a=acCh]');await a.waitForSelector('#acrc');await idle(a);const code2=await a.innerText('#acrc');assert.notEqual(code,code2);await a.click('[data-a=acOk]');
  await b.evaluate(()=>{S.me.n='ب';save();clearTimeout(ATM);ATM=0;aAuto()});await b.waitForFunction(()=>ACC.ex==1&&!ABUSY);assert((await txt(b)).includes('خارج شده‌اید'));
  // Forgotten password with the recovery code (typed loosely).
  await b.waitForSelector('[data-a=acM]');await b.click('[data-a=acM][data-v=re]');const re=async c=>{await fill(b,{acph:'09120000001',accd:c,acpw:'رمز سوم من',acp2:'رمز سوم من'});await b.click('[data-a=acRe]')};
  await re(code);await b.waitForFunction(()=>$('toast').textContent.includes('درست نیست'));await idle(b);await re(code2.toLowerCase().replace(/-/g,' '));await b.waitForSelector('[data-a=acOut]');await idle(b);
  // Wiping a phone signs out and never overwrites the server copy.
  const before=execFileSync('php',['-r',`echo (new PDO('sqlite:${db}'))->query('SELECT rev FROM users')->fetchColumn();`]).toString();
  await b.evaluate(()=>A.wipe());assert.deepEqual(await b.evaluate(()=>[ACC,localStorage.getItem('mama_acc')]),[null,null]);await b.waitForTimeout(300);assert.equal(execFileSync('php',['-r',`echo (new PDO('sqlite:${db}'))->query('SELECT rev FROM users')->fetchColumn();`]).toString(),before);
  // API hardening.
  assert.equal((await fetch(base+'/api/index.php?a=ping')).status,405);assert.equal((await call('list')).s,401);assert.equal((await call('list',{},'x'.repeat(43))).s,401);assert.equal((await call('nope')).s,404);
  const K='A'.repeat(43),W='A'.repeat(80);assert.equal((await call('register',{ph:"98912' OR 1",auth:K,rauth:K,wk:W,wr:W})).s,400);assert.equal((await call('register',{ph:'989120000001',auth:K,rauth:K,wk:W,wr:W})).j.e,'exists');
  const u=(await call('register',{ph:'989120000002',auth:K,rauth:K,wk:W,wr:W})).j.tok;assert.equal((await call('get',{},u)).s,404,'one user never sees another user');
  assert.equal((await call('put',{rev:0,pid:'0123456789abcdef',body:'<b>'.repeat(30)},u)).s,400);
  const race=await Promise.all([1,2,3,4].map(i=>call('put',{rev:0,pid:'0123456789abcde'+i,body:'A'.repeat(100)},u)));assert.deepEqual(race.map(r=>r.s).sort(),[200,409,409,409]);
  const g=[];for(let i=0;i<10;i++)g.push((await call('login',{ph:'989120000003',auth:K})).s);assert.deepEqual(g,[403,403,403,403,403,403,403,403,429,429]);
  assert.equal((await call('delete',{auth:'B'.repeat(43)},u)).s,403);assert.equal((await call('delete',{auth:K},u)).s,200);assert.equal((await call('list',{},u)).s,401);
  // Delete the account from the app.
  const c=await phone();await acc(c);await c.waitForSelector('#acph');await c.click('[data-a=acM][data-v=in]');await fill(c,{acph:'09120000001',acpw:'رمز سوم من'});await c.click('[data-a=acIn]');await c.waitForSelector('[data-a=acOut]');await idle(c);assert(await c.evaluate(()=>!!S.lmp));
  await fill(c,{acd:'رمز سوم من'});await c.click('[data-a=acDel]');await c.waitForFunction(()=>!ACC);assert(await c.evaluate(()=>!!S.lmp));
  assert.equal(execFileSync('php',['-r',`$p=new PDO('sqlite:${db}');echo $p->query('SELECT (SELECT COUNT(*) FROM users)+(SELECT COUNT(*) FROM backups)+(SELECT COUNT(*) FROM sessions)')->fetchColumn();`]).toString(),'0');
  assert.deepEqual(errs,[]);console.log('all account checks passed')
 }finally{await br.close();try{process.kill(-php.pid)}catch(e){}fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
