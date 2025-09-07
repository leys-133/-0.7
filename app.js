/* Rafiq — Islamic Super App (HTML/CSS/JS) */
const APP = { user: null, pos: null, state: { chapters: [], reciters: [
  { id: 'ar.alafasy', name: 'مشاري العفاسي' },
  { id: 'ar.hudhaify', name: 'علي الحذيفي' },
  { id: 'ar.husary', name: 'محمود الحصري' },
  { id: 'ar.minshawi', name: 'محمد المنشاوي' },
], translation: 'en', readToday: 0, achievements: {}, kidsPts: 0, theme: 'modern' } };

const $  = (s)=>document.querySelector(s);
const $$ = (s)=>Array.from(document.querySelectorAll(s));
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const load=(k,d=null)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return v ?? d; } catch{ return d; } };
const pad=(n)=>String(n).padStart(2,'0');
const human=(bytes)=>{ if(bytes<1024) return bytes+' B'; const kb=bytes/1024; if(kb<1024) return kb.toFixed(1)+' KB'; const mb=kb/1024; if(mb<1024) return mb.toFixed(1)+' MB'; return (mb/1024).toFixed(1)+' GB'; };
function toast(m){ console.log(m); }

function setOfflineUI(){ $('#offlineDot').classList.toggle('off', !navigator.onLine); }
window.addEventListener('online', setOfflineUI);
window.addEventListener('offline', setOfflineUI);

const Router={ routes:['home','reader','assistant','focus','prayer','hadith','groups','donate','kids','zakat','settings'],
  go(){ const h=location.hash.replace('#/','')||'home'; $$('.view').forEach(v=>v.classList.remove('active')); const el=$('#view-'+h); if(el) el.classList.add('active'); $$('.nav a').forEach(a=>a.classList.toggle('active', a.getAttribute('href')===`#/${h}`)); }};
window.addEventListener('hashchange',()=>Router.go());

(async function registerSW(){ if(!('serviceWorker' in navigator)) return; try{ await navigator.serviceWorker.register('./sw.js'); }catch(e){ console.warn('SW fail',e); } })();
let deferredPrompt=null; window.addEventListener('beforeinstallprompt',(e)=>{ e.preventDefault(); deferredPrompt=e; $('#installBtn').hidden=false;});
$('#installBtn')?.addEventListener('click', async()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; });

function initAuth(){ const saved=load('rafiq.user'); if(saved){ APP.user=saved; return showApp(); }
  $('#authForm').addEventListener('submit',(e)=>{ e.preventDefault();
    const name=$('#name').value.trim()||'ضيف'; const email=$('#email').value.trim(); const phone=$('#phone').value.trim(); const pass=$('#pass').value.trim();
    const royalCode=$('#royalCode').value.trim(); const role=royalCode==='7777'?'royal':'user';
    APP.user={id:Date.now(),name,email,phone,role,hash:btoa(pass)}; save('rafiq.user',APP.user); showApp(); });
}
function showApp(){ $('#auth').hidden=true; $('#app').hidden=false; $('#year').textContent=new Date().getFullYear();
  $('#userBadge').textContent = APP.user.role==='royal' ? '👑 حساب ملكي' : `مرحبًا ${APP.user.name}`; Router.go(); storageEstimate(); setOfflineUI(); }
$('#logoutBtn')?.addEventListener('click',()=>{ localStorage.removeItem('rafiq.user'); location.reload(); });

async function loadChapters(){ try{
  const res=await fetch('https://api.quran.com/api/v4/chapters?language=ar'); const j=await res.json();
  APP.state.chapters=j.chapters.map(c=>({id:c.id,name:c.name_arabic,verses:c.verses_count}));
} catch {
  APP.state.chapters=[{id:1,name:'الفاتحة',verses:7},{id:2,name:'البقرة',verses:286},{id:36,name:'يس',verses:83},{id:55,name:'الرحمن',verses:78},{id:67,name:'الملك',verses:30},{id:112,name:'الإخلاص',verses:4},{id:113,name:'الفلق',verses:5},{id:114,name:'الناس',verses:6}];
}
  const sel=$('#surahSelect'); if(sel){ sel.innerHTML=APP.state.chapters.map(c=>`<option value="${c.id}">${c.id}. ${c.name} (${c.verses})</option>`).join(''); $('#ayahInput').max=APP.state.chapters[0]?.verses||7; }
}
function loadReciters(){ const sel=$('#reciterSelect'); if(!sel) return; sel.innerHTML=APP.state.reciters.map(r=>`<option value="${r.id}">${r.name}</option>`).join(''); }

