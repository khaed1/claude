# AegisVault — بحث تسويق المنافسين وخطة التسويق

**التاريخ:** 2026-11-28 (تحديث ببيانات AppMonkey في نفس اليوم) · **الحالة:** مسودة للمراجعة من مالك المنتج · **النطاق:** iOS فقط (Phase 1)

النسخة المرئية منشورة كـ Artifact (الرابط في `README.md` داخل هذا المجلد). هذا الملف هو النسخة النصية الكاملة.

## طريقة القراءة

كل ادعاء عن منافس يحمل وسمًا ومصدرًا:

- **[مُلاحَظ]**: رأيته مباشرة في مصدر عام بتاريخ 2026-11-28.
- **[تقديري]**: رقم محسوب، والطريقة مذكورة بجانبه.
- **[غير معروف]**: لم أجد بيانات عامة أو لم يُسمح بالوصول الآلي. لا تخمين.
- **[تقديري (AppMonkey model)]**: رقم من نموذج AppMonkey (إيرادات وتنزيلات شهرية، المتجر الأمريكي، iOS) بتاريخ 2026-11-28. يُعرض دائمًا كنطاق low–high مع القيمة الوسطى، وليس رقمًا من الناشر. المصدر الخام في `data/appmonkey/` والسجل في `data/appmonkey_ledger.md`.

**مصادر متكررة** (للاختصار في الجداول):

- صفحة المتجر الأمريكي لكل تطبيق: `https://apps.apple.com/us/app/id<APP_ID>` (لقطة البيانات: `data/appstore_snapshot_2026-11-28.json`).
- Google Ads Transparency Center: `https://adstransparency.google.com/advertiser/<ID>?region=anywhere`.
- الـ sitemap لكل موقع: `https://<domain>/sitemap.xml`.

**ما لم أفحصه آليًا ولماذا:**

- **Meta Ad Library:** ملف `facebook.com/robots.txt` يمنع كل الزواحف (`User-agent: * / Disallow: /`)، فلم أصل إليها آليًا. **[غير معروف]** لكل المنافسين. يُنصح بفحص يدوي من المتصفح: `https://www.facebook.com/ads/library/?q=keepsafe` (ونفس الشيء لبقية الأسماء).
- **TikTok Creative Center / Top Ads:** واجهة تعتمد على JavaScript وتسجيل الدخول للتفاصيل. **[غير معروف]**. فحص يدوي: `https://ads.tiktok.com/business/creativecenter/inspiration/topads/`.
- **Apple Search Ads:** لا توجد مكتبة إعلانات عامة. **[غير معروف]**. يمكن الاستدلال يدويًا بالبحث عن "photo vault" على iPhone في المتجر الأمريكي وتسجيل التطبيق الذي يظهر في خانة الإعلان، على عدة أيام.
- **Sensor Tower / data.ai / Similarweb / Semrush / Ahrefs:** البيانات المجانية تتطلب حسابًا أو تُعرض بـ JavaScript. **[غير معروف]**: لا أرقام تنزيلات أو إيرادات أو زيارات أو backlinks في هذا التقرير. **تحديث:** التنزيلات والإيرادات صارت متاحة عبر AppMonkey **[تقديري (AppMonkey model)]** (القسمان 0 و2.1). الزيارات والـ backlinks ما زالت **[غير معروف]**.
- لم أستخدم أي token خاص بـ Apple ولا أي API غير موثق.
- **تحديث 2026-11-28:** بيانات Meta Ad Library والإيرادات والتنزيلات وحجم السوق جاءت الآن عبر AppMonkey فقط (لا scraping لـ facebook.com). Meta بقي **[غير معروف]** لأن AppMonkey لم يفحص هذه التطبيقات بعد، والفحص الحي مستنفد لهذا الشهر (التفاصيل في القسم 0).

---

## 0. ما الذي تغيّر مع بيانات AppMonkey

استخدمت 63 استعلامًا من سقف 120 (منها 4 ضائعة، انظر السجل). كل الأرقام أدناه **[تقديري (AppMonkey model)]** للمتجر الأمريكي بتاريخ 2026-11-28، بصيغة low / **mid** / high شهريًا.

1. **حجم السوق صار معروفًا تقريبًا.** مجال "photo vault" فيه 121 تطبيقًا، وإجمالي الإيرادات الوسطى نحو **8.8 مليون$ شهريًا**، والتطبيق الوسيط يربح نحو 220$ فقط. مجموع المنافسين التسعة: 3.3 / **8.1** / 20.2 مليون$ شهريًا. (كان [غير معروف].)
2. **السوق شديد التركّز.** Private Photo Vault وحده 2.6 / **6.4** / 16 مليون$ شهريًا، أي نحو 73% من إجمالي المجال. مع Keepsafe (0.53 / **1.3** / 3.3 مليون$) يصل الاثنان إلى نحو 90%. بعدهما فجوة كبيرة: الطبقة الوسطى (نحو 10 تطبيقات) تربح بين 28 ألفًا و150 ألف$ شهريًا لكل تطبيق.
3. **موقع "الخصوصية أولًا وبلا احتجاز" اليوم niche صغير جدًا، وليس حصة سوقية.** التطبيقات الجديدة التي تبيع رسالتنا تقريبًا تربح أقل من 3 آلاف$ شهريًا مجتمعة: Vaultaire 0.96 / **2.4** / 6 آلاف$، Obscura 140 / **360** / 900$، Inner Gallery 31 / **77** / 190$، LocalOne Vault صفر. لكن الطلب على "privacy" موجود: الرائد نفسه (PPV) يقول "100% Private" و"Offline by default". الفرق أن الرسالة وحدها لا تبيع؛ القناة والثقة والحجم هي ما يصنع الإيرادات.
4. **المنافسون الذين فاتونا:** App Lock · Secret Photo Vault (61K / **150K** / 380K$، اشتراك أسبوعي 4.99$) وCalculator Lock من ZipoApps (37K / **92K** / 230K$) يربحان أكثر من Privault وKYMS. أضفتهما إلى القائمة. (القسم 2.)
5. **Meta Ad Library بقي [غير معروف].** `app_ads` أعاد "لم يُفحص بعد" للتسعة كلهم، و`check_ads_now` رُفض لأن الحصة الشهرية المشتركة للفحص الحي مستنفدة، و`ad_pressure` لا يتتبع PPV ولا Keepsafe. `browse_ads` (فئتا Photo & Video وUtilities، والبحث بكلمة "vault") لم يُظهر أي إعلان لتطبيق vault. هذا **لا يعني** أنهم لا يعلنون. القرار: Meta وTikTok يبقيان مؤجلين للشهر 4، والميزانية بلا تغيير. (القسم 13.)
6. **ASO:** `analyze_keywords` يقيس تكرار الكلمات وكثافتها في النص فقط، ولا يقيس صعوبة البحث. أكبر ملاحظة منه: الاسم الحالي "AegisVault: Photo & File Vault" لا يحتوي العبارة "photo vault" متصلة. الاسم الجديد المقترح: **`AegisVault: Photo Vault, Files`** والعنوان الفرعي **`Private photos, never lost`**. (القسم 11.)
7. **التسعير:** أكبر تطبيقين يبيعان اشتراكًا سنويًا بين 23.99$ و35.99$ وخيارًا دائمًا بين 35.99$ و39.99$. أعرض أربعة خيارات لـ PD-18 بدل قرار. (القسم 13.1.)
8. **تحذير مباشر من الجيران:** Obscura يكتب في لقطة الشاشة الثالثة "Keep one as a decoy to open under pressure"، وInner Gallery يبيع "Panic PIN" بـ 9.99$. أي أن أقرب المنافسين لرسالتنا يسوّقون بالضبط ما يمنعه PD-26. (القسم 18.)

**حدود هذه البيانات:** AppMonkey يبدأ تاريخه في أغسطس 2026، فلا مقارنة سنوية. الأرقام لنفس التطبيق تختلف أحيانًا بين `get_app` و`analyze_niche` في اليوم نفسه (مثلًا Privault ‏41K مقابل 160K، وHide it Pro ‏84K مقابل 20K). أستخدم `get_app` لكل تطبيق و`analyze_niche` للإجماليات فقط. قفزة PPV وKeepsafe في منتصف سبتمبر 2026 تظهر في الأسبوع نفسه للاثنين، والأرجح أنها تغيير في النموذج لا نمو حقيقي.

---

# الجزء الأول: بحث تسويق المنافسين

## 1. الخلاصة في سبع نقاط

1. **السوق كله يبيع نفس الرسالة:** lock / hide / secret / decoy / catch intruders / military-grade. سبعة من تسعة تطبيقات فحصتها تبدأ لقطات الشاشة بكلمة "Lock" أو "Hide". **[مُلاحَظ]** (لقطات الشاشة في صفحات المتجر).
2. **زاوية "صورك تبقى لك" لم تعد فارغة تمامًا.** Vaultaire يضع في آخر لقطة شاشة "A NEW PHONE. Same memories." وPrivate Photo Vault أضاف في 2026 أدلة عن نقل الصور لهاتف جديد والنسخ الاحتياطي. لكن لا أحد يقدمها **مجانًا وكوعد مكتوب** (PD-18): Hide it Pro يبيع "Password Reset" بـ 4.99$، وPrivate Photo Vault يقول إن النسخة المجانية لا تنسخ احتياطيًا، وVaultaire يحد الخطة المجانية بـ 100 صورة و10 فيديوهات. **[مُلاحَظ]**
3. **التتبع هو القاعدة.** ستة من تسعة تحمل ملصق الخصوصية "Data Used to Track You". فقط Safe Lock يحمل "Data Not Collected". **[مُلاحَظ]**
4. **اللاعبون القدامى ضعفاء في المحتوى، والجديد عدواني جدًا.** مدونة Keepsafe متوقفة منذ فبراير 2019. Hide it Pro وKYMS وMaple Labs بلا محتوى تقريبًا. Vaultaire (أُطلق 2026) يملك نحو 7,667 رابطًا في الـ sitemap، منها نحو 147 دليلًا إنجليزيًا و33 صفحة مقارنة باسم منافسين، مترجمة لنحو 30 لغة. **[مُلاحَظ + تقديري]**
5. **الإعلانات المدفوعة المرئية محدودة.** Keepsafe هو المعلن الواضح الوحيد على Google (~200 إعلان، معظمها فيديو، آخر ظهور 27 نوفمبر 2026). Private Photo Vault لديه 3 إعلانات فقط آخرها ديسمبر 2025. **[مُلاحَظ]** Meta ما زال **[غير معروف]** بعد فحص AppMonkey: لا إعلانات مسجلة لأي منهم، والفحص الحي مستنفد هذا الشهر (القسم 5.2).
6. **بعض الإعلانات ولقطات الشاشة جنسية الإيحاء أو تستهدف "المتطفلين".** إعلانات Keepsafe تتضمن صورًا بإيحاء جنسي ورسالة "يمنع الأشخاص غير المرغوب فيهم من التلصص على أشيائك". لقطات Safe Lock وPrivault تستخدم صور بيكيني وعارضات. هذا هو "الحي" الذي يجب ألا نُصنَّف فيه. **[مُلاحَظ]**
7. **لا دليل عام على رعاية صناع محتوى** لأي منافس. الاستثناء: إعلان فيديو عمودي لـ Keepsafe بأسلوب UGC (صانع محتوى يتحدث للكاميرا). **[مُلاحَظ للإعلان / غير معروف للرعايات]**

