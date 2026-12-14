/* الرقيب V3 — cache only the public application shell. */
const VERSION = '2026-12-14-v4.2.4-multi-admin';
const SCOPE = self.registration.scope;
const PREFIX = `raqib-pwa:${SCOPE}:`;
const STATIC = `${PREFIX}${VERSION}:static`;
const RUNTIME = `${PREFIX}${VERSION}:runtime`;
const ROOT = new URL('./', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const MEMBER = new URL('member.html',SCOPE).href;
const PORTAL_ASSETS=['member.html','member.css','member.css?v=4.2.2','member.css?v=4.2.3','member.js','member.js?v=4.2.2','member.js?v=4.2.3','portal-config.js','portal-common.js','portal-common.js?v=4.2.2','portal-admin.js','portal-admin.js?v=4.2.2','member-manifest.json'].map(x=>new URL(x,SCOPE).href);
const MANIFEST = new URL('manifest.json', SCOPE).href;
const ICONS = ['icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'].map(x=>new URL(x,SCOPE).href);
const REQUIRED = [
  'https://cdn.tailwindcss.com/',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap';
const OPTIONAL = [
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-solid-900.woff2',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-brands-400.woff2',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-regular-400.woff2',
  FONT_CSS
];
const EXTERNAL = new Set([...REQUIRED,...OPTIONAL]);
const LOCAL = new Set([ROOT,INDEX,MANIFEST,...ICONS,...PORTAL_ASSETS]);
function isFont(url){return url.origin==='https://fonts.gstatic.com' && /^\/s\/cairo\//.test(url.pathname);}
function cacheable(res){return res && res.ok && !res.redirected && res.type!=='opaque' && !/\b(?:private|no-store)\b/i.test(res.headers.get('cache-control')||'');}
async function timedFetch(req, timeout=12000){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);try{return await fetch(req,{signal:controller.signal});}finally{clearTimeout(timer);}}
async function prime(cache,url,required=false){
  try{
    const local=new URL(url).origin===self.location.origin;
    const req=new Request(url,{mode:local?'same-origin':'cors',credentials:local?'same-origin':'omit',cache:'reload'});
    let res;
    try{res=await timedFetch(req);}catch(err){
      // Some public script/style CDNs do not provide CORS. Only their exact allowlisted URLs may use opaque caching.
      if(local || !EXTERNAL.has(url) || /\.woff2(?:$|\?)/.test(url))throw err;
      res=await timedFetch(new Request(url,{mode:'no-cors',credentials:'omit',cache:'reload'}));
    }
    // CDN redirects are common; only explicitly allowlisted public resources are stored.
    if(res.type==='opaque'){if(local||!EXTERNAL.has(url))throw Error('Unexpected opaque response');}
    else if(!res.ok || /\b(?:private|no-store)\b/i.test(res.headers.get('cache-control')||''))throw Error('Invalid response '+url);
    if(url===INDEX && !/text\/html/i.test(res.headers.get('content-type')||''))throw Error('index.html is not HTML');
    await cache.put(url,res.clone());
    return res;
  }catch(err){if(required)throw err;return null;}
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(STATIC);
    // Do not activate a broken update if a core dependency is unavailable.
    await Promise.all([prime(cache,INDEX,true),prime(cache,MANIFEST,true),...PORTAL_ASSETS.map(u=>prime(cache,u,true)),...REQUIRED.map(u=>prime(cache,u,true))]);
    await Promise.all([...ICONS,...OPTIONAL].map(u=>prime(cache,u)));
    const css=await cache.match(FONT_CSS);
    if(css && css.type!=='opaque'){const text=await css.text();const fonts=[...new Set([...text.matchAll(/url\(\s*['"]?(https:\/\/fonts\.gstatic\.com\/s\/cairo\/[^)'"\s]+)['"]?\s*\)/g)].map(m=>m[1]))];await Promise.all(fonts.map(u=>prime(cache,u)));}
    // Existing users decide when to activate; first installation activates normally.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    // Never remove caches belonging to other apps or unknown old scopes.
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==STATIC&&k!==RUNTIME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
async function getCached(url){return (await (await caches.open(RUNTIME)).match(url)) || (await (await caches.open(STATIC)).match(url));}
async function navigate(req, shell){
  // Member shell is versioned and public. Update via the existing waiting-worker prompt.
  if(shell===MEMBER){const cached=await (await caches.open(STATIC)).match(MEMBER);if(cached)return cached;}
  try{
    const res=await timedFetch(new Request(req,{cache:'no-store'}),4500);
    // Do not overwrite the shell with error pages, redirects, or authenticated pages.
    if(cacheable(res)&&/text\/html/i.test(res.headers.get('content-type')||'')){
      try{await (await caches.open(RUNTIME)).put(shell,res.clone());}catch(e){console.warn('Shell cache write failed',e);}
      return res;
    }
    return (await getCached(shell)) || res;
  }catch(e){return (await getCached(shell)) || new Response('التطبيق غير متاح دون اتصال حالياً. افتحه أولاً مع الإنترنت.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
}
async function asset(req){
  const cached=await getCached(req.url);
  if(cached && (cached.type!=='opaque'||req.mode==='no-cors'))return cached;
  try{
    const res=await timedFetch(req);
    if(cacheable(res)||(res.type==='opaque'&&req.mode==='no-cors'&&EXTERNAL.has(req.url)))try{await (await caches.open(RUNTIME)).put(req.url,res.clone());}catch(e){console.warn('Asset cache write failed',e);}
    return res;
  }catch(e){return new Response('',{status:503,statusText:'Offline'});}
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('authorization')||req.headers.has('range'))return;
  const url=new URL(req.url);
  // All API calls, cloud storage, WhatsApp and unknown requests go straight to network.
  if(req.mode==='navigate'){
    if(url.origin===self.location.origin){if(url.pathname===new URL(MEMBER).pathname){event.respondWith(navigate(req,MEMBER));}else if((url.pathname===new URL(ROOT).pathname||url.pathname===new URL(INDEX).pathname)&&!url.search){event.respondWith(navigate(req,INDEX));}}
    return;
  }
  if(LOCAL.has(url.href)||EXTERNAL.has(url.href)||(req.destination==='font'&&isFont(url)))event.respondWith(asset(req));
});
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')event.waitUntil(self.skipWaiting());});

// Push content is intentionally generic on the lock screen; financial data requires sign-in.
self.addEventListener('push',event=>{event.waitUntil((async()=>{let data={};try{data=event.data?.json()||{};}catch{}const id=typeof data.id==='string'&&/^[0-9a-f-]{36}$/i.test(data.id)?data.id:'';const url=new URL('member.html',SCOPE);if(id)url.searchParams.set('notice',id);await self.registration.showNotification('الرقيب — تبليغ جديد',{body:'افتح التطبيق للاطلاع على تبليغ الإدارة.',icon:ICONS[0],badge:ICONS[0],tag:id?'raqib-'+id:'raqib-notice',data:{url:url.href},vibrate:[150,80,150],silent:false});})());});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const target=new URL(event.notification.data?.url||MEMBER,SCOPE);if(target.origin!==self.location.origin||target.pathname!==new URL(MEMBER).pathname){target.href=MEMBER;}const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const found=clients.find(c=>{const u=new URL(c.url);return u.origin===target.origin&&u.pathname===target.pathname;});if(found){await found.navigate(target.href);await found.focus();}else await self.clients.openWindow(target.href);})());});