function currentAudioURL(){ const surah=+$(`#surahSelect`).value; const rec=$('#reciterSelect').value; return `https://cdn.islamic.network/quran/audio/128/${rec}/${surah}.mp3`; }
function bindAudio(){ const player=$('#player'); const speed=$('#speed'); const speedVal=$('#speedVal'); const playBtn=$('#playBtn'); const pauseBtn=$('#pauseBtn'); const downloadBtn=$('#downloadBtn'); if(!player) return;
  function setSrc(){ player.src=currentAudioURL(); } setSrc();
  $('#surahSelect').addEventListener('change',()=>{ setSrc(); const ch=APP.state.chapters.find(c=>c.id==$('#surahSelect').value); $('#ayahInput').max=ch?ch.verses:286; }); $('#reciterSelect').addEventListener('change',setSrc);
  speed.addEventListener('input',()=>{ player.playbackRate=+speed.value; speedVal.textContent=`${speed.value}×`; }); playBtn.addEventListener('click',()=>player.play()); pauseBtn.addEventListener('click',()=>player.pause());
  downloadBtn.addEventListener('click', cacheCurrentSurah);
}
async function cacheCurrentSurah(){ if(!('caches' in window)) return alert('المتصفح لا يدعم التخزين المؤقت'); const url=currentAudioURL(); const c=await caches.open('rafiq-cache'); try{ await c.add(url); unlock('firstDownload'); alert('تم تنزيل السورة — متاحة دون اتصال'); }catch(e){ alert('تعذّر تنزيل السورة'); } renderDownloads(); }

async function loadAyah(){ const surah=$('#surahSelect').value; const ayah=$('#ayahInput').value; const tr=$('#translationSelect').value;
  try{
    const [arRes,trRes,tafRes]=await Promise.all([
      fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?verse_key=${surah}:${ayah}`).then(r=>r.json()),
      fetch(`https://api.quran.com/api/v4/verses/by_key/${surah}:${ayah}?language=${tr}&fields=text_uthmani`).then(r=>r.json()),
      fetch(`https://api.quran.com/api/v4/quran/tafsirs/169?verse_key=${surah}:${ayah}`).then(r=>r.json()),
    ]);
    $('#ayahArabic').textContent=arRes?.verses?.[0]?.text_uthmani||'—';
    $('#ayahTrans').textContent=trRes?.verse?.translation_text||trRes?.verse?.text_uthmani||'—';
    $('#ayahTafsir').innerHTML=tafRes?.tafsirs?.[0]?.text||'';
    APP.state.readToday+=1; updateReadToday(); addFavSuggestion(`${surah}:${ayah}`);
  }catch{ alert('تعذّر جلب بيانات الآية'); }
}
$('#loadAyah')?.addEventListener('click',loadAyah);
$('#favAyah')?.addEventListener('click',favAyah);

function favAyah(){ const surah=$('#surahSelect').value; const ayah=$('#ayahInput').value; const favs=load('rafiq.favs',[]); if(!favs.find(x=>x.k===`${surah}:${ayah}`)) favs.push({k:`${surah}:${ayah}`, t:Date.now()}); save('rafiq.favs',favs); renderFavs(); }
function renderFavs(){ const ul=$('#favList'); if(!ul) return; const favs=load('rafiq.favs',[]); ul.innerHTML=''; favs.slice().reverse().forEach(f=>{ const li=document.createElement('li'); li.textContent=f.k; ul.appendChild(li); }); }

