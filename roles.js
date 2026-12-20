/* تسجيل الدخول والصلاحيات عبر Firebase Authentication.
   - كل مستخدم له حساب (اسم مستخدم + رقم سري)، وصلاحيته محفوظة في roles/<uid> بقاعدة البيانات.
   - قواعد الأمان (database.rules.json) تمنع على خادم Firebase نفسه: أي شخص غير مسجل، والموظف من
     المصروفات والرواتب والأرشيف وكشف حساب الموردين وحذف الطلبيات والعقود.
   - أول دخول بالمستخدم admin والرقم 1989 ينشئ حساب المدير مرة واحدة، ثم يُقفل الإعداد (setup/locked).
     لاسترجاع الدخول عند نسيان رقم المدير: احذف المستخدم admin من Authentication واحذف setup من قاعدة البيانات.
   - الموظف لا يرى: المصروفات، الرواتب، صافي الربح، التقارير، وأرقام الأرباح. */
(()=>{
const MOBILE=!!document.getElementById('es-cost-list');
const HOME=MOBILE?'home':'dash';
const BLOCKED=MOBILE?['exp','sal','profit','reports','archive']:['expenses','salaries','profit','reports','archive'];
const ADMIN_ONLY_CACHE=['hulul_expenses','hulul_salaries','hulul_archives','hulul_supplierLedger'];
const DOMAIN='@hulul-finance.app', BOOT_USER='admin', BOOT_PIN='1989', SESSION_KEY='hulul_session';
const emailOf=u=>String(u).trim().toLowerCase()+DOMAIN;
const passOf=p=>'Hulul-'+String(p).trim();          // Firebase يشترط 6 أحرف على الأقل
const userRe=/^[a-z0-9][a-z0-9._-]{1,29}$/i, pinRe=/^\d{4,8}$/;
const fbOK=()=>typeof db!=='undefined'&&db.firebaseReady&&db.auth&&db._rawRef;
const tmo=(p,ms,msg)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(Object.assign(Error(msg||'timeout'),{code:'timeout'})),ms))]);
let session=null,started=false,bootstrapping=false,loggingIn=false;

/* ---------- styles ---------- */
const css=document.createElement('style');
const blockSel=BLOCKED.map(p=>`body.role-staff [onclick*="goTo('${p}'"]`).join(',');
css.textContent=`
${blockSel},
body.role-staff .adm,
body.role-staff [onclick*="closeAccount"],body.role-staff [onclick*="pickRestore"],body.role-staff #v3restore,
body.role-staff [onclick*="openLedger"],body.role-staff [onclick*="confirmDel"],body.role-staff [onclick*="delOrder"],body.role-staff [onclick*="delContract"],
body.role-staff #em-close-btn,body.role-staff #em-reopen-btn,body.role-staff #es-close-btn,body.role-staff #es-reopen-btn,
body.role-staff .profit-box,body.role-staff #mat-admin,
body.role-staff #pg-orders th:nth-child(8),body.role-staff #orders-body td:nth-child(8){display:none!important}
body.role-staff .bnav{grid-template-columns:repeat(3,1fr)!important}
.role-chip{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:4px 9px;border-radius:10px;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;font-family:inherit;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis}
.role-chip.admin{background:#A8131B;border-color:#A8131B}
.role-out{background:transparent;border-color:rgba(255,255,255,.35)}.role-out:hover{background:rgba(255,255,255,.15)}
#role-gate{position:fixed;inset:0;z-index:100000;background:linear-gradient(160deg,#1B332E,#0f1f1b);display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;font-family:'Segoe UI',Tahoma,Arial,sans-serif;overflow:auto}
#role-gate .box{background:#fff;border-radius:20px;padding:24px 22px;width:min(380px,100%);text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.35)}
#role-gate img{width:80px;height:80px;object-fit:contain;margin-bottom:4px}
#role-gate h2{font-size:19px;color:#1B332E;margin:4px 0 2px}#role-gate p{font-size:13px;color:#777;margin:0 0 14px}
#role-gate label{display:block;text-align:right;font-size:13px;color:#555;font-weight:600;margin-top:10px}
#role-gate input[type=text],#role-gate input[type=password]{width:100%;box-sizing:border-box;padding:12px;border:1px solid #ccc;border-radius:12px;font-size:17px;margin-top:4px;font-family:inherit;text-align:center}
#role-gate .rem{display:flex;align-items:center;gap:6px;justify-content:flex-start;font-weight:400;font-size:13px;margin-top:12px}
#role-gate button{width:100%;padding:13px;border-radius:12px;font-size:16px;font-weight:700;font-family:inherit;cursor:pointer;border:0;margin-top:14px;background:#A8131B;color:#fff}
#role-gate button:disabled{opacity:.6}
#role-gate .err{color:#A8131B;font-size:13px;min-height:18px;margin-top:8px;line-height:1.6}
#role-gate .hint{font-size:11px;color:#999;margin-top:10px;line-height:1.7}
.rl-dlg{border:0;border-radius:16px;padding:18px;width:min(560px,94vw);max-height:88vh;overflow:auto;direction:rtl;font-family:inherit;box-sizing:border-box}
.rl-dlg h3{margin:0 0 10px;font-size:17px}.rl-dlg label{display:block;font-size:13px;margin-top:8px;color:#555}
.rl-dlg input,.rl-dlg select{width:100%;padding:10px;border:1px solid #ccc;border-radius:10px;font-size:16px;margin-top:4px;box-sizing:border-box;font-family:inherit}
.rl-dlg .row{display:flex;gap:8px;margin-top:12px}.rl-dlg .row button{flex:1}
.rl-dlg button{padding:10px 12px;border-radius:10px;border:1px solid #ccc;background:#f7f7f7;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
.rl-dlg button.pri{background:#A8131B;color:#fff;border-color:#A8131B}
.rl-dlg .err{color:#A8131B;font-size:13px;min-height:18px;margin-top:8px}
.rl-dlg table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}.rl-dlg td,.rl-dlg th{border-bottom:1px solid #eee;padding:7px 5px;text-align:right}
.rl-dlg .off{color:#999;text-decoration:line-through}
`;
document.head.append(css);
document.body.classList.add('role-staff');

