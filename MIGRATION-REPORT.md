# تقرير الاعتماد على خدمات Claude وخطة التحويل إلى Firebase

أرقام الأسطر أدناه تخص `index.html` الحالي (1063 سطراً).

## 1. ملخص

التطبيق يعتمد على خدمتين فقط من منصة Claude، يستدعيهما مرة واحدة عند التشغيل (السطران 1056 و1057):

```js
S.db = await window.claude.use('db');        // قاعدة البيانات
S.dl = await window.claude.use('downloads'); // حفظ الملفات للمستخدم
```

كل ما عدا ذلك JavaScript عادية تعمل في أي متصفح.

## 2. `claude.use('db')` — قاعدة البيانات

### 2.1 نموذج البيانات

| المسار | المحتوى |
|---|---|
| `catalog/users` | وثيقة واحدة فيها مصفوفة `items`: `{id, name, email, role, code, passHash, mustChange}` |
| `catalog/products` | وثيقة واحدة: `items: [{id, name, shelf}]` |
| `catalog/agents` | وثيقة واحدة: `items: [{id, name}]` |
| `catalog/settings` | وثيقة واحدة: `{tempMax}` |
| `reports/{id}` | وثيقة لكل تقرير تحميل (انظر 2.3) |

### 2.2 مواضع الاستخدام

| السطر | الدالة | الاستدعاء | ما يقابله في Firebase |
|---|---|---|---|
| 421 | `writeDoc(path,data)` | `S.db.doc(path).set(data)` | `setDoc(doc(db,path),data)` |
| 428 | `subCatalog()` | `S.db.doc('catalog/'+name).onSnapshot(ok,err)` لأربع وثائق | `onSnapshot(doc(db,'catalog',name),...)` |
| 447-451 | `subscribeReports()` | `S.db.collection('reports')` مع الاستعلامات في 2.4 | `query(collection(db,'reports'),where(...),orderBy(...),limit(...))` ثم `onSnapshot` |
| 693 | زر حذف تقرير (مشرف) | `S.db.doc('reports/'+id).delete()` | `deleteDoc(doc(db,'reports',id))` |
| 512, 967, 971 | حفظ المستخدمين وكلمات المرور | `saveCat('users',[...])` ← `writeDoc` | يُستبدل بالكامل بـ Firebase Authentication (انظر 4) |
| (عدة مواضع) | `saveCat('products'/'agents'/'users'/'settings')` | `writeDoc('catalog/'+name,{items})` | `setDoc` أو تقسيم الكتالوج إلى وثيقة لكل عنصر |

كل الكتابة تمر عبر الدالة `writeDoc` (سطر 421) وهي تسلسل الكتابات على كل وثيقة، والقراءة كلها عبر `onSnapshot`. لذلك يكفي استبدال هذه النقاط الثلاث (421 و428 و447-451) و693 لتحويل طبقة البيانات.

### 2.3 شكل وثيقة التقرير `reports/{id}`

```
id, status ('open'|'closed'), ts (رقم، ميلي ثانية), dayKey ('YYYY-MM-DD'),
closedAt, updatedAt, userId, userName, agent,
destType ('local'|'export'), place (محافظة أو دولة خليجية),
tempBefore, truck, tempAfter, clean, gps ('نعم'|'لا'), truckType,
lines: [{pid, name, shelf, cartons, prod ('YYYY-MM-DD')}],
packing, notes
```

### 2.4 الاستعلامات المستخدمة

| الدور | الاستعلام |
|---|---|
| المشرف | `where('ts','>=',من)` + `where('ts','<',إلى)` + `orderBy('ts','desc')` + `limit(1000)` |
| المراقب | `where('userId','==',id)` + `orderBy('ts','desc')` + `limit(200)` |

ملاحظات لـ Firestore:
- استعلام المشرف على حقل واحد (`ts`) فلا يحتاج فهرساً مركباً.
- استعلام المراقب يحتاج **فهرساً مركباً** على `userId` (تصاعدي) و`ts` (تنازلي). Firebase يعرض رابط إنشائه عند أول تشغيل.
- التطبيق يخزّن التواريخ والأوقات كأرقام (`ts`) فلا تحتاج تحويل أنواع.

### 2.5 صلاحيات تعتمد عليها المنصة حالياً (تتحول إلى Security Rules)

داخل Claude تضمن المنصة أن من لا يملك صلاحية "Contributor" لا يكتب. خارج Claude يجب كتابتها بقواعد Firestore:

| العملية | من يسمح له |
|---|---|
| قراءة `catalog/products` و`catalog/agents` و`catalog/settings` | أي مستخدم مسجَّل |
| كتابة `catalog/*` | المشرفون فقط (ملاحظة: الإضافة السريعة لوكيل جديد من استمارة المراقب، سطر `combo(...allowCustom)`، تكتب في `catalog/agents`؛ إما تُسمح للمراقب بقاعدة محدودة أو تُحوَّل إلى طلب للمشرف) |
| إنشاء `reports/{id}` | المراقب، بشرط `userId == auth.uid` و`status == 'open'` |
| تعديل تقرير | المراقب إذا كان تقريره `open` وملكه؛ المشرف دائماً |
| قراءة التقارير | المراقب تقاريره، والمشرف الكل |
| حذف تقرير | المشرف فقط |
| `catalog/users` | قراءة: المستخدم يقرأ حسابه، والمشرف الكل. كتابة: المشرف فقط |

الدور (`role`) يُقرأ من claim في Firebase Auth أو من وثيقة المستخدم داخل القواعد.

## 3. `claude.use('downloads')` — تنزيل الملفات

| السطر | الاستدعاء | الاستخدام |
|---|---|---|
| 1057 | `S.dl = await claude.use('downloads')` | الحصول على الخدمة |
| 981-984 | `saveFile(name,data)` ← `S.dl.save({filename:name,data})` | تنزيل ملف الـ PDF والـ Excel |

الدالة `saveFile` هي النقطة الوحيدة لتنزيل الملفات، تستقبل `Blob` (Excel بصيغة `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` وPDF من jsPDF). في المتصفح العادي تُستبدل بإنشاء `URL.createObjectURL(blob)` ورابط `<a download>` والنقر عليه برمجياً، ثم `revokeObjectURL`. لا يتغير شيء في توليد الملفات نفسها.

## 4. أجزاء أخرى مرتبطة (ليست `claude.use` لكنها تتأثر)

| السطر | الجزء | المطلوب |
|---|---|---|
| 425, 486, 511, 967, 971 | `hashPw` وحقل `passHash` ومقارنة كلمة المرور في المتصفح | يُستبدل بـ `signInWithEmailAndPassword`. يُحذف `passHash` من البيانات كلياً. تغيير كلمة المرور بـ `updatePassword`، وإعادة التعيين من المشرف بإرسال رابط إعادة تعيين أو عبر Admin SDK/Cloud Function |
| 436, 492, 499 | `localStorage('jk_uid')` للبقاء مسجَّلاً | يُستبدل بـ `onAuthStateChanged` (Firebase يحفظ الجلسة) |
| `users` (صفحة المستخدمين) | إضافة مستخدم وتعيين كلمة مؤقتة من المشرف | إنشاء حساب يحتاج Admin SDK، أي Cloud Function صغيرة، لأن عميل المتصفح لا يستطيع إنشاء حساب لشخص آخر دون تسجيل الخروج |
| حقل `mustChange` | فرض تغيير كلمة المرور عند أول دخول | يُحفظ كـ claim أو في وثيقة المستخدم |
| 1056-1060 | فرع "لا توجد قاعدة بيانات" | يبقى كما هو كحالة فشل الاتصال |

## 5. ما لا يحتاج إلى تغيير

- الواجهة بالكامل (HTML/CSS)، التصميم المتجاوب، الوضع الداكن.
- منطق الاستمارة والتحقق وحساب تاريخ الانتهاء وحفظ التقرير التلقائي.
- التحليلات والمخططات (Chart.js) وتوليد Excel (SheetJS) وPDF (html2canvas وjsPDF).
- المكتبات الأربع من cdnjs (نسخ ثابتة) وخط Google Fonts تعمل على أي استضافة.
- رمز النموذج `JQD/15/F/01` وتواريخه.

## 6. خطوات التحويل المقترحة

1. إنشاء مشروع Firebase وتفعيل Authentication (بريد/كلمة مرور) وFirestore.
2. إضافة سكربت Firebase (وحدة ES) إلى `index.html` وكتابة كائن صغير `db` بنفس واجهة `doc/collection/where/orderBy/limit/onSnapshot/set/delete` يلف دوال Firestore، فيبقى بقية الكود كما هو.
3. استبدال `saveFile` بتنزيل `Blob` العادي.
4. استبدال تسجيل الدخول بـ Firebase Auth وحذف `hashPw` و`passHash`.
5. نقل `data/seed/*.json` إلى Firestore (سكربت استيراد لمرة واحدة بـ Admin SDK) وإنشاء حسابات المستخدمين الـ16 من `users.json`.
6. كتابة قواعد الأمان (القسم 2.5) واختبارها.
7. النشر على Vercel أو Netlify كموقع ثابت (لا حاجة لخطوة بناء)، مع إضافة نطاق Firebase إلى النطاقات المصرّح بها في Authentication.
8. اختبار على جوال حقيقي، وتجربة PDF وExcel.

## 7. بيانات الاختبار

لا توجد تقارير محفوظة حالياً. البيانات الموجودة هي الكتالوج فقط (المنتجات والوكلاء والمستخدمون والإعدادات) وهي في `data/seed/`. حسابات المستخدمين في الملف بلا كلمات مرور أو بصماتها، وتُنشأ كلمات المرور في Firebase Authentication مباشرة.
