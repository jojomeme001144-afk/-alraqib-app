/* Shared browser transport and safe rendering helpers. */
window.Portal = (()=>{
 const cfg=window.RAQIB_PORTAL_CONFIG;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const phone=v=>{let s=String(v||'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=1776?1776:1632))).replace(/[\s()+-]/g,'');if(s.startsWith('00964'))s=s.slice(2);if(/^07\d{9}$/.test(s))s='964'+s.slice(1);return /^9647\d{9}$/.test(s)?'+'+s:null};
 async function memberEmail(p){const bytes=new TextEncoder().encode('raqib-member-v1:'+p);const digest=await crypto.subtle.digest('SHA-256',bytes);return 'member-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('').slice(0,48)+'@raqib.example.com';}
 const money=v=>Number(v||0).toLocaleString('en-US')+' د.ع';
 const date=v=>{if(!v)return '—';const d=new Date(v);return isNaN(d)?'—':d.toLocaleString('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short',numberingSystem:'latn'})};
 const labels={meeting:'اجتماع',attendance:'حضور',debt:'تسديد',renewal:'تجديد',admin:'إداري',urgent:'عاجل',custom:'مخصص'};
 const status={active:'فعالة',suspended:'موقوفة',frozen:'مجمدة',resigned:'مستقيل',expired:'منتهية',archived:'مؤرشفة'};
 const password=(strong=false)=>{const draw=(alphabet,n)=>{let s='';const limit=256-256%alphabet.length;while(s.length<n){const b=crypto.getRandomValues(new Uint8Array(1))[0];if(b<limit)s+=alphabet[b%alphabet.length];}return s;};return draw('ABCDEFGHJKLMNPQRSTUVWXYZ',strong?8:5)+draw('23456789',strong?7:5);};
 async function call(token,action,data={},config=cfg){
  if(!token&&action!=='member_login')throw Error('سجل الدخول أولاً.');if(!navigator.onLine)throw Error('تحتاج هذه العملية إلى الإنترنت.');
  const c=new AbortController();const timer=setTimeout(()=>c.abort(),110000);
  try{const r=await fetch(config.url.replace(/\/$/,'')+'/functions/v1/'+config.functionName,{method:'POST',headers:{'Content-Type':'application/json',apikey:config.key,...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...data}),cache:'no-store',signal:c.signal});let v;try{v=await r.json()}catch{throw Error('خدمة بوابة الأعضاء لم تُنشر أو تعذر الوصول إليها.');}if(!r.ok){const err=Error(v.error||v.message||'تعذرت العملية.');err.status=r.status;throw err;}return v;}finally{clearTimeout(timer)}
 }
 return {cfg,esc,phone,memberEmail,money,date,labels,status,password,call};
})();