/* ---------- mark finance-only blocks on the dashboards ---------- */
(function markAdm(){
  const up=(id,sel)=>{const e=document.getElementById(id);const p=e&&(sel?e.closest(sel):e);if(p)p.classList.add('adm')};
  if(MOBILE){['h-exp','h-sal'].forEach(id=>up(id,'.hero-item'));up('h-profit','.hero-net');['h-exp2','h-sal2','h-pm','h-py','h-ordprofit'].forEach(id=>up(id,'.st'));up('p-m','.card')}
  else{['d-exp','d-sal','d-net','d-pm','d-py'].forEach(id=>up(id,'.stat'));up('p-m','.card');const n=document.getElementById('d-sal');const row=n&&n.closest('.stats');if(row)row.classList.add('adm')}
})();

/* ---------- header chip ---------- */
const chip=document.createElement('button');chip.type='button';chip.className='role-chip';chip.style.display='none';
const outBtn=document.createElement('button');outBtn.type='button';outBtn.className='role-chip role-out';outBtn.style.display='none';
outBtn.textContent=MOBILE?'🚪':'🚪 تسجيل خروج';outBtn.title='تسجيل الخروج';outBtn.setAttribute('aria-label','تسجيل الخروج');
{const host=MOBILE?document.querySelector('.hdr-acts'):document.querySelector('.topbar-end');if(host){host.prepend(outBtn);host.prepend(chip)}}
outBtn.onclick=()=>logout();
chip.onclick=()=>accountMenu();
// زر مباشر للمستخدمين (للمدير فقط): تبويب في اللابتوب، وزر في «المزيد» على الجوال
{const t=document.createElement('button');t.type='button';t.className=MOBILE?'btn btn-o adm':'tab adm';t.textContent='👥 المستخدمون';
 t.onclick=()=>{if(MOBILE&&typeof closeMoreSheet==='function')closeMoreSheet();usersDialog()};
 const host=MOBILE?document.querySelector('#ov-more .sh-body'):document.querySelector('.topbar .tabs');if(host){MOBILE?host.prepend(t):host.append(t)}}

/* ---------- block navigation for staff ---------- */
const origGo=window.goTo;
window.goTo=function(id,...rest){
  if((!session||session.role!=='admin')&&BLOCKED.includes(id)){if(session)toast('🔒 هذه الصفحة للمدير فقط');return origGo.call(this,HOME)}
  return origGo.call(this,id,...rest);
};
window.hululRole=()=>session&&session.role;
window.hululUser=()=>session;

