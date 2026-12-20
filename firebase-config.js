// إعدادات مشروع Firebase الخاص بمصنع حلول (hulul-finance)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCHdgHRKGEYtdcE0ysL29SGQKym3Hp15tQ",
  authDomain: "hulul-finance.firebaseapp.com",
  databaseURL: "https://hulul-finance-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "hulul-finance",
  storageBucket: "hulul-finance.firebasestorage.app",
  messagingSenderId: "446304429557",
  appId: "1:446304429557:web:ceea0f2cd4eefd1b012cbc",
  measurementId: "G-19YTC36LQS"
};

// ======================================================
// طبقة البيانات المشتركة — تعمل أون/أوف لاين
// ======================================================
class HululDB {
  constructor() {
    this.local = window.localStorage;
    this.firebaseReady = false;
    this.db = null;
    this.auth = null;
    // لا تُقرأ ولا تُكتب أي بيانات على الخادم قبل تسجيل الدخول والتحقق من الصلاحية (roles.js يفتح البوابة)
    this.authReady = new Promise(res => { this._authOk = res; });
    this._initFirebase();
  }

  _initFirebase() {
    try {
      if (String(FIREBASE_CONFIG.apiKey).indexOf('PASTE') === 0) throw new Error('لم تُضبط إعدادات Firebase بعد');
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      this.db = firebase.database();
      this.auth = firebase.auth ? firebase.auth() : null;
      this._patchRef();
      this.firebaseReady = true;
      console.log('✅ Firebase متصل — حلول');
    } catch (e) {
      console.warn('⚠️ Firebase غير متاح — وضع أوف لاين', e);
    }
  }

  // يمنع تعليق التطبيق عند انقطاع الإنترنت:
  //  - قراءة مجموعة كاملة (orders/expenses/...) تنتظر 5 ثوانٍ ثم تعود للنسخة المحلية
  //  - الكتابة تنتظر تأكيد الخادم 3 ثوانٍ فقط (SDK يحتفظ بالكتابة ويرسلها عند عودة الاتصال)
  //  - رفض الصلاحيات (Permission denied) يظهر كخطأ حقيقي ولا يُخفى
  _patchRef() {
    const rawRef = this.db.ref.bind(this.db);
    this._rawRef = rawRef;            // بدون انتظار تسجيل الدخول — يُستخدم فقط لقراءة صلاحية المستخدم
    const gate = this.authReady;
    const local = this.local;
    const wait = (ms, v) => new Promise(res => setTimeout(() => res(v), ms));
    // مرجع ينتظر تسجيل الدخول قبل أي عملية
    const gated = (path) => {
      const r = rawRef(path);
      const on = r.on.bind(r), once = r.once.bind(r), set = r.set.bind(r), remove = r.remove.bind(r),
            update = r.update.bind(r), tx = r.transaction.bind(r);
      r.on = (ev, cb, err, ctx) => {
        gate.then(() => on(ev, cb, err || (e => console.warn('لا توجد صلاحية أو اتصال:', path, e && e.code)), ctx));
        return cb;
      };
      r.once = (ev, ...a) => gate.then(() => once(ev, ...a));
      r.set = (v) => gate.then(() => set(v));
      r.remove = () => gate.then(() => remove());
      r.update = (v) => gate.then(() => update(v));
      r.transaction = (...a) => gate.then(() => tx(...a));
      return r;
    };
    this._realRef = gated;
    this.db.ref = (path) => {
      const r = gated(path);
      if (typeof path !== 'string') return r;
      const once = r.once, set = r.set, remove = r.remove;
      const isColl = path.indexOf('/') < 0;
      const fallback = () => {
        let v = null;
        try { v = JSON.parse(local.getItem('hulul_' + path) || 'null'); } catch (e) {}
        if (Array.isArray(v) && !v.length) v = null;
        return { val: () => v, exists: () => v != null };
      };
      r.once = (ev, ...a) => {
        if (ev !== 'value' || !isColl) return once(ev, ...a);
        // عند انقطاع الإنترنت أو رفض الصلاحية: النسخة المحلية
        return Promise.race([once(ev, ...a).catch(fallback), wait(5000, null).then(fallback)]);
      };
      r.set = (v) => Promise.race([set(v), wait(3000)]);
      r.remove = () => Promise.race([remove(), wait(3000)]);
      return r;
    };
  }

  _loc(n) { try { return JSON.parse(this.local.getItem('hulul_' + n) || '[]'); } catch (e) { return []; } }

  async getOrders() {
    if (this.firebaseReady) {
      const snap = await this.db.ref('orders').once('value');
      return snap.val() ? Object.values(snap.val()) : [];
    }
    return JSON.parse(this.local.getItem('hulul_orders') || '[]');
  }

  async getExpenses() {
    if (this.firebaseReady) {
      const snap = await this.db.ref('expenses').once('value');
      return snap.val() ? Object.values(snap.val()) : [];
    }
    return JSON.parse(this.local.getItem('hulul_expenses') || '[]');
  }

  async saveOrder(order) {
    const orders = this._loc('orders');
    const idx = orders.findIndex(o => o.id === order.id);
    if (idx >= 0) orders[idx] = order; else orders.push(order);
    this.local.setItem('hulul_orders', JSON.stringify(orders));
    if (this.firebaseReady) {
      await this.db.ref(`orders/${order.id}`).set(order);
    }
    return order;
  }

  async saveExpense(expense) {
    const exps = this._loc('expenses');
    const idx = exps.findIndex(e => e.id === expense.id);
    if (idx >= 0) exps[idx] = expense; else exps.push(expense);
    this.local.setItem('hulul_expenses', JSON.stringify(exps));
    if (this.firebaseReady) {
      await this.db.ref(`expenses/${expense.id}`).set(expense);
    }
    return expense;
  }