## 2. المنافسون المشمولون

البيانات من صفحات المتجر الأمريكي في 2026-11-28 **[مُلاحَظ]**. نسبة المراجعات السلبية من عينتنا السابقة (1,429 مراجعة) وليست من Apple.

| التطبيق | App ID | المطوّر | التقييمات (US) | المتوسط | الفئة | نسبة السلبي في عينتنا |
|---|---|---|---|---|---|---|
| Private Photo Vault - Pic Safe | 417571834 | Legendary Software Labs | 1,020,728 | 4.8 | Photo & Video | 15% |
| Secret Photo Vault: Keepsafe | 510873505 | KeepSafe Software | 387,023 | 4.7 | Photo & Video | 62% |
| Privault - Private Photo Vault | 1186436980 | Binspir Technologies | 76,560 | 4.7 | **Shopping** | 22% |
| SPV - Secret Photo Vault | 1449239240 | Maple Labs | 70,255 | 4.6 | Utilities | 47% |
| Secret Photo Album - SA | 1174964304 | BP Mobile | 38,917 | 4.6 | Photo & Video | 49% |
| Safe Lock - Hidden Photo Vault | 1195429570 | Katerina Akhlebinina | 25,018 | 4.8 | Photo & Video | 25% |
| Hide Photos Video - Hide it Pro | 523488488 | Anuj Tenani | 24,841 | 4.7 | Photo & Video | 51% |
| Secret photos - KYMS | 471303390 | IdeaSolutions | 17,321 | 4.7 | Photo & Video | 41% |
| Photo Vault - Vaultaire | 6758529311 | Wraxle LLC | 72 | 4.7 | Photo & Video | — (عينة صغيرة) |

### 2.1 الإيرادات والتنزيلات (جديد)

**[تقديري (AppMonkey model)]**، المتجر الأمريكي، شهريًا، 2026-11-28، من `get_app`. الاتجاه من `revenue_trend` (أسبوعي، أغسطس–نوفمبر 2026).

| التطبيق | الإيرادات الشهرية low / **mid** / high | التنزيلات الشهرية low / **mid** / high | الاتجاه | ملاحظة |
|---|---|---|---|---|
| Private Photo Vault | 2.6M / **6.4M** / 16M $ | 1.3M / **3.2M** / 8.0M | ثابت منذ 19 سبتمبر (قفزة من 4.4M، على الأرجح تغيير نموذج) | ~73% من المجال |
| Keepsafe | 530K / **1.3M** / 3.3M $ | 340K / **840K** / 2.1M | ثابت منذ 19 سبتمبر (نفس القفزة) | |
| Safe Lock | 34K / **85K** / 210K $ | 17K / **42K** / 100K | — | AppMonkey أعاد الاسم بالكورية (واجهة متجر أخرى) |
| Hide it Pro | 34K / **84K** / 210K $ | 16K / **41K** / 100K | — | `analyze_niche` يعطيه 20K وسطيًا و50,449 تقييمًا: أقل الأرقام يقينًا |
| SPV | 27K / **67K** / 170K $ | 17K / **44K** / 110K | هابط (−33%)، ثقة منخفضة | |
| Secret Photo Album SA | 27K / **67K** / 170K $ | 13K / **34K** / 84K | — | 0.2% فقط من محفظة BP Mobile |
| Privault | 16K / **41K** / 100K $ | 18K / **45K** / 110K | هابط (−40%)، ثقة منخفضة | `analyze_niche` يعطيه 160K |
| KYMS | 11K / **28K** / 69K $ | 5.5K / **14K** / 34K | — | |
| Vaultaire | 960 / **2.4K** / 6K $ | 1.1K / **2.7K** / 6.8K | صاعد بسرعة من 230$ في سبتمبر، ثقة منخفضة | انظر التناقض أدناه |
| **المجموع (9)** | **3.3M / 8.1M / 20.2M $** | | | |

**تناقض مع ما هو [مُلاحَظ]:** Vaultaire يكتب "4.7 / 50K downloads" في أول لقطة شاشة **[مُلاحَظ]**، بينما نموذج AppMonkey يقدّر 1.1K–6.8K تنزيل شهريًا في المتجر الأمريكي منذ سبتمبر **[تقديري (AppMonkey model)]**. الرقمان لا يقيسان الشيء نفسه بالضرورة: رقم Vaultaire قد يشمل كل الدول ومنذ الإطلاق في مارس 2026، ورقم AppMonkey للمتجر الأمريكي فقط. لا أستطيع التحقق من أيهما، فأبقي الاثنين.

### 2.2 منافسون مهمون فاتتنا (جديد)

القاعدة: أضيف أي تطبيق vault إيراداته الوسطى أعلى من أصغر منافس راسخ في قائمتنا (KYMS، 28K$). Vaultaire أصغر، لكنه في القائمة لأنه الأقرب لرسالتنا لا لحجمه. المصدر: `analyze_niche` ثم `get_app` للتحقق **[تقديري (AppMonkey model)]**.

| التطبيق | App ID | المطوّر | الإيرادات low / **mid** / high | التسعير | الزاوية (من لقطات الشاشة) |
|---|---|---|---|---|---|
| App Lock · Secret Photo Vault | 1335877157 | TALENT ACQUISITIONS PTY LTD | 61K / **150K** / 380K $ (get_app) | 4.99$/أسبوع، 24.99$/سنة | "Hide Photos, Videos, Passwords & Contacts"، "Cloud Backup" مع صور بيكيني. 719 تقييمًا فقط، 4.12★ |
| Calculator Lock - Secure Vault | 6446200267 | ZipoApps | 37K / **92K** / 230K $ (get_app) | لا IAP ظاهرة | آلة حاسبة مموهة. كان في عينة المراجعات (Calculator Lock by Zipo) |
| Vault - Hide photos & videos | 513852898 | NQ Mobile | 14K / **34K** / 86K $ (niche) | — | hide |
| PV - Secret Photo Album (秘密の写真保存) | 867586326 | Haibin Jiao | 13K / **32K** / 81K $ (niche) | — | كان في عينة المراجعات |
| Secret Safe Lock Vault Manager | 936358951 | RETOUCH AI | 13K / **31K** / 78K $ (niche) | — | فئة Business |

**لم أضفها:** Unlock وCalculator# (`get_app` أعطاهما 3.9K و8.5K رغم أن `analyze_niche` قال 37K و54K)؛ Phone Cleaner - Photo Vault (97K في niche، لكنه منظف ذاكرة بـ 31 تقييمًا في فئة Reference)؛ SV PRO (24K–26K، شقيق PPV من Legendary).

**الدرس:** App Lock يربح أكثر من Privault بـ 719 تقييمًا فقط عبر اشتراك أسبوعي وصور جنسية الإيحاء. هذا نموذج يربح، ونرفضه عمدًا (PD-26، P-PR-07).

**منافسون آخرون ظهروا:**

- **Calculator₊ (Impala Studios، 1.7 مليون تقييم):** ظهر في القائمة الخام، لكن صفحته الحالية آلة حاسبة عادية بعنوان فرعي "Basic, Scientific, Plus Calc"، فاستبعدته. **[مُلاحَظ]** https://apps.apple.com/us/app/id398129933
- **تطبيقات جديدة بموقع "خصوصية/بلا اشتراك":** Obscura (شراء لمرة واحدة، 50 صورة مجانًا)، Inner Gallery، LocalOne Vault (0.99$، "no ads, no tracking")، Encamera (مفتوح المصدر). صغيرة اليوم لكنها تنافس على نفس رسالتنا. **[مُلاحَظ]** https://apps.apple.com/us/app/id6759755376 · https://apps.apple.com/us/app/inner-gallery/id6759598232 · https://apps.apple.com/app/id6748964835
  - **تحديث AppMonkey (2026-11-28):** Obscura (أُطلق 8 مارس 2026، 32 تقييمًا): 140 / **360** / 900$ شهريًا. IAP: ‏6.99$/شهر، 29.99$/سنة، 39.99$ دائم. هذا يضيف للملاحظة السابقة ("شراء لمرة واحدة") أن هناك اشتراكًا أيضًا بجانب الخيار الدائم. لقطاته: "Encrypted. Secure. Yours." و"Built on Zero Knowledge. We see nothing." و"Open-Source Encryption… Anyone can check it."، ثم "Keep one as a decoy to open under pressure". Inner Gallery (أُطلق 25 فبراير 2026، 8 تقييمات): 31 / **77** / 190$. IAP مجزأة: Disguise Icons ‏4.99$، Panic PIN ‏9.99$، Cloud Sync ‏14.99$، Pro Bundle ‏34.99$، Lifetime ‏99.99$. لقطاته: "Hide your private photos. Encrypted. Locked. Only yours."، "No one else can open it."، Spaces. LocalOne Vault (تقييمان): 0 / **0** / 0$، ولقطاته صور TestFlight خام بلا عناوين، لكن "Export All Photos" ظاهرة. **[تقديري (AppMonkey model)]** للأرقام، **[مُلاحَظ]** للقطات (`data/appmonkey/get_app_screenshots_first3.md`).
- **Ente Photos (مجاور، سحابة مشفرة E2EE):** ليس vault محليًا لكنه أفضل مثال على تسويق "الخصوصية الصادقة": مفتوح المصدر، تدقيق من ثلاث جهات، تغطية TechCrunch (أبريل 2025)، إطلاق Product Hunt (يونيو 2025). **[مُلاحَظ]** https://techcrunch.com/2025/04/01/ente-wants-to-take-on-google-photos-with-its-privacy-first-photo-storage-service · https://www.producthunt.com/products/ente-photos/launches · https://github.com/ente-io/ente

### 2.3 حجم السوق والتركّز (جديد)

من `analyze_niche` في 2026-11-28 **[تقديري (AppMonkey model)]**، المتجر الأمريكي:

| الكلمات | عدد التطبيقات | إجمالي الإيرادات الوسطى/شهر | الأكبر | الوسيط | التشبع | تطبيقات بلا تحديث 6 أشهر | كلها مجانية التحميل؟ |
|---|---|---|---|---|---|---|---|
| photo vault | 121 | **8.85M$** | 6.5M$ (PPV) | 220$ | عالٍ | 43% | نعم (100%) |
| private photo vault | 42 | **6.83M$** | 6.5M$ (PPV) | 92$ | عالٍ | 34% | نعم |
| hide photos | 77 | **0.62M$** | 160K$ (Privault) | 340$ | عالٍ | 51% | نعم |