/* ---------- start the app for a verified user ---------- */
function start(s){
  const firstStaff=s.role!=='admin'&&!(session&&session.uid===s.uid);
  session=s;started=true;
  localStorage.setItem(SESSION_KEY,JSON.stringify(s));
  if(s.role!=='admin'&&firstStaff)ADMIN_ONLY_CACHE.forEach(k=>localStorage.removeItem(k));
  document.body.classList.toggle('role-staff',s.role!=='admin');
  document.body.classList.toggle('role-admin',s.role==='admin');
  chip.style.display='';outBtn.style.display='';chip.classList.toggle('admin',s.role==='admin');
  chip.textContent=(s.role==='admin'?'👑 ':'👤 ')+(s.name||s.username);
  chip.title=(s.role==='admin'?'مدير':'موظف')+' — '+s.username;
  const g=document.getElementById('role-gate');if(g)g.remove();
  if(db._authOk)db._authOk();
  const act=document.querySelector('.page.active');const id=act&&act.id.replace(/^pg-/,'');
  if(s.role!=='admin'&&BLOCKED.includes(id))origGo(HOME);
}

/* ---------- login screen ---------- */
function gate(msg,busy){
  let g=document.getElementById('role-gate');if(g)g.remove();
  g=document.createElement('div');g.id='role-gate';
  g.innerHTML=`<div class="box"><img src="logo-mark.png" alt="حلول"><h2>حلول للمطابخ والديكور</h2>
   ${busy?`<p>${msg||'جاري التحقق من الدخول…'}</p>`:`<p>تسجيل الدخول</p>
   <label>اسم المستخدم<input id="rg-user" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" dir="ltr" placeholder="مثال: ahmed"></label>
   <label>الرقم السري<input id="rg-pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" dir="ltr" placeholder="••••"></label>
   <label class="rem"><input id="rg-rem" type="checkbox" checked> البقاء مسجلاً على هذا الجهاز</label>
   <button id="rg-go">دخول</button><div class="err" id="rg-err">${msg||''}</div>
   <div class="hint">على الأجهزة المشتركة أزل علامة «البقاء مسجلاً» حتى يُطلب الدخول عند كل فتح.</div>`}</div>`;
  document.body.append(g);
  if(busy)return;
  const u=g.querySelector('#rg-user'),p=g.querySelector('#rg-pin'),err=g.querySelector('#rg-err'),go=g.querySelector('#rg-go');
  const last=localStorage.getItem('hulul_last_user');if(last){u.value=last;setTimeout(()=>p.focus(),50)}else setTimeout(()=>u.focus(),50);
  const submit=async()=>{
    err.textContent='';
    if(!userRe.test(u.value.trim()))return err.textContent='اسم المستخدم بالأحرف الإنجليزية أو الأرقام (حرفان على الأقل)';
    if(!pinRe.test(p.value.trim()))return err.textContent='الرقم السري من 4 إلى 8 أرقام';
    go.disabled=true;go.textContent='جاري الدخول…';
    try{await login(u.value.trim(),p.value.trim(),g.querySelector('#rg-rem').checked);localStorage.setItem('hulul_last_user',u.value.trim().toLowerCase())}
    catch(e){err.textContent=authMsg(e);p.value='';p.focus()}
    finally{go.disabled=false;go.textContent='دخول'}
  };
  go.onclick=submit;[u,p].forEach(i=>i.onkeydown=e=>{if(e.key==='Enter')submit()});
}
const BAD=/wrong-password|user-not-found|invalid-credential|invalid-login|INVALID_LOGIN/;
function authMsg(e){
  const c=(e&&e.code)||'',m=(e&&e.message)||'';
  if(BAD.test(c+m))return 'اسم المستخدم أو الرقم السري غير صحيح';
  if(/too-many-requests/.test(c))return 'محاولات كثيرة — انتظر قليلاً ثم أعد المحاولة';
  if(/network-request-failed|timeout/.test(c))return 'لا يوجد اتصال بالإنترنت — أول دخول على الجهاز يحتاج إنترنت';
  if(/operation-not-allowed/.test(c))return 'تسجيل الدخول بالبريد غير مفعّل في Firebase — راجع دليل التشغيل (تفعيل Email/Password)';
  if(/user-disabled|not-active/.test(c))return 'هذا الحساب موقوف أو غير مفعّل — راجع المدير';
  if(/requires-recent-login/.test(c))return 'سجّل الخروج ثم ادخل من جديد وأعد المحاولة';
  if(/PERMISSION_DENIED|permission/i.test(c+m))return 'لا توجد صلاحية لهذه العملية';
  return 'تعذّر الدخول: '+(c||m);
}
async function login(user,pin,remember){
  const P=firebase.auth.Auth.Persistence;
  await db.auth.setPersistence(remember?P.LOCAL:P.SESSION);
  loggingIn=true;
  try{
    const cred=await tmo(db.auth.signInWithEmailAndPassword(emailOf(user),passOf(pin)),20000);
    await verify(cred.user,true);
  }catch(e){
    // أول تشغيل: إنشاء حساب المدير إذا لم يكن هناك أي مستخدم بعد
    if(BAD.test((e.code||'')+(e.message||''))&&user.toLowerCase()===BOOT_USER&&pin===BOOT_PIN)return bootstrap();
    throw e;
  }finally{loggingIn=false}
}
async function bootstrap(){
  bootstrapping=true;
  let cred;
  try{cred=await tmo(db.auth.createUserWithEmailAndPassword(emailOf(BOOT_USER),passOf(BOOT_PIN)),20000)}
  catch(e){bootstrapping=false;if(/email-already-in-use/.test(e.code))throw Object.assign(Error(),{code:'auth/invalid-credential'});throw e}
  try{
    await tmo(db._rawRef('roles/'+cred.user.uid).set({role:'admin',username:BOOT_USER,name:'المدير',created:new Date().toISOString()}),15000);
    try{await tmo(db._rawRef('setup/locked').set(true),15000)}catch(_){console.warn('تعذّر قفل الإعداد الأول')}
  }catch(e){
    // يوجد مستخدمون مسبقاً — لا يحق لهذا الحساب أن يصبح مديراً
    try{await cred.user.delete()}catch(_){await db.auth.signOut()}
    bootstrapping=false;throw Object.assign(Error(),{code:'auth/invalid-credential'});
  }
  bootstrapping=false;
  await verify(cred.user,true);
  setTimeout(()=>alert('✅ تم إنشاء حساب المدير.\n\nاسم المستخدم: admin\nالرقم السري: 1989\n\nغيّر الرقم السري الآن من زر الحساب أعلى الشاشة، ثم أضف حسابات الموظفين من «المستخدمون والصلاحيات».'),300);
}
// التحقق من صلاحية المستخدم في قاعدة البيانات
async function verify(user,fromLogin){
  const cached=(()=>{try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch(_){return null}})();
  if(!fromLogin&&cached&&cached.uid===user.uid&&!started)start(cached);   // فتح سريع وبدون إنترنت
  let r;
  try{r=(await tmo(db._rawRef('roles/'+user.uid).once('value'),fromLogin?15000:10000)).val()}
  catch(e){
    if(started)return;                          // بدون إنترنت: نكمل بالصلاحية المحفوظة
    if(fromLogin){await db.auth.signOut();throw e}
    return gate('تعذّر التحقق من الحساب — تحقق من الإنترنت');
  }
  if(!r||r.disabled||!['admin','staff'].includes(r.role)){
    localStorage.removeItem(SESSION_KEY);
    const wasStarted=started;session=null;
    await db.auth.signOut();
    const e=Object.assign(Error(),{code:'not-active'});
    if(fromLogin)throw e;
    if(wasStarted)return location.reload();
    return gate(authMsg(e));
  }
  const s={uid:user.uid,role:r.role,username:r.username,name:r.name||r.username};
  if(started&&session&&session.uid===s.uid&&session.role!==s.role){localStorage.setItem(SESSION_KEY,JSON.stringify(s));return location.reload()}
  if(!started)start(s);else{session=s;localStorage.setItem(SESSION_KEY,JSON.stringify(s));chip.textContent=(s.role==='admin'?'👑 ':'👤 ')+s.name}
}