$('#dlRange')?.addEventListener('click', async()=>{ if(!('caches' in window)) return alert('لا يدعم التخزين المؤقت'); const from=+$('#dlFrom').value; const to=+$('#dlTo').value; const surah=+$(`#surahSelect`).value; const cache=await caches.open('rafiq-cache');
  for(let i=from;i<=to;i++){ const url=`https://verses.quran.com/Abdul_Basit_Murattal_64kbps/${String(surah).padStart(3,'0')}${String(i).padStart(3,'0')}.mp3`; try{ await cache.add(url); }catch{} }
  unlock('firstDownload'); alert('تم تنزيل المدى المحدد'); renderDownloads();
});
function renderDownloads(){ const ul=$('#dlList'); if(!ul) return; ul.innerHTML=''; caches.open('rafiq-cache').then(async(c)=>{ const keys=await c.keys(); const mp3=keys.filter(k=>k.url.endsWith('.mp3')); for(const k of mp3){ const li=document.createElement('li'); li.textContent=k.url; ul.appendChild(li); } try{ let total=0; for(const r of mp3){ const res=await c.match(r); const buf=await res.clone().arrayBuffer(); total+=buf.byteLength; } $('#storageInfo').textContent = `Cache: ${human(total)}`; }catch{} }); }

function updateReadToday(){ $('#readToday').textContent=APP.state.readToday; const k1=$('#kpi-read'); if(k1) k1.textContent=APP.state.readToday; if(APP.state.readToday>=10) unlock('tenAyat'); save('rafiq.readToday',APP.state.readToday); }
function addFavSuggestion(k){ /* extension hook */ }

function initVoice(){ const btn=$('#voiceToggle'); const log=$('#voiceLog'); if(!btn) return; let rec=null, active=false;
  btn.addEventListener('click',()=>{ const SR=window.SpeechRecognition||window.webkitSpeechRecognition; if(!SR) return alert('الاستماع الصوتي غير مدعوم في متصفحك');
    if(!rec){ rec=new SR(); rec.lang='ar-SA'; rec.continuous=true; rec.interimResults=false; rec.onresult=(e)=>{ const text=e.results[e.results.length-1][0].transcript.trim(); const li=document.createElement('li'); li.textContent=`• ${text}`; log?.prepend(li); handleVoice(text); }; rec.onend=()=>{ active=false; btn.textContent='🎙️ ابدأ الاستماع'; } }
    if(!active){ rec.start(); active=true; btn.textContent='⏹️ إيقاف'; } else { rec.stop(); }
  });
}
function handleVoice(t){ const s=t.toLowerCase(); if(s.includes('ابدأ جلسة حفظ')){ $('#pomStart')?.click(); return; } if(s.includes('شغل')||s.includes('شغّل')||s.includes('تشغيل')){ $('#playBtn')?.click(); return; } if(s.includes('ايقاف')||s.includes('إيقاف')||s.includes('وقف')){ $('#pauseBtn')?.click(); return; } if(s.includes('اشرح الآية')||s.includes('اشرح الاية')){ location.hash='#/reader'; $('#ayahCard')?.scrollIntoView({behavior:'smooth'}); return; } if(s.includes('أضف للمفضلة')||s.includes('اضف للمفضلة')){ $('#favAyah')?.click(); return; } }

