# مصادر نصوص المكتبة وترخيصها

الملف ده سجل لكل نص اتحط في الموقع، منين اتاخد بالظبط، وهل اتأكد ولا لأ.
آخر تحديث: ١٣ ديسمبر ٢٠٢٦.

## الخلاصة

- كل النصوص الجديدة اتسحبت من مستودعات مشروع **OpenITI** على GitHub (فرع `master`)، والملفات المحفوظة **مطابقة بالهاش** لملفات إصدار OpenITI الموسوم **v2025.1.9** في مستودع `OpenITI/RELEASE`.
- إصدار **v2025.1.9** منشور على Zenodo: <https://zenodo.org/records/17767721> (DOI: 10.5281/zenodo.17767721)، ومكتوب عليه ترخيص **CC BY-NC-SA 4.0**.
- **مهم:** الملفات النصية نفسها مفيهاش سطر ترخيص جواها، والمستودعات (0750AH/0775AH/0250AH/0625AH) مفيهاش ملف LICENSE. فالترخيص المذكور هو ترخيص الإصدار على Zenodo، ولازم يتأكد لكل ملف على حدة قبل أي استخدام تجاري.
- **الموقع مفيش عليه إعلانات ولا أي تحصيل على النصوص دي.**

## جدول الملفات

| الكتاب في الموقع | الملف الأصلي في OpenITI | المستودع والكوميت | blob SHA-1 | SHA-256 للملف المسحوب |
| --- | --- | --- | --- | --- |
| `books/majmu-01..35.json` | `data/0728IbnTaymiyya/0728IbnTaymiyya.MajmucFatawa/0728IbnTaymiyya.MajmucFatawa.Shamela0007289-ara1` | `OpenITI/0750AH` @ `ba5be3fa48bd0787c636982937df1a3da102b5af` | `a5cc08d4e11bcccc26cd8c8b027658a2357b5815` | `411bb82b015f9a6099bf917fd9d7ec1d5c4bded2a6ce50fe7c6560a6aaef1b7b` |
| `books/zad-01..05.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.ZadMacad/0751IbnQayyimJawziyya.ZadMacad.Shamela0021713-ara1` | `OpenITI/0775AH` @ `6abbc68e11b268171fdcd86b571ee6e262edce4c` | `8bf9be849cd948c65d8a850ab0e4b230a2282bba` | `dd84cbf058cb192f10d9c8bc617a5ad6b43b69b840cc3fb4fabb8574568e0d8a` |
| `books/ighatha-01..02.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.IghathatLahfan/0751IbnQayyimJawziyya.IghathatLahfan.Shamela0011688-ara1` | `OpenITI/0775AH` @ `6abbc68e11b268171fdcd86b571ee6e262edce4c` | `8091ea35b5884a31d8d61466d242c0283a50d78d` | `316ae6d591f2c68bd833889b274c0a1c2ad89685e673eb44f8f211af4e5a2e38` |
| `books/sawaiq-01..04.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.SawaciqMursala/0751IbnQayyimJawziyya.SawaciqMursala.Shamela0007345-ara1` | `OpenITI/0775AH` @ `6abbc68e11b268171fdcd86b571ee6e262edce4c` | `e4ab88cb7cd6bb044505d72506b51a5878d55e28` | `dd016dc5ee38ffb2b58ee73fa409ee03ffa7853ed8e7010f13b55ed3576a3fd0` |
| `books/radd.json` | `data/0241IbnHanbal/0241IbnHanbal.RaddCalaZanadiqa/0241IbnHanbal.RaddCalaZanadiqa.Shamela0007623-ara1.completed` | `OpenITI/0250AH` @ `f696aad3d7ebc3c4fcaf0ef9f8fd6d17df736797` | `9bb6b476aed0e4d4603c516cd28a759b57a301cc` | `795f4043b583678ded53422b7314cfed663834022cc597913be1ece8530c7556` |
| `fiqh/*.json` (أبواب الفقه) | `data/0620IbnQudamaMaqdisi/0620IbnQudamaMaqdisi.Mughni/0620IbnQudamaMaqdisi.Mughni.Shamela0008463-ara1` | `OpenITI/0625AH` @ `b342ddefaa277e3b0e21c1f4cb82be8733d65cf1` | `2bd0a84d1ced5c59af36f79b1d4f48412fe13fe6` | `8719d6a3d5596768724a13773a206c619f8feb5cfa487a0eeb1a91aabfcc0ba9` |

