# حلول للمطابخ والديكور — النشر على GitHub Pages

## الرفع
1. خذ نسخة احتياطية من البيانات أولاً (التقارير ← 💾 نسخة احتياطية كاملة، والعقود المبدئية ← نسخة احتياطية كاملة).
2. ارفع **كل** ملفات هذا المجلد إلى جذر المستودع `hulul-finance` واستبدل الملفات القديمة:
   GitHub ← المستودع ← Add file ← Upload files ← اسحب كل الملفات ← Commit changes.
3. تأكد أن Settings ← Pages ← Branch: `main` / `(root)`.
4. بعد دقيقة أو دقيقتين افتح الرابط وحدّث الصفحة (أغلق التبويبات القديمة أولاً حتى يتحدث الكاش).
   - اللابتوب: `index.html` — الجوال: `mobile.html`

## الملفات المطلوبة (لا تحذف أياً منها)
`index.html`, `mobile.html`, `print-order.html`, `firebase-config.js`,
`materials.js`, `quotes.js`, `trial-v3.js`, `v8-review.js`, `customer-pdf.js`,
`sw.js`, `manifest.json`, `.nojekyll`, والشعارات والأيقونات (`logo.png`, `logo-mark.png`, `icon-*.png`, `favicon*`).

## المزامنة
- الطلبيات والمصروفات والرواتب والعقود والأرشيف ودليل المواد تُزامن بين الأجهزة عبر Firebase (`firebase-config.js`).
- المخزون والموردون وكشف حساب الموردين وعروض الأسعار التجريبية تُحفظ في متصفح الجهاز فقط.

## ملاحظات
- لا ترفع ملفات النسخ الاحتياطية (`hulul-backup-*.json`) إلى GitHub — فيها بيانات الزبائن.
- بيانات المحل في العقد المطبوع: `print-order.html` ← `SHOP_PHONE` و `SHOP_ADDR`.