**السياق:** كل فئة Photo & Video المتتبعة في AppMonkey نحو 667 مليون$ شهريًا، وتغيرت −0.2% في آخر 30 يومًا؛ وUtilities نحو 205 ملايين$ (−1.35%). أي أن مجال الخزائن نحو 1.3% من فئته، وفي فئة راكدة. لا تطبيق vault في قائمة أكبر 50 تطبيقًا نموًا خلال 30 يومًا (`revenue_movers`)، ولا بطاقة خصوصية في Early Bird لفئة Photo & Video. **[تقديري (AppMonkey model)]**

**ماذا يعني هذا لموقعنا (الخصوصية أولًا، بلا جدار دفع على الوصول الأساسي):**

- **niche وليس حصة سوقية، اليوم.** كل من يبيع "privacy-first" صراحة (Vaultaire وObscura وInner Gallery وLocalOne) يربح أقل من 3 آلاف$ شهريًا مجتمعًا. لا دليل بعد على أن الرسالة وحدها تجذب الدفع.
- **لكن المال في المجال يذهب لمن يبيع الثقة والحجم.** PPV يتصدر بـ "100% Private" و"Offline by default"، لا بـ "decoy" أو "intruder". هذا أقرب إلى رسالتنا من رسائل الطبقة الوسطى.
- **الطبقة الوسطى (28K–150K$ شهريًا لكل تطبيق) هي الهدف الواقعي للسنة الأولى**، وليس منافسة PPV. نحو 10 تطبيقات فيها، كثير منها قديم وغير محدّث (43% من المجال بلا تحديث منذ 6 أشهر). هذا ليس توقعًا لإيراداتنا، بل وصف لما وصلت إليه تطبيقات موجودة.
- **"hide photos" سوق أصغر بكثير** (0.62M$) من "photo vault" (8.85M$) و"private photo vault" (6.83M$). هذا يدعم تجنب لغة "hide" في الواجهة الظاهرة دون خسارة كبيرة.

## 3. المواقع الإلكترونية

| التطبيق | الموقع | التموضع والرسالة | التسعير على الموقع | إشارات الثقة | الـ CTA |
|---|---|---|---|---|---|
| Private Photo Vault | privatephotovault.com | "Lock your photos & videos"، "100% Private - Our team cannot see your photos"، "No account required. Offline by default." **[مُلاحَظ]** | لا أسعار؛ Cloud Vault موصوف بـ "Optional · Premium" **[مُلاحَظ]** | "Over 1,000,000 5-star reviews"، "15+ years · since 2011"، AES **[مُلاحَظ]** | "Get the app" → رابط App Store مباشر + Google Play **[مُلاحَظ]** |
| Keepsafe | getkeepsafe.com | "Keep your photos private." عائلة تطبيقات (Photo Vault، Calculator، Unlisted، Browser/VPN) **[مُلاحَظ]** | لا أسعار **[مُلاحَظ]** | "75M people trust Keepsafe"، "Military-grade encryption"، "Lose your phone, not your photos"، اقتباس مراجعة **[مُلاحَظ]** | "Download for iPhone/Android" + QR code **[مُلاحَظ]** |
| Privault | لا يوجد رابط موقع في صفحة المتجر **[مُلاحَظ]** | — | — | — | — |
| SPV | maplelabs.co | صفحة JavaScript بلا نص في الـ HTML **[مُلاحَظ]**؛ المحتوى المعروض **[غير معروف]** | **[غير معروف]** | **[غير معروف]** | **[غير معروف]** |
| Secret Photo Album SA | bpmobile.com/apps/secretalbum | صفحة ضمن محفظة تطبيقات BP Mobile (Scanner، Fax، Cleaner…) **[مُلاحَظ]** | لا | حسابات X/Facebook/Instagram/LinkedIn **[مُلاحَظ]** | رابط iTunes قديم **[مُلاحَظ]** |
| Safe Lock | لا يوجد رابط موقع **[مُلاحَظ]** | — | — | — | — |
| Hide it Pro | hideitpro.com | "Hide photos, videos, and apps on your phone"؛ "#1 app in 140 countries… 20 million users"؛ "zero possibility of it getting leaked" (ادعاء مطلق) **[مُلاحَظ]** | "FREE app" **[مُلاحَظ]** | شهادات منسوبة لـ Twitter: "saved me from embarrassment" **[مُلاحَظ]** | روابط X وFacebook؛ لا زر App Store واضح **[مُلاحَظ]** |
| KYMS | kyms-app.com | صفحة شبه فارغة؛ عنوان الصفحة محشو كلمات: "secret photos iphone, hidden photos iphone, password photos iphone" **[مُلاحَظ]** | لا | عنوان شركة في نابولي **[مُلاحَظ]** | لا CTA **[مُلاحَظ]** |
| Vaultaire | vaultaire.app | "Your Hidden album isn't actually hidden. Vaultaire is." AES-256-GCM، بلا حساب، عبارة استرداد من 9 كلمات، "Plausible Deniability" **[مُلاحَظ]** | الوصف: "Free: 3 vaults, 100 photos, 10 videos" **[مُلاحَظ]** | شرح تقني مفصل؛ يعترف أن "analytics and crash diagnostics" مفعّلة افتراضيًا مع زر إيقاف **[مُلاحَظ]** | "Download on the App Store" + QR + "text me the link" **[مُلاحَظ]** |

المصادر: https://privatephotovault.com/ · https://www.getkeepsafe.com/ · https://maplelabs.co/ · https://bpmobile.com/ · https://hideitpro.com/ · https://www.kyms-app.com/ · https://vaultaire.app/

**ملاحظة مهمة لنا:** Vaultaire يعلن صراحة أن التحليلات مفعّلة افتراضيًا. AegisVault بلا تحليلات أصلًا (PD-16)، وهذا فرق يمكن قوله بصدق.

## 4. SEO والمحتوى

| التطبيق | مدونة/أدلة؟ | الحجم | وتيرة النشر | المواضيع والكلمات المستهدفة | إشارات سلطة |
|---|---|---|---|---|---|
| Private Photo Vault | نعم: `/guides/` + `/features/` + `/compare/` | 820 رابطًا = 41 صفحة × 20 لغة (منها العربية والعربية المصرية) **[مُلاحَظ]** | 7 أدلة إنجليزية فقط؛ آخر "news" في 2021؛ تواريخ lastmod كلها سبتمبر–أكتوبر 2026 (إعادة بناء الموقع). **[تقديري: من الـ sitemap] أقل من دليل واحد شهريًا** | hide photos on iPhone، separate passcode، back up private photos، **move private photos to new phone**، zero-knowledge backup، offline vault **[مُلاحَظ]** | علامة مسجلة ®، 15 سنة. backlinks **[غير معروف]** |
| Keepsafe | نعم: `/blog/` | 196 رابطًا في sitemap المدونة (≈90 مقالًا + تصنيفات) **[مُلاحَظ]** | آخر مقال مؤرخ 25 فبراير 2019. **[مُلاحَظ] متوقفة** | خصوصية عامة، VPN، burner numbers، "protect nude photos"، "what is revenge porn" **[مُلاحَظ]** | تغطية TechCrunch 2013 **[مُلاحَظ]**؛ backlinks **[غير معروف]** |
| Privault, Safe Lock | لا موقع | — | — | — | — |
| SPV (Maple Labs) | لا محتوى ظاهر | — | — | — | — |
| SA (BP Mobile) | sitemap من 12 رابطًا، بلا مدونة **[مُلاحَظ]** | — | — | — | — |
| Hide it Pro | لا sitemap (404)، لا مدونة **[مُلاحَظ]** | صفحة واحدة | — | روابط "Hide photos on iPhone/Android" في التذييل **[مُلاحَظ]** | — |
| KYMS | sitemap من رابطين **[مُلاحَظ]** | — | — | الكلمات في الـ title فقط | — |
| **Vaultaire** | نعم: `/guides/` `/compare/` `/scenarios/` `/tools/` `/features/` | ~7,667 رابطًا: 147 دليلًا، 33 مقارنة، 44 سيناريو، 31 أداة مجانية، × ~30 لغة **[مُلاحَظ]** | **[تقديري]** نحو 147 دليلًا إنجليزيًا بين مارس ونوفمبر 2026 ≈ 16 شهريًا ≈ 4 أسبوعيًا. في نوفمبر 2026 وحده 42 دليلًا بتاريخ lastmod. (lastmod ليس تاريخ النشر بالضرورة.) | أسئلة iOS طويلة الذيل: are hidden photos saved to iCloud، do hidden photos transfer to new iPhone، forgot photo vault password، export photos from vault app، switch from Keepsafe، best one-time payment photo vault. صفحات "vaultaire-vs-<منافس>" لـ 16 منافسًا. أدوات مجانية (metadata remover، HDR to SDR) لجذب الروابط **[مُلاحَظ]** | مدرج في SaaSCity (24 مايو 2026)، PeerPush، AlternativeTo، BetterLaunch **[مُلاحَظ]** |

المصادر: https://privatephotovault.com/sitemap.xml · https://privatephotovault.com/guides/ · https://privatephotovault.com/news/ · https://www.getkeepsafe.com/sitemap-blog.xml · https://www.getkeepsafe.com/blog/ · https://vaultaire.app/sitemap-1.xml · https://vaultaire.app/sitemap-2.xml · https://bpmobile.com/sitemap.xml · https://saascity.io/live/vaultaire · https://peerpush.com/p/vaultaire · https://alternativeto.net/software/vaultaire/about

**الدرس:** الأسئلة التي يكتب عنها Vaultaire هي نفس آلام عينتنا (نقل الهاتف، التصدير، نسيان كلمة السر). الطلب موجود. لكن نهج "آلاف الصفحات المترجمة آليًا" معرّض لسياسة Google ضد "scaled content abuse". مصدر السياسة: https://developers.google.com/search/docs/essentials/spam-policies#scaled-content

## 5. الإعلانات المدفوعة

### 5.1 ما وجدته في Google Ads Transparency Center

