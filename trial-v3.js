
window.materialGroup=m=>{const n=m.name||'';if(/لوح|خشب/.test(n))return 'الألواح والأخشاب';if(/شريط/.test(n))return 'شرائط الحواف';if(/سكة|كمبس|مفصل/.test(n))return 'المفصلات والسكك';return m.cat&&m.cat!=='مواد خام'?m.cat:'الإكسسوارات ومواد التصنيع';};
window.attachContract=o=>{const c=window.pendingContract;if(!c)return;o.contractId=c.id;o.contractDate=c.date;o.plannedMaterials=(c.items||[]).filter(l=>l.qty>0).map(l=>({...l,rate:l.price,unit:l.unit||'قطعة',code:l.code||''}));o.estimate={materials:JSON.parse(JSON.stringify(o.plannedMaterials)),labor:Number(c.labor)||0,transport:Number(c.transport)||0,cost:o.plannedMaterials.reduce((a,l)=>a+Math.max(0,l.qty*l.rate-(l.disc||0)),0)+(Number(c.labor)||0)+(Number(c.transport)||0)};};
(()=>{const isMobile=!!document.getElementById('es-cost-list');const pg=document.getElementById('pg-contracts');const bar=document.createElement('div');bar.style.padding='10px';if(isMobile)bar.style.display='none';bar.innerHTML='<button class="btn" id="v3backup">نسخة احتياطية كاملة</button> <button class="btn" id="v3restore">استرجاع نسخة</button> <button class="btn" id="v3stock">المخزون — شراء وصرف</button>';pg.prepend(bar);const main=document.getElementById('pg-orders');if(main&&!isMobile){const shortcut=document.createElement('button');shortcut.className='btn';shortcut.textContent='المخزون — شراء وصرف';shortcut.onclick=()=>document.getElementById('v3stock').click();main.prepend(shortcut);}
const prefix='hulul_';
document.getElementById('v3backup').onclick=()=>{const data={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(prefix))data[k]=localStorage.getItem(k);}dl(JSON.stringify({version:3,data},null,2),'hulul-v3-backup.json','application/json');};
document.getElementById('v3restore').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{const x=JSON.parse((await input.files[0].text()).replace(/^\uFEFF/,''));if(x.version!==3||!x.data||Object.entries(x.data).some(([k,v])=>!k.startsWith(prefix)||typeof v!=='string'))throw Error('صيغة غير صالحة');if(!confirm('استبدال البيانات المحلية بالنسخة؟ احفظ نسخة حالية أولاً.'))return;for(const [k,v] of Object.entries(x.data))localStorage.setItem(k,v);location.reload();}catch(e){alert(e.message);}};input.click();};
for(const id of ['e-cat','ee-cat']){const el=document.getElementById(id);if(el)for(const n of ['كهرباء','إنترنت','مواد تنظيف','إيجار','صيانة'])el.add(new Option(n,n));}
const shortcut=document.createElement('button');shortcut.className='btn';shortcut.textContent='شراء مخزون مستقل';shortcut.onclick=()=>document.getElementById('v3stock').click();if(!isMobile)document.getElementById('e-cat').parentElement.before(shortcut);
const vendorKey=prefix+'vendors1';
const vendors=JSON.parse(localStorage.getItem(vendorKey)||'null')||['التواصل للأخشاب','الرايس للإكسسوارات','المبدع للزجاج','الجودة للزجاج','نعيم للتنجيد','بريق الماس للزجاج','إشبيليا لمعدات الورش'].map((name,i)=>({id:'v'+i,name,phone:''}));
const vendorName=x=>vendors.find(v=>v.id===x.vendorId)?.name||x.supplier||'مورد غير مسجل';
function fillV(sel,id){sel.replaceChildren(new Option('اختر المورد',''));vendors.forEach(v=>sel.add(new Option(v.name,v.id)));sel.value=id||''}
function manage(sel,draw){
 const panel=document.createElement('dialog');panel.dir='rtl';panel.style.cssText='width:440px;max-width:90vw;border:0;border-radius:16px;padding:22px';
 panel.innerHTML='<h3>الموردون والورش الخارجية</h3><select></select><p>اسم المورد أو الورشة</p><input maxlength="100"><p>رقم الهاتف (اختياري)</p><input type="tel"><p></p><button class="btn">حفظ</button> <button class="btn">إغلاق</button>';
 document.body.append(panel);const s=panel.querySelector('select'),[name,phone]=panel.querySelectorAll('input'),[save,close]=panel.querySelectorAll('button');
 fillV(s,sel?.value);s.options[0].text='＋ إضافة مورد أو ورشة';
 s.onchange=()=>{const v=vendors.find(v=>v.id===s.value);name.value=v?.name||'';phone.value=v?.phone||''};s.onchange();
 save.onclick=()=>{const n=name.value.trim();if(!n||vendors.some(v=>v.name===n&&v.id!==s.value))return alert('أدخل اسماً غير مكرر');
 const v={id:s.value||crypto.randomUUID(),name:n,phone:phone.value.trim()};if(s.value)Object.assign(vendors.find(a=>a.id===s.value),v);else vendors.push(v);
 localStorage.setItem(vendorKey,JSON.stringify(vendors));if(sel){fillV(sel,v.id);draw()}panel.close()};
 close.onclick=()=>panel.close();panel.onclose=()=>panel.remove();panel.showModal()
}
const vm=document.createElement('button');vm.type='button';vm.className='btn';vm.textContent='الموردون والورش الخارجية';vm.onclick=()=>manage();if(!isMobile)shortcut.after(vm);
window.addEventListener('hulul-kv',e=>{if(e.detail===vendorKey){try{const v=JSON.parse(localStorage.getItem(vendorKey)||'[]');if(Array.isArray(v))vendors.splice(0,vendors.length,...v);}catch(_){}}});
function statement(id,stock,entries){
 const rows=stock.filter(b=>b.vendorId===id).map(b=>({date:b.date?.slice(0,10),kind:'شراء مخزون',note:(db._loc('materials').find(m=>m.id===b.materialId)?.name||'مادة')+' • '+b.boxes+' × '+b.cost,value:Math.round(b.boxes*b.cost*1000)})).concat(entries.filter(e=>e.vendorId===id)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 let opening=0,bought=0,paid=0;
 for(const r of rows){if(r.kind.startsWith('افتتاحي'))opening+=r.value;else if(r.kind==='دفعة')paid-=r.value;else bought+=r.value}
 return {rows,opening,bought,paid,balance:opening+bought-paid}
}
const ledgerKey=prefix+'supplierLedger', getEntries=()=>JSON.parse(localStorage.getItem(ledgerKey)||'[]');
const launch=document.createElement('button');launch.className='btn';launch.textContent='كشف حساب الموردين';launch.style.marginBottom='12px';{const pe=document.getElementById('pg-expenses');if(pe)pe.prepend(launch);}
const SHOP={name:'شركة حلول للمطابخ والديكور',phone:'0916662866',addr:'مصراتة — طريق النباك'};
const lmoney=n=>(n/1000).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:3});
const lesc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayISO=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
// كشف مورد لفترة: رصيد سابق + حركات الفترة برصيد متراكم
function periodStatement(id,from,to){
 const {rows}=statement(id,read(),getEntries());
 let prev=0;const list=[];
 for(const r of rows){const dt=String(r.date||'');if(from&&dt<from){prev+=r.value;continue}if(to&&dt>to)continue;list.push(r)}
 let bal=prev,debit=0,credit=0;
 const out=list.map(r=>{bal+=r.value;if(r.value>0)debit+=r.value;else credit+=-r.value;return {...r,bal}});
 return {prev,rows:out,debit,credit,balance:bal};
}
const balWord=b=>b>0?'باقي علينا للمورد':b<0?'رصيد لنا عند المورد':'الحساب متوازن';
function printPage(title,body){
 const w=window.open('','_blank');if(!w)return alert('اسمح بفتح النوافذ المنبثقة للطباعة');
 const logo=new URL('logo.png',location.href).href;
 w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${lesc(title)}</title><style>
 @page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#1a1a1a;font-size:13px;margin:0}
 .hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #A8131B;padding-bottom:10px;margin-bottom:14px}
 .hd img{height:80px}.co{font-size:11px;color:#555;line-height:1.8;text-align:left}
 h1{font-size:20px;text-align:center;margin:6px 0 14px;color:#1B332E}
 .meta{width:100%;border-collapse:collapse;margin-bottom:14px}.meta td{border:1px solid #ddd6c4;padding:6px 10px}.meta .k{background:#faf8f0;font-weight:700;color:#666;width:140px}
 table.t{width:100%;border-collapse:collapse}table.t th{background:#1B332E;color:#fff;padding:7px 8px;font-size:12px}table.t td{border-bottom:1px solid #eee;padding:6px 8px;font-size:12px;text-align:center}
 table.t td.n{text-align:right}table.t tr:nth-child(even) td{background:#faf8f0}tr.sum td{background:#f0ebe0!important;font-weight:700}tr.prev td{background:#eef4f8!important;font-style:italic}
 .bal{margin:16px 0;padding:12px 16px;border-radius:8px;background:#A8131B;color:#fff;font-size:16px;font-weight:700;display:flex;justify-content:space-between}
 .sig{display:flex;justify-content:space-between;margin-top:40px;font-size:12px;color:#555}.sig div{width:40%;border-top:1px solid #999;padding-top:6px;text-align:center}
 .ft{margin-top:24px;border-top:2px solid #A8131B;padding-top:6px;font-size:10px;color:#888;display:flex;justify-content:space-between}
 .no-print{text-align:center;margin:0 0 12px}@media print{.no-print{display:none}}
 </style></head><body><div class="no-print"><button onclick="print()" style="padding:8px 16px;background:#A8131B;color:#fff;border:0;border-radius:6px;font-size:14px">🖨️ طباعة / حفظ PDF</button></div>
 <div class="hd"><img src="${logo}" alt="حلول"><div class="co"><b>${SHOP.name}</b><br>📞 ${SHOP.phone}<br>📍 ${SHOP.addr}</div></div>${body}
 <div class="ft"><span>${SHOP.name}</span><span>طُبع: ${new Date().toLocaleString('ar-LY')}</span></div></body></html>`);
 w.document.close();w.onload=()=>setTimeout(()=>w.print(),300);
}
function printVendorStatement(id,from,to){
 const v=vendors.find(x=>x.id===id);if(!v)return;const s=periodStatement(id,from,to);
 const period=(from||'البداية')+' ← '+(to||todayISO());
 const rows=(from?`<tr class="prev"><td>${lesc(from)}</td><td>رصيد سابق</td><td class="n">رصيد ما قبل الفترة</td><td></td><td></td><td>${lmoney(s.prev)}</td></tr>`:'')+
  s.rows.map(r=>`<tr><td>${lesc(r.date||'')}</td><td>${lesc(r.kind)}</td><td class="n">${lesc(r.note||'')}</td><td>${r.value>0?lmoney(r.value):''}</td><td>${r.value<0?lmoney(-r.value):''}</td><td>${lmoney(r.bal)}</td></tr>`).join('')+
  `<tr class="sum"><td colspan="3">مجموع حركات الفترة</td><td>${lmoney(s.debit)}</td><td>${lmoney(s.credit)}</td><td>${lmoney(s.balance)}</td></tr>`;
 printPage('كشف حساب '+v.name,`<h1>كشف حساب مورد</h1>
 <table class="meta"><tr><td class="k">المورد</td><td>${lesc(v.name)}</td><td class="k">الهاتف</td><td>${lesc(v.phone||'—')}</td></tr>
 <tr><td class="k">الفترة</td><td>${lesc(period)}</td><td class="k">عدد الحركات</td><td>${s.rows.length}</td></tr></table>
 <table class="t"><thead><tr><th>التاريخ</th><th>الحركة</th><th>البيان</th><th>علينا (مشتريات/فواتير)</th><th>لنا (دفعات)</th><th>الرصيد</th></tr></thead><tbody>${s.rows.length||from?rows:'<tr><td colspan="6">لا توجد حركات في هذه الفترة</td></tr>'}</tbody></table>
 <div class="bal"><span>${balWord(s.balance)}</span><span>${lmoney(Math.abs(s.balance))} د.ل</span></div>
 <div class="sig"><div>توقيع المحاسب</div><div>توقيع المورد / الاستلام</div></div>`);
}
function printAllVendors(to){
 const list=vendors.map(v=>{const s=periodStatement(v.id,'',to);return {v,debit:s.debit,credit:s.credit,bal:s.balance,n:s.rows.length}}).filter(x=>x.n);
 let td=0,tc=0,tb=0;
 const rows=list.map((x,i)=>{td+=x.debit;tc+=x.credit;tb+=x.bal;return `<tr><td>${i+1}</td><td class="n">${lesc(x.v.name)}</td><td>${lesc(x.v.phone||'')}</td><td>${lmoney(x.debit)}</td><td>${lmoney(x.credit)}</td><td>${lmoney(Math.abs(x.bal))}</td><td>${x.bal>0?'علينا':x.bal<0?'لنا':'متوازن'}</td></tr>`}).join('');
 printPage('ملخص أرصدة الموردين',`<h1>ملخص أرصدة الموردين</h1>
 <table class="meta"><tr><td class="k">حتى تاريخ</td><td>${lesc(to||todayISO())}</td><td class="k">عدد الموردين</td><td>${list.length}</td></tr></table>
 <table class="t"><thead><tr><th>#</th><th>المورد</th><th>الهاتف</th><th>إجمالي علينا</th><th>إجمالي المدفوع/لنا</th><th>الرصيد</th><th>الحالة</th></tr></thead>
 <tbody>${rows||'<tr><td colspan="7">لا توجد حركات للموردين</td></tr>'}<tr class="sum"><td colspan="3">الإجمالي</td><td>${lmoney(td)}</td><td>${lmoney(tc)}</td><td>${lmoney(Math.abs(tb))}</td><td>${tb>0?'علينا':tb<0?'لنا':'—'}</td></tr></tbody></table>
 <div class="bal"><span>صافي المستحق للموردين</span><span>${lmoney(tb)} د.ل</span></div>`);
}
function csvVendorStatement(id,from,to){
 const v=vendors.find(x=>x.id===id);if(!v)return;const s=periodStatement(id,from,to);
 const c=x=>{x=String(x==null?'':x);return /[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};
 const lines=[['المورد',v.name],['الفترة',(from||'البداية')+' - '+(to||todayISO())],[],['التاريخ','الحركة','البيان','علينا','لنا','الرصيد']];
 if(from)lines.push([from,'رصيد سابق','',' ','',s.prev/1000]);
 s.rows.forEach(r=>lines.push([r.date,r.kind,r.note,r.value>0?r.value/1000:'',r.value<0?-r.value/1000:'',r.bal/1000]));
 lines.push(['','المجموع','',s.debit/1000,s.credit/1000,s.balance/1000]);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(l=>l.map(c).join(',')).join('\n')],{type:'text/csv'}));a.download='كشف-مورد-'+v.name.replace(/[^\p{L}\p{N}]+/gu,'-')+'.csv';document.body.append(a);a.click();a.remove();
}
window.printVendorStatement=printVendorStatement;window.printAllVendors=printAllVendors;
launch.onclick=()=>{
 const d=document.createElement('dialog');d.dir='rtl';d.style.cssText='margin:auto;width:min(900px,94vw);max-height:90vh;overflow:auto;padding:22px;border:0;border-radius:16px;color:#193449;font:15px/1.8 Tahoma;background:#f8fafc';
 d.innerHTML='<button style="float:left" class="btn" id="end">إغلاق</button><h2>كشف حساب المورد</h2>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="who" style="flex:1;min-width:180px"></select><button class="btn" type="button" id="lall">🖨️ ملخص أرصدة كل الموردين</button></div>'+
 '<div id="body" hidden><div id="tot" style="background:#164555;color:white;padding:16px;margin:12px 0;border-radius:10px"></div>'+
 '<div id="lrange" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:#fff;border:1px solid #d8e1e6;border-radius:10px;padding:10px;margin-bottom:10px"><b>سحب كشف:</b><label>من <input type="date" id="lfrom"></label><label>إلى <input type="date" id="lto"></label><button class="btn" type="button" id="lprint" style="background:#A8131B;color:#fff;border-color:#A8131B">🖨️ طباعة الكشف / PDF</button><button class="btn" type="button" id="lcsv">⬇ Excel</button></div>'+
 '<p>كل الفترات بالدينار الليبي. مشتريات المخزون المرتبطة بالمورد تظهر تلقائياً. سجّل الدفعات حتى للمشتريات النقدية.</p><form style="display:flex;gap:8px;flex-wrap:wrap"><select aria-label="نوع الحركة" id="kind"><option>دفعة</option><option>فاتورة خارجية</option><option>افتتاحي علينا</option><option>افتتاحي لنا</option></select><input required type="date" aria-label="التاريخ"><input required type="number" min="0.001" step="0.001" max="999999999" placeholder="المبلغ"><input placeholder="البيان أو رقم الفاتورة" maxlength="150"><button class="btn">تسجيل</button></form><small>الفاتورة اليدوية تخص حساب المورد فقط. لا تُعد إدخال مشتريات المخزون. الرصيد الافتتاحي يخص ما سبق الحركات المسجلة.</small><div style="overflow-x:auto"><table style="width:100%;margin-top:14px"><thead><tr><th>التاريخ</th><th>الحركة</th><th>البيان</th><th>علينا</th><th>لنا</th><th>الرصيد</th><th></th></tr></thead><tbody></tbody></table></div></div>';
 const q=s=>d.querySelector(s),who=q('#who'),kind=q('#kind'),[date,amount,note]=d.querySelectorAll('form input'),money=lmoney;
 fillV(who);date.value=todayISO();q('#lto').value=todayISO();
 const range=()=>{const f=q('#lfrom').value,t=q('#lto').value;if(f&&t&&f>t){alert('تاريخ البداية بعد تاريخ النهاية');return null}return [f,t]};
 q('#lprint').onclick=()=>{const r=range();if(r)printVendorStatement(who.value,...r)};
 q('#lcsv').onclick=()=>{const r=range();if(r)csvVendorStatement(who.value,...r)};
 q('#lall').onclick=()=>printAllVendors(q('#lto').value||todayISO());
 function render(){
 q('#body').hidden=!who.value;if(!who.value)return;
 const stock=read(),{rows,opening,bought,paid,balance}=statement(who.value,stock,getEntries());
 q('#tot').textContent='افتتاحي '+money(opening)+'  |  المشتريات والفواتير '+money(bought)+'  |  المدفوع '+money(paid)+'  |  '+(balance>0?'باقي علينا ':balance<0?'رصيد لنا ':'متوازن ')+money(Math.abs(balance))+' د.ل'+(stock.some(x=>!x.vendorId)?' • توجد مشتريات قديمة غير مرتبطة مستبعدة من الحساب':'');
 const t=q('tbody');t.replaceChildren();let bal=0;
 for(const r of rows){bal+=r.value;const tr=t.insertRow();for(const v of [r.date,r.kind,r.note,r.value>0?money(r.value):'—',r.value<0?money(-r.value):'—',money(bal)])tr.insertCell().textContent=v;
 const c=tr.insertCell();if(r.key){const del=document.createElement('button');del.textContent='حذف';del.onclick=()=>{if(confirm('حذف حركة '+r.kind+' بقيمة '+money(Math.abs(r.value))+'؟')){localStorage.setItem(ledgerKey,JSON.stringify(getEntries().filter(x=>x.key!==r.key)));render()}};c.append(del)}}
 }
 who.onchange=()=>{amount.value=note.value='';kind.selectedIndex=0;render()};
 q('form').onsubmit=e=>{e.preventDefault();const a=getEntries();if(!who.value)return;
 if(kind.value.startsWith('افتتاحي')&&a.some(r=>r.vendorId===who.value&&r.kind.startsWith('افتتاحي')))return alert('الرصيد الافتتاحي مسجّل بالفعل');
 a.push({key:crypto.randomUUID(),vendorId:who.value,date:date.value,kind:kind.value,note:note.value,value:Math.round(+amount.value*1000)*(['دفعة','افتتاحي لنا'].includes(kind.value)?-1:1)});localStorage.setItem(ledgerKey,JSON.stringify(a));amount.value=note.value='';render()};
 q('#end').onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal()
};

window.openStock=()=>document.getElementById('v3stock').click();window.openVendors=()=>manage();window.openLedger=()=>launch.onclick();
const stockKey=prefix+'stock_v3';const read=()=>JSON.parse(localStorage.getItem(stockKey)||'[]');const write=a=>localStorage.setItem(stockKey,JSON.stringify(a));
document.getElementById('v3stock').onclick=()=>{const d=document.createElement('dialog');d.dir='rtl';d.style.cssText='max-width:90vw;width:650px;padding:20px';d.innerHTML='<h2>المخزون — شراء بالصندوق وصرف بالقطعة</h2><p>المشتريات لا تُسجل كمصروف عام. الصرف يضيف تكلفة فعلية للطلبية.</p><select id="stmat"></select><div id="stbal"></div><label>الطلبية المراد الصرف لها</label><select id="storder"></select><label>كمية الصرف بالوحدة</label><input id="stqty" type="number" min="1" step="1" value="1"><hr><label>مورد الشراء</label><select id="vendorPick"></select> <button id="vendorEdit">إضافة أو تعديل مورد</button><br><button id="stbuy">شراء صندوق</button> <button id="stout">صرف لطلبية</button> <button id="stclose">إغلاق</button>';document.body.append(d);const pick=d.querySelector('#stmat');db._loc('materials').forEach(m=>pick.add(new Option(m.name,m.id)));const orderPick=d.querySelector('#storder');orderPick.add(new Option('اختر الطلبية',''));orders.filter(o=>!o.closed).forEach(o=>orderPick.add(new Option('#'+o.orderNum+' — '+(o.name||''),o.id)));const draw=()=>{const a=read().filter(x=>x.materialId===pick.value);d.querySelector('#stbal').textContent='المادة: '+(pick.selectedOptions[0]?.textContent||'—')+' | الرصيد: '+a.reduce((s,x)=>s+x.qty,0)+(a.reduce((s,x)=>s+x.qty,0)<=5?' — تنبيه: رصيد منخفض':'')+' | '+a.map(x=>vendorName(x)+': '+x.qty+' × '+x.rate.toFixed(3)).join('؛ ');};const vs=d.querySelector('#vendorPick');fillV(vs);d.querySelector('#vendorEdit').onclick=()=>manage(vs,draw);pick.onchange=()=>{vs.value='';draw()};draw();d.querySelector('#stclose').onclick=()=>{d.close();d.remove();};d.querySelector('#stbuy').onclick=()=>{if(!pick.value)return;const vendorId=vs.value;if(!vendorId)return alert('اختر مورد الشراء');const supplier=vs.selectedOptions[0].text;const boxes=Number(prompt('عدد الصناديق'));const units=Number(prompt('عدد الوحدات في الصندوق'));const cost=Number(prompt('سعر الصندوق الواحد'));if(!Number.isInteger(boxes)||!Number.isInteger(units)||!(boxes>0&&units>0&&cost>0))return alert('بيانات غير صحيحة');const qty=boxes*units;const a=read();a.push({materialId:pick.value,qty,rate:cost/units,vendorId,supplier,boxes,units,cost,date:new Date().toISOString()});write(a);draw();};d.querySelector('#stout').onclick=async()=>{const m=db._loc('materials').find(x=>x.id===pick.value);if(!m)return;const o=orders.find(x=>String(x.id)===orderPick.value&&!x.closed);if(!o)return alert('طلبية مفتوحة غير موجودة');const qty=Number(d.querySelector('#stqty').value);const a=read();if(!Number.isInteger(qty)||!(qty>0)||a.filter(x=>x.materialId===m.id).reduce((s,x)=>s+x.qty,0)<qty)return alert('الكمية غير متاحة');if(!confirm('صرف '+qty+' '+m.unit+' من '+m.name+' للطلبية #'+o.orderNum+'؟'))return;let left=qty,cost=0;for(const b of a){if(b.materialId!==m.id||left<=0)continue;const n=Math.min(left,b.qty);b.qty-=n;left-=n;cost+=n*b.rate;}const next={...o,costs:[...(o.costs||[]),{id:Date.now(),stockIssue:true,materialId:m.id,code:m.code,name:m.name,unit:m.unit,qty,rate:cost/qty,amount:cost,cat:'مواد خام'}]};const btn=d.querySelector('#stout');btn.disabled=true;try{await db.saveOrder(next);upsertLocal(orders,next);write(a);draw();if(typeof refreshFin==='function')refreshFin();else{if(typeof renderOrders==='function')renderOrders('all');if(typeof renderHome==='function')renderHome();}alert('تم صرف '+qty+' '+m.unit+' من '+m.name+' للطلبية #'+o.orderNum);}catch(e){alert('تعذر تأكيد الصرف: '+e.message);}finally{btn.disabled=false;}};d.showModal();};
})();

(()=>{const target=document.getElementById('citem-list');if(!target||window.pickContractMaterials)return;const b=document.createElement('button');b.className='btn';b.textContent='اختيار المواد من الدليل';target.before(b);b.onclick=()=>{const d=document.createElement('dialog');d.dir='rtl';d.style.cssText='width:min(720px,90vw);max-height:85vh;overflow:auto';const h=document.createElement('h3');h.textContent='بنود المنتجات — حدد الكميات والأسعار';d.append(h);const rows=[];for(const m of db._loc('materials')){const old=tempContractItems.find(x=>x.materialId===m.id);const r=document.createElement('div');r.className='mat-grid';const label=document.createElement('span');label.textContent=m.name+' — '+m.unit;const q=document.createElement('input'),p=document.createElement('input');for(const i of [q,p]){i.type='number';i.min=0;i.step='any';}q.value=old?.qty||0;p.value=old?.price??m.price;q.placeholder='الكمية';p.placeholder='السعر';r.append(label,q,p);d.append(r);rows.push({m,q,p,old});}const save=document.createElement('button');save.textContent='اعتماد المواد';save.onclick=()=>{if(rows.some(({q,p})=>!Number.isFinite(+q.value)||+q.value<0||!Number.isFinite(+p.value)||+p.value<0))return alert('قيم غير صحيحة');tempContractItems=[...tempContractItems.filter(x=>!rows.some(r=>r.m.id===x.materialId)),...rows.filter(r=>+r.q.value>0).map(({m,q,p,old},i)=>({id:old?.id||Date.now()+i,materialId:m.id,name:m.name,code:m.code,unit:m.unit,qty:+q.value,price:+p.value,disc:old?.disc||0}))];renderContractItemsList();calcContractTotals();d.close();d.remove();};const cancel=document.createElement('button');cancel.textContent='إلغاء';cancel.onclick=()=>{d.close();d.remove();};d.append(save,cancel);document.body.append(d);d.showModal();};})();
