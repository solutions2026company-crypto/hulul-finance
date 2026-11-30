# إعداد منظومة «حلول للمطابخ والديكور» — GitHub Pages + Firebase

هذه نسخة مستقلة تماماً عن منظومة رُقي: قاعدة بيانات منفصلة، ومفاتيح تخزين محلي منفصلة (hulul_)، وكاش منفصل.

## 1. إنشاء مشروع Firebase جديد (مجاني)
1. ادخل إلى https://console.firebase.google.com
2. Add project → الاسم: hulul-finance → أوقف Google Analytics → Create project
3. Build → Realtime Database → Create Database → اختر الموقع → Start in test mode → Enable
4. ⚙️ Project settings → General → Your apps → أيقونة الويب (</>) → سجّل التطبيق
5. انسخ قيم firebaseConfig

> مهم: «test mode» تنتهي صلاحيته بعد 30 يوماً ويتوقف التطبيق عن المزامنة. قبل ذلك ادخل إلى Realtime Database → Rules وحدّث التاريخ أو القواعد.

## 2. ضع الإعدادات في ملف واحد فقط
افتح `firebase-config.js` واستبدل كل قيم `PASTE_...` بقيم مشروعك.
(إن تُركت كما هي يعمل التطبيق محلياً فقط بدون مزامنة بين الجوال واللابتوب.)

## 3. بيانات المحل في العقد المطبوع
في `print-order.html` السطران:
    const SHOP_PHONE='0916662866';
    const SHOP_ADDR='مصراتة — طريق النباك';

## 4. الرفع على GitHub Pages
1. أنشئ repository جديداً باسم: hulul-finance (لا تستخدم repository رُقي)
2. ارفع كل الملفات في الجذر
3. Settings → Pages → Branch: main → Save
4. الرابط: https://USERNAME.github.io/hulul-finance
   - اللابتوب: index.html — الجوال: mobile.html (يُطلب تثبيته كتطبيق)