| المعلن | عدد الإعلانات | الصيغ | آخر ظهور | الرسائل والزوايا | المصدر |
|---|---|---|---|---|---|
| Keepsafe Software Inc. (موثّق، US) | ~200 **[مُلاحَظ]** | فيديو غالبًا **[مُلاحَظ]** | 27 نوفمبر 2026 **[مُلاحَظ]** | "50 million people trust Keepsafe"، "Award-winning privacy app"، "And back up to the cloud"، فيديو UGC عمودي: "prevents unwanted people from snooping through your things"، صور بإيحاء جنسي (إيموجي خوخ فوق صورة بيكيني). لغات: ألمانية، إسبانية، إيطالية، إندونيسية. معظم ما رأيته يوجّه إلى Google Play **[مُلاحَظ]** | https://adstransparency.google.com/advertiser/AR07492544059592933377?region=anywhere |
| Legendary Software Labs (Private Photo Vault) | 3 **[مُلاحَظ]** | فيديو | 25 ديسمبر 2025 **[مُلاحَظ]** | **[غير معروف]** (لم أشاهد الفيديو) | https://adstransparency.google.com/advertiser/AR04915114875090370561?region=anywhere |
| Maple Labs (SPV) | ~500 **[مُلاحَظ]** | فيديو | 27 نوفمبر 2026 **[مُلاحَظ]** | الإعلانات في الصفحة الأولى لتطبيقات أخرى (HeyAlex). إعلانات SPV تحديدًا **[غير معروف]** | https://adstransparency.google.com/advertiser/AR05316397689645039617?region=anywhere |
| IdeaSolutions Holding (KYMS) | 3 **[مُلاحَظ]** | صورة ونص | 2 أغسطس 2026 **[مُلاحَظ]** | لا يمكن ربطها بـ KYMS تحديدًا **[غير معروف]** | https://adstransparency.google.com/advertiser/AR10436481821578362881?region=anywhere |
| BP Mobile (SA) | ~6.1K عبر عدة حسابات **[مُلاحَظ]** | متعددة | — | محفظة تطبيقات كبيرة؛ لا يمكن عزل Secret Album **[غير معروف]** | بحث بالاسم في المركز |
| Wraxle (Vaultaire) | 0 بالاسم والنطاق **[مُلاحَظ]** | — | — | — | بحث بالاسم والنطاق |
| Binspir، Katerina Akhlebinina، Anuj Tenani | لم أجد معلنًا مطابقًا أو لم أبحث بالاسم **[غير معروف]** | | | | |

ملاحظات المنهج: البحث بالنطاق (domain) أعاد صفرًا للجميع لأن إعلانات تثبيت التطبيقات تشير إلى المتجر لا إلى الموقع. المركز يعرض "آخر ظهور" فقط، فمدة تشغيل الإعلانات **[غير معروف]**.

### 5.2 Meta وTikTok وApple Search Ads

**[غير معروف]** لجميع المنافسين (انظر "ما لم أفحصه" في الأعلى). الإشارة غير المباشرة الوحيدة: ستة تطبيقات تحمل ملصق "Data Used to Track You"، وهذا متسق مع وجود SDKs إعلانية أو قياس، لكنه لا يثبت الإنفاق الإعلاني.

**تحديث Meta عبر AppMonkey (2026-11-28):** ما زال **[غير معروف]**، لكن الأسباب صارت محددة:

| الاستعلام | النتيجة |
|---|---|
| `app_ads` للتسعة | "No ads are on file… AppMonkey has not looked" لكل واحد |
| `check_ads_now` (Keepsafe، PPV، SPV، SA، Vaultaire) | مرفوض: الحصة الشهرية المشتركة للفحص الحي مستنفدة |
| `ad_pressure` (Keepsafe، PPV) | "no advertising on record": خارج مجموعة التطبيقات التي يتتبعها AppMonkey. لم أطلب الباقين |
| `developer_apps` (Keepsafe، Legendary، BP Mobile، Maple Labs، Wraxle) | `apps_advertising_on_meta_now = 0` للخمسة. المعنى: لا شيء مسجل، لا "لا إعلانات" |
| `browse_ads` (photo-video وutilities، الأطول تشغيلًا، وبحث "vault") | 14 إعلانًا لكل فئة، لا أحد منها لتطبيق vault. الأطول: ClapTrack ‏222 يومًا ("You'll NEVER lose your phone again")، SCRL ‏143 يومًا. Swipewipe (تنظيف ألبوم الكاميرا) هو الأقرب لنا ويوجّه إلى web funnel لا إلى المتجر |

**تصنيف الزوايا المطلوب (hide/secret، intruder، sexualised، cloud backup، trust، continuity، price):** لم يكن هناك إعلان Meta واحد لمنافس لتصنيفه. التصنيف الوحيد الممكن الآن من لقطات الشاشة **[مُلاحَظ]**: SA ‏(hide/secret + "100% SECURE" + cloud backup بصورة زوجين وملف "Honeymoon.mp4")، App Lock ‏(hide + sexualised + cloud backup)، Obscura ‏(trust/open source + decoy)، Inner Gallery ‏(hide + disguise). ومن Google سابقًا: Keepsafe ‏(trust/social proof + intruder + sexualised + cloud backup).

**المدة والضغط الإعلاني:** **[غير معروف]**. AppMonkey لا يعرض الإنفاق أصلًا، ولم أستنتجه.

**الخطوة التالية:** الشهر القادم بعد تجدد الحصة: `check_ads_now` لـ Keepsafe ثم PPV، ثم `app_ads` لكل منهما (4 استعلامات). المصدر: `data/appmonkey/ad_checks_meta.md`.

### 5.3 معايير الصناعة (Benchmarks) — ليست بيانات منافسين

| المقياس (US، 2025) | Photo & Video | Utilities | المصدر |
|---|---|---|---|
| Apple Ads متوسط CPT (الوسيط) | 1.61$ | 1.23$ | AppTweak |
| Apple Ads متوسط CPI (الوسيط) | 2.79$ | 2.25$ | AppTweak |
| Apple Ads TTR (الوسيط) | 11.5% | 10.6% | AppTweak |
| Apple Ads tap-to-install CR (الوسيط) | 67.5% | 63.2% | AppTweak |
| نسبة استخدام Custom Product Pages في Apple Ads | 29.4% | 22.8% | AppTweak |
| Apple Ads CR لـ Photo & Video | 50.40% (2025) مقابل 73.57% (2024) | — | MobileAction |
| Apple Ads CR لـ Photo & Video | 69.9% (2025) | — | SplitMetrics |
| تحويل صفحة المتجر (كل الفئات، US App Store) | 8.56% | 8.56% | AppTweak |
| تحويل صفحة المتجر Photo & Video | 60.8% (الفترة غير واضحة، تعريف مختلف) | — | Adapty |

| CPI الوسيط حسب الدولة (كل الفئات، Apple Ads 2025) | القيمة |
|---|---|
| الولايات المتحدة | 4.06$ |
| المملكة المتحدة | 2.60$ |
| السعودية | 1.29$ |
| الإمارات | 1.38$ |

مصادر: https://www.apptweak.com/en/aso-blog/apple-ads-benchmarks · https://www.apptweak.com/en/aso-blog/average-app-conversion-rate-per-category · https://www.mobileaction.co/report/apple-ads-2026-benchmark-report/conversion-rate-search-results-ads/ · https://splitmetrics.com/apple-ads-search-results-benchmarks-2026/benchmarks-by-app-categories · https://adapty.io/blog/app-store-conversion-rate/

**تحذير:** المصادر تختلف كثيرًا (50% مقابل 70% لنفس الفئة)، وتعريف "التحويل" يختلف بين "tap → install" و"page view → install". استخدمها كنطاق تقريبي للتخطيط فقط.

## 6. التسويق عبر المؤثرين وصناع المحتوى

| التطبيق | رعايات معروفة | المنصات | نوع المحتوى | الحالة |
|---|---|---|---|---|
| Keepsafe | لا رعايات منشورة؛ لكن إعلان Google بفيديو UGC عمودي (شخص يتحدث للكاميرا عن "التلصص") واسم الملف يشير لصانع محتوى ("ANDREW 1 VERTICAL") | YouTube (إعلانات) | UGC مدفوع كإعلان | **[مُلاحَظ]** للإعلان، **[غير معروف]** للرعايات |
| Hide it Pro | شهادات منسوبة لـ Twitter على الموقع | X، Facebook | شهادات مستخدمين | **[مُلاحَظ]** للشهادات |
| الباقون | لم أجد شيئًا | — | — | **[غير معروف]** |

مصادر البحث: https://adstransparency.google.com/advertiser/AR07492544059592933377?region=anywhere · https://hideitpro.com/ · بحثت أيضًا في SponsorRadar وModash عن "Keepsafe" ولم تظهر نتائج للعلامة (ظهرت علامة أخرى اسمها Keeps).

**ما يناسب AegisVault:**

- **يناسب:** صناع محتوى الخصوصية والأمن (شرح الـ threat model والـ App Privacy labels)، مراجعو iPhone ونصائح iOS (خصوصًا "قبل أن تنقل لهاتف جديد")، مصورون وأهالٍ يؤرشفون ذكريات العائلة، صناع محتوى تقني عربي.
- **لا يناسب:** أي محتوى بزاوية "أخفِ صورك عن شريكك/أهلك"، "اكتشف من فتح هاتفك"، "صور لا يجب أن يراها أحد" بإيحاء جنسي، أو "تطبيق آلة حاسبة سري". هذا يضعنا في نفس خانة إعلانات Keepsafe وSafe Lock، ويتعارض مع PD-26 (لا تسويق للتمويه أو الحماية من الإكراه).

## 7. ASO (تحسين متجر التطبيقات)

| التطبيق | الاسم | العنوان الفرعي | رسائل لقطات الشاشة | فيديو معاينة | اللغات | ملصق الخصوصية | الأسعار (IAP) |
|---|---|---|---|---|---|---|---|
| Private Photo Vault | Private Photo Vault - Pic Safe | Keep Pictures+Videos Safe | "Lock your photos & videos" · "#1 Photo Privacy" · "Trusted by millions" · "Keep your photos hidden" · Password albums · Photo editor · Private browser | لا | 11 (منها العربية) | Data Used to Track You | 6.99$–39.99$ |
| Keepsafe | Secret Photo Vault: Keepsafe | Lock + hide private files, pic | "Lock Private Photos & Videos" · "Trusted by millions" · Face ID · Lock albums · **Catch Intruders** · **Decoy Albums** · **Military-Grade Encryption** | لا | 16 (منها العربية والعبرية والفارسية) | Data Used to Track You | 4.99$–35.99$ ("Cloud Hider") |
| Privault | Privault - Private Photo Vault | Private vault lock secret pics | صورة عارضة · "Safeguard your photos" · "Hide your privacy behind a safe" · 3D gallery | نعم | 12 | Data Used to Track You | 3.49$/شهر، 24.99$/سنة، 45.99$ دائم، 2.99$ لإزالة الإعلانات |
| SPV | SPV - Secret Photo Vault | Hidden Calculator & Video Safe | "Protect Photo Vault" · "#1 Photo Privacy" · Private browser · Protect contacts · Change app icon | لا | 4 | Data Used to Track You | 4.99$–39.99$ |
| SA | Secret Photo Album - SA | Lock photos in Hidden Folder | ~~(لم أستطع استخراجها) [غير معروف]~~ → "Hide Your Photos & Videos" + "100% SECURE" · "Cloud Backup" (صورة زوجين، "Honeymoon.mp4") · "Custom Icon" **[مُلاحَظ عبر AppMonkey get_app_screenshots، 2026-11-28]** | لا | 12 | Data Used to Track You | 1.99$–51.99$ |
| Safe Lock | Safe Lock - Hidden Photo Vault | Secret Folder for Private Pics | "LOCK private PHOTOS" · "NO services COLLECTING your DATA" · "Your REAL VAULT is HIDDEN with FAKE VAULT" · "CATCH INTRUDERS" (صور بيكيني) | لا | 13 (منها العربية) | **Data Not Collected** | 4.99$–29.99$ |
| Hide it Pro | Hide Photos Video -Hide it Pro | Hide photos, videos, apps | "Hide your photos and videos behind a lock" · Albums · "Enjoy your priceless moments in privacy" | لا | الإنجليزية فقط | Data Not Linked to You | Cloud 9.99$، **Password Reset 4.99$** |
| KYMS | Secret photos - KYMS | Vault to hide and lock media | "Hide and encrypt…" · "Military grade encryption" · Browser · Contacts | نعم | 10 | Data Used to Track You | إزالة إعلانات 4.99$، Premium 4.99$ |
| Vaultaire | Photo Vault - Vaultaire | Secret Locker & Duress Mode | "Your private life. Stays private." · "Share your phone. Keep your privacy." · "Each pattern. Its own vault." · "Add it directly." · "Find what matters." · **"A NEW PHONE. Same memories."** | نعم | 31 (منها العربية) | Data Linked / Not Linked (بلا تتبع) | 1.99$/أسبوع، 5.99$/شهر، 19.99$/سنة، 39.99$ دائم، عائلي 49.99$–99.99$ |