روابط السحب المباشرة اتبنت بالشكل ده:

```
https://raw.githubusercontent.com/OpenITI/<repo>/master/<path>
```

مثال مجموع الفتاوى:
<https://raw.githubusercontent.com/OpenITI/0750AH/master/data/0728IbnTaymiyya/0728IbnTaymiyya.MajmucFatawa/0728IbnTaymiyya.MajmucFatawa.Shamela0007289-ara1>

## الطبعة اللي النص جاي منها (زي ما هي مكتوبة في ترويسة الملف)

| الكتاب | النسخة/الطبعة |
| --- | --- |
| مجموع الفتاوى | تحقيق عبد الرحمن بن محمد بن قاسم — مجمع الملك فهد لطباعة المصحف الشريف، المدينة النبوية، ١٤١٦هـ/١٩٩٥م — نسخة المكتبة الشاملة رقم ٧٢٨٩ |
| زاد المعاد في هدي خير العباد | مؤسسة الرسالة، بيروت — مكتبة المنار الإسلامية، الكويت، الطبعة السابعة والعشرون، ١٤١٥هـ/١٩٩٤م — نسخة المكتبة الشاملة رقم ٢١٧١٣ |
| إغاثة اللهفان من مصايد الشيطان | تحقيق محمد حامد الفقي — مكتبة المعارف، الرياض — نسخة المكتبة الشاملة رقم ١١٦٨٨ |
| الصواعق المرسلة في الرد على الجهمية والمعطلة | تحقيق علي بن محمد الدخيل الله — دار العاصمة، الرياض، الطبعة الأولى ١٤٠٨هـ — نسخة المكتبة الشاملة رقم ٧٣٤٥ |
| الرد على الجهمية والزنادقة | تحقيق صبري بن سلامة شاهين — دار الثبات للنشر والتوزيع، الرياض، الطبعة الأولى ١٤٢٤هـ — نسخة المكتبة الشاملة رقم ٧٦٢٣ |
| المغني لابن قدامة | مكتبة القاهرة، ١٣٨٨هـ/١٩٦٨م — نسخة المكتبة الشاملة رقم ٨٤٦٣ |

## اللي اتعمل في النص

- النص اتحوّل من صيغة OpenITI النصية (mARkdown) لملفات JSON، واتقسّم لفصول وأجزاء، واتشالت علامات الصفحات والأسطر (زي `PageV01P035` و`ms0001` و`~~`).
- **كلام العلماء نفسه ما اتغيّرش** — مفيش تحرير ولا تلخيص ولا تصحيح. أي رقم حاشية أو خطأ مطبعي موجود في النسخة الأصلية موجود زي ما هو.
- عناوين الفصول إما من عناوين النسخة الأصلية، أو «صفحة كذا» لما يكون العنوان الأصلي ناقص.

## حالة الترخيص

- ملفات الإصدار v2025.1.9 على Zenodo مكتوب عليها **CC BY-NC-SA 4.0** (نسب المصنف، غير تجاري، المشاركة بالمثل).
- الملفات النصية نفسها مفيهاش سطر ترخيص، والمستودعات مفيهاش LICENSE، فمش بننسب ترخيص الإصدار لكل كتاب على حدة كأنه مؤكد.
- قبل أي استخدام تجاري للنصوص دي (إعلانات على صفحات الكتب، بيع، اشتراك) لازم يتأكد الترخيص لكل ملف على حدة، أو النص يتبدّل بنسخة مسموحة.

