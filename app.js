const API='https://script.google.com/macros/s/AKfycbwweDYvOjnvvKhyN0KJEqf2ogdXdBixP9QoiCrpmODJj0Llz-4D0jDSyGje8m_g6-IXwg/exec';
const CATS={'সবাই':'','★ প্রিয়':'*','আইসিটি':'ICT','এইচআর':'HR','অর্থ':'Finance','প্রকৌশল':'Engineer','অন্যান্য':'Others'};
const $=i=>document.getElementById(i);
let people=[],cat='সবাই',limit=50,busy=false;
let fav=new Set(JSON.parse(localStorage.getItem('fav')||'[]'));

// ফোনের অফলাইন ডাটাবেস (IndexedDB)
const db=new Promise((ok,no)=>{const r=indexedDB.open('phonebook',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})}

const esc=v=>String(v||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=t=>String(t).normalize('NFC').toLowerCase().replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[ঃ:.]/g,'');

// একই ID-র সব সারি মিলিয়ে একজন
function group(rows){
  const m=new Map();
  for(const r of rows){if(!m.has(r.id))m.set(r.id,[]);m.get(r.id).push(r)}
  return [...m.values()].map(rs=>{
    rs.sort((a,b)=>a.extra-b.extra);
    return {...rs[0],rows:rs,text:norm(rs.map(r=>Object.values(r).join(' ')).join(' '))};
  });
}

const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const I={call:icon('M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z'),
 sms:icon('M4 4h16v12H9l-5 4zM8 10h8'),
 wa:icon('M12 3a9 9 0 0 0-8 13l-1 5 5-1a9 9 0 1 0 4-17zM9 9c0 3 3 6 6 6'),
 mail:icon('M3 5h18v14H3zM3 6l9 7 9-7')};

function card(p){
  const tel=esc(p.phone).replace(/[^\d+]/g,''),mob=/^01\d{9}$/.test(tel);
  const link=(href,i,label,color)=>`<a href="${href}" style="color:${color}">${I[i]}${label}</a>`;
  return `<article><div class="top"><img src="${p.sex==='F'?'female':'male'}.png" alt="">
  <section><h2>${esc(p.name)}</h2><p>আইডি: ${esc(p.id)}<br><b>${esc(p.post)}</b><br>${esc(p.office)}<br>${tel}</p></section>
  <div class="bg">${esc(p.blood)}<br><button class="star" data-fav="${esc(p.id)}">${fav.has(p.id)?'★':'☆'}</button></div></div>
  ${p.rows.slice(1).map(r=>`<div class="extra">${r.extra?'অতিঃ দায়িত্ব: ':''}${esc(r.post)}<br>${esc(r.office)}</div>`).join('')}
  <div class="act">${tel?link('tel:'+tel,'call','কল','#1976d2'):''}
  ${mob?link('sms:'+tel,'sms','SMS','#c77700')+link('https://wa.me/88'+tel,'wa','WhatsApp','#1a9e4b'):''}
  ${p.email?link('mailto:'+esc(p.email),'mail','ইমেইল','#d32f2f'):''}</div></article>`;
}

function draw(){
  $('nav').innerHTML=Object.keys(CATS).map(n=>`<button aria-pressed="${n===cat}">${n}</button>`).join('');
  const q=norm($('q').value.trim()),c=CATS[cat];
  const found=people.filter(p=>(!c||(c==='*'?fav.has(p.id):p.rows.some(r=>r.cat===c)))&&p.text.includes(q));
  $('list').innerHTML=found.slice(0,limit).map(card).join('')+(found.length>limit?'<p class="note"><button id="more">আরও দেখুন</button></p>':'')||'<p class="note">কিছু পাওয়া যায়নি</p>';
}

async function sync(){
  const code=localStorage.getItem('code');
  if(!code||busy||!navigator.onLine)return;
  busy=true;$('when').textContent='আপডেট হচ্ছে…';
  try{
    const res=await (await fetch(API,{method:'POST',body:JSON.stringify({code})})).json();
    if(res.error==='unauthorized'){
      localStorage.removeItem('code');await store('readwrite',s=>s.clear());
      people=[];$('login').hidden=false;$('when').textContent='Code সঠিক নয়';
    }else if(res.rows){
      await store('readwrite',s=>s.put({rows:res.rows,at:Date.now()},'data'));
      await load();
    }else throw 0;
  }catch(e){$('when').textContent='আপডেট হয়নি, আবার চেষ্টা করুন'}
  busy=false;draw();
}
async function load(){
  const d=await store('readonly',s=>s.get('data'));
  if(!d)return;
  people=group(d.rows);
  $('when').textContent='শেষ আপডেট: '+new Date(d.at).toLocaleString('bn-BD');
}

$('q').oninput=()=>{limit=50;draw()};
$('nav').onclick=e=>{if(e.target.tagName==='BUTTON'){cat=e.target.textContent;limit=50;draw()}};
$('list').onclick=e=>{
  if(e.target.id==='more'){limit+=50;draw()}
  const id=e.target.dataset.fav;
  if(id){fav.has(id)?fav.delete(id):fav.add(id);localStorage.setItem('fav',JSON.stringify([...fav]));draw()}
};
$('go').onclick=()=>{const v=$('code').value.trim();if(v){localStorage.setItem('code',v);$('login').hidden=true;sync()}};
$('sync').onclick=sync;
window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(sync,60*60*1000);

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
load().then(()=>{$('login').hidden=!!localStorage.getItem('code');draw();sync()});