/* ---------- account menu ---------- */
function dlg(html){const d=document.createElement('dialog');d.className='rl-dlg';d.innerHTML=html;document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d}
const esc2=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function accountMenu(){
  if(!session)return;
  const d=dlg(`<h3>${session.role==='admin'?'👑':'👤'} ${esc2(session.name)}</h3>
   <div style="font-size:13px;color:#777">اسم المستخدم: <b dir="ltr">${esc2(session.username)}</b> — ${session.role==='admin'?'مدير':'موظف'}</div>
   <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
    ${session.role==='admin'?'<button id="am-users" class="pri">👥 المستخدمون والصلاحيات</button>':''}
    <button id="am-pin">🔑 تغيير الرقم السري</button>
    <button id="am-out">🚪 تسجيل الخروج</button>
    <button id="am-x">إغلاق</button></div>`);
  const q=s=>d.querySelector(s);
  if(q('#am-users'))q('#am-users').onclick=()=>{d.close();usersDialog()};
  q('#am-pin').onclick=()=>{d.close();changePin()};
  q('#am-out').onclick=()=>{d.close();logout()};
  q('#am-x').onclick=()=>d.close();
}
window.openAccountMenu=accountMenu;
async function logout(){
  if(!confirm('تسجيل الخروج من هذا الجهاز؟'))return;
  localStorage.removeItem(SESSION_KEY);started=false;
  try{await db.auth.signOut()}catch(_){}
  location.reload();
}
window.hululLogout=logout;