## تلاوات المسجد الحرام (الصوت)

- المصدر: موقع **تلاوات الحرمين** <https://tilawatalharamain.com> (كاتالوج «المصحف — سور مكتملة من الحرم»).
- **عبدالله الجهني**: «مصحف الشيخ عبدالله الجهني من المسجد الحرام» — ١١٤ سورة، الملفات على `media.altilawat.com`. اتأكدت من كل الـ١١٤ رابط: كلها بترجع 206 و`audio/mpeg`.
- **ياسر الدوسري**: «مصحف للشيخ ياسر الدوسري من المسجد الحرام» — اتأكدت من ٨٥ سورة (منها تسجيلات مكي ١٤٤٥ على `haramain.smart-fingers.com`). باقي السور بتشتغل بالمرتل من mp3quran، وأي رابط على استضافة `top4top` اتشال ومش مستخدم.
- **مش منشور**: السديس (الـ١١٤ المتاحة مرتلة من إنتاج رئاسة الحرمين، مش تسجيل حرم)، بندر بليلة (ملفاته على `top4top` وسورة منها ميتة)، ماهر المعيقلي (مفيش مصحف حرم كامل ١١٤ سورة). التلاتة دول لسه على المرتل.
- الاستماع آية بآية («اسمع وتابع») لسه بيستخدم نسخ everyayah المرتلة، لأن مفيش نسخ آية-بآية من تسجيلات الحرم.

## صوت الأذان الكامل

- `adhan-full.mp3` — أذان كامل (٢:١٣ دقيقة) من مكتبة islamcan.com: <https://www.islamcan.com/audio/adhan/azan1.mp3>
- الملف القديم `adhan.mp3` (٧ ثواني، «الله أكبر الله أكبر») سايبه في المستودع لكن الموقع مش بيستخدمه خلاص.

## إضافات ١٦ ديسمبر ٢٠٢٦ (المكتبة + العقيدة)

| الكتاب في الموقع | الملف الأصلي في OpenITI |
| --- | --- |
| `books/qahtani.json` | `data/0378IbnSalihQahtani/0378IbnSalihQahtani.QasidaNuniyya/...JK001201-ara1` |
| `books/lumca.json` | `data/0620IbnQudamaMaqdisi/0620IbnQudamaMaqdisi.LumcatIctiqad/...JK000352-ara1` |
| `books/fawaid.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.Fawaid/...JK000060-ara1` |
| `books/badai.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.BadaicFawaid/...JK000064-ara1` |
| `books/tabuk.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.RisalaTabukiyya/...JK000058-ara1` |
| `books/fawaidh.json` | `data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.FawaidHadithiyya/...ShamAY0034405-ara1` |
| `books/cubudiyya.json` | `data/0728IbnTaymiyya/0728IbnTaymiyya.Cubudiyya/...Shamela0022647-ara1` |
| `books/iqtida.json` | `data/0728IbnTaymiyya/0728IbnTaymiyya.IqtidaSirat/...JK000367-ara1` |

## فتاوى الموقع (`fatawa/`)

