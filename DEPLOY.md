# دليل النشر: Firebase + Vercel

مشروع Firebase: `jeekor-app` (الإعدادات العامة في `firebase-config.js`).
التطبيق صفحة ثابتة بلا خطوة بناء، ويحتاج فقط أن يُخدَّم عبر HTTPS أو `localhost` (وحدات ES لا تعمل من `file://`).

## 1) إعداد Firebase (مرة واحدة)

1. **Authentication** ← Sign-in method ← فعّل **Email/Password**.
2. **Firestore Database** ← أنشئ قاعدة بيانات بوضع **Production**.
3. **القواعد والفهرس** (اختر طريقة):
   - من الطرفية: `npm i -g firebase-tools` ثم `firebase login` ثم `firebase deploy --only firestore`.
   - أو يدوياً: الصق محتوى `firestore.rules` في Firestore ← Rules واضغط Publish، وأنشئ الفهرس المركّب: مجموعة `reports`، الحقل `userId` تصاعدي ثم `ts` تنازلي.
4. **أول مشرف** (يدوياً، لأن القواعد تمنع الإنشاء قبل وجود مشرف):
   - Authentication ← Users ← Add user: البريد وكلمة مرور قوية من اختيارك.
   - انسخ الـ **User UID** للحساب.
   - Firestore ← Start collection `users` ← Document ID = الـ UID، وأضف الحقول بالأنواع الصحيحة:

     | الحقل | النوع | القيمة |
     |---|---|---|
     | `name` | string | الاسم الكامل |
     | `email` | string | نفس البريد |
     | `role` | string | `supervisor` |
     | `active` | **boolean** | `true` |
     | `mustChange` | boolean | `false` |
     | `code` | string | (فارغ) |
5. **النطاقات المصرّح بها:** Authentication ← Settings ← Authorized domains ← أضف نطاق Vercel (مثل `xxxx.vercel.app`) وأي نطاق خاص.
6. **تقييد مفتاح الويب:** Google Cloud Console ← APIs & Services ← Credentials ← مفتاح المتصفح ← Website restrictions ← أضف نطاقاتك. (المفتاح عام بطبيعته، والحماية الفعلية من القواعد، لكن التقييد أفضل.)

## 2) النشر على Vercel

1. ارفع محتويات هذا المجلد إلى مستودع GitHub.
2. Vercel ← Add New Project ← اختر المستودع.
3. Framework Preset: **Other**، اترك Build Command وOutput Directory فارغين، ثم Deploy.

## 3) أول تشغيل

1. ادخل بحساب المشرف الأول.
2. **الإعدادات ← استيراد المنتجات والوكلاء** (93 منتجاً و29 وكيلاً).
3. **المستخدمون ← إنشاء حسابات من القائمة الأولية:** راجع البريد الحقيقي لكل شخص (لا يمكن تغييره لاحقاً)، ثم أنشئ. تظهر لك كلمات مرور مؤقتة عشوائية مرة واحدة، ويمكن تنزيلها CSV. يُطلب من كل مستخدم تغيير كلمته عند أول دخول.

## 4) اختبار القواعد قبل الإطلاق

Firestore ← Rules ← Rules Playground، جرّب على الأقل:

| الاختبار | المتوقع |
|---|---|
| قراءة `reports/x` بلا تسجيل دخول | مرفوض |
| مراقب يقرأ تقرير مراقب آخر | مرفوض |
| مراقب يعدّل تقريره وحالته `closed` | مرفوض |
| مراقب يكتب في `catalog/products` | مرفوض |
| مراقب يحرّر حقل `role` في `users/uid` | مرفوض |
| مشرف يقرأ أي تقرير ويكتب في `catalog/*` | مسموح |

## قيود معروفة (خطة Spark المجانية)

- **لا حذف نهائي لمستخدم**، بل **تعطيل** (يمنع الدخول والقراءة). حذف حساب Authentication نفسه يحتاج Cloud Functions (خطة Blaze) أو يتم يدوياً من لوحة Firebase.
- **إعادة كلمة المرور** تتم برابط يُرسل إلى بريد المستخدم، فيلزم أن يكون البريد حقيقياً. بدون بريد حقيقي يعيّن المشرف كلمة جديدة من لوحة Firebase.
- التطبيق لا يعمل دون اتصال بالإنترنت (لا تخزين محلي للكتابة).

## تجربة محلية

```
python3 -m http.server 8080   # ثم افتح http://localhost:8080
```
أضف `localhost` إلى Authorized domains (مضاف افتراضياً عادةً).
