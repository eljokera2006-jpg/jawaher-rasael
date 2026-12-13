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