- فتاوى ابن باز: ١٨٬٤٥٠ فتوى من قاعدة بيانات موقع binbaz.org.sa (مستودع `rn0x/binbaz_database`، رخصة MIT) — النصوص منقولة كما هي، وكل فتوى معاها رابطها الأصلي.
- فتاوى ابن عثيمين: ٥٠٦ فتوى من الموقع الرسمي `binothaimeen.net` (النسخة القديمة `old.binothaimeen.net`)، وكل فتوى معاها رابطها.
- فتاوى الشيخ صالح الفوزان: لسه — موقعه الرسمي `alfawzan.af.org.sa` بيرجّع «Account Suspended» وقت التجهيز.
| `books/minhaj.json` | `data/0728IbnTaymiyya/0728IbnTaymiyya.MinhajSunna/...JK000365-ara1` |
| `books/wasitiyya.json` | `data/0728IbnTaymiyya/0728IbnTaymiyya.CaqidaWasitiyya` |
| `books/tahawiyya.json` | `data/0792SadrDinIbnAbiCizzAdhraci/0792SadrDinIbnAbiCizzAdhraci.SharhCaqidaTahawiyya` |
| `books/lataif.json` | `data/0795IbnRajabHanbali/0795IbnRajabHanbali.LataifMacarif` |
| `books/ikhtiyar.json` | `data/0795IbnRajabHanbali/0795IbnRajabHanbali.IkhtiyarUla` |
| `books/takhwif.json` | `data/0795IbnRajabHanbali/0795IbnRajabHanbali.TakhwifMinNar` |
| `books/kashf.json` | `data/0795IbnRajabHanbali/0795IbnRajabHanbali.KashfKurba` |

## تبويب التاريخ الإسلامي (١٦ ديسمبر ٢٠٢٦)

- فترات الخلافة الراشدة وبداية الأموية من «البداية والنهاية» لابن كثير، طبعة دار هجر (تحقيق التركي)، من نسخة المكتبة الشاملة: <https://shamela.ws/book/4445>
- السحب من الصفحات ٥٢٨٦–٦٤٢٠ (سنوات ١١هـ إلى ٤٩هـ). الفصول مقسّمة على سنوات الكتاب نفسه («ثم دخلت سنة ...»)، والفترات على الخلافة.
- نسخ OpenITI من البداية والنهاية ناقصة (مجلدات متفرقة)، فاتستخدمت نسخة الشاملة الكاملة بدلها.

## فتاوى الفوزان (١٦ ديسمبر ٢٠٢٦)

- «مجموع فتاوى فضيلة الشيخ صالح بن فوزان» — نسخة المكتبة الشاملة: <https://shamela.ws/book/8612> (مجلدان، ٦٧٠ صفحة، ٨١٤ فتوى سؤال/جواب).
- ملاحظة: «المنتقى من فتاوى الفوزان» (thahabi.org/book/13711) ماكانش متاح وقت الإضافة — الموقع بيرجع 503، وketabonline/turath مافيهمش نص كامل قابل للسحب. لو رجع متاح نضيفه جنب المجموع.

## أرقام المجلدات والصفحات (١٦ ديسمبر ٢٠٢٦)

- ملفات الكتب دلوقتي فيها حقل `pages` لكل فصل: رقم المجلد/الصفحة المطبوعة مأخوذ من علامات `PageVxxPyyy` الموجودة في نسخ OpenITI الأصلية.
- الكتب اللي اتضاف لها الحقل: `hist-pre`, `hist-umawi2`, `hist-abbasid`, `hist-late`, `siyar-1..7`.
- باقي كتب المكتبة لسه من غير أرقام صفحات (مفيش علامات صفحات في النسخ اللي بنيت منها) — محتاجة إعادة استخراج من مصدر فيه ترقيم.

- **المنتقى من فتاوى الفوزان** (٩٤٨ فتوى جديدة، مجلدات ١-٥): كتاب جامع الكتب الإسلامية https://ketabonline.com/ar/books/16747 — مصدره المعلن «المكتبة الشاملة الذهبية» (نفس مصدر thahabi.org/book/13711 اللي كان واقع)، ١٣٣٨ صفحة، واتحمّل من ملف البيانات الرسمي https://s2.ketabonline.com/books/16747/16747.data.zip
  - سبب التبديل: thahabi.org رجع 503 (تطبيق Coolify متوقف) يومي ١٧ و١٨ ديسمبر.
  - التحقق: ٣ فتاوى قُورنت بنصوص مستقلة (موقع الشيخ alfawzan.af.org.sa/node/8890، shamela.ws/book/8612/43، islamway.net/fatwa/6767، islamarchive.cc/ketab_content/70181/p-42) وطلعت مطابقة حرفيًا.
