/* مزامنة بيانات المخزون والموردين وكشف الحساب وعروض الأسعار بين الجوال واللابتوب عبر Firebase.
   هذه البيانات تُحفظ في localStorage؛ هذا الملف يرفع كل تغيير إلى Firebase (kv/...) ويستقبل تغييرات الأجهزة الأخرى. */
(()=>{
if(typeof db==='undefined'||!db.firebaseReady||!db._realRef)return;
const KEYS=['hulul_stock_v3','hulul_vendors1','hulul_supplierLedger','hulul_quotes'];
const ls=window.localStorage,orig=Storage.prototype.setItem;
const path=k=>'kv/'+k.replace(/^hulul_/,'');
let applying=false;
const push=(k,v)=>db._realRef(path(k)).set({v:String(v),t:Date.now()}).catch(e=>console.warn('مزامنة '+k,e));
Storage.prototype.setItem=function(k,v){
  orig.call(this,k,v);
  if(!applying&&this===ls&&KEYS.includes(k))push(k,v);
};
KEYS.forEach(k=>{
  let first=true;
  db._realRef(path(k)).on('value',snap=>{
    const r=snap.val();
    if(first){first=false;if(!r){const loc=ls.getItem(k);if(loc!=null)push(k,loc);return;}}
    if(!r||typeof r.v!=='string'||r.v===ls.getItem(k))return;
    const old=ls.getItem(k);
    // احتفاظ بنسخة من البيانات المحلية قبل أول استبدال، احتياطاً
    if(old!=null&&ls.getItem(k+'__presync')==null)orig.call(ls,k+'__presync',old);
    applying=true;try{orig.call(ls,k,r.v);}finally{applying=false;}
    window.dispatchEvent(new CustomEvent('hulul-kv',{detail:k}));
  },e=>console.warn('تعذر مزامنة '+k,e));
});
})();