function initPomodoro(){ const mins=$('#pomMins'); const timer=$('#pomTimer'); if(!timer) return; let left=0; let it=null; $('#pomStart').addEventListener('click',()=>{ left=(+mins.value||25)*60; clearInterval(it); it=setInterval(()=>{ left=Math.max(0,left-1); timer.textContent=`${pad(Math.floor(left/60))}:${pad(left%60)}`; if(left===0) clearInterval(it); },1000); }); }
function initTasbeeh(){ const btn=$('#tasbeehBtn'); const reset=$('#tasbeehReset'); if(!btn) return; let n=+load('rafiq.tasbeeh',0)||0; btn.textContent=n; btn.addEventListener('click',()=>{ n++; btn.textContent=n; save('rafiq.tasbeeh',n); }); reset?.addEventListener('click',()=>{ n=0; btn.textContent=n; save('rafiq.tasbeeh',n); }); }
function unlock(id){ const ach=load('rafiq.ach',{}); if(ach[id]) return; const map={ firstDownload:['أول تنزيل','نزلت أول سورة للاستماع دون اتصال'], tenAyat:['10 آيات','قرأت عشر آيات اليوم'], kidsStreak3:['سلسلة صديق رفيق','٣ أيام في وضع الأطفال']}; ach[id]={ id, title:map[id][0], desc:map[id][1], t:Date.now()}; save('rafiq.ach',ach); renderAchievements(); }
function renderAchievements(){ const u1=$('#achievements'); const u2=$('#achievements2'); const ach=load('rafiq.ach',{}); const render=(ul)=>{ if(!ul) return; ul.innerHTML=''; Object.values(ach).forEach(a=>{ const li=document.createElement('li'); li.textContent=a.title; ul.appendChild(li); }); }; render(u1); render(u2); }

function initGeoBlocks(){ if(!('geolocation' in navigator)) return; navigator.geolocation.getCurrentPosition(async(p)=>{ const {latitude:lat,longitude:lon}=p.coords; APP.pos={lat,lon}; renderMap(lat,lon); renderPrayerTimes(lat,lon); initQibla(); }, console.warn, { enableHighAccuracy:true, timeout:10000 }); }
function renderMap(lat,lon){ const url=`https://www.openstreetmap.org/export/embed.html?bbox=${lon-0.02}%2C${lat-0.02}%2C${lon+0.02}%2C${lat+0.02}&layer=mapnik&marker=${lat}%2C${lon}`; const m=$('#mosqueMap'); if(m) m.src=url; }
async function renderPrayerTimes(lat,lon){ try{ const epoch=Math.floor(Date.now()/1000); const res=await fetch(`https://api.aladhan.com/v1/timings/${epoch}?latitude=${lat}&longitude=${lon}&method=3`); const json=await res.json(); const t=json.data.timings; const wrap=$('#prayerTimes'); if(!wrap) return; wrap.innerHTML=''; ['Fajr','Dhuhr','Asr','Maghrib','Isha'].forEach(k=>{ const d=document.createElement('div'); d.className='time'; d.innerHTML=`<div class="name">${k}</div><div class="val">${t[k]}</div><button class="btn small remind">تذكير</button>`; d.querySelector('.remind').addEventListener('click',()=>notify(`${k} — ${t[k]}`)); wrap.appendChild(d); }); }catch(e){ console.warn(e); } }
async function notify(body){ if(!('Notification' in window)) return alert('متصفحك لا يدعم الإشعارات'); const perm=await Notification.requestPermission(); if(perm==='granted') new Notification('رفيق — تذكير الصلاة',{ body }); }

function initQibla(){ const arrow=$('#qiblaArrow'); const bearingEl=$('#bearing'); const cam=$('#cam'); if(!arrow) return; let stream; const KABAA={lat:21.4225,lon:39.8262}; if(APP.pos){ const b=bearing(APP.pos.lat,APP.pos.lon,KABAA.lat,KABAA.lon); arrow.style.transform=`rotate(${b}deg)`; } window.addEventListener('deviceorientation',(e)=>{ if(typeof e.alpha==='number'){ const a=Math.round(e.alpha); bearingEl.textContent=a; } }); $('#startCam')?.addEventListener('click', async()=>{ try{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}); cam.srcObject=stream; await cam.play(); }catch{ alert('تعذر فتح الكاميرا'); } }); }
function toRad(d){return d*Math.PI/180} function toDeg(r){return r*180/Math.PI}
function bearing(lat1,lon1,lat2,lon2){ const φ1=toRad(lat1), φ2=toRad(lat2), Δλ=toRad(lon2-lon1); const y=Math.sin(Δλ)*Math.cos(φ2); const x=Math.cos(φ1)*Math.sin(φ2)-Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δλ); return (toDeg(Math.atan2(y,x))+360)%360; }