كلها **[مُلاحَظ]** من `https://apps.apple.com/us/app/id<APP_ID>`.

**إشارات أخرى:**

- **الرد على المراجعات** (ضمن المراجعات المعروضة في الصفحة): Keepsafe 8، Private Photo Vault 8، SPV 8، SA 6، Privault 2؛ Safe Lock وHide it Pro وKYMS وVaultaire صفر. **[مُلاحَظ]**
- **In-App Events:** لا يوجد قسم Events في أي صفحة وقت الفحص. **[مُلاحَظ]**
- **Custom Product Pages:** غير مرئية للعامة. **[غير معروف]**
- **Rating prompts:** سلوك داخل التطبيق، غير مرئي من الخارج. **[غير معروف]**
- **اختيار الفئة:** 6 في Photo & Video، SPV في Utilities، Privault في **Shopping** (على الأرجح لتجنب المنافسة على الترتيب). **[مُلاحَظ للفئة / تقديري للسبب]**
- **التصنيف العمري:** Private Photo Vault وSPV وKYMS: 16+ ("Advertising", "Unrestricted Web Access")؛ SA: 18+. **[مُلاحَظ]**

**مؤشر تقريبي لصعوبة الكلمات** **[تقديري: عدد التطبيقات التي تضع الكلمة في اسمها من بين 250 تطبيقًا منافسًا في `competitors_all.json`]**:

| الكلمة | تطبيقات تضعها في الاسم | الصعوبة التقديرية |
|---|---|---|
| vault | 164 | عالية جدًا |
| photo vault | 84 | عالية جدًا |
| lock | 71 | عالية |
| secret / private | 55 لكل منهما | عالية |
| hide | 51 | عالية |
| hide photos | 25 | متوسطة–عالية |
| album | 15 | متوسطة |
| encrypted | 2 | منخفضة |
| backup (لتطبيقات vault) | 0 (الاثنان سحابيان) | منخفضة |

حجم البحث الفعلي **[غير معروف]**: Apple لا تنشره علنًا. الخطوة: إنشاء حساب Apple Ads (مجاني) والاطلاع على "popularity" لكل كلمة قبل الإطلاق.

**تحديث AppMonkey (2026-11-28):** طُلب استبدال هذا المؤشر بدرجات `analyze_keywords`. لم أستبدله، لأن `analyze_keywords` يقيس تكرار الكلمات وكثافتها **داخل النص الذي نعطيه** فقط، ولا يقيس صعوبة البحث ولا حجمه. المؤشر الأفضل الذي أعطاه AppMonkey هو حجم كل عبارة كسوق من `analyze_niche`، فأضعه بجانب المؤشر القديم **[تقديري (AppMonkey model)]**:

| العبارة | تطبيقات بالاسم من 250 (المؤشر القديم) | تطبيقات في المجال (AppMonkey) | إيرادات المجال الوسطى/شهر | القراءة |
|---|---|---|---|---|
| photo vault | 84 | 121 | 8.85M$ | الأكبر قيمة والأكثر ازدحامًا. يجب أن تكون في الاسم |
| private photo vault | (private ‏55) | 42 | 6.83M$ | نفس القيمة تقريبًا بثلث المنافسين. نغطيها بـ "private" في العنوان الفرعي + "photo vault" في الاسم |
| hide photos | 25 | 77 | 0.62M$ | أصغر بـ 14 مرة. نبقي "hide" في حقل الكلمات المخفي فقط |

حجم البحث الفعلي ما زال **[غير معروف]**، وApple Ads popularity ما زال الخطوة المطلوبة.

## 8. قنوات أخرى

| القناة | ما وجدته | الحالة والمصدر |
|---|---|---|
| Reddit | لم تُرجع محركات البحث نقاشات Reddit مرتبطة بأي منافس | **[غير معروف]** |
| الصحافة | Keepsafe: TechCrunch فبراير 2013 (1 مليار صورة، 3 ملايين مستخدم نشط) ويوليو 2013 (تمويل 3.4 مليون$ بقيادة Floodgate، 13 مليون مستخدم). Private Photo Vault: مراجعة bestforandroid.com (فبراير 2026) تصفه بـ "competent but dated"؛ Protect Young Eyes يصنفه 17+ للأطفال | **[مُلاحَظ]** https://techcrunch.com/2013/02/05/keepsafe/amp/ · https://techcrunch.com/2013/07/16/keepsafe-2/amp/ · https://bestforandroid.com/private-photo-vault-app-review/ · https://protectyoungeyes.com/content/private-photo-vault/ |
| Product Hunt والمشابه | Keepsafe لديه صفحة؛ Vaultaire على SaaSCity وPeerPush وBetterLaunch وAlternativeTo؛ تطبيقات vault جديدة كثيرة تُطلق على Product Hunt | **[مُلاحَظ]** https://www.producthunt.com/products/secret-photo-vault · https://www.betterlaunch.co/product/vaultaire |
| Cross-promotion | Keepsafe (عائلة تطبيقات)، BP Mobile (Scanner، Fax، Cleaner…)، Legendary (تطبيق SV PRO شقيق). يظهر قسم "More by" في صفحات المتجر | **[مُلاحَظ]** |
| الإحالة | لا برامج إحالة ظاهرة في المواقع أو الصفحات | **[غير معروف]** |
| البريد | Keepsafe لديه صفحة unsubscribe في robots.txt، ما يدل على قوائم بريدية | **[مُلاحَظ للمسار / تقديري للاستخدام]** https://www.getkeepsafe.com/robots.txt |
| ترويج من Apple (Featuring) | لا يوجد شارة Editors' Choice أو اقتباس تحريري ظاهر | **[مُلاحَظ]** |
| مراجعات المستخدمين كإعلان | Keepsafe يضع مراجعة متجر على موقعه؛ Vaultaire يضع "4.7 / 50K downloads" في أول لقطة شاشة | **[مُلاحَظ]** |
| مراجعة واقعية | مراجعة 1★ لـ Vaultaire (أكتوبر 2026): "Switched over to new iPhone and lost everything in vault" رغم أن رسالته "A new phone. Same memories." | **[مُلاحَظ]** `data/vaultaire_reviews.json` |

---

# الجزء الثاني: خطة تسويق AegisVault

## 9. التموضع

**جملة التموضع (داخلية):** لمستخدمي iPhone الذين يحتفظون بصور وفيديوهات وملفات خاصة، AegisVault هو الخزنة الوحيدة التي تَعِد كتابةً ألا تحتجز بياناتك أبدًا: العرض والتصدير والاسترجاع من سلة المحذوفات والاسترداد والنقل لهاتف جديد مجانية دائمًا، بلا إعلانات وبلا تتبع وبلا تحليلات.

**العبارة الرئيسية المقترحة:**

- بالعربية: **"صورك تبقى لك. دائمًا."**
- بالإنجليزية: **"Your photos stay yours. Always."**

**لماذا هذه الزاوية:** 28.7% من المراجعات السلبية في عينتنا عن الدفع والاشتراكات، و12.5% عن فقدان دائم، و11.5% عن عدم القدرة على التصدير. التشفير ذُكر إيجابيًا في 9 فقط من 916 مراجعة إيجابية. الناس يخافون من **خسارة** صورهم أكثر من خوفهم من **التلصص**. والمنافسون جميعًا يتحدثون عن التلصص.

## 10. ركائز الرسائل

| الركيزة | الرسالة | الدليل الذي يدعمها | ما لا نقوله |
|---|---|---|---|
| 1. صورك ملكك | "العرض والتصدير والاسترجاع والاسترداد والنقل لهاتف جديد: مجانًا، دائمًا. حتى لو لم تشترك أبدًا." | PD-18؛ صفحة "تعهد الوصول" عامة على الموقع | لا نَعِد بأن كل شيء مجاني؛ الميزات الإضافية قد تكون مدفوعة |
| 2. لا تخسر مكتبتك عند تغيير الهاتف | "مصمم لينتقل معك إلى هاتفك الجديد." | P-018، P-022، شاشة حالة الاستمرارية | **لا نقول "لن تفقد شيئًا أبدًا"** قبل التحقق من P-022 على أجهزة حقيقية، ومع ذكر شروط iCloud (5 GB مجانًا) |
| 3. بلا إعلانات، بلا تتبع، بلا تحليلات | "لا SDK إعلانات. لا تحليلات. لا شيء يغادر هاتفك دون أن تختاره." | PD-16؛ ملصق App Privacy | لا نقول "مجهول تمامًا" إذا كان الدعم عبر البريد يجمع عنوانًا |
| 4. فيديو يعمل والأصل لا يُمس | "شغّل فيديوهاتك داخل الخزنة. الملف الأصلي يبقى كما هو، بايت ببايت." | PD-22، PD-03 | لا نقول "يدعم كل الصيغ"؛ نذكر الصيغ المدعومة |
| 5. أمان صادق | "نشرح ما نحميه، وما لا نحميه." | P-PR-07؛ صفحة threat model عامة | **ممنوع:** unhackable، invisible، military-grade، حماية من هاتف مخترق وهو مفتوح، decoy، duress، "اكتشف المتطفلين" |

**كلمات نستخدمها:** private، encrypted، yours، export، backup، move to new iPhone، no ads، no tracking، originals، video.
**كلمات نتجنبها في النص الظاهر:** secret، hide from، decoy، fake vault، intruder، calculator، military-grade، unhackable، invisible، 100% secure.

## 11. إعداد ASO الموصى به

**محدّث في 2026-11-28 بدرجات `analyze_keywords` وأحجام `analyze_niche` من AppMonkey.** النسخة السابقة مذكورة أدناه للمقارنة.

**ما قالته الدرجات** (الملفات `data/appmonkey/analyze_keywords_*.json`):

