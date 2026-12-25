/* کار بدون اینترنت. فقط فایل‌های خود اپ نگه داشته می‌شود؛ درخواست‌های api هرگز ذخیره نمی‌شود. */
var V='hamrah-1',PRE='hamrah-';
var PAGES=['mother.html','midwife.html'];
var FILES=['mother.webmanifest.json','midwife.webmanifest.json','fonts/Vazirmatn-Regular.woff2','fonts/Vazirmatn-SemiBold.woff2','fonts/Vazirmatn-Bold.woff2','icons/mother-192.png','icons/midwife-192.png'];
var BASE=new URL('./',self.location.href).href;
self.addEventListener('install',function(e){
 e.waitUntil(caches.open(V).then(function(c){return c.addAll(PAGES.concat(FILES).map(function(f){return new Request(BASE+f,{cache:'reload'})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){
 e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(n){return n.indexOf(PRE)===0&&n!==V?caches.delete(n):null}))}).then(function(){return self.clients.claim()}))});
/* صفحه: اول شبکه تا متن سلامت همیشه تازه باشد؛ اگر تا ۴ ثانیه نیامد، نسخه‌ی ذخیره‌شده */
function page(e,u){
 var net=fetch(u,{cache:'no-cache'}).then(function(r){
  if(!r.ok||r.redirected)throw 0;
  var k=r.clone();return caches.open(V).then(function(c){return c.put(u,k)}).then(function(){return r},function(){return r})});
 e.waitUntil(net.catch(function(){}));
 return caches.match(u).then(function(old){if(!old)return net;
  return Promise.race([net.catch(function(){return old}),new Promise(function(ok){setTimeout(function(){ok(old)},4000)})])})}
self.addEventListener('fetch',function(e){
 var r=e.request,u=r.url.split('#')[0].split('?')[0];
 if(r.method!=='GET'||u.indexOf(BASE)!==0)return;
 var f=u.slice(BASE.length);
 if(PAGES.indexOf(f)>=0)e.respondWith(page(e,u));
 /* عکس هفته‌ها: بعد از اولین دیدن نگه داشته می‌شود. اگر عکسی عوض شد، V را عوض کنید. */
 else if(/^weeks\/\d+\.webp$/.test(f))e.respondWith(caches.match(u).then(function(c){return c||fetch(r).then(function(x){if(x.ok){var k=x.clone();e.waitUntil(caches.open(V).then(function(h){return h.put(u,k)}).catch(function(){}))}return x})}));
 else if(FILES.indexOf(f)>=0)e.respondWith(caches.match(u).then(function(c){return c||fetch(r)}))});
