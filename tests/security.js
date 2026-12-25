// Security features of 2.6: page policy, app lock, signed reports, encrypted backup file, SMS code, storage limits, idle accounts. node tests/security.js
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{spawn,execFileSync}=require('child_process'),csp=require('../tools/csp.js');
(async()=>{
 for(const[f,p]of csp.files){const t=fs.readFileSync(p,'utf8');assert.equal(csp.build(f,t),t,f+': run node tools/csp.js')}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hs-')),web=path.join(tmp,'web'),data=path.join(tmp,'data'),db=path.join(data,'m.sqlite'),sms=path.join(data,'sms');fs.mkdirSync(data);
 for(const d of['app','api'])fs.cpSync(path.join(__dirname,'..',d),path.join(web,d),{recursive:true});
 const cfg=x=>fs.writeFileSync(path.join(web,'api/config.php'),`<?php return ['dsn'=>'sqlite:${db}'${x||''}];`);cfg();
 const port=20000+Math.floor(Math.random()*20000),base=`http://127.0.0.1:${port}`,php=spawn('php',['-d','opcache.enable=0','-S',`127.0.0.1:${port}`,'-t',web],{stdio:'ignore',env:{...process.env,PHP_CLI_SERVER_WORKERS:'4'},detached:true});
 const br=await chromium.launch(),errs=[],SH=process.env.SHOTS;
 try{
  for(let i=0;i<50;i++){try{await fetch(base);break}catch(e){await new Promise(r=>setTimeout(r,100))}}
  const page=async(f,o={})=>{const c=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});await c.route(u=>!u.href.startsWith(base),r=>r.abort());if(o.init)await c.addInitScript(o.init);const p=await c.newPage();p.setDefaultTimeout(15000);p.ask=[];p.no='';p.on('pageerror',e=>errs.push(f+': '+e.message));p.on('dialog',d=>{p.ask.push(d.message());p.no&&d.message().includes(p.no)?d.dismiss():d.accept()});await p.goto(base+'/app/'+f);return p};
  const toast=(p,s)=>p.waitForFunction(s=>$('toast').textContent.includes(s),s),open=async p=>{await p.evaluate(()=>{S.tab='acc';render()});await p.waitForFunction(()=>AON===true);await p.waitForTimeout(60);await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true))},LS=p=>p.evaluate(()=>JSON.stringify(localStorage));

  // Policy: the page works, an injected handler, script or request to another site does not run.
  const m=await page('mother.html');await m.evaluate(()=>{window.__x=0;const d=document.createElement('div');d.innerHTML='<img src=x onerror="window.__x=1">';document.body.append(d);const s=document.createElement('script');s.textContent='window.__x=2';document.body.append(s)});await m.waitForTimeout(200);
  assert.equal(await m.evaluate(()=>window.__x),0);assert.equal(await m.evaluate(()=>fetch('https://example.com/').then(()=>'sent',()=>'blocked')),'blocked');

  // App lock.
  await m.evaluate(()=>{S.track='preg';S.lmp=addD(jNow(),-150);S.me.n='مادر قفل';S.album=[{t:'عکس',n:'',d:'',img:'data:image/jpeg;base64,'+'QUJD'.repeat(50000),au:''}];save()});await open(m);
  await m.fill('#lk1','12345678');await m.fill('#lk2','12345678');await m.click('[data-a=lkOn]');assert(await m.evaluate(()=>!LK));
  await m.fill('#lk1','قفل من ۱');await m.fill('#lk2','قفل من ۱');await m.click('[data-a=lkOn]');await toast(m,'قفل روشن شد');
  let s=await LS(m);assert(!s.includes('مادر قفل')&&!s.includes('QUJDQUJD'));assert.deepEqual(await m.evaluate(()=>Object.keys(localStorage)),['mama_lock']);
  await m.evaluate(()=>{for(let i=0;i<20;i++){S.me.n='نام '+i;save()}});await m.evaluate(()=>LQ);await m.reload();
  assert((await m.innerText('#main')).includes('قفل است'));assert(await m.isVisible('#hdr a[href="tel:115"]'));assert(!await m.isVisible('#nav'));assert.equal(await m.evaluate(()=>[save(),S.me.n,window.appBack()].join()),'false,,false');if(SH)await m.screenshot({path:SH+'/lock.png'});
  await m.fill('#lkp','غلط غلط');await m.click('[data-a=lkUn]');await toast(m,'رمز درست نیست');assert(await m.evaluate(()=>LOCKED&&!S.lmp));
  await m.fill('#lkp','قفل من 1');await m.press('#lkp','Enter');await m.waitForFunction(()=>!LOCKED);assert.deepEqual(await m.evaluate(()=>[S.me.n,S.album.length]),['نام 19',1]);
  await m.evaluate(()=>{S.kick={s:Date.now(),n:2}});assert(await m.evaluate(()=>lkBusy()),'never locks while counting');await m.evaluate(()=>{S.kick={s:0,n:0};S.me.n='آخرین';save();lockNow()});await m.waitForFunction(()=>LOCKED);assert(!(await m.innerHTML('#app')).includes('آخرین'));
  await m.fill('#lkp','قفل من ۱');await m.click('[data-a=lkUn]');await m.waitForFunction(()=>!LOCKED&&S.me.n=='آخرین');await m.evaluate(()=>A.lkOff());await m.waitForFunction(()=>!LK);assert.deepEqual(await m.evaluate(()=>[JSON.parse(localStorage.getItem('mama')).me.n,localStorage.getItem('mama_lock')]),['آخرین',null]);
  // Too big for one encrypted block: refused and nothing is lost.
  await m.evaluate(()=>{const a=S.album[0];a.img='data:image/jpeg;base64,'+'A'.repeat(4200000);save()});await open(m);await m.fill('#lk1','قفل من ۱');await m.fill('#lk2','قفل من ۱');await m.click('[data-a=lkOn]');await toast(m,'قفل روشن نشد');
  assert.equal(await m.evaluate(()=>!LK&&!LOCKED&&JSON.parse(localStorage.getItem('mama')).album[0].img.length),4200023);
  // Fits encrypted, but not beside the plain copy: still switched on.
  await m.evaluate(()=>{S.album[0].img='data:image/jpeg;base64,'+'A'.repeat(3000000);save()});await open(m);await m.fill('#lk1','قفل من ۱');await m.fill('#lk2','قفل من ۱');await m.click('[data-a=lkOn]');await toast(m,'قفل روشن شد');await m.reload();
  await m.fill('#lkp','قفل من ۱');await m.click('[data-a=lkUn]');await m.waitForFunction(()=>!LOCKED);assert.equal(await m.evaluate(()=>S.album[0].img.length),3000023);
  // Turning it off does not fit both either, and data survives.
  await m.evaluate(()=>A.lkOff());await m.waitForFunction(()=>!LK);await m.reload();assert.equal(await m.evaluate(()=>S.album[0].img.length),3000023);
  await m.evaluate(()=>{S.album=[];save()});

  // Encrypted backup file.
  const bk=async pw=>{await open(m);await m.fill('#bkp',pw);const d=m.waitForEvent('download');await m.click('[data-a=bkSave]');return(await d).path()};
  const f1=await bk('رمز فایل ۱'),t1=fs.readFileSync(f1,'utf8');assert(JSON.parse(t1).app=='mama-enc'&&!t1.includes('آخرین'));m.ask.length=0;const f0=await bk('');assert(m.ask.some(x=>x.includes('بدون رمز'))&&JSON.parse(fs.readFileSync(f0)).app=='mama');
  await m.evaluate(()=>{S.me.n='عوض شده';save()});await m.setInputFiles('[data-c=bkFile]',f1);await m.waitForSelector('#bko');await m.fill('#bko','غلط');await m.click('[data-a=bkOpen]');await toast(m,'درست نیست');await m.fill('#bko','رمز فایل ۱');await m.click('[data-a=bkOpen]');await m.click('[data-a=bkApply]');assert.equal(await m.evaluate(()=>S.me.n),'آخرین');

  // Report: consent once, plain text only after a separate yes, signature checked and remembered by the midwife app.
  const send=async p=>{await p.evaluate(()=>{navigator.clipboard.writeText('');S.tab='home';render()});await p.click('[data-a=sendCopy]');await p.waitForTimeout(250);return p.evaluate(()=>navigator.clipboard.readText())};
  m.ask.length=0;m.no='رمز نمی‌شود';assert.equal(await send(m),'','refusing the plain message sends nothing');assert.equal(m.ask.length,2);m.no='';m.ask.length=0;const plain=await send(m);assert(plain.includes('MAMA2:')&&m.ask.length==1);
  const w=await page('midwife.html');await w.fill('#p1','123456');await w.fill('#p2','123456');await w.click('[data-a=setup]');await toast(w,'۸ نویسه');await w.fill('#p1','ماما-۱۲۳۴');await w.fill('#p2','ماما-۱۲۳۴');await w.click('[data-a=setup]');await w.waitForFunction(()=>D&&D.ks&&D.ks.length);
  const key=await w.evaluate(()=>pubCode());await m.evaluate(k=>{S.ct.k=k;save()},key);m.ask.length=0;const enc=await send(m);assert(enc.includes('MAMA3:')&&!m.ask.length);
  const recv=async t=>{await w.click('#nav [data-v=imp]');await w.fill('#code',t);await w.click('[data-a=check]');await w.waitForFunction(()=>UI.prev);return w.evaluate(()=>[$('main').innerText,!!PEND])};
  let r=await recv(plain);assert(r[0].includes('رمز نشده بود'));r=await recv(enc);assert(r[1]&&!r[0].includes('رمز نشده بود'));await w.click('[data-a=savePend]');await w.waitForFunction(()=>VIEW=='pt');assert(await w.evaluate(()=>/^[\w-]{43}\.[\w-]{43}$/.test(D.pts[CUR].pk)));
  r=await recv(await send(m));assert(r[0].includes('امضا با گزارش‌های قبلی'));
  // Same id, other phone: warned. Changed text or changed signature: refused.
  const id=await m.evaluate(()=>S.id),x=await page('mother.html');await x.evaluate(([id,k])=>{S.id=id;S.lmp=addD(jNow(),-150);S.me.n='جعلی';S.ct.k=k;save()},[id,key]);r=await recv(await send(x));assert(r[1]&&r[0].includes('فرستنده تأیید نشد'));if(SH)await w.screenshot({path:SH+'/sig.png',fullPage:true});
  w.no='تلفنی تأیید';await w.click('[data-a=savePend]');assert.notEqual(await w.evaluate(()=>Object.values(D.pts)[0].n),'جعلی');w.no='';
  const un=await x.evaluate(()=>encodeCode(payload()));assert((await recv(un))[0].includes('فرستنده تأیید نشد'),'dropping the signature is noticed');
  const bad=await m.evaluate(()=>signed(payload()).then(t=>encodeCode(t.replace('آخرین','دیگری'))));r=await recv(bad);assert(!r[1]&&r[0].includes('امضای این گزارش درست نیست'));
  const none=await m.evaluate(()=>signed(payload()).then(t=>encodeCode(t.replace(/"sg":"[^"]+"/,'"sg":""'))));assert(!(await recv(none))[1]);
  // An older short password still opens, with a notice.
  await w.evaluate(async()=>{const s=crypto.getRandomValues(new Uint8Array(16));KEY=await derive('123456',s,IT);SALT=s;await save()});await w.reload();await w.fill('#p1','123456');await w.click('[data-a=unlock]');await w.waitForFunction(()=>D);assert((await w.innerText('#main')).includes('کوتاه یا فقط عدد'));

  // Installed APK: videos leave the app, and a newer version is announced once the site has one.
  const api='api/index.php',src=fs.readFileSync(path.join(web,api),'utf8');fs.writeFileSync(path.join(web,api),src.replace("VERSION = '3.1'","VERSION = '3.10'"));
  for(const f of['mother.html','midwife.html']){const p=await page(f,{init:()=>{window.Android={copyText:()=>true}}});await p.waitForFunction(()=>NEWV=='3.10');if(f[1]=='o'){assert((await p.innerText('#main')).includes('۳٫۱۰'));assert.equal(await p.evaluate(()=>{let u='';openUrl=x=>{u=x};S.vids=[Object.assign({title:'v',cat:CATS[1]},parseV('https://youtu.be/abcdefghijk'))];S.tab='album';render();A.play(0);return u+document.querySelectorAll('iframe').length}),'https://www.youtube.com/watch?v=abcdefghijk0')}assert.deepEqual(await p.evaluate(()=>['3.1','3.0','1.9','x','3.2'].map(verNew)),[false,false,false,false,true])}
  assert.equal(await m.evaluate(()=>NEWV),'');fs.writeFileSync(path.join(web,api),src);

  // Server.
  const call=async(a,d,tok)=>{const r=await fetch(`${base}/api/index.php?a=${a}`,{method:'POST',headers:Object.assign({'X-App':'1'},tok?{'X-Token':tok}:{}),body:JSON.stringify(d||{})});return{s:r.status,j:await r.json()}},K=c=>c.repeat(43),reg=(n,o)=>call('register',Object.assign({ph:'98912000000'+n,auth:K('a'),rauth:K('b'),wk:'c'.repeat(80),wr:'d'.repeat(80)},o)),sql=q=>execFileSync('php',['-r',`$p=new PDO('sqlite:${db}');$p->exec('PRAGMA busy_timeout=4000');$s=$p->query($argv[1]);echo json_encode($s->fetchAll(PDO::FETCH_NUM));`,q]).toString();
  assert.equal((await call('code',{ph:'989120000001'})).j.e,'action','no SMS service: nothing to call');
  const a1=(await reg(1)).j.tok,a2=(await call('login',{ph:'989120000001',auth:K('a')})).j.tok;assert.equal((await call('others',{},a1)).j.n,1);assert.equal((await call('list',{},a2)).s,401);assert.equal((await call('list',{},a1)).s,200);assert(sql('SELECT auth FROM users').includes('$2y$10$'));
  // Total per account: older days go first, today stays.
  let rev=0;for(const d of['2026-01-01','2026-01-02','2026-01-03']){await call('put',{rev:rev++,pid:'0'.repeat(16),body:'A'.repeat(6000000)},a1);sql(`UPDATE backups SET d='${d}' WHERE d>'2026-06'`)}assert.deepEqual((await call('list',{},a1)).j.l.map(x=>x.d),['2026-01-03','2026-01-02']);
  cfg(",'max_mb'=>1");assert.equal((await call('put',{rev:rev,pid:'0'.repeat(16),body:'A'.repeat(60)},a1)).j.e,'full');;assert.equal((await reg(2)).j.e,'full');assert.equal((await call('get',{},a1)).s,200,'reading still works');
  // SMS code: needed, single use, five guesses, same answer for a known number.
  cfg(`,'sms'=>function(string $p,string $c):bool{file_put_contents('${sms}',$c);return true;}`);const code=()=>fs.readFileSync(sms,'utf8');
  assert.equal((await call('ping')).j.sms,1);assert.equal((await reg(3)).s,400);assert.equal((await reg(3,{code:'123456'})).j.e,'code');assert.deepEqual((await call('code',{ph:'989120000001'})).j,(await call('code',{ph:'989120000003'})).j);
  let c=code();for(let i=0;i<5;i++)assert.equal((await reg(3,{code:c=='000000'?'111111':'000000'})).j.e,'code');assert.equal((await reg(3,{code:c})).j.e,'code','sixth try is refused even when right');await call('code',{ph:'989120000003'});c=code();assert.equal((await reg(4,{code:c})).j.e,'code','code belongs to one number');assert((await reg(3,{code:c})).j.tok);assert.equal((await reg(3,{code:c})).j.e,'code');
  await call('code',{ph:'989120000003'});assert.equal((await call('code',{ph:'989120000003'})).s,429);assert(!sql('SELECT * FROM codes').includes(code()));
  // Sign up in the app with a code.
  const n=await page('mother.html');await n.click('#hdr [data-v=acc]');await n.waitForSelector('#acsm');await n.fill('#acph','09120000009');await n.click('[data-a=acSms]');await toast(n,'فرستاده شد');await n.fill('#acpw','گل‌سرخ123');await n.fill('#acp2','گل‌سرخ123');await n.fill('#acsm',code().replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]));await n.check('#acag');if(SH)await n.screenshot({path:SH+'/signup.png',fullPage:true});await n.click('[data-a=acUp]');await n.waitForSelector('#acrc');await n.waitForFunction(()=>!ABUSY);assert(await n.evaluate(()=>S.cons.a>0));
  // With a lock on, the account keys are sealed too and the backup continues after unlocking.
  await n.click('[data-a=acOk]');await open(n);await n.fill('#lk1','قفل من ۱');await n.fill('#lk2','قفل من ۱');const dk=await n.evaluate(()=>ACC.dk);await n.click('[data-a=lkOn]');await toast(n,'قفل روشن شد');assert(!(await LS(n)).includes(dk));await n.reload();assert(await n.evaluate(()=>LOCKED&&!ACC));await n.fill('#lkp','قفل من ۱');await n.click('[data-a=lkUn]');await n.waitForFunction(()=>!LOCKED);await n.waitForFunction(()=>!ABUSY);const rv=await n.evaluate(()=>ACC.rev);await n.evaluate(()=>{S.me.n='بعد از قفل';save();clearTimeout(ATM);ATM=0;aAuto()});await n.waitForFunction(v=>ACC.rev==v+1&&!ABUSY,rv);
  // A late list answer from before a new backup is not taken for a second phone's change; a real one still is.
  assert.deepEqual(await n.evaluate(async()=>{const real=api,go=async bump=>{ACC.cf=0;ACC.h=aFp();let f;api=()=>new Promise(r=>f=r);const old=ACC.rev;aSync();if(bump)ACC.rev=old+1;f({rev:bump?old:old+3,pid:'f'.repeat(16)});await new Promise(r=>setTimeout(r,20));const c=ACC.cf;ACC.cf=0;ACC.rev=old;return c};const x=[await go(1),await go(0)];api=real;aStore();render();return x}),[0,1]);
  await n.evaluate(()=>LQ);await n.reload();await n.click('summary');await n.click('[data-a=lkForget]');assert.deepEqual(await n.evaluate(()=>[LOCKED,ACC,S.me.n,localStorage.getItem('mama_lock')]),[false,null,'',null]);
  // Idle accounts: only those with neither a recent session nor a recent backup.
  sql("UPDATE users SET created=1000000000");sql("UPDATE sessions SET seen=1000000000 WHERE uid=(SELECT id FROM users WHERE ph='989120000003')");
  for(let i=0;i<150&&JSON.parse(sql("SELECT COUNT(*) FROM users WHERE ph='989120000003'"))[0][0];i++){await call('login',{ph:'989120000001',auth:K('a')});if(i%60==59)sql('DELETE FROM tries')}
  assert.deepEqual(JSON.parse(sql('SELECT ph FROM users ORDER BY ph')).flat(),['989120000001','989120000009']);
  assert.deepEqual(errs,[]);console.log('all security checks passed')
 }finally{await br.close();try{process.kill(-php.pid)}catch(e){}}
})().catch(e=>{console.error(e);process.exit(1)});
