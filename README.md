# متابعة تحميل جيكور (Jekor Loading Tracker)

تطبيق ويب لمتابعة تحميل المنتج النهائي من برادات الشركة إلى الوكلاء.
رمز النموذج: `JQD/15/F/01` · Issue Date: 15/08/2024 · Effective Date: 18/09/2024

## محتويات المشروع

| المسار | الوصف |
|---|---|
| `index.html` | التطبيق: الواجهة والأنماط والمنطق |
| `firebase-adapter.js` | طبقة Firestore وAuthentication (وحدة ES، بلا بناء) |
| `firebase-config.js` | إعدادات مشروع Firebase العامة |
| `firestore.rules` | قواعد الأمان (المشرف والمراقب) |
| `firestore.indexes.json` و`firebase.json` و`.firebaserc` | الفهارس وإعداد النشر عبر Firebase CLI |
| `vercel.json` | ترويسات أمان للاستضافة على Vercel |
| `logo.png` | شعار الشركة |
| `data/seed/` | المنتجات والوكلاء والمستخدمون (بلا كلمات مرور) والإعدادات الأولية |
| `DEPLOY.md` | **ابدأ من هنا:** خطوات إعداد Firebase والنشر على Vercel |
| `docs/MIGRATION-REPORT.md` | تقرير التحويل من منصة Claude (مرجع) |

لا توجد خطوة بناء ولا حزم npm. المكتبات الأربع (Chart.js وSheetJS وhtml2canvas وjsPDF) من cdnjs، وSDK لـ Firebase من gstatic.

## لا أسرار في هذا المشروع

- لا مفاتيح API ولا كلمات مرور ولا بصمات كلمات مرور.
- كلمات المرور تُحفظ في Firebase Authentication فقط. المشرف ينشئ الحسابات من التطبيق وتظهر له كلمات مؤقتة عشوائية مرة واحدة.
- إعدادات الويب في `firebase-config.js` عامة بطبيعتها وتُحمى بالقواعد.