- **(أ) الاسم + العنوان الفرعي + الحقل الحاليون:** 21 كلمة مفردة، كل واحدة مرة واحدة (4.76%). العبارة "photo vault" **غير موجودة** متصلة؛ الاسم ينتج "photo file" و"file vault". Apple تجمع الكلمات من الحقول الثلاثة، لكن وجود العبارة الأهم متصلة في الاسم أقوى.
- **(ب) مسودة الوصف** (`data/appmonkey/draft_app_store_description.txt`): photos وvault وvideos ‏4.62% لكل منها، private وiphone ‏3.85%، export ‏3.08%. الوصف لا يُفهرس للبحث في App Store، لكنه يطابق كلمات المجال ويضع "export" و"free" و"pledge" في الواجهة.
- **(ج) العناوين الفرعية البديلة:** فقط الصيغ التي تحتوي "photo vault" أو "private photos" تتقاطع مع العبارتين الأعلى قيمة في 2.3.

**الاسم (30 حرفًا كحد أقصى):** `AegisVault: Photo Vault, Files` (30) ← الموصى به الجديد.
بديل أقصر: `AegisVault: Photo Vault` (23).
لا نستخدم `Private Photo Vault` متصلة في الاسم: هي اسم المنافس الأكبر، وموقعه يحمل علامة ® **[مُلاحَظ]**.
(السابق: `AegisVault: Photo & File Vault`، و`AegisVault – Private Vault`.)

**العنوان الفرعي (30):**

1. `Private photos, never lost` (26) ← الموصى به الجديد. "private" + "photo vault" في الاسم = تغطية "private photo vault" (42 تطبيقًا، 6.83M$).
2. `Encrypted photos, never lost` (28) (كان الموصى به؛ "encrypted" ينتقل إلى حقل الكلمات)
3. `No ads. No tracking. Yours.` (27) (للاختبار في Product Page Optimization، لا كعنوان أساسي: لا كلمة بحث فيه)

**حقل الكلمات المفتاحية (100 حرف، بلا تكرار لكلمات الاسم والعنوان، بلا مسافات بعد الفواصل):**

```
encrypted,album,video,backup,export,locker,storage,hide,safe,lock,offline,documents,audio,camera
```

(96 حرفًا.) التغيير: حذف "private" (صارت في العنوان الفرعي) وإضافة "encrypted". "hide" و"lock" مقبولتان في الحقل الخفي لأنهما وصف صادق لما يفعله التطبيق. لا نستخدم "secret" أو "calculator" أو "decoy" لأن التطبيق لا يقدمها، وإرشادات Apple (2.3.7) تمنع الكلمات المضللة.

(السابق: `private,album,video,backup,export,locker,storage,hide,safe,lock,offline,documents,audio,camera`، 94 حرفًا.)

**تحفظ:** هذه الدرجات لا تقيس صعوبة البحث. القرار النهائي بعد قراءة Apple Ads popularity لـ "photo vault" و"private photo vault" و"hide photos".

**الفئة:** Photo & Video رئيسية، Utilities ثانوية. فئة Photo & Video لها أعلى CR في Apple Ads حسب AppTweak، وهي فئة كل المنافسين الكبار، فالمقارنة فيها مباشرة.

**التوطين:** الإنجليزية (US/UK/CA/AU) + العربية (السعودية، الإمارات، مصر). ملاحظة: Private Photo Vault وKeepsafe وSafe Lock وVaultaire يدعمون العربية مسبقًا. الإضافة لاحقًا: الألمانية والإسبانية والفرنسية.

**لوحة لقطات الشاشة (Storyboard):**

| # | العنوان (EN) | العنوان (AR) | ما يظهر في الشاشة |
|---|---|---|---|
| 1 | Your photos stay yours. Always. | صورك تبقى لك. دائمًا. | شبكة الصور داخل الخزنة؛ شارة صغيرة: "No ads · No tracking" |
| 2 | Free forever: view, export, restore | مجانًا للأبد: العرض والتصدير والاسترجاع | شاشة "Your rights" تعدد الحقوق الخمسة من PD-18 |
| 3 | New iPhone? Bring your library. | هاتف جديد؟ مكتبتك معك. | شاشة حالة الاستمرارية (تظهر فقط بعد التحقق من P-022) |
| 4 | Videos play. Originals stay untouched. | الفيديو يعمل. والأصل كما هو. | مشغل فيديو داخل الخزنة مع شريط التقدم |
| 5 | Folders, Trash, bulk select | مجلدات، سلة محذوفات، تحديد جماعي | تنظيم المكتبة (ألم 16.6% في العينة) |
| 6 | Recovery you control | استرداد تتحكم فيه | شاشة جاهزية الاسترداد لكل خزنة |
| 7 | What we protect, and what we don't | ما نحميه وما لا نحميه | ملخص الـ threat model بلغة بسيطة |

**فيديو المعاينة (15–30 ثانية):** استيراد ← تشغيل فيديو ← تصدير ملف أصلي ← "هاتف جديد" ← "No ads. No tracking."

**طلب التقييم:** بعد نجاح عملية ذات قيمة (أول تصدير أو أول استعادة ناجحة)، وليس أثناء الإعداد (PD-25). استخدم `SKStoreReviewController` فقط، وهو لا يرسل بيانات لنا.

**الرد على المراجعات:** الرد على كل مراجعة 1–3★ خلال 48 ساعة في أول 90 يومًا. المنافسون الكبار يردون، والصغار لا.

**Custom Product Pages:** صفحة لكل قناة: (أ) "Switching iPhone"، (ب) "No subscription traps"، (ج) "Privacy-first / no tracking"، (د) نسخة عربية. هذا يعطي قياسًا لكل قناة بدون أي كود داخل التطبيق.

**In-App Events (بعد الإطلاق):** "Moving to a new iPhone? Check your vault" في موسم إطلاق أجهزة iPhone (سبتمبر)، و"Back up before the holidays" في ديسمبر.

## 12. المحتوى وSEO

**المبدأ:** محتوى قليل وعميق ودقيق، يجيب على نفس الأسئلة التي تظهر في المراجعات السلبية. لا صفحات مترجمة آليًا بالآلاف. نكتب بالإنجليزية والعربية بمراجعة بشرية.

**الوتيرة:**

- قبل الإطلاق (12 أسبوعًا): مقال عميق واحد أسبوعيًا (12 مقالًا إنجليزيًا) + ترجمة عربية لأهم 6.
- بعد الإطلاق (الأشهر 1–6): مقالان أسبوعيًا (واحد إنجليزي، واحد عربي)، أي نحو 50 مقالًا خلال 6 أشهر.

**المجموعات (Clusters) والكلمات المستهدفة:**

| المجموعة | أمثلة المقالات | كلمات مستهدفة | الصعوبة التقديرية |
|---|---|---|---|
| تغيير الهاتف | How to move a photo vault to a new iPhone without losing anything · Do hidden photos transfer to a new iPhone? · Quick Start vs iCloud backup for private photos | transfer photo vault to new iphone · do hidden photos transfer | متوسطة (Vaultaire وPPV يكتبون عنها) |
| الاشتراك والاحتجاز | What happens to your photos when a vault subscription expires? · Vault apps that don't paywall export | photo vault no subscription · one time payment photo vault | متوسطة |
| التصدير والنسخ الاحتياطي | How to export photos from a vault app at full quality · How iPhone backups handle vault apps | export photos from vault app · photo vault backup | منخفضة–متوسطة |
| نسيان كلمة السر والاسترداد | Forgot your vault password: what can actually be recovered? · Recovery phrases explained | forgot photo vault password | متوسطة |
| الخصوصية الصادقة | How to read an App Privacy label · Which photo vault apps track you? (بيانات علنية من ملصقات المتجر) · What a vault can't protect you from | photo vault app privacy · are photo vault apps safe | منخفضة–متوسطة |
| الفيديو | Why some vault apps compress your videos · Playing large videos in a vault | photo vault video quality | منخفضة |
| أصول بيانات (PR) | "We read 1,429 reviews of 18 vault apps" (تقرير البحث) | لروابط وإشارات صحفية | — |

**أرقام الحجم والصعوبة الدقيقة [غير معروف]:** لم أصل لأداة مجانية بلا حساب. الخطوة: Google Keyword Planner (حساب مجاني) + Apple Ads keyword popularity + Google Search Console بعد إطلاق الموقع.

**الموقع:** صفحة رئيسية، صفحة "Access Pledge" (PD-18)، صفحة "Security & limits"، صفحة "Moving to a new iPhone"، صفحة الأسعار (حين تُقرر)، FAQ، الأدلة. التحليلات: أداة cookieless مثل Plausible أو Umami مستضافة ذاتيًا، مع إفصاح في صفحة الخصوصية.

## 13. القنوات المدفوعة

**التوصية:** Apple Search Ads وحدها في البداية. Meta وTikTok ليسا الآن.

**لماذا ASA:** النية عالية (الناس يبحثون عن "photo vault")، والتقارير متاحة في لوحة Apple Ads بلا أي SDK أو كود داخل التطبيق، ويعمل مع Custom Product Pages.

**لماذا لا Meta/TikTok الآن:** تحسين حملاتهما يعتمد على أحداث داخل التطبيق (SDK أو conversion values)، وبدونها نحصل على SKAN/AdAttributionKit بمستوى تثبيت فقط وبتأخير. بالإضافة إلى خطر الظهور بجانب إعلانات "التلصص" في نفس الفئة. نعيد التقييم في الشهر 4.

**بعد بيانات AppMonkey (2026-11-28): القرار باقٍ كما هو، والميزانية بلا تغيير.** السبب:

- لا دليل من Meta على أن أي منافس vault يعلن هناك بنجاح: لا إعلان واحد مسجل، ولا تطبيق vault في `browse_ads` (القسم 5.2). هذا **[غير معروف]**، لا "لا يعلنون"، ولذلك لا يبرر تقديم Meta ولا إلغاءه.
- الدليل الوحيد على إعلانات منافس مدفوعة ما زال من Google (Keepsafe ‏~200 إعلان)، وزواياه هي التي نتجنبها.
- الإعلانات الأطول تشغيلًا في Utilities (ClapTrack ‏222 يومًا) فيديو UGC بوعد بسيط "You'll NEVER lose your phone again". هذا شكل قريب من رسالتنا ("never lose your photos")، ويستحق اختباره **في الشهر 4** على TikTok Spark Ads كما هو مخطط، لا قبله.
- المجال كله مجاني التحميل، والمال يتركز عند تطبيقين قديمين. أي ميزانية مدفوعة أكبر قبل إثبات التحويل في ASA ستكون شراءً لتنزيلات في سوق راكد.
- **شرط إعادة التقييم في الشهر 4 (جديد):** نتيجة `check_ads_now` لـ Keepsafe وPPV (بعد تجدد الحصة)، وCPI من ASA أقل من 4.06$ في US.

**الميزانية المبدئية (افتراضات تخطيط، ليست أرقامًا مضمونة):**