const HADITH=[
  {book:'صحيح البخاري', ref:'1', text:'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى…', expl:'أصل الإخلاص.'},
  {book:'صحيح مسلم', ref:'2699', text:'إن الله رفيق يحب الرفق في الأمر كله.', expl:'تشجيع اللّين والرفق.'},
  {book:'الترمذي', ref:'2516', text:'الدين النصيحة.', expl:'أساس المعاملة.'},
  {book:'النسائي', ref:'888', text:'من لم يشكر الناس لم يشكر الله.', expl:'خلق الشكر.'},
  {book:'ابن ماجه', ref:'4210', text:'المرء مع من أحب.', expl:'المحبة والاقتداء.'}
];
function initHadith(){ renderHadith(HADITH); $('#hadithSearch')?.addEventListener('click',()=>{ const q=$('#hadithQuery').value.trim(); if(!q) return renderHadith(HADITH); const res=HADITH.filter(h=> h.text.includes(q)||h.book.includes(q)); renderHadith(res.length?res:[{book:'محلي',ref:'—',text:q,expl:'—'}]); }); $('#hadithReset')?.addEventListener('click',()=>{ $('#hadithQuery').value=''; renderHadith(HADITH); }); }
function renderHadith(list){ const ul=$('#hadithList'); if(!ul) return; ul.innerHTML=''; list.forEach(h=>{ const li=document.createElement('li'); li.innerHTML=`<b>${h.book}</b> <span class="muted">#${h.ref}</span><div>${h.text}</div><small class="muted">${h.expl}</small>`; ul.appendChild(li); }); }

function initGroups(){ const ul=$('#groupList'); if(!ul) return; const render=()=>{ const gs=load('rafiq.groups',[]); ul.innerHTML=''; gs.forEach(g=>{ const li=document.createElement('li'); li.innerHTML=`<div class="row"><b>${g.name}</b><span class="muted">نقاط: ${g.points}</span></div>`; const plus=document.createElement('button'); plus.className='btn small'; plus.textContent='+10'; plus.addEventListener('click',()=>{ g.points+=10; save('rafiq.groups',gs); render(); }); const del=document.createElement('button'); del.className='btn small ghost'; del.textContent='حذف'; del.addEventListener('click',()=>{ const idx=gs.findIndex(x=>x.id===g.id); gs.splice(idx,1); save('rafiq.groups',gs); render(); }); const row=document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.append(plus,del); li.appendChild(row); ul.appendChild(li); }); };
  $('#groupCreate')?.addEventListener('click',()=>{ const name=$('#groupName').value.trim(); if(!name) return; const gs=load('rafiq.groups',[]); gs.push({id:Date.now(),name,points:0}); save('rafiq.groups',gs); $('#groupName').value=''; render(); }); $('#groupsClear')?.addEventListener('click',()=>{ save('rafiq.groups',[]); render(); }); render(); }

function initDonations(){ const log=$('#donationsLog'); if(!log) return; const render=()=>{ const rec=load('rafiq.donations',[]); log.innerHTML=''; rec.slice().reverse().forEach(d=>{ const li=document.createElement('li'); li.textContent=`${d.sum} — ${new Date(d.t).toLocaleString()}`; log.appendChild(li); }); };
  $('#donateBtn')?.addEventListener('click',()=>{ const sum=+$('#donateSum').value||50; const provider=$('#donateProvider').value; let url=''; if(provider==='stripe') url=`https://donate.stripe.com/test_${sum}`; if(provider==='iyzico') url=`https://sandbox-iyzico/${sum}`; if(provider==='paypal') url=`https://www.paypal.com/donate?amount=${sum}`; window.open(url,'_blank'); const rec=load('rafiq.donations',[]); rec.push({sum,t:Date.now()}); save('rafiq.donations',rec); render(); }); render(); }

