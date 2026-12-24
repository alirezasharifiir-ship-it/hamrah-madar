// End-to-end check of the encrypted hand-over between the two apps. Needs Playwright: node tests/midwife-encryption.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const APP=path.join(__dirname,'../app');
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(APP,path.basename(q.url));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(f))}).listen(0,'127.0.0.1');
 await new Promise(r=>srv.once('listening',r));const base=`http://127.0.0.1:${srv.address().port}/`;
 const br=await chromium.launch(),errs=[];
 const page=async f=>{const c=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});c.setDefaultTimeout(10000);await c.route(u=>!u.href.startsWith(base),r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+f);return p};
 const clip=async(p,sel,has)=>{await p.evaluate(()=>navigator.clipboard.writeText(''));await p.click(sel);await p.waitForFunction(async h=>(await navigator.clipboard.readText()).includes(h),has);return p.evaluate(()=>navigator.clipboard.readText())};
 const setup=async(p,pin)=>{await p.fill('#p1',pin);await p.fill('#p2',pin);await p.click('[data-a=setup]');await p.waitForFunction(()=>D&&D.ks&&D.ks.length==1)};
 const unlock=async(p,pin)=>{await p.fill('#p1',pin);await p.click('[data-a=unlock]');await p.waitForFunction(()=>D&&D.ks&&D.ks.length)};
 const nav=(p,v)=>p.click(`#nav [data-v=${v}]`);
 const open=async(p,t,want)=>{await nav(p,'imp');await p.fill('#code',t);await p.click('[data-a=check]');await p.waitForFunction(w=>$('main').innerText.includes(w),want)};
 const backup=async p=>{await nav(p,'set');const d=p.waitForEvent('download');await p.click('[data-a=bkSave]');return (await d).path()};
 const restore=async(p,f,pin)=>{await nav(p,'set');await p.setInputFiles('[data-c=bkFile]',f);await p.waitForFunction(()=>BKF);await p.fill('#bp',pin);await p.click('[data-a=bkRestore]');await p.waitForFunction(()=>VIEW=='list'&&!BKF)};
 const has='مریم آزمایشی';
 try{
  const mw=await page('midwife.html');await setup(mw,'رمز-ماما-۱');await nav(mw,'imp');
  const inv=await clip(mw,'[data-a=invCopy]',':END');await nav(mw,'set');
  await mw.waitForFunction(()=>$('kfp').textContent.length==14);const fp=await mw.innerText('#kfp');
  const priv=await mw.evaluate(()=>D.ks[0].d);
  assert(!(await mw.evaluate(()=>JSON.stringify(localStorage))).includes(priv),'private key sealed at rest');
  assert(!inv.includes(priv));

  const mo=await page('mother.html');
  await mo.evaluate(n=>{S.track='preg';S.lmp=addD(jNow(),-120);S.me={n:n,ph:'09120000000'};S.logs.preg=[{t:Date.now(),v:[70,151,97,null],gt:0}];S.sx={t:Date.now(),l:['m0']};save();render()},has);
  const send=()=>clip(mo,'[data-a=sendCopy]',':END');
  const plain=await send();assert(plain.includes('MAMA2:'),'no key: old format still works');await open(mw,plain,has);

  const setKey=async(k,ph)=>{await mo.evaluate(([k,ph])=>{$('ck').value=k;if(ph)$('ct').value=ph;A.setCt()},[k,ph]);await mo.waitForTimeout(300)};
  const cur=()=>mo.evaluate(()=>mwKey());
  await setKey('MAMAKEY1:bad:END');assert.equal(await cur(),'','malformed key rejected');
  await setKey('MAMAKEY1:'+'B'.repeat(87)+':END');assert.equal(await cur(),'','off-curve key rejected');
  // The whole invitation is pasted, exactly as the midwife copied it.
  await setKey(inv);await mo.waitForFunction(f=>$('kfp')&&$('kfp').textContent==f,fp);
  await mo.reload();assert.equal(await cur(),await mw.evaluate(()=>pubCode()),'key survives reload');

  const m1=await send(),m2=await send();assert(m1.includes('MAMA3:')&&!m1.includes('MAMA2:'));assert.notEqual(m1,m2);
  for(const w of ['مریم','۱۵۱','فشار','هفته'])assert(!m1.includes(w),'leaks '+w);assert(m1.includes('فوری'));
  await open(mw,m1,has);assert((await mw.innerText('#main')).includes('علائم خطر'));
  if(process.env.SHOTS)await mw.screenshot({path:process.env.SHOTS+'/mw1.png',fullPage:true});
  await mw.click('[data-a=savePend]');await mw.waitForFunction(()=>VIEW=='pt');
  assert.equal(await mw.evaluate(()=>D.pts[CUR].lg[0][2]),151);

  const i=m1.indexOf(':END')-10;await open(mw,m1.slice(0,i)+(m1[i]=='A'?'B':'A')+m1.slice(i+1),'دست‌کاری');assert.equal(await mw.evaluate(()=>PEND),null);
  await open(mw,'MAMA3:abc:END','دست‌کاری');await open(mw,'سلام','کدی پیدا نشد');

  // Lock, unlock, PIN change: same key.
  await mw.click('[data-a=lock]');await unlock(mw,'رمز-ماما-۱');await nav(mw,'set');
  await mw.fill('#o1','رمز-ماما-۱');await mw.fill('#n1','رمز-ماما-۲');await mw.fill('#n2','رمز-ماما-۲');await mw.click('[data-a=chPin]');await mw.waitForFunction(()=>$('toast').textContent=='رمز تغییر کرد');
  await mw.reload();await unlock(mw,'رمز-ماما-۲');await open(mw,m2,has);
  if(process.env.SHOTS){await nav(mw,'set');await mw.waitForTimeout(3500);await mw.screenshot({path:process.env.SHOTS+'/mw2.png',fullPage:true})}
  const bk=await backup(mw);

  // Second device: other key fails, then restoring the backup opens it and keeps the device's own key too.
  const b2=await page('midwife.html');await setup(b2,'رمز-ماما-۳');await open(b2,m1,'کلید دیگری');
  const own=await b2.evaluate(()=>D.ks[0].x);await restore(b2,bk,'رمز-ماما-۲');
  assert.equal(await b2.evaluate(()=>pubCode()),await mw.evaluate(()=>pubCode()));assert(await b2.evaluate(x=>D.ks.some(k=>k.x==x),own));await open(b2,m1,has);

  // Data saved by version 1.1 (no key) gets one on unlock; restoring a 1.1 backup keeps the current key.
  await b2.evaluate(async()=>{const o=JSON.parse(JSON.stringify(D));delete o.ks;const b=await sealWith(KEY,SALT,o);window.OLD=JSON.stringify(b)});
  const oldf=path.join(require('os').tmpdir(),'mama-old-'+process.pid+'.json');fs.writeFileSync(oldf,await b2.evaluate(()=>OLD));
  const keep=await b2.evaluate(()=>pubCode());await restore(b2,oldf,'رمز-ماما-۲');fs.unlinkSync(oldf);assert.equal(await b2.evaluate(()=>pubCode()),keep);
  await b2.evaluate(()=>localStorage.setItem(LS_ENC,OLD));await b2.reload();await unlock(b2,'رمز-ماما-۲');

  const cap=js=>mo.evaluate(js);
  assert(decodeURIComponent(await cap(async()=>{let u;const o=openUrl;openUrl=x=>{u=x};A.sendWa();await new Promise(r=>setTimeout(r,500));openUrl=o;return u})).includes('MAMA3:'));
  assert.equal(await cap(async()=>{let u='none';const o=openUrl,e=encryptCode;openUrl=x=>{u=x};encryptCode=()=>Promise.reject(1);A.sendWa();await new Promise(r=>setTimeout(r,300));openUrl=o;encryptCode=e;return u}),'none','failure sends nothing');
  await setKey(inv,'09121111111');assert.equal(await cur(),'','changing number drops old key');
  assert.deepEqual(errs,[]);console.log('all checks passed')
 }finally{await br.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