| المرحلة | الميزانية الشهرية | الأسواق | التوقع التقريبي |
|---|---|---|---|
| قبل الإطلاق | 0$ | — | إنشاء الحساب، قراءة popularity الكلمات |
| شهر الإطلاق | 1,500–3,000$ | US + السعودية أو الإمارات | بمعيار CPI ‏2.79$ (Photo & Video US) إلى 4.06$ (US عام) ← نحو 400–1,000 تثبيت. في السعودية CPI الوسيط 1.29$ |
| الأشهر 2–3 | 1,500–4,000$ | نفس الأسواق + UK | توسيع الكلمات الرابحة فقط |
| الأشهر 4–6 | 3,000–6,000$ | + اختبار صغير على TikTok Spark Ads (500–1,000$) يعزز محتوى صناع المحتوى، بقياس SKAN فقط | يقرر حسب CPI والتقييمات والاحتفاظ (لمن يشارك التحليلات مع Apple) |

**خطة الاختبار (ASA):**

1. أربع مجموعات إعلانية: Brand (AegisVault)، Category (photo vault، private photo vault)، Pain (photo vault no subscription، export، backup، transfer)، Competitor (أسماء المنافسين، بحذر وبدون استخدام أسمائهم في النص).
2. كل مجموعة تربط بـ Custom Product Page خاصة بها.
3. Search Match مُطفأ في البداية؛ Exact match فقط؛ ثم Discovery بميزانية 20%.
4. معيار القرار بعد 14 يومًا أو 100 تثبيت لكل مجموعة: CPI (مقارنة بالمعيار)، TTR، CR، ثم تقييمات المستخدمين القادمين بعد الإطلاق.
5. اختبار لقطات الشاشة عبر Product Page Optimization (ميزة Apple في App Store Connect): الرسالة 1 "Your photos stay yours" مقابل "No ads. No tracking."

## 13.1 مدخلات التسعير للعمل المفتوح في PD-18 (جديد)

**هذه خيارات، لا قرار.** الثابت في كل خيار: العرض والتصدير والاسترجاع من سلة المحذوفات والاسترداد والنقل لهاتف جديد مجانية دائمًا (PD-18).

**أسعار المنافسين مقابل إيراداتهم** (الأسعار **[مُلاحَظ]** من IAP في المتجر الأمريكي؛ الإيرادات **[تقديري (AppMonkey model)]** low / mid / high شهريًا):

| التطبيق | النموذج | نقاط السعر | الإيرادات | ماذا يُحجب خلف الدفع (من بحثنا السابق) |
|---|---|---|---|---|
| Private Photo Vault | اشتراك + دائم | 6.99$، 12.99$، 35.99$، 39.99$ | 2.6M / **6.4M** / 16M | النسخ الاحتياطي في النسخة المجانية |
| Keepsafe | اشتراك + دائم | 4.99$–35.99$؛ 9.99$/شهر، 23.99$/سنة | 530K / **1.3M** / 3.3M | السحابة ("Cloud Hider")؛ أعلى نسبة سلبي في عينتنا (62%) |
| App Lock · Secret Photo Vault | اشتراك أسبوعي | 4.99$/أسبوع، 24.99$/سنة | 61K / **150K** / 380K | — |
| Calculator Lock (Zipo) | غير ظاهر | لا IAP في المتجر | 37K / **92K** / 230K | — |
| Safe Lock | اشتراك/دائم | 4.99$، 19.99$، 29.99$ | 34K / **85K** / 210K | — |
| Hide it Pro | دفعات صغيرة | Password Reset ‏4.99$، Cloud ‏9.99$ | 34K / **84K** / 210K | **إعادة تعيين كلمة السر** |
| SPV | اشتراك + دائم | 4.99$–39.99$ | 27K / **67K** / 170K | — |
| SA | اشتراك + دائم | 1.99$–51.99$ | 27K / **67K** / 170K | — |
| Privault | اشتراك + دائم + إعلانات | 3.49$/شهر، 24.99$/سنة، 45.99$ دائم، 2.99$ إزالة إعلانات | 16K / **41K** / 100K | — |
| KYMS | دفعة واحدة + إعلانات | 4.99$ premium، 4.99$ إزالة إعلانات | 11K / **28K** / 69K | — |
| Vaultaire | freemium بحد كمية | 1.99$/أسبوع، 5.99$/شهر، 19.99$/سنة، 39.99$ دائم، عائلي 49.99$–99.99$ | 960 / **2.4K** / 6K | أكثر من 100 صورة و10 فيديوهات |
| Obscura | اشتراك + دائم | 6.99$/شهر، 29.99$/سنة، 39.99$ دائم | 140 / **360** / 900 | أكثر من 50 صورة (سابقًا [مُلاحَظ]) |
| Inner Gallery | à la carte | 4.99$–14.99$ لكل ميزة، 34.99$ حزمة، 99.99$ دائم | 31 / **77** / 190 | ميزات منفصلة (منها Panic PIN) |
| LocalOne Vault | مدفوع مقدمًا | 0.99$ | 0 / **0** / 0 | — |

**ما تقوله الأرقام:**

- أكبر تطبيقين: سنوي بين 23.99$ و35.99$، ودائم بين 35.99$ و39.99$. هذا هو "السعر المرجعي" الذي يعرفه المستخدم.
- الاشتراك الأسبوعي (App Lock، Vaultaire) يربح عند App Lock، لكنه النمط الذي تشتكي منه 28.7% من المراجعات السلبية.
- الدفعة الواحدة الصغيرة (KYMS 4.99$) والمدفوع مقدمًا (LocalOne 0.99$) في أسفل الجدول.
- Hide it Pro يربح 84K$ وسطيًا وهو يبيع إعادة تعيين كلمة السر. هذا بالضبط ما يمنعه PD-18 (الاسترداد مجاني).

**الخيارات:**

| الخيار | الوصف | لصالحه | ضده |
|---|---|---|---|
| أ. Freemium بسعر مرجعي | الأساسيات مجانية؛ Plus بـ ~19.99$–24.99$/سنة أو ~39.99$ دائم لميزات إضافية (خزائن متعددة، سعة أكبر، تنظيم متقدم، ثيمات…) | يطابق ما يعرفه السوق؛ الخيار الدائم يرد على "no subscription" | يجب أن تكون الميزات المدفوعة مغرية دون المس بالحقوق الخمسة |
| ب. شراء لمرة واحدة فقط | فتح كامل للإضافات بـ ~9.99$–19.99$ مرة واحدة | أقوى رسالة ضد الاشتراكات؛ مختلف عن الكل | سقف إيرادات منخفض (KYMS، LocalOne)؛ لا دخل متكرر لتمويل الدعم والتدقيق |
| ج. دائم + سنوي، بلا أسبوعي ولا شهري | خياران فقط: ~24.99$/سنة أو ~39.99$ دائم | بسيط وصادق؛ يتجنب نمط "trial → weekly" | قد يخفض التحويل الأولي مقارنة بالشهري |
| د. مجاني بالكامل + "Supporter" اختياري | كل الميزات مجانية؛ دعم اختياري بمبلغ صغير | أقصى ثقة | لا نموذج عمل مثبت في هذا المجال |

نقطة قرار: قبل T−8 أسابيع (من المخاطر). أيًا كان الخيار، يُكتب سطر واحد في صفحة Access Pledge: "ما هو مدفوع، وما سيبقى مجانيًا دائمًا".

## 14. صناع المحتوى (Influencers)

**ملف صانع المحتوى المثالي:**

- قنوات خصوصية وأمن تشرح بدقة (YouTube، 20K–300K مشترك).
- مراجعو iPhone ونصائح iOS، خصوصًا محتوى "قبل نقل بياناتك للهاتف الجديد".
- صناع محتوى تقني عربي (YouTube، Instagram، TikTok، X).
- مصورون وأهالٍ يتحدثون عن أرشفة ذكريات العائلة.
- بودكاست تقني/خصوصية (قراءة إعلانية من المقدم).

**المنصات:** YouTube أولًا (شرح أطول، يبقى ويُبحث عنه)، ثم Instagram/TikTok لمقاطع قصيرة، والبودكاست لاحقًا.

**الميزانية (افتراض تخطيط يجب التحقق منه بعروض أسعار فعلية):** 3,000–8,000$ خلال الأشهر 1–3 لـ 4–8 تعاونات مع صناع محتوى صغار ومتوسطين، ثم إعادة التعاقد مع من يحقق نتائج. نبدأ بإرسال التطبيق مجانًا دون شرط نشر.

**إرشادات الـ Brief:**

- **قل:** "يمكنني تصدير كل شيء متى شئت، مجانًا". "جربت نقله لهاتف جديد" (فقط بعد التحقق). "لا إعلانات، وملصق الخصوصية يقول Data Not Collected" (إن كان صحيحًا). "يشرحون ما لا يحميه التطبيق".
- **لا تقل:** "لا يمكن اختراقه"، "غير مرئي"، "أخفِ صورك عن شريكك/أهلك"، "اكتشف من يتلصص"، أي تلميح جنسي، أي حديث عن خزنة وهمية أو كود طوارئ.
- **الإفصاح:** وسم paid promotion إلزامي (سياسة YouTube) وإفصاح واضح في النص.
- **القياس:** رابط App Store بـ campaign token (`ct`) لكل صانع محتوى + Custom Product Page خاصة إن أمكن.
- **حق المراجعة:** نراجع النص قبل النشر للدقة فقط، لا للمديح.

## 15. المجتمع والعلاقات العامة

**المجتمع:**

- Reddit: المشاركة كمطور بإفصاح كامل في r/iOSapps وr/apple (قواعد الترويج تختلف وتتغير؛ اقرأها قبل النشر). في r/privacy: نجيب على أسئلة فقط، لا ترويج.
- Hacker News: "Show HN" مع صفحة الـ threat model وتفاصيل التصميم.
- صفحة GitHub عامة لتقارير الأخطاء والميزات (بلا بيانات مستخدمين).
- بريد مطور بسيط للإطلاق (قائمة انتظار على الموقع، بموافقة صريحة، بأداة لا تتتبع الفتح أو النقرات إن أمكن).

**العلاقات العامة:**

- **الأصل الرئيسي:** تقرير "قرأنا 1,429 مراجعة لـ 18 تطبيق vault: 28.7% من الشكاوى عن الدفع، و12.5% عن فقدان دائم". قصة بيانات قابلة للنشر لمواقع التقنية.
- **الزاوية الثانية:** "تعهد الوصول" (PD-18) كوعد علني موقع ومؤرخ.
- **الأهداف:** مواقع iOS المتخصصة، نشرات الخصوصية البريدية، مواقع التقنية العربية وقنوات YouTube العربية.
- **الإطلاق:** Product Hunt (يوم ثلاثاء أو أربعاء)، AlternativeTo، ومواقع قوائم التطبيقات.
- **Apple Featuring:** تقديم نموذج "Promote your app" في App Store Connect قبل 3 أسابيع على الأقل من الإطلاق، مع التركيز على الخصوصية والتصميم وإمكانية الوصول.
- **تدقيق أمني مستقل:** إن أمكن ماليًا خلال 6 أشهر، يصبح أقوى إشارة ثقة (كما فعل Ente).

