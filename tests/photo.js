// عکس اختیاری در هر دو اپ: برش، حذف اطلاعات مکان، ماندن پس از تازه شدن، نرفتن در گزارش ماما و کد همسر، حذف
var {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),B='file://'+path.join(__dirname,'..','app')+'/';
(async function(){
 var br=await chromium.launch(),cx=await br.newContext({viewport:{width:390,height:844}}),p=await cx.newPage(),errs=[],shot=function(q,n){return process.env.SHOTS?q.screenshot({path:process.env.SHOTS+'/'+n+'.png'}):0};
 p.on('pageerror',function(e){errs.push(e.message)});p.on('dialog',function(d){d.accept()});await p.goto(B+'mother.html');
 // عکس پهن بزرگ: چپ قرمز، وسط سبز، راست آبی، با نشانه‌ی مکان ساختگی در سربرگ
 var raw=Buffer.from((await p.evaluate(function(){var c=document.createElement('canvas'),x=c.getContext('2d');c.width=3000;c.height=1000;['red','lime','blue'].forEach(function(k,i){x.fillStyle=k;x.fillRect(i*1000,0,1000,1000)});return c.toDataURL('image/jpeg',.9)})).split(',')[1],'base64');
 var tag=Buffer.from('Exif\0\0GPS-SECRET'),seg=Buffer.concat([Buffer.from([0xff,0xe1,0,tag.length+2]),tag]),big={name:'a.jpg',mimeType:'image/jpeg',buffer:Buffer.concat([raw.subarray(0,2),seg,raw.subarray(2)])},bad={name:'b.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')};
 await p.click('#hdr [data-v=acc]');await p.fill('#sn','نام ذخیره‌نشده');await p.setInputFiles('[data-c=avPick]',bad);await p.waitForFunction(function(){return $('toast').textContent.includes('باز نشد')});assert(!await p.evaluate(function(){return S.me.im}));
 await p.setInputFiles('[data-c=avPick]',big);await p.waitForFunction(function(){return S.me.im});
 var im=await p.evaluate(function(){return S.me.im});assert(im.length<60000&&!Buffer.from(im.split(',')[1],'base64').includes('GPS-SECRET'));assert.equal(await p.inputValue('#sn'),'نام ذخیره‌نشده','typed name kept');
 assert.deepEqual(await p.evaluate(async function(){var i=new Image();i.src=S.me.im;await i.decode();var c=document.createElement('canvas'),x=c.getContext('2d');c.width=i.width;c.height=i.height;x.drawImage(i,0,0);return[i.width,i.height].concat([20,120,220].map(function(k){var d=x.getImageData(k,120,1,1).data;return d[1]>200&&d[0]<60&&d[2]<60}))}),[240,240,true,true,true],'centre crop');
 await shot(p,'ph-m');await p.reload();assert.equal(await p.evaluate(function(){return S.me.im}),im);assert(await p.$('#hdr .ib.me img'));
 // فقط در پشتیبان خود مادر
 assert(await p.evaluate(function(){S.lmp=addD(jNow(),-100);return JSON.parse(bkJs()).s.me.im==S.me.im&&!/data:image/.test(JSON.stringify(payload())+shareText()+JSON.stringify(syData()))}));
 assert.deepEqual(await p.evaluate(function(){return['data:image/svg+xml;base64,'+'A'.repeat(200),'data:image/jpeg;base64,'+'A'.repeat(200)+'" onerror="x','data:image/jpeg;base64,'+'A'.repeat(70000),5].map(function(x){return clean({v:2,me:{im:x}}).me.im||''})}),['','','',''],'hostile backup');
 await p.click('#hdr [data-v=acc]');await p.click('[data-a=avDel]');assert(!await p.evaluate(function(){return S.me.im||localStorage.getItem(KEY).includes('data:image')}));assert(!await p.$('#hdr img'));
 var m=await cx.newPage();m.on('pageerror',function(e){errs.push(e.message)});m.on('dialog',function(d){d.accept()});await m.goto(B+'midwife.html');
 await m.fill('#p1','رمز-ماما-۱');await m.fill('#p2','رمز-ماما-۱');await m.click('[data-a=setup]');await m.waitForFunction(function(){return D&&D.ks&&D.ks.length==1});
 await m.evaluate(function(){VIEW='set';render()});await m.setInputFiles('[data-c=avPick]',big);await m.waitForFunction(function(){return D.me.im});await m.fill('#mn','ماما آزمایشی');await m.click('[data-a=setMe]');assert(await m.evaluate(function(){return D.me.im&&D.me.n=='ماما آزمایشی'}));await shot(m,'ph-w');
 await m.waitForTimeout(300);assert(!await m.evaluate(function(){return JSON.stringify(localStorage).includes('data:image')||invite().includes('data:image')}),'encrypted at rest, never invited');
 await m.click('[data-a=lock]');assert(!await m.$('#hdr img'),'hidden when locked');await m.fill('#p1','رمز-ماما-۱');await m.click('[data-a=unlock]');await m.waitForFunction(function(){return D&&D.me.im&&document.querySelector('#hdr img')});
 await m.evaluate(function(){VIEW='set';render()});await m.click('[data-a=avDel]');assert(!await m.$('#hdr img'));
 assert.deepEqual(errs,[]);await br.close();console.log('all photo checks passed')})().catch(function(e){console.error(e);process.exit(1)});
