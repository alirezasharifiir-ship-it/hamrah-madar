// وب‌اپ: نصب‌پذیری، کار بدون سرور، به‌روز شدن، و رفتار داخل پوسته‌ی اندروید
var {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
var ROOT=path.join(__dirname,'..'),T={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2',webp:'image/webp'},extra='',ext=[],socks=new Set();
function serve(port){return new Promise(function(ok){var s=http.createServer(function(q,r){var p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
 if(q.url.indexOf('/api/')==0||!fs.existsSync(p)){r.writeHead(404);return r.end()}
 var b=fs.readFileSync(p);if(/mother\.html$/.test(p))b=Buffer.from(b.toString()+extra);r.writeHead(200,{'Content-Type':T[p.split('.').pop()]||'text/plain'});r.end(b)});
 s.on('connection',function(c){socks.add(c);c.on('close',function(){socks.delete(c)})});s.listen(port||0,'127.0.0.1',function(){ok(s)})})}
function stop(s){return new Promise(function(ok){s.close(ok);socks.forEach(function(c){c.destroy()})})}
(async function(){
 var s=await serve(),port=s.address().port,B='http://localhost:'+port+'/app/',br=await chromium.launch(),errs=[];
 var cx=await br.newContext({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'}),p=await cx.newPage();
 p.on('pageerror',function(e){errs.push(e.message)});cx.on('request',function(q){if(!/^(http:\/\/localhost|data:|blob:)/.test(q.url()))ext.push(q.url())});
 for(var n of ['mother','midwife']){
  await p.goto(B+n+'.html');await p.evaluate(function(){return navigator.serviceWorker.ready});
  var cdp=await cx.newCDPSession(p),m=await cdp.send('Page.getAppManifest');assert.deepEqual(m.errors,[]);assert(m.url.endsWith(n+'.webmanifest.json'));
  var ie=await cdp.send('Page.getInstallabilityErrors');assert.deepEqual(ie.installabilityErrors.filter(function(e){return e.errorId!='in-incognito'}),[],n);
  await p.evaluate(function(){return document.fonts.load('400 16px Vazirmatn','سلام')});assert(await p.evaluate(function(){return document.fonts.check('400 16px Vazirmatn','سلام')}));}
 await p.goto(B+'mother.html');await p.click('[data-v=acc]');
 assert.equal(await p.getAttribute('a[download]','href'),'../downloads/HamrahMadar-3.1.apk');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/ins.png',fullPage:true});
 await p.evaluate(function(){localStorage.setItem('zz','1')});
 // نسخه‌ی تازه‌ی سایت همان بار اول دیده می‌شود
 extra='<i id="newv"></i>';await p.goto(B+'mother.html');assert(await p.$('#newv'),'fresh page first');
 // عکس هفته: عکس این هفته و هفته‌ی بعد نگه داشته می‌شود
 await p.evaluate(async function(){await fetch('weeks/20.webp');await fetch('weeks/21.webp')});
 await p.waitForFunction(async function(){return!!(await caches.match(new URL('weeks/21.webp',location.href).href))});
 // سرور کاملاً خاموش
 await stop(s);
 for(n of ['mother','midwife']){await p.goto(B+n+'.html');assert(await p.$eval('#'+(n=='mother'?'main':'app'),function(e){return e.textContent.trim().length>20}),n+' offline')}
 await p.goto(B+'mother.html');assert(await p.$('#newv'),'latest copy kept');assert.equal(await p.evaluate(function(){return localStorage.getItem('zz')}),'1');
 var keys=await p.evaluate(async function(){var o=[];for(var k of await caches.keys())for(var r of await(await caches.open(k)).keys())o.push(r.url);return o});
 assert(keys.length==11&&!keys.some(function(k){return/api/.test(k)}),keys.join());
 // بدون اینترنت: هفته‌ی ۲۰ عکس دارد، هفته‌ی ۳۰ که دیده نشده با طرح ساده نشان داده می‌شود
 assert.deepEqual(await p.evaluate(async function(){var d=document.createElement('div');d.innerHTML='<div class="fig fw">'+wkPic(20)+'</div><div class="fig fw">'+wkPic(30)+'</div>';document.body.appendChild(d);await new Promise(function(r){setTimeout(r,1500)});return[d.children[0].firstChild.naturalWidth,d.children[1].firstChild.tagName]}),[600,'svg']);
 s=await serve(port);
 // آیفون
 var ix=await br.newContext({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1'}),i=await ix.newPage();
 await i.goto(B+'mother.html');await i.click('[data-v=acc]');var t=await i.textContent('main');assert(/Add to Home Screen/.test(t)&&!/APK/.test(t));
 // پوسته‌ی اندروید: بدون کارت نصب و بدون service worker
 var ax=await br.newContext(),a=await ax.newPage();await a.addInitScript(function(){window.Android={copyText:function(){return true}}});
 await a.goto(B+'mother.html');await a.click('[data-v=acc]');assert(!/نصب روی گوشی/.test(await a.textContent('main')));
 assert.equal(await a.evaluate(async function(){return(await navigator.serviceWorker.getRegistrations()).length}),0);
 assert.deepEqual(errs,[]);assert.deepEqual(ext,[],'no outside requests');
 await br.close();await stop(s);console.log('all install checks passed')})().catch(function(e){console.error(e);process.exit(1)});