function initKids(){ const wrap=$('#kidsWrap'); const toggle=$('#kidsToggle'); const list=$('#kidsGame'); const ptsEl=$('#kidsPts'); if(!wrap) return; let pts=+load('rafiq.kidsPts',0)||0; ptsEl.textContent=pts; toggle.addEventListener('click',()=>{ wrap.hidden=!wrap.hidden; save('rafiq.kids',!wrap.hidden); }); $('#kidsReset')?.addEventListener('click',()=>{ pts=0; ptsEl.textContent=pts; save('rafiq.kidsPts',pts); }); function newDeck(){ const base=['سبحان الله','الحمد لله','الله أكبر','لا إله إلا الله']; const arr=[...base,...base].sort(()=>Math.random()-0.5).map((t,i)=>({id:i,t,open:false,done:false})); list.innerHTML=''; const sel=[]; arr.forEach((c,idx)=>{ const b=document.createElement('button'); b.textContent='?'; b.addEventListener('click',()=>{ if(c.done||c.open) return; c.open=true; b.textContent=c.t; sel.push({i:idx,b}); if(sel.length===2){ const [a,b2]=sel.splice(0,2); if(arr[a.i].t===arr[b2.i].t){ arr[a.i].done=arr[b2.i].done=true; } else { setTimeout(()=>{ arr[a.i].open=false; arr[b2.i].open=false; a.b.textContent='?'; b2.b.textContent='?'; },600); } if(arr.every(x=>x.done)){ alert('أحسنت!'); pts+=10; ptsEl.textContent=pts; save('rafiq.kidsPts',pts); unlock('kidsStreak3'); const kpi=$('#kpi-kids'); if(kpi) kpi.textContent=pts; } } }); list.appendChild(b); }); } newDeck(); }

function initZakat(){ const out=$('#zakatResult'); if(!out) return; $('#calcZakat').addEventListener('click',()=>{ const gold=+$('#goldAmount').value||0; const cash=+$('#cashAmount').value||0; const rec=+$('#receivables').value||0; const pay=+$('#payables').value||0; const goldPrice=+$('#goldPrice').value||70; const nisabGram=+$('#nisab').value||85; const goldVal=gold*goldPrice; const total=(goldVal+cash+rec)-pay; const nisab=nisabGram*goldPrice; if(total>=nisab){ const zakat=total*0.025; out.textContent=`المجموع ${total.toFixed(2)}$ ≥ النصاب ${nisab.toFixed(2)}$ ⇒ الزكاة الواجبة ≈ ${zakat.toFixed(2)}$`; } else { out.textContent=`المجموع ${total.toFixed(2)}$ أقل من النصاب ${nisab.toFixed(2)}$ ⇒ لا زكاة.`; } }); }

function renderRecommendations(){ const ul=$('#recoList'); if(!ul) return; const items=[{t:'درس تجويد للمبتدئين',k:'beginner'},{t:'سورة الملك قبل النوم',k:'habit'},{t:'حفظ يس (٥ آيات يوميًا)',k:'memorize'},{t:'أذكار الصباح والمساء',k:'adhkar'},{t:'تلاوة الحصري — رواية حفص',k:'audio'}]; ul.innerHTML=''; items.forEach(i=>{ const li=document.createElement('li'); li.textContent=i.t; ul.appendChild(li); }); }

async function storageEstimate(){ try{ if('storage' in navigator && navigator.storage.estimate){ const e=await navigator.storage.estimate(); $('#storageInfo').textContent=`Used ~ ${(e.usage&&human(e.usage))||'—'} / Quota ~ ${(e.quota&&human(e.quota))||'—'}`; } }catch{} }

(async function boot(){
  APP.state.readToday=+load('rafiq.readToday',0)||0; updateReadToday(); renderAchievements(); renderFavs();
  initAuth();
  await loadChapters(); loadReciters(); bindAudio(); renderDownloads();
  initVoice(); initPomodoro(); initTasbeeh(); initGeoBlocks(); initHadith(); initGroups(); initDonations(); initKids(); initZakat(); renderRecommendations();
  $('#year').textContent=new Date().getFullYear();
})();