## 16. تسلسل الإطلاق

| التوقيت | الإجراءات |
|---|---|
| T−12 إلى T−8 أسابيع | الموقع + صفحة قائمة الانتظار + صفحة Access Pledge + صفحة Security & limits. حساب Apple Ads وقراءة popularity الكلمات. أول 4 مقالات. **شرط مسبق:** تحقق P-022 على أجهزة حقيقية قبل كتابة أي ادعاء عن نقل الهاتف. |
| T−8 إلى T−4 | TestFlight عام (100–500 مختبر). نشر تقرير الـ 1,429 مراجعة. التواصل مع 20–30 صانع محتوى. إعداد لقطات الشاشة بالإنجليزية والعربية. |
| T−4 إلى T−1 | تقديم نموذج Apple Featuring. تجهيز Custom Product Pages. تجهيز صفحة Product Hunt. إرسال نسخ للصحفيين تحت حظر نشر. |
| يوم الإطلاق (T) | إطلاق التطبيق + Product Hunt + Show HN + رسالة قائمة الانتظار + بدء ASA. الرد على كل تعليق ومراجعة. |
| T+1 إلى T+4 أسابيع | قراءة يومية للمراجعات وتصنيفها بنفس تصنيف بحثنا. إصلاح أسرع الأخطاء. أول 2–4 فيديوهات لصناع المحتوى. |
| الشهر 2–3 | اختبار لقطات الشاشة (Product Page Optimization). مقالان أسبوعيًا. توسيع ASA للكلمات الرابحة + UK. |
| الشهر 4–6 | In-App Event موسمي. قرار Meta/TikTok. تحديث قائمة المنافسين وإعادة تحليل المراجعات. التفكير في تدقيق أمني مستقل. |

## 17. مؤشرات الأداء (KPIs) بدون تتبع داخلي

| المؤشر | المصدر | ملاحظات |
|---|---|---|
| Impressions، Product page views، Conversion rate | App Store Connect → App Analytics | مجمعة ومن Apple؛ لا كود داخل التطبيق |
| التنزيلات حسب المصدر (Search، Browse، Web referrer، App referrer) | App Store Connect | |
| التنزيلات حسب الحملة | روابط `apps.apple.com/app/apple-store/id…?pt=…&ct=…` | لكل صانع محتوى ولكل مقال |
| أداء Custom Product Pages | App Store Connect | قياس القنوات بدون SDK |
| CPT، CPI، TTR، CR | لوحة Apple Ads | التقارير الأساسية لا تحتاج كودًا داخل التطبيق |
| تثبيتات Meta/TikTok (إن جُرّبا) | SKAdNetwork / AdAttributionKit postbacks على مستوى التثبيت | conversion values تحتاج كودًا داخل التطبيق؛ لا نستخدمها في Phase 1 إلا بعد مراجعة PD-16 |
| الاحتفاظ والجلسات | App Store Connect (فقط من المستخدمين الذين وافقوا على مشاركة التحليلات مع المطورين) | عينة منحازة؛ للاتجاه فقط |
| الأعطال | تقارير Apple (Xcode Organizer) من المستخدمين الموافقين | آلية نظام التشغيل؛ يجب ذكرها في سياسة الخصوصية |
| التقييم ونسبة المراجعات السلبية وأسبابها | المتجر + تصنيف يدوي بنفس تصنيف بحثنا | **الهدف:** نسبة السلبي أقل من 15% (أفضل منافس في عينتنا) |
| الإيرادات واسترداد الأموال | App Store Connect Sales & Trends | |
| تذاكر الدعم لكل 1,000 تنزيل | صندوق الدعم (يدوي) | |
| زيارات الموقع والاشتراك في القائمة | أداة cookieless مُفصح عنها | |
| **(جديد) موقعنا مقابل السوق** | AppMonkey (`get_app` لتطبيقنا بعد الإطلاق + 3 منافسين، شهريًا، ≤10 استعلامات) | خارجي ومن نموذج؛ لا يحل محل App Store Connect. **الهدف بعد 6 أشهر:** دخول الطبقة الوسطى (≥ 28K$ وسطيًا شهريًا حسب AppMonkey)، أي مستوى KYMS. هذا مرجع مقارنة، لا وعد |
| **(جديد) مراقبة المنافسين** | AppMonkey `revenue_trend` لـ Vaultaire وObscura شهريًا (2 استعلام) | هل تنمو رسالة "privacy-first" عند غيرنا؟ |

**المقايضات:** لن نعرف رحلة كل مستخدم، ولا القيمة الدائمة (LTV) لكل قناة، ولا أي شاشة يترك فيها المستخدمون التطبيق. التعويض: Custom Product Pages لكل قناة، وروابط campaign tokens، واختبارات جغرافية وزمنية (تشغيل قناة في سوق وإيقافها في آخر)، والمراجعات والدعم كأهم إشارة جودة، واستبيان اختياري لا يرسل شيئًا تلقائيًا. التعلم من الإعلانات سيكون أبطأ وأغلى قليلًا، وهذا ثمن نقبله لأنه جزء من الوعد.

## 18. المخاطر

| الخطر | الاحتمال | الأثر | التخفيف |
|---|---|---|---|
| أن نُصنف مع تطبيقات "أخفِ صورك عن شريكك" والمحتوى الجنسي | عالٍ | عالٍ | لغة وصور مختلفة تمامًا (عائلة، سفر، مستندات)؛ لا كلمات secret/decoy/intruder؛ إرشادات صارمة لصناع المحتوى |
| ادعاء "لن تفقد صورك عند تغيير الهاتف" قبل التحقق من P-022 | متوسط | عالٍ جدًا | الادعاء مشروط بالتحقق؛ صياغة "designed to" قبل ذلك؛ ذكر حدود iCloud المجانية (5 GB) |
| Vaultaire أو PPV يتبنيان "مجاني دائمًا" | متوسط | متوسط | السبق بالتعهد العلني المؤرخ؛ التنفيذ هو الدليل لا الشعار |
| فقدان المستخدمين لعبارة الاسترداد (33 كلمة SLIP-39) ومراجعات "locked out" | متوسط | عالٍ | تبسيط الإعداد، شاشة جاهزية الاسترداد، محتوى تعليمي، دعم سريع |
| بطء اكتشاف الأخطاء بلا telemetry | عالٍ | متوسط | TestFlight واسع، قراءة يومية للمراجعات، تصدير تشخيصي يدوي (PD-16) |
| ملصق "Data Not Collected" غير دقيق بسبب الدعم أو الموقع | منخفض | عالٍ | مراجعة قانونية للملصق قبل الإطلاق |
| رفض أو تقييد إعلانات الفئة في Meta/TikTok | متوسط | منخفض | ASA أولًا |
| عدم وضوح التسعير (PD-18: العمل المفتوح) | عالٍ | متوسط | تحديد ما هو مدفوع قبل T−8 أسابيع |
| حساسية ثقافية في السوق العربي حول "الصور الخاصة" | متوسط | متوسط | التموضع حول الذكريات والمستندات وانتقال الهاتف |
| طلبات المستخدمين لميزات decoy/duress | عالٍ | منخفض | رد معد مسبقًا: هدف طويل المدى (PD-26) بلا وعد زمني |
| **(جديد) تركّز السوق:** PPV نحو 73% من إيرادات المجال، وPPV + Keepsafe نحو 90% | مؤكد (حسب AppMonkey) | عالٍ | لا نستهدف حصة PPV؛ نستهدف الطبقة الوسطى (28K–150K$) والتطبيقات القديمة غير المحدّثة (43% من المجال) |
| **(جديد) رسالة "privacy-first" لم تُثبت تجاريًا:** الجدد الأربعة يربحون أقل من 3K$ شهريًا مجتمعين | عالٍ | عالٍ | لا نبيع "الخصوصية" وحدها؛ نبيع "صورك لا تُحتجز ولا تضيع" (PD-18 + P-022)، وهي الألم الأكبر في المراجعات |
| **(جديد) الجيران الأقرب يسوّقون decoy و"Panic PIN"** (Obscura، Inner Gallery) | مؤكد | متوسط | تمييز صريح في صفحة Security & limits: لماذا لا نقدم decoy الآن (PD-26)؛ لا مقارنات بالأسماء |
| **(جديد) الاشتراك الأسبوعي يربح في المجال** (App Lock ‏150K$) ويُغري بنسخه | متوسط | عالٍ | خيارات 13.1 تستبعد الأسبوعي صراحة |
| **(جديد) بيانات Meta ما زالت مجهولة** | مؤكد | منخفض | 4 استعلامات AppMonkey الشهر القادم؛ القرار في الشهر 4 لا قبله |
| **(جديد) عدم اتساق أرقام AppMonkey** بين `get_app` و`analyze_niche` للتطبيق نفسه | مؤكد | منخفض | نستخدم النطاقات لا النقاط؛ `get_app` لكل تطبيق؛ لا قرار يعتمد على فرق أقل من 2× |

## 19. أهم 5 إجراءات

**محدّثة في 2026-11-28 بعد بيانات AppMonkey.**

1. **تحقق من P-022 (النقل لهاتف جديد) على أجهزة حقيقية** قبل أي ادعاء. هذه هي الرسالة الأقوى وهي أيضًا الأخطر، ومراجعة Vaultaire ("lost everything") تثبت ذلك. (بلا تغيير)
2. **قرر التسعير من خيارات 13.1 قبل T−8 أسابيع**، واكتبه في صفحة "تعهد الوصول" (PD-18) مع الحقوق الخمسة المجانية. اجعل التعهد أول لقطة شاشة وأول جملة في كل حملة. (جديد: كان خطرًا مفتوحًا، والآن لدينا أرقام المنافسين.)
3. **اعتمد إعداد ASO الجديد** (`AegisVault: Photo Vault, Files` / `Private photos, never lost`)، وأنشئ حساب Apple Ads الآن لقراءة popularity لـ "photo vault" و"private photo vault" و"hide photos" قبل التثبيت النهائي، وجهّز 4 Custom Product Pages.
4. **استهدف الطبقة الوسطى لا PPV:** حوّل بحث الـ 1,429 مراجعة إلى تقرير عام، واكتب مقالات تغيير الهاتف والتصدير والاشتراكات، وقِس موقعنا بعد الإطلاق بـ AppMonkey شهريًا مقابل KYMS وSafe Lock.
5. **اكتب دليل العلامة (Brand guardrails)** قبل أي تواصل مع صناع محتوى، وأضف إليه: لا decoy، لا "Panic"، لا صور جنسية الإيحاء، لا اشتراك أسبوعي، لا مقارنة بأسماء المنافسين (Obscura وInner Gallery وApp Lock أمثلة على ما نتجنبه).

**متابعة صغيرة:** الشهر القادم، 4 استعلامات AppMonkey لـ Meta (Keepsafe وPPV).
