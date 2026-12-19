
(()=>{
const sel=document.getElementById('e-order');
const panel=document.createElement('div');panel.className='mat-panel';sel.parentElement.after(panel);
let busy=false;
const money=n=>typeof fmtD==='function'?fmtD(n):fmt(n);
const refresh=()=>{if(typeof refreshFin==='function')refreshFin();else{if(typeof renderOrders==='function')renderOrders('all');if(typeof renderHome==='function')renderHome();}};
function draw(){
 panel.replaceChildren();const o=orders.find(x=>x.id===sel.value);
 if(!o||o.closed)return;
 const lines=(o.workshopMaterials||o.plannedMaterials||[]).filter(l=>Number(l.qty)>0);
 if(!lines.length)return;
 const h=document.createElement('h3');h.textContent='مراجعة مواد أمر الورشة — التكلفة الفعلية';panel.append(h);
 const note=document.createElement('p');note.textContent='أدخل الكمية المشتراة مباشرة فقط، دون القطع المصروفة من المخزون أو المسجلة سابقاً. السعر الفعلي مطلوب.';panel.append(note);
 const rows=[];const sum=document.createElement('p');
 const recalc=()=>sum.textContent='إجمالي المراجعة: '+money(rows.reduce((a,r)=>a+(Number(r.q.value)||0)*(Number(r.p.value)||0),0));
 lines.forEach((l,i)=>{
 const key=String(l.id||l.materialId||l.code||i);
 const old=(o.costs||[]).find(c=>c.workshopReviewKey===key);
 const issued=(o.costs||[]).filter(c=>!c.workshopReviewKey&&((l.materialId&&c.materialId===l.materialId)||(l.code&&c.code===l.code)||c.name===l.name)).reduce((a,c)=>a+(Number(c.qty)||0),0);
 const row=document.createElement('div');row.className='mat-grid';
 const label=document.createElement('span');label.textContent=l.name+' — '+(l.unit||'')+' | الورشة: '+l.qty+' | مسجل سابقاً: '+issued;
 const q=document.createElement('input');q.type='number';q.min='0';q.step='any';q.value=old?old.qty:Math.max(0,l.qty-issued);q.title='الكمية الفعلية';
 const p=document.createElement('input');p.type='number';p.min='0';p.step='any';p.placeholder='سعر الشراء الفعلي';p.value=old?old.rate:'';
 q.oninput=p.oninput=recalc;row.append(label,q,p);panel.append(row);rows.push({l,key,q,p});
 });
 panel.append(sum);recalc();
 const b=document.createElement('button');b.className='btn';b.textContent='اعتماد وترحيل تكلفة المواد الفعلية';panel.append(b);
 b.onclick=async()=>{
 if(busy)return;const current=orders.find(x=>x.id===o.id);if(!current||current.closed)return alert('الطلبية غير مفتوحة');
 if(rows.some(r=>r.q.value===''||!Number.isFinite(+r.q.value)||+r.q.value<0||(+r.q.value>0&&(r.p.value===''||!Number.isFinite(+r.p.value)||+r.p.value<0))))return alert('راجع الكميات والأسعار');
 if(!confirm('اعتماد هذه المراجعة؟ سيتم استبدال تكاليف المراجعة السابقة فقط، مع حفظ المصروفات والصرف من المخزون.'))return;
 busy=true;b.disabled=true;
 try{const costs=(current.costs||[]).filter(c=>!c.workshopReviewKey);
 for(const r of rows){if(+r.q.value>0)costs.push({id:db.newId(),workshopReviewKey:r.key,materialId:r.l.materialId||r.l.id||r.l.code||r.key,code:r.l.code||'',name:r.l.name,unit:r.l.unit||'قطعة',qty:+r.q.value,rate:+r.p.value,cat:'مواد خام',amount:Math.round(+r.q.value*+r.p.value*1000)/1000});}
 const updated={...current,costs};await db.saveOrder(updated);upsertLocal(orders,updated);refresh();draw();toast('تم ترحيل التكلفة الفعلية');
 }catch(e){alert(e.message);}finally{busy=false;b.disabled=false;}
 };
}
sel.addEventListener('change',draw);document.getElementById('e-code').addEventListener('input',draw);
const oldGo=window.goTo;window.goTo=function(...a){const r=oldGo.apply(this,a);if(a[0]==='expenses'||a[0]==='exp')draw();return r;};
if(typeof window.openAddExp==='function'){const oldAdd=window.openAddExp;window.openAddExp=function(...a){const r=oldAdd.apply(this,a);draw();return r;};}
draw();
})();
