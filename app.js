window.CONFIG={SUPABASE_URL:"https://jqdqhlbanqofjkpzevwq.supabase.co",SUPABASE_ANON_KEY:"sb_publishable_0w2Lc-3nkL0hjEMJR9DxLA_Q_EnXGzr",CAPTCHA_SITEKEY:""};
const sb=supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_ANON_KEY);
const app=document.getElementById('app'),out=document.getElementById('out');
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const fmtPhone=p=>{p=p.replace(/\D/g,'');return p.startsWith('20')?p:'20'+p.replace(/^0/,'')};
let me,students=[],tab,scanner;
const q=new URLSearchParams(location.search);
const list=(a,f,empty='لسه مفيش بيانات')=>a&&a.length?a.map(f).join(''):`<p class="mut">${empty}</p>`;

async function boot(){
  if(q.get('c'))return publicCard(q.get('c'));
  const{data:{session}}=await sb.auth.getSession();
  if(!session)return login();
  out.hidden=false;out.onclick=async()=>{await sb.auth.signOut();location.reload()};
  const{data}=await sb.rpc('my_info');me=data;
  if(!me)return app.innerHTML='<div class="box">الرقم ده مش مسجل في المنصة. كلم الإدارة.</div>';
  me.role==='parent'?parentView():staffView();
}
function login(){
  app.innerHTML=`<div class="box"><h2>تسجيل الدخول</h2><p class="mut">اكتب رقم موبايلك وهيوصلك كود برسالة.</p>
  <input id="ph" type="tel" inputmode="tel" placeholder="01000000000"><div id="cap"></div><button class="pri" id="go">ابعت الكود</button></div>`;
  let capTok;if(CONFIG.CAPTCHA_SITEKEY){const sc=document.createElement('script');sc.src='https://challenges.cloudflare.com/turnstile/v0/api.js';sc.onload=()=>turnstile.render('#cap',{sitekey:CONFIG.CAPTCHA_SITEKEY,callback:t=>capTok=t});document.head.appendChild(sc)}
  go.onclick=async()=>{const phone='+'+fmtPhone(ph.value);
    if(CONFIG.CAPTCHA_SITEKEY&&!capTok)return alert('أكمل التحقق الأول');
    const{error}=await sb.auth.signInWithOtp({phone,options:CONFIG.CAPTCHA_SITEKEY?{captchaToken:capTok}:{}});
    if(error)return alert('تعذر الإرسال: '+error.message);
    app.innerHTML=`<div class="box"><h2>الكود</h2><input id="otp" inputmode="numeric" placeholder="الكود اللي وصلك"><button class="pri" id="v">دخول</button></div>`;
    v.onclick=async()=>{const{error}=await sb.auth.verifyOtp({phone,token:otp.value.trim(),type:'sms'});error?alert('الكود غلط أو انتهى'):location.reload()}};
}
async function publicCard(t){
  const{data}=await sb.rpc('card_result',{t});
  if(!data)return app.innerHTML='<div class="box bad">الكارت ده مش شغال. اطلب كارت جديد من الإدارة.</div>';
  app.innerHTML=`<div class="box"><h2>${E(data.name)}</h2><span class="mut">مجموعة ${E(data.grp)}</span></div>
  <div class="box"><h2>الدرجات</h2>${list(data.grades,g=>`<div class="it"><span>${E(g.title)}</span><b>${g.score} / ${g.max}</b></div>`)}</div>
  <div class="box"><h2>الحضور</h2>${list(data.attendance,a=>`<div class="it"><span>${E(a.title)} <span class="mut">${a.day}</span></span><span class="${a.present?'ok':'bad'}">${a.present?'حضر':'غاب'}</span></div>`)}</div>
  <div class="box"><h2>المحاضرات الجاية</h2>${list(data.upcoming,l=>`<div class="it"><span>${E(l.title)}</span><span class="mut">${l.day}</span></div>`)}</div>`;
}
async function parentView(){
  const{data:kids}=await sb.from('students').select('*');
  let html='';
  for(const s of kids){
    const[g,a,f,l]=await Promise.all([sb.from('grades').select('*').eq('student_id',s.id).order('day'),
      sb.from('attendance').select('present,lectures(title,day)').eq('student_id',s.id),
      sb.from('fees').select('*').eq('student_id',s.id),
      sb.from('lectures').select('*').eq('grp',s.grp).gte('day',today()).order('day')]);
    html+=`<div class="box"><h2>${E(s.name)}</h2><span class="mut">مجموعة ${E(s.grp)}</span></div>
    <div class="box"><h2>الجدول</h2>${list(l.data,x=>`<div class="it"><span>${E(x.title)}</span><span class="mut">${x.day}</span></div>`)}</div>
    <div class="box"><h2>الحضور</h2>${list(a.data,x=>`<div class="it"><span>${E(x.lectures?.title)} <span class="mut">${x.lectures?.day}</span></span><span class="${x.present?'ok':'bad'}">${x.present?'حضر':'غاب'}</span></div>`)}</div>
    <div class="box"><h2>الدرجات</h2>${list(g.data,x=>`<div class="it"><span>${E(x.title)}</span><b>${x.score} / ${x.max}</b></div>`)}</div>
    <div class="box"><h2>المصاريف</h2>${list(f.data,x=>`<div class="it"><span>${E(x.month)} — ${x.amount} ج</span><span class="${x.paid?'ok':'bad'}">${x.paid?'مدفوع':'متبقي'}</span></div>`)}</div>`;
  }
  app.innerHTML=html;
}
const TABS={students:'الطلاب',attend:'الحضور',sched:'الجدول',grades:'الدرجات',fees:'المصاريف',accts:'الحسابات'};
async function staffView(){
  const keys=me.role==='admin'?Object.keys(TABS):['attend','sched','grades','students'];
  app.innerHTML=`<nav>${keys.map(k=>`<button data-k="${k}">${TABS[k]}</button>`).join('')}</nav><div id="v"></div>`;
  document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.k));
  show(keys[0]);
}
async function loadStudents(){const{data}=await sb.from('students').select('*').order('name').limit(1000);students=data||[]}
const stOpts=()=>students.map(s=>`<option value="${s.id}">${E(s.name)} (${E(s.grp)})</option>`).join('');
const grpOpts=()=>[...new Set(students.map(s=>s.grp))].map(g=>`<option>${E(g)}</option>`).join('');
async function show(k){
  tab=k;if(scanner){try{scanner.stop()}catch(e){}scanner=null}
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  await loadStudents();const v=document.getElementById('v');
  const fn={students:vStudents,attend:vAttend,sched:vSched,grades:vGrades,fees:vFees,accts:vAccts}[k];await fn(v);
}
async function vStudents(v){
  const adm=me.role==='admin';
  const[{data:st=[]},{data:tg=[]}]=adm?await Promise.all([sb.from('staff').select('*').eq('role','teacher'),sb.from('teacher_groups').select('*')]):[{},{}];
  const tOf=g=>tg.filter(t=>t.grp===g).map(t=>(st.find(x=>x.phone===t.teacher_phone)||{}).name).filter(Boolean).join('، ');
  v.innerHTML=`${adm?`<div class="box"><h2>طالب جديد</h2><div class="row"><input id="n" placeholder="اسم الطالب"><input id="g" placeholder="المجموعة"><input id="p" type="tel" placeholder="رقم ولي الأمر"></div><button class="pri" id="add">حفظ</button></div>`:''}
  <div class="box"><div class="row no"><select id="fg"><option value="">كل المجموعات</option>${grpOpts()}</select>${adm?`<select id="ft"><option value="">كل المدرسين</option><option value="__none">طلاب بدون مدرس</option>${st.map(x=>`<option value="${x.phone}">${E(x.name)}</option>`).join('')}</select>`:''}<button id="pr">طباعة الكروت</button></div>
  <div id="ls"></div></div><div id="cards"></div>`;
  const pick=()=>{const f=fg.value,t=adm?ft.value:'';return students.filter(s=>(!f||s.grp===f)&&(!t||(t==='__none'?!tg.some(x=>x.grp===s.grp):tg.some(x=>x.grp===s.grp&&x.teacher_phone===t))))};
  const draw=()=>{ls.innerHTML=list(pick(),s=>`<div class="it"><span>${E(s.name)} <span class="mut">${E(s.grp)} · ${E(s.parent_phone)}${adm?' · المدرس: '+(E(tOf(s.grp))||'<b class="bad">مفيش</b>'):''}</span></span>${adm?`<button data-id="${s.id}" class="nc no">كارت جديد</button>`:''}</div>`);
    ls.querySelectorAll('.nc').forEach(b=>b.onclick=async()=>{if(!confirm('الكارت القديم هيبطل. متأكد؟'))return;const{error}=await sb.rpc('new_card',{sid:b.dataset.id});error?alert(error.message):(await loadStudents(),alert('تم. اطبع الكارت الجديد.'))})};
  fg.onchange=draw;if(adm)ft.onchange=draw;draw();
  if(adm)add.onclick=async()=>{if(!n.value||!g.value||!p.value)return alert('كمّل البيانات');
    const{error}=await sb.from('students').insert({name:n.value.trim(),grp:g.value.trim(),parent_phone:fmtPhone(p.value)});error?alert(error.message):show('students')};
  pr.onclick=async()=>{const f=fg.value,base=location.origin+location.pathname;let h='';
    for(const s of pick()){const u=await QRCode.toDataURL(base+'?c='+s.token,{margin:1,width:280});
      h+=`<div class="card"><img src="${u}" alt=""><div><b>${E(s.name)}</b></div><div class="mut">${E(s.grp)}</div></div>`}
    cards.innerHTML=h;setTimeout(()=>print(),400)};
}
async function vAttend(v){
  v.innerHTML=`<div class="box"><h2>مسح كارت الحضور</h2><div id="reader"></div><p id="msg" class="mut">وجّه الكاميرا على الكارت. بيتسجل في محاضرة النهارده.</p></div><div class="box"><h2>حضور النهارده</h2><div id="ls"></div></div><div class="box"><h2>الغياب النهارده</h2><p class="mut">الزرار بيفتح واتساب والرسالة جاهزة، وانت تدوس إرسال.</p><div id="ab"></div></div>`;
  let busy=false;const refresh=async()=>{const{data}=await sb.from('attendance').select('present,students(name,grp),lectures!inner(title,day)').eq('lectures.day',today());
    ls.innerHTML=list(data,a=>`<div class="it"><span>${E(a.students?.name)} <span class="mut">${E(a.lectures?.title)}</span></span><span class="ok">حضر</span></div>`,'لسه محدش اتسجل');
    const{data:lc}=await sb.from('lectures').select('*').eq('day',today());const here=new Set((data||[]).map(a=>a.students?.name));
    const gone=[];(lc||[]).forEach(l=>students.filter(s=>s.grp===l.grp&&!here.has(s.name)).forEach(s=>gone.push({s,l})));
    ab.innerHTML=list(gone,({s,l})=>{const m=`ولي الأمر الكريم، نفيدكم بأن ${s.name} لم يحضر محاضرة "${l.title}" اليوم ${l.day}.`;
      return`<div class="it"><span>${E(s.name)} <span class="mut">${E(l.title)}</span></span><a href="https://wa.me/${s.parent_phone}?text=${encodeURIComponent(m)}" target="_blank" rel="noopener"><button>رسالة غياب</button></a></div>`},'مفيش غياب أو مفيش محاضرات النهارده')};
  refresh();scanner=new Html5Qrcode('reader');
  scanner.start({facingMode:'environment'},{fps:8,qrbox:220},async txt=>{if(busy)return;busy=true;
    const t=(txt.split('c=')[1]||txt).trim();const{data,error}=await sb.rpc('scan_attendance',{t});
    msg.className=data?.ok?'ok':'bad';msg.textContent=error?error.message:data.msg;if(data?.ok)refresh();setTimeout(()=>busy=false,2000)}).catch(()=>msg.textContent='الكاميرا مش شغالة. اتأكد من إذن الكاميرا ومن HTTPS.');
}
async function vSched(v){
  const{data}=await sb.from('lectures').select('*').gte('day',today()).order('day');
  v.innerHTML=`<div class="box"><h2>محاضرة جديدة</h2><div class="row"><input id="g" placeholder="المجموعة" list="gl"><datalist id="gl">${grpOpts()}</datalist><input id="t" placeholder="عنوان المحاضرة"><input id="d" type="date" value="${today()}"></div><button class="pri" id="add">إضافة</button></div>
  <div class="box"><h2>الجاية</h2>${list(data,l=>`<div class="it"><span>${E(l.title)} <span class="mut">${E(l.grp)}</span></span><span>${l.day} <button class="no" data-id="${l.id}">حذف</button></span></div>`)}</div>`;
  add.onclick=async()=>{if(!g.value||!t.value||!d.value)return alert('كمّل البيانات');const{error}=await sb.from('lectures').insert({grp:g.value.trim(),title:t.value.trim(),day:d.value});error?alert(error.message):show('sched')};
  v.querySelectorAll('[data-id]').forEach(b=>b.onclick=async()=>{if(confirm('حذف المحاضرة؟')){await sb.from('lectures').delete().eq('id',b.dataset.id);show('sched')}});
}
async function vGrades(v){
  const{data}=await sb.from('grades').select('*,students(name)').order('day',{ascending:false}).limit(50);
  v.innerHTML=`<div class="box"><h2>درجة جديدة</h2><select id="s">${stOpts()}</select><div class="row"><input id="t" placeholder="الامتحان"><input id="sc" type="number" placeholder="الدرجة"><input id="mx" type="number" value="100"></div><button class="pri" id="add">حفظ</button></div>
  <div class="box"><h2>آخر الدرجات</h2>${list(data,x=>`<div class="it"><span>${E(x.students?.name)} <span class="mut">${E(x.title)}</span></span><b>${x.score} / ${x.max}</b></div>`)}</div>`;
  add.onclick=async()=>{if(!s.value||!t.value||sc.value==='')return alert('كمّل البيانات');const{error}=await sb.from('grades').insert({student_id:s.value,title:t.value.trim(),score:+sc.value,max:+mx.value});error?alert(error.message):show('grades')};
}
async function vFees(v){
  const{data}=await sb.from('fees').select('*,students(name)').order('month',{ascending:false}).limit(100);
  v.innerHTML=`<div class="box"><h2>مصروف جديد</h2><select id="s">${stOpts()}</select><div class="row"><input id="m" placeholder="الشهر 2026-12"><input id="a" type="number" placeholder="المبلغ"></div><button class="pri" id="add">حفظ</button></div>
  <div class="box"><h2>المصاريف</h2>${list(data,x=>`<div class="it"><span>${E(x.students?.name)} <span class="mut">${E(x.month)} · ${x.amount} ج</span></span><button data-id="${x.id}" data-p="${x.paid}" class="${x.paid?'on':''}">${x.paid?'مدفوع':'متبقي'}</button></div>`)}</div>`;
  add.onclick=async()=>{if(!s.value||!m.value||!a.value)return alert('كمّل البيانات');const{error}=await sb.from('fees').insert({student_id:s.value,month:m.value.trim(),amount:+a.value});error?alert(error.message):show('fees')};
  v.querySelectorAll('[data-p]').forEach(b=>b.onclick=async()=>{await sb.from('fees').update({paid:b.dataset.p!=='true'}).eq('id',b.dataset.id);show('fees')});
}
async function vAccts(v){
  const[{data:st},{data:tg}]=await Promise.all([sb.from('staff').select('*'),sb.from('teacher_groups').select('*')]);
  v.innerHTML=`<div class="box"><h2>حساب جديد</h2><div class="row"><input id="n" placeholder="الاسم"><input id="p" type="tel" placeholder="رقم الموبايل"><select id="r"><option value="teacher">مدرس</option><option value="admin">مدير</option></select></div><input id="gs" placeholder="مجموعات المدرس، افصل بينها بفاصلة"><button class="pri" id="add">حفظ</button></div>
  <div class="box"><h2>الحسابات</h2>${list(st,x=>{const gs=tg.filter(t=>t.teacher_phone===x.phone).map(t=>t.grp);return`<div class="it"><span>${E(x.name)} <span class="mut">${x.role==='admin'?'مدير':'مدرس'} · ${E(x.phone)}<br>${E(gs.join('، '))} ${x.role==='teacher'?'· '+students.filter(s=>gs.includes(s.grp)).length+' طالب':''}</span></span>${x.role==='teacher'?`<button data-ph="${x.phone}" data-g="${E(gs.join('، '))}">تعديل المجموعات</button>`:''}</div>`})}</div>`;
  v.querySelectorAll('[data-ph]').forEach(b=>b.onclick=async()=>{const val=prompt('مجموعات المدرس، افصل بينها بفاصلة',b.dataset.g);if(val===null)return;
    const arr=val.split(/[,،]/).map(x=>x.trim()).filter(Boolean);await sb.from('teacher_groups').delete().eq('teacher_phone',b.dataset.ph);
    const e=arr.length?(await sb.from('teacher_groups').insert(arr.map(grp=>({teacher_phone:b.dataset.ph,grp})))).error:null;e?alert(e.message):show('accts')});
  add.onclick=async()=>{if(!n.value||!p.value)return alert('كمّل البيانات');const phone=fmtPhone(p.value);
    let e=(await sb.from('staff').upsert({phone,name:n.value.trim(),role:r.value})).error;
    if(!e&&r.value==='teacher'){await sb.from('teacher_groups').delete().eq('teacher_phone',phone);
      const gs=gs_.value.split(/[,،]/).map(x=>x.trim()).filter(Boolean);if(gs.length)e=(await sb.from('teacher_groups').insert(gs.map(grp=>({teacher_phone:phone,grp})))).error}
    e?alert(e.message):show('accts')};
  const gs_=document.getElementById('gs');
}
boot();
