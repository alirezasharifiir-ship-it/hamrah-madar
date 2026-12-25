// Writes the content security policy of the three pages. Run after every edit of a page: node tools/csp.js   (tests/security.js fails if it was forgotten)
// Only the page's own inline script, identified by its hash, may run; injected scripts and handlers are blocked.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),root=path.join(__dirname,'..');
const BASE="default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; ";
const EXTRA={
 'app/mother.html':"img-src 'self' data: blob:; media-src data: blob:; connect-src 'self' data:; worker-src 'self'; frame-src https://www.youtube-nocookie.com https://www.aparat.com; ",
 'app/midwife.html':"img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; ",
 'index.html':"img-src 'self' data:; media-src 'self'; "};
exports.build=(f,t)=>{const s=[...t.matchAll(/<script>([\s\S]*?)<\/script>/g)];if(s.length!=1)throw new Error(f+': one inline script expected');
 const h=crypto.createHash('sha256').update(s[0][1].replace(/\r\n?/g,'\n')).digest('base64');
 const m=`<meta http-equiv="Content-Security-Policy" content="${BASE}${EXTRA[f]}script-src 'sha256-${h}'">\n`;
 return t.replace(/<meta http-equiv="Content-Security-Policy"[^\n]*\n/,'').replace(/(<meta charset="utf-8">\n)/,(x)=>x+m)};
exports.files=Object.keys(EXTRA).map(f=>[f,path.join(root,f)]);
if(require.main===module)for(const[f,p]of exports.files){const t=fs.readFileSync(p,'utf8'),n=exports.build(f,t);if(n!==t)fs.writeFileSync(p,n);console.log(f,n===t?'unchanged':'updated')}