function changePin(){
  const d=dlg(`<h3>🔑 تغيير الرقم السري</h3>
   <label>الرقم السري الحالي<input id="cp-old" type="password" inputmode="numeric" maxlength="8" dir="ltr"></label>
   <label>الرقم السري الجديد (4 إلى 8 أرقام)<input id="cp-new" type="password" inputmode="numeric" maxlength="8" dir="ltr"></label>
   <label>تأكيد الرقم الجديد<input id="cp-new2" type="password" inputmode="numeric" maxlength="8" dir="ltr"></label>
   <div class="err" id="cp-err"></div><div class="row"><button id="cp-save" class="pri">حفظ</button><button id="cp-x">إلغاء</button></div>`);
  const q=s=>d.querySelector(s),err=q('#cp-err');
  q('#cp-x').onclick=()=>d.close();
  q('#cp-save').onclick=async()=>{
    const o=q('#cp-old').value.trim(),n=q('#cp-new').value.trim(),n2=q('#cp-new2').value.trim();
    if(!pinRe.test(n))return err.textContent='الرقم الجديد يجب أن يكون من 4 إلى 8 أرقام';
    if(n!==n2)return err.textContent='التأكيد لا يطابق الرقم الجديد';
    if(n===o)return err.textContent='الرقم الجديد مطابق للحالي';
    const b=q('#cp-save');b.disabled=true;err.textContent='';
    try{
      const u=db.auth.currentUser;
      await tmo(u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(emailOf(session.username),passOf(o))),15000);
      await tmo(u.updatePassword(passOf(n)),15000);
      d.close();toast('✅ تم تغيير الرقم السري',3500);
    }catch(e){err.textContent=BAD.test((e.code||'')+(e.message||''))?'الرقم السري الحالي غير صحيح':authMsg(e)}
    finally{b.disabled=false}
  };
}