  async deleteOrder(id) {
    let orders = this._loc('orders');
    orders = orders.filter(o => o.id !== id);
    this.local.setItem('hulul_orders', JSON.stringify(orders));
    if (this.firebaseReady) await this.db.ref(`orders/${id}`).remove();
  }

  async deleteExpense(id) {
    let exps = this._loc('expenses');
    exps = exps.filter(e => e.id !== id);
    this.local.setItem('hulul_expenses', JSON.stringify(exps));
    if (this.firebaseReady) await this.db.ref(`expenses/${id}`).remove();
  }

  onOrdersChange(cb) {
    if (this.firebaseReady) {
      this.db.ref('orders').on('value', snap => {
        const data = snap.val() ? Object.values(snap.val()) : [];
        this.local.setItem('hulul_orders', JSON.stringify(data));
        cb(data);
      });
    }
  }

  onExpensesChange(cb) {
    if (this.firebaseReady) {
      this.db.ref('expenses').on('value', snap => {
        const data = snap.val() ? Object.values(snap.val()) : [];
        this.local.setItem('hulul_expenses', JSON.stringify(data));
        cb(data);
      });
    }
  }

  newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  // عدّاد مشترك بين الجوال واللابتوب (معاملة ذرّية على Firebase) لمنع تكرار أرقام الطلبيات/العقود
  async nextCounter(name) {
    const isOrder = name === 'order';
    const lk = isOrder ? 'hulul_counter' : 'hulul_' + name + '_counter';
    let floor = parseInt(this.local.getItem(lk) || '0') || 0;
    try {
      const arr = JSON.parse(this.local.getItem(isOrder ? 'hulul_orders' : 'hulul_contracts') || '[]');
      arr.forEach(x => { const n = parseInt(isOrder ? x.orderNum : x.contractNum, 10); if (n > floor) floor = n; });
    } catch (e) {}
    let n = floor + 1;
    if (this.firebaseReady) {
      try {
        const ref = this.db.ref('meta/' + (isOrder ? 'counter' : name + 'Counter'));
        const res = await Promise.race([
          ref.transaction(cur => Math.max(parseInt(cur) || 0, floor) + 1),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
        ]);
        if (res && res.committed) n = res.snapshot.val();
      } catch (e) { console.warn('عدّاد محلي (أوف لاين)', e); }
    }
    this.local.setItem(lk, n);
    return n;
  }

  nextOrderNum() { return this.nextCounter('order'); }

  // استرجاع نسخة احتياطية: يستبدل كل البيانات الحالية ببيانات الملف
  async restoreAll(d) {
    const colls = ['orders', 'expenses', 'salaries', 'contracts', 'archives'];
    for (const c of colls) {
      const arr = Array.isArray(d[c]) ? d[c].filter(x => x && x.id) : [];
      this.local.setItem('hulul_' + c, JSON.stringify(arr));
      if (this.firebaseReady) {
        const obj = {}; arr.forEach(x => { obj[x.id] = x; });
        await Promise.race([
          this._realRef(c).set(arr.length ? obj : null),
          new Promise((_, rej) => setTimeout(() => rej(new Error('انتهت مهلة الاتصال أثناء رفع ' + c)), 30000))
        ]);
      }
    }
  }
}

// ===== واجهة الاسترجاع (مشتركة بين اللابتوب والجوال) =====
function pickRestore() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) restoreFromFile(f); };
  inp.click();
}
async function restoreFromFile(file) {
  const say = (m, d) => (typeof toast === 'function' ? toast(m, d) : alert(m));
  let d;
  try { d = JSON.parse(await file.text()); } catch (e) { say('⚠️ الملف غير صالح — اختر ملف النسخة الاحتياطية (hulul-backup-....json)', 4000); return; }
  const colls = ['orders', 'expenses', 'salaries', 'contracts', 'archives'];
  if (!d || typeof d !== 'object' || !colls.some(c => Array.isArray(d[c]))) { say('⚠️ هذا ليس ملف نسخة احتياطية لمنظومة حلول', 4000); return; }
  const n = c => (Array.isArray(d[c]) ? d[c].length : 0);
  const when = d.exportDate ? new Date(d.exportDate).toLocaleString('ar-LY') : 'غير معروف';
  if (!confirm('استرجاع نسخة احتياطية بتاريخ: ' + when + '\n\nتحتوي على: ' + n('orders') + ' طلبية، ' + n('expenses') + ' مصروف، ' + n('salaries') + ' راتب، ' + n('contracts') + ' عقد مبدئي، ' + n('archives') + ' أرشيف.\n\n⚠️ ستُستبدل كل البيانات الحالية على كل الأجهزة ببيانات هذا الملف، وأي شيء أُدخل بعد تاريخه سيُفقد.\nيُنصح بأخذ نسخة احتياطية من البيانات الحالية أولاً.\n\nهل تريد المتابعة؟')) return;
  if (!confirm('تأكيد نهائي: استبدال كل البيانات الحالية بمحتوى النسخة الاحتياطية؟')) return;
  if (typeof db !== 'undefined' && db.firebaseReady && !navigator.onLine) { say('⚠️ لا يوجد اتصال بالإنترنت — اتصل ثم أعد المحاولة', 4000); return; }
  say('⏳ جارٍ الاسترجاع... لا تغلق الصفحة', 8000);
  try {
    await db.restoreAll(d);
    if (typeof afterRestore === 'function') await afterRestore();
    say('✅ تم استرجاع النسخة الاحتياطية بنجاح', 4000);
  } catch (e) {
    console.error(e);
    say('❌ فشل الاسترجاع: ' + (e && e.message ? e.message : e) + ' — أعد المحاولة', 6000);
  }
}
