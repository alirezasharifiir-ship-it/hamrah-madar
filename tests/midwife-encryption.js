// End-to-end check of the encrypted hand-over. Needs Playwright: node tests/midwife-encryption.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const APP=path.join(__dirname,'../app');
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(APP,path.basename(q.url));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(f))}).listen(0,'127.0.0.1');
 await new Promise(r=>srv.once('listening',r));const base=`http://127.0.0.1:${srv.address().port}/`;
 const br=await chromium.launch(),errs=[];
 const page=async f=>{const c=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});await c.route(u=>!u.href.startsWith(base),r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+f);return p};
 const msg=(p,t)=>p.waitForFunction(t=>document.getElementById('msg').textContent.includes(t),t);
 const newKey=async p=>{await p.fill('#p1','correct horse 1');await p.fill('#p2','correct horse 1');const d=p.waitForEvent('download');await p.click('#bNew');const f=await (await d).path();await msg(p,'کلید ساخته شد');return f};
 const open=async(p,t,m)=>{await p.fill('#inp',t);await p.click('#bOpen');await msg(p,m)};
 try{
  const mw=await page('midwife-key.html'),bk=await newKey(mw),pub=await mw.inputValue('#pub'),fp=await mw.innerText('#fp');
  assert(!/"d"/.test(fs.readFileSync(bk,'utf8')));

  const mo=await page('mother.html');
  await mo.evaluate(()=>{S.track='preg';S.lmp=addD(jNow(),-120);S.me={n:'مریم آزمایشی',ph:'09120000000'};S.logs.preg=[{t:Date.now(),v:[70,151,97,null],gt:0}];S.sx={t:Date.now(),l:['m0']};save();render()});
  const copyMsg=async()=>{await mo.evaluate(()=>navigator.clipboard.writeText(''));await mo.click('[data-a=sendCopy]');await mo.waitForFunction(async()=>(await navigator.clipboard.readText()).includes(':END'));return mo.evaluate(()=>navigator.clipboard.readText())};
  assert((await copyMsg()).includes('MAMA2:'),'no key: old format still works');

  const setKey=async(k,ph)=>{await mo.evaluate(([k,ph])=>{$('ck').value=k;if(ph)$('ct').value=ph;A.setCt()},[k,ph]);await mo.waitForTimeout(300)};
  await setKey('MAMAKEY1:bad:END');assert.equal(await mo.evaluate(()=>S.ct.k||''),'','malformed key rejected');
  await setKey('MAMAKEY1:'+'B'.repeat(87)+':END');assert.equal(await mo.evaluate(()=>S.ct.k||''),'','off-curve key rejected');
  await setKey('سلام، کلید من:\n'+pub);
  await mo.waitForFunction(f=>$('kfp')&&$('kfp').textContent==f,fp);
  await mo.reload();assert.equal(await mo.evaluate(()=>S.ct.k),pub,'key survives reload');

  const m1=await copyMsg(),m2=await copyMsg();
  assert(m1.includes('MAMA3:')&&!m1.includes('MAMA2:'));assert.notEqual(m1,m2);
  for(const w of ['مریم','۱۵۱','فشار','هفته'])assert(!m1.includes(w),'leaks '+w);
  assert(m1.includes('فوری'));
  const want=await mo.evaluate(()=>payload());
  await open(mw,m1,'پیام باز شد');
  const code=await mw.inputValue('#code'),got=JSON.parse(Buffer.from(code.slice(6,-4),'base64url'));
  want.t=got.t;assert.deepEqual(got,JSON.parse(JSON.stringify(want)));assert(await mw.isVisible('#urg'));

  const i=m1.indexOf(':END')-10;await open(mw,m1.slice(0,i)+(m1[i]=='A'?'B':'A')+m1.slice(i+1),'دست‌کاری');
  assert(!await mw.isVisible('#out'));
  await open(mw,'MAMA2:abc:END','رمز ندارد');

  const other=await page('midwife-key.html');await newKey(other);await open(other,m1,'کلید دیگری');
  await other.click('summary');await other.setInputFiles('#file',bk);
  await other.fill('#p3','wrong password');await other.click('#bRes');await msg(other,'درست نیست');
  await other.fill('#p3','correct horse 1');await other.click('#bRes');await msg(other,'بازیابی شد');
  await open(other,m1,'پیام باز شد');
  await other.reload();await other.waitForSelector('#secOpen',{state:'visible'});await open(other,m2,'پیام باز شد');

  const opened=await mo.evaluate(async()=>{let u;const o=openUrl;openUrl=x=>{u=x};A.sendWa();await new Promise(r=>setTimeout(r,500));openUrl=o;return u});
  assert(decodeURIComponent(opened).includes('MAMA3:'));
  // Failure must send nothing.
  assert.equal(await mo.evaluate(async()=>{let u='none';const o=openUrl,e=encryptCode;openUrl=x=>{u=x};encryptCode=()=>Promise.reject(1);A.sendWa();await new Promise(r=>setTimeout(r,300));openUrl=o;encryptCode=e;return u}),'none');
  if(process.env.SHOTS){await mo.locator('[data-a=sendWa]').scrollIntoViewIfNeeded();await mo.screenshot({path:process.env.SHOTS+'/mo.png'});await mw.screenshot({path:process.env.SHOTS+'/mw.png',fullPage:true})}
  await setKey(pub,'09121111111');assert.equal(await mo.evaluate(()=>mwKey()),'','changing number drops old key');
  assert.deepEqual(errs,[]);console.log('all checks passed')
 }finally{await br.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