/* ---------- users (admin) ---------- */
function secondaryAuth(){
  const app=firebase.apps.find(a=>a.name==='hulul-sec')||firebase.initializeApp(FIREBASE_CONFIG,'hulul-sec');
  return app.auth();
}
async function usersDialog(){
  if(!session||session.role!=='admin')return;
  const d=dlg(`<h3>👥 المستخدمون والصلاحيات</h3><div id="us-list">جاري التحميل…</div>
   <h3 style="margin-top:18px">➕ إضافة مستخدم</h3>
   <label>الاسم (يظهر في الشاشة)<input id="us-name" type="text" placeholder="مثال: أحمد"></label>
   <label>اسم المستخدم للدخول (أحرف إنجليزية أو أرقام)<input id="us-user" type="text" dir="ltr" autocapitalize="none" placeholder="ahmed"></label>
   <label>الرقم السري (4 إلى 8 أرقام)<input id="us-pin" type="password" inputmode="numeric" maxlength="8" dir="ltr"></label>
   <label>الصلاحية<select id="us-role"><option value="staff">موظف</option><option value="admin">مدير</option></select></label>
   <div class="err" id="us-err"></div><div class="row"><button id="us-add" class="pri">إنشاء الحساب</button><button id="us-x">إغلاق</button></div>
   <div style="font-size:12px;color:#888;margin-top:10px;line-height:1.7">لإيقاف موظف اضغط «إيقاف» فيفقد الدخول فوراً على كل الأجهزة. إذا نسي موظف رقمه السري: أوقف حسابه وأنشئ له حساباً جديداً باسم مستخدم آخر.</div>`);
  const q=s=>d.querySelector(s),err=q('#us-err');
  q('#us-x').onclick=()=>d.close();
  async function list(){
    let all;
    try{all=(await tmo(db._realRef('roles').once('value'),15000)).val()||{}}catch(e){q('#us-list').textContent='تعذّر تحميل المستخدمين — '+authMsg(e);return}
    const rows=Object.entries(all).sort((a,b)=>(a[1].role===b[1].role?0:a[1].role==='admin'?-1:1));
    q('#us-list').innerHTML=`<table><tr><th>الاسم</th><th>المستخدم</th><th>الصلاحية</th><th></th></tr>${rows.map(([uid,r])=>`<tr class="${r.disabled?'off':''}"><td>${esc2(r.name||'')}</td><td dir="ltr">${esc2(r.username)}</td><td>${r.role==='admin'?'مدير':'موظف'}${r.disabled?' (موقوف)':''}</td><td>${uid===session.uid?'<small>أنت</small>':`<button data-uid="${uid}" data-act="${r.disabled?'on':'off'}">${r.disabled?'تفعيل':'إيقاف'}</button> <button data-uid="${uid}" data-act="role">${r.role==='admin'?'جعله موظفاً':'جعله مديراً'}</button>`}</td></tr>`).join('')}</table>`;
    q('#us-list').querySelectorAll('button[data-uid]').forEach(b=>b.onclick=async()=>{
      const uid=b.dataset.uid,r=all[uid],act=b.dataset.act;
      const msg=act==='off'?'إيقاف حساب '+(r.name||r.username)+'؟ سيفقد الدخول فوراً.':act==='on'?'إعادة تفعيل حساب '+(r.name||r.username)+'؟':'تغيير صلاحية '+(r.name||r.username)+' إلى '+(r.role==='admin'?'موظف':'مدير')+'؟';
      if(!confirm(msg))return;
      try{
        if(act==='role')await tmo(db._realRef('roles/'+uid+'/role').set(r.role==='admin'?'staff':'admin'),15000);
        else await tmo(db._realRef('roles/'+uid+'/disabled').set(act==='off'?true:null),15000);
        list();
      }catch(e){alert(authMsg(e))}
    });
  }
  list();
  q('#us-add').onclick=async()=>{
    const name=q('#us-name').value.trim(),user=q('#us-user').value.trim().toLowerCase(),pin=q('#us-pin').value.trim(),role=q('#us-role').value;
    if(!name)return err.textContent='أدخل الاسم';
    if(!userRe.test(user))return err.textContent='اسم المستخدم بالأحرف الإنجليزية أو الأرقام (حرفان على الأقل)';
    if(!pinRe.test(pin))return err.textContent='الرقم السري من 4 إلى 8 أرقام';
    const b=q('#us-add');b.disabled=true;err.textContent='جاري الإنشاء…';
    const sec=secondaryAuth();
    try{
      await sec.setPersistence(firebase.auth.Auth.Persistence.NONE);
      const cred=await tmo(sec.createUserWithEmailAndPassword(emailOf(user),passOf(pin)),20000);
      await tmo(db._realRef('roles/'+cred.user.uid).set({role,username:user,name,created:new Date().toISOString(),by:session.username}),15000);
      await sec.signOut();
      ['#us-name','#us-user','#us-pin'].forEach(s=>q(s).value='');err.textContent='';
      toast('✅ تم إنشاء حساب '+name+' — اسم المستخدم: '+user,4500);list();
    }catch(e){err.textContent=/email-already-in-use/.test(e.code)?'اسم المستخدم مستخدم من قبل — اختر اسماً آخر':authMsg(e);try{await sec.signOut()}catch(_){}}
    finally{b.disabled=false}
  };
}

/* ---------- boot ---------- */
if(!fbOK()){
  // بدون مكتبة Firebase: نسمح فقط بجلسة سابقة محفوظة على هذا الجهاز
  const cached=(()=>{try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch(_){return null}})();
  if(cached)start(cached);else gate('تعذّر تحميل نظام الدخول — تحقق من الإنترنت ثم حدّث الصفحة',true);
}else{
  gate(null,true);
  db.auth.onAuthStateChanged(user=>{
    if(bootstrapping||loggingIn)return;
    if(!user){if(started){location.reload();return}localStorage.removeItem(SESSION_KEY);if(!document.getElementById('rg-user'))gate();return}
    if(!started)verify(user,false).catch(e=>gate(authMsg(e)));
  });
}
})();
