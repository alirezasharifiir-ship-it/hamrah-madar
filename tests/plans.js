// The plans page: "tell me" with and without an account, consent, withdrawal, owner totals. Needs php-cli with pdo_sqlite: node tests/plans.js
const{chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{spawn,execFileSync}=require('child_process');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hp-')),web=path.join(tmp,'web'),data=path.join(tmp,'data'),db=path.join(data,'m.sqlite');fs.mkdirSync(data);
 for(const d of['app','api'])fs.cpSync(path.join(__dirname,'..',d),path.join(web,d),{recursive:true});fs.copyFileSync(path.join(__dirname,'../index.html'),path.join(web,'index.html'));fs.cpSync(path.join(__dirname,'../media'),path.join(web,'media'),{recursive:true});
 const cfg=x=>fs.writeFileSync(path.join(web,'api/config.php'),`<?php return ['dsn'=>'sqlite:${db}'${x||''}];`);cfg();
 const port=20000+Math.floor(Math.random()*20000),base=`http://127.0.0.1:${port}`,php=spawn('php',['-d','opcache.enable=0','-S',`127.0.0.1:${port}`,'-t',web],{stdio:'ignore',env:{...process.env,PHP_CLI_SERVER_WORKERS:'4'},detached:true});
 const br=await chromium.launch(),errs=[],SH=process.env.SHOTS,sql=s=>execFileSync('php',['-r',`$p=new PDO('sqlite:${db}');echo json_encode($p->query($argv[1])->fetchAll(PDO::FETCH_ASSOC));`,s]).toString(),rows=()=>JSON.parse(sql('SELECT ph,p FROM wants ORDER BY ph'));
 try{
  for(let i=0;i<50;i++){try{await fetch(base);break}catch(e){await new Promise(r=>setTimeout(r,100))}}
  const call=async(a,d,tok)=>{const r=await fetch(`${base}/api/index.php?a=${a}`,{method:'POST',headers:Object.assign({'X-App':'1'},tok?{'X-Token':tok}:{}),body:JSON.stringify(d||{})});return{s:r.status,j:await r.json()}};
  const phone=async u=>{const c=await br.newContext({viewport:{width:390,height:844}});await c.route(u=>!u.href.startsWith(base),r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+(u||'/app/mother.html'));return p};
  const txt=p=>p.innerText('#main'),toast=(p,s)=>p.waitForFunction(s=>$('toast').textContent.includes(s),s);
  // From the site to the page; the address does not bring it back after a reload.
  const a=await phone('/index.html');if(SH)await(await a.$('#plans')).screenshot({path:SH+'/plan-site.png'});{ // the video is fetched only when played, and the page's own rules allow it
   const got=[],bad=[];a.on('request',q=>/fetus\.mp4/.test(q.url())&&got.push(q.url()));a.on('console',m=>/Content Security/i.test(m.text())&&bad.push(m.text()));await a.reload();await a.locator('#growth').scrollIntoViewIfNeeded();await a.waitForTimeout(400);assert.equal(got.length,0);
   if(SH)await(await a.$('#growth')).screenshot({path:SH+'/growth.png'});await a.evaluate(()=>{document.querySelector('#growth video').play().catch(()=>{})});await a.waitForTimeout(700);assert(got.length>0);assert.deepEqual(bad,[])}
  await a.click('#plans a[href$="#plan"]');await a.waitForSelector('[data-a=plPick]:enabled');
  let t=await txt(a);for(const s of['الان همه‌ی امکانات باز و رایگان است','رایگان، برای همیشه','۶۹۰ هزار','۱٬۲۹۰ هزار','قطعی نیست','در برنامه'])assert(t.includes(s),s);assert(!t.includes('فقط برای مدیر'));if(SH)await a.screenshot({path:SH+'/plan.png',fullPage:true});
  await a.reload();assert(!(await txt(a)).includes('پلان‌های همراه مادر'));
  // The way in from the account page.
  await a.click('#hdr [data-v=acc]');await a.click('[data-a=tab][data-v=plan]');await a.waitForSelector('[data-a=plPick]:enabled');
  // Number, then consent, then stored.
  await a.click('[data-a=plPick][data-v=q]');await a.click('[data-a=plGo]');await toast(a,'درست نیست');await a.fill('#plph','۰۹۱۲۰۰۰۰۰۰۱');await a.click('[data-a=plGo]');await toast(a,'موافقت');assert.deepEqual(rows(),[]);
  if(SH)await a.screenshot({path:SH+'/plan-form.png'});await a.check('#plag');await a.click('[data-a=plGo]');await a.waitForSelector('#plw');assert.deepEqual(rows(),[{ph:'989120000001',p:'q'}]);assert((await a.innerText('#plw')).includes('سه‌ماهه'));
  await a.reload();assert.equal(await a.evaluate(()=>S.want.p),'q');await a.evaluate(()=>A.tab('plan'));await a.waitForSelector('[data-a=plPick]:enabled');
  // Another plan replaces the first; withdrawing deletes it.
  await a.click('[data-a=plPick][data-v=y]');await a.fill('#plph','09120000001');await a.check('#plag');await a.click('[data-a=plGo]');await a.waitForFunction(()=>S.want.p=='y');assert.deepEqual(rows(),[{ph:'989120000001',p:'y'}]);
  await a.waitForFunction(()=>!ABUSY);await a.click('[data-a=plOff]');await a.waitForFunction(()=>!S.want);assert.deepEqual(rows(),[]);
  // Bad input and strangers.
  for(const d of[{p:'x',ph:'989120000001'},{p:['y'],ph:'989120000001'},{ph:'989120000001'},{p:'y',ph:"1' OR 1"}])assert.equal((await call('want',d)).s,400);assert.equal((await call('want',{p:'y'})).s,401);assert.equal((await call('wants')).s,401);
  // With an account: one tap; totals only for the owner.
  const reg=async ph=>{const x=await call('register',{ph,auth:'a'.repeat(43),rauth:'b'.repeat(43),wk:'c'.repeat(80),wr:'d'.repeat(80)});return x.j.tok},k1=await reg('989120000002'),k2=await reg('989120000003');
  const sign=(p,ph,tok)=>p.evaluate(([ph,tok])=>{ACC={ph,tok,dk:'e'.repeat(43),rev:0,h:'',cf:1};UI={};S.want=null;S.tab='plan';render()},[ph,tok]);
  await sign(a,'989120000002',k1);await a.waitForSelector('[data-a=plPick]:enabled');await a.click('[data-a=plPick][data-v=b]');await a.waitForSelector('#plw');assert.deepEqual(rows(),[{ph:'989120000002',p:'b'}]);assert.deepEqual((await call('wants',{},k1)).j,{own:0});
  await call('want',{p:'y',ph:'989120000004'});cfg(",'owner'=>'09120000003'");assert.deepEqual((await call('wants',{},k1)).j,{own:0});const o=(await call('wants',{},k2)).j;assert.deepEqual([o.own,o.n,o.l],[1,2,{b:1,y:1}]);assert(!JSON.stringify(o).includes('98912'));
  await sign(a,'989120000003',k2);await a.waitForFunction(()=>document.getElementById('main').innerText.includes('فقط برای مدیر'));
  // Deleting the account deletes its request; old requests go after a year.
  assert.equal((await call('delete',{auth:'a'.repeat(43)},k1)).s,200);assert.deepEqual(rows(),[{ph:'989120000004',p:'y'}]);
  sql('UPDATE wants SET t=t-366*86400');await call('want',{p:'m',ph:'989120000005'});assert.deepEqual(rows(),[{ph:'989120000005',p:'m'}]);
  // Per-address limit.
  let last=0;for(let i=0;i<25&&last!=429;i++)last=(await call('want',{p:'m',ph:'989120000005'})).s;assert.equal(last,429);
  // Without a server: says so, buttons are off. After a loss the page and its card are not shown.
  fs.unlinkSync(path.join(web,'api/config.php'));const b=await phone('/app/mother.html#plan');await b.waitForFunction(()=>AON===false);assert((await txt(b)).includes('الان ممکن نیست'));assert(await b.isDisabled('[data-a=plPick]'));
  await b.evaluate(()=>{S.end={d:jNow()};S.tab='plan';render()});assert(!(await txt(b)).includes('پلان'));await b.evaluate(()=>{S.tab='acc';render()});assert(!await b.$('[data-v=plan]'));
  assert.deepEqual(await b.evaluate(()=>[clean({want:{p:'x',t:1}}).want,clean({want:{p:'y',t:5,ph:'<b>'}}).want]),[null,{p:'y',t:5,ph:''}]);
  assert.deepEqual(errs,[]);console.log('all plan checks passed');
 }finally{await br.close();try{process.kill(-php.pid)}catch(e){}}
})().catch(e=>{console.error(e);process.exit(1)});
