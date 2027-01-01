
"use strict";

// ==========================================
// 1) إعدادات الموقع
// ==========================================

const API_QURAN = "https://api.alquran.cloud/v1";
const HADITH_API = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";

const TAFSIR_BASE =
  "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir";

const TAFSIR_STORAGE_KEY = "temon_saved_tafsir_v1";
const HADITH_BATCH_SIZE = 300;

// تم تصحيح معرفات الكتب لتتوافق مع API الحديث
const BOOKS = [
  { id: "ara-bukhari", name: "صحيح البخاري" },
  { id: "ara-muslim", name: "صحيح مسلم" },
  { id: "ara-abudawud", name: "سنن أبي داود" },
  { id: "ara-tirmidhi", name: "جامع الترمذي" },
  { id: "ara-nasai", name: "سنن النسائي" },
  { id: "ara-ibnmajah", name: "سنن ابن ماجه" }
];
const TAFSIR_NAMES = {
  "ar-tafsir-muyassar": "التفسير الميسر",
  "ar-tafsir-ibn-kathir": "تفسير ابن كثير",
  "ar-tafsir-al-baghawi": "تفسير البغوي",
  "ar-tafseer-al-saddi": "تفسير السعدي",
  "ar-tafseer-al-qurtubi": "تفسير القرطبي"
};

const adhkar = [
  "سبحان الله وبحمده، سبحان الله العظيم",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
  "اللهم صل وسلم على نبينا محمد ﷺ",
  "أستغفر الله وأتوب إليه",
  "لا حول ولا قوة إلا بالله",
  "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر",
  "اللهم أعني على ذكرك وشكرك وحسن عبادتك",
  "رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا",
  "اللهم إني أسألك العفو والعافية",
  "اللهم اغفر لي ولوالدي وللمؤمنين"
];

const el = id => document.getElementById(id);

let allAyahs = [];
let currentAyahs = [];
let currentSurah = null;
let searchTimer = null;
let selectedTafsir = "ar-tafsir-muyassar";


// ==========================================
// 2) دوال مساعدة
// ==========================================

function message(node, text) {
  if (node) node.textContent = text;
}

async function fetchJSON(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" }
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("استجابة غير صالحة من مصدر البيانات.");
  }

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `HTTP ${response.status}`
    );
  }

  return data;
}

function normalizeArabic(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function scrollToSection(id) {
  el(id)?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

window.scrollToSection = scrollToSection;

el("year").textContent = String(new Date().getFullYear()).replace(/[0-9]/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);


// ==========================================
// 3) الساعة والتاريخ
// ==========================================

let dateCycle = 0;
let brandArabic = true;

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const WEEKDAYS_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const HIJRI_MONTHS_AR = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];

// الحالة الإنجليزية الوحيدة المسموح بيها: التاريخ الميلادي في الشريط السفلي
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const arDigits = value => String(value).replace(/[0-9]/g, digit => AR_DIGITS[Number(digit)]);

// اسم السورة بييجي من الـAPI مكتوب «سُورَةُ الفَاتِحَةِ»، فبنشيل البادئة والتشكيل
const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

function cleanSurahName(raw) {
  return String(raw || "")
    .replace(ARABIC_MARKS, "")
    .replace(/\u0671/g, "ا")
    .replace(/^\s*سورة\s*/, "")
    .trim();
}

function surahDisplayName(raw) {
  const name = cleanSurahName(raw);
  return name ? "سورة " + name : "سورة";
}

// وقت القاهرة: بنقرأ الأرقام بس من المتصفح (لو عرف)، والتنسيق العربي بنعمله بإيدينا
function cairoNow() {
  const now = new Date();

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(now);

    const get = type => parts.find(part => part.type === type)?.value;

    const year = Number(get("year"));
    const month = Number(get("month"));
    const day = Number(get("day"));
    const hour = Number(get("hour")) % 24;
    const minute = Number(get("minute"));

    if ([year, month, day, hour, minute].every(Number.isFinite)) {
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      return { year, month, day, hour, minute, weekday };
    }
  } catch (error) {
    // متصفح قديم؟ نكمل بالتوقيت المحلي
  }

  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    weekday: now.getDay()
  };
}

function formatArabicTime(hours, minutes) {
  const period = hours < 12 ? "ص" : "م";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return arDigits(hour12) + ":" + arDigits(String(minutes).padStart(2, "0")) + " " + period;
}

// حساب هجري احتياطي (لو مواقيت الصلاة وقعت) — من غير Intl
function hijriFallback(year, month, day) {
  const jd =
    Math.floor((1461 * (year + 4800 + Math.floor((month - 14) / 12))) / 4) +
    Math.floor((367 * (month - 2 - 12 * Math.floor((month - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((year + 4900 + Math.floor((month - 14) / 12)) / 100)) / 4) +
    day - 32075;

  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  let l2 = l - 10631 * n + 354;

  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);

  l2 = l2 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;

  const hijriMonth = Math.floor((24 * l2) / 709);
  let hijriDay = l2 - Math.floor((709 * hijriMonth) / 24) - 1; // معايرة على أم القرى
  let monthIndex = hijriMonth;
  let hijriYear = 30 * n + j - 30;

  if (hijriDay < 1) {
    monthIndex -= 1;
    if (monthIndex < 1) {
      monthIndex = 12;
      hijriYear -= 1;
    }
    hijriDay = 30;
  }

  return { day: hijriDay, month: monthIndex, year: hijriYear };
}

function updateClock() {
  const now = cairoNow();
  const node = el("clock");
  if (node) node.textContent = formatArabicTime(now.hour, now.minute);
}

// بنقرا مواقيت الصلاة بأمان لو لسه ما اتحمّلتش (أو لسه معرّفة تحت)
function currentPrayerTimings() {
  try {
    return prayerTimings;
  } catch (error) {
    return null;
  }
}

function updateDate() {
  const node = el("tickerDate");
  if (!node) return;

  const now = cairoNow();
  const weekday = WEEKDAYS_AR[now.weekday] || "";
  const cycle = dateCycle % 3;

  if (cycle === 0) {
    // هجري
    const timingsNow = currentPrayerTimings();
    const api = timingsNow && timingsNow.date && timingsNow.date.hijri;

    let day;
    let monthName;
    let year;

    if (api && api.month && api.month.ar) {
      day = api.day;
      monthName = api.month.ar;
      year = api.year;
    } else {
      const computed = hijriFallback(now.year, now.month, now.day);
      day = computed.day;
      monthName = HIJRI_MONTHS_AR[computed.month - 1] || "";
      year = computed.year;
    }

    node.textContent = weekday + " " + arDigits(day) + " " + monthName + " " + arDigits(year) + " هـ";
    node.lang = "ar";
    node.dir = "rtl";
  } else if (cycle === 1) {
    // ميلادي عربي
    node.textContent = weekday + " " + arDigits(now.day) + " " + MONTHS_AR[now.month - 1] + " " + arDigits(now.year);
    node.lang = "ar";
    node.dir = "rtl";
  } else {
    // ميلادي إنجليزي (الحالة الوحيدة المسموح بيها)
    node.textContent = (WEEKDAYS_EN[now.weekday] || "") + ", " + now.day + " " + (MONTHS_EN[now.month - 1] || "") + " " + now.year;
    node.lang = "en";
    node.dir = "ltr";
  }

  dateCycle++;
}

function flipBrand() {
  const brand = el("tickerBrand");
  if (!brand) return;

  brand.textContent = brandArabic
    ? "جواهر في رسائل"
    : "Jawaher Fe Rasaeal";

  brandArabic = !brandArabic;
}

updateClock();
updateDate();

setInterval(updateClock, 1000);
setInterval(updateDate, 10000);
setInterval(flipBrand, 10000);


// ==========================================
// 4) الشريط المتحرك المتصل
// ==========================================

const tickerPhrases = [
  "قال ﷺ: «فطوبى للغرباء»",
  "سبحان الله وبحمده",
  "سبحان الله العظيم",
  "لا إله إلا الله وحده لا شريك له",
  "اللهم صل وسلم على نبينا محمد ﷺ",
  "أستغفر الله وأتوب إليه",
  "لا حول ولا قوة إلا بالله",
  "حسبنا الله ونعم الوكيل",
  "اللهم أعنا على ذكرك وشكرك وحسن عبادتك",
  "الحمد لله رب العالمين"
];

let tickerResizeTimer;

function createTickerSegment() {
  const segment = document.createElement("div");
  segment.className = "ticker-segment";

  tickerPhrases.forEach(text => {
    const span = document.createElement("span");
    span.textContent = text;
    segment.appendChild(span);

    const separator = document.createElement("span");
    separator.className = "ticker-sep";
    separator.setAttribute("aria-hidden", "true");
    separator.textContent = "✦";
    segment.appendChild(separator);
  });

  return segment;
}

function buildTicker() {
  const track = el("tickerTrack");
  const viewport = document.querySelector(".ticker");

  if (!track || !viewport) return;

  track.replaceChildren();

  // نص الشريط: مجموعة أذكار، وبنكررها لحد ما تعدّي عرض الشاشة
  const half = document.createElement("div");
  half.className = "ticker-half";
  track.appendChild(half);

  let safety = 0;

  do {
    half.appendChild(createTickerSegment());
    safety++;
  } while (half.scrollWidth < viewport.clientWidth + 200 && safety < 30);

  // نسخة مطابقة تمامًا: الحركة بتلف من غير ما تقف ومن غير نقلة
  track.appendChild(half.cloneNode(true));

  const width = half.getBoundingClientRect().width;
  const duration = Math.max(18, width / 55);

  track.style.setProperty("--ticker-duration", duration + "s");

  track.style.animation = "none";
  void track.offsetWidth;
  track.style.animation = "";
}

buildTicker();

window.addEventListener("resize", () => {
  clearTimeout(tickerResizeTimer);

  tickerResizeTimer = setTimeout(buildTicker, 200);
});


// ==========================================
// 5) الأذكار
// ==========================================

function buildAdhkar() {
  const container = el("adhkarList");
  container.replaceChildren();

  adhkar.forEach(text => {
    const item = document.createElement("div");

    item.className = "adhkar-item";
    item.textContent = text;
    item.title = "اضغط لنسخ الذكر";

    item.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);

        const oldText = item.textContent;
        item.textContent = "تم النسخ ✓";

        setTimeout(() => {
          item.textContent = oldText;
        }, 1200);

      } catch {
        alert(text);
      }
    });

    container.appendChild(item);
  });
}

buildAdhkar();


// ==========================================
// 6) حركة العنوان
// ==========================================

// العنوان في الشريط العلوي بقى ثابت (الحركة كانت بتخلي الشريط يرمش)


// ==========================================
// 7) تحميل القرآن الكريم
// ==========================================

// أسماء السور محفوظة جوه السكربت عشان قائمة الاختيار تظهر فورًا بدون تحميل نص القرآن
const SURAH_NAMES = [
  "سُورَةُ ٱلْفَاتِحَةِ",
  "سُورَةُ البَقَرَةِ",
  "سُورَةُ آلِ عِمۡرَانَ",
  "سُورَةُ النِّسَاءِ",
  "سُورَةُ المَائـِدَةِ",
  "سُورَةُ الأَنۡعَامِ",
  "سُورَةُ الأَعۡرَافِ",
  "سُورَةُ الأَنفَالِ",
  "سُورَةُ التَّوۡبَةِ",
  "سُورَةُ يُونُسَ",
  "سُورَةُ هُودٍ",
  "سُورَةُ يُوسُفَ",
  "سُورَةُ الرَّعۡدِ",
  "سُورَةُ إِبۡرَاهِيمَ",
  "سُورَةُ الحِجۡرِ",
  "سُورَةُ النَّحۡلِ",
  "سُورَةُ الإِسۡرَاءِ",
  "سُورَةُ الكَهۡفِ",
  "سُورَةُ مَرۡيَمَ",
  "سُورَةُ طه",
  "سُورَةُ الأَنبِيَاءِ",
  "سُورَةُ الحَجِّ",
  "سُورَةُ المُؤۡمِنُونَ",
  "سُورَةُ النُّورِ",
  "سُورَةُ الفُرۡقَانِ",
  "سُورَةُ الشُّعَرَاءِ",
  "سُورَةُ النَّمۡلِ",
  "سُورَةُ القَصَصِ",
  "سُورَةُ العَنكَبُوتِ",
  "سُورَةُ الرُّومِ",
  "سُورَةُ لُقۡمَانَ",
  "سُورَةُ السَّجۡدَةِ",
  "سُورَةُ الأَحۡزَابِ",
  "سُورَةُ سَبَإٍ",
  "سُورَةُ فَاطِرٍ",
  "سُورَةُ يسٓ",
  "سُورَةُ الصَّافَّاتِ",
  "سُورَةُ صٓ",
  "سُورَةُ الزُّمَرِ",
  "سُورَةُ غَافِرٍ",
  "سُورَةُ فُصِّلَتۡ",
  "سُورَةُ الشُّورَىٰ",
  "سُورَةُ الزُّخۡرُفِ",
  "سُورَةُ الدُّخَانِ",
  "سُورَةُ الجَاثِيَةِ",
  "سُورَةُ الأَحۡقَافِ",
  "سُورَةُ مُحَمَّدٍ",
  "سُورَةُ الفَتۡحِ",
  "سُورَةُ الحُجُرَاتِ",
  "سُورَةُ قٓ",
  "سُورَةُ الذَّارِيَاتِ",
  "سُورَةُ الطُّورِ",
  "سُورَةُ النَّجۡمِ",
  "سُورَةُ القَمَرِ",
  "سُورَةُ الرَّحۡمَٰن",
  "سُورَةُ الوَاقِعَةِ",
  "سُورَةُ الحَدِيدِ",
  "سُورَةُ المُجَادلَةِ",
  "سُورَةُ الحَشۡرِ",
  "سُورَةُ المُمۡتَحنَةِ",
  "سُورَةُ الصَّفِّ",
  "سُورَةُ الجُمُعَةِ",
  "سُورَةُ المُنَافِقُونَ",
  "سُورَةُ التَّغَابُنِ",
  "سُورَةُ الطَّلَاقِ",
  "سُورَةُ التَّحۡرِيمِ",
  "سُورَةُ المُلۡكِ",
  "سُورَةُ القَلَمِ",
  "سُورَةُ الحَاقَّةِ",
  "سُورَةُ المَعَارِجِ",
  "سُورَةُ نُوحٍ",
  "سُورَةُ الجِنِّ",
  "سُورَةُ المُزَّمِّلِ",
  "سُورَةُ المُدَّثِّرِ",
  "سُورَةُ القِيَامَةِ",
  "سُورَةُ الإِنسَانِ",
  "سُورَةُ المُرۡسَلَاتِ",
  "سُورَةُ النَّبَإِ",
  "سُورَةُ النَّازِعَاتِ",
  "سُورَةُ عَبَسَ",
  "سُورَةُ التَّكۡوِيرِ",
  "سُورَةُ الانفِطَارِ",
  "سُورَةُ المُطَفِّفِينَ",
  "سُورَةُ الانشِقَاقِ",
  "سُورَةُ البُرُوجِ",
  "سُورَةُ الطَّارِقِ",
  "سُورَةُ الأَعۡلَىٰ",
  "سُورَةُ الغَاشِيَةِ",
  "سُورَةُ الفَجۡرِ",
  "سُورَةُ البَلَدِ",
  "سُورَةُ الشَّمۡسِ",
  "سُورَةُ اللَّيۡلِ",
  "سُورَةُ الضُّحَىٰ",
  "سُورَةُ الشَّرۡحِ",
  "سُورَةُ التِّينِ",
  "سُورَةُ العَلَقِ",
  "سُورَةُ القَدۡرِ",
  "سُورَةُ البَيِّنَةِ",
  "سُورَةُ الزَّلۡزَلَةِ",
  "سُورَةُ العَادِيَاتِ",
  "سُورَةُ القَارِعَةِ",
  "سُورَةُ التَّكَاثُرِ",
  "سُورَةُ العَصۡرِ",
  "سُورَةُ الهُمَزَةِ",
  "سُورَةُ الفِيلِ",
  "سُورَةُ قُرَيۡشٍ",
  "سُورَةُ المَاعُونِ",
  "سُورَةُ الكَوۡثَرِ",
  "سُورَةُ الكَافِرُونَ",
  "سُورَةُ النَّصۡرِ",
  "سُورَةُ المَسَدِ",
  "سُورَةُ الإِخۡلَاصِ",
  "سُورَةُ الفَلَقِ",
  "سُورَةُ النَّاسِ"
];

let quranLoad = null;

async function ensureQuranLoaded() {
  if (allAyahs.length) return true;
  if (quranLoad) return quranLoad;

  quranLoad = loadQuran().catch(() => {
    quranLoad = null;
    return false;
  });

  return quranLoad;
}

async function loadQuran() {
  try {
    message(el("searchStatus"), "تحميل قائمة السور...");

    // القائمة من الأسماء المحفوظة جوه السكربت (بدون أي تحميل)
    const data = { data: SURAH_NAMES.map((name, index) => ({ number: index + 1, name })) };


    const surahSelect = el("surahSelect");
    const radioSelect = el("radioSurahSelect");

    [surahSelect, radioSelect].forEach(select => {
      select.replaceChildren();

      const firstOption = document.createElement("option");
      firstOption.value = "";
      firstOption.textContent = "اختر السورة";

      select.appendChild(firstOption);

      data.data.forEach(surah => {
        const option = document.createElement("option");

        option.value = surah.number;
        option.textContent = `${surah.number} - ${surah.name}`;

        select.appendChild(option);
      });
    });

    message(
      el("searchStatus"),
      "تحميل نص القرآن لتفعيل البحث..."
    );

    // نص القرآن بقى محفوظ جوه الموقع، فبيشتغل بدون نت من أول مرة
    let quran = null;
    try {
      quran = await fetchJSON("quran/quran-uthmani.json");
    } catch (offlineError) {
      quran = null;
    }

    allAyahs = [];

    if (quran) {
      Object.keys(quran).forEach(number => {
        const surah = quran[number];
        surah.ayahs.forEach(ayah => {
          allAyahs.push({
            number: ayah.n,
            text: ayah.t,
            numberInSurah: ayah.n,
            surah: {
              number: Number(number),
              name: surah.name
            }
          });
        });
      });
    } else {
      const remote = await fetchJSON(
        `${API_QURAN}/quran/quran-uthmani`
      );

      remote.data.surahs.forEach(surah => {
        surah.ayahs.forEach(ayah => {
          allAyahs.push({
            ...ayah,
            surah: {
              number: surah.number,
              name: surah.name,
              englishName: surah.englishName
            }
          });
        });
      });
    }

    message(
      el("searchStatus"),
      `تم تحميل القرآن والبحث جاهز (${allAyahs.length} آية).`
    );

  } catch (error) {
    console.error("Quran loading error:", error);

    message(
      el("searchStatus"),
      "تعذر تحميل القرآن. تحقق من اتصال الإنترنت وحاول مرة أخرى."
    );
  }
}


// ==========================================
// 8) تشغيل آية عند الطلب
// ==========================================

// مشغّلين صوت بالتبادل: واحد بيشتغل وواحد بيحمّل الآية اللي بعدها،
// عشان الصوت يبقى متتابع من غير سكوت بين الآيات.
const verseAudioA = new Audio();
const verseAudioB = new Audio();

[verseAudioA, verseAudioB].forEach(audio => {
  audio.preload = "auto";
  audio.setAttribute("playsinline", "");
});

let currentAudio = null;
let pendingAudio = null;
let activeVerseBox = null;
let activeVerseButton = null;
let verseRequestId = 0;

const otherAudio = audio => (audio === verseAudioA ? verseAudioB : verseAudioA);

function verseAudioUrl(ayah, reciter) {
  const surahNumber = String(ayah.surah.number).padStart(3, "0");
  const ayahNumber = String(ayah.numberInSurah).padStart(3, "0");

  const chosen = reciter || (typeof currentReciter !== "undefined" ? currentReciter : null);
  const folder = (chosen && chosen.everyayah) ? chosen.everyayah : "Ghamadi_40kbps";

  return `https://everyayah.com/data/${folder}/${surahNumber}${ayahNumber}.mp3`;
}

function resetAudio(audio) {
  if (!audio) return;
  try {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  } catch (error) {
    // مش مشكلة
  }
}

function clearVerseMarkers() {
  if (activeVerseBox) activeVerseBox.classList.remove("playing");

  const listEl = el("ayatList");
  if (listEl) listEl.classList.remove("has-playing");

  if (activeVerseButton) {
    activeVerseButton.classList.remove("is-playing");
    activeVerseButton.textContent = "▶ استمع للآية";
  }

  activeVerseBox = null;
  activeVerseButton = null;
}

function stopVersePlayback() {
  verseRequestId++;
  resetAudio(verseAudioA);
  resetAudio(verseAudioB);
  currentAudio = null;
  pendingAudio = null;
  clearVerseMarkers();
}

// نخلي الآية اللي بتتقرا في نص الصندوق بالظبط
function centerAyahInList(box) {
  const list = el("ayatList");
  if (!list || !box) return;

  const listRect = list.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();
  const delta = (boxRect.top - listRect.top) - (list.clientHeight - boxRect.height) / 2;
  const target = Math.max(0, Math.min(list.scrollTop + delta, list.scrollHeight - list.clientHeight));

  if (list.scrollTo) {
    list.scrollTo({ top: target, behavior: "smooth" });
  } else {
    list.scrollTop = target;
  }
}

function nextVerseInfo() {
  const list = el("ayatList");
  if (!list || !activeVerseBox) return null;

  const boxes = [...list.querySelectorAll(".ayah")];
  const index = boxes.indexOf(activeVerseBox);
  const box = index >= 0 ? boxes[index + 1] : null;
  if (!box) return null;

  const ayah = (currentAyahs || []).find(item => String(item.number) === box.dataset.globalAyah);
  if (!ayah) return null;

  return { box, ayah };
}

// القارئ اللي هيقرا الآية الجاية (لو التبديل التلقائي شغال)
function nextReciterForPreload() {
  // التبديل كل ٢٠ دقيقة وبيستنى آخر السورة، فالآية الجاية غالبًا بنفس الشيخ
  return currentReciter;
}

function preloadNextVerse() {
  const standby = currentAudio ? otherAudio(currentAudio) : verseAudioB;
  const info = nextVerseInfo();

  if (!info) {
    resetAudio(standby);
    pendingAudio = null;
    return;
  }

  const url = verseAudioUrl(info.ayah, nextReciterForPreload());
  pendingAudio = standby;

  if (standby.src !== url) {
    standby.src = url;
  }
}

function playVerse(ayah, box, button) {
  const url = verseAudioUrl(ayah);

  // لو الآية الجاية محمّلة جاهزة، نستخدم مشغّلها على طول
  let target = (pendingAudio && pendingAudio.src === url) ? pendingAudio : null;
  if (!target) target = currentAudio ? otherAudio(currentAudio) : verseAudioA;

  if (currentAudio && currentAudio !== target) {
    try { currentAudio.pause(); } catch (error) { /* مش مشكلة */ }
  }

  if (target.src !== url) target.src = url;

  currentAudio = target;

  activeVerseBox = box;
  activeVerseButton = button;

  // آية واحدة بس تبقى مظللة وقت التشغيل
  el("ayatList")?.querySelectorAll(".ayah.playing").forEach(node => {
    if (node !== box) node.classList.remove("playing");
  });

  el("ayatList")?.querySelectorAll(".ayah-play-btn.is-playing").forEach(node => {
    if (node !== button) {
      node.classList.remove("is-playing");
      node.textContent = "▶ استمع للآية";
    }
  });

  box.classList.add("playing");
  button.classList.add("is-playing");
  button.textContent = "Ⅱ إيقاف الآية";

  const listWrap = el("ayatList");
  if (listWrap) listWrap.classList.add("has-playing");

  centerAyahInList(box);

  const myRequest = ++verseRequestId;

  target.play().catch(error => {
    if (myRequest !== verseRequestId) return;

    console.error("Verse playback error:", error);

    stopVersePlayback();

    alert("تعذر تشغيل الآية حاليًا. تحقق من اتصال الإنترنت.");
  });

  preloadNextVerse();
}

function playAyah(ayah, box, button) {
  if (activeVerseBox === box && currentAudio && !currentAudio.paused) {
    stopVersePlayback();
    return;
  }

  playVerse(ayah, box, button);
}

function onVerseEnded(event) {
  if (event.currentTarget !== currentAudio) return;

  // الأذان قرّب أو شغال: نقف عند نهاية الآية، وبعد الأذان نرجع من اللي بعدها
  if (typeof adhanHold !== "undefined" && adhanHold) {
    const next = nextVerseInfo();
    verseResumeTarget = next ? { box: next.box, ayah: next.ayah } : null;
    stopVersePlayback();
    message(el("radioStatus"), "وقفنا التلاوة عند نهاية الآية عشان الأذان، وهنرجع بعد الأذان.");
    return;
  }

  if (followMode && activeVerseBox) {
    playNextVerse();
    return;
  }

  stopVersePlayback();
}

function onVerseError(event) {
  if (event.currentTarget !== currentAudio) return;
  if (activeVerseBox) stopVersePlayback();
}

verseAudioA.addEventListener("ended", onVerseEnded);
verseAudioB.addEventListener("ended", onVerseEnded);
verseAudioA.addEventListener("error", onVerseError);
verseAudioB.addEventListener("error", onVerseError);


// ==========================================
// 9) عرض الآيات داخل الصندوق
// ==========================================

function renderAyahs(list) {
  const container = el("ayatList");

  openTafsirBox = null;
  updateTafsirFloat();

  container.replaceChildren();

  if (!list || !list.length) {
    container.textContent = "لا توجد آيات مطابقة.";
    return;
  }

  list.forEach(ayah => {
    const box = document.createElement("article");

    box.className = "ayah";
    box.dataset.globalAyah = ayah.number;

    const heading = document.createElement("div");

    heading.className = "num";
    heading.textContent =
      `${surahDisplayName(ayah.surah?.name)} — الآية ${arDigits(ayah.numberInSurah)}`;

    const text = document.createElement("p");
    text.textContent = ayah.text;

    const actions = document.createElement("div");
    actions.className = "ayah-actions";

    const playButton = document.createElement("button");

    playButton.className = "action-btn ayah-play-btn";
    playButton.textContent = "▶ استمع للآية";

    playButton.addEventListener("click", () => {
      playAyah(ayah, box, playButton);
    });

    const tafsirButton = document.createElement("button");

    tafsirButton.className = "action-btn";
    tafsirButton.textContent = "عرض التفسير";

    const tafsirBox = document.createElement("div");

    tafsirBox.className = "tafsir";
    tafsirBox._ayah = ayah;

    tafsirButton.addEventListener("click", async () => {
      const isOpen = tafsirBox.classList.contains("show");

      if (isOpen) {
        closeTafsirBox(tafsirBox);
        return;
      }

      tafsirBox.classList.add("show");
      setTafsirToggleLabel(tafsirButton, true);

      openTafsirBox = tafsirBox;
      updateTafsirFloat();

      if (tafsirBox.dataset.loaded === "true") return;
      if (tafsirBox.dataset.loading === "true") return;

      tafsirBox.dataset.loading = "true";
      tafsirButton.disabled = true;

      await loadTafsir(ayah, tafsirBox);

      tafsirBox.dataset.loading = "false";
      tafsirButton.disabled = false;
    });

    actions.append(playButton, tafsirButton);

    tafsirBox._toggle = tafsirButton;

    box.append(
      heading,
      text,
      actions,
      tafsirBox
    );

    container.appendChild(box);
  });
}


// ==========================================
// 9ب) فتح وقفل صندوق التفسير
// ==========================================

function setTafsirToggleLabel(button, isOpen) {
  if (!button) return;

  button.textContent = isOpen ? "إخفاء التفسير" : "عرض التفسير";
  button.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

// صندوق التفسير المفتوح حاليًا (السهم العائم بيقفله من أي مكان في الصفحة)
let openTafsirBox = null;

function updateTafsirFloat() {
  const button = el("tafsirFloat");
  if (!button) return;

  button.hidden = !openTafsirBox;
}

function closeTafsirBox(box) {
  if (!box) return;

  box.classList.remove("show");
  setTafsirToggleLabel(box._toggle, false);

  if (openTafsirBox === box) {
    openTafsirBox = null;
    updateTafsirFloat();
  }

  const ayah = box.closest ? box.closest(".ayah") : null;
  if (ayah && ayah.scrollIntoView) {
    ayah.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

el("tafsirFloat")?.addEventListener("click", () => {
  if (openTafsirBox) closeTafsirBox(openTafsirBox);
  else updateTafsirFloat();
});

// سهم القفل اللي تحت التفسير: يقفل الصندوق ويرجّع الآية زي ما كانت
function tafsirCloseRow(container) {
  const row = document.createElement("div");
  row.className = "tafsir-close-row";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "tafsir-close-btn";
  button.setAttribute("aria-label", "إغلاق التفسير");
  button.innerHTML = "<span aria-hidden=\"true\">▲</span> إغلاق التفسير";

  button.addEventListener("click", () => {
    closeTafsirBox(container.closest ? container.closest(".tafsir") : null);
  });

  row.appendChild(button);
  return row;
}


// ==========================================
// 10) عرض سورة محددة
// ==========================================

async function showSurah() {
  const number = Number(el("surahSelect").value);

  if (!number) {
    alert("اختر سورة أولًا.");
    return;
  }

  if (!allAyahs.length) {
    const box = el("ayatList");
    if (box) box.innerHTML = '<div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line"></div>';
    message(el("searchStatus"), "بنجهّز نص السورة...");
    await ensureQuranLoaded();
  }

  const list = allAyahs.filter(
    ayah => ayah.surah.number === number
  );

  if (!list.length) {
    message(el("searchStatus"), "لم نعثر على السورة.");
    return;
  }

  stopVersePlayback();

  currentSurah = list[0].surah;
  currentAyahs = list;

  el("searchAyah").value = "";

  message(
    el("searchStatus"),
    `${surahDisplayName(currentSurah.name)} — ${arDigits(list.length)} آية`
  );

  renderAyahs(list);
  el("ayatList").scrollTop = 0;
}

el("loadSurahBtn").addEventListener("click", showSurah);


// ==========================================
// 11) البحث في القرآن كله
// ==========================================

el("searchAyah").addEventListener("input", () => {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(() => {
    const query = normalizeArabic(el("searchAyah").value);

    if (!query) {
      if (currentAyahs.length) {
        renderAyahs(currentAyahs);
      } else {
        el("ayatList").replaceChildren();
      }

      message(el("searchStatus"), "");
      return;
    }

    if (!allAyahs.length) {
      message(
        el("searchStatus"),
        "انتظر اكتمال تحميل القرآن."
      );
      return;
    }

    stopVersePlayback();

    const results = allAyahs.filter(ayah =>
      normalizeArabic(ayah.text).includes(query)
    );

    message(
      el("searchStatus"),
      `نتائج البحث: ${results.length} آية`
    );

    renderAyahs(results);
    el("ayatList").scrollTop = 0;

  }, 250);
});


// ==========================================
// 12) اختيار التفسير
// ==========================================

el("tafsirChoice").addEventListener("change", event => {
  selectedTafsir = event.target.value;
  refreshTafsirForSelection();
});

// يعيد رسم التفسير فوراً لما المستخدم يغيّر التفسير من فوق، من غير ريفريش
function refreshTafsirForSelection() {
  document.querySelectorAll("#ayatList .tafsir").forEach(box => {
    const ayah = box._ayah;

    box.dataset.loaded = "false";
    box.dataset.loading = "false";

    if (box.classList.contains("show") && ayah) {
      loadTafsir(ayah, box);
    } else {
      box.replaceChildren();
    }
  });
}

async function loadTafsir(ayah, container) {
  container.replaceChildren();

  const loading = document.createElement("p");
  loading.className = "tafsir-status";
  loading.textContent = "جارٍ تحميل التفسير...";

  container.append(loading, tafsirCloseRow(container));

  const edition = selectedTafsir;

  const surahNumber = ayah.surah.number;
  const ayahNumber = ayah.numberInSurah;

  const url =
    `${TAFSIR_BASE}/${edition}/${surahNumber}/${ayahNumber}.json`;

  try {
    const result = await fetchJSON(url);

    const tafsirText =
      typeof result === "string"
        ? result
        : result.text || result.tafsir || result.content || "";

    if (!tafsirText) {
      throw new Error("لا يوجد نص متاح لهذه الآية في هذا التفسير.");
    }

    showTafsirActions(
      ayah,
      container,
      tafsirText,
      edition
    );

  } catch (error) {
    console.error("Tafsir loading error:", error);

    container.replaceChildren();

    const failure = document.createElement("p");
    failure.className = "tafsir-status";
    failure.textContent =
      "تعذر تحميل هذا التفسير لهذه الآية. قد لا يتوفر نصها في المصدر.";

    container.append(failure, tafsirCloseRow(container));
  }
}


// ==========================================
// 13) أزرار حفظ وتنزيل التفسير
// ==========================================

function showTafsirActions(ayah, container, text, edition) {
  container.replaceChildren();

  const reference =
    `${surahDisplayName(ayah.surah.name)} — الآية ${arDigits(ayah.numberInSurah)}`;

  const tafsirText = document.createElement("p");
  tafsirText.textContent = text;

  const source = document.createElement("div");
  source.className = "small";
  source.textContent =
    `المصدر: ${TAFSIR_NAMES[edition] || edition}`;

  const actions = document.createElement("div");
  actions.className = "tafsir-actions";

  const saveButton = document.createElement("button");

  saveButton.className = "action-btn";
  saveButton.textContent = "حفظ التفسير";

  saveButton.onclick = () => {
    saveTafsir(ayah, text, reference, edition);
    saveButton.textContent = "تم الحفظ ✓";
  };

  const downloadButton = document.createElement("button");

  downloadButton.className = "action-btn";
  downloadButton.textContent = "تنزيل";

  downloadButton.onclick = () => {
    downloadTafsir(text, reference, edition);
  };

  actions.append(saveButton, downloadButton);

  container.append(
    tafsirText,
    source,
    actions,
    tafsirCloseRow(container)
  );

  container.dataset.loaded = "true";
}


// ==========================================
// 14) حفظ التفاسير في المتصفح
// ==========================================

function getSavedTafsir() {
  try {
    return JSON.parse(
      localStorage.getItem(TAFSIR_STORAGE_KEY) || "{}"
    );
  } catch {
    return {};
  }
}

function saveTafsir(ayah, text, reference, edition) {
  const saved = getSavedTafsir();

  const key = `${edition}:${ayah.number}`;

  saved[key] = {
    text,
    reference,
    edition,
    savedAt: new Date().toISOString()
  };

  localStorage.setItem(
    TAFSIR_STORAGE_KEY,
    JSON.stringify(saved)
  );

  renderSavedTafsir();
}

function downloadTafsir(text, reference, edition) {
  const sourceName =
    TAFSIR_NAMES[edition] || edition;

  const content =
    `${reference}\n\n${text}\n\nالمصدر: ${sourceName}`;

  const blob = new Blob(
    ["\uFEFF" + content],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = `tafsir-${Date.now()}.txt`;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderSavedTafsir() {
  const container = el("savedTafsirList");

  const saved = Object.entries(getSavedTafsir());

  container.replaceChildren();

  if (!saved.length) {
    container.textContent =
      "لا توجد تفاسير محفوظة حتى الآن.";
    return;
  }

  saved.forEach(([key, item]) => {
    const box = document.createElement("div");

    box.className = "saved-tafsir-item";

    const title = document.createElement("strong");
    title.textContent =
      `${item.reference} — ${TAFSIR_NAMES[item.edition] || item.edition}`;

    const text = document.createElement("p");
    text.textContent = item.text;

    const download = document.createElement("button");

    download.className = "action-btn";
    download.textContent = "تنزيل";

    download.onclick = () => {
      downloadTafsir(
        item.text,
        item.reference,
        item.edition
      );
    };

    const remove = document.createElement("button");

    remove.className = "action-btn";
    remove.textContent = "حذف";

    remove.onclick = () => {
      const updated = getSavedTafsir();

      delete updated[key];

      localStorage.setItem(
        TAFSIR_STORAGE_KEY,
        JSON.stringify(updated)
      );

      renderSavedTafsir();
    };

    box.append(
      title,
      text,
      download,
      remove
    );

    container.appendChild(box);
  });
}

renderSavedTafsir();


// ==========================================
// 15) إذاعة القرآن الكريم
// ==========================================

let radioServer = "";
let playingSurah = 0;

const audio = el("quranAudio");

// ==========================================
// تلاوات المسجد الحرام (سور كاملة) — تختار بدل المرتل لما تكون متاحة
// المصدر: تلاوات الحرمين (tilawatalharamain.com)، وكل رابط هنا اتأكد إنه بيرجع صوت.
// ==========================================

const HARAM_AUDIO = {
  juhani: {
    1: "https://media.altilawat.com/AlFatihah.mp3",
    2: "https://media.altilawat.com/AlBaqarah.mp3",
    3: "https://media.altilawat.com/AlImran.mp3",
    4: "https://media.altilawat.com/AnNisa.mp3",
    5: "https://media.altilawat.com/AlMaidah.mp3",
    6: "https://media.altilawat.com/AlAnam.mp3",
    7: "https://media.altilawat.com/AlAraf.mp3",
    8: "https://media.altilawat.com/AlAnfal.mp3",
    9: "https://media.altilawat.com/AtTaubah.mp3",
    10: "https://media.altilawat.com/Yunus.mp3",
    11: "https://media.altilawat.com/Hud.mp3",
    12: "https://media.altilawat.com/Yusuf.mp3",
    13: "https://media.altilawat.com/ArRad.mp3",
    14: "https://media.altilawat.com/Ibrahim.mp3",
    15: "https://media.altilawat.com/AlHijr.mp3",
    16: "https://media.altilawat.com/AnNahl.mp3",
    17: "https://media.altilawat.com/AlIsra.mp3",
    18: "https://media.altilawat.com/AlKahf.mp3",
    19: "https://media.altilawat.com/Maryam.mp3",
    20: "https://media.altilawat.com/TaHa.mp3",
    21: "https://media.altilawat.com/AlAnbiya.mp3",
    22: "https://media.altilawat.com/AlHajj.mp3",
    23: "https://media.altilawat.com/AlMuminun.mp3",
    24: "https://media.altilawat.com/AnNur.mp3",
    25: "https://media.altilawat.com/AlFurqan.mp3",
    26: "https://media.altilawat.com/AshShuara.mp3",
    27: "https://media.altilawat.com/AnNaml.mp3",
    28: "https://media.altilawat.com/AlQasas.mp3",
    29: "https://media.altilawat.com/AlAnkbut.mp3",
    30: "https://media.altilawat.com/ArRum.mp3",
    31: "https://media.altilawat.com/Luqman.mp3",
    32: "https://media.altilawat.com/AsSajdah.mp3",
    33: "https://media.altilawat.com/AlAhzab.mp3",
    34: "https://media.altilawat.com/Saba.mp3",
    35: "https://media.altilawat.com/Fatir.mp3",
    36: "https://media.altilawat.com/YaSin.mp3",
    37: "https://media.altilawat.com/AsSaffat.mp3",
    38: "https://media.altilawat.com/Sad.mp3",
    39: "https://media.altilawat.com/AzZumr.mp3",
    40: "https://media.altilawat.com/Ghafir.mp3",
    41: "https://media.altilawat.com/Fussilat.mp3",
    42: "https://media.altilawat.com/AshShura.mp3",
    43: "https://media.altilawat.com/AzZukhruf.mp3",
    44: "https://media.altilawat.com/AdDukhan.mp3",
    45: "https://media.altilawat.com/AlJathiyah.mp3",
    46: "https://media.altilawat.com/AlAhqaf.mp3",
    47: "https://media.altilawat.com/Muhammad.mp3",
    48: "https://media.altilawat.com/AlFath.mp3",
    49: "https://media.altilawat.com/AlHujurat.mp3",
    50: "https://media.altilawat.com/Qaf.mp3",
    51: "https://media.altilawat.com/AlDharyat.mp3",
    52: "https://media.altilawat.com/AtTur.mp3",
    53: "https://media.altilawat.com/AnNajm.mp3",
    54: "https://media.altilawat.com/AlQamar.mp3",
    55: "https://media.altilawat.com/ArRahman.mp3",
    56: "https://media.altilawat.com/AlWaqiah.mp3",
    57: "https://media.altilawat.com/AlHadid.mp3",
    58: "https://media.altilawat.com/AlMujadilah.mp3",
    59: "https://media.altilawat.com/AlHashr.mp3",
    60: "https://media.altilawat.com/AlMumtahanah.mp3",
    61: "https://media.altilawat.com/AsSaff.mp3",
    62: "https://media.altilawat.com/AlJumuah.mp3",
    63: "https://media.altilawat.com/AlMunafiqun.mp3",
    64: "https://media.altilawat.com/AtTaghabun.mp3",
    65: "https://media.altilawat.com/AtTalaq.mp3",
    66: "https://media.altilawat.com/AtTahrim.mp3",
    67: "https://media.altilawat.com/AlMulk.mp3",
    68: "https://media.altilawat.com/AlQalam.mp3",
    69: "https://media.altilawat.com/AlHaqqa.mp3",
    70: "https://media.altilawat.com/AlMaarij.mp3",
    71: "https://media.altilawat.com/Nuh.mp3",
    72: "https://media.altilawat.com/AlJinn.mp3",
    73: "https://media.altilawat.com/AlMuzzammil.mp3",
    74: "https://media.altilawat.com/AlMudathir.mp3",
    75: "https://media.altilawat.com/AlQiyamh.mp3",
    76: "https://media.altilawat.com/AlInsane.mp3",
    77: "https://media.altilawat.com/AlMursalat.mp3",
    78: "https://media.altilawat.com/AnNaba.mp3",
    79: "https://media.altilawat.com/AnNazat.mp3",
    80: "https://media.altilawat.com/Abasa.mp3",
    81: "https://media.altilawat.com/AtTakwir.mp3",
    82: "https://media.altilawat.com/AlInfitar.mp3",
    83: "https://media.altilawat.com/AlMutaffifin.mp3",
    84: "https://media.altilawat.com/AlInshiqaq.mp3",
    85: "https://media.altilawat.com/AlBuruj.mp3",
    86: "https://media.altilawat.com/AtTariq.mp3",
    87: "https://media.altilawat.com/AlAla.mp3",
    88: "https://media.altilawat.com/AlGhashiyah.mp3",
    89: "https://media.altilawat.com/AlFajr.mp3",
    90: "https://media.altilawat.com/AlBalad.mp3",
    91: "https://media.altilawat.com/AshShams.mp3",
    92: "https://media.altilawat.com/AlLail.mp3",
    93: "https://media.altilawat.com/AdDuha.mp3",
    94: "https://media.altilawat.com/AshSharh.mp3",
    95: "https://media.altilawat.com/AtTin.mp3",
    96: "https://media.altilawat.com/AlAlaq.mp3",
    97: "https://media.altilawat.com/AlQadr.mp3",
    98: "https://media.altilawat.com/AlBayyinah.mp3",
    99: "https://media.altilawat.com/AzZalzalah.mp3",
    100: "https://media.altilawat.com/AlAdiyat.mp3",
    101: "https://media.altilawat.com/AlQariah.mp3",
    102: "https://media.altilawat.com/AtTakathur.mp3",
    103: "https://media.altilawat.com/AlAsr.mp3",
    104: "https://media.altilawat.com/AlHumazah.mp3",
    105: "https://media.altilawat.com/AlFil.mp3",
    106: "https://media.altilawat.com/Quraish.mp3",
    107: "https://media.altilawat.com/AlMaun.mp3",
    108: "https://media.altilawat.com/AlKauthar.mp3",
    109: "https://media.altilawat.com/AlKafirun.mp3",
    110: "https://media.altilawat.com/AnNasr.mp3",
    111: "https://media.altilawat.com/AlMasad.mp3",
    112: "https://media.altilawat.com/AlIkhlas.mp3",
    113: "https://media.altilawat.com/AlFalaq.mp3",
    114: "https://media.altilawat.com/AnNas.mp3"
  },
  dosari: {
    2: "https://media.altilawat.com/yaldosrysuratalbaqarh.mp3",
    3: "https://media.altilawat.com/SurahAlImranyaldosry.mp3",
    4: "https://l.top4top.io/m_2538fq4le0.mp3",
    6: "https://archive.org/download/al-arrafy/AlAnnaamy.mp3",
    7: "https://archive.org/download/al-arrafy/AlArrafy.mp3",
    8: "https://archive.org/download/al-arrafy/AlAnfaly.mp3",
    9: "https://archive.org/download/al-arrafy/attaubay.mp3",
    10: "https://j.top4top.io/m_1908yjcem2.mp3",
    11: "https://archive.org/download/20240203_20240203_0433/%D8%A7%D9%84%D9%85%D8%B5%D8%AD%D9%81%20%D8%A7%D9%84%D9%85%D8%B1%D8%AA%D9%84%20%D9%87%D9%88%D8%AF.mp3",
    12: "https://f.top4top.io/m_2955hgkxf3.mp3",
    13: "https://d.top4top.io/m_2955jobgt2.mp3",
    14: "https://archive.org/download/al-arrafy/Ibrahimyy.mp3",
    15: "https://l.top4top.io/m_190876d1b1.mp3",
    16: "https://b.top4top.io/m_1908tcgm52.mp3",
    17: "https://archive.org/download/al-arrafy/AlIsrayy.mp3",
    18: "https://d.top4top.io/m_19089pdec4.mp3",
    19: "https://archive.org/download/al-arrafy/maryamyy.mp3",
    20: "https://f.top4top.io/m_1908qzy8f2.mp3",
    21: "https://tilawatalharamain1.com/uploads/makki/1448/5/yaldosry/2026-10-14-02-28-46-3708015.mp3",
    22: "https://archive.org/download/al-arrafy/AlHajjyy.mp3",
    23: "https://archive.org/download/al-arrafy/AlMuminunyy.mp3",
    24: "https://archive.org/download/al-arrafy/AnNooryy.mp3",
    25: "https://archive.org/download/al-arrafy/AlFurqan.mp3",
    26: "https://tilawatalharamain1.com/uploads/makki/1446/7/yaldosry/2026-07-05-21-43-22-5709027.mp3",
    28: "https://f.top4top.io/m_1968rlaab1.mp3",
    29: "https://archive.org/download/al-arrafy/AlAnkabutyy.mp3",
    30: "https://archive.org/download/al-arrafy/ArRumyy.mp3",
    32: "https://archive.org/download/al-arrafy/AsSajdahyy.mp3",
    35: "https://archive.org/download/al-arrafy/Fatiryy.mp3",
    36: "https://j.top4top.io/m_19779f2l31.mp3",
    38: "https://archive.org/download/al-arrafy/Saadyy.mp3",
    39: "https://media.altilawat.com/alnemr.mp3",
    40: "https://d.top4top.io/m_1977plwn81.mp3",
    41: "https://f.top4top.io/m_1977up06u1.mp3",
    43: "https://archive.org/download/al-arrafy/AzZukhrufyy.mp3",
    44: "https://archive.org/download/al-arrafy/AdDukhanyy.mp3",
    45: "https://archive.org/download/al-arrafy/AlJathiyahyy.mp3",
    46: "https://tilawatalharamain1.com/uploads/makki/1447/12/yaldosry/2026-07-13-20-41-48-3248724.mp3",
    47: "https://f.top4top.io/m_2110ostwc1.mp3",
    48: "https://archive.org/download/al-arrafy/AlFathyy.mp3",
    50: "https://archive.org/download/al-arrafy/Qafyyy.mp3",
    51: "https://archive.org/download/yaaseer111/yaaseer111.mp3",
    52: "https://archive.org/download/al-arrafy/AtTuryy.mp3",
    68: "https://haramain.smart-fingers.com/uploads/makki/1441/11/yaldosry/2024-05-18-16-22-43-2019276.mp3",
    69: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-16-25-41-5072353.mp3",
    70: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-16-30-08-3074278.mp3",
    71: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-16-35-34-9504723.mp3",
    73: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-16-43-47-6111991.mp3",
    74: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-01-44-7479229.mp3",
    75: "https://haramain.smart-fingers.com/uploads/makki/1445/10/yaldosry/2024-05-18-17-06-56-6923247.mp3",
    76: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-10-55-9974756.mp3",
    77: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-14-35-4151637.mp3",
    78: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-25-24-3884472.mp3",
    79: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-33-56-7337088.mp3",
    80: "https://j.top4top.io/m_2409191fm1.mp3",
    82: "https://l.top4top.io/m_2409lxamh3.mp3",
    83: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-39-13-2854595.mp3",
    84: "https://d.top4top.io/m_24099itov2.mp3",
    85: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-42-52-6865285.mp3",
    86: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-46-04-2014393.mp3",
    87: "https://j.top4top.io/m_24099c63d2.mp3",
    89: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-51-50-1565746.mp3",
    90: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-53-22-4092220.mp3",
    91: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-55-33-9755093.mp3",
    92: "https://f.top4top.io/m_2409ja8fc1.mp3",
    93: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-17-58-30-3288246.mp3",
    94: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-00-36-7790105.mp3",
    95: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-02-18-4556796.mp3",
    96: "https://j.top4top.io/m_240964h1l1.mp3",
    98: "https://l.top4top.io/m_2409682gu3.mp3",
    99: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-12-01-4482774.mp3",
    100: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-08-11-2957095.mp3",
    101: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-14-50-6093369.mp3",
    102: "https://j.top4top.io/m_2409n4kj73.mp3",
    103: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-17-59-7570786.mp3",
    104: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-22-21-8703297.mp3",
    105: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-24-36-9566883.mp3",
    107: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-28-35-9051395.mp3",
    108: "https://f.top4top.io/m_24092mm3b2.mp3",
    109: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-31-58-5118603.mp3",
    110: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-33-33-4283881.mp3",
    111: "https://f.top4top.io/m_2409us2pw1.mp3",
    112: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-37-13-9693781.mp3",
    113: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-39-39-7169743.mp3",
    114: "https://haramain.smart-fingers.com/uploads/makki/1445/11/yaldosry/2024-05-18-18-41-42-7381935.mp3"
  }
};

// ==========================================
// تلاوات وأدعية إضافية (audio-extra.json)
// كل رابط فيها اتأكد إنه بيرجع صوت قبل ما يتحط
// ==========================================
const AUDIO_EXTRA_URL = "audio-extra.json?v=20261225k";
const audioExtra = { haram: {}, duas: [], loaded: false };

function loadAudioExtra() {
  return fetch(AUDIO_EXTRA_URL)
    .then(res => (res.ok ? res.json() : null))
    .then(data => {
      if (!data) return null;
      if (data.haram) {
        Object.keys(data.haram).forEach(key => {
          HARAM_AUDIO[key] = data.haram[key];
        });
      }
      if (Array.isArray(data.duas)) audioExtra.duas = data.duas;
      audioExtra.loaded = true;
      if (typeof fillRadioDuaSelect === "function") fillRadioDuaSelect();
      if (typeof fillRadioDuaSelect === "function") fillRadioDuaSelect();
      return data;
    })
    .catch(error => {
      console.warn("تعذر تحميل الأدعية الإضافية:", error);
      return null;
    });
}

loadAudioExtra();

const RECITERS = [
  { name: "ياسر الدوسري", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", everyayah: "Yasser_Ad-Dussary_128kbps", haramKey: "dosari", haramNote: "تسجيلات المسجد الحرام (٨٥ سورة منها، والباقي مرتل)" },
  { name: "أحمد العجمي", server: "https://cdn.mp3quran.net/audio/ahmad-ajmi/r1/", everyayah: "ahmed_ibn_ali_al_ajamy_128kbps" },
  { name: "سعود الشريم", server: "https://cdn.mp3quran.net/audio/saud-shuraim/r1/", everyayah: "Saood_ash-Shuraym_128kbps" },
  { name: "عبدالرحمن السديس", server: "https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/", everyayah: "Abdurrahmaan_As-Sudais_192kbps" },
  { name: "محمد اللحيدان", server: "https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/", everyayah: null },
  { name: "سعد الغامدي", server: "https://cdn.mp3quran.net/audio/saad-ghamdi/r1/", everyayah: "Ghamadi_40kbps" },
  { name: "عبدالله الجهني", server: "https://cdn.mp3quran.net/audio/abdullah-juhani/r1/", everyayah: "Abdullaah_3awwaad_Al-Juhaynee_128kbps", haramKey: "juhani", haramNote: "مصحف المسجد الحرام كامل ١١٤ سورة" },
  { name: "بندر بليلة", server: "https://cdn.mp3quran.net/audio/bandar-baleela/r1/", everyayah: null },
  { name: "ماهر المعيقلي", server: "https://cdn.mp3quran.net/audio/maher-muaiqly/r3/", everyayah: "MaherAlMuaiqly128kbps" },
  { name: "محمد صديق المنشاوي", server: "https://cdn.mp3quran.net/audio/muhammad-minshawi/r4/", everyayah: "Minshawy_Murattal_128kbps" },
  { name: "محمود خليل الحصري", server: "https://cdn.mp3quran.net/audio/mahmoud-husary/r5/", everyayah: "Husary_128kbps" },
  { name: "عبدالباسط عبدالصمد", server: "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/", everyayah: "Abdul_Basit_Murattal_192kbps" },
  { name: "ناصر القطامي", server: "https://cdn.mp3quran.net/audio/nasser-qatami/r1/", everyayah: "Nasser_Alqatami_128kbps" },
  { name: "محمد الطبلاوي", server: "https://cdn.mp3quran.net/audio/muhammad-tablawi/r1/", everyayah: "Mohammad_al_Tablaway_128kbps" },
  { name: "خالد الجليل", server: "https://cdn.mp3quran.net/audio/khalid-jalil/r1/", everyayah: null },
  { name: "محمد أيوب", server: "https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/", everyayah: null },
  { name: "فارس عباد", server: "https://cdn.mp3quran.net/audio/fares-abbad/r1/", everyayah: null },
  { name: "علي الحذيفي", server: "https://cdn.mp3quran.net/audio/ali-hudhaifi/r1/", everyayah: null },
  { name: "ياسر الدوسري — ١٤٢٣", label: "ياسر الدوسري — ١٤٢٣", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1423", haramNote: "تراويح ١٤٢٣هـ (١١٠ سورة، والباقي مرتل)" },
  { name: "ياسر الدوسري — ١٤٢٤", label: "ياسر الدوسري — ١٤٢٤", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1424", haramNote: "تراويح ١٤٢٤هـ (١١٣ سورة، والباقي مرتل)" },
  { name: "ياسر الدوسري — ١٤٢٥", label: "ياسر الدوسري — ١٤٢٥", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1425", haramNote: "تراويح ١٤٢٥هـ (١٠٥ سور، والباقي مرتل)" },
  { name: "ياسر الدوسري — ١٤٢٦", label: "ياسر الدوسري — ١٤٢٦", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1426", haramNote: "تراويح ١٤٢٦هـ (١١٤ سورة)" },
  { name: "ياسر الدوسري — ١٤٢٧", label: "ياسر الدوسري — ١٤٢٧", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1427", haramNote: "تراويح ١٤٢٧هـ (١٠٤ سور، والباقي مرتل)" },
  { name: "ياسر الدوسري — ١٤٣٠", label: "ياسر الدوسري — ١٤٣٠", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari1430", haramNote: "تراويح ١٤٣٠هـ (٤٠ سورة، والباقي مرتل)" },
  { name: "ياسر الدوسري — المصحف المرتل", label: "ياسر الدوسري — المصحف المرتل", server: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", haramKey: "dosari_murattal", haramNote: "المصحف المرتل كامل ١١٤ سورة" },
  { name: "ماهر المعيقلي — مصحف مرتل", label: "ماهر المعيقلي — مصحف مرتل", server: "https://cdn.mp3quran.net/audio/maher-muaiqly/r1/", haramKey: "muaiqly", haramNote: "مصحف مرتل كامل (تسجيلات حُنين)" },
  { name: "عبدالرحمن السديس — الحرم", label: "عبدالرحمن السديس — الحرم", server: "https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/", haramKey: "sudais", haramNote: "مصحف من المسجد الحرام كامل ١١٤ سورة" },
  { name: "سعود الشريم — الحرم", label: "سعود الشريم — الحرم", server: "https://cdn.mp3quran.net/audio/saud-shuraim/r1/", haramKey: "shuraim", haramNote: "مصحف من المسجد الحرام كامل ١١٤ سورة" }
];

const FOLLOW_KEY = "temon_follow_mode_v1";
const ROTATE_KEY = "temon_rotate_reciters_v1";
let followMode = false;
let autoRotate = false;
let rotatingReciter = false;

try {
  followMode = localStorage.getItem(FOLLOW_KEY) === "on";
  autoRotate = localStorage.getItem(ROTATE_KEY) === "on";
} catch (error) {
  followMode = false;
  autoRotate = false;
}

const RECITER_KEY = "temon_reciter_v1";

let currentReciter = RECITERS.find(r => r.name === "سعد الغامدي") || RECITERS[RECITERS.length - 1];

function setupReciters() {
  const select = el("reciterSelect");

  if (!select) return;

  RECITERS.forEach((reciter, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = reciter.label || (reciter.haramKey ? reciter.name + " — الحرم" : reciter.name);
    select.appendChild(option);
  });

  try {
    const saved = localStorage.getItem(RECITER_KEY);

    if (saved !== null && saved !== "") {
      const index = Number(saved);

      if (Number.isInteger(index) && RECITERS[index]) {
        currentReciter = RECITERS[index];
      }
    }
  } catch (error) {
    console.warn("تعذر قراءة القارئ المحفوظ:", error);
  }

  select.value = String(RECITERS.indexOf(currentReciter));

  select.addEventListener("change", () => {
    const chosen = RECITERS[Number(select.value)];

    if (!chosen) return;

    currentReciter = chosen;
    radioServer = chosen.server;

    try {
      localStorage.setItem(RECITER_KEY, String(RECITERS.indexOf(chosen)));
    } catch (error) {
      console.warn("تعذر حفظ القارئ:", error);
    }

    const line = el("radioReciterLine");
    if (line) {
      line.textContent = "تلاوة متتابعة بصوت الشيخ " + chosen.name;
    }

    message(
      el("radioStatus"),
      chosen.haramNote
        ? `القارئ بقى ${chosen.name} — ${chosen.haramNote}. اختر سورة واضغط تشغيل.`
        : `القارئ بقى ${chosen.name}. اختر سورة واضغط تشغيل.`
    );

    // لو فيه سورة شغالة، نكملها بصوت القارئ الجديد
    if (!audio.paused && playingSurah) {
      playSurah(playingSurah);
    }
  });
}

function setupRadio() {
  setupReciters();

  radioServer = currentReciter.server;

  message(
    el("radioStatus"),
    "تم تجهيز مصدر التلاوة. اختر سورة واضغط تشغيل."
  );
}

function surahFile(number) {
  const map = currentReciter && currentReciter.haramKey ? HARAM_AUDIO[currentReciter.haramKey] : null;
  const haram = map ? map[Number(number)] : null;

  if (haram) return haram;

  return (
    radioServer +
    String(number).padStart(3, "0") +
    ".mp3"
  );
}

function surahLabel(number) {
  const option = el("radioSurahSelect").querySelector(
    `option[value="${number}"]`
  );

  return option?.textContent || `السورة ${number}`;
}

function playSurah(number) {
  if (!radioServer) {
    message(
      el("radioStatus"),
      "مصدر الصوت لم يكتمل تحميله بعد."
    );
    return;
  }

  if (!number || number < 1 || number > 114) return;

  // إيقاف صوت الآية عند بدء الإذاعة
  stopVersePlayback();

  playingSurah = Number(number);
  currentDuaIndex = null;
  const duaSelect = el("radioDuaSelect");
  if (duaSelect) duaSelect.value = "";
  el("radioSurahSelect").value = String(number);

  audio.src = surahFile(number);

  audio.play()
    .then(() => {
      el("radioNowPlaying").textContent =
        `تلاوة ${surahDisplayName(surahLabel(number))} — ${currentReciter.name}`;

      message(
        el("radioStatus"),
        "التلاوة تعمل. سيتم الانتقال للسورة التالية تلقائيًا عند الانتهاء."
      );
    })
    .catch(error => {
      console.error("Audio playback error:", error);

      message(
        el("radioStatus"),
        "تعذر بدء التشغيل. اضغط تشغيل مرة أخرى."
      );
    });
}

el("radioPlayBtn").addEventListener("click", () => {
  // لو فيه دعاء مختار من القائمة، زرار التشغيل يشغّل الدعاء نفسه مش تلاوة
  if (currentDuaIndex !== null) {
    if (audio.paused) {
      audio.play()
        .then(() => {
          const tracks = duaTracks();
          const track = tracks[currentDuaIndex];
          const now = el("radioNowPlaying");

          if (now && track) now.textContent = duaLabel(track);

          message(
            el("radioStatus"),
            "الدعاء شغال. هينتقل للي بعده لوحده عند الانتهاء."
          );
        })
        .catch(() => {
          message(el("radioStatus"), "تعذر تشغيل الدعاء. جرّب تاني.");
        });
    }

    return;
  }

  const selected =
    Number(el("radioSurahSelect").value) ||
    playingSurah ||
    1;

  if (audio.src && audio.paused && playingSurah === selected) {
    audio.play().catch(() => {
      message(el("radioStatus"), "تعذر استكمال التشغيل.");
    });
  } else {
    playSurah(selected);
  }
});

el("radioPauseBtn").addEventListener("click", () => {
  audio.pause();

  message(
    el("radioStatus"),
    "تم إيقاف التلاوة مؤقتًا."
  );
});

el("radioStopBtn").addEventListener("click", () => {
  audio.pause();
  audio.currentTime = 0;

  message(
    el("radioStatus"),
    "تم إيقاف التلاوة."
  );
});

el("radioSurahSelect").addEventListener("change", event => {
  const number = Number(event.target.value);

  if (number) {
    playingSurah = number;

    // اختيار سورة يخرج من وضع الدعاء
    currentDuaIndex = null;

    const duaSelect = el("radioDuaSelect");
    if (duaSelect) duaSelect.value = "";
  }
});

const radioDuaSelect = el("radioDuaSelect");

if (radioDuaSelect) {
  radioDuaSelect.addEventListener("change", event => {
    const value = event.target.value;

    if (value === "") return;

    playDua(Number(value));
  });
}

audio.addEventListener("ended", () => {
  if (currentDuaIndex !== null) {
    nextDua();
    return;
  }

  const nextSurah =
    playingSurah >= 114 ? 1 : playingSurah + 1;

  // الشيخ مبيتغيّرش غير لما يخلّص السورة اللي بيقراها
  if (autoRotate) {
    let gap = 0;

    if (reciterSwitchDue()) {
      rotateReciter();
      gap = RECITER_SWITCH_GAP_MS;
    }

    if (gap) {
      message(
        el("radioStatus"),
        "خلصت السورة — نكمّل بصوت الشيخ " + currentReciter.name + "."
      );
      setTimeout(() => playSurah(nextSurah), gap);
      return;
    }
  }

  playSurah(nextSurah);
});

audio.addEventListener("error", () => {
  message(
    el("radioStatus"),
    "حدث خطأ في تحميل ملف الصوت. جرّب سورة أخرى."
  );
});

setupRadio();




// ==========================================
// 15ب) قسم الأدعية والرقية
// ==========================================
const DUA_GROUPS = [
  { key: "khatm", title: "أدعية ختم القرآن من الحرم", note: "تسجيلات الحرم المكي — ليلة ٢٩ رمضان" },
  { key: "qunut", title: "أدعية القنوت من التراويح", note: "الدوسري والمعيقلي بسنينها" },
  { key: "dosari", title: "أدعية الشيخ ياسر الدوسري", note: "من تراويح ١٤٢١ إلى ١٤٢٧" },
  { key: "jalil", title: "أدعية الشيخ خالد الجليل", note: "دعاء ختمة ليلة ٢٧ رمضان ١٤٤٤هـ" },
  { key: "ruqyah", title: "الرقية الشرعية", note: "بصوت الشيخ ياسر الدوسري" }
];

let currentDuaIndex = null;

function duaTracks() {
  return audioExtra.duas || [];
}

function duaLabel(track) {
  return track.sheikh ? track.title + " — " + track.sheikh : track.title;
}

function playDua(index) {
  const tracks = duaTracks();
  const track = tracks[index];
  if (!track) return;

  stopVersePlayback();
  currentDuaIndex = index;
  playingSurah = 0;

  audio.src = track.url;

  audio.play()
    .then(() => {
      const now = el("radioNowPlaying");
      if (now) now.textContent = duaLabel(track);
      message(el("radioStatus"), "الدعاء شغال. هينتقل للي بعده لوحده عند الانتهاء.");
      const select = el("radioDuaSelect");
      if (select) select.value = String(index);
    })
    .catch(() => {
      message(el("radioStatus"), "تعذر تشغيل الدعاء. جرّب تاني.");
    });
}

function nextDua() {
  const tracks = duaTracks();
  if (!tracks.length) return;
  const next = (currentDuaIndex === null ? 0 : currentDuaIndex + 1) % tracks.length;
  playDua(next);
}

const DUAS_TEXT_URL = "duas-text.json";
let duasTextData = null;

function loadDuasText() {
  if (duasTextData) return Promise.resolve(duasTextData);
  return fetch(DUAS_TEXT_URL)
    .then(res => (res.ok ? res.json() : null))
    .then(data => {
      duasTextData = data;
      renderDuasSection();
      return data;
    })
    .catch(error => {
      console.warn("تعذر تحميل نصوص الأدعية:", error);
      return null;
    });
}

function renderDuasSection() {
  const box = el("duasText");
  if (!box) return;

  if (!duasTextData || !Array.isArray(duasTextData.sections)) {
    message(box, "جارٍ تحميل الأدعية...");
    loadDuasText();
    return;
  }

  box.replaceChildren();

  duasTextData.sections.forEach(section => {
    const card = document.createElement("div");
    card.className = "card";

    const head = document.createElement("h3");
    head.textContent = section.heading;
    card.appendChild(head);

    (section.paragraphs || []).forEach(text => {
      const p = document.createElement("p");
      p.textContent = text;
      card.appendChild(p);
    });

    box.appendChild(card);
  });
}

function fillRadioDuaSelect() {
  const select = el("radioDuaSelect");
  if (!select) return;

  const tracks = duaTracks();
  select.replaceChildren();

  const first = document.createElement("option");
  first.value = "";
  first.textContent = "— اختار دعاء أو رقية —";
  select.appendChild(first);

  tracks.forEach((track, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = duaLabel(track);
    select.appendChild(option);
  });
}

// ==========================================
// 16) الأحاديث النبوية - Fawaz Hadith API
// ==========================================

function setupBooks() {
  const select = el("hadithBooks");
  select.replaceChildren();

  BOOKS.forEach(book => {
    const option = document.createElement("option");
    option.value = book.id;
    option.textContent = book.name;
    select.appendChild(option);
  });
}

setupBooks();

const hadithBooksCache = new Map();

async function getBookData(bookId) {
  if (hadithBooksCache.has(bookId)) {
    return hadithBooksCache.get(bookId);
  }

  const data = await fetchJSON(`${HADITH_API}/${bookId}.json`);

  if (!Array.isArray(data.hadiths)) {
    throw new Error("تنسيق بيانات الكتاب غير متوقع.");
  }

  const bookData = {
    all: data.hadiths,
    metadata: data.metadata || {}
  };

  hadithBooksCache.set(bookId, bookData);
  return bookData;
}

function getHadithText(hadith) {
  return hadith?.text || "";
}

function renderHadithCard(hadith, container, bookLabel = "") {
  const card = document.createElement("article");
  card.className = "hadith-result";

  const reference = document.createElement("div");
  reference.className = "hadith-reference";

  reference.textContent =
    `${bookLabel} — الحديث رقم ${hadith.hadithnumber}`;

  const text = document.createElement("p");
  text.className = "hadith-text";
  text.textContent = getHadithText(hadith);

  card.append(reference, text);

  if (hadith.grades?.length) {
    const grade = document.createElement("div");
    grade.className = "hadith-grade";

    grade.textContent = "التخريج والدرجات: " +
      hadith.grades.map(item =>
        [item.name, item.grade].filter(Boolean).join(": ")
      ).join(" — ");

    card.appendChild(grade);
  }

  container.appendChild(card);
}

async function loadHadith() {
  const book = el("hadithBooks").value;
  const number = Number(el("hadithNumber").value);
  const container = el("hadithList");

  if (!Number.isInteger(number) || number < 1) {
    message(container, "أدخل رقم حديث صحيح.");
    return;
  }

  container.textContent = "جارٍ تحميل الحديث...";

  try {
    const bookData = await getBookData(book);

    const hadith = bookData.all.find(item =>
      Number(item.hadithnumber) === number
    );

    if (!hadith) {
      message(container, "لم يتم العثور على الحديث بهذا الرقم.");
      return;
    }

    container.replaceChildren();

    renderHadithCard(
      hadith,
      container,
      BOOKS.find(item => item.id === book)?.name || book
    );

  } catch (error) {
    console.error("Hadith loading error:", error);
    message(container, "تعذر تحميل الحديث. راجع Console لمعرفة الخطأ.");
  }
}

el("loadHadith").addEventListener("click", loadHadith);

el("hadithNumber").addEventListener("keydown", event => {
  if (event.key === "Enter") loadHadith();
});

async function searchHadith() {
  const query = normalizeArabic(el("hadithSearch").value);
  const book = el("hadithBooks").value;
  const container = el("hadithList");

  if (query.length < 2) {
    message(container, "اكتب كلمتين أو حرفين على الأقل للبحث.");
    return;
  }

  container.textContent = "جارٍ تحميل الكتاب والبحث...";

  try {
    const bookData = await getBookData(book);

    const results = bookData.all.filter(hadith =>
      normalizeArabic(getHadithText(hadith)).includes(query)
    ).slice(0, 20);

    container.replaceChildren();

    if (!results.length) {
      message(container, "لم نعثر على نتائج مطابقة.");
      return;
    }

    const heading = document.createElement("div");
    heading.className = "small";
    heading.textContent =
      `نتائج البحث: ${results.length} حديث (من أول 20 نتيجة)`;

    container.appendChild(heading);

    const bookName =
      BOOKS.find(item => item.id === book)?.name || book;

    results.forEach(hadith =>
      renderHadithCard(hadith, container, bookName)
    );

  } catch (error) {
    console.error("Hadith search error:", error);
    message(container, "تعذر البحث في الكتاب. حاول مرة أخرى.");
  }
}

el("searchHadithBtn").addEventListener("click", searchHadith);

el("hadithSearch").addEventListener("keydown", event => {
  if (event.key === "Enter") searchHadith();
});


// ==========================================
// 17) زاد المسلم - نظام المحتوى العلمي
// ==========================================

// محتوى الأبواب بقى في ملف knowledge.json لوحده (1.8MB) بيتحمّل عند الحاجة
// عشان صفحة الموقع تفتح بسرعة من غير ما السكربت يتقل.

let knowledgeData = { prophets: null, fiqh: null, aqeedah: null };
let knowledgeLoad = null;

function loadKnowledgeData() {
  if (knowledgeLoad) return knowledgeLoad;

  knowledgeLoad = fetch("knowledge.json")
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(data => {
      knowledgeData = data;
      return data;
    })
    .catch(error => {
      console.warn("تعذر تحميل محتوى الأبواب:", error);
      knowledgeLoad = null;
      return null;
    });

  return knowledgeLoad;
}


const hadithSharahData = [
 {
  "title": "الحديث الأول: النية أساس العمل",
  "matn": "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ فَهِجْرَتُهُ إِلَى اللَّهِ وَرَسُولِهِ وَمَنْ كَانَتْ هِجْرَتُهُ لِدُنْيَا يُصِيبُهَا أَوِ امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ.",
  "gist": "الأعمال تُحاسب عليها بنيّتك، فالعمل نفسه لا قيمة له إلا بما قصده صاحبه: من عمل لله قُبل عمله، ومن عمل لغير الله ضاع تعبه.",
  "sharh": "والمعنى الثاني: بمعنى تمييز المقصود بالعمل وهل هو لله وحده لا شريك له أم لله وغيره وهذه هي النية التي يتكلم فيها العارفون في كتبهم في كلامهم على الإخلاص وتوابعه وهي التي توجد كثيرًا في كلام السلف المتقدمين وقد صنف أبو بكر بن أبي الدنيا مصنفًا سماه كتاب الإخلاص والنية وإنما أراد هذه النية وهي النية التي يتكرر ذكرها في كلام النبي ﷺ تارة بلفظ النية وتارة بلفظ الإرادة وتارة بلفظ مقارب لذلك.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الأول"
 },
 {
  "title": "الحديث الثاني: أركان الدين: الإسلام والإيمان والإحسان",
  "matn": "بَيْنَمَا نَحْنُ جُلُوسٌ عِنْدَ رَسُولِ اللَّهِ ﷺ ذَاتَ يَوْمٍ إِذْ طَلَعَ عَلَيْنَا رَجُلٌ شَدِيدُ بَيَاضِ الثِّيَابِ شَدِيدُ سَوَادِ الشَّعَرِ لاَ يُرَى عَلَيْهِ أَثَرُ السَّفَرِ وَلاَ يَعْرِفُهُ مِنَّا أَحَدٌ حَتَّى جَلَسَ إِلَى النَّبِيَّ ﷺ فَأَسْنَدَ رُكْبَتَيْهِ إِلَى رُكْبَتَيْهِ وَوَضَعَ كَفَّيْهِ عَلَى فَخِذَيْهِ وَقَالَ يَا مُحَمَّدُ أَخْبِرْنِي عَنِ الإِسْلاَمِ فَقَالَ رَسُولُ اللَّهِ ﷺ أَنْ تَشْهَدَ أَنْ لاَ إِلَهَ إِلاَّ اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ وَتُقِيمَ الصَّلاَةَ وَتُؤْتِيَ الزَّكَاةَ وَتَصُومَ رَمَضَانَ وَتَحُجَّ الْبَيْتَ إِنِ اسْتَطَعْتَ إِلَيْهِ سَبِيلاً قَالَ صَدَقْتَ قَالَ فَعَجِبْنَا لَهُ يَسْأَلُهُ وَيُصَدِّقُهُ قَالَ فَأَخْبَرَنِي عَنِ الإِيمَانِ قَالَ أَنْ تُؤْمِنَ بِاللَّهِ وَمَلاَئِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ وَالْيَوْمِ الآخِرِ وَتُؤْمِنُ بِالْقَدَرِ خَيْرِهِ وَشَرِّهِ قَالَ صَدَقْتَ قَالَ فَأَخْبِرْنِي عَنِ الإِحْسَانِ قَالَ أَنْ تَعْبُدَ اللَّهَ كَأَنَّكَ تَرَاهُ فَإِنْ لَمْ تَكُنْ تَرَاهُ فَإِنَّهُ يَرَاكَ قَالَ صَدَقَتْ قَالَ فَأَخْبِرْنِي عَنِ السَّاعَةِ قَالَ مَا الْمَسْئُولُ عَنْهَا بِأَعْلَمَ مِنَ السَّائِلِ قَالَ فَأَخْبِرْنِي عَنْ أَمَارَاتِهَا قَالَ أَنْ تَلِدَ الأَمَةُ رَبَّتَهَا وَأَنْ تَرَى الْحُفَاةَ الْعُرَاةَ الْعَالَةَ رِعَاءَ الشَّاءِ يَتَطَاوَلُونَ فِي الْبُنْيَانِ ثُمَّ انْطَلَقَ فَلَبِثَ مَلِيًّا ثُمَّ قَالَ يَا عُمَرُ أَتَدْرِي مَنِ السَّائِلُ قُلْتُ اللَّهُ وَرَسُولُهُ أَعْلَمُ قَالَ هَذَا جِبْرِيلُ أَتَاكُمْ يُعَلِّمُكُمُ دِينِكُمْ.",
  "gist": "الدين ثلاثة درجات: الإسلام بأعمال ظاهرة، والإيمان بما في القلب، والإحسان أن تعبد الله كأنك تراه.",
  "sharh": "وفي حديث جبريل سمي النبي ﷺ الإسلام والإيمان والإحسان دينا وهذا أيضًا مما يدل على أن أحد الاسمين إذا أفرد دخل فيه الآخر وإنما يفرق بينهما حيث قرن أحد الاسمين بالآخر فيكون حينئذ المراد بالإيمان جنس تصديق القلب وبالإسلام جنس العمل.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثاني"
 },
 {
  "title": "الحديث الثالث: أركان الإسلام الخمسة",
  "matn": "بُنِيَ الإِسْلاَمُ عَلَى خَمْسٍ شَهَادَةِ أَنْ لاَ إِلَهَ إِلاَّ اللَّهُ وَأَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ وَإِقَامِ الصَّلاَةِ وَإِيتَاءِ الزَّكَاةِ وَحَجِّ الْبَيْتِ وَصَوْمِ رَمَضَانَ.",
  "gist": "بُني الإسلام على خمس: الشهادتان، والصلاة، والزكاة، وصوم رمضان، وحج البيت. من أقامها فقد أقام دينه.",
  "sharh": "وخرج محمد بن نصر المروزي من حديث عبادة بن الصامت رضي الله عنه عن النبي ﷺ قال لا تترك الصلاة متعمدًا فمن تركها متعمدًا فقد خرج من الملة وفي حديث معاذ رضي الله عنه عن النبي ﷺ رأس الأمر الإسلام وعموده الصلاة فجعل الصلاة كعمود الفسطاط الذي لا يقوم الفسطاط إلا به ولا يثبت إلا به ولو سقط العمود لسقط الفسطاط ولم يثبت بدونه.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثالث"
 },
 {
  "title": "الحديث الرابع: مراحل الخلق والقدر",
  "matn": "وَهُوَ الصَّادِقُ الْمَصْدُوقُ إِنَّ أَحَدَكُمْ يُجْمَعُ خَلْقُهُ فِي بَطْنِ أُمِّهِ أَرْبَعِينَ يَوْمًا نُطْفَةً ثُمَّ يَكُونُ عَلَقَةً مِثْلَ ذَلِكَ ثُمَّ يَكُونُ مُضْغَةً مِثْلَ ذَلِكَ ثُمَّ يُرْسَلُ إِلَيْهِ الْمَلَكُ فَيَنْفُخُ فِيهِ الرُّوحَ وَيُؤْمَرُ بِأَرْبَعِ كَلِمَاتٍ بِكَتْبِ رِزْقِهِ وَأَجَلِهِ وَعَمَلِهِ وَشَقِيٌّ أَوْ سَعِيدٌ فَوَاللَّهِ الَّذِي لاَ إِلَهَ غَيْرُهُ إِنَّ أَحَدَكُمْ لَيَعْمَلُ بِعَمَلِ أَهْلِ الْجَنَّةِ حَتَّى مَا يَكُونَ بَيْنَهُ وَبَيْنَهَا إِلاَّ ذِرَاعٌ فَيَسْبِقُ عَلَيْهِ الْكِتَابُ فَيَعْمَلُ بِعَمَلِ أَهْلِ النَّارِ فَيَدْخُلُهَا وَإِنَّ أَحَدَكُمْ لَيَعْمَلُ بِعَمَلِ أَهْلِ النَّارِ حَتَّى مَا يَكُونَ بَيْنَهُ وَبَيْنَهَا إِلاَّ ذِرَاعٌ فَيَسْبِقُ عَلَيْهِ الْكِتَابُ فَيَعْمَلُ بِعَمَلِ أَهْلِ الْجَنَّةِ فَيَدْخُلُهَا.",
  "gist": "الإنسان في بطن أمه أربعون يومًا نطفة، ثم علقة، ثم مضغة، ثم يُنفخ فيه الروح ويُكتب رزقه وأجله وعمله ومصيره.",
  "sharh": "والمراد بالإنسان آدم عليه السلام ومعلوم أن تسويته ونفخ الروح فيه كان قبل جعل نسله من سلالة من ماء مهين لكن لما كان المقصود ذكره قدرة الله عز وجل في مبدأ خلق آدم وخلق نسله عطفت أحدهما على الآخر وأخر ذكر تسوية آدم ونفخ الروح وإن كان ذلك متوسطا بين خلق آدم من طين وبين خلق نسله والله أعلم.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الرابع"
 },
 {
  "title": "الحديث الخامس: البدعة: ما ليس عليه أمر الشرع",
  "matn": "مَنْ أَحْدَثَ فِي أَمْرِنَا هَذَا مَا لَيْسَ مِنْهُ فَهُوَ رَدٌّ.",
  "gist": "كل عمل يُتقرَّب به إلى الله لم يشرعه النبي ﷺ فهو مردود، ولو كان صاحبه حسن النية.",
  "sharh": "وقد حكى عبد الرحمن بن مهدي عن قوم من أصحاب الكلام يقال لهم الشمرية أصحاب أبي شمر أنهم يقولون إنه من صلى في ثوب كان في ثمنه درهم حرام أن عليه إعادة صلاته وقال ما سمعت قولًا أخبث من قولهم نسأل الله العافية وعبد الرحمن بن مهدي من أكابر فقهاء أهل الحديث المطلعين على مقالات السلف وقد استنكر هذا القول وجعله بدعة فدل على أنه لم يعلم عن أحد من السلف القول بإعادة الصلاة في مثل هذا ويشبه هذا الحج بمال حرام وقد ورد في حديث أنه مردود على صاحبه ولكنه حديث لا يثبت وقد أختلف العلماء هل يسقط به الفرض أم لا وقريب من ذلك الذبح بآلة محرمة أو ذبح من لا يجوز له الذبح كالسارق فأكثر العلماء قالوا إنه تباح الذبيحة بذلك ومنهم من قال هي محرمة وكذا الخلاف في ذبح المحرم الصيد لكن القول بالتحريم فيه أشهر وأظهر لأنه منهي عنه بعينه فلهذا فرق من فرق من العلماء بين أن يكون النهي لمعنى يختص بالعبادة فيبطلها وبين أن لا يكون مختصا بها فلا يبطلها فالصلاة بالنجاسة أو بغير طهارة أو بغير ستارة أو إلى غير القبلة يبطلها لا ختصاص النهي بالصلاة بخلاف الصلاة في الغصب ويشهد لهذا أن الصيام لا يبطله إلا ارتكاب ما نهي عنه فيه بخصوصه وهو جنس الأكل والشرب والجماع بخلاف ما نهي عنه الصائم لا بخصوص الصيام كالكذب والغيبة عند الجمهور، وكذلك الحج ما يبطله إلا ما نهي عنه في الإحرام وهو الجماع ولا يبطله ما لا يختص بالإحرام من المحرمات كالقتل والسرقة وشرب الخمر، وكذلك الاعتكاف إنما يبطل بما نهي عنه فيه بخصوصه وهو الجماع وإنما يبطل بالسكر عندنا وعند الأكثرين لنهي السكران عن قربان المسجد ودخوله على أحد التأويلين في قوله تعالى {لاَ تَقْرَبُواْ الصَّلاَةَ وَأَنتُمْ سُكَارَى} أن المراد مواضع الصلاة فصار كالحائض ولا يبطل الاعتكاف بغيره من ارتكابه الكبائر عندنا وعند كثير من العلماء.",
  "source": "رواه البخاري ومسلم، وفي رواية لمسلم: «من عمل عملًا ليس عليه أمرنا فهو رد»",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الخامس"
 },
 {
  "title": "الحديث السادس: الحلال والحرام والمشتبهات",
  "matn": "إِنَّ الْحَلاَلَ بَيِّنٌ وَإِنَّ الْحَرَامَ بَيِّنٌ وَبَيْنَهُمَا أمور مُشْتَبِهَاتٌ لاَ يَعْلَمُهُنَّ كَثِيرٌ مِنَ النَّاسِ فَمَنِ اتَّقَى الشُّبُهَاتِ فَقَدْ اسْتَبْرَأَ لِدِينِهِ وَعِرْضِهِ وَمَنْ وَقَعَ فِي الشُّبُهَاتِ وَقَعَ فِي الْحَرَامِ كَالرَّاعِي يَرْعَى حَوْلَ الْحِمَى يُوشِكُ أَنْ يَرْتَعَ فِيهِ أَلاَ وَإِنَّ لِكُلِّ مَلِكٍ حِمًى أَلاَ وَإِنَّ حِمَى اللَّهِ مَحَارِمُهُ أَلاَ وَإِنَّ فِي الْجَسَدِ مُضْغَةً إِذَا صَلَحَتْ صَلَحَ الْجَسَدُ كُلُّهُ وَإِذَا فَسَدَتْ فَسَدَ الْجَسَدُ كُلُّهُ أَلاَ وَهِيَ الْقَلْبُ.",
  "gist": "الحلال واضح والحرام واضح، وبينهما أمور مشتبهة لا يعرفها كثير من الناس؛ فمن تركها احتاط لدينه وعرضه.",
  "sharh": "وكلام النبي ﷺ يدل على أن هذه المشتبهات من الناس من يعلمها وكثير منهم لا يعلمها فدخل فيمن لا يعلمها نوعان: أحدهما: من يتوقف فيها لاشتباهها عليه. والثاني: من يعتقدها على غير ما هي عليه.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السادس"
 },
 {
  "title": "الحديث السابع: الدين النصيحة",
  "matn": "الدِّينُ النَّصِيحَةُ قُلْنَا لِمَنْ قَالَ لِلَّهِ وَلِكِتَابِهِ وَلِرَسُولِهِ وَلأَئِمَّةِ الْمُسْلِمِينَ وَعَامَّتِهِمْ.",
  "gist": "الدين كله نصيحة: إخلاص لله، واتباع لكتابه ورسوله، ونصح لأئمة المسلمين وعامتهم.",
  "sharh": "وقد حكى الإمام أبو عبدالله محمد بن نصر المروزي في كتابه تعظيم قدر الصلاة عن بعض أهل العلم أنه فسر هذا الحديث بما لا مزيد على حسنه ونحن نحكيه هاهنا بلفظه إن شاء الله تعالى قال محمد بن نصر قال بعض أهل العلم جماع تفسير النصيحة هي عناية القلب للمنصوح له كائنا من كان وهي على وجهين أحدهما فرض والآخر نافلة فالنصيحة المفترضة لله هي شدة العناية من الناصح باتباع محبة الله في أداء ما فرض ومجانبة ما حرم وأما النصيحة التي هي نافلة فهي إيثار محبته على محبة نفسه وذلك أن يعرض له أمران أحدهما لنفسه والآخر لربه فيبدأ بما كان لربه ويؤخر ما كان لنفسه فهذه جملة تفسير النصيحة لله الفرض منه، وكذلك تفسير النافلة وسنذكر بعضه ليفهم بالتفسير من لا يفهم بالجملة فالفرض منها مجانبة نهيه وإقامة فرضه بجميع جوارحه ما كان مطيقا له فإن عجر عن الإقامة بفرضه لآفة حلت به من مرض أو حبس أو غير ذلك عزم على أداء ما افترض عليه متى زالت عنه العلة المانعة له قال الله عز وجل {لَّيْسَ عَلَى الضُّعَفَاء وَلاَ عَلَى الْمَرْضَى} التوبة فسماهم محسنين لنصيحتهم لله بقلوبهم لما منعوا من الجهاد بأنفسهم وقد ترفع الأعمال كلها عن العبد في بعض الحالات ولا يرفع عنهم النصح لله فلو كان من مرض بحال لا يمكنه عمل شيء من جوارحه بلسان ولا غيره غير أن عقله ثابت لم يسقط عنه النصح لله بقلبه وهو أن يندم على ذنوبه وينوي إن صح أن يقوم بما افترض الله عليه ويجتنب ما نهاه عنه وإلا كان غير ناصح لله بقلبه، وكذلك النصح لله ولرسوله ﷺ فيما أوجبه على الناس عن أمر ربه ومن النصح الواجب لله أن لا يرضى بمعصية العاصي ويحب طاعة من أطاع الله ورسوله وأما النصيحة التي هي نافلة لا فرض فبذل المجهود بإيثار الله تعالى على كل محبوب بالقلب وسائر الجوارح حتى لا يكون في الناصح فضلًا عن غيره لأن الناصح إذا اجتهد لم يؤثر نفسه عليه وقام بكل ما كان في القيام به سروره ومحبته فكذلك الناصح لربه ومن تنفل لله بدون الاجتهاد فهو ناصح على قدر عمله غير مستحق للنصح بكماله وأما النصيحة لكتابه فشدة حبه وتعظيم قدره إذ هو كلام الخالق وشدة الرغبة في فهمه وشدة العناية في تدبره والوقوف عند تلاوته لطلب معاني ما أحب مولاه أن يفهمه عنه أو يقوم به له بعد ما يفهمه، وكذلك الناصح من العباد يفهم وصية من ينصحه إن ورد عليه كتاب من غني يفهمه ليقوم عليه بما كتب فيه إليه فكذلك الناصح لكتاب ربه يعني يفهمه ليقوم لله بما أمره به كما يحب ربنا ويرضي ثم ينشر ما فهم في العباد ويديم دراسته بالمحبة له والتخلق بأخلاقه والتأدب بآدابه.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السابع"
 },
 {
  "title": "الحديث الثامن: حرمة الدم والمال والعرض",
  "matn": "أُمِرْتُ أَنْ أُقَاتِلَ النَّاسَ حَتَّى يَشْهَدُوا أَنْ لاَ إِلَهَ إِلاَّ اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، وَيُقِيمُوا الصَّلاَةَ، وَيُؤْتُوا الزَّكَاةَ، فَإِذَا فَعَلُوا ذَلِكَ عَصَمُوا مِنِّي دِمَاءَهُمْ وَأَمْوَالَهُمْ إِلاَّ بِحَقِّ الإِسْلاَمِ، وَحِسَابُهُمْ عَلَى اللَّهِ تَعَالَى.",
  "gist": "لا يُقاتل الناس إلا حتى يشهدوا بالتوحيد ويقيموا الصلاة ويؤتوا الزكاة؛ فإذا فعلوا حُرمت دماؤهم وأموالهم.",
  "sharh": "وقد روي عن سفيان بن عيينة أنه قال كان هذا في أول الإسلام قبل فرض الصلاة والصيام والزكاة والهجرة وهذا ضعيف جدًا وفي صحته عن سفيان نظر فإن رواة هذه الأحاديث إنما صحبوا رسول الله ﷺ في المدينة وبعضهم تأخر إسلامه.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثامن"
 },
 {
  "title": "الحديث التاسع: اجتنب النواهي وافعل ما تستطيع",
  "matn": "مَا نَهَيْتُكُمْ عَنْهُ فَاجْتَنِبُوهُ وَمَا أَمَرْتُكُمْ بِهِ فَأْتُوا مِنْهُ مَا اسْتَطَعْتُمْ فَإِنَّمَا أَهْلَكَ الَّذِينَ مِنْ قَبْلِكُمْ كَثْرَةُ مَسَائِلِهِمْ وَاخْتِلاَفُهُمْ عَلَى أَنْبِيَائِهِمْ.",
  "gist": "ما نهاك عنه النبي ﷺ فاجتنبه كله، وما أمرك به فافعل منه ما تستطيع، ولا تُكثر السؤال والجدال.",
  "sharh": "وقال في الحج {وَلِلّهِ عَلَى النَّاسِ حِجُّ الْبَيْتِ مَنِ اسْتَطَاعَ إِلَيْهِ سَبِيلاً} آل عمران وأما النهي فالمطلوب عدمه وذلك هو الأصل فالمقصود استمرار العدم الأصلي وذلك ممكن وليس فيه ما لا يستطاع وهذا فيه أيضًا نظر فإن الداعي إلى فعل المعاصي قد يكون قويا لا صبر معه للعبد على الامتناع مع فعل المعصية مع القدرة عليها فيحتاج للكف عنها حينئذ إلى مجاهدة شديدة وربما كانت أشق على النفوس من مجرد مجاهدة النفوس على فعل الطاعات ولهذا يوجد كثيرًا من يجتهد في فعل الطاعات ولا يقوي على ترك المحرمات وقد سئل عمر عن قوم يشتهون المعصية ولا يعملون بها فقال أولئك قوم امتحن الله قلوبهم للتقوى لهم مغفرة وأجر عظيم.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث التاسع"
 },
 {
  "title": "الحديث العاشر: الطيب لا يُقبل منه إلا طيب",
  "matn": "إِنَّ اللَّهَ تَعَالَى طَيِّبٌ لاَ يَقْبَلُ إِلاَّ طَيِّبًا وَإِنَّ اللَّهَ تَعَالَى أَمَرَ الْمُؤْمِنِينَ بِمَا أَمَرَ بِهِ الْمُرْسَلِينَ فَقَالَ تَعَالَى يَا أَيُّهَا الرُّسُلُ كُلُوا مِنَ الطَّيِّبَاتِ وَاعْمَلُوا صَالِحًا الْمُؤْمِنُونَ وَقَالَ تَعَالَى يَا أَيُّهَا الَّذِينَ آمَنُوا كُلُوا مِنْ طَيِّبَاتِ مَا رَزَقْنَاكُمْ} وَاشْكُرُواْ لِلَّهِ أَنْ كُنْتُمْ إِيَّاهُ تَعْبُدُونَ الْبَقَرَةِ ثُمَّ ذَكَرَ الرَّجُلَ يُطِيلُ السَّفَرَ أَشْعَثَ أَغْبَرَ يَمُدُّ يَدَيْهِ إِلَى السَّمَاءِ يَا رَبِّ يَا رَبِّ وَمَطْعَمُهُ حَرَامٌ وَمَشْرَبُهُ حَرَامٌ وَمَلْبَسُهُ حَرَامٌ وَغُذِيَ بِالْحَرَامِ فَأَنَّى يُسْتَجَابُ لِذَلِكَ.",
  "gist": "الله طيب لا يقبل إلا طيبًا؛ فالمال الحرام يمنع قبول العمل وإجابة الدعاء.",
  "sharh": "وسئل مالك وسفيان عمن يقول في الدعاء يا سيدي فقال ألا يقول يا رب زاد مالك كما قالت الأنبياء في دعائهم وأما ما يمنع إجابة الدعاء فقد أشار ﷺ إلى أنه التوسع في الحرام أكلا وشربا ولبسا وتغذية وقد سبق حديث ابن عباس في هذا المعنى أيضًا وأن النبي ﷺ قال لسعد أطب مطعمك تكن مستجاب الدعوة فأكل الحرام وشربه ولبسه والتغذي به سبب موجب لعدم إجابة الدعاء وروى عكرمة بن عمار حدثنا الأصفر قال قيل لسعد بن أبي وقاص تستجاب دعوتك من بين أصحاب رسول الله ﷺ قال ما رفعت إلى فمي لقمة إلا وأنا عالم من أين مجيئها ومن أين خرجت وعن وهب بن منبه قال من سره أن يستجيب الله دعوته فليطيب طعمته وعن سهل بن عبدالله قال من أكل الحلال أربعين صباحا أجيبت دعوته وعن يوسف بن أسباط قال بلغنا أن دعاء العبد يحبس عن السموات بسوء المطعم، وقوله ﷺ فأنى يستجاب لذلك معناه كيف يستجاب له فهو استفهام وقع على وجه التعجب والاستبعاد وليس صريحا في استحالة الاستجابة ومنعها بالكلية فيؤخذ من هذا أن التوسع في الحرام والتغذي به من جملة موانع الإجابة وقد يوجد ما يمنع هذا المانع من منعه وقد يكون ارتكاب المحرمات الفعلية مانعا من الإجابة أيضًا، وكذلك ترك الواجبات كما في الحديث أن ترك الأمر بالمعروف والنهي عن المنكر يمنع استجابة دعاء الأخيار وفعل الطاعات يكون موجبا لاستجابة الدعاء ولهذا لما توسل الذين دخلوا الغار وانطبقت الصخرة عليهم بأعمالهم الصالحة التي أخلصوا فيها لله تعالى ودعوا الله بها أجيبت دعوتهم وقال وهب ابن منبه مثل الذي يدعو بغير عمل كمثل الذي يرمي بغير وتر، وعنه قال العمل الصالح يبلغ الدعاء ثم تلا قوله تعالى {إِلَيْهِ يَصْعَدُ الْكَلِمُ الطَّيِّبُ وَالْعَمَلُ الصَّالِحُ يَرْفَعُهُ} فاطر وعن عمر بن الخطاب رضي الله عنه قال بالورع عما حرم الله يقبل الله الدعاء والتسبيح وعن أبي ذر رضي الله عنه قال يكفي مع البر من الدعاء مثل ما يكفي الطعام من الملح وقال محمد بن واسع يكفي من الدعاء مع الورع اليسير وقيل لسفيان لو دعوت الله قال إن ترك الذنوب هو الدعاء وقال الليث رأى موسى عليه الصلاة والسلام رجلًا رافعا يديه وهو يسأل الله مجتهدا فقال موسى عليه السلام أي رب عبدك دعاك حتى رحمته وأنت أرحم الراحمين فما صنعت في حاجته فقال يا موسى لو رفع يديه حتى ينقطع ما نظرت في حاجته حتى ينظر في حقي.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث العاشر"
 },
 {
  "title": "الحديث الحادي عشر: دع ما يريبك إلى ما لا يريبك",
  "matn": "دَعْ مَا يَرِيبُكَ إِلَى مَا لاَ يَرِيبُكَ.",
  "gist": "اترك ما تشك فيه إلى ما لا تشك فيه، فإن الشك يقلق القلب واليقين يطمئنه.",
  "sharh": "وقال هشام بن حسان ترك محمد بن سيرين أربعين ألفًا فيما لا ترون به اليوم بأسًا، وكان الحجاج بن دينار قد بعث طعامًا إلى البصرة مع رجل وأمره أن يبيعه يوم يدخل بسعر يومه فأتاه كتابه أني قدمت البصرة فوجدت الطعام منقصا فحبسته فزاد الطعام فازددت فيه كذا أو كذا فكتب إليه الحجاج إنك قد خنتنا وعملت بخلاف ما أمرناك به فإذا أتاك كتابي فتصدق بجميع ذلك الثمن ثمن الطعام على فقراء البصرة فليتني أسلم إذا فعلت ذلك وتنزه يزيد بن زريع عن خمسائة ألف من ميراث أبيه فلم يأخذه، وكان أبوه يلي الأعمال للسلاطين، وكان يزيد يعمل الخوص ويتقوت منه إلى أن مات رحمه الله.",
  "source": "رواه النسائي والترمذي وقال: حسن صحيح",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الحادي عشر"
 },
 {
  "title": "الحديث الثاني عشر: ترك ما لا يعني",
  "matn": "مِنْ حُسْنِ إِسْلاَمِ الْمَرْءِ تَرْكُهُ مَا لاَ يَعْنِيهِ.",
  "gist": "من حسن إسلام المرء أن يترك الكلام والفضول فيما لا يعنيه.",
  "sharh": "وقيل له استأنف العمل والمراد بالحسنات والسيئات التي كان أزلفها ما سبق منه قبل الإسلام وهذا يدل على أنه يثاب بحسناته في الكفر إذا أسلم ويمحي عنه سيئاته إذا أسلم لكن بشرط أن يحسن إسلامه ويتقي تلك السيئات في حال إسلامه. يُضَاعَفْ لَهُ الْعَذَابُ يَوْمَ الْقِيَامَةِ وَيَخْلُدْ فِيهِ مُهَانًا.",
  "source": "رواه الترمذي وغيره",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثاني عشر"
 },
 {
  "title": "الحديث الثالث عشر: محبة الخير للمسلمين",
  "matn": "لاَ يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ.",
  "gist": "لا يكمل إيمان المرء حتى يحب لأخيه من الخير ما يحبه لنفسه.",
  "sharh": "وكذا روي عن الفضيل بن عياض في هذه الآية قال لا يحب أن يكون نعله أجود من نعل غيره ولا شراكه أجود من شراك غيره وقد قيل إن هذا محمول على أنه إذا أراد الفخر على غيره لا بمجرد التجمل. وَقَالَ الَّذِينَ أُوتُوا الْعِلْمَ وَيْلَكُمْ ثَوَابُ اللَّهِ خَيْرٌ لِّمَنْ آمَنَ وَعَمِلَ صَالِحًا} القصص وأما قوله عز وجل {وَلاَ تَتَمَنَّوْاْ مَا فَضَّلَ اللَّهُ بِهِ بَعْضَكُمْ عَلَى بَعْضٍ} النساء.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثالث عشر"
 },
 {
  "title": "الحديث الرابع عشر: حرمة دم المسلم بغير حق",
  "matn": "لاَ يَحِلُّ دَمُ امْرِئٍ مُسْلِمٍ إِلاَّ بِإِحْدَى ثَلاَثٍ الثَّيِّبُ الزَّانِي وَالنَّفْسُ بِالنَّفْسِ وَالتَّارِكُ لِدِينِهِ الْمُفَارِقُ لِلْجَمَاعَةِ.",
  "gist": "لا يجوز قتل مسلم إلا بإحدى ثلاث: زنًا بعد إحصان، أو قتل نفس، أو ردة عن الإسلام.",
  "sharh": "هذا الحديث خرجاه في الصحيحين من رواية الأعمش عن عبدالله بن مرة عن مسروق عن ابن مسعود وفي رواية لمسلم التارك للإسلام بدل قوله التارك لدينه وفي هذا المعنى أحاديث متعددة فخرج مسلم من حديث عائشة رضي الله عنها عن النبي ﷺ مثل حديث ابن مسعود.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الرابع عشر"
 },
 {
  "title": "الحديث الخامس عشر: حفظ اللسان",
  "matn": "مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ وَمَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيُكْرِمْ جَارَهُ وَمَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيُكْرِمْ ضَيْفَهُ.",
  "gist": "من آمن بالله واليوم الآخر فليقل خيرًا أو ليصمت، وليُكرم جاره وضيفه.",
  "sharh": "وقوله ﷺ فليقل خيرًا أو ليصمت أمر بقول الخير وبالصمت عما عداه وهذا يدل على أنه ليس هناك كلام يساوي قوله والصمت عنه إما أن يكون خيرًا فيكون مأمورًا بقوله وإما أن يكون غير خير فيكون مأمورًا بالصمت عنه، وحديث معاذ وأم حبيبه يدلان على هذا.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الخامس عشر"
 },
 {
  "title": "الحديث السادس عشر: لا تغضب",
  "matn": "أَنَّ رَجُلًا قَالَ لِلنَّبِيِّ ﷺ: أَوْصِنِي. قَالَ: لَا تَغْضَبْ. فَرَدَّدَ مِرَارًا، قَالَ: لَا تَغْضَبْ.",
  "gist": "أوصى النبي ﷺ رجلًا بوصية جامعة: لا تغضب. والغضب يفسد العقل والدين.",
  "sharh": "وخرج الإمام أحمد من حديث عبدالله بن عمرو أنه سأل النبي ﷺ ماذا يباعدني من غضب الله عز وجل قال لا تغضب وقول الصحابي ففكرت فيما قال النبي ﷺ فإذا الغضب يجمع الشر كله يشهد لما ذكره أن الغضب جماع الشر كله.",
  "source": "رواه البخاري",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السادس عشر"
 },
 {
  "title": "الحديث السابع عشر: الإحسان في كل شيء",
  "matn": "إِنَّ اللَّهَ كَتَبَ الإِحْسَانَ عَلَى كُلِّ شَىْءٍ فَإِذَا قَتَلْتُمْ فَأَحْسِنُوا الْقِتْلَةَ وَإِذَا ذَبَحْتُمْ فَأَحْسِنُوا الذِّبْحَةَ وَلْيُحِدَّ أَحَدُكُمْ شَفْرَتَهُ وَلْيُرِحْ ذَبِيحَتَهُ.",
  "gist": "أحسن في كل شيء، حتى في القتل والذبح: أحسن الأداة وأرِح ما تذبحه.",
  "sharh": "وقد قيل إنه عين الموضع الذي يكون الضرب فيه أسهل على المقتول وهو فوق العظام ودون الدماغ. ووصى دريد بن الصمة قاتله أن يقتله كذلك، وكان النبي ﷺ إذا بعث سرية تغزوا في سبيل الله قال لهم لا تمثلوا ولا تقتلوا وليدا.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السابع عشر"
 },
 {
  "title": "الحديث الثامن عشر: التقوى وحسن الخلق",
  "matn": "اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ.",
  "gist": "اتق الله في كل مكان، وأتبع السيئة حسنة تمحها، وخالق الناس بخلق حسن.",
  "sharh": "وقد سبق من حديث أبي الطفيل عن معاذ أن النبي ﷺ قال له استح من الله استحياء رجل ذي هيبة من أهلك وهذا هو السبب الموجب لخشية الله في السر فإن من علم أن الله يراه حيث كان وأنه مطلع على باطنه وظاهره وسره وعلانيته واستحضر ذلك في خلواته أوجب له ذلك ترك المعاصي في السر وإلى هذا المعنى الإشارة في القرآن بقوله تعالى {وَاتَّقُواْ اللَّهَ الَّذِي تَسَاءلُونَ بِهِ وَالأَرْحَامَ إِنَّ اللَّهَ كَانَ عَلَيْكُمْ رَقِيبًا} النساء.",
  "source": "رواه الترمذي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثامن عشر"
 },
 {
  "title": "الحديث التاسع عشر: احفظ الله يحفظك",
  "matn": "كُنْتُ خَلْفَ النَّبِيِّ ﷺ يَوْمًا فَقَالَ لِي يَا غُلاَمُ إِنِّي أُعَلِّمُكَ كَلِمَاتٍ احْفَظِ اللَّهَ يَحْفَظْكَ احْفَظِ اللَّهَ تَجِدْهُ تُجَاهَكَ إِذَا سَأَلْتَ فَاسْأَلِ اللَّهَ وَإِذَا اسْتَعَنْتَ فَاسْتَعِنْ بِاللَّهِ وَاعْلَمْ أَنَّ الأُمَّةَ لَوِ اجْتَمَعَتْ عَلَى أَنْ يَنْفَعُوكَ بِشَيْءٍ لَمْ يَنْفَعُوكَ إِلاَّ بِشَيْءٍ قَدْ كَتَبَهُ اللَّهُ لَكَ أَنْ اجْتَمَعُوا عَلَى أَنْ يَضُرُّوكَ بِشَيْءٍ لَمْ يَضُرُّوكَ إِلاَّ بِشَيْءٍ قَدْ كَتَبَهُ اللَّهُ عَلَيْكَ رُفِعَتِ الأَقْلاَمُ وَجَفَّتِ الصُّحُفُ.",
  "gist": "احفظ أوامر الله يحفظك، وإذا سألت فاسأل الله وحده، واعلم أن الأمة لا تنفعك ولا تضرك إلا بإذنه.",
  "sharh": "وَلا تَكُونُوا كَالَّذِينَ نَسُوا اللَّهَ فَأَنسَاهُمْ أَنفُسَهُمْ أُوْلَئِكَ هُمُ الْفَاسِقُونَ} الحشر فمن ذكر الله في حال صحته ورخائه واستعد حينئذ للقاء الله عز وجل بالموت وما بعده ذكره الله عند هذه الشدائد فكان معه فيها ولطف به وأعانه وتولاه وثبته على التوحيد فلقيه وهو عنه راض ومن نسي الله في حال صحته ورخائه ولم يستعد حينئذ للقائه نسيه الله في هذه الشدائد بمعنى أنه أعرض عنه فأهمله فإذا نزل الموت بالمؤمن المستعد له أحسن الظن بربه وجاءته البشرى من الله فأحب لقاء الله وأحب الله لقاءه والفاجر بعكس ذلك وحينئذ يفرح المؤمن ويستبشر بما قدمه مما هو قادم عليه ويندم المفرط ويقول {يَا حَسْرَتَى علَى مَا فَرَّطتُ فِي جَنبِ اللَّهِ}.",
  "source": "رواه الترمذي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث التاسع عشر"
 },
 {
  "title": "الحديث العشرون: الحياء",
  "matn": "إِنَّ مِمَّا أَدْرَكَ النَّاسُ مِنْ كَلاَمِ النُّبُوَّةِ الأُولَى إِذَا لَمْ تَسْتَحِ فَاصْنَعْ مَا شِئْتَ.",
  "gist": "الحياء من كلام النبوة الأولى؛ فإذا نُزع الحياء صنع الإنسان ما شاء بلا خوف من لوم أحد.",
  "sharh": "وقوله إذا لم تستح فاصنع ما شئت في معناه قولان: أحدهما أنه ليس بمعنى الأمر أن يصنع ما شاء ولكنه على معنى الذم والنهي عنه وأهل هذه المقالة لهم طريقان أحدهما أنه أمر بمعنى التهديد والوعيد والمعني إذا لم يكن حياء فاعمل ما شئت فالله يجازيك عليه كقوله {اعْمَلُوا مَا شِئْتُمْ إِنَّهُ بِمَا تَعْمَلُونَ بَصِيرٌ}، وقوله {فَاعْبُدُوا مَا شِئْتُم مِّن دُونِهِ}.",
  "source": "رواه البخاري",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث العشرون"
 },
 {
  "title": "الحديث الحادي والعشرون: قل آمنت بالله ثم استقم",
  "matn": "قُلْتُ يَا رَسُولَ اللَّهِ قُلْ لِي فِي الإِسْلاَمِ قَوْلاً لاَ أَسْأَلُ عَنْهُ أَحَدًا غَيْرَكَ قَالَ قُلْ آمَنْتُ بِاللَّهِ ثُمَّ استقم.",
  "gist": "قل: آمنت بالله، ثم اثبت على ذلك بالاستقامة على طاعته.",
  "sharh": "وكان الحسن إذا قرأ هذه الآية قال اللهم أنت ربنا فارزقنا الاستقامة ولعل من قال أن المراد الاستقامة على التوحيد إنما أراد التوحيد الكامل الذي يحرم صاحبه على النار وهو تحقيق معنى لا إله إلا الله فإن الإله هو المعبود الذي يطاع فلا يعصي خشية وإجلالًا ومهابة ومحبة ورجاء وتوكلًا ودعاء والمعاصي قادحة كلها في هذا التوحيد لأنها إجابة لداعي الهوى وهو الشيطان قال الله عز وجل {أَفَرَأَيْتَ مَنِ اتَّخَذَ إِلَهَهُ هَوَاهُ} الجاثية.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الحادي والعشرون"
 },
 {
  "title": "الحديث الثاني والعشرون: المفروضات تكفي وتنجي",
  "matn": "رَجُلاً، سَأَلَ رَسُولَ اللَّهِ ﷺ فَقَالَ أَرَأَيْتَ إِذَا صَلَّيْتُ الْمَكْتُوبَاتِ وَصُمْتُ رَمَضَانَ وَأَحْلَلْتُ الْحَلاَلَ وَحَرَّمْتُ الْحَرَامَ وَلَمْ أَزِدْ عَلَى ذَلِكَ شَيْئًا ادْخُلِ الْجَنَّةَ قَالَ نَعَمْ.",
  "gist": "من أدى الفرائض واجتنب الحرام دخل الجنة ولم يزد على ذلك شيئًا.",
  "sharh": "وخرج ابن أبي الدنيا من حديث أنس مرفوعًا لا تزال لا إله إلا الله تمنع العباد من سخط الله ما لم يؤثروا دنياهم على صفقة دينهم فإذا آثروا صفقة دنياهم على دينهم ثم قالوا لا إله إلا الله ردها الله عليهم وقال الله كذبتم فتبين بهذا المعنى قوله ﷺ من شهد أن لا إله إلا الله صادقا من قلبه حرمه الله على النار وإن من دخل النار من أهل هذه الكلمة فلقلة صدقه في قولها فإن هذه الكلمة إذا صدقت طهرت القلب من كل ما سوى الله فمن صدق في قول لا إله إلا الله لم يحب سواه ولم يرج إلا إياه ولم يخش إلا الله ولم يتوكل إلا على الله ولم يبق له بقية من إيثار نفسه وهواه ومتى بقي في القلب أثر لسوي الله فمن قلة الصدق في قولها نار جهنم تطفأ بنور إيمان الموحدين كما في الحديث المشهور تقول النار للمؤمن جز يا مؤمن فقد أطفأ نورك لهبي.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثاني والعشرون"
 },
 {
  "title": "الحديث الثالث والعشرون: الطهور شطر الإيمان",
  "matn": "الطُّهُورُ شَطْرُ الإِيمَانِ وَالْحَمْدُ لِلَّهِ تَمْلأُ الْمِيزَانَ وَسُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ تَمْلآنِ أَوْ تَمْلأُ مَا بَيْنَ السَّمَاءَ وَالأَرْضِ وَالصَّلاَةُ نُورٌ وَالصَّدَقَةُ بزهان وَالصَّبْرُ ضِيَاءٌ وَالْقُرْآنُ حُجَّةٌ لَكَ أوحجة عَلَيْكَ كُلُّ النَّاسِ يَغْدُو فَبَائِعٌ نَفْسَهُ فَمُعْتِقُهَا أَوْ مُوبِقُهَا.",
  "gist": "الطهور شطر الإيمان، والذكر يملأ الميزان، والصلاة نور، والصبر ضياء، والقرآن حجة لك أو عليك.",
  "sharh": "وَقَدْ خَابَ مَن دَسَّاهَا} الشمس والمعنى قد أفلح من زكى نفسه بطاعة الله وخاب من دساها بالمعاصي فالطاعة تزكي النفس وتطهرها فترتفع بها والمعاصي تدسى النفس وتقمعها فتنخفض وتصير كالذي يدس في التراب.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثالث والعشرون"
 },
 {
  "title": "الحديث الرابع والعشرون: تحريم الظلم",
  "matn": "قَالَ رَسُولُ اللَّهِ ﷺ فِيمَا يَرْوِيهِ عَنْ رَبِّهِ عَزَّ وَجَلَّ: رَبِّهِ عَزَّ وَجَلَّ أَنَّهُ قَالَ يَا عِبَادِي إِنِّي حَرَّمْتُ الظُّلْمَ عَلَى نَفْسِي وَجَعَلْتُهُ بَيْنَكُمْ مُحَرَّمًا فَلاَ تَظَالَمُوا يَا عِبَادِي كُلُّكُمْ ضَالٌّ إِلاَّ مَنْ هَدَيْتُهُ فَاسْتَهْدُونِي أَهْدِكُمْ يَا عِبَادِي كُلُّكُمْ جَائِعٌ إِلاَّ مَنْ أَطْعَمْتُهُ فَاسْتَطْعِمُونِي أُطْعِمْكُمْ يَا عِبَادِي كُلُّكُمْ عَارٍ إِلاَّ مَنْ كَسَوْتُهُ فَاسْتَكْسُونِي أَكْسُكُمْ يَا عِبَادِي إِنَّكُمْ تُخْطِئُونَ بِاللَّيْلِ وَالنَّهَارِ وَأَنَا أَغْفِرُ الذُّنُوبَ جَمِيعًا فَاسْتَغْفِرُونِي أَغْفِرْ لَكُمْ يَا عِبَادِي إِنَّكُمْ لَنْ تَبْلُغُوا ضَرِّي فَتَضُرُّونِي وَلَنْ تَبْلُغُوا نَفْعِي فَتَنْفَعُونِي يَا عِبَادِي لَوْ أَنَّ أَوَّلَكُمْ وَآخِرَكُمْ وَإِنْسَكُمْ وَجِنَّكُمْ كَانُوا عَلَى أَتْقَى قَلْبِ رَجُلٍ وَاحِدٍ مِنْكُمْ مَا زَادَ ذَلِكَ فِي مُلْكِي شَيْئًا يَا عِبَادِي لَوْ أَنَّ أَوَّلَكُمْ وَآخِرَكُمْ وَإِنْسَكُمْ وَجِنَّكُمْ كَانُوا عَلَى أَفْجَرِ قَلْبِ رَجُلٍ وَاحِدٍ مِنْكُمْ مَا نَقَصَ ذَلِكَ مِنْ مُلْكِي شَيْئًا يَا عِبَادِي لَوْ أَنَّ أَوَّلَكُمْ وَآخِرَكُمْ وَإِنْسَكُمْ وَجِنَّكُمْ قَامُوا فِي صَعِيدٍ وَاحِدٍ فَسَأَلُونِي فَأَعْطَيْتُ كُلَّ وَاحِدٍ، مَسْأَلَتَهُ مَا نَقَصَ ذَلِكَ مِمَّا عِنْدِي إِلاَّ كَمَا يَنْقُصُ الْمِخْيَطُ إِذَا أُدْخِلَ الْبَحْرَ ياعبادي إِنَّمَا هِيَ أَعْمَالُكُمْ أُحْصِيهَا لَكُمْ ثُمَّ أُوَفِّيكُمْ إِيَّاهَا فَمَنْ وَجَدَ خَيْرًا فَلْيَحْمَدِ اللَّهَ وَمَنْ وَجَدَ غَيْرَ ذَلِكَ فَلاَ يَلُومَنَّ إِلاَّ نَفْسَهُ.",
  "gist": "قال الله تعالى في الحديث القدسي: حرمت الظلم على نفسي، فجعلته بينكم محرمًا فلا تظالموا.",
  "sharh": "يؤمل غفرانا فإن خاب ظنه *** فما أحد منه على الأرض أخيب فقوله بعد هذا يا عبادي لو أن أولكم وآخركم وإنسكم وجنكم كانوا على أتقى قلب رجل واحد منكم ما زاد ذلك في ملكي شيئًا ولو كانوا على أفجر قلب رجل واحد منكم ما نقص ذلك من ملكي شيئًا هو إشارة إلى أن ملكه لا يزيد بطاعة الخلق ولو كانوا كلهم بررة أتقياء قلوبهم على قلب أتقى رجل منهم ولا ينقص ملكه بمعصية العاصين ولو كان الجن والإنس كلهم عصاة فجرة قلوبهم على قلب أفجر رجل منهم فإنه سبحانه الغني بذاته عمن سواه وله الكمال المطلق في ذاته وصفاته وأفعاله فملكه ملك كامل لا نقص فيه بوجه من الوجوه على أي وجه كان ومن الناس من قال إن إيجاده لخلقه على هذا الوجه الموجود أكمل من إيجاده على غيره وهو خير من وجوده على غيره وما فيه من الشر فهو شر إضافي نسبي بالنسبة إلى بعض الأشياء دون بعض وليس شرًا مطلقا بحيث يكون عدمه خيرًا من وجوده من كل وجه بل وجوده خير من عدمه وقال هذا معنى قوله بيده الخير ومعنى قول النبي ﷺ والشر ليس إليك يعني أن الشر المحض الذي عدمه خير من وجوده ليس موجودًا في ملكك فإن الله تعالى أوجد خلقه على ما تقتضيه حكمته وعدله وخص قومًا من خلقه بالفضل وترك آخرين منهم في العدل لما له في ذلك من الحكمة البالغة وهذا فيه نظر وهو يخالف ما في الحديث من أن جميع الخلق لو كانوا على صفة أكمل خلقه من البر والتقوى لم يزد ذلك في ملكه شيئًا ولا قدر جناح بعوضة ولو كانوا على صفة أنقص خلقه من الفجور لم ينقص ذلك من ملكه شيئًا فدل على أن ملكه كامل على أي وجه كان لا يزدا ولا يكمل بالطاعة ولا ينقص بالمعاصي ولا يؤثر فيه شيئًا وفي هذا الكلام دليل على أن الأصل في التقوى والفجور هي القلوب فإذا بر القلب واتقي برت الجوارح وإذا فجر القلب فجرت الجوارح كما قال النبي ﷺ التقوى ههنا وأشار إلى صدره فقوله لو أن أولكم وآخركم وإنسكم وجنكم قاموا في صعيد واحد فسألوني فأعطيت كل إنسان مسئلته ما نقص ذلك مما عندي إلا كما ينقص المخيط إذا أدخل البحر فالمراد بهذا ذكر كمال قدرته سبحانه وكمال ملكه وإن ملكه وخزائنه لا تنفذ ولا تنقص بالعطاء ولو أعطي الأولين والآخرين من الجن والإنس جميع ما سألوه في مقام واحد وفي ذلك حث الخلق على سؤاله وإنزال حوائجهم به.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الرابع والعشرون"
 },
 {
  "title": "الحديث الخامس والعشرون: الذكر والسبق بالأجور",
  "matn": "أَنَّ نَاسًا مِنْ أَصْحَابِ رَسُولِ اللَّهِ ﷺ قَالُوا لِلنَّبِيِّ ﷺ: وا لِلنَّبِيِّ ﷺ يَا رَسُولَ اللَّهِ ذَهَبَ أَهْلُ الدُّثُورِ بِالأُجُورِ يُصَلُّونَ كَمَا نُصَلِّي وَيَصُومُونَ كَمَا نَصُومُ وَيَتَصَدَّقُونَ بِفُضُولِ أَمْوَالِهِمْ قَالَ أَوَلَيْسَ قَدْ جَعَلَ اللَّهُ لَكُمْ مَا تَصَّدَّقُونَ إِنَّ بِكُلِّ تَسْبِيحَةٍ صَدَقَةً وَكُلِّ تَكْبِيرَةٍ صَدَقَةٌ وَكُلِّ تَحْمِيدَةٍ صَدَقَةٌ وَكُلِّ تَهْلِيلَةٍ صَدَقَةٌ وَأَمْرٌ بِالْمَعْرُوفِ صَدَقَةٌ وَنَهْىٌ عَنْ مُنْكَرٍ صَدَقَةٌ وَفِي بُضْعِ أَحَدِكُمْ صَدَقَةٌ قَالُوا يَا رَسُولَ اللَّهِ أَيَأْتِي أَحَدُنَا شَهْوَتَهُ وَيَكُونُ لَهُ فِيهَا أَجْرٌ قَالَ أَرَأَيْتُمْ لَوْ وَضَعَهَا فِي حَرَامٍ أَكَانَ عَلَيْهِ وِزْرٌ فَكَذَلِكَ إِذَا وَضَعَهَا فِي الْحَلاَلِ كَانَ لَهُ أَجْرٌ.",
  "gist": "الفقراء يلحقون بالأغنياء بالذكر: فالتسبيح والتحميد والتكبير صدقة يملكها كل أحد.",
  "sharh": "ويدل عليه أيضًا قول الله عز وجل {لاَّ خَيْرَ فِي كَثِيرٍ مِّن نَّجْوَاهُمْ إِلاَّ مَنْ أَمَرَ بِصَدَقَةٍ أَوْ مَعْرُوفٍ أَوْ إِصْلاَحٍ بَيْنَ النَّاسِ وَمَن يَفْعَلْ ذَلِكَ ابْتَغَاء مَرْضَاتِ اللَّهِ فَسَوْفَ نُؤْتِيهِ أَجْرًا عَظِيمًا} النساء فجعل ذلك خيرًا ولم يرتب عليه الأجر إلا مع نية الإخلاص.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الخامس والعشرون"
 },
 {
  "title": "الحديث السادس والعشرون: الصدقة في كل يوم",
  "matn": "كُلُّ سُلاَمَى مِنَ النَّاسِ عَلَيْهِ صَدَقَةٌ كُلَّ يَوْمٍ تَطْلُعُ فِيهِ الشَّمْسُ تَعْدِلُ بَيْنَ اثْنَيْنِ صَدَقَةٌ وَتُعِينُ الرَّجُلَ فِي دَابَّتِهِ فَتَحْمِلُهُ عَلَيْهَا أَوْ تَرْفَعُ لَهُ عَلَيْهَا مَتَاعَهُ صَدَقَةٌ وَالْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ وبكل خَطْوَةٍ تَمْشِيهَا إِلَى الصَّلاَةِ صَدَقَةٌ وَتُمِيطُ الأَذَى عَنِ الطَّرِيقِ صَدَقَةٌ.",
  "gist": "على كل إنسان في كل يوم صدقة: العدل بين اثنين، والكلمة الطيبة، وإماطة الأذى، والخطوة إلى الصلاة.",
  "sharh": "ومن هنا يعلم معنى الأثر الذي جاء مرفوعًا وموقوفا الحمد لله حمدا يوافي نعمه ويكافيء مزيده ولنرجع الآن إلى تفسير حديث كل سلامي من الناس عليه صدقة كل يوم تطلع فيه الشمس يعني أن الصدقة على ابن آدم من هذه الأعضاء في كل يوم من أيام الدنيا فإن اليوم قد يعبر به عن مدة أزيد من ذلك كما يقال يوم صفين وكانت مدة أيام وعن مطلق الوقت كما قال تعالى {أَلاَ يَوْمَ يَأْتِيهِمْ لَيْسَ مَصْرُوفًا عَنْهُمْ} هود.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السادس والعشرون"
 },
 {
  "title": "الحديث السابع والعشرون: البر والإثم",
  "matn": "الْبِرُّ حُسْنُ الْخُلُقِ وَالإِثْمُ مَا حَاكَ فِي نَفْسِكَ وَكَرِهْتَ أَنْ يَطَّلِعَ عَلَيْهِ النَّاسُ.",
  "gist": "البر حسن الخلق، والإثم ما حاك في صدرك وكرهت أن يطّلع عليه الناس.",
  "sharh": "وأخبر أن قلوب المؤمنين تطمئن بذكره فالقلب الذي دخله نور الإيمان وانشرح به وانفسح سكن للحق واطمأن به ويقبله وينفر عن الباطل ويكرهه ولا يقبله.",
  "source": "رواه مسلم، وحديث وابصة رواه أحمد والدارمي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السابع والعشرون"
 },
 {
  "title": "الحديث الثامن والعشرون: الوصية بالتقوى والسمع والطاعة",
  "matn": "وَعَظَنَا رَسُولُ اللَّهِ ﷺ مَوْعِظَةً وَجِلَتْ مِنْهَا الْقُلُوبُ وَذَرَفَتْ مِنْهَا الْعُيُونُ فَقُلْنَا يَا رَسُولَ اللَّهِ كَأَنَّهَا مَوْعِظَةً مُوَدِّعٍ فأوصنا قَالَ أوصيكم بِتَقْوَى اللَّهِ عَزَّ وَجَلَّ وَالسَّمْعِ وَالطَّاعَةِ {وَأَنَّ تأمر عَلَيْكُمُ عَبْدِ فَإِنَّهُ مَنْ يَعِشْ مِنْكُمْ فَسَيَرَى اخْتِلاَفًا كَثِيرًا فَعَلَيْكُمْ بِسُنَّتِي وَسُنَّةِ الْخُلَفَاءِ الرَّاشِدِينَ مَنْ بَعْدِي عَضُّوا عَلَيْهَا بِالنَّوَاجِذِ وَإِيَّاكُمْ وَمُحْدَثَاتِ الأُمُورِ فَإِنَّ كُلَّ بِدْعَةٍ ضَلاَلَةٌ.",
  "gist": "أوصى النبي ﷺ بالتقوى والسمع والطاعة، ولزوم سنته وسنة الخلفاء الراشدين عند الاختلاف.",
  "sharh": "فقول العرباض وعظنا رسول الله ﷺ وفي رواية الإمام أحمد وأبي داود والترمذي بليغة وفي روايتهم أن ذلك بعد صلاة الصبح، وكان النبي ﷺ كثيرًا ما يعظ أصحابه في غير الخطب الراتبة كخطب الجمع والأعياد وقد أمره الله عز وجل بذلك فقال تعالى {وَعِظْهُمْ وَقُل لَّهُمْ فِي أَنفُسِهِمْ قَوْلاً بَلِيغًا} النساء وقال تعالى {ادْعُ إِلِى سَبِيلِ رَبِّكَ بِالْحِكْمَةِ وَالْمَوْعِظَةِ الْحَسَنَةِ} النمل.",
  "source": "رواه أبو داود والترمذي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثامن والعشرون"
 },
 {
  "title": "الحديث التاسع والعشرون: أسباب النجاة",
  "matn": "قُلْتُ يَا رَسُولَ اللَّهِ أَخْبِرْنِي بِعَمَلٍ يُدْخِلُنِي الْجَنَّةَ وَيُبَاعِدُنِي عَنْ النَّارِ قَالَ لَقَدْ سَأَلْتُ عَنْ عَظِيمٍ وَإِنَّهُ لَيَسِيرٌ عَلَى مَنْ يَسَّرَهُ اللَّهُ عَلَيْهِ تَعْبُدُ اللَّهَ لاَ تُشْرِكُ بِهِ شَيْئًا وَتُقِيمُ الصَّلاَةَ وَتُؤْتِي الزَّكَاةَ وَتَصُومُ رَمَضَانَ وَتَحُجُّ الْبَيْتَ ثُمَّ قَالَ أَلاَ أَدُلُّكَ عَلَى أَبْوَابِ الْخَيْرِ الصَّوْمُ جُنَّةٌ وَالصَّدَقَةُ تُطْفِئُ الْخَطِيئَةَ كَمَا يُطْفِئُ الْمَاءُ النَّارَ وَصَلاَةُ الرَّجُلِ فِي جَوْفِ اللَّيْلِ ثُمَّ تَلاََ: { تَتَجَافَى جُنُوبُهُمْ عَنِ الْمَضَاجِعِ } حَتَّى بَلَغَ: (يَعْمَلُونَ) ثُمَّ قَالَ أَلاَ أُخْبِرُكَ بِرَأْسِ الأَمْرِ وَعَمُودِهِ وَذِرْوَةِ سَنَامِهِ قُلْتُ بَلَى يَا رَسُولَ اللَّهِ قَالَ رَأْسُ الأَمْرِ الإِسْلاَمُ وَعَمُودُهُ الصَّلاَةُ وَذِرْوَةُ سَنَامِهِ الْجِهَادُ ثُمَّ قَالَ أَلاَ أُخْبِرُكَ بِمَلاَكِ ذَلِكَ كُلِّهِ قُلْتُ بَلَى يَا رَسُولُ اللَّهِ فَأَخَذَ بِلِسَانِهِ ثُمَّ قَالَ كُفَّ عَلَيْكَ هَذَا قُلْتُ يَا نَبِيَّ اللَّهِ وَإِنَّا لَمُؤَاخَذُونَ بِمَا نَتَكَلَّمُ بِهِ فَقَالَ ثَكِلَتْكَ أُمُّكَ يَا مُعَاذُ وَهَلْ يَكُبُّ النَّاسَ فِي النَّارِ عَلَى وُجُوهِهِمْ أَوْ قَالَ عَلَى مَنَاخِرِهِمْ إِلاَّ حَصَائِدُ أَلْسِنَتِهِمْ.",
  "gist": "سأل معاذ عن عمل يدخله الجنة: توحيد الله وإقام الصلاة والزكاة والصوم والحج، ثم دلّه على أبواب الخير.",
  "sharh": "وأما قوله ﷺ لن يدخل الجنة أحد منكم بعمله فالمراد والله أعلم أن العمل بنفسه لا يستحق به أحد الجنة لولا أن الله عز وجل جعله بفضله ورحمته سببًا لذلك والعمل بنفسه من فضل الله ورحمته على عبده فالجنة وأسبابها كل من فضل الله ورحمته.",
  "source": "رواه الترمذي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث التاسع والعشرون"
 },
 {
  "title": "الحديث الثلاثون: حدود الله",
  "matn": "إِنَّ اللَّهَ فَرَضَ فَرَائِضَ فَلَا تُضَيِّعُوهَا، وَحَدَّ حُدُودًا فَلَا تَعْتَدُوهَا، وَحَرَّمَ أَشْيَاءَ فَلَا تَنْتَهِكُوهَا، وَسَكَتَ عَنْ أَشْيَاءَ رَحْمَةً لَكُمْ مِنْ غَيْرِ نِسْيَانٍ فَلَا تَبْحَثُوا عَنْهَا.",
  "gist": "فرض الله فرائض فلا تضيعوها، وحدّ حدودًا فلا تعتدوها، وحرم أشياء فلا تنتهكوها، وسكت عن أشياء رحمة فلا تبحث عنها.",
  "sharh": "وقوله فلا تبحثوا عنها يحتمل اختصاص هذا النهي بزمن النبي ﷺ لأن كثرة البحث والسؤال عما لم يذكر قد يكون سببًا لنزول التشديد فيه بإيجاب أو تحريم، وحديث سعد بن أبي وقاص رضي الله عنه يدل على هذا فيحتمل أن يكون النهي عامًا والمروي عن سلمان من قوله يدل على ذلك فإن كثرة البحث والسؤال عن حكم ما لم يذكر في الواجبات ولا في المحرمات قد يوجب اعتقاد تحريمه أو إيجابه لمشابهته لبعض الواجبات أو المحرمات فقبول العافية فيه وترك البحث عنه والسؤال خير وقد يدخل في ذلك قوله ﷺ هلك المتنطعون قالها ثلاثًا.",
  "source": "رواه الدارقطني وغيره، وحسّنه ابن رجب",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثلاثون",
  "note": "حسّنه ابن رجب، وذكر أن له علتين: انقطاع السماع بين مكحول وأبي ثعلبة، والاختلاف في رفعه."
 },
 {
  "title": "الحديث الحادي والثلاثون: الزهد في الدنيا",
  "matn": "جَاءَ رَجُلٌ إِلَى النَّبِيِّ ﷺ فَقَالَ يَا رَسُولَ اللَّهِ دُلَّنِي عَلَى عَمَلٍ إِذَا عَمِلْتُهُ أَحَبَّنِيَ اللَّهُ وَأَحَبَّنِيَ النَّاسُ فَقَالَ ازْهَدْ فِي الدُّنْيَا يُحِبَّكَ اللَّهُ وَازْهَدْ فِيمَا عِنْدَ النَّاسِ يُحِبَّكَ النَّاسِ.",
  "gist": "ازهد في الدنيا يحبك الله، وازهد فيما في أيدي الناس يحبك الناس.",
  "sharh": "وقد ظن طوائف من الفقهاء والصوفية أن ما يوجد في الدنيا من هذه العبادات أفضل مما يوجد في الجنة من النعيم قالوا لأن نعيم الجنة حظ العبد والعبادات في الدنيا حق الرب وحق الرب أفضل من حظ العبد وهذا غلط ويقوي غلطهم قول كثير من المفسرين في قوله من جاء بالحسنة فله خير منها النمل قالوا الحسنة لا إله إلا الله وليس شيء خيرًا منها ولكن الكلام على التقديم والتأخير والمراد فله منها خير أي له خير بسببها ولأجلها والصواب إطلاق ما جاءت به نصوص الكتاب والسنة أن الآخرة خير من الأولى مطلقا وفي صحيح الحاكم عن المستورد بن شداد قال كنا عند النبي ﷺ فتذكروا الدنيا والآخرة فقال بعضهم إنما الدنيا بلاغ للآخرة وفيها العمل وفيها الصلاة وفيها الزكاة وقالت طائفة منهم الآخرة فيها الجنة وقالوا ما شاء الله فقال رسول الله ﷺ ما الدنيا في الآخرة إلا كما يمشي أحدكم إلى اليم فأدخل إصبعه فيه فما خرج منه فهو الدنيا فهذا نص بتفضيل الآخرة على الدنيا وما فيها من الأعمال ووجه ذلك أن كمال الدنيا إنما هو في العلم والعمل والعلم مقصود الأعمال فتضاعف في الآخرة بما لا نسبة لما في الدنيا إليه فإن العلم أصله العلم بالله وأسمائه وصفاته وفي الآخرة ينكشف الغطاء ويصير الخبر عيانا ويصير علم اليقين عين اليقين وتصير المعرفة بالله رؤية له ومشاهدة فأين هذا مما في الدنيا وأما الأعمال البدنية فإن لها في الدنيا مقصدين أحدهما اشتغال الجوارح بالطاعة وكدها بالعبادة والثاني اتصال القلوب بالله وتنويرها بذكره فالأول قد رفع عن أهل الجنة ولهذا روي أنهم إذا هموا بالسجود لله عند تجليه لهم يقال لهم ارفعوا رؤوسكم إنكم لستم في دار مجاهدة وأما المقصود الثاني فحاصل لأهل الجنة على أكمل الوجوه وأتمها ولا نسبة لما حصل لقلوبهم في الدنيا من لطائف القرب والأنس والاتصال إلى ما يشاهدونه في الآخرة عيانا فتتنعم قلوبهم وأبصارهم وأسماعهم بقرب الله ورؤيته وسماع كلامه لا سيما في أوقات الصلاة في الدنيا كالجمع والأعياد والمقربون منهم يحصل ذلك لهم كل يوم مرتين بكرة وعشيا في وقت صلاة الصبح وصلاة العصر ولهذا لما ذكر النبي ﷺ أن أهل الجنة يرون ربهم حض عقيب ذلك على المحافظة على صلاة العصر وصلاة الفجر لأن وقت هاتين الصلاتين وقت لرؤية خواص أهل الجنة ربهم وزيارتهم له، وكذلك نعيم الذكر وتلاوة القرآن لا ينقطع عنهم أبدًا فيلهمون التسبيح كما يلهمون النفس قال ابن عيينة لا إله إلا الله لأهل الجنة كالماء البارد لأهل الدنيا فإن لذة الذكر للعارفين في الدنيا من لذتهم به في الجنة فتبين بهذا أن قوله من جاء بالحسنة فله خير منها على ظاهره فإن ثواب كلمة التوحيد في الدنيا أن يصل صاحبها إلى قولها في الجنة على الوجه الذي يختص به أهل الجنة وبكل حال فالذي يحصل لأهل الجنة من تفاصيل العلم بالله وأسمائه وصفاته وأفعاله ومن قربه ومشاهدته ولذة ذكره هو أمر لا يمكن التعبير عن كنهه في الدنيا لأن أهلها لم يدركوه على وجهه بل هو مما لا عين رأت ولا أذن سمعت ولا خطر على قلب بشر والله تعالى المسئول أن لا يحرمنا خير ما عنده بشر ما عندنا بمنه وكرمه ورحمته آمين اللهم صل على محمد وآله وصحبه وسلم ولنرجع إلى شرح حديث ازهد في الدنيا يحبك الله فهذا الحديث يدل على أن الله يحب الزاهد في الدنيا قال بعض السلف قال الحواريون لعيسى عليه السلام يا روح الله علمنا عملًا واحدًا يحبنا الله عز وجل عليه قال ابغضوا الدنيا يحبكم الله عز وجل وقد ذم الله تعالى من يحب الدنيا ويؤثرها على الآخرة كما قال {كَلاَّ بَلْ تُحِبُّونَ الْعَاجِلَةَ.",
  "source": "رواه ابن ماجه وغيره، وحسّنه ابن رجب",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الحادي والثلاثون",
  "note": "حسّنه ابن رجب، وفي إسناده خالد بن عمرو القرشي، قال فيه الإمام أحمد: منكر الحديث."
 },
 {
  "title": "الحديث الثاني والثلاثون: لا ضرر ولا ضرار",
  "matn": "لاَ ضَرَرَ وَلاَ ضِرَارَ.",
  "gist": "لا تضرّ نفسك ولا تضرّ غيرك، وهذا أصل عظيم في الفقه.",
  "sharh": "وقال ابن عباس رضي الله عنه الإضرار في الوصية من الكبائر ثم تلا هذه الآية والإضرار في الوصية تارة يكون بأن يخص بعض الورثة بزيادة على فرضه الذي فرضه الله له فيتضرر بقية الورثة بتخصيصه ولهذا قال النبي ﷺ إن الله قد أعطي كل ذي حق حقه فلا وصية لوارث وتارة بأن يوصي لأجنبي بزيادة على الثلث فينقص حقوق الورثة ولهذا قال النبي ﷺ الثلث والثلث كثير ومتي وصي لوارث أو لأجنبي بزيادة على الثلث لم ينفذ ما وصي به إلا بإجازة الورثة وسواء قصد المضارة أو لم يقصد وأما إن قصد المضارة بالوصية لأجنبي بالثلث فإنه يأثم بقصده المضارة وهل ترد وصيته إذا ثبت بإقراره أم لا حكي ابن عطية رواية عن مالك أنها ترد وقيل إنه قياس مذهب أحمد ومنها الرجعة في النكاح وقال تعالى {فَأَمْسِكُوهُنَّ بِمَعْرُوفٍ أَوْ سَرِّحُوهُنَّ بِمَعْرُوفٍ وَلاَ تُمْسِكُوهُنَّ ضِرَارًا لَّتَعْتَدُواْ وَمَن يَفْعَلْ ذَلِكَ فَقَدْ ظَلَمَ نَفْسَهُ} البقرة وقال {وَبُعُولَتُهُنَّ أَحَقُّ بِرَدِّهِنَّ فِي ذَلِكَ إِنْ أَرَادُواْ إِصْلاَحًا} البقرة فدل ذلك على أن من كان قصده بالرجعة المضارة فإنه آثم بذلك وهذا كما كانوا في أول الإسلام قبل حصر الطلاق في ثلاث يطلق الرجل امرأته ثم يتركها حتى يقارب انقضاء عدتها ثم يراجعها ثم يطلقها ويفعل ذلك أبدًا بغير نهاية فيدع المرأة لا مطلقة ولا ممسكة فأبطل الله ذلك وحصر الطلاق في ثلاث مرات وذهب مالك إلى أن من راجع امرأته قبل انقضاء عدتها ثم طلقها من غير مسيس أنه إن قصد بذلك مضارتها بتطويل لم تستأنف العدة وبنت على ما مضي منها وإن لم يقصد بذلك استأنفت عدة جديدة وقيل تبين مطلقا وهو قول عطاء وقتادة والشافعي في القديم وأحمد في رواية وقيل تستأنف مطلقا وهو قول الأكثرين منهم أبو قلابة والزهري والثوري وأبو حنيفة والشافعي في الجديد وأحمد في رواية وإسحاق وأبو عبيد وغيرهم ومنها في الإيلاء فإن الله جعل مدة المولي أربعة أشهر إذا حلف الرجل على امتناعه من وطء زوجته فإنه يضرب له مدة أربعة أشهر فإن فاء ورجع إلى الوطء كان ذلك توبته وإن أصر على الامتناع لم يمكن من ذلك ثم فيه قولان للسلف والخلف أحدهما أنها تطلق عليه بمضي هذه المدة والثاني أنه يوقف فإن فاء وإلا أمر بالطلاق ولو ترك الوطء لقصد إضرار بغير يمين مدة أربعة أشهر فقال كثير من أصحابنا حكمه حكم المولي في ذلك وقالوا هو ظاهر في كلام أحمد وكذا قال جماعة منهم إذا ترك الوطء أربعة أشهر لغير عذر ثم طلب الفرقة فرق بينهما بناء على أن الوطء عندنا في هذه المدة واجب واختلفوا هل يعتبر لذلك قصد الإضرار أم لا يعتبر ومذهب مالك وأصحابه إذا ترك الوطء من غير عذر فإنه يفسخ نكاحه مع اختلافهم في تقدير المدة ولو أطال السفر من غير عذر وطلبت امرأته قدومه فأبي فقال مالك وأحمد وإسحاق يفرق الحاكم بينهما وقدره أحمد بستة أشهر وإسحاق بمضي سنتين ومنها في الرضاع قال تعالى {لاَ تُضَآرَّ وَالِدَةٌ بِوَلَدِهَا وَلاَ مَوْلُودٌ لَّهُ بِوَلَدِهِ} البقرة.",
  "source": "رواه ابن ماجه والدارقطني وغيرهما، ورواه مالك في الموطأ مرسلًا",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثاني والثلاثون"
 },
 {
  "title": "الحديث الثالث والثلاثون: البينة على المدعي",
  "matn": "لَوْ يُعْطَى النَّاسُ بِدَعْوَاهُمْ لاَدَّعَى رِجَالٍ أَمْوَالِ قَوْمٍ ودماءهم لَكُنَّ الْبَيِّنَةَ عَلَى الْمُدَّعَى واليمين عَلَىَّ مَنْ أَنْكَرَ.",
  "gist": "من ادّعى شيئًا فعليه البينة، وعلى من أنكر اليمين.",
  "sharh": "قال ابن المنذر أجمع أهل العلم على أن البينة على المدعي واليمين على المدعي عليه قال ومعنى قوله البينة على المدعي يعني أنه يستحق بها ما ادعي لأنها واجبة يؤخذ بها ومعنى قوله علي المدعي عليه أي يبرأ بها لأنها واجبة عليه يؤخذ بها على كل حال انتهى.",
  "source": "رواه البيهقي وغيره، وبعضه في الصحيحين",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثالث والثلاثون"
 },
 {
  "title": "الحديث الرابع والثلاثون: تغيير المنكر",
  "matn": "مَنْ رَأَى مِنْكُمْ مُنْكَرًا فَلْيُغَيِّرْهُ بِيَدِهِ فَإِنْ لَمْ يَسْتَطِعْ فَبِلِسَانِهِ فَإِنْ لَمْ يَسْتَطِعْ فَبِقَلْبِهِ وَذَلِكَ أَضْعَفُ الإِيمَانِ.",
  "gist": "من رأى منكرًا فليغيّره بيده، فإن لم يستطع فبلسانه، فإن لم يستطع فبقلبه، وذلك أضعف الإيمان.",
  "sharh": "وخرج الإسماعيلي من حديث أبي هارون العبدي وهو ضعيف جدًا عن مولي لعمر عن عمر عن النبي ﷺ قال توشك هذه الأمة أن تهلك إلا ثلاثة نفر رجل أنكر بيده وبلسانه وبقلبه فإن جبن بيده فبلسانه وقلبه فإن جبن بلسانه وبيده فبقلبه.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الرابع والثلاثون"
 },
 {
  "title": "الحديث الخامس والثلاثون: الأخوة وترك الحسد",
  "matn": "لاَ تَحَاسَدُوا وَلاَ تَنَاجَشُوا وَلاَ تَبَاغَضُوا وَلاَ تَدَابَرُوا وَلاَ يَبِعْ بَعْضُكُمْ عَلَى بَيْعِ بَعْضٍ وَكُونُوا عِبَادَ اللَّهِ إِخْوَانًا الْمُسْلِمُ أَخُو الْمُسْلِمِ لاَ يَظْلِمُهُ وَلاَ يَخْذُلُهُ وَلاَ يُكَذِّبُهُ وَلاَ يَحْقِرُهُ التَّقْوَى هاهنا وَيُشِيرُ إِلَى صَدْرِهِ ثَلاَثَ مَرَّاتٍ بِحَسْبِ امْرِئٍ مِنَ الشَّرِّ أَنْ يَحْقِرَ أَخَاهُ الْمُسْلِمَ كُلُّ الْمُسْلِمِ عَلَى الْمُسْلِمِ حَرَامٌ دَمُهُ وَمَالُهُ وَعِرْضُهُ.",
  "gist": "لا تحاسدوا ولا تباغضوا ولا تدابروا، وكونوا عباد الله إخوانًا؛ والمسلم أخو المسلم لا يظلمه ولا يخذله.",
  "sharh": "وقوله ﷺ ولا تناجشوا فسره كثير من العلماء بالنجش في البيع وهو أن يزيد في السلعة من لا يريد شراءها إما لنفع البائع لزيادة الثمن له أو بإضرار المشتري بتكثير الثمن عليه. وفي حديث ابن مسعود عن النبي ﷺ من غشنا فليس منا والمكر والخداع في النار.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الخامس والثلاثون"
 },
 {
  "title": "الحديث السادس والثلاثون: تفريج الكرب",
  "matn": "مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللَّهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ وَمَنْ يَسَّرَ عَلَى مُعْسِرٍ يَسَّرَ اللَّهُ عَلَيْهِ فِي الدُّنْيَا وَالآخِرَةِ وَمَنْ سَتَرَ مُسْلِمًا سَتَرَهُ اللَّهُ فِي الدُّنْيَا وَالآخِرَةِ وَاللَّهُ فِي عَوْنِ الْعَبْدِ مَا كَانَ الْعَبْدُ فِي عَوْنِ أَخِيهِ وَمَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ وَمَا اجْتَمَعَ قَوْمٌ فِي بَيْتٍ مِنْ بُيُوتِ اللَّهِ يَتْلُونَ كِتَابَ اللَّهِ وَيَتَدَارَسُونَهُ بَيْنَهُمْ إِلاَّ نَزَلَتْ عَلَيْهِمُ السَّكِينَةُ وَغَشِيَتْهُمُ الرَّحْمَةُ وَحَفَّتْهُمُ الْمَلاَئِكَةُ وَذَكَرَهُمُ اللَّهُ فِيمَنْ عِنْدَهُ وَمَنْ أَبْطَأَ بِهِ عَمَلُهُ لَمْ يُسْرِعْ بِهِ نَسَبُهُ.",
  "gist": "من فرّج عن مؤمن كربة فرّج الله عنه كربة يوم القيامة، والله في عون العبد ما كان العبد في عون أخيه.",
  "sharh": "وخرج الحاكم من حديث معاوية قال كنت مع النبي ﷺ يومًا فدخل المسجد فإذا هو بقوم في المسجد قعود فقال النبي ﷺ ما أقعدكم فقالوا صلينا الصلاة المكتوبة ثم قعدنا نتذاكر الله وسنة نبيه فقال رسول الله ﷺ إذا ذكر شيء تعاظم ذكره وفي المعنى أحاديث أخر متعددة وقد أخبر ﷺ أن جزاء الذين يجلسون في بيت الله يتدارسون كتاب الله أربعة أشياء أحدها تنزل السكينة عليهم.",
  "source": "رواه مسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السادس والثلاثون"
 },
 {
  "title": "الحديث السابع والثلاثون: الحسنات والسيئات",
  "matn": "رَبِّهِ تَبَارَكَ وَتَعَالَى قَالَ إِنَّ اللَّهَ كَتَبَ الْحَسَنَاتِ وَالسَّيِّئَاتِ ثُمَّ بَيَّنَ ذَلِكَ فَمَنْ هَمَّ بِحَسَنَةٍ فَعَمِلَهَا كَتَبَهَا اللَّهُ عِنْدَهُ عَشْرَ حَسَنَاتٍ إِلَى سَبْعِمِائَةِ ضِعْفٍ إِلَى أَضْعَافٍ كَثِيرَةٍ وَإِنْ هَمَّ بِسَيِّئَةٍ فَلَمْ يَعْمَلْهَا كَتَبَهَا عِنْدَهُ حَسَنَةً كَامِلَةً وَإِنْ هَمَّ بِهَا فَعَمِلَهَا كَتَبَهَا اللَّهُ سَيِّئَةً وَاحِدَةً.",
  "gist": "الحسنة بعشر أمثالها إلى سبعمائة ضعف، والسيئة بواحدة، ومن همّ بسيئة فتركها كُتبت له حسنة.",
  "sharh": "وقوله كتبت له سيئة واحدة إشارة إلى أنها غير مضاعفة كما خرج في حديث آخر لكن السيئة تعظم أحيانا بشرف الزمان أو المكان كما قال تعالى {إِنَّ عِدَّةَ الشُّهُورِ عِندَ اللَّهِ اثْنَا عَشَرَ شَهْرًا فِي كِتَابِ اللَّهِ يَوْمَ خَلَقَ السَّمَاوَاتِ وَالأَرْضَ مِنْهَا أَرْبَعَةٌ حُرُمٌ ذَلِكَ الدِّينُ الْقَيِّمُ فَلاَ تَظْلِمُواْ فِيهِنَّ أَنفُسَكُمْ} التوبة قال على بن أبي طلحة عن ابن عباس في هذه الآية {فَلاَ تَظْلِمُواْ فِيهِنَّ أَنفُسَكُمْ} التوبة في كلهن ثم اختص من ذلك أربعة أشهر فجعلهن حرمًا وعظم حرمتهن وجعل الذنب فيهن أعظم والعمل الصالح والأجر أعظم.",
  "source": "رواه البخاري ومسلم",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث السابع والثلاثون"
 },
 {
  "title": "الحديث الثامن والثلاثون: الولاية والقرب من الله",
  "matn": "إِنَّ اللَّهَ تَعَالَى قَالَ مَنْ عَادَى لِي وَلِيًّا فَقَدْ آذَنْتُهُ بِالْحَرْبِ، وَمَا تَقَرَّبَ إِلَىَّ عَبْدِي بِشَىْءٍ أَحَبَّ إِلَىَّ مِمَّا افترضته عَلَيْهِ، وَلاَ يَزَالُ عَبْدِي يَتَقَرَّبُ إِلَىَّ بِالنَّوَافِلِ حَتَّى أُحِبَّهُ، فَإِذَا أَحْبَبْتُهُ كُنْتُ سَمْعَهُ الَّذِي يَسْمَعُ بِهِ، وَبَصَرَهُ الَّذِي يُبْصِرُ بِهِ، وَيَدَهُ الَّتِي يَبْطُشُ بِهَا وَرِجْلَهُ الَّتِي يَمْشِي بِهَا، وَلَئِنْ سَأَلَنِي لأُعْطِيَنَّهُ، وَلَئِنِ اسْتَعَاذَنِي لأُعِيذَنَّهُ.",
  "gist": "من عادى وليًّا لله فقد أذن الله له بالحرب، وأحبّ ما يتقرّب به العبد الفرائض ثم النوافل حتى يحبه الله.",
  "sharh": "ومن كان حاله هذا قيل فيه ما بقي في قلبه إلا الله والمراد معرفته ومحبته وذكره وفي هذا المعنى الأثر المشهور ما وسعني سمائي ولا أرضي ولكن وسعني قلب عبدي المؤمن.",
  "source": "رواه البخاري",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثامن والثلاثون"
 },
 {
  "title": "الحديث التاسع والثلاثون: رفع الحرج عن الأمة",
  "matn": "إِنَّ اللَّهَ تَجَاوَزْ لِيَ عَنْ أُمَّتِي الْخَطَأَ وَالنِّسْيَانَ وَمَا اسْتُكْرِهُوا.",
  "gist": "رفع الله عن هذه الأمة الإثم في الخطأ والنسيان وما استُكرهوا عليه.",
  "sharh": "وقال الحسن لولا ما ذكر الله من أمر هذين الرجلين يعني داود وسلمان لرأيت أن القضاة قد هلكوا فإنه أثني على هذا بعمله وعلي هذا باجتهاده يعني قوله وداود وسليمان إذ يحكمان في الحرث إذ نفشت فيه غنم القوم الأنبياء وأما الإكراه فصرح القرآن أيضًا بالتجاوز عنه قال تعالى {مَن كَفَرَ بِاللَّهِ مِن بَعْدِ إيمَانِهِ إِلاَّ مَنْ أُكْرِهَ وَقَلْبُهُ مُطْمَئِنٌّ بِالإِيمَانِ} النحل وقال تعالى {لاَّ يَتَّخِذِ الْمُؤْمِنُونَ الْكَافِرِينَ أَوْلِيَاء مِن دُوْنِ الْمُؤْمِنِينَ وَمَن يَفْعَلْ ذَلِكَ فَلَيْسَ مِنَ اللَّهِ فِي شَيْءٍ إِلاَّ أَن تَتَّقُواْ مِنْهُمْ تُقَاةً} آل عمران الآية ونحن نتكلم إن شاء الله في هذا الحديث في فصلين أحدهما في حكم الخطأ والنسيان والثاني في حكم الإكراه.",
  "source": "رواه ابن ماجه والبيهقي وغيرهما، وحسّنه ابن رجب",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث التاسع والثلاثون"
 },
 {
  "title": "الحديث الأربعون: الدنيا ممر لا مقر",
  "matn": "أَخَذَ رَسُولُ اللَّهِ ﷺ بِمَنْكِبِي فَقَالَ كُنْ فِي الدُّنْيَا كَأَنَّكَ غَرِيبٌ، أَوْ عَابِرُ سَبِيلٍ وَكَانَ ابْنُ عُمَرَ رَضِيَ اللَّهِ عَنْهُمَا يَقُولُ إِذَا أَمْسَيْتَ فَلاَ تَنْتَظِرِ الصَّبَاحَ، وَإِذَا أَصْبَحْتَ فَلاَ تَنْتَظِرِ الْمَسَاءَ، وَخُذْ مِنْ صِحَّتِكَ لِمَرَضِكَ، وَمِنْ حَيَاتِكَ لِمَوْتِكَ.",
  "gist": "كن في الدنيا كأنك غريب أو عابر سبيل: لا تنتظر منها إلا المرور.",
  "sharh": "وقال الفضيل بن عياض لرجل كم أتت عليك قال ستون سنة قال فأنت منذ ستين سنة تسير إلى ربك يوشك أن تبلغ فقال الرجل إنا لله وإنا إليه راجعون فقال الفضيل أتعرف تفسيره تقول إنا لله وإنا إليه راجعون فمن عرف أنه لله عبد وأنه إليه راجع فليعلم أنه موقوف ومن علم أنه موقوف فليعلم أنه مسئول ومن علم أنه مسئول فليعد للسؤال جوابا ، فقال الرجل فما الحيلة قال يسيرة قال ما هي قال تحسن فيما بقي يغفر لك ما مضي فإنك إن أسأت فيما بقي أخذت بما مضي وما بقي وفي هذا المعنى قال بعضهم: وإن المرء قد سار ستين حجة *** إلى منهل من ورده لقريب قال بعض الحكماء من كانت الأيام والليالي مطاياه سارت به وإن لم يسر وفي هذا قال بعضهم: وما هذه الأيام إلا مراحل *** يحث بها داع إلى الموت قاصد وأعجب شيء لو تأملت أنها *** منازل تطوي والمسافر قاعد وقال آخر: و يا ويح نفس من نهار يقودها *** إلى عسكر الموتي وليل يذودها قال الحسن: لم يزل الليل والنهار سريعين في نقص الأعمار وتقريب الآجال هيهات قد صحبا نوحًا وعادًا وثمودًا وقرونًا بين ذلك كثيرًا فأصبحوا قد أقدموا على ربهم ووردوا على أعمالهم وأصبح الليل والنهار غضين جديدين لم يبلهما ما مرا به مستعدين لمن بقي بمثل ما أصاب به من مضي.",
  "source": "رواه البخاري",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الأربعون"
 },
 {
  "title": "الحديث الحادي والأربعون: اتباع السنة",
  "matn": "لاَ يُؤْمِنُ أَحَدُكُمْ حَتَّى يَكُونُ هَوَاهُ تَبَعًا لَمَّا جِئْتُ بِهِ.",
  "gist": "لا يكمل الإيمان حتى يكون هوى الإنسان تابعًا لما جاء به النبي ﷺ.",
  "sharh": "وقد يطلق الهوي بمعنى المحبة والميل مطلقا فيدخل فيه الميل إلى الحق وغيره وربما استعمل بمعنى محبة الحق خاصة والانقياد إليه وسئل صفوان بن عسال هل سمعت النبي ﷺ يذكر الهوي فقال سأله أعرابي عن الرجل يحب القوم ولم يلحق بهم قال المرء مع من أحب ولما نزل قوله تعالى {تُرْجِي مَن تَشَاء مِنْهُنَّ وَتُؤْوِي إِلَيْكَ مَن تَشَاء} الأحزاب قالت عائشة للنبي ﷺ ما أرى ربك إلا يسارع في هواك.",
  "source": "رواه ابن رجب في كتاب «الحجة» بإسناد صحيح عنده",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الحادي والأربعون",
  "note": "قال ابن رجب: حديث حسن صحيح. وثبوته مرفوعًا محل كلام عند بعض أهل الحديث، ومعناه صحيح."
 },
 {
  "title": "الحديث الثاني والأربعون: باب التوبة والرجاء",
  "matn": "قَالَ اللَّهُ تَعَالَى: تَعَالَى يَا ابْنَ آدَمَ إِنَّكَ مَا دَعَوْتَنِي وَرَجَوْتَنِي غَفَرْتُ لَكَ عَلَى مَا كَانَ مِنْكَ وَلاَ أُبَالِي يَا ابْنَ آدَمَ لَوْ بَلَغَتْ ذُنُوبُكَ عَنَانَ السَّمَاءِ ثُمَّ اسْتَغْفَرْتَنِي غَفَرْتُ لَكَ يَا ابْنَ آدَمَ إِنَّكَ لَوْ أَتَيْتَنِي بِقُرَابِ الأَرْضِ خَطَايَا ثُمَّ لَقِيتَنِي لاَ تُشْرِكُ بِي شَيْئًا لأَتَيْتُكَ بِقُرَابِهَا مَغْفِرَةً.",
  "gist": "باب المغفرة واسع: من دعا الله ورجاه غفر له، ومن استغفر غُفر له، ومن لقيه لا يشرك به شيئًا غفر له.",
  "sharh": "وفي المسند عن حذيفة قال قلت يارسول الله إني ذرب اللسان وإن عامة ذلك على أهلي فقال أين أنت من الاستغفار إني لأستغفر الله في اليوم والليلة مائة مرة وفي سنن أبي داود عن ابن عباس عن النبي ﷺ قال من أكثر من الاستغفار جعل الله له من كل هم فرجا ومن كل ضيق مخرجا ورزقة من حيث لا يحتسب قال أبو هريرة إني لأستغفر الله وأتوب إليه كل يوم ألف مرة وذلك على قدر ديتي وقالت عائشة رضي الله عنها طوبي لمن وجد في صحيفته استغفارا كثيرًا قال أبو المنهال ما جاور عبد في قبره من جار أحب إليه من استغفار كثير وبالجملة فدواء الذنوب الاستغفار وروينا من حديث أبي ذر مرفوعًا إن لكل داء دواءا وإن دواء الذنوب الاستغفار قال قتادة إن هذا القرآن يدلكم على دائكم ودوائكم فأما داؤكم فالذنوب وأما دواؤكم فالاستغفار وقال بعضهم إنما معول المذنبين البكاء والاستغفار فمن أهمته ذنوبه أكثر لها من الاستغفار قال رباح القيسي لي نيف وأربعون ذنبا قد استغفرت الله لكل ذنب مائة ألف مرة وحاسب بعضهم نفسه من وقت بلوغه فإذا زلاته لا تجاوز ستا وثلاثين فاستغفر الله لكل زلة مائة ألف مرة وصلي لكل زلة ألف ركعة وختم في كل ركعة منها ختمة قال ومع ذلك فإني غير آمن من سطوة ربي أن يأخذني بها فأنا على خطر من قبول التوبة ومن زاد اهتمامه بذنوبه فربما تعلق بأذيال من قلت ذنوبة فالتمس منهم الاستغفار، وكان عمر يطلب من الصبيان الاستغفار ويقول إنكم لم تذنبوا، وكان أبو هريرة يقول لغلمان الكتاب قولوا الله م اغفر لأبي هريرة فيؤمن على دعائهم قال بكر المزني لو كان رجل يطوف على الأبواب كما يطوف المسكين يقول استغفروا لي لكان قبوله أن يفعل ومن كثرت ذنوبه وسيئاته حتى فاقت العدد والإحصاء فليستغفر الله مما علم فإن الله قد علم كل شيء وأحصاه كما قال تعالى {يَوْمَ يَبْعَثُهُمُ اللَّهُ جَمِيعًا فَيُنَبِّئُهُم بِمَا عَمِلُوا أَحْصَاهُ اللَّهُ وَنَسُوهُ} وفي حديث شداد بن أوس عن النبي ﷺ أسألك من خير ما تعلم وأعوذ بك من شر ما تعلم وأستغفرك لما تعلم إنك أنت علام الغيوب وفي مثل هذا يقول بعضهم: أستغفر الله مما يعلم الله *** إن الشقي لمن لا يرحم الله ما أحلم الله عمن لا يراقبه *** كل مسيء ولكن يحلم الله فاستغفر الله مما كان من زلل *** طوبي لمن كف عما يكره الله طوبي لمن حسنت منه سريرته *** طوبي لمن ينهي عما نهى الله السبب الثالث من أسباب المغفرة التوحيد وهو السبب الأعظم فمن فقدة فقد المغفرة ومن جاء به فقد أتي بأعظم أسباب المغفرة قال الله تعالى {إِنَّ اللَّهَ لاَ يَغْفِرُ أَن يُشْرَكَ بِهِ وَيَغْفِرُ مَا دُونَ ذَلِكَ لِمَن يَشَاء} النساء.",
  "source": "رواه الترمذي",
  "ref": "جامع العلوم والحكم لابن رجب، الحديث الثاني والأربعون"
 }
];


function knowledgeElement(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

let currentKnowledgeTab = "prophets";
let currentKnowledgeIndex = 0;

// ==========================================
// عرض فهرس الباب
// ==========================================

async function buildKnowledge(tab) {
  const container = el("knowledgeContent");

  if (!container) return;

  if (tab === "hadith") {
    buildHadithSharah(container);
    return;
  }

  if (tab === "book") {
    buildBookTab(container);
    return;
  }

  if (tab === "dreams") {
    buildDreams(container);
    return;
  }

  if (tab === "history") {
    buildHistoryTab(container);
    return;
  }

  if (!knowledgeData[tab]) {
    container.replaceChildren(
      knowledgeElement("p", "knowledge-intro", "جارٍ تحميل الأبواب...")
    );

    const loaded = await loadKnowledgeData();

    if (!loaded) {
      container.replaceChildren(
        knowledgeElement(
          "p",
          "knowledge-intro",
          "تعذر تحميل المحتوى. حدّث الصفحة وجرّب تاني."
        )
      );
      return;
    }
  }

  if (tab === "fiqh") await ensureFiqhExtra();

  const data = knowledgeData[tab];

  if (!data) return;

  currentKnowledgeTab = tab;
  currentKnowledgeIndex = 0;
  container.replaceChildren();
  container.scrollTop = 0;

  const heading = knowledgeElement("h2", "knowledge-heading", data.title);
  const grid = knowledgeElement("div", "knowledge-grid");

  data.items.forEach((item, index) => {
    const card = knowledgeElement("button", "knowledge-item");
    card.type = "button";
    card.style.textAlign = "right";
    card.style.fontFamily = "inherit";

    const title = knowledgeElement("h3", "", item.title);
    const description = knowledgeElement("p", "", item.subtitle);

    card.append(title, description);

    card.addEventListener("click", () => {
      showKnowledgeDetail(tab, index);
    });

    grid.appendChild(card);
  });

  container.append(heading, grid);
}

// ==========================================
// عرض تبويب «على حافة الاستقامة»
// ==========================================

function buildBookTab(container) {
  currentKnowledgeTab = "book";
  currentKnowledgeIndex = 0;
  container.replaceChildren();
  container.scrollTop = 0;

  container.appendChild(
    knowledgeElement("p", "knowledge-empty", "سيتم رفع الكتاب قريبًا")
  );
}

// ==========================================
// عرض «حديث وشرحه»
// ==========================================

let hadithSubTab = "nawawi";

function hadithSubTabs(container, active) {
  const row = knowledgeElement("div", "hadith-subtabs");
  const tabs = [
    { key: "nawawi", label: "الأربعين النووية" },
    { key: "sahihayn", label: "البخاري ومسلم" }
  ];

  tabs.forEach(tab => {
    const button = knowledgeElement("button", "knowledge-tab", tab.label);
    button.type = "button";
    button.classList.toggle("active", tab.key === active);
    button.addEventListener("click", () => {
      hadithSubTab = tab.key;
      buildKnowledge("hadith");
    });
    row.appendChild(button);
  });

  container.appendChild(row);
}

async function buildSahihaynSharah(container) {
  const heading = knowledgeElement("h2", "knowledge-heading", "حديث وشرحه: البخاري ومسلم");
  const intro = knowledgeElement(
    "p",
    "knowledge-intro",
    "أحاديث من الصحيحين ومعها شرحها من «شرح النووي على صحيح مسلم» و«فتح الباري» لابن حجر، منقولًا بنصه من الموضع الذي شرح فيه المؤلف الحديث. الشروح بتتضاف على دفعات."
  );

  container.append(heading, intro);

  const status = knowledgeElement("p", "knowledge-intro", "جارٍ تحميل الشروح...");
  container.appendChild(status);

  try {
    const items = await fetchJSON("hadith/bukhari-muslim.json");
    status.remove();

    const grid = knowledgeElement("div", "knowledge-grid");

    items.forEach((item, index) => {
      const card = knowledgeElement("div", "hadith-card");

      const title = knowledgeElement("h3", "", item.matn);
      const meta = knowledgeElement("p", "hadith-source", item.source + " — " + item.ref);

      const toggle = knowledgeElement("button", "action-btn hadith-toggle", "عرض الشرح");
      toggle.type = "button";

      const box = knowledgeElement("div", "hadith-sharh");
      box.hidden = true;
      box.appendChild(knowledgeElement("p", "hadith-sharh-text", item.sharh));
      box.appendChild(knowledgeElement("p", "hadith-source", "الشرح: " + item.sharhName));

      toggle.addEventListener("click", () => {
        box.hidden = !box.hidden;
        toggle.textContent = box.hidden ? "عرض الشرح" : "إخفاء الشرح";
      });

      card.append(title, meta, toggle, box);
      grid.appendChild(card);
    });

    container.appendChild(grid);
  } catch (error) {
    status.textContent = "تعذر تحميل الشروح.";
  }
}

function buildHadithSharah(container) {
  currentKnowledgeTab = "hadith";
  currentKnowledgeIndex = 0;
  container.replaceChildren();
  container.scrollTop = 0;

  hadithSubTabs(container, hadithSubTab);

  if (hadithSubTab === "sahihayn") {
    buildSahihaynSharah(container);
    return;
  }

  const heading = knowledgeElement("h2", "knowledge-heading", "حديث وشرحه: الأربعين النووية");
  const intro = knowledgeElement(
    "p",
    "knowledge-intro",
    "اثنان وأربعون حديثًا جمعها الإمام النووي، ومعها معنى مختصر وشرح منقول من «جامع العلوم والحكم» لابن رجب. اضغط «عرض الشرح» تحت أي حديث."
  );

  const grid = knowledgeElement("div", "knowledge-grid hadith-grid");

  hadithSharahData.forEach(item => {
    const card = knowledgeElement("div", "knowledge-item hadith-card");

    const title = knowledgeElement("h3", "", item.title);
    const matn = knowledgeElement("p", "hadith-matn", item.matn);
    const gist = knowledgeElement("p", "hadith-gist", "المعنى باختصار: " + item.gist);

    const toggle = knowledgeElement("button", "action-btn hadith-toggle", "عرض الشرح");
    toggle.type = "button";

    const box = knowledgeElement("div", "hadith-sharh");
    box.hidden = true;

    box.appendChild(knowledgeElement("p", "hadith-sharh-text", item.sharh));

    if (item.note) {
      box.appendChild(knowledgeElement("p", "hadith-note", "تنبيه: " + item.note));
    }

    box.appendChild(knowledgeElement("p", "hadith-source", "المصدر: " + item.source));
    box.appendChild(knowledgeElement("p", "hadith-ref", "الشرح: " + item.ref));

    toggle.addEventListener("click", () => {
      showHadithInReader(item);
    });

    card.append(title, matn, gist, toggle, box);
    grid.appendChild(card);
  });

  container.append(heading, intro, grid);
}

// ==========================================
// عرض فصل علمي
// ==========================================

async function showKnowledgeDetail(tab, index) {
  const data = knowledgeData[tab];
  const chapter = data?.items[index];
  const body = el("readerBody");

  if (!body || !chapter) return;

  if (chapter.file && !chapter.sections) {
    readerMode = "knowledge";
    showReaderIndex(false);
    showReaderSearch(false);
    body.replaceChildren(
      knowledgeElement("p", "knowledge-intro", "جارٍ تحميل «" + chapter.title + "»…")
    );
    openReader();

    const loaded = await loadFiqhChapter(chapter);

    if (!loaded) {
      body.replaceChildren(
        knowledgeElement("p", "knowledge-intro", "تعذر تحميل الباب. جرّب تاني بعد شوية.")
      );
      return;
    }
  }

  currentKnowledgeTab = tab;
  currentKnowledgeIndex = index;

  const inner = knowledgeElement("div", "reader-inner");
  inner.append(
    knowledgeElement("h2", "knowledge-chapter-title", chapter.title),
    knowledgeElement("p", "knowledge-subtitle", chapter.subtitle)
  );

  // ملاحظة المصدر/الطبعة بتظهر في تبويب المكتبة بس، مش جوه كل فصل

  const sectionNodes = [];

  chapter.sections.forEach(section => {
    const box = knowledgeElement("section", "knowledge-section");
    box.appendChild(knowledgeElement("h3", "", section.heading));

    section.paragraphs.forEach(paragraph => {
      box.appendChild(knowledgeElement("p", "knowledge-paragraph", paragraph));
    });

    inner.appendChild(box);
    sectionNodes.push(box);
  });

  // الأدلة
  const evidenceBox = knowledgeElement("section", "knowledge-sources");
  evidenceBox.appendChild(knowledgeElement("h3", "", "الأدلة والنصوص"));
  const evidenceList = knowledgeElement("ul");

  chapter.evidences.forEach(source => {
    evidenceList.appendChild(knowledgeElement("li", "", source));
  });

  evidenceBox.appendChild(evidenceList);
  inner.appendChild(evidenceBox);

  // المراجع
  const referencesBox = knowledgeElement("section", "knowledge-references");
  referencesBox.appendChild(knowledgeElement("h3", "", "المراجع"));
  const referencesList = knowledgeElement("ul");

  chapter.references.forEach(source => {
    referencesList.appendChild(knowledgeElement("li", "", source));
  });

  referencesBox.appendChild(referencesList);
  inner.appendChild(referencesBox);

  body.replaceChildren(inner);
  body.scrollTop = 0;

  renderKnowledgeIndex(chapter, sectionNodes);

  const previous = el("readerPrev");
  const next = el("readerNext");

  if (previous) previous.hidden = index <= 0;
  if (next) next.hidden = index >= data.items.length - 1;

  openReader();

  // حفظ آخر موضع قراءة
  try {
    localStorage.setItem(
      "temon_knowledge_progress",
      JSON.stringify({ tab, index })
    );
  } catch (error) {
    console.warn("تعذر حفظ موضع القراءة:", error);
  }
}

// فهرس الباب العلمي: يظهر على الجنب وبيوصلك للفصل اللي تختاره
function renderKnowledgeIndex(chapter, nodes) {
  const list = el("readerIndexList");
  const title = el("readerIndexTitle");
  const parts = el("readerIndexParts");
  const sections = chapter.sections || [];

  if (!list) return;

  list.replaceChildren();

  if (parts) {
    parts.hidden = true;
    parts.replaceChildren();
  }

  if (title) title.textContent = chapter.title;

  sections.forEach((section, sectionIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reader-index-item";
    button.textContent = section.heading || "فصل " + (sectionIndex + 1);

    button.addEventListener("click", () => {
      const node = nodes[sectionIndex];

      if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });

      el("readerIndex")?.classList.remove("open");
      list.querySelectorAll(".reader-index-item").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
    });

    list.appendChild(button);
  });

  showReaderIndex(sections.length > 2);
}

// ==========================================
// لوحة قراءة الباب
// ==========================================

function showHadithInReader(item) {
  const body = el("readerBody");

  if (!body) return;

  const inner = knowledgeElement("div", "reader-inner");

  inner.append(
    knowledgeElement("h2", "knowledge-chapter-title", item.title),
    knowledgeElement("p", "hadith-matn reader-matn", item.matn),
    knowledgeElement("p", "knowledge-subtitle", "المعنى باختصار: " + item.gist)
  );

  const sharhBox = knowledgeElement("section", "knowledge-section");
  sharhBox.appendChild(knowledgeElement("h3", "", "الشرح"));
  sharhBox.appendChild(knowledgeElement("p", "knowledge-paragraph", item.sharh));
  inner.appendChild(sharhBox);

  if (item.note) {
    const noteBox = knowledgeElement("section", "knowledge-section");
    noteBox.appendChild(knowledgeElement("h3", "", "تنبيه"));
    noteBox.appendChild(knowledgeElement("p", "knowledge-paragraph", item.note));
    inner.appendChild(noteBox);
  }

  const sourceBox = knowledgeElement("section", "knowledge-sources");
  sourceBox.appendChild(knowledgeElement("h3", "", "المصدر"));
  sourceBox.appendChild(knowledgeElement("p", "knowledge-paragraph", item.source));
  sourceBox.appendChild(knowledgeElement("p", "knowledge-paragraph", "الشرح: " + item.ref));
  inner.appendChild(sourceBox);

  body.replaceChildren(inner);
  body.scrollTop = 0;

  const previous = el("readerPrev");
  const next = el("readerNext");

  if (previous) previous.hidden = true;
  if (next) next.hidden = true;

  openReader();
}

function openReader() {
  const reader = el("reader");

  if (!reader) return;

  reader.hidden = false;
  document.body.classList.add("reader-open");
}

function closeReader() {
  const reader = el("reader");

  if (!reader) return;

  reader.hidden = true;
  document.body.classList.remove("reader-open");
}

function setupReader() {
  el("readerClose")?.addEventListener("click", closeReader);

  el("readerPrev")?.addEventListener("click", () => {
    showKnowledgeDetail(currentKnowledgeTab, currentKnowledgeIndex - 1);
  });

  el("readerNext")?.addEventListener("click", () => {
    showKnowledgeDetail(currentKnowledgeTab, currentKnowledgeIndex + 1);
  });

  el("reader")?.addEventListener("click", event => {
    if (event.target === el("reader")) closeReader();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeReader();
  });
}

setupReader();

// إخفاء «التفاسير المحفوظة» وهي فاضية عشان صندوق الآيات ياخد مساحته
(function watchSavedTafsir() {
  const list = el("savedTafsirList");
  const section = el("savedTafsirSection");

  if (!list || !section) return;

  const sync = () => {
    section.hidden = list.children.length === 0;
  };

  new MutationObserver(sync).observe(list, { childList: true });
  sync();
})();

// ==========================================
// أزرار تبويبات زاد المسلم
// ==========================================

document.querySelectorAll(".knowledge-tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".knowledge-tab").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");
    buildKnowledge(button.dataset.tab);
  });
});

// ==========================================
// التشغيل الأول
// ==========================================

function startKnowledge() {
  const container = el("knowledgeContent");

  if (container) {
    container.replaceChildren(
      knowledgeElement("p", "knowledge-intro", "جارٍ تحميل الأبواب...")
    );
  }

  buildKnowledge("prophets");
}

// المحتوى بقى 2.76MB، فمش بنحمّله غير لما حد يفتح «زاد المسلم»
// أو يستخدم البحث الشامل — كده الصفحة تفتح خفيفة.
function ensureKnowledgeLoaded() {
  if (knowledgeData.prophets) return;

  startKnowledge();
}

window.ensureKnowledgeLoaded = ensureKnowledgeLoaded;

// ==========================================
// أبواب الفقه الإضافية: كل باب في ملف لوحده وبيتحمّل لما يتفتح
// ==========================================

let fiqhExtraLoad = null;
const fiqhChapterLoads = {};

function ensureFiqhExtra() {
  if (fiqhExtraLoad) return fiqhExtraLoad;

  fiqhExtraLoad = fetch("fiqh/index.json")
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(list => {
      if (!knowledgeData.fiqh) return list;

      const existing = new Set(knowledgeData.fiqh.items.map(item => item.title));

      list.forEach(item => {
        if (existing.has(item.title)) return;

        knowledgeData.fiqh.items.push({
          title: item.title,
          subtitle: item.subtitle,
          file: item.file,
          evidences: [],
          references: item.references || []
        });
      });

      siteSearchIndex = null;
      return list;
    })
    .catch(error => {
      console.warn("تعذر تحميل أبواب الفقه الإضافية:", error);
      fiqhExtraLoad = null;
      return null;
    });

  return fiqhExtraLoad;
}

function loadFiqhChapter(item) {
  if (!item || !item.file) return Promise.resolve(null);
  if (item.sections) return Promise.resolve(item);
  if (fiqhChapterLoads[item.file]) return fiqhChapterLoads[item.file];

  fiqhChapterLoads[item.file] = fetch(item.file)
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(data => {
      item.sections = data.sections || [];
      item.evidences = data.evidences || [];
      item.references = data.references || [];
      if (!item.subtitle && data.subtitle) item.subtitle = data.subtitle;
      return item;
    })
    .catch(error => {
      console.warn("تعذر تحميل الباب:", item.title, error);
      fiqhChapterLoads[item.file] = null;
      return null;
    });

  return fiqhChapterLoads[item.file];
}


// ==========================================
// 18) تشغيل الموقع
// ==========================================

// قائمة السور بتتملي فورًا من غير أي تحميل — نص القرآن بيتحمّل بس لما تحتاجه
function initSurahSelects() {
  const surahSelect = el("surahSelect");
  const radioSelect = el("radioSurahSelect");

  [surahSelect, radioSelect].forEach(select => {
    if (!select) return;
    select.replaceChildren();

    const firstOption = document.createElement("option");
    firstOption.value = "";
    firstOption.textContent = "اختر السورة";
    select.appendChild(firstOption);

    SURAH_NAMES.forEach((name, index) => {
      const option = document.createElement("option");
      option.value = String(index + 1);
      option.textContent = (index + 1) + " - " + name;
      select.appendChild(option);
    });
  });
}

initSurahSelects();


// ==========================================
// 19) مواقيت الصلاة والقبلة
// ==========================================

const PRAYER_METHOD = 5; // طريقة الهيئة المصرية العامة للمساحة
const PRAYER_PLACE_KEY = "temon_prayer_place_v1";
const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;

const PRAYER_CITIES = [
  { name: "الجيزة", lat: 30.0131, lng: 31.2089 },
  { name: "القاهرة", lat: 30.0444, lng: 31.2357 },
  { name: "الإسكندرية", lat: 31.2001, lng: 29.9187 },
  { name: "طنطا", lat: 30.7865, lng: 31.0004 },
  { name: "المنصورة", lat: 31.0409, lng: 31.3785 },
  { name: "الزقازيق", lat: 30.5877, lng: 31.5020 },
  { name: "بنها", lat: 30.4660, lng: 31.1837 },
  { name: "دمياط", lat: 31.4165, lng: 31.8133 },
  { name: "بورسعيد", lat: 31.2653, lng: 32.3019 },
  { name: "الإسماعيلية", lat: 30.5965, lng: 32.2715 },
  { name: "السويس", lat: 29.9668, lng: 32.5498 },
  { name: "شرم الشيخ", lat: 27.9158, lng: 34.3300 },
  { name: "الغردقة", lat: 27.2579, lng: 33.8116 },
  { name: "الفيوم", lat: 29.3084, lng: 30.8428 },
  { name: "بني سويف", lat: 29.0661, lng: 31.0994 },
  { name: "المنيا", lat: 28.1099, lng: 30.7503 },
  { name: "أسيوط", lat: 27.1809, lng: 31.1837 },
  { name: "سوهاج", lat: 26.5591, lng: 31.6957 },
  { name: "قنا", lat: 26.1551, lng: 32.7160 },
  { name: "الأقصر", lat: 25.6872, lng: 32.6396 },
  { name: "أسوان", lat: 24.0889, lng: 32.8998 },
  { name: "مرسى مطروح", lat: 31.3543, lng: 27.2373 }
];

const PRAYER_ROWS = [
  ["Fajr", "الفجر"],
  ["Sunrise", "الشروق"],
  ["Dhuhr", "الظهر"],
  ["Asr", "العصر"],
  ["Maghrib", "المغرب"],
  ["Isha", "العشاء"]
];

let prayerPlace = { name: "الجيزة", lat: 30.0131, lng: 31.2089, geo: false };
let prayerTimings = null;
let prayerTicker = null;
let prayerAlertTimer = null;

const arNum = value => String(value).replace(/[0-9]/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);

function prayerClock(hhmm) {
  const parts = String(hhmm || "").slice(0, 5).split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "--:--";
  return formatArabicTime(hours, minutes);
}

function prayerDateFor(hhmm, dayOffset) {
  const parts = String(hhmm || "").slice(0, 5).split(":");
  const date = new Date();
  date.setDate(date.getDate() + (dayOffset || 0));
  date.setHours(Number(parts[0]) || 0, Number(parts[1]) || 0, 0, 0);
  return date;
}

function qiblaBearing(lat, lng) {
  const toRad = degrees => (degrees * Math.PI) / 180;
  const toDeg = radians => (radians * 180) / Math.PI;
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const deltaLng = toRad(KAABA_LNG - lng);
  const y = Math.sin(deltaLng);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function humanGap(ms) {
  const total = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const parts = [];
  if (hours) parts.push(arNum(hours) + " ساعة");
  if (minutes) parts.push(arNum(minutes) + " دقيقة");
  return parts.join(" و") || "أقل من دقيقة";
}

function nextPrayerTime() {
  if (!prayerTimings) return null;
  const timings = prayerTimings.timings;
  const now = new Date();

  for (const [key, label] of PRAYER_ROWS) {
    if (key === "Sunrise") continue;
    const at = prayerDateFor(timings[key], 0);
    if (at > now) return { key, label, at };
  }

  return { key: "Fajr", label: "الفجر", at: prayerDateFor(timings.Fajr, 1) };
}

function renderPrayerNext() {
  const box = el("prayerNext");
  if (!box) return;

  const next = nextPrayerTime();
  if (!next) {
    box.textContent = "";
    return;
  }

  box.textContent =
    "الصلاة الجاية: " + next.label + " " + prayerClock(prayerTimings.timings[next.key]) +
    " — باقي " + humanGap(next.at - new Date());
}

function renderQibla() {
  const dial = el("qiblaDial");
  const text = el("qiblaText");
  if (!dial || !text) return;

  const degrees = qiblaBearing(prayerPlace.lat, prayerPlace.lng);
  const rounded = Math.round(degrees);

  dial.innerHTML =
    '<svg viewBox="0 0 120 120" role="img" aria-label="بوصلة اتجاه القبلة">' +
      '<circle cx="60" cy="60" r="56" fill="#141210" stroke="#5b4628" stroke-width="1.5"/>' +
      '<circle cx="60" cy="60" r="43" fill="none" stroke="#3f3324" stroke-width="1" stroke-dasharray="2 5"/>' +
      '<text x="60" y="19" text-anchor="middle" fill="#f3d58b" font-size="12" font-family="Amiri, serif">ش</text>' +
      '<text x="60" y="110" text-anchor="middle" fill="#c0b5a3" font-size="12" font-family="Amiri, serif">ج</text>' +
      '<text x="107" y="65" text-anchor="middle" fill="#c0b5a3" font-size="12" font-family="Amiri, serif">ق</text>' +
      '<text x="13" y="65" text-anchor="middle" fill="#c0b5a3" font-size="12" font-family="Amiri, serif">غ</text>' +
      '<g transform="rotate(' + degrees.toFixed(1) + ' 60 60)">' +
        '<polygon points="60,20 55,62 60,56 65,62" fill="#d6ad60"/>' +
        '<polygon points="60,100 57,66 60,70 63,66" fill="#5b4628"/>' +
      '</g>' +
      '<circle cx="60" cy="60" r="3.5" fill="#f3d58b"/>' +
    '</svg>';

  text.textContent =
    "من " + prayerPlace.name + ": " + arNum(rounded) + "° من الشمال، " +
    (rounded > 90 && rounded < 180 ? "ناحية الجنوب الشرقي." : "زي ما البوصلة بتشاور.");
}

function renderPrayer() {
  const grid = el("prayerGrid");
  const dateLine = el("prayerDate");
  if (!grid || !prayerTimings) return;

  const timings = prayerTimings.timings;
  const next = nextPrayerTime();

  grid.replaceChildren();

  PRAYER_ROWS.forEach(([key, label]) => {
    const cell = document.createElement("div");
    cell.className = "prayer-cell" + (next && next.key === key ? " is-next" : "");

    const name = document.createElement("span");
    name.className = "prayer-name";
    name.textContent = label;

    const time = document.createElement("strong");
    time.textContent = prayerClock(timings[key]);

    cell.append(name, time);
    grid.appendChild(cell);
  });

  if (dateLine) {
    const hijri = prayerTimings.date?.hijri;
    dateLine.textContent = hijri
      ? arNum(hijri.day) + " " + hijri.month.ar + " " + arNum(hijri.year) + " هـ"
      : "";
  }

  renderPrayerNext();
  renderQibla();

  if (typeof schedulePrayerAlert === "function") schedulePrayerAlert();
}

async function loadPrayerTimes() {
  const status = el("prayerStatus");
  if (!status) return;

  status.textContent = "جارٍ تحميل المواقيت...";

  const today = new Date();
  const pad = value => String(value).padStart(2, "0");
  const day = pad(today.getDate()) + "-" + pad(today.getMonth() + 1) + "-" + today.getFullYear();

  const url =
    "https://api.aladhan.com/v1/timings/" + day +
    "?latitude=" + prayerPlace.lat + "&longitude=" + prayerPlace.lng +
    "&method=" + PRAYER_METHOD;

  try {
    const response = await fetch(url);
    const payload = await response.json();
    if (!payload || payload.code !== 200 || !payload.data) throw new Error("bad response");

    prayerTimings = payload.data;
    renderPrayer();
    status.textContent = "المواقيت حسب: " + prayerPlace.name;
  } catch (error) {
    console.warn("تعذر تحميل مواقيت الصلاة:", error);
    status.textContent = "مش قادر أجيب المواقيت دلوقتي، جرّب تحديث الصفحة أو غيّر المدينة.";
  }
}

function setPrayerPlace(place) {
  prayerPlace = place;

  try {
    localStorage.setItem(PRAYER_PLACE_KEY, JSON.stringify(place));
  } catch (error) {
    console.warn("تعذر حفظ المدينة:", error);
  }

  const select = el("prayerCity");

  if (select) {
    if (place.geo) {
      let option = select.querySelector('option[value="geo"]');
      if (!option) {
        option = document.createElement("option");
        option.value = "geo";
        option.textContent = "📍 موقعي الحالي";
        select.prepend(option);
      }
      select.value = "geo";
    } else {
      select.value = place.name;
    }
  }

  loadPrayerTimes();
}

function requestPrayerLocation() {
  const status = el("prayerStatus");

  if (!navigator.geolocation) {
    if (status) status.textContent = "جهازك مش بيدعم تحديد الموقع، اختار مدينتك من القائمة.";
    return;
  }

  if (status) status.textContent = "بنحدد موقعك...";

  navigator.geolocation.getCurrentPosition(
    position => {
      setPrayerPlace({
        name: "موقعك",
        lat: Number(position.coords.latitude.toFixed(4)),
        lng: Number(position.coords.longitude.toFixed(4)),
        geo: true
      });
    },
    () => {
      if (status) status.textContent = "مفيش إذن لتحديد الموقع، اختار مدينتك من القائمة.";
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
  );
}

function setupPrayer() {
  const select = el("prayerCity");
  if (!select) return;

  PRAYER_CITIES.forEach(city => {
    const option = document.createElement("option");
    option.value = city.name;
    option.textContent = city.name;
    select.appendChild(option);
  });

  try {
    const saved = JSON.parse(localStorage.getItem(PRAYER_PLACE_KEY) || "null");
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng)) {
      prayerPlace = saved;
    }
  } catch (error) {
    console.warn("تعذر قراءة المدينة المحفوظة:", error);
  }

  select.value = prayerPlace.name;

  select.addEventListener("change", () => {
    if (select.value === "geo") return;
    const city = PRAYER_CITIES.find(item => item.name === select.value);
    if (city) setPrayerPlace({ name: city.name, lat: city.lat, lng: city.lng, geo: false });
  });

  el("prayerGeoBtn")?.addEventListener("click", requestPrayerLocation);

  if (prayerPlace.geo) setPrayerPlace(prayerPlace);
  else loadPrayerTimes();

  if (prayerTicker) clearInterval(prayerTicker);
  prayerTicker = setInterval(renderPrayerNext, 30000);
}

setupPrayer();


// ==========================================
// الترحيب بالاسم (مرة واحدة، وبإمكانه يتخطاه)
// ==========================================

const VISITOR_NAME_KEY = "temon_visitor_name_v1";

function applyVisitorName(name) {
  const greeting = el("greeting");

  if (!greeting || !name) return;

  greeting.textContent = "أهلاً يا " + name;
  greeting.hidden = false;
}

function setupVisitorName() {
  const card = el("nameCard");
  const input = el("nameInput");

  if (!card || !input) return;

  let saved = null;

  try {
    saved = localStorage.getItem(VISITOR_NAME_KEY);
  } catch (error) {
    console.warn("تعذر قراءة الاسم المحفوظ:", error);
  }

  if (saved === "skip") return;

  if (saved) {
    applyVisitorName(saved);
    return;
  }

  const close = () => {
    card.hidden = true;
  };

  const save = () => {
    const value = (input.value || "").trim().replace(/\s+/g, " ").slice(0, 24);

    if (!value) {
      input.focus();
      return;
    }

    try {
      localStorage.setItem(VISITOR_NAME_KEY, value);
    } catch (error) {
      console.warn("تعذر حفظ الاسم:", error);
    }

    applyVisitorName(value);
    close();
  };

  el("nameSave")?.addEventListener("click", save);
  el("nameSkip")?.addEventListener("click", () => {
    try {
      localStorage.setItem(VISITOR_NAME_KEY, "skip");
    } catch (error) {
      console.warn("تعذر حفظ التخطي:", error);
    }

    close();
  });

  input.addEventListener("keydown", event => {
    if (event.key === "Enter") save();
  });

  // مش بنوقف الصفحة: الكارت بيظهر بعد ما الموقع يفتح
  setTimeout(() => {
    if (!card.hidden) return;
    card.hidden = false;
  }, 1800);
}

setupVisitorName();

// ==========================================
// تخطيط الأعمدة: فهرس + عمود قراءة + أدوات
// ==========================================

const SITE_SECTIONS = ["quranSection", "adhkarSection", "duasSection", "hadithSection", "knowledgeSection", "librarySection", "fatwaSection", "calendarSection", "favoriteSection", "contactSection", "prayerSection", "radioSection"];

function isMobileShell() {
  return window.matchMedia("(max-width: 1080px)").matches;
}

function showSiteSection(id) {
  if (!SITE_SECTIONS.includes(id)) return;

  SITE_SECTIONS.forEach(sectionId => {
    const node = el(sectionId);
    if (node) node.hidden = sectionId !== id;
  });

  document.querySelectorAll(".nav-btn[data-target]").forEach(item => {
    item.classList.toggle("active", item.dataset.target === id);
  });

  // عنصر الفهرس الجانبي بتاع الصفحة الحالية يتظلل
  document.querySelectorAll(".index-item[data-target]").forEach(item => {
    item.classList.toggle("active", item.dataset.target === id);
  });

  if (id === "calendarSection") renderCalendar();

  const activeTab = document.querySelector('.nav-btn[data-target="' + id + '"]');
  if (activeTab && isMobileShell()) {
    activeTab.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  if (id === "knowledgeSection" && window.ensureKnowledgeLoaded) {
    window.ensureKnowledgeLoaded();
  }

  if (id === "duasSection") {
    loadDuasText();
  }

  if (id === "adhkarSection" && typeof ensureAdhkarLoaded === "function") {
    ensureAdhkarLoaded();
  }

  if (id === "sunanSection" && typeof sunanEnsureLoaded === "function") {
    sunanEnsureLoaded();
  }

  if (id === "fatwaSection" && typeof faqEnsureLoaded === "function") {
    faqEnsureLoaded();
  }

  if (id === "librarySection" && typeof tarajimEnsureLoaded === "function") {
    tarajimEnsureLoaded();
  }

  const column = el("readerCol");
  if (column) column.scrollTop = 0;

  // المواقيت والإذاعة ساكنين جوه درج «الأدوات» — على الموبايل لازم الدرج يتفتح عشان يبانوا
  const drawer = el(id) && el(id).closest ? el(id).closest(".tools-side, .index-side") : null;
  if (drawer && isMobileShell()) openDrawer(drawer.id);

  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.showSiteSection = showSiteSection;

// ==========================================
// إحصاءات: حدث GoatCounter لكل تبويب بيتفتح (من غير أي تغيير في مسار الصفحة)
// ==========================================
const GC_TAB_EVENTS = {
  quranSection: { path: "tab-quran", title: "تبويب: القرآن الكريم" },
  adhkarSection: { path: "tab-adhkar", title: "تبويب: الأذكار" },
  hadithSection: { path: "tab-hadith", title: "تبويب: الأحاديث النبوية" },
  knowledgeSection: { path: "tab-knowledge", title: "تبويب: زاد المسلم" },
  librarySection: { path: "tab-library", title: "تبويب: المكتبة" },
  fatwaSection: { path: "tab-fatwa", title: "تبويب: الفتاوى" },
  calendarSection: { path: "tab-calendar", title: "تبويب: التقويم" },
  favoriteSection: { path: "tab-favorites", title: "تبويب: المفضلة" },
  contactSection: { path: "tab-contact", title: "تبويب: تواصل معنا" },
  prayerSection: { path: "tab-prayer", title: "تبويب: مواقيت الصلاة" },
  radioSection: { path: "tab-radio", title: "تبويب: إذاعة القرآن" }
};

function activeSiteSection() {
  return SITE_SECTIONS.find(id => {
    const node = el(id);
    return !!(node && !node.hidden);
  }) || "";
}

// بنسجّل الحدث بس لما المستخدم يفتح تبويب مختلف فعلاً، وبنستكمل في صمت لو النت مقطوع
// أو الإحصاءات متحجّبة، عشان عمرها ما تأثر على تشغيل الموقع
function trackTabOpen(id) {
  const event = GC_TAB_EVENTS[id];
  if (!event) return;
  if (!navigator.onLine) return;
  if (id === activeSiteSection()) return;

  try {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path: event.path, title: event.title, event: true });
    }
  } catch (error) {
    // الإحصاءات عمرها ما تكسر الموقع
  }
}

function openDrawer(id) {
  closeDrawers();

  const drawer = el(id);
  if (!drawer) return;

  drawer.classList.add("open");
  document.body.classList.add("drawer-open");
  el("drawerOverlay")?.removeAttribute("hidden");
}

function closeDrawers() {
  document.querySelectorAll(".index-side.open, .tools-side.open").forEach(drawer => {
    drawer.classList.remove("open");
  });

  document.body.classList.remove("drawer-open");
  el("drawerOverlay")?.setAttribute("hidden", "");
}

window.closeDrawers = closeDrawers;

function setupSiteShell() {
  document.querySelectorAll(".index-item").forEach(item => {
    item.addEventListener("click", () => {
      const target = item.dataset.target;
      if (!target) return;

      if (SITE_SECTIONS.includes(target)) {
        trackTabOpen(target);
        showSiteSection(target);
        const inDrawer = el(target) && el(target).closest ? el(target).closest(".tools-side, .index-side") : null;
        if (!(inDrawer && isMobileShell())) closeDrawers();
        return;
      }

      closeDrawers();

      const node = el(target);
      if (!node) return;

      setTimeout(() => {
        node.scrollIntoView({ behavior: "smooth", block: "start" });
      }, isMobileShell() ? 140 : 0);
    });
  });

  el("mIndexBtn")?.addEventListener("click", () => openDrawer("indexSide"));
  el("indexCloseBtn")?.addEventListener("click", closeDrawers);
  el("mToolsBtn")?.addEventListener("click", () => openDrawer("toolsSide"));
  el("drawerOverlay")?.addEventListener("click", closeDrawers);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeDrawers();
  });

  // شريط التابات على الموبايل يبدأ من أول تاب
  const nav = document.querySelector("header nav");
  const firstTab = nav?.querySelector(".nav-btn.active") || nav?.firstElementChild;
  if (firstTab) firstTab.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// تابات الهيدر: كل تاب يفتح القسم بتاعه (وعلى الموبايل الأدوات بتفتح الدرج)
window.scrollToSection = function (id) {
  if (SITE_SECTIONS.includes(id)) {
    trackTabOpen(id);
    showSiteSection(id);
    return;
  }

  const node = el(id);
  if (!node) return;

  document.querySelectorAll(".nav-btn[data-target]").forEach(item => {
    item.classList.toggle("active", item.dataset.target === id);
  });

  if (isMobileShell()) openDrawer("toolsSide");

  setTimeout(() => {
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  }, isMobileShell() ? 160 : 0);
};

setupSiteShell();

// ==========================================
// البحث الشامل في كل المحتوى
// ==========================================

const SEARCH_LABELS = {
  prophets: "قصص الأنبياء",
  fiqh: "الفقه",
  aqeedah: "العقيدة",
  hadith: "حديث وشرحه",
  book: "على حافة الاستقامة",
  sahaba: "قصص الصحابة",
  sahabiyyat: "قصص الصحابيات",
  tabiin: "قصص التابعين",
  tarajim: "تراجم أهل العلم",
  saa: "علامات الساعة",
  "qisas-quran": "قصص القرآن",
  tib: "الطب النبوي",
  dreams: "تفسير الأحلام"
};

let siteSearchIndex = null;

function buildSiteSearchIndex() {
  if (siteSearchIndex) return siteSearchIndex;
  if (!knowledgeData.prophets) return null;

  const docs = [];

  ["prophets", "fiqh", "aqeedah", "history"].forEach(tab => {
    const data = knowledgeData[tab];
    if (!data || !Array.isArray(data.items)) return;

    data.items.forEach((item, index) => {
      const paragraphs = (item.sections || []).flatMap(section => section.paragraphs || []);
      const raw = [item.title, item.subtitle, ...paragraphs, ...(item.evidences || [])].join(" ");

      docs.push({
        kind: "knowledge",
        tab,
        index,
        label: SEARCH_LABELS[tab],
        title: item.title,
        subtitle: item.subtitle || "",
        raw,
        norm: normalizeArabic(raw),
        titleNorm: normalizeArabic(item.title || "")
      });
    });
  });

  hadithSharahData.forEach((item, index) => {
    const raw = [item.title, item.matn, item.gist, item.sharh, item.source, item.ref].join(" ");

    docs.push({
      kind: "hadith",
      tab: "hadith",
      index,
      label: SEARCH_LABELS.hadith,
      title: item.title,
      subtitle: item.gist || "",
      raw,
      norm: normalizeArabic(raw),
      titleNorm: normalizeArabic(item.title || "")
    });
  });

  // الأقسام الجديدة (sections.js): بياناتها بتتسجّل لما القسم يتفتح
  const extra = window.__jawaherSections || {};
  Object.keys(extra).forEach(key => {
    const bundle = extra[key];
    const data = bundle && bundle.data;
    if (!data || !Array.isArray(data.items)) return;
    data.items.forEach((item, index) => {
      const paragraphs = (item.sections || []).flatMap(section => section.paragraphs || []);
      const raw = [item.title, item.subtitle || "", ...paragraphs, ...(item.evidences || [])].join(" ");
      docs.push({
        kind: "section",
        tab: key,
        index,
        label: bundle.label || SEARCH_LABELS[key] || "",
        title: item.title,
        subtitle: item.subtitle || "",
        raw,
        norm: normalizeArabic(raw),
        titleNorm: normalizeArabic(item.title || "")
      });
    });
  });

  // تفسير الأحلام (بيتبني في script.js): رموز المنام
  if (dreamIndex && dreamIndex.length) {
    dreamIndex.forEach(entry => {
      const e = entry.entry || {};
      const key = String(e.k || "").trim();
      if (!key) return;
      const raw = [key, (e.a || []).join(" "), e.t || ""].join(" ");
      docs.push({
        kind: "dream",
        title: key,
        subtitle: "تفسير الأحلام — رمز منام",
        raw,
        norm: normalizeArabic(raw),
        titleNorm: entry.titleNorm || normalizeArabic(key)
      });
    });
  }

  siteSearchIndex = docs;
  return docs;
}

// أي قسم جديد بيتحمّل بعد بناء الفهرس: نصفّره عشان يدخل في البحث الجاي
window.__resetSiteSearch = function () {
  siteSearchIndex = null;
};

function collectLiveSearchDocs() {
  const docs = [];

  const scan = (containerId, section, label) => {
    const node = el(containerId);
    if (!node) return;

    [...node.children].forEach(child => {
      if (child.classList.contains("small") || child.classList.contains("status-message")) return;

      const raw = (child.textContent || "").replace(/\s+/g, " ").trim();
      if (raw.length < 40) return;

      docs.push({
        kind: "live",
        section,
        element: child,
        label,
        title: raw.slice(0, 70) + "…",
        raw,
        norm: normalizeArabic(raw),
        titleNorm: normalizeArabic(raw.slice(0, 70))
      });
    });
  };

  scan("ayatList", "quranSection", "القرآن");
  scan("hadithList", "hadithSection", "الأحاديث");

  return docs;
}

function runSiteSearch(query) {
  const clean = normalizeArabic(query || "").trim();
  if (clean.length < 2) return [];

  const words = clean.split(/\s+/).filter(Boolean);
  const docs = [...(buildSiteSearchIndex() || []), ...collectLiveSearchDocs()];
  const hits = [];

  docs.forEach(doc => {
    if (!words.every(word => doc.norm.includes(word))) return;

    let score = 0;
    if (doc.titleNorm.includes(clean)) score += 20;
    else if (doc.titleNorm.includes(words[0])) score += 6;

    hits.push({ doc, score });
  });

  hits.sort((a, b) => b.score - a.score);

  return hits.slice(0, 24).map(hit => hit.doc);
}

function searchSnippet(doc, query) {
  const raw = (doc.raw || "").replace(/\s+/g, " ").trim();
  const needle = (query || "").trim().toLowerCase();
  let position = needle ? raw.toLowerCase().indexOf(needle) : -1;

  if (position < 0) position = 0;

  const start = Math.max(0, position - 60);
  const end = Math.min(raw.length, position + 150);

  return (start > 0 ? "…" : "") + raw.slice(start, end).trim() + (end < raw.length ? "…" : "");
}

function hideSearchResults() {
  const box = el("searchResults");
  if (box) box.hidden = true;
}

function searchQuranFromHeader(query) {
  hideSearchResults();
  showSiteSection("quranSection");

  const input = el("searchAyah");
  if (!input) return;

  input.value = query;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function activateKnowledgeTab(tab) {
  const button = document.querySelector(`.knowledge-tab[data-tab="${tab}"]`);
  if (button && !button.classList.contains("active")) button.click();
}

async function openSearchResult(doc, query) {
  hideSearchResults();

  if (doc.kind === "knowledge") {
    showSiteSection("knowledgeSection");
    activateKnowledgeTab(doc.tab);
    await buildKnowledge(doc.tab);
    await showKnowledgeDetail(doc.tab, doc.index);
    highlightMatchIn(el("readerBody"), query);
    return;
  }

  if (doc.kind === "section") {
    if (window.__openSectionItem) {
      window.__openSectionItem(doc.tab, doc.index);
      highlightMatchIn(el("secReaderBody") || el("readerBody"), query);
    }
    return;
  }

  if (doc.kind === "dream") {
    showSiteSection("knowledgeSection");
    const menu = document.querySelector(".knowledge-menu");
    if (menu) {
      menu.querySelectorAll(".knowledge-tab").forEach(tab => {
        tab.classList.toggle("active", tab.dataset.tab === "dreams");
      });
    }
    await buildKnowledge("dreams");
    dreamRunSearch(doc.title);
    return;
  }

  if (doc.kind === "hadith") {
    showSiteSection("knowledgeSection");
    activateKnowledgeTab("hadith");
    await buildKnowledge("hadith");
    showHadithInReader(hadithSharahData[doc.index]);
    highlightMatchIn(el("readerBody"), query);
    return;
  }

  if (doc.kind === "live") {
    showSiteSection(doc.section);
    setTimeout(() => {
      doc.element.scrollIntoView({ behavior: "smooth", block: "center" });
      highlightMatchIn(doc.element, query);
    }, 90);
  }
}

function renderSearchResults(query) {
  const box = el("searchResults");
  if (!box) return;

  const results = runSiteSearch(query);
  box.replaceChildren();

  const head = document.createElement("div");
  head.className = "search-head";

  if (!query || query.trim().length < 2) {
    head.textContent = "اكتب حرفين على الأقل للبحث في الأبواب والقصص والفقه والعقيدة والأحاديث.";
    box.appendChild(head);
    box.hidden = false;
    return;
  }

  head.textContent = results.length ? results.length + " نتيجة" : "مفيش نتائج مطابقة، جرّب كلمة تانية.";
  box.appendChild(head);

  results.forEach(doc => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "search-item";

    const label = document.createElement("span");
    label.className = "s-label";
    label.textContent = doc.label;

    const title = document.createElement("span");
    title.className = "s-title";
    title.textContent = doc.title;

    const snippet = document.createElement("span");
    snippet.className = "s-snippet";
    snippet.textContent = searchSnippet(doc, query);

    item.append(label, title, snippet);
    item.addEventListener("click", () => openSearchResult(doc, query));
    box.appendChild(item);
  });

  const quranItem = document.createElement("button");
  quranItem.type = "button";
  quranItem.className = "search-item";

  const quranLabel = document.createElement("span");
  quranLabel.className = "s-label";
  quranLabel.textContent = "القرآن";

  const quranTitle = document.createElement("span");
  quranTitle.className = "s-title";
  quranTitle.textContent = "ابحث عن «" + query.trim() + "» في القرآن الكريم كله";

  quranItem.append(quranLabel, quranTitle);
  quranItem.addEventListener("click", () => searchQuranFromHeader(query));
  box.appendChild(quranItem);

  box.hidden = false;
}

// تظليل أول نتيجة داخل لوحة القراءة أو داخل الكارت
function normalizeWithMap(text) {
  let out = "";
  const map = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/.test(char)) continue;

    let next = char;
    if ("أإآٱ".includes(next)) next = "ا";
    else if (next === "ى") next = "ي";
    else if (next === "ة") next = "ه";
    else if (next === "ؤ") next = "و";
    else if (next === "ئ") next = "ي";

    if (/\s/.test(next)) {
      if (out.endsWith(" ")) continue;
      next = " ";
    }

    out += next.toLowerCase();
    map.push(i);
  }

  return { out, map };
}

function highlightMatchIn(root, query) {
  if (!root || !query || query.trim().length < 2) return;

  const needle = normalizeArabic(query).trim();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();

  while (node) {
    const text = node.nodeValue || "";

    if (text.trim().length > 8) {
      const { out, map } = normalizeWithMap(text);
      const position = out.indexOf(needle);

      if (position >= 0) {
        const startRaw = map[position];
        const lastIndex = Math.min(position + needle.length - 1, map.length - 1);
        const endRaw = map[lastIndex] + 1;
        const range = document.createRange();

        try {
          range.setStart(node, startRaw);
          range.setEnd(node, endRaw);

          const mark = document.createElement("mark");
          mark.className = "hit";
          range.surroundContents(mark);
          mark.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        } catch (error) {
          return;
        }
      }
    }

    node = walker.nextNode();
  }
}

function setupSiteSearch() {
  const input = el("siteSearch");
  const box = el("searchResults");

  if (!input || !box) return;

  let timer = null;

  const run = () => renderSearchResults(input.value);

  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(run, 160);
  });

  input.addEventListener("focus", () => {
    if (window.__prefetchSections) window.__prefetchSections();
    if (typeof dreamEnsureLoaded === "function" && !dreamIndex) {
      dreamEnsureLoaded().then(() => {
        siteSearchIndex = null;
        if (document.activeElement === input) run();
      }).catch(() => {});
    }
    if (!knowledgeData.prophets) {
      loadKnowledgeData().then(() => {
        siteSearchIndex = null;
        if (document.activeElement === input) run();
      });
    } else {
      run();
    }
  });

  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      hideSearchResults();
      input.blur();
    }

    if (event.key === "Enter") {
      const first = box.querySelector(".search-item");
      if (first) first.click();
    }
  });

  document.addEventListener("click", event => {
    if (!event.target.closest(".site-search")) hideSearchResults();
  });
}

setupSiteSearch();

// محتوى «زاد المسلم» (٢.٦ ميجا) بيتحمّل بس لما حد يفتح التاب فعلاً —
// مفيش تحميل في الخلفية عشان الصفحة تفتح خفيفة على نت الموبايل.

// ==========================================
// المكتبة: خمسة كتب، كل واحد بيتحمّل لوحده
// ==========================================

const LIBRARY_BOOKS = [
  {
    key: "tarikh",
    title: "تاريخ الطبري",
    subtitle: "تاريخ الرسل والملوك — من بدء الخلق إلى سنة ٣٠٢هـ، سنة بسنة",
    author: "أبو جعفر محمد بن جرير الطبري",
    edition: "دار المعارف بمصر — نسخة المكتبة الشاملة رقم ٩٧٨٣ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/tarikh-01.json" },
      { title: "الجزء 2", file: "books/tarikh-02.json" },
      { title: "الجزء 3", file: "books/tarikh-03.json" },
      { title: "الجزء 4", file: "books/tarikh-04.json" },
      { title: "الجزء 5", file: "books/tarikh-05.json" },
      { title: "الجزء 6", file: "books/tarikh-06.json" },
      { title: "الجزء 7", file: "books/tarikh-07.json" },
      { title: "الجزء 8", file: "books/tarikh-08.json" },
      { title: "الجزء 9", file: "books/tarikh-09.json" }
    ]
  },
  {
    key: "shifa",
    title: "الشفا بتعريف حقوق المصطفى ﷺ",
    subtitle: "حقوق النبي ﷺ وخصائصه ومعجزاته، وبيان وجوب محبته وتعظيمه",
    author: "القاضي عياض بن موسى اليحصبي",
    edition: "نسخة المكتبة الشاملة رقم ١٧٥٣ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الكتاب كامل", file: "books/shifa-01.json" }
    ]
  },
  {
    key: "muntazam",
    title: "المنتظم في تاريخ الملوك والأمم",
    subtitle: "تاريخ الأمم والملوك والخلفاء والعلماء، سنة بسنة",
    author: "أبو الفرج عبد الرحمن بن الجوزي",
    edition: "نسخة المكتبة الشاملة رقم ١٢٤٠٦ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/muntazam-01.json" },
      { title: "الجزء 2", file: "books/muntazam-02.json" },
      { title: "الجزء 3", file: "books/muntazam-03.json" },
      { title: "الجزء 4", file: "books/muntazam-04.json" },
      { title: "الجزء 5", file: "books/muntazam-05.json" },
      { title: "الجزء 6", file: "books/muntazam-06.json" },
      { title: "الجزء 7", file: "books/muntazam-07.json" },
      { title: "الجزء 8", file: "books/muntazam-08.json" }
    ]
  },
  {
    key: "qurtubi",
    title: "الجامع لأحكام القرآن",
    subtitle: "تفسير القرطبي — تفسير جامع لأحكام القرآن وعلومه",
    author: "أبو عبد الله محمد بن أحمد القرطبي",
    edition: "نسخة المكتبة الشاملة رقم ٢٠٨٥٥ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/qurtubi-01.json" },
      { title: "الجزء 2", file: "books/qurtubi-02.json" },
      { title: "الجزء 3", file: "books/qurtubi-03.json" },
      { title: "الجزء 4", file: "books/qurtubi-04.json" },
      { title: "الجزء 5", file: "books/qurtubi-05.json" },
      { title: "الجزء 6", file: "books/qurtubi-06.json" },
      { title: "الجزء 7", file: "books/qurtubi-07.json" },
      { title: "الجزء 8", file: "books/qurtubi-08.json" },
      { title: "الجزء 9", file: "books/qurtubi-09.json" },
      { title: "الجزء 10", file: "books/qurtubi-10.json" },
      { title: "الجزء 11", file: "books/qurtubi-11.json" },
      { title: "الجزء 12", file: "books/qurtubi-12.json" }
    ]
  },
  {
    key: "ibnsalah",
    title: "مقدمة ابن الصلاح",
    subtitle: "علوم الحديث ومصطلحه — أصل علوم الحديث وأحكام الرواية",
    author: "أبو عمرو عثمان بن عبد الرحمن ابن الصلاح",
    edition: "نسخة المكتبة الشاملة رقم ٢٣٧٩٩ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الكتاب كامل", file: "books/ibnsalah-01.json" }
    ]
  },
  {
    key: "nawawi-muslim",
    title: "المنهاج شرح صحيح مسلم",
    subtitle: "شرح الإمام النووي على صحيح مسلم — كتابا بكتاب",
    author: "الإمام يحيى بن شرف النووي",
    edition: "نسخة المكتبة الشاملة رقم ١٧١١ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/nawawi-muslim-01.json" },
      { title: "الجزء 2", file: "books/nawawi-muslim-02.json" },
      { title: "الجزء 3", file: "books/nawawi-muslim-03.json" },
      { title: "الجزء 4", file: "books/nawawi-muslim-04.json" },
      { title: "الجزء 5", file: "books/nawawi-muslim-05.json" }
    ]
  },
  {
    key: "dawa",
    title: "الداء والدواء (الجواب الكافي)",
    subtitle: "أمراض القلوب وأدويتها من الكتاب والسنة",
    author: "شمس الدين ابن قيم الجوزية",
    edition: "نسخة المكتبة الشاملة رقم ٩٨٠٩٣ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الكتاب كامل", file: "books/dawa-01.json" }
    ]
  },
  {
    key: "iclam",
    title: "إعلام الموقعين عن رب العالمين",
    subtitle: "أصول الفتوى وأحكام الشريعة ومقاصدها",
    author: "شمس الدين ابن قيم الجوزية",
    edition: "نسخة المكتبة الشاملة رقم ١١٤٩٦ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/iclam-01.json" },
      { title: "الجزء 2", file: "books/iclam-02.json" },
      { title: "الجزء 3", file: "books/iclam-03.json" }
    ]
  },
  {
    key: "muwafaqat",
    title: "الموافقات في أصول الشريعة",
    subtitle: "أصول الفقه ومقاصد الشريعة",
    author: "أبو إسحاق الشاطبي",
    edition: "نسخة المكتبة الشاملة رقم ١١٤٣٥ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/muwafaqat-01.json" },
      { title: "الجزء 2", file: "books/muwafaqat-02.json" },
      { title: "الجزء 3", file: "books/muwafaqat-03.json" }
    ]
  },
  {
    key: "tadhkira",
    title: "تذكرة الحفاظ",
    subtitle: "طبقات الحفاظ وأخبارهم — من الصحابة إلى القرن الثامن",
    author: "شمس الدين الذهبي",
    edition: "نسخة المكتبة الشاملة رقم ١٥٨٣ — نص المكتبة الشاملة عبر مشروع OpenITI",
    parts: [
      { title: "الجزء 1", file: "books/tadhkira-01.json" },
      { title: "الجزء 2", file: "books/tadhkira-02.json" }
    ]
  },
  {
    key: "nuniya",
    file: "books/nuniya.json",
    title: "القصيدة النونية",
    subtitle: "الكافية الشافية في الانتصار للفرقة الناجية — نظم ابن قيم الجوزية في العقيدة",
    author: "ابن القيم"
  },
  {
    key: "qahtani",
    file: "books/qahtani.json",
    title: "نونية القحطاني",
    subtitle: "قصيدة في العقيدة والتوحيد والرد على أهل البدع — ٦٨٣ بيتًا",
    author: "أبو محمد القحطاني"
  },
  {
    key: "lumca",
    file: "books/lumca.json",
    title: "لمعة الاعتقاد",
    subtitle: "متن في اعتقاد أهل السنة والجماعة — ابن قدامة المقدسي",
    author: "ابن قدامة المقدسي"
  },
  {
    key: "fawaid",
    file: "books/fawaid.json",
    title: "الفوائد",
    subtitle: "فوائد ولطائف في التفسير والحديث والأصول والسلوك — ابن القيم",
    author: "ابن القيم"
  },
  {
    key: "badai",
    file: "books/badai.json",
    title: "بدائع الفوائد",
    subtitle: "فوائد واستنباطات علمية ونكات تفسيرية ولغوية — ابن القيم",
    author: "ابن القيم"
  },
  {
    key: "tabuk",
    file: "books/tabuk.json",
    title: "الرسالة التبوكية",
    subtitle: "في الحث على الجهاد ومقاصد الشريعة — ابن القيم",
    author: "ابن القيم"
  },
  {
    key: "fawaidh",
    file: "books/fawaidh.json",
    title: "الفوائد الحديثية",
    subtitle: "فوائد ومسائل حديثية — ابن القيم",
    author: "ابن القيم"
  },
  {
    key: "cubudiyya",
    file: "books/cubudiyya.json",
    title: "العبودية",
    subtitle: "في حقيقة العبودية ومراتبها — شيخ الإسلام ابن تيمية",
    author: "ابن تيمية"
  },
  {
    key: "iqtida",
    file: "books/iqtida.json",
    title: "اقتضاء الصراط المستقيم",
    subtitle: "في مخالفة أصحاب الجحيم والنهي عن التشبه — شيخ الإسلام ابن تيمية",
    author: "ابن تيمية"
  },
  {
    key: "minhaj",
    file: "books/minhaj.json",
    title: "منهاج السنة النبوية",
    subtitle: "في الرد على الرافضة والقدرية والجهمية وتقرير مذهب أهل السنة — ابن تيمية",
    author: "شيخ الإسلام ابن تيمية"
  },
  {
    key: "wasitiyya",
    file: "books/wasitiyya.json",
    title: "العقيدة الواسطية",
    subtitle: "متن في أصول الاعتقاد وصفات الله — شيخ الإسلام ابن تيمية",
    author: "شيخ الإسلام ابن تيمية"
  },
  {
    key: "tahawiyya",
    file: "books/tahawiyya.json",
    title: "شرح العقيدة الطحاوية",
    subtitle: "متن الطحاوية في اعتقاد أهل السنة مع شرحه لابن أبي العز الحنفي",
    author: "ابن أبي العز الحنفي"
  },
  {
    key: "lataif",
    file: "books/lataif.json",
    title: "لطائف المعارف",
    subtitle: "فيما لمواسم العام من الوظائف والفضائل والأحكام — ابن رجب الحنبلي",
    author: "ابن رجب الحنبلي"
  },
  {
    key: "ikhtiyar",
    file: "books/ikhtiyar.json",
    title: "اختيار الأولى في شرح حديث اختصام الملأ الأعلى",
    subtitle: "شرح حديث اختصام الملأ الأعلى — ابن رجب الحنبلي",
    author: "ابن رجب الحنبلي"
  },
  {
    key: "takhwif",
    file: "books/takhwif.json",
    title: "التخويف من النار",
    subtitle: "في أحوال النار وأهلها وما ورد في التحذير منها — ابن رجب الحنبلي",
    author: "ابن رجب الحنبلي"
  },
  {
    key: "kashf",
    file: "books/kashf.json",
    title: "كشف الكربة في وصف حال أهل الغربة",
    subtitle: "في وصف حال أهل الغربة والتمسك بالسنة — ابن رجب الحنبلي",
    author: "ابن رجب الحنبلي"
  },
  {
    key: "riyad",
    file: "books/riyad.json",
    title: "رياض الصالحين",
    subtitle: "أبواب في الترغيب والترهيب وتهذيب النفوس",
    author: "الإمام النووي"
  },
  {
    key: "said",
    file: "books/said-al-khatir.json",
    title: "صيد الخاطر",
    subtitle: "خواطر ابن الجوزي في السلوك والزهد وإصلاح النفس",
    author: "ابن الجوزي"
  },
  {
    key: "wabil",
    file: "books/wabil.json",
    title: "الوابل الصيب من الكلم الطيب",
    subtitle: "في فضل الذكر والدعاء وأثر الأذكار في القلب",
    author: "ابن القيم"
  },
  {
    key: "madarij",
    title: "مدارج السالكين",
    subtitle: "منازل السائرين بين إياك نعبد وإياك نستعين — أربعة أجزاء",
    author: "ابن القيم",
    parts: [
      { title: "الجزء الأول", file: "books/madarij-1.json" },
      { title: "الجزء الثاني", file: "books/madarij-2.json" },
      { title: "الجزء الثالث", file: "books/madarij-3.json" },
      { title: "الجزء الرابع", file: "books/madarij-4.json" }
    ]
  },
  {
    key: "majmu",
    edition: "تحقيق عبد الرحمن بن محمد بن قاسم — مجمع الملك فهد لطباعة المصحف الشريف، المدينة النبوية، ١٤١٦هـ/١٩٩٥م",
    title: "مجموع الفتاوى",
    subtitle: "فتاوى ورسائل ومسائل شيخ الإسلام ابن تيمية — خمسة وثلاثون مجلدا",
    author: "شيخ الإسلام ابن تيمية",
    parts: [
      { title: "الجزء ١", file: "books/majmu-01.json" },
      { title: "الجزء ٢", file: "books/majmu-02.json" },
      { title: "الجزء ٣", file: "books/majmu-03.json" },
      { title: "الجزء ٤", file: "books/majmu-04.json" },
      { title: "الجزء ٥", file: "books/majmu-05.json" },
      { title: "الجزء ٦", file: "books/majmu-06.json" },
      { title: "الجزء ٧", file: "books/majmu-07.json" },
      { title: "الجزء ٨", file: "books/majmu-08.json" },
      { title: "الجزء ٩", file: "books/majmu-09.json" },
      { title: "الجزء ١٠", file: "books/majmu-10.json" },
      { title: "الجزء ١١", file: "books/majmu-11.json" },
      { title: "الجزء ١٢", file: "books/majmu-12.json" },
      { title: "الجزء ١٣", file: "books/majmu-13.json" },
      { title: "الجزء ١٤", file: "books/majmu-14.json" },
      { title: "الجزء ١٥", file: "books/majmu-15.json" },
      { title: "الجزء ١٦", file: "books/majmu-16.json" },
      { title: "الجزء ١٧", file: "books/majmu-17.json" },
      { title: "الجزء ١٨", file: "books/majmu-18.json" },
      { title: "الجزء ١٩", file: "books/majmu-19.json" },
      { title: "الجزء ٢٠", file: "books/majmu-20.json" },
      { title: "الجزء ٢١", file: "books/majmu-21.json" },
      { title: "الجزء ٢٢", file: "books/majmu-22.json" },
      { title: "الجزء ٢٣", file: "books/majmu-23.json" },
      { title: "الجزء ٢٤", file: "books/majmu-24.json" },
      { title: "الجزء ٢٥", file: "books/majmu-25.json" },
      { title: "الجزء ٢٦", file: "books/majmu-26.json" },
      { title: "الجزء ٢٧", file: "books/majmu-27.json" },
      { title: "الجزء ٢٨", file: "books/majmu-28.json" },
      { title: "الجزء ٢٩", file: "books/majmu-29.json" },
      { title: "الجزء ٣٠", file: "books/majmu-30.json" },
      { title: "الجزء ٣١", file: "books/majmu-31.json" },
      { title: "الجزء ٣٢", file: "books/majmu-32.json" },
      { title: "الجزء ٣٣", file: "books/majmu-33.json" },
      { title: "الجزء ٣٤", file: "books/majmu-34.json" },
      { title: "الجزء ٣٥", file: "books/majmu-35.json" }
    ]
  },
  {
    key: "zad",
    edition: "مؤسسة الرسالة، بيروت — مكتبة المنار الإسلامية، الكويت، الطبعة ٢٧، ١٤١٥هـ/١٩٩٤م",
    title: "زاد المعاد في هدي خير العباد",
    subtitle: "في هدي النبي ﷺ وسيرته وأحكامه — خمسة أجزاء",
    author: "ابن القيم",
    parts: [
      { title: "الجزء ١", file: "books/zad-01.json" },
      { title: "الجزء ٢", file: "books/zad-02.json" },
      { title: "الجزء ٣", file: "books/zad-03.json" },
      { title: "الجزء ٤", file: "books/zad-04.json" },
      { title: "الجزء ٥", file: "books/zad-05.json" }
    ]
  },
  {
    key: "ighatha",
    edition: "تحقيق محمد حامد الفقي — مكتبة المعارف، الرياض",
    title: "إغاثة اللهفان من مصايد الشيطان",
    subtitle: "في مكايد الشيطان وأمراض القلوب وعلاجها — مجلدان",
    author: "ابن القيم",
    parts: [
      { title: "الجزء ١", file: "books/ighatha-01.json" },
      { title: "الجزء ٢", file: "books/ighatha-02.json" }
    ]
  },
  {
    key: "sawaiq",
    edition: "تحقيق علي بن محمد الدخيل الله — دار العاصمة، الرياض، الطبعة الأولى ١٤٠٨هـ",
    title: "الصواعق المرسلة في الرد على الجهمية والمعطلة",
    subtitle: "في تقرير دلالة القرآن على الصفات والرد على المعطلة — أربعة أجزاء",
    author: "ابن القيم",
    parts: [
      { title: "الجزء ١", file: "books/sawaiq-01.json" },
      { title: "الجزء ٢", file: "books/sawaiq-02.json" },
      { title: "الجزء ٣", file: "books/sawaiq-03.json" },
      { title: "الجزء ٤", file: "books/sawaiq-04.json" }
    ]
  },
  {
    key: "radd",
    edition: "تحقيق صبري بن سلامة شاهين — دار الثبات، الرياض، الطبعة الأولى ١٤٢٤هـ",
    file: "books/radd.json",
    title: "الرد على الجهمية والزنادقة",
    subtitle: "من كلام الإمام أحمد في الرد على الجهمية — جزء واحد",
    author: "الإمام أحمد بن حنبل"
  },
  {
    key: "siyar",
    title: "سير أعلام النبلاء",
    subtitle: "تراجم الأعلام والحفاظ — الذهبي",
    author: "الذهبي",
    parts: [ { title: "الجزء الأول", file: "books/siyar-01.json" }, { title: "الجزء الثاني", file: "books/siyar-02.json" }, { title: "الجزء الثالث", file: "books/siyar-03.json" }, { title: "الجزء الرابع", file: "books/siyar-04.json" }, { title: "الجزء الخامس", file: "books/siyar-05.json" }, { title: "الجزء السادس", file: "books/siyar-06.json" }, { title: "الجزء السابع", file: "books/siyar-07.json" }, { title: "الجزء الثامن", file: "books/siyar-08.json" }, { title: "الجزء التاسع", file: "books/siyar-09.json" }, { title: "الجزء العاشر", file: "books/siyar-10.json" }, { title: "الجزء الحادي عشر", file: "books/siyar-11.json" }, { title: "الجزء الثاني عشر", file: "books/siyar-12.json" }, { title: "الجزء الثالث عشر", file: "books/siyar-13.json" }, { title: "الجزء الرابع عشر", file: "books/siyar-14.json" } ]
  },
  {
    key: "kamil",
    title: "الكامل في التاريخ",
    subtitle: "تاريخ الأمم من بدء الخلق — ابن الأثير",
    author: "ابن الأثير",
    parts: [ { title: "الجزء الأول", file: "books/kamil-01.json" }, { title: "الجزء الثاني", file: "books/kamil-02.json" }, { title: "الجزء الثالث", file: "books/kamil-03.json" }, { title: "الجزء الرابع", file: "books/kamil-04.json" }, { title: "الجزء الخامس", file: "books/kamil-05.json" }, { title: "الجزء السادس", file: "books/kamil-06.json" }, { title: "الجزء السابع", file: "books/kamil-07.json" }, { title: "الجزء الثامن", file: "books/kamil-08.json" }, { title: "الجزء التاسع", file: "books/kamil-09.json" }, { title: "الجزء العاشر", file: "books/kamil-10.json" }, { title: "الجزء الحادي عشر", file: "books/kamil-11.json" } ]
  },
  {
    key: "zadmasir",
    title: "زاد المسير في علم التفسير",
    subtitle: "تفسير القرآن الكريم — ابن الجوزي",
    author: "ابن الجوزي",
    parts: [ { title: "الجزء الأول", file: "books/zadmasir-01.json" }, { title: "الجزء الثاني", file: "books/zadmasir-02.json" }, { title: "الجزء الثالث", file: "books/zadmasir-03.json" }, { title: "الجزء الرابع", file: "books/zadmasir-04.json" }, { title: "الجزء الخامس", file: "books/zadmasir-05.json" }, { title: "الجزء السادس", file: "books/zadmasir-06.json" } ]
  },
  {
    key: "sifatsafwa",
    title: "صفة الصفوة",
    subtitle: "تراجم الزهاد والعباد — ابن الجوزي",
    author: "ابن الجوزي",
    parts: [ { title: "الجزء الأول", file: "books/sifatsafwa-01.json" }, { title: "الجزء الثاني", file: "books/sifatsafwa-02.json" }, { title: "الجزء الثالث", file: "books/sifatsafwa-03.json" } ]
  },
  {
    key: "hilya",
    title: "حلية الأولياء وطبقات الأصفياء",
    subtitle: "تراجم الأولياء والزهاد — أبو نعيم",
    author: "أبو نعيم الأصبهاني",
    parts: [ { title: "الجزء الأول", file: "books/hilya-01.json" }, { title: "الجزء الثاني", file: "books/hilya-02.json" }, { title: "الجزء الثالث", file: "books/hilya-03.json" }, { title: "الجزء الرابع", file: "books/hilya-04.json" }, { title: "الجزء الخامس", file: "books/hilya-05.json" }, { title: "الجزء السادس", file: "books/hilya-06.json" }, { title: "الجزء السابع", file: "books/hilya-07.json" }, { title: "الجزء الثامن", file: "books/hilya-08.json" }, { title: "الجزء التاسع", file: "books/hilya-09.json" } ]
  },
  {
    key: "adabdunya",
    title: "أدب الدنيا والدين",
    subtitle: "آداب النفس والمجتمع — الماوردي",
    author: "الماوردي",
    parts: [ { title: "الجزء الأول", file: "books/adabdunya-01.json" } ]
  },
  {
    key: "zuhd",
    title: "الزهد",
    subtitle: "الزهد والرقائق — عبد الله بن المبارك",
    author: "عبد الله بن المبارك",
    parts: [ { title: "الجزء الأول", file: "books/zuhd-01.json" }, { title: "الجزء الثاني", file: "books/zuhd-02.json" } ]
  },
  {
    key: "kabair",
    title: "الكبائر",
    subtitle: "التحذير من كبائر الذنوب — الذهبي",
    author: "الذهبي",
    parts: [ { title: "الجزء الأول", file: "books/kabair-01.json" } ]
  },
  {
    key: "ictisam",
    title: "الاعتصام",
    subtitle: "الاعتصام بالكتاب والسنة وذم البدع — الشاطبي",
    author: "الشاطبي",
    parts: [ { title: "الجزء الأول", file: "books/ictisam-01.json" }, { title: "الجزء الثاني", file: "books/ictisam-02.json" } ]
  },
  {
    key: "minhajqasidin",
    title: "مختصر منهاج القاصدين",
    subtitle: "تهذيب منهاج القاصدين في السلوك — ابن قدامة",
    author: "ابن قدامة المقدسي",
    parts: [ { title: "الجزء الأول", file: "books/minhajqasidin-01.json" } ]
  }
];

// بيانات مصدر النصوص (المصدر والطبعة اللي في الملف نفسه)
const BOOK_CREDIT = {
  source: "نسخة «المكتبة الشاملة» عبر مشروع OpenITI",
  note: "النص اتحوّل لملفات JSON واتقسّم لفصول وأجزاء، وكلام العلماء نفسه زي ما هو من غير تعديل.",
  licenseNote: "الترخيص بيتأكد لكل ملف على حدة قبل أي استخدام تجاري — مش بننسب ترخيص إصدار معيّن لكل الكتب.",
  recordUrl: "https://github.com/eljokera2006-jpg/jawaher-rasael/blob/main/SOURCES.md"
};

function creditBlock(meta, extra) {
  const box = document.createElement("div");
  box.className = "book-credit";

  const lines = [];
  if (meta && meta.edition) lines.push("النسخة المطبوعة: " + meta.edition);
  if (extra) lines.push(extra);
  lines.push(BOOK_CREDIT.note);

  const second = document.createElement("p");
  second.className = "book-credit-note";
  second.textContent = lines.join(" · ");
  box.appendChild(second);

  const third = document.createElement("p");
  third.className = "book-credit-note";
  third.append(document.createTextNode(BOOK_CREDIT.licenseNote + " "));

  const link = document.createElement("a");
  link.href = BOOK_CREDIT.recordUrl;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "سجل المصادر والطبعات";
  third.appendChild(link);

  box.appendChild(third);

  return box;
}

const bookCache = {};
const bookLoading = {};
let currentBookKey = null;
let currentBookChapter = 0;
let currentBookPart = 0;
let readerMode = "knowledge";

function bookMeta(key) {
  return LIBRARY_BOOKS.find(book => book.key === key);
}

function bookPartCount(meta) {
  return meta && meta.parts ? meta.parts.length : 1;
}

function bookPartTitle(meta, part) {
  return meta && meta.parts && meta.parts[part] ? meta.parts[part].title : "";
}

function bookCacheKey(key, part) {
  const meta = bookMeta(key);
  return meta && meta.parts ? key + ":" + part : key;
}

function savedLastBook() {
  try {
    const raw = localStorage.getItem("temon_book_last");
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.key || !bookMeta(data.key)) return null;
    return data;
  } catch (error) {
    return null;
  }
}

function saveLastBook(key, part, chapter) {
  try {
    localStorage.setItem("temon_book_last", JSON.stringify({ key, part, chapter, at: Date.now() }));
  } catch (error) {
    // التخزين مش متاح — مش مشكلة
  }
}

function renderLibrary() {
  const grid = el("libraryGrid");
  if (!grid) return;

  grid.replaceChildren();

  const last = savedLastBook();
  if (last) {
    const meta = bookMeta(last.key);
    const bar = document.createElement("div");
    bar.className = "continue-reading";
    const resume = document.createElement("button");
    resume.type = "button";
    resume.className = "action-btn";
    const partTitle = bookPartTitle(meta, last.part || 0);
    resume.textContent = "كمّل القراءة: " + meta.title + (partTitle ? " — " + partTitle : "");
    resume.addEventListener("click", () => openBook(last.key, last.chapter ?? 0, last.part ?? 0));
    bar.appendChild(resume);
    grid.appendChild(bar);
  }

  LIBRARY_BOOKS.filter(book => !book.hidden).forEach(book => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "book-card";

    const title = document.createElement("h3");
    title.textContent = book.title;

    const subtitle = document.createElement("p");
    subtitle.textContent = book.subtitle;

    const meta = document.createElement("span");
    meta.className = "book-meta";
    meta.textContent = book.author;

    card.append(title, subtitle, meta);
    card.addEventListener("click", () => openBook(book.key));
    grid.appendChild(card);
  });
}

function loadBook(key, part) {
  const meta = bookMeta(key);
  if (!meta) return Promise.resolve(null);

  const index = Math.max(0, Math.min(part || 0, bookPartCount(meta) - 1));
  const cacheKey = bookCacheKey(key, index);
  const file = meta.parts ? meta.parts[index].file : meta.file;

  if (bookCache[cacheKey]) return Promise.resolve(bookCache[cacheKey]);
  if (bookLoading[cacheKey]) return bookLoading[cacheKey];

  bookLoading[cacheKey] = fetch(file)
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(data => {
      bookCache[cacheKey] = data;
      return data;
    })
    .catch(error => {
      console.warn("تعذر تحميل الكتاب:", meta.title, error);
      bookLoading[cacheKey] = null;
      return null;
    });

  return bookLoading[cacheKey];
}

function renderBookParts(key, active) {
  const box = el("readerIndexParts");
  const meta = bookMeta(key);

  if (!box) return;

  if (!meta || !meta.parts || meta.parts.length < 2) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }

  box.hidden = false;
  box.replaceChildren();

  meta.parts.forEach((part, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reader-part-btn" + (index === active ? " active" : "");
    button.textContent = part.title;

    button.addEventListener("click", () => {
      if (index === currentBookPart && bookCache[bookCacheKey(key, index)]) {
        el("readerIndex")?.classList.remove("open");
        return;
      }
      openBook(key, undefined, index);
      el("readerIndex")?.classList.remove("open");
    });

    box.appendChild(button);
  });
}

function showReaderIndex(show) {
  const panel = el("readerIndex");
  const toggle = el("readerIndexBtn");

  if (panel) {
    panel.hidden = !show;
    if (!show) panel.classList.remove("open");
  }

  if (toggle) toggle.hidden = !show;
}

function renderBookIndex(key, part) {
  const index = part || 0;
  const data = bookCache[bookCacheKey(key, index)];
  const list = el("readerIndexList");
  const title = el("readerIndexTitle");
  const meta = bookMeta(key);

  if (!data || !list) return;

  if (title && meta) {
    const partTitle = bookPartTitle(meta, index);
    title.textContent = partTitle ? meta.title + " — " + partTitle : meta.title;
  }

  list.replaceChildren();

  (data.sections || []).forEach((section, index) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "reader-index-item";
    item.textContent = section.heading || "فصل " + (index + 1);

    item.addEventListener("click", () => {
      openBookChapter(key, index);
      el("readerIndex")?.classList.remove("open");
    });

    list.appendChild(item);
  });
}

function savedBookChapter(key, part) {
  try {
    const suffix = bookMeta(key) && bookMeta(key).parts ? "_" + (part || 0) : "";
    const value = localStorage.getItem("temon_book_chapter_" + key + suffix);
    return value === null ? null : Number(value);
  } catch (error) {
    return null;
  }
}

function savedBookPart(key) {
  try {
    const value = localStorage.getItem("temon_book_part_" + key);
    return value === null ? null : Number(value);
  } catch (error) {
    return null;
  }
}

async function openBook(key, chapterIndex, partIndex) {
  const meta = bookMeta(key);
  if (!meta) return;

  const body = el("readerBody");
  const list = el("readerIndexList");
  const title = el("readerIndexTitle");

  const partCount = bookPartCount(meta);
  const part = Math.max(0, Math.min(partIndex ?? savedBookPart(key) ?? 0, partCount - 1));

  currentBookKey = key;
  currentBookPart = part;
  readerMode = "book";

  const partTitle = bookPartTitle(meta, part);
  if (title) title.textContent = partTitle ? meta.title + " — " + partTitle : meta.title;
  if (list) list.replaceChildren(knowledgeElement("p", "small", "جارٍ تحميل الفهرس..."));
  if (body) {
    body.replaceChildren(
      knowledgeElement("p", "knowledge-intro", "جارٍ تحميل " + meta.title + (partTitle ? " — " + partTitle : "") + "...")
    );
  }

  const backButton = el("readerClose");
  if (backButton) backButton.textContent = "← رجوع للمكتبة";

  showReaderIndex(true);
  renderBookParts(key, part);
  showReaderSearch(true);
  openReader();

  const data = await loadBook(key, part);

  if (!data) {
    if (body) {
      body.replaceChildren(
        knowledgeElement("p", "knowledge-intro", "تعذر تحميل الكتاب. جرّب تاني بعد شوية.")
      );
    }
    if (list) list.replaceChildren();
    return;
  }

  renderBookIndex(key, part);

  const sections = data.sections || [];
  const start = chapterIndex === "last"
    ? Math.max(0, sections.length - 1)
    : (chapterIndex ?? savedBookChapter(key, part) ?? 0);

  openBookChapter(key, start, part);
}

// شرح النونية: المكان جاهز، والملف فاضي لحد ما يبقى فيه مصدر نصي مسموح.
// شكل البيانات: { "verses": { "<رقم الفصل>:<رقم البيت>": "نص الشرح" } }
let nuniyaSharhMap = null;
let nuniyaSharhLoading = null;

function ensureNuniyaSharh() {
  if (nuniyaSharhMap) return Promise.resolve(nuniyaSharhMap);
  if (nuniyaSharhLoading) return nuniyaSharhLoading;

  nuniyaSharhLoading = fetchJSON("books/nuniya-sharh.json")
    .then(data => {
      nuniyaSharhMap = (data && data.verses) || {};
      return nuniyaSharhMap;
    })
    .catch(() => {
      nuniyaSharhMap = {};
      return nuniyaSharhMap;
    });

  return nuniyaSharhLoading;
}

function openBookChapter(key, index, part) {
  const meta = bookMeta(key);
  if (!meta) return;

  const currentPart = Math.max(0, Math.min(part ?? currentBookPart ?? 0, bookPartCount(meta) - 1));
  const data = bookCache[bookCacheKey(key, currentPart)];

  if (!data) return;

  const sections = data.sections || [];
  if (!sections.length) return;

  const safeIndex = Math.max(0, Math.min(index, sections.length - 1));
  const section = sections[safeIndex];
  const body = el("readerBody");

  if (!section || !body) return;

  currentBookKey = key;
  currentBookChapter = safeIndex;
  currentBookPart = currentPart;
  readerMode = "book";

  if (key === "nuniya") {
    ensureNuniyaSharh().then(map => {
      if (!map || !Object.keys(map).length) return;
      if (currentBookKey === "nuniya" && currentBookChapter === safeIndex && currentBookPart === currentPart) {
        openBookChapter("nuniya", safeIndex, currentPart);
      }
    });
  }

  const inner = knowledgeElement("div", "reader-inner");
  inner.appendChild(knowledgeElement("h2", "book-chapter-head", section.heading || meta.title));

  // بلوك المصدر اتشال من جوه الكتاب (أحمد عايزه يختفي) — السجل موجود في آخر تبويب المكتبة وفي SOURCES.md

  const favBar = knowledgeElement("div", "book-fav-bar");
  const favBtn = knowledgeElement("button", "action-btn book-fav", "☆");
  favBtn.type = "button";
  favBtn.title = "حفظ الفصل في المفضلة";
  const favId = key + ":" + currentPart + ":" + safeIndex;
  const syncFav = () => {
    const on = favoriteHas("book", favId);
    favBtn.textContent = on ? "★" : "☆";
    favBtn.classList.toggle("is-on", on);
    favBtn.title = on ? "إزالة من المفضلة" : "حفظ الفصل في المفضلة";
  };
  favBtn.addEventListener("click", () => {
    favoriteToggle({
      type: "book",
      id: favId,
      key,
      part: currentPart,
      index: safeIndex,
      title: section.heading || meta.title,
      sub: meta.title
    });
    syncFav();
  });
  syncFav();
  favBar.append(favBtn, knowledgeElement("span", "book-fav-hint", "احفظ الفصل"));
  inner.appendChild(favBar);

  (section.paragraphs || []).forEach((paragraph, paragraphIndex) => {
    const isPoetry = (key === "nuniya" || key === "qahtani") && /^\s*\d+[\.\-\)]/.test(paragraph);
    const node = knowledgeElement("p", isPoetry ? "knowledge-paragraph book-poetry" : "knowledge-paragraph", paragraph);
    // رقم الصفحة بيجي من نسخة الشاملة نفسها (PageVxxPyyy) — مش رقم مزوّر
    node.dataset.bookTitle = meta.title || "";
    node.dataset.bookAuthor = meta.author || "";
    node.dataset.bookPage = (section.pages && section.pages[paragraphIndex]) || "";
    inner.appendChild(node);

    // شرح تحت البيت (بيظهر بس لما يكون فيه نص في books/nuniya-sharh.json)
    if (key === "nuniya" && nuniyaSharhMap) {
      const sharhText = nuniyaSharhMap[safeIndex + ":" + paragraphIndex];
      if (sharhText) {
        inner.appendChild(knowledgeElement("p", "knowledge-paragraph verse-sharh", sharhText));
      }
    }
  });

  body.replaceChildren(inner);
  body.scrollTop = 0;

  const previous = el("readerPrev");
  const next = el("readerNext");

  const partCount = bookPartCount(meta);
  const hasPrevPart = currentPart > 0;
  const hasNextPart = currentPart < partCount - 1;

  if (previous) {
    previous.hidden = safeIndex <= 0 && !hasPrevPart;
    previous.textContent = safeIndex <= 0 && hasPrevPart ? "← الجزء السابق" : "الفصل السابق";
  }

  if (next) {
    next.hidden = safeIndex >= sections.length - 1 && !hasNextPart;
    next.textContent = safeIndex >= sections.length - 1 && hasNextPart ? "الجزء التالي →" : "الفصل التالي";
  }

  const items = document.querySelectorAll(".reader-index-item");
  items.forEach((item, itemIndex) => item.classList.toggle("active", itemIndex === safeIndex));

  const active = items[safeIndex];
  if (active) active.scrollIntoView({ block: "nearest" });

  try {
    localStorage.setItem("temon_book_chapter_" + key + (partCount > 1 ? "_" + currentPart : ""), String(safeIndex));
    if (partCount > 1) localStorage.setItem("temon_book_part_" + key, String(currentPart));
  } catch (error) {
    // مش مشكلة لو المتصفح رافض التخزين
  }
  saveLastBook(key, currentPart, safeIndex);
}

// التنقل بين فصول الكتاب من أزرار اللوحة
document.querySelector(".reader-nav")?.addEventListener("click", event => {
  if (readerMode !== "book") return;

  const button = event.target.closest("button");
  if (!button || (button.id !== "readerPrev" && button.id !== "readerNext")) return;

  event.preventDefault();
  event.stopPropagation();

  const delta = button.id === "readerNext" ? 1 : -1;
  const meta = bookMeta(currentBookKey);
  const data = bookCache[bookCacheKey(currentBookKey, currentBookPart)];
  if (!meta || !data) return;

  const sections = data.sections || [];
  const target = currentBookChapter + delta;

  if (target >= 0 && target < sections.length) {
    openBookChapter(currentBookKey, target, currentBookPart);
    return;
  }

  const nextPart = currentBookPart + delta;
  if (nextPart < 0 || nextPart >= bookPartCount(meta)) return;

  openBook(currentBookKey, delta > 0 ? 0 : "last", nextPart);
}, true);

el("readerIndexBtn")?.addEventListener("click", () => {
  el("readerIndex")?.classList.toggle("open");
});

// لما نفتح باب علمي أو حديث، فهرس الكتاب يختفي
const baseShowKnowledgeDetail = showKnowledgeDetail;
showKnowledgeDetail = function (tab, index) {
  readerMode = "knowledge";
  showReaderIndex(false);
  showReaderSearch(false);

  const backButton = el("readerClose");
  if (backButton) backButton.textContent = "← رجوع للأبواب";

  return baseShowKnowledgeDetail(tab, index);
};

const baseShowHadithInReader = showHadithInReader;
showHadithInReader = function (item) {
  readerMode = "hadith";
  showReaderIndex(false);
  showReaderSearch(false);

  const backButton = el("readerClose");
  if (backButton) backButton.textContent = "← رجوع للأبواب";

  return baseShowHadithInReader(item);
};

// ==========================================
// البحث جوه الكتاب: خانة بتظهر لما يتفتح أي كتاب
// ==========================================

let bookSearchAllParts = false;
let bookSearchToken = 0;
let bookSearchTimer = null;
const bookSearchIndexes = {};

function showReaderSearch(show) {
  const bar = el("readerSearch");
  if (!bar) return;

  bar.hidden = !show;

  if (!show) {
    hideBookSearchResults();
    const input = el("readerSearchInput");
    if (input) input.value = "";
  }
}

function hideBookSearchResults() {
  const box = el("readerSearchResults");
  const status = el("readerSearchStatus");

  if (box) {
    box.hidden = true;
    box.replaceChildren();
  }

  document.querySelector(".reader-sheet")?.classList.remove("is-searching");

  if (status) {
    status.hidden = true;
    status.textContent = "";
  }
}

function setBookSearchStatus(text) {
  const status = el("readerSearchStatus");
  if (!status) return;

  status.hidden = !text;
  status.textContent = text || "";
}

function bookSearchNeedle(query) {
  return normalizeArabic(query || "").trim();
}

function bookSearchSnippet(text, needle) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";

  const { out, map } = normalizeWithMap(clean);
  const position = needle ? out.indexOf(needle) : -1;

  if (position < 0) {
    return clean.length > 170 ? clean.slice(0, 170).trim() + "…" : clean;
  }

  const raw = map[Math.min(position, map.length - 1)] || 0;
  const start = Math.max(0, raw - 70);
  const end = Math.min(clean.length, raw + 150);

  return (start > 0 ? "…" : "") + clean.slice(start, end).trim() + (end < clean.length ? "…" : "");
}

function bookSearchIndex(key, part) {
  const cacheKey = bookCacheKey(key, part);
  if (bookSearchIndexes[cacheKey]) return bookSearchIndexes[cacheKey];

  const data = bookCache[cacheKey];
  if (!data) return null;

  const list = (data.sections || []).map(section => ({
    heading: section.heading || "",
    headingNorm: normalizeArabic(section.heading || ""),
    paragraphs: section.paragraphs || [],
    textNorm: normalizeArabic((section.paragraphs || []).join(" ")),
    page: section.page || 0
  }));

  bookSearchIndexes[cacheKey] = list;
  return list;
}

function renderBookSearchHits(meta, hits, query, limit, stillSearching) {
  const box = el("readerSearchResults");
  if (!box) return;

  box.replaceChildren();

  if (!hits.length) {
    box.hidden = true;
    return;
  }

  document.querySelector(".reader-sheet")?.classList.add("is-searching");

  const head = document.createElement("div");
  head.className = "reader-search-head";
  head.textContent = (hits.length >= limit ? "أول " + limit + " نتيجة" : hits.length + " نتيجة") +
    (bookSearchAllParts ? " في الكتاب" : " في " + (bookPartTitle(meta, currentBookPart) || meta.title));
  box.appendChild(head);

  hits.forEach(hit => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "reader-search-item";

    const title = document.createElement("span");
    title.className = "rs-title";
    title.textContent = hit.heading || "صفحة " + arDigits(hit.page);

    const metaLine = document.createElement("span");
    metaLine.className = "rs-meta";
    const partTitle = bookPartTitle(meta, hit.part) || meta.title;
    metaLine.textContent = partTitle + (hit.page ? " — ص " + arDigits(hit.page) : "");

    const snippet = document.createElement("span");
    snippet.className = "rs-snippet";
    snippet.textContent = hit.snippet;

    item.append(title, metaLine, snippet);

    item.addEventListener("click", async () => {
      const input = el("readerSearchInput");
      const text = input ? input.value : "";
      hideBookSearchResults();
      await openBook(meta.key, hit.chapterIndex, hit.part);
      if (text.trim().length >= 2) highlightMatchIn(el("readerBody"), text);
    });

    box.appendChild(item);
  });

  if (stillSearching) {
    const note = document.createElement("div");
    note.className = "reader-search-head";
    note.textContent = "لسه بيدور…";
    box.appendChild(note);
  }

  box.hidden = false;
}

async function runBookSearch(query) {
  const meta = bookMeta(currentBookKey);
  if (!meta) return;

  const needle = bookSearchNeedle(query);
  const token = ++bookSearchToken;

  if (needle.length < 2) {
    hideBookSearchResults();
    setBookSearchStatus("اكتب حرفين على الأقل.");
    return;
  }

  const LIMIT = 60;
  const totalParts = bookPartCount(meta);
  const parts = bookSearchAllParts
    ? Array.from({ length: totalParts }, (unused, index) => index)
    : [currentBookPart];

  const hits = [];

  for (let step = 0; step < parts.length; step++) {
    if (token !== bookSearchToken) return;

    const part = parts[step];

    if (parts.length > 1) {
      setBookSearchStatus("بيدور في " + (bookPartTitle(meta, part) || "الجزء") + " — " + (step + 1) + " من " + parts.length + "…");
    }

    if (!bookCache[bookCacheKey(meta.key, part)]) {
      await loadBook(meta.key, part);
      if (token !== bookSearchToken) return;
    }

    const index = bookSearchIndex(meta.key, part);
    if (index) {
      for (let i = 0; i < index.length; i++) {
        const entry = index[i];
        if (!entry.headingNorm.includes(needle) && !entry.textNorm.includes(needle)) continue;

        let matched = null;
        for (const paragraph of entry.paragraphs) {
          if (normalizeArabic(paragraph).includes(needle)) {
            matched = paragraph;
            break;
          }
        }

        hits.push({
          part,
          chapterIndex: i,
          heading: entry.heading,
          page: entry.page,
          snippet: bookSearchSnippet(matched || entry.heading, needle)
        });

        if (hits.length >= LIMIT) break;
      }
    }

    if (hits.length >= LIMIT) break;
    renderBookSearchHits(meta, hits, query, LIMIT, step + 1 < parts.length);
  }

  if (token !== bookSearchToken) return;

  renderBookSearchHits(meta, hits, query, LIMIT, false);

  if (!hits.length) {
    setBookSearchStatus("مفيش نتائج لكلمة «" + query.trim() + "» في " + (bookSearchAllParts ? "الكتاب كله" : "الجزء الحالي") + ".");
  } else if (bookSearchAllParts) {
    setBookSearchStatus("");
  } else if (totalParts > 1) {
    setBookSearchStatus("البحث في الجزء الحالي بس. اضغط «كل الأجزاء» لو عايز تدور في الكتاب كله.");
  } else {
    setBookSearchStatus("");
  }
}

function setupReaderSearch() {
  const input = el("readerSearchInput");
  const scope = el("readerSearchScope");
  const close = el("readerSearchClose");

  if (!input) return;

  input.addEventListener("input", () => {
    clearTimeout(bookSearchTimer);
    bookSearchTimer = setTimeout(() => runBookSearch(input.value), 320);
  });

  scope?.addEventListener("click", () => {
    bookSearchAllParts = !bookSearchAllParts;
    scope.classList.toggle("is-on", bookSearchAllParts);
    scope.setAttribute("aria-pressed", String(bookSearchAllParts));
    scope.textContent = bookSearchAllParts ? "🔍 كل الأجزاء" : "كل الأجزاء";

    if (input.value.trim().length >= 2) runBookSearch(input.value);
  });

  close?.addEventListener("click", () => {
    hideBookSearchResults();
    input.value = "";
    input.blur();
  });

  document.addEventListener("keydown", event => {
    const bar = el("readerSearch");
    if (event.key === "Escape" && bar && !bar.hidden) hideBookSearchResults();
  });

  el("readerClose")?.addEventListener("click", () => {
    showReaderSearch(false);
  });
}

setupReaderSearch();

// المكتبة تبقى قسم من أقسام الموقع
if (!SITE_SECTIONS.includes("librarySection")) SITE_SECTIONS.push("librarySection");

// البحث الشامل يشمل الكتب
const baseCollectLiveSearchDocs = collectLiveSearchDocs;
collectLiveSearchDocs = function () {
  return baseCollectLiveSearchDocs().concat(collectLibrarySearchDocs());
};

function collectLibrarySearchDocs() {
  const docs = [];

  LIBRARY_BOOKS.forEach(meta => {
    docs.push({
      kind: "book",
      key: meta.key,
      label: "المكتبة",
      title: meta.title,
      raw: meta.title + " — " + meta.subtitle + " — " + meta.author,
      norm: normalizeArabic(meta.title + " " + meta.subtitle + " " + meta.author),
      titleNorm: normalizeArabic(meta.title)
    });

    const partCount = bookPartCount(meta);

    for (let part = 0; part < partCount; part++) {
      const data = bookCache[bookCacheKey(meta.key, part)];
      if (!data) continue;

      const partTitle = bookPartTitle(meta, part);
      const label = partTitle ? meta.title + " — " + partTitle : meta.title;

      (data.sections || []).forEach((section, index) => {
        const raw = [section.heading, ...(section.paragraphs || [])].join(" ");
        docs.push({
          kind: "book-section",
          key: meta.key,
          part,
          chapterIndex: index,
          label,
          title: section.heading || "فصل " + (index + 1),
          raw,
          norm: normalizeArabic(raw),
          titleNorm: normalizeArabic(section.heading || "")
        });
      });
    }
  });

  return docs;
}

const baseOpenSearchResult = openSearchResult;
openSearchResult = async function (doc, query) {
  if (doc.kind === "book") {
    hideSearchResults();
    showSiteSection("librarySection");
    openBook(doc.key, 0);
    return;
  }

  if (doc.kind === "book-section") {
    hideSearchResults();
    showSiteSection("librarySection");
    await openBook(doc.key, doc.chapterIndex, doc.part ?? 0);
    highlightMatchIn(el("readerBody"), query);
    return;
  }

  return baseOpenSearchResult(doc, query);
};

renderLibrary();


// ==========================================
// 21) تنبيه وقت الصلاة (داخل الموقع + إشعار المتصفح)
// ==========================================

const PRAYER_NOTIFY_KEY = "temon_prayer_notify_v1";

function notifySupported() {
  return "Notification" in window;
}

async function notifyUser(title, body) {
  if (!notifySupported() || Notification.permission !== "granted") return;

  // الإشعار عن طريق عامل الخدمة: بيوصل أحسن في الخلفية وعلى الأندرويد
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(title, {
          body: body,
          icon: "photo_2025-04-11_09-19-17.jpg",
          badge: "photo_2025-04-11_09-19-17.jpg",
          dir: "rtl",
          lang: "ar",
          tag: "jawaher-adhan",
          renotify: true,
          data: { url: "./" }
        });
        return;
      }
    }
  } catch (error) {
    // نكمل بالطريقة القديمة
  }

  try {
    new Notification(title, {
      body: body,
      icon: "photo_2025-04-11_09-19-17.jpg",
      dir: "rtl",
      lang: "ar"
    });
  } catch (error) {
    // بعض المتصفحات بترفض إنشاء الإشعار، وده مش مشكلة
  }
}

function showSiteAlert(title, text, icon) {
  const box = el("siteAlert");
  if (!box) return;

  const titleNode = el("siteAlertTitle");
  const textNode = el("siteAlertText");
  const iconNode = el("siteAlertIcon");

  if (titleNode) titleNode.textContent = title;
  if (textNode) textNode.textContent = text || "";
  if (iconNode) iconNode.textContent = icon || "🕌";

  box.hidden = false;
  box.classList.add("is-open");

  clearTimeout(showSiteAlert.timer);
  showSiteAlert.timer = setTimeout(hideSiteAlert, 90000);
}

function hideSiteAlert() {
  const box = el("siteAlert");
  if (!box) return;

  box.classList.remove("is-open");
  box.hidden = true;
}

// ==========================================
// الأذان: صوت + بانر + إشعار في نفس اللحظة
// ==========================================

const ADHAN_SOUND_KEY = "temon_adhan_sound_v1";
const ADHAN_NOTIFY_KEY = "temon_adhan_notify_v1";
const ADHAN_UNLOCKED_KEY = "temon_adhan_unlocked_v1";
const ADHAN_PLAYED_KEY = "temon_adhan_played_v1";

const adhanAudio = new Audio("adhan-full.mp3");
adhanAudio.preload = "none";

let adhanPlaying = false;

function readFlag(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return fallback;
    return value === "on" || value === "1" || value === "true";
  } catch (error) {
    return fallback;
  }
}

function writeFlag(key, value) {
  try {
    localStorage.setItem(key, value ? "on" : "off");
  } catch (error) {
    // مش مشكلة
  }
}

const adhanSoundOn = () => readFlag(ADHAN_SOUND_KEY, true);
const adhanNotifyOn = () => readFlag(ADHAN_NOTIFY_KEY, false);
const adhanUnlocked = () => readFlag(ADHAN_UNLOCKED_KEY, false);

function todayKey() {
  const now = cairoNow();
  return now.year + "-" + now.month + "-" + now.day;
}

function adhanPlayedFor(label) {
  try {
    return localStorage.getItem(ADHAN_PLAYED_KEY) === todayKey() + "|" + label;
  } catch (error) {
    return false;
  }
}

function markAdhanPlayed(label) {
  try {
    localStorage.setItem(ADHAN_PLAYED_KEY, todayKey() + "|" + label);
  } catch (error) {
    // مش مشكلة
  }
}

function showAdhanStop(visible) {
  const button = el("siteAlertStop");
  if (button) button.hidden = !visible;
}

function stopAdhan() {
  try {
    adhanAudio.pause();
    adhanAudio.currentTime = 0;
  } catch (error) {
    // مش مشكلة
  }

  adhanPlaying = false;
  showAdhanStop(false);
  endAdhanHold();
}

// ==========================================
// إيقاف القرآن قبل الأذان والرجوع بعده
// ==========================================
// قبل الأذان بـ١٢ ثانية: التلاوة تقف عند نهاية الآية اللي بتتقرا (مش في نصها).
// وبعد ما الأذان يخلص بـ١٠ ثواني: ترجع من الآية اللي بعدها.
const ADHAN_PRE_GAP_MS = 12 * 1000;
const ADHAN_RESUME_GAP_MS = 10 * 1000;
const ADHAN_HOLD_LIMIT_MS = 6 * 60 * 1000;

let adhanPrepTimer = null;
let adhanResumeTimer = null;
let adhanWatchdog = null;
let adhanHold = false;
let verseResumeTarget = null;
let surahPausedForAdhan = false;

function quranIsPlaying() {
  if (currentAudio && !currentAudio.paused) return true;
  if (typeof audio !== "undefined" && audio && !audio.paused && !audio.ended) return true;
  return false;
}

function beginAdhanHold() {
  if (adhanHold) return;
  if (!adhanSoundOn()) return;

  adhanHold = true;

  if (adhanWatchdog) clearTimeout(adhanWatchdog);
  adhanWatchdog = setTimeout(() => {
    if (adhanHold) resumeQuranAfterAdhan();
  }, ADHAN_HOLD_LIMIT_MS);

  if (!quranIsPlaying()) return;

  // تلاوة آية آية: نسيب الآية الحالية تكمّل لآخرها وبعدها نقف
  if (currentAudio && !currentAudio.paused) {
    message(el("radioStatus"), "الأذان قرّب — التلاوة هتقف بنهاية الآية الحالية.");
    return;
  }

  // تلاوة سورة كاملة: مفيش طريقة نعرف نهاية الآية، فبنوقف على طول ونرجع بعد الأذان
  if (typeof audio !== "undefined" && audio && !audio.paused) {
    try { audio.pause(); } catch (error) { /* مش مشكلة */ }
    surahPausedForAdhan = true;
    message(el("radioStatus"), "الأذان قرّب — وقفنا التلاوة، وهنرجع بعد الأذان.");
  }
}

// مؤقت قبل الأذان ب١٢ ثانية
function scheduleAdhanHold() {
  if (adhanPrepTimer) {
    clearTimeout(adhanPrepTimer);
    adhanPrepTimer = null;
  }

  if (!prayerTimings) return;

  const next = nextPrayerTime();
  if (!next) return;

  const prepDelay = next.at.getTime() - Date.now() - ADHAN_PRE_GAP_MS;
  if (prepDelay <= 0 || prepDelay > 24 * 3600 * 1000) return;

  adhanPrepTimer = setTimeout(beginAdhanHold, prepDelay);
}

// بعد الأذان: ١٠ ثواني سكوت وبعدها نرجع للتلاوة
function endAdhanHold() {
  if (!adhanHold) return;

  if (adhanResumeTimer) clearTimeout(adhanResumeTimer);
  adhanResumeTimer = setTimeout(resumeQuranAfterAdhan, ADHAN_RESUME_GAP_MS);
}

function resumeQuranAfterAdhan() {
  if (adhanResumeTimer) {
    clearTimeout(adhanResumeTimer);
    adhanResumeTimer = null;
  }
  if (adhanWatchdog) {
    clearTimeout(adhanWatchdog);
    adhanWatchdog = null;
  }

  const wasHolding = adhanHold;
  adhanHold = false;

  if (!wasHolding) return;

  if (verseResumeTarget) {
    const target = verseResumeTarget;
    verseResumeTarget = null;

    const button = target.box ? target.box.querySelector(".ayah-play-btn") : null;

    if (target.ayah && target.box && button) {
      message(el("radioStatus"), "خلص الأذان — رجعنا للتلاوة من الآية اللي بعدها.");
      playAyah(target.ayah, target.box, button);
      return;
    }
  }

  if (surahPausedForAdhan) {
    surahPausedForAdhan = false;

    if (typeof audio !== "undefined" && audio && playingSurah) {
      audio.play()
        .then(() => {
          message(el("radioStatus"), "خلص الأذان — رجعنا للتلاوة.");
        })
        .catch(() => {
          message(el("radioStatus"), "خلص الأذان — اضغط تشغيل عشان نكمّل التلاوة.");
        });
    }
  }
}

function paintAdhanControls() {
  const sound = el("adhanSoundToggle");
  const notify = el("adhanNotifyToggle");
  const unlock = el("adhanUnlockBtn");

  if (sound) sound.checked = adhanSoundOn();
  if (notify) notify.checked = adhanNotifyOn() && notifySupported() && Notification.permission === "granted";

  if (unlock) unlock.hidden = adhanUnlocked() || !adhanSoundOn();
}

function playAdhanSound() {
  if (!adhanSoundOn()) return;

  try {
    adhanAudio.currentTime = 0;
  } catch (error) {
    // مش مشكلة
  }

  const started = adhanAudio.play();

  if (!started || typeof started.then !== "function") {
    adhanPlaying = true;
    showAdhanStop(true);
    return;
  }

  started
    .then(() => {
      adhanPlaying = true;
      writeFlag(ADHAN_UNLOCKED_KEY, true);
      showAdhanStop(true);
      paintAdhanControls();
    })
    .catch(error => {
      console.warn("المتصفح منع تشغيل الأذان:", error);
      adhanPlaying = false;
      showAdhanStop(false);
      endAdhanHold();

      const unlock = el("adhanUnlockBtn");
      if (unlock) unlock.hidden = false;
    });
}

// صوت + بانر + إشعار في نفس اللحظة
function fireAdhanAlert(label, options) {
  const isTest = !!(options && options.test);
  const title = "حان الآن وقت صلاة " + label;

  showSiteAlert(title, "الله أكبر. قم للصلاة، وتقبّل الله منك.", "🕌");
  beginAdhanHold();
  playAdhanSound();
  notifyUser(title, "الله أكبر — قم للصلاة.");

  if (!isTest) markAdhanPlayed(label);
}

function schedulePrayerAlert() {
  if (prayerAlertTimer) {
    clearTimeout(prayerAlertTimer);
    prayerAlertTimer = null;
  }

  if (!prayerTimings) return;

  const next = nextPrayerTime();
  if (!next) return;

  const delay = next.at.getTime() - Date.now();
  if (delay <= 0 || delay > 24 * 3600 * 1000) return;

  const label = next.label;
  const when = next.at.getTime();

  prayerAlertTimer = setTimeout(() => {
    if (Date.now() < when - 5000) {
      schedulePrayerAlert();
      return;
    }

    // لو المتصفح كان موقّف المؤقت في الخلفية، نلحق الصلاة في أول ١٥ دقيقة
    if (!adhanPlayedFor(label) && Date.now() - when < 15 * 60 * 1000) {
      fireAdhanAlert(label);
    }

    setTimeout(schedulePrayerAlert, 65000);
  }, delay);

  scheduleAdhanHold();
}

function setupAdhanControls() {
  const sound = el("adhanSoundToggle");
  const notify = el("adhanNotifyToggle");
  const test = el("adhanTestBtn");
  const unlock = el("adhanUnlockBtn");

  adhanAudio.addEventListener("ended", () => {
    adhanPlaying = false;
    showAdhanStop(false);
    endAdhanHold();
  });

  el("siteAlertStop")?.addEventListener("click", stopAdhan);

  // أول لمسة على الصفحة بتفتح الصوت (سياسة التشغيل التلقائي)
  const unlockOnce = () => {
    if (adhanUnlocked()) return;

    adhanAudio.muted = true;
    const attempt = adhanAudio.play();

    if (attempt && typeof attempt.then === "function") {
      attempt
        .then(() => {
          adhanAudio.pause();
          adhanAudio.currentTime = 0;
          adhanAudio.muted = false;
          writeFlag(ADHAN_UNLOCKED_KEY, true);
          paintAdhanControls();
        })
        .catch(() => {
          adhanAudio.muted = false;
        });
    } else {
      adhanAudio.muted = false;
    }
  };

  document.addEventListener("pointerdown", unlockOnce, { once: true });

  sound?.addEventListener("change", () => {
    writeFlag(ADHAN_SOUND_KEY, sound.checked);
    if (!sound.checked) stopAdhan();
    paintAdhanControls();
  });

  notify?.addEventListener("change", async () => {
    if (!notify.checked) {
      writeFlag(ADHAN_NOTIFY_KEY, false);
      paintAdhanControls();
      return;
    }

    if (!notifySupported()) {
      notify.checked = false;
      showSiteAlert("الإشعارات مش متاحة", "المتصفح ده مش بيدعم إشعارات المتصفح.", "🔕");
      return;
    }

    if (Notification.permission === "granted") {
      writeFlag(ADHAN_NOTIFY_KEY, true);
      paintAdhanControls();
      return;
    }

    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        writeFlag(ADHAN_NOTIFY_KEY, true);
        notifyUser("إشعار الأذان اتفعّل", "هنبعتلك إشعار مع صوت الأذان في ميعاد كل صلاة.");
      } else {
        writeFlag(ADHAN_NOTIFY_KEY, false);
      }
    } catch (error) {
      writeFlag(ADHAN_NOTIFY_KEY, false);
    }

    paintAdhanControls();
  });

  el("adhanNotifyTestBtn")?.addEventListener("click", async () => {
    if (!notifySupported()) {
      showSiteAlert("الإشعارات مش متاحة", "المتصفح ده مش بيدعم إشعارات المتصفح.", "🔕");
      return;
    }

    if (Notification.permission !== "granted") {
      const result = await Notification.requestPermission();
      if (result !== "granted") {
        showSiteAlert("الإشعارات مقفولة", "لازم تسمح بالإشعارات من إعدادات المتصفح عشان توصلك.", "🔕");
        return;
      }
      writeFlag(ADHAN_NOTIFY_KEY, true);
      paintAdhanControls();
    }

    notifyUser("إشعار الأذان شغال ✓", "ده شكل الإشعار اللي هيوصلك في ميعاد كل صلاة.");
  });

  unlock?.addEventListener("click", () => {
    adhanAudio.muted = false;
    writeFlag(ADHAN_UNLOCKED_KEY, true);
    paintAdhanControls();
    playAdhanSound();
  });

  test?.addEventListener("click", () => {
    const next = nextPrayerTime();
    fireAdhanAlert(next ? next.label : "المغرب", { test: true });
  });

  paintAdhanControls();
}

setupAdhanControls();

function setupPrayerNotify() {
  const button = el("notifyBtn");
  if (!button) return;

  if (!notifySupported()) {
    button.hidden = true;
    return;
  }

  const paint = () => {
    if (Notification.permission === "granted") {
      button.textContent = "🔔 تنبيه الصلاة مفعّل";
      button.classList.add("is-on");
    } else if (Notification.permission === "denied") {
      button.textContent = "🔕 الإشعارات مقفولة من المتصفح";
      button.classList.remove("is-on");
    } else {
      button.textContent = "🔔 فعّل تنبيه الصلاة";
      button.classList.remove("is-on");
    }
  };

  paint();

  button.addEventListener("click", async () => {
    if (Notification.permission === "denied") {
      showSiteAlert(
        "الإشعارات مقفولة",
        "افتح إعدادات الموقع في المتصفح واسمح بالإشعارات، والتنبيه هيفضل يظهر جوه الموقع على أي حال.",
        "🔕"
      );
      return;
    }

    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        try { localStorage.setItem(PRAYER_NOTIFY_KEY, "on"); } catch (error) { /* مش مشكلة */ }
        notifyUser("تنبيه الصلاة اتفعّل", "هنبعتلك إشعار لما يدخل وقت كل صلاة.");
        showSiteAlert("تنبيه الصلاة اتفعّل", "هنبعتلك إشعار لما يدخل وقت كل صلاة.", "🔔");
      }
    } catch (error) {
      console.warn("تعذر طلب إذن الإشعارات:", error);
    }

    paint();
  });
}

setupPrayerNotify();

// لو المستخدم رجع للتاب بعد فترة، نعيد جدولة التنبيه على الصلاة الجاية
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") schedulePrayerAlert();
});

window.addEventListener("pageshow", () => schedulePrayerAlert());
window.addEventListener("focus", () => schedulePrayerAlert());

setInterval(schedulePrayerAlert, 300000);


// ==========================================
// 22) تايمر قراءة القرآن
// ==========================================

const READ_TIMER_KEY = "temon_read_timer_v1";
let readTimerState = null;

function timerFillSurahs() {
  const source = el("surahSelect");
  const target = el("timerSurah");

  if (!source || !target) return;
  if (target.options.length > 1) return;

  [...source.options].forEach(option => {
    if (!option.value) return;
    const copy = document.createElement("option");
    copy.value = option.value;
    copy.textContent = option.textContent;
    target.appendChild(copy);
  });
}

function timerPaint() {
  const box = el("timerCountdown");
  const clock = el("timerClock");

  if (!box || !clock) return;

  if (!readTimerState) {
    box.hidden = true;
    return;
  }

  const left = Math.max(0, readTimerState.endAt - Date.now());
  const totalSeconds = Math.ceil(left / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  clock.textContent = arNum(
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0")
  );

  box.hidden = false;
  box.classList.toggle("is-low", left <= 60000);
}

function startReadTimer(minutes, surahNumber, surahName) {
  if (readTimerState && readTimerState.interval) clearInterval(readTimerState.interval);

  readTimerState = {
    endAt: Date.now() + minutes * 60000,
    minutes: minutes,
    surahNumber: surahNumber,
    surahName: surahName,
    interval: null
  };

  readTimerState.interval = setInterval(() => {
    timerPaint();
    if (readTimerState && Date.now() >= readTimerState.endAt) finishReadTimer();
  }, 500);

  const caption = el("timerCaption");
  if (caption) {
    caption.textContent = surahDisplayName(surahName) + " — " + arNum(minutes) + " دقيقة";
  }

  timerPaint();

  try {
    localStorage.setItem(READ_TIMER_KEY, JSON.stringify({ minutes: minutes, surahNumber: surahNumber, surahName: surahName }));
  } catch (error) {
    // مش مشكلة
  }
}

function finishReadTimer() {
  if (!readTimerState) return;

  clearInterval(readTimerState.interval);
  const name = readTimerState.surahName;
  readTimerState = null;
  timerPaint();

  showSiteAlert("خلص وقت القراءة", "انتهى تايمر قراءة " + surahDisplayName(name) + ". تقبّل الله منك.", "⏱");
  notifyUser("خلص وقت القراءة", "انتهى تايمر قراءة " + surahDisplayName(name) + ".");
}

function stopReadTimer() {
  if (!readTimerState) return;

  clearInterval(readTimerState.interval);
  readTimerState = null;
  timerPaint();
}

function setupReadTimer() {
  const toggle = el("timerToggle");
  const panel = el("timerPanel");
  const start = el("timerStart");

  if (!toggle || !panel || !start) return;

  const presets = [...document.querySelectorAll(".timer-preset")];
  let chosen = 10;

  const markChosen = value => {
    chosen = value;
    presets.forEach(button => button.classList.toggle("active", Number(button.dataset.min) === value));
    const custom = el("timerCustom");
    if (custom && Number(custom.value) !== value) custom.value = "";
  };

  markChosen(10);

  presets.forEach(button => {
    button.addEventListener("click", () => markChosen(Number(button.dataset.min)));
  });

  el("timerCustom")?.addEventListener("input", () => {
    const value = Number(el("timerCustom").value);
    if (value > 0) {
      chosen = value;
      presets.forEach(button => button.classList.remove("active"));
    }
  });

  toggle.addEventListener("click", () => {
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    toggle.setAttribute("aria-expanded", String(willOpen));
    toggle.classList.toggle("is-open", willOpen);

    if (willOpen) {
      timerFillSurahs();
      el("timerSurah")?.focus();
    }
  });

  start.addEventListener("click", () => {
    const minutes = Math.max(1, Math.min(240, Number(chosen) || 10));
    const select = el("timerSurah");
    const number = Number(select?.value || 0);

    if (!number) {
      showSiteAlert("اختار سورة الأول", "اختار السورة اللي عايز تقراها وبعدين ابدأ التايمر.", "📖");
      return;
    }

    if (!allAyahs.length) {
      showSiteAlert("لسه بنحمّل القرآن", "استنى ثانية لحد ما القرآن يكمل تحميل، وبعدين ابدأ التايمر.", "⏳");
      return;
    }

    el("surahSelect").value = String(number);
    showSurah();

    const rawName = select.options[select.selectedIndex]?.textContent || "";
    const name = rawName.replace(/^\s*\d+\s*-\s*/, "").trim();
    startReadTimer(minutes, number, name);

    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.classList.remove("is-open");

    el("timerCountdown")?.scrollIntoView({ block: "nearest" });
  });

  el("timerStop")?.addEventListener("click", stopReadTimer);
}

setupReadTimer();
el("siteAlertClose")?.addEventListener("click", hideSiteAlert);


// ==========================================
// 23) وضع «اسمع وتابع» (اختياري): تظليل الآية اللي بتتقرا والتنقل مع الصوت
// ==========================================

function supportedReciters() {
  return RECITERS
    .map((reciter, index) => ({ reciter, index }))
    .filter(item => !!item.reciter.everyayah);
}

// كل شيخ يقرا ٢٠ دقيقة بالظبط، وبعدها نبدّل لشيخ تاني عشوائي.
// التبديل بيستنى آخر السورة: لو الـ٢٠ دقيقة خلصوا في نص سورة، الشيخ يكمّلها لآخرها وبعدين نبدّل.
const ROTATE_MS = 20 * 60 * 1000;
// سكوت قصير بين كل شيخ والشيخ اللي بعده في التبديل التلقائي
const RECITER_SWITCH_GAP_MS = 5500;
let reciterSwitchAt = 0;

function scheduleReciterSwitch() {
  reciterSwitchAt = Date.now() + ROTATE_MS;
}

function reciterSwitchDue() {
  return !!(autoRotate && reciterSwitchAt && Date.now() >= reciterSwitchAt);
}

// بنغيّر القارئ من غير ما نلمس التشغيل الشغال
function applyReciter(index) {
  const select = el("reciterSelect");
  const chosen = RECITERS[index];
  if (!select || !chosen) return false;

  currentReciter = chosen;
  radioServer = chosen.server;
  select.value = String(index);

  try {
    localStorage.setItem(RECITER_KEY, String(index));
  } catch (error) {
    // مش مشكلة
  }

  const line = el("radioReciterLine");
  if (line) {
    line.textContent = "تلاوة متتابعة بصوت الشيخ " + chosen.name;
  }

  return true;
}

function rotateReciter() {
  const others = supportedReciters().filter(item => item.reciter !== currentReciter);
  if (!others.length) return;

  const pick = others[Math.floor(Math.random() * others.length)];
  applyReciter(pick.index);
  scheduleReciterSwitch();
  updateFollowHint();
}

function startVerseSession(number) {
  const select = el("surahSelect");
  if (!select || !allAyahs.length) return false;

  const target = Number(number);
  const hasSurah = [...select.options].some(option => Number(option.value) === target);
  if (!hasSurah) return false;

  audio.pause();

  select.value = String(target);
  showSurah();

  const firstBox = el("ayatList")?.querySelector(".ayah");
  const firstButton = firstBox?.querySelector(".ayah-play-btn");
  const ayah = currentAyahs && currentAyahs[0];

  if (!firstBox || !firstButton || !ayah) return false;

  playAyah(ayah, firstBox, firstButton);
  return true;
}

function advanceToNextSurah() {
  const select = el("surahSelect");
  if (!select || !currentSurah) return false;

  let nextNumber = Number(currentSurah.number) + 1;
  if (nextNumber > 114) nextNumber = 1;

  const hasNext = [...select.options].some(option => Number(option.value) === nextNumber);
  if (!hasNext) return false;

  select.value = String(nextNumber);
  showSurah();

  const firstBox = el("ayatList")?.querySelector(".ayah");
  const firstButton = firstBox?.querySelector(".ayah-play-btn");
  const ayah = currentAyahs && currentAyahs[0];

  if (firstBox && firstButton && ayah) {
    playAyah(ayah, firstBox, firstButton);
    return true;
  }

  return false;
}

function playNextVerse() {
  const list = el("ayatList");
  if (!list || !activeVerseBox) {
    stopVersePlayback();
    return;
  }

  const boxes = [...list.querySelectorAll(".ayah")];
  const index = boxes.indexOf(activeVerseBox);
  const nextBox = index >= 0 ? boxes[index + 1] : null;

  // نهاية السورة: هنا بس بنبدّل الشيخ، وبعده سكوت قصير قبل السورة الجديدة
  if (!nextBox) {
    if (followMode && autoRotate) {
      let gap = 0;

      if (reciterSwitchDue()) {
        rotateReciter();
        gap = RECITER_SWITCH_GAP_MS;
      }

      const go = () => {
        if (!advanceToNextSurah()) stopVersePlayback();
      };

      if (gap) {
        message(
          el("radioStatus"),
          "خلصت السورة — نكمّل بصوت الشيخ " + currentReciter.name + "."
        );
        setTimeout(go, gap);
      } else {
        go();
      }

      return;
    }

    stopVersePlayback();
    return;
  }

  const button = nextBox.querySelector(".ayah-play-btn");
  const ayah = (currentAyahs || []).find(item => String(item.number) === nextBox.dataset.globalAyah);

  if (!ayah || !button) {
    stopVersePlayback();
    return;
  }

  playAyah(ayah, nextBox, button);
}

function updateFollowHint() {
  const button = el("followToggle");
  const hint = el("followHint");
  const rotate = el("rotateToggle");

  if (!button) return;

  if (rotate) {
    rotate.hidden = false;
    rotate.classList.toggle("is-on", autoRotate);
    rotate.setAttribute("aria-pressed", String(autoRotate));
    rotate.textContent = autoRotate ? "🔁 التبديل التلقائي شغال" : "🔁 تبديل القرّاء تلقائي";
  }

  button.classList.toggle("is-on", followMode);
  button.setAttribute("aria-pressed", String(followMode));
  button.textContent = followMode ? "🎧 التزامن مع الصوت مفعّل" : "🎧 اسمع وتابع";

  if (!hint) return;

  const reciter = typeof currentReciter !== "undefined" ? currentReciter : null;

  hint.textContent = reciter
    ? "الآية اللي بتتقرا بتتظلل وتتنقل لوحدها — القارئ: " + reciter.name
    : "الآية اللي بتتقرا بتتظلل وتتنقل لوحدها مع الصوت.";
}

function setupFollowMode() {
  const button = el("followToggle");
  if (!button) return;

  updateFollowHint();

  button.addEventListener("click", () => {
    followMode = !followMode;

    try {
      localStorage.setItem(FOLLOW_KEY, followMode ? "on" : "off");
    } catch (error) {
      // مش مشكلة
    }

    if (!followMode) stopVersePlayback();
    updateFollowHint();
  });

  el("reciterSelect")?.addEventListener("change", () => {
    updateFollowHint();
    if (rotatingReciter) return;
    if (followMode) stopVersePlayback();
  });

  el("rotateToggle")?.addEventListener("click", () => {
    autoRotate = !autoRotate;

    try {
      localStorage.setItem(ROTATE_KEY, autoRotate ? "on" : "off");
    } catch (error) {
      // مش مشكلة
    }

    if (autoRotate) {
      if (!followMode) {
        followMode = true;

        try {
          localStorage.setItem(FOLLOW_KEY, "on");
        } catch (error) {
          // مش مشكلة
        }

        message(
          el("radioStatus"),
          "التبديل بين الشيوخ بيشتغل آية بآية عشان مفيش آية تتقطع، ففعّلنا معاه «اسمع وتابع». اضغط تشغيل على السورة."
        );
      }

      scheduleReciterSwitch();
    } else {
      reciterSwitchAt = 0;
    }

    updateFollowHint();
  });
}

setupFollowMode();

// ==========================================
// بادج «جمعة مباركة»: يوم الجمعة بس، بينزل ويطلع كل ١٥ ثانية، وبيقف خالص ١٠ الصبح
// ==========================================
const JUMA_HIDE_HOUR = 10;
const JUMA_CYCLE_MS = 15 * 1000;   // دورة كاملة: نزول + ثبات + طلوع + استنى
const JUMA_VISIBLE_MS = 6 * 1000;  // مدة الظهور جوه الدورة

function setupJumaBadge() {
  const badge = el("jumaBadge");
  if (!badge) return;

  const now = new Date();
  const isFriday = now.getDay() === 5;
  const beforeCutoff = now.getHours() < JUMA_HIDE_HOUR;

  // باقي الأيام، أو بعد ١٠ الصبح: مفيش بادج خالص
  if (!isFriday || !beforeCutoff) return;

  // ينزل تحت الهيدر من غير ما يغطي اللوجو ولا البحث ولا التابات، ومن غير أي زحزحة للتصميم.
  // على الموبايل بندوّر على أول مساحة فاضية مفيش فيها أي كلام عشان ميتقاطعش مع نص.
  const place = () => {
    const header = document.querySelector("header");
    const headerBottom = Math.max(8, header ? Math.round(header.getBoundingClientRect().bottom) : 0);
    const isMobile = window.matchMedia("(max-width: 1080px)").matches;
    const height = Math.ceil(badge.getBoundingClientRect().height) || 32;
    const from = headerBottom + 2;
    const to = headerBottom + 360;
    const boxes = [];
    const transparent = value => !value || value === "transparent" || value === "rgba(0, 0, 0, 0)";

    const hangingBall = el("jumaBall");

    for (const node of document.querySelectorAll("body *")) {
      if (node === badge || badge.contains(node)) continue;
      // كورة الخيط ليها مكانها لوحدها، مش بنحسبها في حساب مكان البادج
      if (hangingBall && (node === hangingBall || hangingBall.contains(node))) continue;

      const rect = node.getBoundingClientRect();
      if (rect.height < 4 || rect.width < 4) continue;
      if (rect.bottom < from || rect.top > to) continue;

      const hasOwnText = [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim().length > 1);
      const style = getComputedStyle(node);
      const looksLikeBox = rect.height < 130 && (style.backgroundImage !== "none" || !transparent(style.backgroundColor));
      const isControl = /^(IMG|INPUT|SELECT|TEXTAREA|BUTTON)$/.test(node.tagName);

      if (hasOwnText || looksLikeBox || isControl) boxes.push({ top: rect.top, bottom: rect.bottom });
    }

    const clashesAt = top => boxes.some(box => top < box.bottom && top + height > box.top);

    if (!isMobile) {
      // على الديسكتوب مكانه المعتاد تحت الهيدر، وبنرفعه لفوق بس لو كان هيلمس نص
      let top = headerBottom + 10;
      if (clashesAt(top)) {
        boxes.sort((a, b) => a.top - b.top);
        let cursor = from;
        let free = null;
        for (const box of boxes) {
          if (box.top - cursor >= height + 4) { free = cursor + 2; break; }
          cursor = Math.max(cursor, box.bottom);
        }
        if (free !== null) top = free;
      }
      badge.style.top = Math.round(top) + "px";
      return;
    }

    boxes.sort((a, b) => a.top - b.top);

    // على الموبايل: أول فراغ حقيقي تحت الهيدر يكفي البادج من غير ما يلمس أي نص أو صندوق
    let cursor = from;
    let chosen = null;
    for (const box of boxes) {
      if (box.top - cursor >= height + 4) { chosen = cursor + 2; break; }
      cursor = Math.max(cursor, box.bottom);
    }
    if (chosen === null && to - cursor >= height + 4) chosen = cursor + 2;

    badge.style.top = Math.round(chosen === null ? headerBottom + 10 : chosen) + "px";
  };

  place();
  // التخطيط بيستقر بعد الخطوط والبيانات، فبنعيد الحساب كام مرة في الأول
  [800, 2000, 5000, 9000].forEach(delay => setTimeout(place, delay));
  window.addEventListener("load", place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place).catch(() => {});
  window.addEventListener("resize", place, { passive: true });

  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), JUMA_HIDE_HOUR, 0, 0, 0).getTime();

  let showTimer = 0;
  let hideTimer = 0;
  let cycleTimer = 0;
  let stopped = false;

  const stopAll = () => {
    stopped = true;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    clearInterval(cycleTimer);
    badge.classList.remove("is-in");
  };

  const hideNow = () => {
    if (stopped) return;
    if (Date.now() >= cutoff) {
      stopAll();
      return;
    }
    badge.classList.remove("is-in");
  };

  const showNow = () => {
    if (stopped) return;
    if (Date.now() >= cutoff) {
      stopAll();
      return;
    }
    place();
    badge.classList.add("is-in");
    hideTimer = setTimeout(hideNow, JUMA_VISIBLE_MS);
  };

  // أول نزول بعد ثانية من فتح الموقع، وبعدها دورة كل ١٥ ثانية
  showTimer = setTimeout(() => {
    showNow();
    cycleTimer = setInterval(showNow, JUMA_CYCLE_MS);
  }, 1000);

  // زرار الإغلاق: يوقف الحركة خالص للجلسة دي
  el("jumaBadgeClose")?.addEventListener("click", stopAll);
}

setupJumaBadge();

// ==========================================
// كورة معلقة بخيط (ديكور): النص بيتغيّر من المتغيّر ده
// ==========================================
const BALL_TEXT = "جمعة مباركة";

function setupHangingBall() {
  const ball = el("jumaBall");
  const label = el("jumaBallText");
  if (!ball || !label) return;

  label.textContent = BALL_TEXT;

  // كورة الخيط بتظهر يوم الجمعة بس (زي بادج الجمعة)، وباقي الأيام مخفية خالص
  if (new Date().getDay() !== 5) {
    ball.classList.add("is-off");
    return;
  }

  // بنحطها في أول مكان فاضي في أعلى الصفحة، ومبتغطيش أي نص
  const place = () => {
    const rect = ball.getBoundingClientRect();
    const viewport = window.innerWidth;
    const isMobile = window.matchMedia("(max-width: 1080px)").matches;
    const width = Math.round(rect.width) || (isMobile ? 34 : 56);
    const height = Math.round(rect.height) || (isMobile ? 40 : 64);
    const transparent = value => !value || value === "transparent" || value === "rgba(0, 0, 0, 0)";
    const header = document.querySelector("header");
    const headerBottom = Math.max(8, header ? Math.round(header.getBoundingClientRect().bottom) : 0);
    const limit = headerBottom + 380;
    const occupied = [];

    for (const node of document.querySelectorAll("body *")) {
      if (node === ball || ball.contains(node)) continue;

      const box = node.getBoundingClientRect();
      if (box.height < 4 || box.width < 4) continue;
      if (box.bottom < 0 || box.top > limit) continue;

      const hasOwnText = [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim().length > 1);
      const style = getComputedStyle(node);
      // الصناديق العريضة (زي خلفيات الأشرطة) مش بنحسبها، نصّها متسجّل لوحده
      const looksLikeBox = box.height < 160 && box.width < viewport * 0.6 && (style.backgroundImage !== "none" || !transparent(style.backgroundColor));
      const isControl = /^(IMG|INPUT|SELECT|TEXTAREA|BUTTON)$/.test(node.tagName);

      if (hasOwnText || looksLikeBox || isControl) occupied.push(box);
    }

    const fits = (left, top) => !occupied.some(box =>
      left < box.right && left + width > box.left && top < box.bottom && top + height > box.top
    );

    const badge = el("jumaBadge");
    const badgeBox = badge && badge.offsetHeight ? badge.getBoundingClientRect() : null;
    const clearOfBadge = spot => !badgeBox || spot.left + width <= badgeBox.left || spot.left >= badgeBox.right ||
      spot.top + height <= badgeBox.top || spot.top >= badgeBox.bottom;

    const candidates = [];

    if (!isMobile) {
      // على الديسكتوب: بتدور على أول فراغ فاضي في الشريط العلوي (بين التابات والبحث مثلاً)
      for (let x = 12; x <= viewport - width - 12; x += 8) candidates.push({ left: x, top: 0 });
      candidates.push({ left: viewport - width - 12, top: headerBottom + 2 }, { left: 8, top: headerBottom + 2 });
    } else {
      // على الموبايل: أول فراغ تحت الهيدر (نفس منطق بادج الجمعة) وبعيد عن البادج
      const boxes = occupied.map(box => ({ top: box.top, bottom: box.bottom })).sort((a, b) => a.top - b.top);
      let cursor = headerBottom + 2;
      let band = null;

      for (const box of boxes) {
        if (box.top - cursor >= height + 2) { band = cursor + 1; break; }
        cursor = Math.max(cursor, box.bottom);
      }
      if (band === null && limit - cursor >= height + 2) band = cursor + 1;

      if (band !== null) {
        candidates.push({ left: 8, top: band }, { left: viewport - width - 8, top: band });
      }
    }

    const chosen = candidates.find(spot => spot.left >= 0 && clearOfBadge(spot) && fits(spot.left, spot.top));

    if (!chosen) {
      // مفيش مكان آمن: نخفيها بدل ما نغطي كلام
      ball.classList.add("is-off");
      return;
    }

    ball.classList.remove("is-off");
    ball.style.left = Math.round(chosen.left) + "px";
    ball.style.top = Math.round(chosen.top) + "px";
  };

  place();
  // التخطيط بيستقر بعد تحميل الخطوط والأشرطة، فبنعيد الحساب كام مرة في الأول وبعدها مع كل دورة
  [800, 2000, 5000, 9000].forEach(delay => setTimeout(place, delay));
  window.addEventListener("load", place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place).catch(() => {});
  ball.addEventListener("animationiteration", place);
  window.addEventListener("resize", place, { passive: true });
  window.addEventListener("scroll", place, { passive: true });
}

setupHangingBall();

if (autoRotate) scheduleReciterSwitch();


// ==========================================
// 24) تاب الأذكار (أربع أقسام) + ذكر عابر على الشاشة
// ==========================================

const ADHKAR_FALLBACK_TITLES = [
  "فضل الذكر وآدابه",
  "أذكار الصلاة",
  "أذكار الصباح والمساء",
  "أذكار النوم والاستيقاظ",
  "أذكار عامة"
];

let adhkarBook = null;
let adhkarTabIndex = 0;
let adhkarChapterIndex = null;

function adhkarItems() {
  return adhkarBook && Array.isArray(adhkarBook.items) ? adhkarBook.items : null;
}

// ===== أذكار جاهزة بعدّاد (النوم، الاستيقاظ، بعد الصلاة، متفرقة) =====
let adhkarReadyData = null;
let adhkarReadyIndex = 0; // الواجهة الأساسية: أذكار جاهزة بعدّاد
const ADHKAR_PROGRESS_KEY = "jawaher_adhkar_progress_v1";

function adhkarReadySections() {
  return adhkarReadyData && Array.isArray(adhkarReadyData.sections) ? adhkarReadyData.sections : null;
}

function adhkarProgressStore() {
  const today = new Date().toISOString().slice(0, 10);
  let store = null;
  try {
    store = JSON.parse(localStorage.getItem(ADHKAR_PROGRESS_KEY) || "null");
  } catch (error) {
    store = null;
  }
  if (!store || store.date !== today || !store.left || typeof store.left !== "object") {
    store = { date: today, left: {} };
  }
  return store;
}

function adhkarSaveProgress(store) {
  try {
    localStorage.setItem(ADHKAR_PROGRESS_KEY, JSON.stringify(store));
  } catch (error) {
    // لو التخزين مقفول نكمل من غير حفظ
  }
}

function loadAdhkarReady() {
  if (adhkarReadyData) return Promise.resolve(adhkarReadyData);
  return fetch("adhkar-ready.json")
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data && Array.isArray(data.sections)) adhkarReadyData = data;
      return adhkarReadyData;
    })
    .catch(() => {
      adhkarReadyIndex = null;
      return null;
    });
}

function adhkarReadyKey(sectionIndex, itemIndex) {
  return sectionIndex + ":" + itemIndex;
}

function renderAdhkarReady() {
  const list = el("adhkarReadyList");
  const progress = el("adhkarReadyProgress");
  if (!list) return;

  const sections = adhkarReadySections();
  const section = sections && sections[adhkarReadyIndex];
  if (!section) {
    list.replaceChildren(knowledgeElement("p", "knowledge-intro", "جارٍ تحميل الأذكار..."));
    return;
  }

  const store = adhkarProgressStore();
  let done = 0;

  const paintProgress = () => {
    if (!progress) return;
    progress.textContent = "خلصت " + arNum(done) + " من " + arNum(section.items.length);
  };

  list.replaceChildren();

  section.items.forEach((item, index) => {
    const total = Math.max(1, Number(item.count) || 1);
    const key = adhkarReadyKey(adhkarReadyIndex, index);
    const stored = store.left[key];
    let left = typeof stored === "number" ? stored : total;
    if (left <= 0) done++;

    const card = knowledgeElement("article", "dhikr-card");

    const text = knowledgeElement("p", "dhikr-text", item.text || "");
    const meta = knowledgeElement("div", "dhikr-meta");
    if (item.source) meta.appendChild(knowledgeElement("span", "dhikr-source", item.source));
    meta.appendChild(knowledgeElement("span", "dhikr-count", "×" + arNum(total)));

    const counter = knowledgeElement("button", "dhikr-counter", "");
    counter.type = "button";
    counter.setAttribute("aria-label", "اضغط لعدّ الذكر");

    const paintCounter = value => {
      counter.textContent = value <= 0 ? "تم ✓" : arNum(value);
      counter.classList.toggle("is-done", value <= 0);
      card.classList.toggle("is-done", value <= 0);
    };
    paintCounter(left);

    counter.addEventListener("click", () => {
      const fresh = adhkarProgressStore();
      const current = typeof fresh.left[key] === "number" ? fresh.left[key] : total;
      const next = current <= 0 ? total : current - 1;
      fresh.left[key] = next;
      adhkarSaveProgress(fresh);

      if (current > 0 && next === 0) done++;
      if (current === 0 && next === total) done--;
      paintCounter(next);
      paintProgress();
    });

    card.append(text, meta, counter);
    list.appendChild(card);
  });

  paintProgress();
}

const adhkarReadyReset = el("adhkarReadyReset");
if (adhkarReadyReset) {
  adhkarReadyReset.addEventListener("click", () => {
    if (adhkarReadyIndex === null) return;
    const sections = adhkarReadySections();
    const section = sections && sections[adhkarReadyIndex];
    if (!section) return;

    const store = adhkarProgressStore();
    section.items.forEach((item, index) => {
      delete store.left[adhkarReadyKey(adhkarReadyIndex, index)];
    });
    adhkarSaveProgress(store);
    renderAdhkarReady();
  });
}

function renderAdhkarTabs() {
  const box = el("adhkarTabs");
  if (!box) return;

  const items = adhkarItems();
  const titles = items ? items.map(item => item.title) : ADHKAR_FALLBACK_TITLES;
  const readySections = adhkarReadySections();

  box.replaceChildren();

  const bookTabs = () => {
    const row = document.createElement("div");
    row.className = "adhkar-tabs-row is-book-row";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "adhkar-tab is-book-back";
    back.textContent = "→ رجوع للأذكار";
    back.addEventListener("click", () => {
      adhkarReadyIndex = 0;
      adhkarChapterIndex = null;
      renderAdhkarTabs();
      renderAdhkarView();
    });
    row.appendChild(back);

    titles.forEach((title, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "adhkar-tab is-book" + (index === adhkarTabIndex ? " active" : "");
      button.textContent = title;
      button.addEventListener("click", () => {
        adhkarTabIndex = index;
        adhkarChapterIndex = null;
        renderAdhkarTabs();
        renderAdhkarView();
      });
      row.appendChild(button);
    });

    box.appendChild(row);
  };

  if (readySections) {
    // صف واحد: الأذكار الجاهزة + زر صغير للكتاب
    readySections.forEach((section, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "adhkar-tab is-ready" + (adhkarReadyIndex === index ? " active" : "");
      button.textContent = section.title;
      button.addEventListener("click", () => {
        adhkarReadyIndex = index;
        adhkarChapterIndex = null;
        renderAdhkarTabs();
        renderAdhkarView();
      });
      box.appendChild(button);
    });

    const bookToggle = document.createElement("button");
    bookToggle.type = "button";
    bookToggle.className = "adhkar-tab is-book-toggle" + (adhkarReadyIndex === null ? " active" : "");
    bookToggle.textContent = "📖 الكتاب";
    bookToggle.addEventListener("click", () => {
      adhkarReadyIndex = null;
      adhkarChapterIndex = null;
      renderAdhkarTabs();
      renderAdhkarView();
    });
    box.appendChild(bookToggle);

    // تابات الكتاب تظهر بس لما المستخدم يختار الكتاب
    if (adhkarReadyIndex === null) bookTabs();
    return;
  }

  // لو ملف الأذكار الجاهزة مش متاح: الكتاب زي الأول
  titles.forEach((title, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "adhkar-tab" + (index === adhkarTabIndex ? " active" : "");
    button.textContent = title;
    button.addEventListener("click", () => {
      adhkarTabIndex = index;
      adhkarChapterIndex = null;
      renderAdhkarTabs();
      renderAdhkarView();
    });
    box.appendChild(button);
  });
}

function renderAdhkarView() {
  const body = el("adhkarBody");
  if (!body) return;

  const readyBox = el("adhkarReady");
  const saveBtn = el("adhkarSaveBtn");
  const inReady = adhkarReadyIndex !== null;

  if (readyBox) readyBox.hidden = !inReady;
  body.hidden = inReady;
  if (saveBtn) saveBtn.hidden = inReady;

  if (inReady) {
    renderAdhkarReady();
    return;
  }

  const items = adhkarItems();
  const item = items && items[adhkarTabIndex];

  if (!item) {
    body.replaceChildren(knowledgeElement("p", "knowledge-intro", "جارٍ تحميل الأذكار..."));
    return;
  }

  const sections = item.sections || [];

  // باب مفتوح
  if (adhkarChapterIndex !== null && sections[adhkarChapterIndex]) {
    const section = sections[adhkarChapterIndex];
    const wrap = knowledgeElement("div", "reader-inner");

    const back = document.createElement("button");
    back.type = "button";
    back.className = "action-btn adhkar-back";
    back.textContent = "← رجوع لأبواب القسم";
    back.addEventListener("click", () => {
      adhkarChapterIndex = null;
      renderAdhkarView();
    });

    wrap.appendChild(back);
    wrap.appendChild(knowledgeElement("h3", "adhkar-chapter-head", section.heading || ""));

    (section.paragraphs || []).forEach(paragraph => {
      wrap.appendChild(knowledgeElement("p", "knowledge-paragraph", paragraph));
    });

    body.replaceChildren(wrap);
    body.scrollTop = 0;
    return;
  }

  // فهرس الأبواب + بحث
  const wrap = document.createElement("div");
  wrap.className = "adhkar-index";

  const search = document.createElement("input");
  search.type = "search";
  search.className = "adhkar-search";
  search.placeholder = "ابحث في أبواب " + item.title + "...";
  search.setAttribute("aria-label", "بحث في أبواب القسم");

  const count = document.createElement("div");
  count.className = "small adhkar-count";
  count.textContent = arNum(sections.length) + " باب";

  const list = document.createElement("div");
  list.className = "adhkar-chapter-list";

  const paint = value => {
    const term = normalizeArabic(value || "").trim();
    list.replaceChildren();

    sections.forEach((section, index) => {
      const title = section.heading || "باب " + (index + 1);
      if (term && !normalizeArabic(title).includes(term)) return;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "adhkar-chapter-item";
      button.textContent = title;

      button.addEventListener("click", () => {
        adhkarChapterIndex = index;
        renderAdhkarView();
      });

      list.appendChild(button);
    });

    if (!list.children.length) {
      list.appendChild(knowledgeElement("p", "knowledge-intro", "مفيش باب بالاسم ده."));
    }
  };

  search.addEventListener("input", () => paint(search.value));
  paint("");

  wrap.append(search, count, list);
  body.replaceChildren(wrap);
  body.scrollTop = 0;
}

function setupAdhkarTabs() {
  renderAdhkarTabs();
  renderAdhkarView();

  loadAdhkarReady().then(data => {
    if (!data) adhkarReadyIndex = null;
    renderAdhkarTabs();
    renderAdhkarView();
  });

  fetch("adhkar.json")
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (!data || !Array.isArray(data.items)) return;
      adhkarBook = data;
      adhkarTabIndex = 0;
      adhkarChapterIndex = null;
      renderAdhkarTabs();
      renderAdhkarView();
    })
    .catch(() => {
      // مفيش ملف أذكار
    });
}

let adhkarSetupDone = false;
function ensureAdhkarLoaded() {
  if (adhkarSetupDone) return;
  adhkarSetupDone = true;
  setupAdhkarTabs();
}

// ذكر عابر: يظهر لوحده كل دقيقتين ويختفي
const DHIKR_KEY = "temon_dhikr_reminder_v1";
let dhikrEnabled = true;
let dhikrTimer = null;
let dhikrHideTimer = null;
let dhikrIndex = 0;

try {
  const saved = localStorage.getItem(DHIKR_KEY);
  if (saved === "off") dhikrEnabled = false;
} catch (error) {
  dhikrEnabled = true;
}

function showDhikrToast(text) {
  const toast = el("dhikrToast");
  const node = el("dhikrToastText");
  if (!toast || !node) return;

  node.textContent = text;
  toast.hidden = false;

  clearTimeout(dhikrHideTimer);
  dhikrHideTimer = setTimeout(hideDhikrToast, 22000);
}

function hideDhikrToast() {
  el("dhikrToast")?.setAttribute("hidden", "");
}

function tryShowDhikr() {
  if (!dhikrEnabled) return;

  // كارت الاسم مفتوح؟ نستنى شوية لحد ما يتقفل
  const card = el("nameCard");
  if (card && !card.hidden) {
    clearTimeout(dhikrTimer);
    dhikrTimer = setTimeout(tryShowDhikr, 120000);
    return;
  }

  // بوب أب الجوهرة ظاهر؟ الذكر يستنى
  if (typeof jawharToastVisible === "function" && jawharToastVisible()) {
    clearTimeout(dhikrTimer);
    dhikrTimer = setTimeout(tryShowDhikr, 60000);
    return;
  }

  if (adhkar.length) {
    showDhikrToast(adhkar[dhikrIndex % adhkar.length]);
    dhikrIndex += 1;
  }

  scheduleDhikr();
}

function scheduleDhikr() {
  clearTimeout(dhikrTimer);
  if (!dhikrEnabled) return;

  const delay = 120000;

  dhikrTimer = setTimeout(tryShowDhikr, delay);
}

function setupDhikrReminder() {
  const box = el("dhikrReminder");
  if (box) {
    box.checked = dhikrEnabled;
    box.addEventListener("change", () => {
      dhikrEnabled = box.checked;
      try {
        localStorage.setItem(DHIKR_KEY, dhikrEnabled ? "on" : "off");
      } catch (error) {
        // مش مشكلة
      }
      if (!dhikrEnabled) {
        hideDhikrToast();
        clearTimeout(dhikrTimer);
      } else {
        scheduleDhikr();
      }
    });
  }

  el("dhikrToastClose")?.addEventListener("click", () => {
    hideDhikrToast();
    clearTimeout(dhikrHideTimer);
  });

  scheduleDhikr();
}

setupDhikrReminder();


// ==========================================
// 25) حفظ مكان القراءة (localStorage)
// ==========================================

const READ_MARKS_KEY = "temon_read_marks_v1";
const READ_MARKS_MAX = 12;

function readMarksList() {
  try {
    const raw = localStorage.getItem(READ_MARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function writeMarksList(list) {
  try {
    localStorage.setItem(READ_MARKS_KEY, JSON.stringify(list.slice(0, READ_MARKS_MAX)));
  } catch (error) {
    // مش مشكلة
  }
}

function markStamp() {
  const now = cairoNow();
  return arDigits(now.day) + " " + MONTHS_AR[now.month - 1] + " " + arDigits(now.year) + " — " + formatArabicTime(now.hour, now.minute);
}

function saveReadMark(mark) {
  const list = readMarksList().filter(item => item.id !== mark.id);
  list.unshift(mark);
  writeMarksList(list);
  renderContinueReading();
  paintResumeBars();
}

function findReadMark(id) {
  return readMarksList().find(item => item.id === id) || null;
}

function latestReadMark(prefix) {
  return readMarksList().find(item => String(item.id).indexOf(prefix) === 0) || null;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitUntil(check, timeout) {
  const limit = Date.now() + (timeout || 8000);
  while (Date.now() < limit) {
    if (check()) return true;
    await sleep(150);
  }
  return false;
}

// ---- القرآن ----

function currentQuranPlace() {
  const list = el("ayatList");
  if (!list || !currentSurah) return null;

  const boxes = [...list.querySelectorAll(".ayah")];
  if (!boxes.length) return null;

  const listTop = list.getBoundingClientRect().top;
  const first = boxes.find(box => box.getBoundingClientRect().bottom > listTop + 12) || boxes[0];
  const ayah = (currentAyahs || []).find(item => String(item.number) === first.dataset.globalAyah);

  return {
    globalAyah: first.dataset.globalAyah,
    ayahInSurah: ayah ? ayah.numberInSurah : null,
    scrollTop: list.scrollTop
  };
}

function saveQuranMark() {
  const place = currentQuranPlace();
  if (!place) {
    showSiteAlert("مفيش سورة مفتوحة", "افتح سورة الأول وبعدين احفظ مكانك.", "📍");
    return;
  }

  const label = surahDisplayName(currentSurah.name) + (place.ayahInSurah ? " — الآية " + arDigits(place.ayahInSurah) : "");

  saveReadMark({
    id: "quran",
    kind: "quran",
    label: label,
    sub: markStamp(),
    data: { surah: currentSurah.number, surahName: currentSurah.name, globalAyah: place.globalAyah, scrollTop: place.scrollTop }
  });

  showSiteAlert("اتحفظ مكانك", label + " — ترجع له في أي وقت من «متابعة القراءة».", "📍");
}

async function restoreQuranMark(mark) {
  if (!mark || !mark.data) return;

  const select = el("surahSelect");
  if (!select) return;

  select.value = String(mark.data.surah);
  el("loadSurahBtn")?.click();

  const list = el("ayatList");
  await waitUntil(() => list && list.querySelectorAll(".ayah").length > 0, 12000);
  await sleep(250);

  const box = [...list.querySelectorAll(".ayah")].find(item => String(item.dataset.globalAyah) === String(mark.data.globalAyah));

  if (box) {
    const listRect = list.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    list.scrollTop += (boxRect.top - listRect.top) - 12;
  } else {
    list.scrollTop = mark.data.scrollTop || 0;
  }
}

// ---- الأذكار ----

function saveAdhkarMark() {
  const items = adhkarItems();
  const item = items && items[adhkarTabIndex];
  if (!item) return;

  const section = adhkarChapterIndex !== null ? (item.sections || [])[adhkarChapterIndex] : null;
  const label = item.title + (section ? " — " + (section.heading || "") : " — فهرس الأبواب");
  const body = el("adhkarBody");

  saveReadMark({
    id: "adhkar:" + adhkarTabIndex + ":" + adhkarChapterIndex,
    kind: "adhkar",
    label: label,
    sub: markStamp(),
    data: { tab: adhkarTabIndex, chapter: adhkarChapterIndex, scrollTop: body ? body.scrollTop : 0 }
  });

  showSiteAlert("اتحفظ مكانك", label, "📍");
}

function restoreAdhkarMark(mark) {
  if (!mark || !mark.data) return;

  adhkarTabIndex = mark.data.tab || 0;
  adhkarChapterIndex = (mark.data.chapter === null || mark.data.chapter === undefined) ? null : mark.data.chapter;

  renderAdhkarTabs();
  renderAdhkarView();

  const body = el("adhkarBody");
  if (body) {
    setTimeout(() => {
      body.scrollTop = mark.data.scrollTop || 0;
    }, 120);
  }
}

// ---- لوحة القراءة (الكتب وزاد المسلم) ----

function readerChapterHeading() {
  const head = el("readerBody")?.querySelector("h2, h3");
  return head ? head.textContent.trim() : "";
}

function saveReaderMark() {
  const body = el("readerBody");
  if (!body) return;

  if (readerMode === "book") {
    const meta = bookMeta(currentBookKey);
    if (!meta) return;

    const partTitle = bookPartTitle(meta, currentBookPart);
    const heading = readerChapterHeading();
    const label = meta.title + (partTitle ? " — " + partTitle : "") + (heading ? " — " + heading : "");

    saveReadMark({
      id: "reader:book:" + currentBookKey + ":" + currentBookPart + ":" + currentBookChapter,
      kind: "reader",
      label: label,
      sub: markStamp(),
      data: { mode: "book", key: currentBookKey, part: currentBookPart, chapter: currentBookChapter, scrollTop: body.scrollTop }
    });

    showSiteAlert("اتحفظ مكانك", label, "📍");
    return;
  }

  if (readerMode === "knowledge") {
    const heading = readerChapterHeading();
    const label = heading || "زاد المسلم";

    saveReadMark({
      id: "reader:knowledge:" + currentKnowledgeTab + ":" + currentKnowledgeIndex,
      kind: "reader",
      label: label,
      sub: markStamp(),
      data: { mode: "knowledge", tab: currentKnowledgeTab, index: currentKnowledgeIndex, scrollTop: body.scrollTop }
    });

    showSiteAlert("اتحفظ مكانك", label, "📍");
    return;
  }

  showSiteAlert("الحفظ مش متاح هنا", "الحفظ شغال في القرآن والكتب وأبواب زاد المسلم والأذكار.", "📍");
}

async function restoreReaderMark(mark) {
  if (!mark || !mark.data) return;

  const data = mark.data;

  if (data.mode === "book") {
    await openBook(data.key, data.chapter, data.part);
    const body = el("readerBody");
    await waitUntil(() => body && body.querySelector(".reader-inner"), 12000);
    await sleep(200);
    if (body) body.scrollTop = data.scrollTop || 0;
    return;
  }

  if (data.mode === "knowledge") {
    showSiteSection("knowledgeSection");
    const tabButton = document.querySelector('.knowledge-tab[data-tab="' + data.tab + '"]');
    if (tabButton) tabButton.click();
    await sleep(150);
    showKnowledgeDetail(data.tab, data.index);
    const body = el("readerBody");
    await sleep(250);
    if (body) body.scrollTop = data.scrollTop || 0;
  }
}

// ---- شريط «كمّل من حيث وقفت» ----

function paintResumeBar(bar, mark) {
  if (!bar) return;

  if (!mark) {
    bar.hidden = true;
    return;
  }

  const text = bar.querySelector(".resume-text");
  if (text) text.textContent = "كمّل من حيث وقفت — " + mark.label;

  bar.dataset.markId = mark.id;
  bar.hidden = false;

  const go = bar.querySelector(".resume-go");
  const close = bar.querySelector(".resume-close");

  if (go && !go.dataset.bound) {
    go.dataset.bound = "1";
    go.addEventListener("click", () => {
      const target = findReadMark(bar.dataset.markId);
      if (!target) {
        bar.hidden = true;
        return;
      }
      bar.hidden = true;
      restoreReadMark(target);
    });
  }

  if (close && !close.dataset.bound) {
    close.dataset.bound = "1";
    close.addEventListener("click", () => {
      bar.hidden = true;
    });
  }
}

function paintResumeBars() {
  paintResumeBar(el("quranResume"), findReadMark("quran"));
  paintResumeBar(el("adhkarResume"), latestReadMark("adhkar:"));
  paintResumeBar(el("readerResume"), latestReadMark("reader:"));
}

function restoreReadMark(mark) {
  if (!mark) return;

  if (mark.kind === "quran") {
    showSiteSection("quranSection");
    restoreQuranMark(mark);
    return;
  }

  if (mark.kind === "adhkar") {
    showSiteSection("adhkarSection");
    restoreAdhkarMark(mark);
    return;
  }

  if (mark.kind === "reader") {
    restoreReaderMark(mark);
  }
}

// ---- قسم «متابعة القراءة» في المكتبة ----

function renderContinueReading() {
  const box = el("continueReading");
  if (!box) return;

  const marks = readMarksList();

  if (!marks.length) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }

  box.replaceChildren();
  box.hidden = false;

  const title = document.createElement("h3");
  title.className = "continue-title";
  title.textContent = "متابعة القراءة";
  box.appendChild(title);

  marks.slice(0, 5).forEach(mark => {
    const row = document.createElement("div");
    row.className = "continue-row";

    const info = document.createElement("div");
    info.className = "continue-info";

    const label = document.createElement("div");
    label.className = "continue-label";
    label.textContent = mark.label;

    const sub = document.createElement("div");
    sub.className = "small continue-sub";
    sub.textContent = mark.sub || "";

    info.append(label, sub);

    const go = document.createElement("button");
    go.type = "button";
    go.className = "continue-go";
    go.textContent = "رجوع";
    go.addEventListener("click", () => restoreReadMark(mark));

    row.append(info, go);
    box.appendChild(row);
  });
}

el("quranSaveBtn")?.addEventListener("click", saveQuranMark);
el("readerSaveBtn")?.addEventListener("click", saveReaderMark);
el("adhkarSaveBtn")?.addEventListener("click", saveAdhkarMark);

document.addEventListener("click", event => {
  const button = event.target.closest ? event.target.closest(".adhkar-save") : null;
  if (button) saveAdhkarMark();
});

renderContinueReading();
paintResumeBars();

// أول ما الصفحة تحمّل، نظهر شريط الرجوع لأحدث مكان
setTimeout(paintResumeBars, 1500);

/* ===== PWA: تثبيت التطبيق + service worker ===== */
(function () {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
        .then(function (registration) {
          // نشيك على نسخة جديدة على طول ومن غير ما نستنى كاش المتصفح
          try { registration.update(); } catch (error) {}
        })
        .catch(function () {});
    });
  }

  var deferredPrompt = null;
  var btn = document.getElementById("installBtn");

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    if (btn) {
      btn.textContent = "✅ التطبيق متثبّت";
      btn.disabled = true;
    }
  });

  if (!btn) return;

  function showInstructions() {
    var ua = navigator.userAgent || "";
    var ios = /iPhone|iPad|iPod/i.test(ua);
    var text = ios
      ? "من سفاري: زرار المشاركة ⤴️ ← «إضافة إلى الشاشة الرئيسية» ← إضافة."
      : "من كروم: قائمة ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».";
    if (typeof showSiteAlert === "function") {
      showSiteAlert("ثبّت التطبيق", text, "📲");
    } else {
      alert(text);
    }
  }

  btn.addEventListener("click", async function () {
    if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
      if (typeof showSiteAlert === "function") {
        showSiteAlert("التطبيق متثبّت", "إنت فاتحه من الشاشة الرئيسية دلوقتي.", "✅");
      }
      return;
    }
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch (err) {
        showInstructions();
      }
      return;
    }
    showInstructions();
  });
})();


// ==========================================
// 27) تبويب الفتاوى: بحث بالمعنى في فتاوى أهل العلم
// ==========================================

if (!SITE_SECTIONS.includes("fatwaSection")) SITE_SECTIONS.push("fatwaSection");

const FATWA_DIR = "fatawa/";
const FATWA_MAX_RESULTS = 12;

// كلمات بنفس المعنى عشان البحث يلاقي الفتوى لو الكلمة نفسها مش مكتوبة
const FATWA_SYNONYM_GROUPS = [
  ["سجائر", "سيجارة", "سجارة", "تدخين", "دخان", "شيشة", "معسل", "فيب", "سجائر"],
  ["مخدرات", "حشيش", "بانجو", "كبتاجون", "ترامادول", "هيروين", "كوكايين"],
  ["خمر", "مسكر", "شرب", "سكر", "بيرة", "ويسكي"],
  ["ربا", "فائدة", "فوائد", "بنك", "بنوك", "قرض", "تمويل"],
  ["زكاة", "زكاه", "صدقة", "صدقه", "تبرع", "تبرعات"],
  ["صلاة", "صلاه", "فرض", "فريضة", "نافلة", "سنة"],
  ["وضوء", "طهارة", "طهاره", "غسل", "استنجاء"],
  ["صيام", "صوم", "صائم", "فطر", "افطار", "سحور", "رمضان"],
  ["حج", "عمرة", "عمره", "طواف", "إحرام", "احرام"],
  ["زواج", "نكاح", "خطبة", "خطبه", "عقد", "مهر", "زوج"],
  ["طلاق", "تطليق", "خلع", "عدة", "عده", "نفقة", "نفقه"],
  ["ميراث", "ارث", "إرث", "تركة", "تركه", "وصية", "وصيه", "فرائض"],
  ["موسيقى", "اغاني", "أغاني", "غناء", "معازف", "أناشيد", "اناشيد"],
  ["تصوير", "صور", "صورة", "صوره", "كاميرا", "فيديو"],
  ["حجاب", "نقاب", "خمار", "عباءة", "عبايه", "لباس", "ثياب"],
  ["لحية", "لحيه", "شعر", "حلق", "تقصير"],
  ["عقيدة", "عقيده", "توحيد", "شرك", "بدعة", "بدعه", "كفر", "إيمان", "ايمان"],
  ["تأمين", "تامين", "شركة", "اسهم", "أسهم", "بورصة", "استثمار"],
  ["عمل", "وظيفة", "وظيفه", "راتب", "اجازة", "إجازة", "توظيف"],
  ["عقيقة", "عقيقه", "ذبح", "أضحية", "اضحية", "هدي", "نسك"],
  ["عيد", "جمعة", "جمعه", "خطيب", "خطبة الجمعة"],
  ["جن", "سحر", "حسد", "عين", "رقية", "رقيه", "مس"],
  ["توبة", "توبه", "استغفار", "ذنب", "ذنوب", "كفارة", "كفاره"],
  ["والدين", "والد", "والده", "أب", "ام", "بر", "صلة", "صله"],
  ["جهاد", "قتال", "نفير", "هجرة", "هجره"],
  ["ميت", "جنازة", "جنازه", "دفن", "قبر", "تعزية"],
  ["يمين", "حلف", "قسم", "كفارة اليمين"],
  ["ماء", "وضوء", "نجاسة", "نجاسه", "بول", "دم"],
  ["بورصة", "تداول", "عملات", "بيتكوين", "ذهب", "فضة"],
  ["مواريث", "وصايا", "وقف", "أوقاف", "اوقاف"],
  ["جوال", "هاتف", "موبايل", "تليفون", "جوالة"],
  ["إنترنت", "انترنت", "سوشيال", "واتساب", "فيسبوك", "تويتر", "تيك توك"],
  ["بنطال", "سروال", "ملابس", "لباس", "ثياب", "زي"],
  ["سيارة", "مركبة", "عربية", "تاكسي"],
  ["سفر", "مطار", "طيران", "تذكرة", "تذكره"],
  ["مدرسة", "جامعة", "دراسة", "تعليم", "طالب"]
];

const FATWA_STOP_WORDS = new Set([
  "هل", "ما", "ماذا", "من", "في", "على", "عن", "الى", "إلى", "هو", "هي",
  "انا", "أنا", "انت", "نحن", "لو", "اذا", "إذا", "ثم", "او", "أو", "و",
  "يا", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي", "الذين", "ان", "أن",
  "كان", "كانت", "يكون", "مع", "كل", "بعد", "قبل", "حتى", "قد", "لا", "ما",
  "شيء", "شي", "حكم", "حكمه", "حكمها", "يجوز", "جائز", "حرام", "حلال"
]);

let fatwaSearchIndex = null;
let fatwaSearchLoading = null;
let fatwaMetaIndex = null;
let fatwaChunkCache = new Map();
let fatwaSynonymMap = null;
let fatwaActiveScholar = "all";

function fatwaStripArticle(word) {
  const prefixes = ["بال", "وال", "كال", "فال", "ال", "لل"];

  for (const prefix of prefixes) {
    if (!word.startsWith(prefix)) continue;

    const rest = word.slice(prefix.length);
    if (rest.length >= 3) return rest;
  }

  return word;
}

function fatwaNormalizeTokens(text) {
  return normalizeArabic(text)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(word => word.length > 1)
    .map(fatwaStripArticle)
    .filter(word => word.length > 1);
}

function fatwaBuildSynonymMap() {
  const map = new Map();

  FATWA_SYNONYM_GROUPS.forEach(group => {
    const words = group.map(word => normalizeArabic(word)).filter(Boolean);

    words.forEach(word => {
      const bucket = map.get(word) || new Set();

      words.forEach(other => bucket.add(other));
      map.set(word, bucket);
    });
  });

  return map;
}

function fatwaSynonymsFor(word) {
  if (!fatwaSynonymMap) fatwaSynonymMap = fatwaBuildSynonymMap();

  const bucket = fatwaSynonymMap.get(word);
  return bucket ? [...bucket] : [];
}

function fatwaLoadIndex() {
  if (fatwaSearchIndex) return Promise.resolve(fatwaSearchIndex);
  if (fatwaSearchLoading) return fatwaSearchLoading;

  fatwaSearchLoading = Promise.all([
    fetch(FATWA_DIR + "search.json").then(response => response.json()),
    fetch(FATWA_DIR + "index.json").then(response => response.json()).catch(() => null)
  ])
    .then(([search, meta]) => {
      const docs = search.map(entry => {
        const titleTokens = new Set(fatwaNormalizeTokens(entry.t));
        const allTokens = new Set([...titleTokens, ...fatwaNormalizeTokens(entry.q)]);

        return {
          s: entry.s,
          i: entry.i,
          t: entry.t,
          q: entry.q,
          titleTokens,
          allTokens,
          titleNorm: normalizeArabic(entry.t)
        };
      });

      fatwaSearchIndex = docs;
      fatwaMetaIndex = meta;
      fatwaSearchLoading = null;
      return docs;
    })
    .catch(error => {
      fatwaSearchLoading = null;
      throw error;
    });

  return fatwaSearchLoading;
}

function fatwaScoreDoc(doc, terms, phrase) {
  let score = 0;
  let matched = 0;

  terms.forEach((group, position) => {
    // أول كلمة في السؤال هي موضوعه غالبًا، فبنوزنها أعلى
    const weight = position === 0 ? 1.6 : 1;
    let hit = 0;

    group.forEach(term => {
      if (doc.titleTokens.has(term)) hit = Math.max(hit, 3);
      else if (doc.allTokens.has(term)) hit = Math.max(hit, 2);
      else if (term.length > 3) {
        // بس لو كلمة السؤال هي بداية كلمة أطول في الفتوى (زي «زكاة» و«زكوات»)
        for (const token of doc.allTokens) {
          if (token.length > term.length && token.length - term.length <= 3 && token.startsWith(term)) {
            hit = Math.max(hit, 1);
            break;
          }
        }
      }
    });

    if (hit > 0) {
      matched += 1;
      score += hit * weight;
    }
  });

  if (!matched) return 0;

  // لو كل كلمات السؤال اتلقت، الفتوى أقرب بكتير
  score += matched * 4;

  if (phrase && phrase.length > 5 && doc.titleNorm.includes(phrase)) score += 8;

  return score;
}

function fatwaSearch(query) {
  const normalized = normalizeArabic(query || "").trim();
  if (normalized.length < 3) return [];

  const words = normalized.split(/\s+/).filter(word => word.length > 1).map(fatwaStripArticle);
  const contentWords = words.filter(word => !FATWA_STOP_WORDS.has(word));
  const baseWords = contentWords.length ? contentWords : words;

  const terms = baseWords.map(word => [word, ...fatwaSynonymsFor(word)]);

  const hits = [];

  fatwaSearchIndex.forEach(doc => {
    if (fatwaActiveScholar !== "all" && doc.s !== fatwaActiveScholar) return;

    const score = fatwaScoreDoc(doc, terms, normalized);
    if (score > 0) hits.push({ doc, score });
  });

  hits.sort((a, b) => b.score - a.score);

  return hits.slice(0, FATWA_MAX_RESULTS);
}

function fatwaScholarName(key) {
  const scholar = (fatwaMetaIndex?.scholars || []).find(item => item.k === key);
  if (scholar) return scholar.name;

  return key === "baz" ? "ابن باز" : key === "uth" ? "ابن عثيمين" : key === "faw" ? "الفوزان" : "الشيخ";
}

function fatwaSnippet(doc) {
  const text = (doc.q || doc.t || "").replace(/\s+/g, " ").trim();
  return text.length > 190 ? text.slice(0, 190) + "…" : text;
}

function fatwaChunkFile(doc) {
  return doc.s + "-" + Math.floor(doc.i / 1000) + ".json";
}

async function fatwaLoadEntry(doc) {
  const file = fatwaChunkFile(doc);

  if (!fatwaChunkCache.has(file)) {
    const data = await fetch(FATWA_DIR + file).then(response => response.json());
    fatwaChunkCache.set(file, data);
  }

  const chunk = fatwaChunkCache.get(file);
  return chunk[doc.i % 1000] || null;
}

function fatwaRenderResults(hits) {
  const box = el("fatwaResults");
  if (!box) return;

  box.replaceChildren();

  hits.forEach(({ doc }) => {
    const card = knowledgeElement("div", "fatwa-result");

    const head = knowledgeElement("div", "fatwa-result-head");
    head.append(
      knowledgeElement("span", "fatwa-scholar", "الشيخ " + fatwaScholarName(doc.s)),
      knowledgeElement("h3", "fatwa-title", doc.t)
    );

    const snippet = knowledgeElement("p", "fatwa-snippet", fatwaSnippet(doc));

    const favId = "fatwa:" + doc.s + ":" + doc.i;
    const favBtn = knowledgeElement("button", "action-btn fatwa-fav", "☆");
    favBtn.type = "button";
    const syncFatwaFav = () => {
      const on = favoriteHas("fatwa", favId);
      favBtn.textContent = on ? "★" : "☆";
      favBtn.classList.toggle("is-on", on);
      favBtn.title = on ? "إزالة من المفضلة" : "حفظ الفتوى في المفضلة";
    };
    favBtn.addEventListener("click", () => {
      favoriteToggle({
        type: "fatwa",
        id: favId,
        scholar: doc.s,
        index: doc.i,
        title: doc.t,
        sub: "الشيخ " + fatwaScholarName(doc.s)
      });
      syncFatwaFav();
    });
    syncFatwaFav();
    head.append(favBtn);

    const toggle = knowledgeElement("button", "action-btn fatwa-open", "اقرأ الفتوى");
    toggle.type = "button";

    const body = knowledgeElement("div", "fatwa-answer");
    body.hidden = true;

    toggle.addEventListener("click", async () => {
      if (!body.hidden) {
        body.hidden = true;
        toggle.textContent = "اقرأ الفتوى";
        return;
      }

      body.hidden = false;
      toggle.textContent = "إخفاء الفتوى";

      if (body.dataset.loaded === "true") return;

      body.textContent = "جارٍ تحميل الفتوى...";

      try {
        const entry = await fatwaLoadEntry(doc);

        if (!entry) {
          body.textContent = "تعذر تحميل نص الفتوى. جرّب تاني.";
          return;
        }

        body.replaceChildren();

        if (entry.q && entry.q !== doc.t) {
          body.appendChild(knowledgeElement("p", "fatwa-question", "السؤال: " + entry.q));
        }

        body.appendChild(knowledgeElement("p", "fatwa-text", entry.a));

        if (entry.l) {
          const link = document.createElement("a");
          link.href = entry.l;
          link.target = "_blank";
          link.rel = "noopener";
          link.className = "fatwa-link";
          link.textContent = "الفتوى على الموقع الرسمي";
          body.appendChild(link);
        }

        body.dataset.loaded = "true";
      } catch (error) {
        console.warn("تعذر تحميل الفتوى:", error);
        body.textContent = "تعذر تحميل نص الفتوى. جرّب تاني.";
      }
    });

    card.append(head, snippet, toggle, body);
    box.appendChild(card);
  });
}

async function fatwaRunSearch() {
  const input = el("fatwaQuery");
  const status = el("fatwaStatus");
  const results = el("fatwaResults");
  if (!input || !results) return;

  const query = input.value.trim();

  if (query.length < 3) {
    message(status, "اكتب سؤال كامل شوية عشان نلاقي أقرب فتوى.");
    return;
  }

  message(status, "بندوّر...");
  results.replaceChildren();

  try {
    await fatwaLoadIndex();
  } catch (error) {
    message(status, "تعذر تحميل قاعدة الفتاوى. اتأكد من النت وجرّب تاني.");
    return;
  }

  const hits = fatwaSearch(query);

  if (!hits.length) {
    message(status, "مفيش فتوى قريبة من السؤال ده. جرّب كلمات تانية، أو اسأل أهل العلم في بلدك.");
    return;
  }

  message(status, "أقرب " + hits.length + " فتوى للسؤال اللي كتبته:");
  fatwaRenderResults(hits);
}

function fatwaSetupFilters() {
  const box = el("fatwaFilters");
  if (!box) return;

  const options = [
    { key: "all", label: "الكل" },
    { key: "baz", label: "الشيخ ابن باز" },
    { key: "uth", label: "الشيخ ابن عثيمين" },
    { key: "faw", label: "الشيخ الفوزان" }
  ];

  box.replaceChildren();

  options.forEach(option => {
    const button = knowledgeElement("button", "fatwa-chip", option.label);
    button.type = "button";
    button.classList.toggle("is-on", option.key === fatwaActiveScholar);

    button.addEventListener("click", () => {
      fatwaActiveScholar = option.key;
      box.querySelectorAll(".fatwa-chip").forEach(chip => chip.classList.remove("is-on"));
      button.classList.add("is-on");

      if (el("fatwaQuery")?.value.trim().length >= 3) fatwaRunSearch();
    });

    box.appendChild(button);
  });
}

function setupFatwaTab() {
  fatwaSetupFilters();

  el("fatwaSearchBtn")?.addEventListener("click", fatwaRunSearch);

  el("fatwaQuery")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      fatwaRunSearch();
    }
  });
}

setupFatwaTab();


// ==========================================
// 28) تبويب «التاريخ الإسلامي»: البداية والنهاية (فترات) وسير أعلام النبلاء
// ==========================================

const HISTORY_PERIODS = [
  {
    key: "hist-pre",
    file: "books/hist-pre.json",
    title: "ما قبل الهجرة",
    subtitle: "بدء الخلق وقصص الأنبياء وأخبار بني إسرائيل، ثم السيرة النبوية كاملة إلى الهجرة",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-madina",
    file: "books/hist-madina.json?v=2",
    title: "العهد المدني — عشر سنين في المدينة",
    subtitle: "سنوات ١–١٠هـ: بناء المسجد والمؤاخاة، بدر وأحد والخندق، الحديبية، خيبر، فتح مكة، تبوك، وحجة الوداع",
    author: "ابن كثير — البداية والنهاية (ت شيري)"
  },
  {
    key: "hist-bakr",
    file: "books/hist-bakr.json",
    title: "خلافة أبي بكر الصديق",
    subtitle: "سنتا ١١–١٣هـ: بيعة أبي بكر، حروب الردة، جمع القرآن، الفتوحات، ووفاته",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-omar",
    file: "books/hist-omar.json",
    title: "خلافة عمر بن الخطاب",
    subtitle: "سنتا ١٣–٢٣هـ: الفتوحات الكبرى، الدواوين، التاريخ الهجري، ووفاته",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-othman",
    file: "books/hist-othman.json",
    title: "خلافة عثمان بن عفان",
    subtitle: "سنتا ٢٣–٣٥هـ: جمع الناس على المصحف، الفتوحات، الفتنة، ووفاته",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-ali",
    file: "books/hist-ali.json",
    title: "خلافة علي بن أبي طالب",
    subtitle: "سنتا ٣٥–٤٠هـ: الجمل وصفين والنهروان، ووفاته",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-umawi2",
    file: "books/hist-umawi2.json",
    title: "الدولة الأموية",
    subtitle: "سنوات ٤١–١٣١هـ: من خلافة معاوية إلى سقوط الدولة الأموية، سنة بسنة",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-abbasid",
    file: "books/hist-abbasid.json",
    title: "الدولة العباسية",
    subtitle: "سنوات ١٣٢–٦٥٥هـ: من قيام الدولة العباسية إلى سقوط بغداد، سنة بسنة",
    author: "ابن كثير — البداية والنهاية"
  },
  {
    key: "hist-late",
    file: "books/hist-late.json",
    title: "بعد سقوط بغداد إلى سنة ٧٦٨هـ",
    subtitle: "سنوات ٦٥٦–٧٦٨هـ: دولة المماليك والغزو المغولي وما بعدهم، سنة بسنة",
    author: "ابن كثير — البداية والنهاية"
  }
];

const SIYAR_PARTS = [
  { key: "siyar-1", file: "books/siyar-1.json", title: "سير أعلام النبلاء ١ — السيرة النبوية والخلفاء والصحابة", subtitle: "السيرة النبوية كاملة، ثم سير الخلفاء الراشدين وكبار الصحابة (حتى ترجمة عويم بن ساعدة بن عائش بن قيس الأنصاري)", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-2", file: "books/siyar-2.json", title: "سير أعلام النبلاء ٢ — بقية الطبقة الأولى من كبراء التابعين — الطبقة الثالثة من التابعين", subtitle: "التراجم من «قصة سلمان الفارسي  (ع)» إلى «البطال أبو محمد عبد الله»", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-3", file: "books/siyar-3.json", title: "سير أعلام النبلاء ٣ — الطبقة الرابعة من التابعين — الطبقة التاسعة", subtitle: "التراجم من «قتادة بن دعامة بن قتادة بن عزيز السدوسي  (ع)» إلى «أبو قرة موسى بن طارق الزبيدي  (س)»", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-4", file: "books/siyar-4.json", title: "سير أعلام النبلاء ٤ — الطبقة الحادية عشرة — الطبقة الخامسة عشرة", subtitle: "التراجم من «الخريبي عبد الله بن داود بن عامر بن ربيع  (خ، 4)» إلى «داود بن علي بن خلف البغدادي الظاهري»", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-5", file: "books/siyar-5.json", title: "سير أعلام النبلاء ٥ — الطبقة السادسة عشرة — الطبقة الثانية والعشرون", subtitle: "التراجم من «محمد بن داود بن علي الظاهري» إلى «الخطابي أبو سليمان حمد بن محمد بن إبراهيم»", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-6", file: "books/siyar-6.json", title: "سير أعلام النبلاء ٦ — الطبقة الثالثة والعشرون — الطبقة الثلاثون", subtitle: "التراجم من «ابن مندة أبو عبد الله محمد بن إسحاق بن محمد» إلى «القرطبي أبو بكر يحيى بن سعدون بن تمام»", author: "الذهبي — سير أعلام النبلاء" },
  { key: "siyar-7", file: "books/siyar-7.json", title: "سير أعلام النبلاء ٧ — الطبقة الحادية والثلاثون — الطبقة الخامسة والثلاثون", subtitle: "التراجم من «البطائحي أبو الحسن علي بن عساكر» إلى «المنصور نور الدين علي ابن المعز أيبك التركي التركماني»", author: "الذهبي — سير أعلام النبلاء" }
];

SIYAR_PARTS.forEach(part => {
  if (!LIBRARY_BOOKS.some(book => book.key === part.key)) {
    LIBRARY_BOOKS.push({ ...part, hidden: true });
  }
});

// كل فترة بتتفتح في لوحة القراءة زي أي كتاب، بس مش بتظهر في شبكة المكتبة
HISTORY_PERIODS.forEach(period => {
  if (!LIBRARY_BOOKS.some(book => book.key === period.key)) {
    LIBRARY_BOOKS.push({
      key: period.key,
      file: period.file,
      title: period.title,
      subtitle: period.subtitle,
      author: period.author,
      hidden: true
    });
  }
});

function buildHistoryTab(container) {
  currentKnowledgeTab = "history";
  currentKnowledgeIndex = 0;
  container.replaceChildren();
  container.scrollTop = 0;

  const heading = knowledgeElement("h2", "knowledge-heading", "التاريخ الإسلامي");
  const intro = knowledgeElement(
    "p",
    "knowledge-intro",
    "فترات على ترتيب «البداية والنهاية» لابن كثير: من خلافة أبي بكر إلى الدول والعصور، وكل فترة بتفتح فصولها سنة بسنة."
  );

  const agesHeading = knowledgeElement("h3", "knowledge-subheading", "العصور والفترات");
  const grid = knowledgeElement("div", "knowledge-grid");

  HISTORY_PERIODS.forEach(period => {
    const card = knowledgeElement("button", "knowledge-item");
    card.type = "button";
    card.style.textAlign = "right";
    card.style.fontFamily = "inherit";

    card.append(
      knowledgeElement("h3", "", period.title),
      knowledgeElement("p", "", period.subtitle)
    );

    card.addEventListener("click", () => {
      openBook(period.key, 0);
    });

    grid.appendChild(card);
  });

  container.append(heading, intro, agesHeading, grid);

  const siyarHeading = knowledgeElement("h3", "knowledge-subheading", "سير أعلام النبلاء — طبقات الذهبي");
  const siyarIntro = knowledgeElement(
    "p",
    "knowledge-intro",
    "الكتاب مرتب على خمس وثلاثين طبقة من بدء الإسلام إلى سنة ٧٠٠هـ، مع السيرة النبوية وسير الخلفاء الراشدين في أوله، ومقسّم على سبعة أجزاء."
  );
  const siyarGrid = knowledgeElement("div", "knowledge-grid");

  SIYAR_PARTS.forEach(part => {
    const card = knowledgeElement("button", "knowledge-item");
    card.type = "button";
    card.style.textAlign = "right";
    card.style.fontFamily = "inherit";
    card.append(
      knowledgeElement("h3", "", part.title),
      knowledgeElement("p", "", part.subtitle)
    );
    card.addEventListener("click", () => {
      openBook(part.key, 0);
    });
    siyarGrid.appendChild(card);
  });

  container.append(siyarHeading, siyarIntro, siyarGrid);
}


// ==========================================
// 29) سطر المصدر لما حد ينسخ نص من كتاب
// ==========================================

function bookSourceLine(node) {
  if (!node) return "";

  const title = (node.dataset.bookTitle || "").trim();
  const author = (node.dataset.bookAuthor || "").trim();
  const page = (node.dataset.bookPage || "").trim();

  if (!title) return "";

  const titleParts = title.split(" — ");
  const authorParts = author.split(" — ");
  const authorName = authorParts[0] || "";
  const workName = authorParts[1] || "";
  const titleName = titleParts[0] || title;

  let name = titleName;
  if (workName && !titleName.includes(workName)) name = workName + " — " + titleName;

  const parts = [];
  if (name) parts.push(authorName ? name + " — " + authorName : name);

  if (page && page.includes("/")) {
    const [volume, pageNumber] = page.split("/");
    parts.push("المجلد " + arNum(volume) + "، صفحة " + arNum(pageNumber));
  }

  return "\n\n—— المصدر: " + parts.join(" — ") + " ——";
}

document.addEventListener("copy", event => {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;

  const body = el("readerBody");
  if (!body || !body.contains(selection.anchorNode)) return;

  const anchor = selection.anchorNode.nodeType === 1
    ? selection.anchorNode
    : selection.anchorNode.parentElement;
  const paragraph = anchor ? anchor.closest(".knowledge-paragraph") : null;

  const line = bookSourceLine(paragraph);
  if (!line || !event.clipboardData) return;

  event.clipboardData.setData("text/plain", selection.toString() + line);
  event.preventDefault();
});


// ==========================================
// 31) المفضلة: كتب وفتاوى
// ==========================================

const FAV_KEY = "jawaher_favorites_v1";
let favorites = [];

try {
  const stored = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
  if (Array.isArray(stored)) favorites = stored;
} catch (error) {
  favorites = [];
}

function favoriteSave() {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.warn("تعذر حفظ المفضلة:", error);
  }
  favoriteRender();
}

function favoriteHas(type, id) {
  return favorites.some(item => item.type === type && item.id === id);
}

function favoriteToggle(entry) {
  const index = favorites.findIndex(item => item.type === entry.type && item.id === entry.id);

  if (index >= 0) {
    favorites.splice(index, 1);
  } else {
    favorites.unshift({ ...entry, at: Date.now() });
  }

  favoriteSave();
}

function favoriteRemove(id) {
  favorites = favorites.filter(item => item.id !== id);
  favoriteSave();
}

function favoriteOpen(entry) {
  if (entry.type === "book") {
    showSiteSection("librarySection");
    openBook(entry.key, entry.index, entry.part);
    return;
  }

  if (entry.type === "fatwa") {
    showSiteSection("fatwaSection");
    const input = el("fatwaQuery");
    if (input) {
      input.value = entry.title;
      input.dispatchEvent(new Event("input"));
    }
    fatwaActiveScholar = "all";
    fatwaRunSearch();
  }
}

function favoriteRender() {
  const list = el("favoriteList");
  if (!list) return;

  list.replaceChildren();

  const empty = el("favoriteEmpty");
  if (empty) empty.hidden = favorites.length > 0;

  favorites.forEach(entry => {
    const card = knowledgeElement("div", "knowledge-item favorite-card");

    const title = knowledgeElement("h3", "", entry.title || "");
    const sub = knowledgeElement("p", "", entry.sub || "");

    const open = knowledgeElement("button", "action-btn", "افتح");
    open.type = "button";
    open.addEventListener("click", () => favoriteOpen(entry));

    const remove = knowledgeElement("button", "action-btn favorite-remove", "×");
    remove.type = "button";
    remove.title = "إزالة من المفضلة";
    remove.addEventListener("click", () => favoriteRemove(entry.id));

    const actions = knowledgeElement("div", "favorite-actions");
    actions.append(open, remove);

    card.append(title, sub, actions);
    list.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", favoriteRender);
if (document.readyState !== "loading") favoriteRender();


// ==========================================
// 32) أذكار الوقت: الصباح والمساء تطلع لوحدها
// ==========================================

const TIME_ADHKAR_KEY = "jawaher_time_adhkar_dismissed";

function timeAdhkarPeriod(hour) {
  if (hour >= 4 && hour < 11) return "morning";
  if (hour >= 16 && hour < 21) return "evening";
  return null;
}

function timeAdhkarDismissedKey(period) {
  const now = new Date();
  return now.toISOString().slice(0, 10) + ":" + period;
}

function refreshTimeAdhkar(forceHour) {
  const box = el("timeAdhkar");
  const text = el("timeAdhkarText");
  if (!box || !text) return null;

  const hour = typeof forceHour === "number" ? forceHour : new Date().getHours();
  const period = timeAdhkarPeriod(hour);

  if (!period) {
    box.hidden = true;
    return null;
  }

  let dismissed = "";
  try {
    dismissed = localStorage.getItem(TIME_ADHKAR_KEY) || "";
  } catch (error) {
    dismissed = "";
  }

  if (dismissed === timeAdhkarDismissedKey(period)) {
    box.hidden = true;
    return period;
  }

  text.textContent = period === "morning"
    ? "صباح الخير — دول أذكار الصباح، خد دقيقتين واقرأها."
    : "المساء قرّب — دول أذكار المساء، خد دقيقتين واقرأها.";

  box.dataset.period = period;
  box.hidden = false;
  return period;
}

const timeAdhkarOpen = el("timeAdhkarOpen");
if (timeAdhkarOpen) {
  timeAdhkarOpen.addEventListener("click", () => {
    showSiteSection("adhkarSection");
    const tabIndex = (adhkarItems() || []).findIndex(item => (item.title || "").includes("الصباح والمساء"));
    if (tabIndex >= 0) {
      adhkarTabIndex = tabIndex;
      adhkarChapterIndex = null;
      if (typeof renderAdhkarTabs === "function") renderAdhkarTabs();
      if (typeof renderAdhkarView === "function") renderAdhkarView();
    }
    el("adhkarSection")?.scrollIntoView({ block: "start" });
  });
}

const timeAdhkarClose = el("timeAdhkarClose");
if (timeAdhkarClose) {
  timeAdhkarClose.addEventListener("click", () => {
    const box = el("timeAdhkar");
    const period = box?.dataset.period;
    if (period) {
      try {
        localStorage.setItem(TIME_ADHKAR_KEY, timeAdhkarDismissedKey(period));
      } catch (error) {
        console.warn("تعذر حفظ إغلاق أذكار الوقت:", error);
      }
    }
    if (box) box.hidden = true;
  });
}

refreshTimeAdhkar();
setInterval(() => refreshTimeAdhkar(), 15 * 60 * 1000);


// ==========================================
// 33) الورد اليومي وخطة ختم القرآن
// ==========================================

const WARD_KEY = "jawaher_ward_plan_v1";
const WARD_POS_KEY = "jawaher_ward_pos_v1";
const QURAN_PAGE_COUNT = 604;

let wardPlan = null;
let wardDay = 1;
let wardRestored = false;
let wardPosReady = false;
let wardQuran = null;   // [{ number, name, ayahs: [{ n, t }] }]
let wardPages = null;   // [[سورة، آية], ...] بدايات الصفحات

try {
  wardPlan = JSON.parse(localStorage.getItem(WARD_KEY) || "null");
} catch (error) {
  wardPlan = null;
}

function wardTodayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

function wardSavePos(idx) {
  if (!wardPlan) return;
  try {
    localStorage.setItem(WARD_POS_KEY, JSON.stringify({
      plan: wardPlan.start,
      day: wardDay,
      idx: Number(idx) || 0
    }));
  } catch (error) {
    // مفيش تخزين؟ نكمل عادي
  }
}

function wardReadPos() {
  try {
    return JSON.parse(localStorage.getItem(WARD_POS_KEY) || "null");
  } catch (error) {
    return null;
  }
}

function wardSave() {
  try {
    localStorage.setItem(WARD_KEY, JSON.stringify(wardPlan));
  } catch (error) {
    console.warn("تعذر حفظ خطة الورد:", error);
  }
  wardRender();
}

// توزيع الصفحات على الأيام: كل يوم نفس العدد، والباقي على الأيام الأولى
function wardPagesPerDay(days) {
  const total = Math.max(1, Math.min(604, Number(days) || 30));
  const per = Math.floor(QURAN_PAGE_COUNT / total);
  const extra = QURAN_PAGE_COUNT - per * total;
  return { total, per, extra };
}

function wardDayRange(day) {
  const { per, extra } = wardPagesPerDay(wardPlan.days);
  const index = Math.max(1, Math.min(wardPlan.days, day));
  const startPage = 1 + (index - 1) * per + Math.min(index - 1, extra);
  const count = per + (index <= extra ? 1 : 0);
  return { startPage, endPage: startPage + count - 1, count };
}

function wardStartPlan(days) {
  const { total } = wardPagesPerDay(days);
  wardPlan = { start: wardTodayKey(), days: total, done: {} };
  wardDay = 1;
  wardSave();
}

function wardLoadQuran() {
  if (wardQuran) return Promise.resolve(wardQuran);
  return fetch("quran/quran-uthmani.json")
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (!data) return null;
      wardQuran = Object.keys(data).map(key => ({
        number: Number(key),
        name: data[key].name,
        ayahs: (data[key].ayahs || []).map(ayah => ({ n: ayah.n, t: ayah.t }))
      })).sort((a, b) => a.number - b.number);
      return wardQuran;
    })
    .catch(() => null);
}

function wardLoadPages() {
  if (wardPages) return Promise.resolve(wardPages);
  return fetch("quran/pages.json")
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data && Array.isArray(data.pages)) wardPages = data.pages;
      return wardPages;
    })
    .catch(() => null);
}

function wardRenderAyahs(reader) {
  reader.replaceChildren();

  const surahs = wardQuran;
  const pages = wardPages;
  if (!surahs || !pages) {
    reader.appendChild(knowledgeElement("p", "small", "جارٍ تحميل نص القرآن..."));
    return;
  }

  const { startPage, endPage } = wardDayRange(wardDay);
  const startRef = pages[startPage - 1];
  const endRef = endPage < pages.length ? pages[endPage] : null;

  const frag = document.createDocumentFragment();
  let ayahIndex = 0;
  const startSurah = startRef[0];
  const endSurah = endRef ? endRef[0] : surahs.length;

  for (let s = startSurah; s <= endSurah; s++) {
    const surah = surahs[s - 1];
    if (!surah) continue;

    const fromAyah = s === startSurah ? startRef[1] : 1;
    let toAyah = surah.ayahs.length;
    if (endRef && s === endRef[0]) toAyah = endRef[1] - 1;
    if (toAyah < fromAyah) continue;

    const block = document.createElement("div");
    block.className = "ward-surah";

    const head = document.createElement("div");
    head.className = "ward-surah-head";
    head.textContent = surah.name;
    block.appendChild(head);

    // البسملة أول السورة (ماعدا التوبة، وماعدا لو بدأنا من نص السورة)
    const isBasmalaAyah = surah.number !== 1 && surah.number !== 9 && fromAyah === 1;
    const body = document.createElement("p");
    body.className = "ward-ayat";

    if (isBasmalaAyah) {
      const basmala = document.createElement("span");
      basmala.className = "ward-basmala";
      basmala.textContent = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
      body.appendChild(basmala);
    }

    for (let a = fromAyah; a <= toAyah; a++) {
      const ayah = surah.ayahs[a - 1];
      if (!ayah) continue;
      if (surah.number === 1 && a === 1) {
        // الفاتحة: البسملة آية أولى، نعرضها عادية
      }
      const text = document.createElement("span");
      text.className = "ward-ayah";
      text.dataset.idx = String(ayahIndex);
      ayahIndex += 1;
      text.textContent = ayah.t + " ";
      body.appendChild(text);

      const mark = document.createElement("span");
      mark.className = "ward-ayah-num";
      mark.textContent = arNum(a);
      body.appendChild(mark);
      body.appendChild(document.createTextNode(" "));
    }

    block.appendChild(body);
    frag.appendChild(block);
  }

  reader.appendChild(frag);

  wardPosReady = false;
  const saved = wardReadPos();
  if (saved && saved.plan === wardPlan.start && Number(saved.day) === wardDay && Number(saved.idx) > 0) {
    const target = reader.querySelector('.ward-ayah[data-idx="' + Number(saved.idx) + '"]');
    if (target) {
      setTimeout(() => {
        try { target.scrollIntoView({ block: "center" }); } catch (error) {}
        setTimeout(() => { wardPosReady = true; }, 500);
      }, 200);
      return;
    }
  }
  wardPosReady = true;
}

// بنسجّل آخر مكان وقف عنده في الورد (اليوم + أول آية ظاهرة)
let wardPosTimer = 0;
function wardTrackScroll() {
  if (!wardPlan || !wardPosReady || wardPosTimer) return;
  wardPosTimer = setTimeout(() => {
    wardPosTimer = 0;
    const reader = el("wardReader");
    if (!reader) return;
    const nodes = reader.querySelectorAll(".ward-ayah[data-idx]");
    if (!nodes.length) return;
    let idx = 0;
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > 150) { idx = Number(node.dataset.idx) || 0; break; }
    }
    wardSavePos(idx);
  }, 400);
}

window.addEventListener("scroll", wardTrackScroll, { passive: true });
const wardScrollHost = el("readerCol");
if (wardScrollHost) wardScrollHost.addEventListener("scroll", wardTrackScroll, { passive: true });

function wardStop() {
  wardPlan = null;
  wardDay = 1;
  wardRestored = false;
  try {
    localStorage.removeItem(WARD_KEY);
    localStorage.removeItem(WARD_POS_KEY);
  } catch (error) {
    console.warn("تعذر إيقاف الورد:", error);
  }
  // أي صوت شغال يقف مع إيقاف الورد
  try {
    document.querySelectorAll("audio").forEach(node => {
      try { node.pause(); } catch (error) {}
    });
  } catch (error) {}
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (error) {}
  wardRender();
}

function wardRender() {
  const setup = el("wardSetup");
  const body = el("wardBody");
  const intro = el("wardIntro");
  if (!setup || !body) return;

  if (!wardPlan) {
    setup.hidden = false;
    body.hidden = true;
    if (intro) intro.textContent = "اختار عدد الأيام، والموقع يقسّم المصحف (٦٠٤ صفحة) عليهم بالتساوي — والأيام الأولى تاخد صفحة زيادة لو فيه باقي. وتقرا نص ورد كل يوم هنا.";
    return;
  }

  setup.hidden = true;
  body.hidden = false;

  if (!wardRestored) {
    wardRestored = true;
    const saved = wardReadPos();
    if (saved && saved.plan === wardPlan.start && saved.day) {
      wardDay = Math.max(1, Math.min(wardPlan.days, Number(saved.day) || 1));
    }
  }

  const total = wardPlan.days;
  const doneCount = Object.keys(wardPlan.done || {}).length;
  const range = wardDayRange(wardDay);

  if (intro) intro.textContent = "خطتك: ختم القرآن في " + arNum(total) + " يوم، بدأت " + wardPlan.start + ".";

  const title = el("wardDayTitle");
  if (title) title.textContent = "اليوم " + arNum(wardDay) + " من " + arNum(total);

  const pagesLabel = el("wardDayPages");
  if (pagesLabel) {
    pagesLabel.textContent = range.count === 1
      ? "صفحة " + arNum(range.startPage)
      : "الصفحات " + arNum(range.startPage) + "–" + arNum(range.endPage);
  }

  const bar = el("wardBar");
  if (bar) bar.style.width = Math.round((doneCount / total) * 100) + "%";

  const rangeLine = el("wardRange");
  if (rangeLine) rangeLine.textContent = "خلصت " + arNum(doneCount) + " من " + arNum(total) + " يوم.";

  const doneBtn = el("wardDone");
  const isDone = Boolean(wardPlan.done && wardPlan.done[wardDay]);
  if (doneBtn) {
    doneBtn.textContent = isDone ? "خلصت ورد اليوم ده ✓" : "خلّصت ورد اليوم ده";
    doneBtn.classList.toggle("is-done", isDone);
  }

  const prev = el("wardPrev");
  const next = el("wardNext");
  if (prev) prev.disabled = wardDay <= 1;
  if (next) next.disabled = wardDay >= total;

  wardLoadQuran();
  wardLoadPages();
  Promise.all([wardLoadQuran(), wardLoadPages()]).then(() => {
    const reader = el("wardReader");
    if (reader) wardRenderAyahs(reader);
  });
}

function wardGo(step) {
  if (!wardPlan) return;
  wardDay = Math.max(1, Math.min(wardPlan.days, wardDay + step));
  wardSavePos(0);
  wardRender();
  const card = el("wardCard");
  if (card) card.scrollIntoView({ block: "start", behavior: "smooth" });
}

el("wardStart")?.addEventListener("click", () => {
  const days = Number(el("wardDays")?.value) || 30;
  wardStartPlan(days);
});

el("wardDone")?.addEventListener("click", () => {
  if (!wardPlan) return;
  wardPlan.done = wardPlan.done || {};
  if (wardPlan.done[wardDay]) delete wardPlan.done[wardDay];
  else wardPlan.done[wardDay] = true;
  wardSave();
});

el("wardPrev")?.addEventListener("click", () => wardGo(-1));
el("wardNext")?.addEventListener("click", () => wardGo(1));

el("wardReset")?.addEventListener("click", wardStop);

wardRender();

// ==========================================
// لمسات الواجهة: ظهور تدريجي، زر للأعلى، انتقال المفضلة، انتقال الأقسام
// ==========================================
function setupUiPolish() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ١) ظهور تدريجي للبطاقات والبلوكات اللي تحت الشاشة وهي نازلة
  if (!reduce && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

    const selector = [
      ".reader-col .card",
      ".reader-col .book-card",
      ".reader-col .hadith-card",
      ".reader-col .favorite-card",
      ".reader-col .contact-card",
      ".reader-col .library-grid > *",
      ".reader-col .ayat-list > *"
    ].join(", ");

    const scanReveals = () => {
      document.querySelectorAll(selector).forEach(node => {
        if (node.classList.contains("reveal") || node.hidden || node.offsetParent === null) return;
        if (node.getBoundingClientRect().top > window.innerHeight * 0.85) {
          node.classList.add("reveal");
          observer.observe(node);
        }
      });
    };

    scanReveals();
    window.scanReveals = scanReveals;
    window.addEventListener("scroll", () => {
      if (window.__revealTick) return;
      window.__revealTick = setTimeout(() => { window.__revealTick = 0; scanReveals(); }, 400);
    }, { passive: true });
  }

  // ٢) زر العودة للأعلى
  const toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.id = "toTopBtn";
  toTop.setAttribute("aria-label", "العودة للأعلى");
  toTop.textContent = "↑";
  document.body.appendChild(toTop);

  // الموقع بيسكرول جوّه عمود القراءة على الديسكتوب، فبنتابع الاتنين
  const readerColumn = el("readerCol");

  const syncToTop = () => {
    const scrolled = window.scrollY > 240 || (readerColumn ? readerColumn.scrollTop > 240 : false);
    toTop.classList.toggle("is-in", scrolled);
  };

  toTop.addEventListener("click", () => {
    const behavior = reduce ? "auto" : "smooth";
    window.scrollTo({ top: 0, behavior });
    if (readerColumn) readerColumn.scrollTo({ top: 0, behavior });
  });

  window.addEventListener("scroll", syncToTop, { passive: true });
  if (readerColumn) readerColumn.addEventListener("scroll", syncToTop, { passive: true });
  syncToTop();

  // ٣) نبضة عند الحفظ في المفضلة
  document.addEventListener("click", event => {
    const button = event.target.closest && event.target.closest(".book-fav, .fatwa-fav");
    if (!button || reduce) return;
    button.classList.remove("pop");
    void button.offsetWidth;
    button.classList.add("pop");
  }, true);

  // ٤) انتقال ناعم عند تغيير القسم
  const originalShow = window.showSiteSection;
  if (typeof originalShow === "function" && !reduce) {
    window.showSiteSection = function (id) {
      originalShow(id);
      const node = document.getElementById(id);
      if (!node) return;
      node.classList.remove("is-entering");
      void node.offsetWidth;
      node.classList.add("is-entering");
      setTimeout(() => node.classList.remove("is-entering"), 500);
      if (window.scanReveals) setTimeout(window.scanReveals, 60);
    };
  }
}

setupUiPolish();

// ==========================================
// شاشة الافتتاح: بتقفل أول ما الصفحة تجهز (وفي شبكة أمان في CSS)
// ==========================================
function setupBootScreen() {
  const screen = el("bootScreen");
  if (!screen) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const minShow = reduce ? 200 : 900;
  const started = performance.now();

  const done = () => {
    screen.classList.add("is-done");
    setTimeout(() => screen.remove(), 900);
  };

  const finish = () => {
    const left = Math.max(0, minShow - (performance.now() - started));
    setTimeout(done, left);
  };

  if (document.readyState === "complete") finish();
  else window.addEventListener("load", finish, { once: true });

  // لو حصل أي حاجة عطّلت التحميل، الشاشة متقعدش أكتر من ٤ ثواني
  setTimeout(done, 4000);
}

setupBootScreen();

// ---------- التقويم: هجري حسب مكان المستخدم ----------
// جداول أوائل الشهور المعلنة رسميًا لكل بلد. المفتاح سنة-شهر هجري، والقيمة أول يوم ميلادي.
const HIJRI_SOURCES = {
  EG: {
    name: "تقويم دار الإفتاء المصرية",
    pending: "توقع فلكي — لسه دار الإفتاء ما أعلنتش الشهر ده",
    months: { "1448-7": "2026-12-10" }
  },
  SA: {
    name: "تقويم أم القرى",
    pending: "تقويم أم القرى",
    months: {}
  }
};
const HIJRI_DEFAULT_NAME = "تقويم أم القرى (تقديري — اتبع إعلان بلدك)";

const TZ_COUNTRY = {
  "Africa/Cairo": "EG",
  "Asia/Riyadh": "SA", "Asia/Mecca": "SA", "Asia/Jeddah": "SA", "Asia/Medina": "SA",
  "Asia/Dubai": "AE", "Asia/Kuwait": "KW", "Asia/Qatar": "QA", "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM", "Asia/Amman": "JO", "Asia/Beirut": "LB", "Asia/Damascus": "SY",
  "Asia/Baghdad": "IQ", "Asia/Gaza": "PS", "Asia/Hebron": "PS", "Africa/Casablanca": "MA",
  "Africa/Algiers": "DZ", "Africa/Tunis": "TN", "Africa/Tripoli": "LY", "Africa/Khartoum": "SD",
  "Europe/Istanbul": "TR", "Asia/Karachi": "PK", "Asia/Kolkata": "IN", "Asia/Dhaka": "BD",
  "Asia/Jakarta": "ID", "Asia/Kuala_Lumpur": "MY", "Africa/Lagos": "NG"
};

const CAL_WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; // السبت أول الأسبوع
let calAnchor = null; // { year, month } هجري

function inEgyptBox(lat, lng) {
  return lat >= 22 && lat <= 31.7 && lng >= 24.6 && lng <= 36.95;
}

// نفس اللوكيشن اللي المواقيت بتستخدمه
function calendarCountry() {
  try {
    const place = typeof prayerPlace !== "undefined" ? prayerPlace : null;

    if (place && place.geo && inEgyptBox(place.lat, place.lng)) return "EG";

    const metaTz = prayerTimings && prayerTimings.meta ? prayerTimings.meta.timezone : null;
    const tz = metaTz || (Intl.DateTimeFormat().resolvedOptions().timeZone || "");

    if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
    if (tz.indexOf("Africa/Cairo") === 0) return "EG";

    // مدن الموقع كلها مصرية، فلو مفيش موقع شخصي نفترض مصر
    if (!place || !place.geo) return "EG";
    return "";
  } catch (error) {
    return "EG";
  }
}

function hijriBase(date) {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "Africa/Cairo"
    }).formatToParts(date);
    const pick = type => {
      const hit = parts.find(part => part.type === type);
      return hit ? parseInt(hit.value, 10) : 0;
    };
    const day = pick("day");
    const month = pick("month");
    const year = pick("year");
    if (day && month && year) return { day: day, month: month, year: year };
  } catch (error) {
    // لو المتصفح مش عارف أم القرى نرجع للحساب الاحتياطي
  }
  const f = hijriFallback(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return { day: f.day, month: f.month, year: f.year };
}

function calAddDays(date, days) {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

function calNoon(year, month, day) {
  return new Date(year, month, day, 12, 0, 0, 0);
}

function calToday() {
  const now = cairoNow();
  return calNoon(now.year, now.month - 1, now.day);
}

function calParseISO(value) {
  const parts = String(value).split("-");
  return calNoon(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function calSourceMonths(country) {
  const source = HIJRI_SOURCES[country];
  return source && source.months ? source.months : {};
}

// أول يوم ميلادي للشهر الهجري: من الجدول الرسمي لو موجود، وإلا حساب فلكي
function hijriMonthStart(year, month, country) {
  const table = calSourceMonths(country);
  const declared = table[year + "-" + month];
  if (declared) return calParseISO(declared);

  const today = calToday();
  const base = hijriBase(today);
  const shift = (year - base.year) * 12 + (month - base.month);
  let guess = calAddDays(today, Math.round(shift * 29.5306));

  for (let i = 0; i < 100; i++) {
    const h = hijriBase(guess);
    if (h.year === year && h.month === month && h.day === 1) return guess;
    const cmp = (h.year - year) * 12 + (h.month - month);
    if (cmp > 0 || (cmp === 0 && h.day > 1)) guess = calAddDays(guess, -1);
    else guess = calAddDays(guess, 1);
  }

  return guess;
}

function hijriMonthLength(year, month, country) {
  const start = hijriMonthStart(year, month, country);
  const next = month === 12
    ? hijriMonthStart(year + 1, 1, country)
    : hijriMonthStart(year, month + 1, country);
  return Math.round((next.getTime() - start.getTime()) / 86400000);
}

function hijriOfDate(date, country) {
  const base = hijriBase(date);
  const candidates = [
    { year: base.year, month: base.month },
    { year: base.month === 1 ? base.year - 1 : base.year, month: base.month === 1 ? 12 : base.month - 1 },
    { year: base.month === 12 ? base.year + 1 : base.year, month: base.month === 12 ? 1 : base.month + 1 }
  ];

  for (const candidate of candidates) {
    const start = hijriMonthStart(candidate.year, candidate.month, country);
    const diff = Math.round((date.getTime() - start.getTime()) / 86400000);
    if (diff >= 0 && diff < 31) {
      return { day: diff + 1, month: candidate.month, year: candidate.year };
    }
  }

  return base;
}

function calendarSourceLabel(country, year, month) {
  const source = HIJRI_SOURCES[country];
  if (!source) return HIJRI_DEFAULT_NAME;
  const declared = source.months && source.months[year + "-" + month];
  return declared ? source.name : (source.pending || HIJRI_DEFAULT_NAME);
}

function renderCalendar() {
  const grid = el("calGrid");
  if (!grid) return;

  const country = calendarCountry();
  const today = calToday();
  const todayH = hijriOfDate(today, country);

  const hijriLine = el("calTodayHijri");
  if (hijriLine) {
    hijriLine.textContent = arDigits(todayH.day) + " " + (HIJRI_MONTHS_AR[todayH.month - 1] || "") + " " + arDigits(todayH.year) + " هـ";
  }

  const gregLine = el("calTodayGreg");
  if (gregLine) {
    gregLine.textContent = WEEKDAYS_AR[today.getDay()] + " " + arDigits(today.getDate()) + " " + MONTHS_AR[today.getMonth()] + " " + arDigits(today.getFullYear()) + " م";
  }

  if (!calAnchor) calAnchor = { year: todayH.year, month: todayH.month };

  const start = hijriMonthStart(calAnchor.year, calAnchor.month, country);
  const length = hijriMonthLength(calAnchor.year, calAnchor.month, country);
  const monthName = HIJRI_MONTHS_AR[calAnchor.month - 1] || "";

  const title = el("calTitle");
  if (title) title.textContent = monthName + " " + arDigits(calAnchor.year) + " هـ";

  const sourceLine = el("calSource");
  if (sourceLine) sourceLine.textContent = calendarSourceLabel(country, todayH.year, todayH.month);

  const monthSource = el("calMonthSource");
  if (monthSource) monthSource.textContent = calendarSourceLabel(country, calAnchor.year, calAnchor.month);

  const table = calSourceMonths(country);
  const startDeclared = !!table[calAnchor.year + "-" + calAnchor.month];
  const nextRef = calAnchor.month === 12
    ? { year: calAnchor.year + 1, month: 1 }
    : { year: calAnchor.year, month: calAnchor.month + 1 };
  const endDeclared = !!table[nextRef.year + "-" + nextRef.month];
  const firstEstimated = startDeclared ? (endDeclared ? length + 1 : length) : 1;

  const note = el("calNote");
  if (note) {
    const last = calAddDays(start, length - 1);
    let noteText = "من " + arDigits(start.getDate()) + " " + MONTHS_AR[start.getMonth()] +
      " إلى " + arDigits(last.getDate()) + " " + MONTHS_AR[last.getMonth()] + " " + arDigits(last.getFullYear()) + " م";
    if (firstEstimated <= length) noteText += startDeclared ? " — آخر الشهر تقديري" : " — الشهر ده تقديري";
    note.textContent = noteText;
  }

  const legend = el("calLegend");
  if (legend) {
    if (firstEstimated <= length) {
      legend.hidden = false;
      legend.textContent = startDeclared
        ? "الأيام بالإطار المتقطّع تقديرية: دار الإفتاء أعلنت بداية الشهر بس، ونهايته لسه ما اتعلنتش."
        : "الأيام بالإطار المتقطّع تقديرية: الشهر ده لسه دار الإفتاء ما أعلنتش بدايته، والتواريخ محسوبة فلكيًا.";
    } else {
      legend.hidden = true;
      legend.textContent = "";
    }
  }

  grid.innerHTML = "";

  CAL_WEEK_ORDER.forEach(day => {
    const head = document.createElement("div");
    head.className = "cal-weekday";
    head.textContent = WEEKDAYS_AR[day];
    grid.appendChild(head);
  });

  const offset = CAL_WEEK_ORDER.indexOf(start.getDay());
  for (let i = 0; i < offset; i++) {
    const blank = document.createElement("div");
    blank.className = "cal-cell is-blank";
    grid.appendChild(blank);
  }

  for (let i = 0; i < length; i++) {
    const cursor = calAddDays(start, i);
    const cell = document.createElement("div");
    const isToday =
      cursor.getFullYear() === today.getFullYear() &&
      cursor.getMonth() === today.getMonth() &&
      cursor.getDate() === today.getDate();
    const isEstimated = (i + 1) >= firstEstimated;
    cell.className = "cal-cell" + (isToday ? " is-today" : "") + (isEstimated ? " is-est" : "");

    const big = document.createElement("strong");
    big.textContent = arDigits(i + 1);

    const small = document.createElement("span");
    small.textContent = arDigits(cursor.getDate());

    cell.append(big, small);
    grid.appendChild(cell);
  }
}

function calendarStep(direction) {
  const year = calAnchor.year;
  const month = calAnchor.month;
  if (direction < 0) {
    calAnchor = month === 1 ? { year: year - 1, month: 12 } : { year: year, month: month - 1 };
  } else {
    calAnchor = month === 12 ? { year: year + 1, month: 1 } : { year: year, month: month + 1 };
  }
  renderCalendar();
}

document.addEventListener("DOMContentLoaded", () => {
  renderCalendar();

  const prev = el("calPrev");
  if (prev) prev.addEventListener("click", () => calendarStep(-1));

  const next = el("calNext");
  if (next) next.addEventListener("click", () => calendarStep(1));

  const now = el("calNow");
  if (now) now.addEventListener("click", () => {
    const country = calendarCountry();
    const h = hijriOfDate(calToday(), country);
    calAnchor = { year: h.year, month: h.month };
    renderCalendar();
  });
});

// ---------- اتجاه الشاشة: الموبايل المثبّت طول، والتابلت حر ----------
function deviceShortSide() {
  try {
    const screenW = Number(window.screen && window.screen.width) || 0;
    const screenH = Number(window.screen && window.screen.height) || 0;
    if (screenW && screenH) return Math.min(screenW, screenH);
  } catch (error) {
    // لو مفيش أبعاد شاشة نرجع لعرض النافذة
  }
  return window.innerWidth;
}

function applyOrientationPolicy() {
  try {
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (!standalone) return;

    const orientation = window.screen && window.screen.orientation;
    if (!orientation || typeof orientation.lock !== "function") return;

    // الأبعاد الفيزيائية للشاشة (أقصر ضلع) هي اللي بتفرّق الموبايل عن التابلت،
    // مش عرض النافذة: تابلت في وضع الطول عرضه ممكن يبقى أقل من ٧٦٨.
    if (deviceShortSide() >= 768) return;

    const result = orientation.lock("portrait");
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch (error) {
    // المتصفح مش داعم لقفل الاتجاه — نسيبها حر من غير أي خطأ
  }
}

document.addEventListener("DOMContentLoaded", applyOrientationPolicy);

// تحميل نصوص الأدعية بعد ما كل الدوال تتعرف
loadDuasText();


// ==========================================
// 40) إضافات: آية اليوم + السنن اليومية + سؤال وجواب + تراجم العلماء
// ==========================================

const EXTRA_ASSET_V = "20261225s";

if (!SITE_SECTIONS.includes("sunanSection")) SITE_SECTIONS.push("sunanSection");

GC_TAB_EVENTS.sunanSection = { path: "tab-sunan", title: "تبويب: السنن اليومية" };


// ---------- آية اليوم ----------

let ayahDayItems = null;
let ayahDayIndex = 0;
let ayahDayLoading = null;

const AYAH_DAY_KEY = "jawaher.ayahDay.v1";

function ayahDayToday() {
  const now = new Date();
  return Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000);
}

function ayahDayReadStore() {
  try {
    const raw = localStorage.getItem(AYAH_DAY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function ayahDayWriteStore() {
  try {
    localStorage.setItem(AYAH_DAY_KEY, JSON.stringify({ day: ayahDayToday(), index: ayahDayIndex }));
  } catch (error) {
    // التخزين مش متاح — الآية هتتغير مع أول تحديث للصفحة
  }
}

function ayahDaySurahName(item) {
  const raw = item && item.name ? item.name : "";
  return typeof cleanSurahName === "function" ? cleanSurahName(raw) : raw;
}

function ayahDayRender() {
  if (!ayahDayItems || !ayahDayItems.length) return;

  const item = ayahDayItems[ayahDayIndex % ayahDayItems.length];
  const text = el("ayahDayText");
  const ref = el("ayahDayRef");
  const open = el("ayahDayOpen");

  if (text) text.textContent = item.t;
  if (ref) ref.textContent = "سورة " + ayahDaySurahName(item) + " — الآية " + arDigits(item.a);
  if (open) open.dataset.surah = String(item.s);
}

function ayahDayInit() {
  if (ayahDayItems) return Promise.resolve(ayahDayItems);
  if (ayahDayLoading) return ayahDayLoading;

  ayahDayLoading = fetch("ayat-day.json?v=" + EXTRA_ASSET_V)
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (!data || !Array.isArray(data.items) || !data.items.length) return null;

      ayahDayItems = data.items;

      const stored = ayahDayReadStore();
      const today = ayahDayToday();

      if (stored && stored.day === today && Number.isInteger(stored.index)) {
        ayahDayIndex = stored.index % ayahDayItems.length;
      } else {
        ayahDayIndex = today % ayahDayItems.length;
        ayahDayWriteStore();
      }

      ayahDayRender();
      return ayahDayItems;
    })
    .catch(() => {
      ayahDayLoading = null;
      return null;
    });

  return ayahDayLoading;
}

function ayahDayNext() {
  if (!ayahDayItems || !ayahDayItems.length) return;

  if (ayahDayItems.length > 1) {
    let next = ayahDayIndex;
    while (next === ayahDayIndex) next = Math.floor(Math.random() * ayahDayItems.length);
    ayahDayIndex = next;
  }

  ayahDayWriteStore();
  ayahDayRender();
}

async function ayahDayOpenSurah() {
  const open = el("ayahDayOpen");
  const surah = Number(open && open.dataset.surah);
  if (!surah) return;

  if (typeof ensureQuranLoaded === "function") {
    try {
      await ensureQuranLoaded();
    } catch (error) {
      // لو النص مش محمّل، الزرار مش هيعمل حاجة
    }
  }

  const select = el("surahSelect");
  if (!select) return;

  select.value = String(surah);
  el("loadSurahBtn")?.click();
}

el("ayahDayNew")?.addEventListener("click", ayahDayNext);
el("ayahDayOpen")?.addEventListener("click", ayahDayOpenSurah);


// ---------- السنن اليومية ----------

const SUNAN_GROUPS = [
  { key: "sabah", title: "أذكار الصباح", source: "أذكار الصباح" },
  { key: "masa", title: "أذكار المساء", source: "أذكار المساء" },
  { key: "nawm", title: "أذكار النوم", source: "أذكار النوم" },
  { key: "salah", title: "أذكار بعد الصلاة", source: "أذكار بعد الصلاة" }
];

const SUNAN_KEY = "jawaher.sunan.v1";

let sunanSections = null;
let sunanActive = SUNAN_GROUPS[0].key;
let sunanLoading = null;
let sunanState = null;

function sunanReadStore() {
  if (sunanState) return sunanState;

  try {
    const raw = localStorage.getItem(SUNAN_KEY);
    sunanState = raw ? JSON.parse(raw) : {};
  } catch (error) {
    sunanState = {};
  }

  if (!sunanState || typeof sunanState !== "object") sunanState = {};
  return sunanState;
}

function sunanWriteStore() {
  try {
    localStorage.setItem(SUNAN_KEY, JSON.stringify(sunanReadStore()));
  } catch (error) {
    // بدون تخزين: العدّاد يشتغل في الصفحة الحالية بس
  }
}

function sunanGroupItems(key) {
  if (!sunanSections) return [];

  const group = SUNAN_GROUPS.find(entry => entry.key === key);
  if (!group) return [];

  const section = sunanSections.find(entry => String(entry.title || "").trim() === group.source);
  return section && Array.isArray(section.items) ? section.items : [];
}

function sunanCount(key, index) {
  const store = sunanReadStore();
  const bucket = store[key] || {};
  return Number(bucket[index]) || 0;
}

function sunanSetCount(key, index, value) {
  const store = sunanReadStore();
  if (!store[key]) store[key] = {};
  store[key][index] = value;
  sunanWriteStore();
}

function sunanRenderTabs() {
  const box = el("sunanTabs");
  if (!box) return;

  box.replaceChildren();

  SUNAN_GROUPS.forEach(group => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sunan-tab" + (group.key === sunanActive ? " active" : "");
    button.textContent = group.title;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", group.key === sunanActive ? "true" : "false");
    button.addEventListener("click", () => {
      sunanActive = group.key;
      sunanRenderTabs();
      sunanRenderList();
    });
    box.appendChild(button);
  });
}

function sunanRenderList() {
  const list = el("sunanList");
  const progress = el("sunanProgress");
  if (!list) return;

  list.replaceChildren();

  const items = sunanGroupItems(sunanActive);

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "جارٍ تحميل الأذكار…";
    list.appendChild(empty);
    return;
  }

  let done = 0;

  items.forEach((item, index) => {
    const target = Math.max(1, Number(item.count) || 1);
    const count = Math.min(sunanCount(sunanActive, index), target);
    const isDone = count >= target;
    if (isDone) done += 1;

    const card = document.createElement("div");
    card.className = "sunan-item" + (isDone ? " is-done" : "");
    card.setAttribute("role", "button");
    card.tabIndex = 0;

    const text = document.createElement("p");
    text.className = "sunan-item-text";
    text.textContent = item.text || "";

    const foot = document.createElement("div");
    foot.className = "sunan-item-foot";

    const source = document.createElement("span");
    source.textContent = item.source ? "المصدر: " + item.source : "";

    const counter = document.createElement("span");
    counter.className = "sunan-count";
    counter.textContent = target > 1 ? arDigits(count) + " / " + arDigits(target) : isDone ? "تم" : "دوس لما تقوله";

    foot.append(source, counter);
    card.append(text, foot);

    const bump = () => {
      const current = Math.min(sunanCount(sunanActive, index), target);
      if (current >= target) return;

      sunanSetCount(sunanActive, index, current + 1);
      sunanRenderList();
    };

    card.addEventListener("click", bump);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        bump();
      }
    });

    list.appendChild(card);
  });

  if (progress) {
    progress.textContent = done === items.length
      ? "خلصت " + arDigits(items.length) + " من " + arDigits(items.length) + " — تقبل الله."
      : "خلصت " + arDigits(done) + " من " + arDigits(items.length);
  }
}

function sunanRender() {
  sunanRenderTabs();
  sunanRenderList();
}

function sunanEnsureLoaded() {
  if (sunanSections) {
    sunanRender();
    return Promise.resolve(sunanSections);
  }
  if (sunanLoading) return sunanLoading;

  sunanLoading = fetch("adhkar-ready.json?v=" + EXTRA_ASSET_V)
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data && Array.isArray(data.sections)) sunanSections = data.sections;
      sunanRender();
      return sunanSections;
    })
    .catch(() => {
      sunanLoading = null;
      return null;
    });

  return sunanLoading;
}

el("sunanReset")?.addEventListener("click", () => {
  sunanState = {};
  sunanWriteStore();
  sunanRenderList();
});


// ---------- سؤال وجواب ----------

let faqItems = null;
let faqLoading = null;

function faqRender() {
  const list = el("faqList");
  if (!list) return;

  list.replaceChildren();

  if (!faqItems || !faqItems.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "تعذّر تحميل الأسئلة. جرّب تحديث الصفحة.";
    list.appendChild(empty);
    return;
  }

  faqItems.forEach(item => {
    const row = document.createElement("div");
    row.className = "faq-item";

    const question = document.createElement("button");
    question.type = "button";
    question.className = "faq-q";
    question.textContent = item.q;

    const answer = document.createElement("p");
    answer.className = "faq-a";
    answer.textContent = item.a || "";
    answer.hidden = true;

    const source = document.createElement("a");
    source.className = "faq-src";
    source.href = item.src && item.src.url ? item.src.url : "#";
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "اقرأ الفتوى كاملة" + (item.src && item.src.name ? " — " + item.src.name : "");
    source.hidden = true;

    question.addEventListener("click", () => {
      const open = answer.hidden;
      answer.hidden = !open;
      source.hidden = !open;
      row.classList.toggle("open", open);
    });

    row.append(question, answer, source);
    list.appendChild(row);
  });
}

function faqEnsureLoaded() {
  if (faqItems) {
    faqRender();
    return Promise.resolve(faqItems);
  }
  if (faqLoading) return faqLoading;

  faqLoading = fetch("faq.json?v=" + EXTRA_ASSET_V)
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data && Array.isArray(data.items)) faqItems = data.items;
      faqRender();
      return faqItems;
    })
    .catch(() => {
      faqLoading = null;
      return null;
    });

  return faqLoading;
}


// ---------- تراجم العلماء ----------

let tarajimItems = null;
let tarajimLoading = null;

function tarajimForAuthor(author) {
  if (!tarajimItems) return null;

  const name = String(author || "").trim();
  return tarajimItems.find(item => Array.isArray(item.authors) && item.authors.includes(name)) || null;
}

function tarajimBooksFor(entry) {
  if (!entry || typeof LIBRARY_BOOKS === "undefined") return [];

  return LIBRARY_BOOKS
    .filter(book => !book.hidden && Array.isArray(entry.authors) && entry.authors.includes(String(book.author || "").trim()))
    .map(book => book.title);
}

function tarajimOpen(entry) {
  if (!entry) return;

  const modal = el("authorModal");
  if (!modal) return;

  const name = el("authorModalName");
  const years = el("authorModalYears");
  const text = el("authorModalText");
  const books = el("authorModalBooks");
  const source = el("authorModalSrc");

  if (name) name.textContent = entry.name || "";
  if (years) years.textContent = entry.years || "";
  if (text) text.textContent = entry.text || "";

  if (books) {
    const titles = tarajimBooksFor(entry);
    books.textContent = titles.length ? "من كتبه في المكتبة: " + titles.join(" — ") : "";
  }

  if (source) {
    if (entry.src && entry.src.url) {
      source.href = entry.src.url;
      source.textContent = "المصدر: " + (entry.src.name || entry.src.url);
      source.hidden = false;
    } else {
      source.hidden = true;
    }
  }

  modal.hidden = false;
  el("authorModalClose")?.focus();
}

function tarajimClose() {
  const modal = el("authorModal");
  if (modal) modal.hidden = true;
}

function tarajimRender() {
  const box = el("tarajimList");
  if (!box) return;

  box.replaceChildren();

  if (!tarajimItems || !tarajimItems.length) {
    const empty = document.createElement("p");
    empty.className = "small";
    empty.textContent = "تعذّر تحميل التراجم. جرّب تحديث الصفحة.";
    box.appendChild(empty);
    return;
  }

  tarajimItems.forEach(entry => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tarajim-chip";
    chip.textContent = entry.name || "";
    chip.addEventListener("click", () => tarajimOpen(entry));
    box.appendChild(chip);
  });
}

function tarajimEnsureLoaded() {
  if (tarajimItems) {
    tarajimRender();
    return Promise.resolve(tarajimItems);
  }
  if (tarajimLoading) return tarajimLoading;

  tarajimLoading = fetch("tarajim.json?v=" + EXTRA_ASSET_V)
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (Array.isArray(data)) tarajimItems = data;
      tarajimRender();
      return tarajimItems;
    })
    .catch(() => {
      tarajimLoading = null;
      return null;
    });

  return tarajimLoading;
}

el("authorModalClose")?.addEventListener("click", tarajimClose);
el("authorModal")?.addEventListener("click", event => {
  if (event.target === el("authorModal")) tarajimClose();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") tarajimClose();
});


// ---------- تشغيل أولي ----------

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    ayahDayInit();
  });
} else {
  ayahDayInit();
}


// ---------- جوهرة اليوم ----------

let jawharaItems = null;
let jawharaLoading = null;

function jawharaToday() {
  const now = new Date();
  return Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000);
}

function jawharaRender() {
  if (!jawharaItems || !jawharaItems.length) return;

  const item = jawharaItems[jawharaToday() % jawharaItems.length];

  const text = el("jawharaText");
  const scholar = el("jawharaScholar");
  const ref = el("jawharaRef");
  const link = el("jawharaLink");

  if (text) text.textContent = item.text;
  if (scholar) scholar.textContent = item.scholar || "";

  if (ref) {
    const bits = [item.book];
    if (item.edition) bits.push(item.edition);
    let place = "";
    if (item.volume) place += "ج" + item.volume;
    if (item.page) place += (place ? " " : "") + "ص" + item.page;
    if (place) bits.push(place);
    ref.textContent = bits.join(" — ");
  }

  if (link) {
    if (item.url) {
      link.href = item.url;
      link.hidden = false;
    } else {
      link.hidden = true;
    }
  }
}

function jawharaInit() {
  if (jawharaItems) {
    jawharaRender();
    return Promise.resolve(jawharaItems);
  }
  if (jawharaLoading) return jawharaLoading;

  jawharaLoading = fetch("jawhar.json?v=" + EXTRA_ASSET_V)
    .then(response => (response.ok ? response.json() : null))
    .then(data => {
      if (data && Array.isArray(data.items)) jawharaItems = data.items;
      jawharaRender();
      return jawharaItems;
    })
    .catch(() => {
      jawharaLoading = null;
      return null;
    });

  return jawharaLoading;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", jawharaInit);
} else {
  jawharaInit();
}


// ---------- بوب أب جوهرة اليوم (نفس آلية بوب أب الذكر) ----------

const JAWHAR_TOAST_CLOSED_KEY = "jawaher.jawharToast.closed";   // في الجلسة بس
const JAWHAR_TOAST_FIRST = 25000;      // أول ظهور بعد التحميل
const JAWHAR_TOAST_INTERVAL = 600000;  // كل ١٠ دقايق
const JAWHAR_TOAST_HIDE = 26000;       // يختفي لوحده بعد كده

let jawharToastTimer = null;
let jawharToastHideTimer = null;

function jawharToastClosed() {
  try {
    return sessionStorage.getItem(JAWHAR_TOAST_CLOSED_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function jawharToastMarkClosed() {
  try {
    sessionStorage.setItem(JAWHAR_TOAST_CLOSED_KEY, "1");
  } catch (error) {
    // مش مشكلة
  }
}

function jawharToastHide() {
  el("jawharToast")?.setAttribute("hidden", "");
  clearTimeout(jawharToastHideTimer);
}

function jawharToastVisible() {
  const toast = el("jawharToast");
  return !!(toast && !toast.hidden);
}

function jawharToastShow() {
  const toast = el("jawharToast");
  const text = el("jawharToastText");
  const ref = el("jawharToastRef");
  if (!toast || !text || !ref) return;

  const item = jawharaItems[jawharaToday() % jawharaItems.length];

  text.textContent = item.text;

  ref.replaceChildren();

  const bits = [item.scholar, item.book];
  let place = "";
  if (item.volume) place += "ج" + item.volume;
  if (item.page) place += (place ? " " : "") + "ص" + item.page;
  if (place) bits.push(place);

  const label = document.createElement("span");
  label.textContent = bits.filter(Boolean).join(" — ") + " ";
  ref.appendChild(label);

  if (item.url) {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "الصفحة";
    ref.appendChild(link);
  }

  toast.hidden = false;

  clearTimeout(jawharToastHideTimer);
  jawharToastHideTimer = setTimeout(jawharToastHide, JAWHAR_TOAST_HIDE);
}

function jawharToastTry() {
  if (jawharToastClosed()) return;
  if (jawharToastVisible()) {
    jawharToastSchedule(JAWHAR_TOAST_INTERVAL);
    return;
  }

  // لو فيه بوب أب ذكر ظاهر دلوقتي: نستنى شوية
  const dhikr = el("dhikrToast");
  if (dhikr && !dhikr.hidden) {
    jawharToastSchedule(60000);
    return;
  }

  // كارت الاسم مفتوح؟ نستنى
  const card = el("nameCard");
  if (card && !card.hidden) {
    jawharToastSchedule(60000);
    return;
  }

  // كارت الجوهرة نفسه ظاهر قدامه في الصفحة؟ مش هنكرر نفس النص في بوب أب
  const jewelCard = el("jawharaDay");
  if (jewelCard && jewelCard.offsetParent !== null) {
    const rect = jewelCard.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      jawharToastSchedule(JAWHAR_TOAST_INTERVAL);
      return;
    }
  }

  if (!jawharaItems || !jawharaItems.length) {
    jawharaInit().then(() => {
      if (jawharaItems && jawharaItems.length) {
        jawharToastShow();
        jawharToastSchedule(JAWHAR_TOAST_INTERVAL);
      } else {
        jawharToastSchedule(120000);
      }
    });
    return;
  }

  jawharToastShow();
  jawharToastSchedule(JAWHAR_TOAST_INTERVAL);
}

function jawharToastSchedule(delay) {
  if (jawharToastClosed()) return;

  clearTimeout(jawharToastTimer);
  jawharToastTimer = setTimeout(jawharToastTry, typeof delay === "number" ? delay : JAWHAR_TOAST_FIRST);
}

el("jawharToastClose")?.addEventListener("click", () => {
  jawharToastHide();
  clearTimeout(jawharToastTimer);
  jawharToastMarkClosed();
});

jawharToastSchedule(JAWHAR_TOAST_FIRST);


// ==========================================
// 28) تاب «تفسير الأحلام» جوه زاد المسلم
// الرؤيا وتعبيرها من «مدارج السالكين» لابن القيم و«تعبير الرؤيا» لابن قتيبة، والنص في ملف dreams.json
// ==========================================

const DREAM_URL = "dreams.json?v=20270101b";
const DREAM_MAX_RESULTS = 8;
const DREAM_LOOSE_RESULTS = 4;

// رموز مشهورة تظهر كأزرار جاهزة تحت خانة البحث
const DREAM_POPULAR = [
  "الرؤيا الصادقة", "أقسام الرؤيا", "تعبير الرؤيا",
  "تأويل الأسماء", "التأويل بالقرآن", "صفات المعبّر",
  "النفس والروح", "تنبيه: مصادر هذا التاب"
];

// كلمات زيادة في السؤال مش بتغيّر الرمز المطلوب
const DREAM_STOP_WORDS = new Set([
  "في", "من", "علي", "على", "عن", "الي", "إلى", "مع", "و", "او", "أو", "ثم",
  "شفت", "رايت", "رأيت", "حلمت", "حلم", "منام", "منامي", "رؤيا", "رؤيه", "رؤية",
  "اني", "أني", "انه", "أنه", "انا", "أنا", "اللي", "شي", "شيء", "حاجه", "حاجة",
  "كان", "كانت", "وقت", "مره", "مرة", "حد", "واحد", "بالليل"
]);

let dreamIndex = null;
let dreamLoading = null;

function dreamEnsureLoaded() {
  if (dreamIndex) return Promise.resolve(dreamIndex);
  if (dreamLoading) return dreamLoading;

  dreamLoading = fetch(DREAM_URL, { headers: { Accept: "application/json" } })
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(data => {
      const entries = Array.isArray(data && data.entries) ? data.entries : [];

      dreamIndex = entries.map(entry => ({
        entry,
        titleNorm: normalizeArabic(entry.k || ""),
        aliasNorm: (entry.a || []).map(normalizeArabic),
        textNorm: normalizeArabic(entry.t || "")
      }));

      dreamLoading = null;
      return dreamIndex;
    })
    .catch(error => {
      dreamLoading = null;
      throw error;
    });

  return dreamLoading;
}

function dreamStatus(text) {
  const node = el("dreamStatus");
  if (node) node.textContent = text || "";
}

function dreamLink(entry) {
  return "https://shamela.ws/book/1217/" + (entry.pid || "");
}

function dreamCard(item) {
  const entry = item.entry;
  const card = knowledgeElement("article", "dream-card");

  const head = knowledgeElement("div", "dream-card-head");
  head.append(
    knowledgeElement("h3", "dream-title", entry.k || entry.h || ""),
    knowledgeElement("span", "dream-src", (entry.src || "مدارج السالكين — ابن القيم"))
  );
  card.append(head);

  const body = knowledgeElement("div", "dream-text");

  String(entry.t || "").split("\n").map(line => line.trim()).filter(Boolean).forEach(line => {
    body.appendChild(knowledgeElement("p", "", line));
  });

  card.append(body);

  const more = knowledgeElement("div", "dream-more");
  if (entry.cut) more.append(document.createTextNode("… وبقية كلام المعبّر في "));

  const link = knowledgeElement("a", "", entry.cut
    ? "صفحة " + arDigits(entry.p || "") + " من المطبوع"
    : "المصدر: ص " + arDigits(entry.p || ""));
  link.href = dreamLink(entry);
  link.target = "_blank";
  link.rel = "noopener";
  more.append(link);

  card.append(more);

  return card;
}

// الرمز نفسه (الاسم أو كلمة من أسمائه) — أقوى مطابقة
function dreamStrongScore(item, terms, phrase) {
  let score = 0;

  // مطابقة الجملة كلها («سقوط الأسنان») بترجّح الرمز الصح على أي رمز تاني
  if (phrase) {
    if (item.titleNorm === phrase) score += 12;
    else if (item.aliasNorm.includes(phrase)) score += 10;
    else if (item.titleNorm.includes(phrase)) score += 6;
  }

  terms.forEach(term => {
    let hit = 0;

    if (item.titleNorm === term) hit = 6;
    else if (item.aliasNorm.includes(term)) hit = 5;
    else if (item.titleNorm.startsWith(term)) hit = 4;
    else if (item.aliasNorm.some(alias => alias.startsWith(term))) hit = 4;
    else if (item.titleNorm.includes(term)) hit = 3;
    else if (item.aliasNorm.some(alias => alias.includes(term))) hit = 3;

    score += hit;
  });

  return score;
}

// الكلمة موجودة جوه نص التفسير — مطابقة أضعف، بنستخدمها بس لو مفيش رمز بالاسم
function dreamLooseScore(item, terms) {
  let score = 0;

  terms.forEach(term => {
    if (item.textNorm.includes(term)) score += 1;
  });

  return score === terms.length ? score : 0;
}

function dreamSearch(query) {
  const normalized = normalizeArabic(query || "").trim();
  if (normalized.length < 2 || !dreamIndex) return { strong: [], loose: [] };

  const words = normalized.split(/\s+/).filter(word => word.length > 1 && !DREAM_STOP_WORDS.has(word));
  const terms = words.length ? words : [normalized];

  const strong = [];
  const loose = [];

  dreamIndex.forEach(item => {
    const score = dreamStrongScore(item, terms, normalized);

    if (score > 0) {
      strong.push({ item, score });
    } else {
      const weak = dreamLooseScore(item, terms);
      if (weak > 0) loose.push({ item, score: weak });
    }
  });

  const byName = (a, b) => b.score - a.score ||
    String(a.item.entry.k || "").localeCompare(String(b.item.entry.k || ""), "ar");

  strong.sort(byName);
  loose.sort(byName);

  return {
    strong: strong.slice(0, DREAM_MAX_RESULTS),
    loose: strong.length ? [] : loose.slice(0, DREAM_LOOSE_RESULTS)
  };
}

function dreamRender(found, query) {
  const box = el("dreamResults");
  if (!box) return;

  box.replaceChildren();

  if (found.strong.length) {
    dreamStatus("لقيتلك " + arDigits(found.strong.length) + " رمز.");
    found.strong.forEach(hit => box.append(dreamCard(hit.item)));
    return;
  }

  if (found.loose.length) {
    dreamStatus("مفيش رمز بالاسم ده، بس الكلمة واردة جوه التفسير ده:");
    found.loose.forEach(hit => box.append(dreamCard(hit.item)));
    return;
  }

  dreamStatus("مش لاقي «" + query + "» في الرموز اللي عندنا. جرّب كلمة واحدة زي «ثعبان» أو «مطر» أو «سقوط الأسنان».");
}

function dreamRenderChips() {
  const box = el("dreamChips");
  if (!box || !dreamIndex) return;

  box.replaceChildren();

  DREAM_POPULAR.forEach(label => {
    const normalized = normalizeArabic(label);
    const exists = dreamIndex.some(item => item.titleNorm === normalized || item.aliasNorm.includes(normalized));
    if (!exists) return;

    const chip = knowledgeElement("button", "dream-chip", label);
    chip.type = "button";
    chip.addEventListener("click", () => {
      const input = el("dreamQuery");
      if (input) input.value = label;
      dreamRunSearch(label);
    });
    box.append(chip);
  });
}

function dreamRunSearch(query) {
  const clean = String(query || "").trim();

  if (clean.length < 2) {
    const box = el("dreamResults");
    if (box) box.replaceChildren();
    dreamStatus("اكتب رمز من المنام، أو اختار من الرموز المشهورة تحت.");
    return;
  }

  dreamEnsureLoaded()
    .then(() => dreamRender(dreamSearch(clean), clean))
    .catch(() => {
      dreamStatus("مش قادر أحمّل التفسير دلوقتي. اتأكد من النت وجرّب تاني.");
    });
}

// فهرس حروف الهجاء لرموز المنام
const DREAM_LETTERS_ORDER = ["أ", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "هـ", "ه", "و", "ي"];

function dreamLetterOf(entry) {
  const raw = String(entry.h || entry.k || "").trim();
  let ch = raw.charAt(0);
  // توحيد الهمزات والألفات
  ch = ch.replace(/[إأآا]/, "أ").replace(/ة/, "ه");
  return ch;
}

function dreamRenderLetters() {
  const box = el("dreamLetters");
  if (!box || !dreamIndex) return;

  box.replaceChildren();

  const present = {};
  dreamIndex.forEach(item => {
    const ch = dreamLetterOf(item.entry);
    if (ch) present[ch] = (present[ch] || 0) + 1;
  });

  DREAM_LETTERS_ORDER.forEach(letter => {
    if (!present[letter]) return;
    const btn = knowledgeElement("button", "dream-chip", letter);
    btn.type = "button";
    btn.addEventListener("click", () => {
      box.querySelectorAll(".dream-chip").forEach(x => x.classList.remove("is-on"));
      btn.classList.add("is-on");
      dreamShowLetter(letter);
    });
    box.append(btn);
  });
}

function dreamShowLetter(letter) {
  const box = el("dreamResults");
  if (!box || !dreamIndex) return;

  const items = dreamIndex
    .filter(item => dreamLetterOf(item.entry) === letter)
    .map(item => item.entry)
    .sort((a, b) => String(a.k || "").localeCompare(String(b.k || ""), "ar"));

  box.replaceChildren();
  dreamStatus("رموز حرف «" + letter + "» — " + arDigits(items.length) + " رمز، مرتبة أبجديًا.");
  items.forEach(entry => box.append(dreamCard(entry)));
}

function buildDreams(container) {
  container.replaceChildren();
  container.scrollTop = 0;

  container.appendChild(knowledgeElement(
    "p",
    "knowledge-intro",
    "اكتب اللي عايز تعرفه عن الرؤيا (مثال: «أقسام الرؤيا»، «الرؤيا الصادقة»، «تعبير الرؤيا»، «تأويل الأسماء»)، ويطلعلك النص بنصه من «مدارج السالكين» لابن القيم و«تعبير الرؤيا» لابن قتيبة."
  ));

  const row = knowledgeElement("div", "dream-search");

  const input = knowledgeElement("input", "", "");
  input.type = "search";
  input.id = "dreamQuery";
  input.placeholder = "اكتب الرمز اللي شفته في المنام...";
  input.setAttribute("aria-label", "ابحث في رموز المنام");
  input.autocomplete = "off";

  const button = knowledgeElement("button", "action-btn", "فسّر");
  button.type = "button";
  button.id = "dreamSearchBtn";

  row.append(input, button);
  container.append(row);

  const chips = knowledgeElement("div", "dream-chips");
  chips.id = "dreamChips";
  container.append(chips);

  // فهرس حروف الهجاء: تدوس على الحرف يطلعلك كل رموزه مرتبة أبجديًا
  const lettersTitle = knowledgeElement("p", "small", "أو اختار الحرف:");
  const letters = knowledgeElement("div", "dream-chips dream-letters");
  letters.id = "dreamLetters";
  letters.style.marginTop = "10px";
  container.append(lettersTitle, letters);

  const status = knowledgeElement("p", "small dream-status", "اكتب رمز من المنام، أو اختار من الرموز المشهورة تحت.");
  status.id = "dreamStatus";
  container.append(status);

  const results = knowledgeElement("div", "dream-results");
  results.id = "dreamResults";
  results.setAttribute("aria-live", "polite");
  container.append(results);

  const note = knowledgeElement("div", "dream-note");

  const sourceLine = knowledgeElement("p", "", "");
  sourceLine.append(knowledgeElement("strong", "", "المصدر: "));
  sourceLine.append(document.createTextNode(
    "المصادر: فصل «الرؤيا الصادقة» من «مدارج السالكين» لابن القيم (ت ٧٥١هـ)، وكتاب «تعبير الرؤيا» لابن قتيبة الدينوري (ت ٢٧٦هـ) — النص كامل بنصه. واتشال من التاب «تعطير الأنام» للنابلسي وكل نسبة إلى ابن سيرين؛ لأنها غير محققة."
  ));
  note.append(sourceLine);

  const attribution = knowledgeElement("p", "", "");
  attribution.append(knowledgeElement("strong", "", "ملاحظة في النسبة: "));
  attribution.append(document.createTextNode(
    "الكتاب اللي بيتداول باسم «تفسير الأحلام» لابن سيرين نسبة غير محقّقة عند أهل العلم — أقرب ما قيل إنه جُمع بعده ونُسب إليه، فمش بنعتمد عليه هنا. وابن شاهين عنده «الإشارات في علم العبارات» وهو معروف النسبة، ولو حبيت نضيفه قولنا."
  ));
  note.append(attribution);

  const caution = knowledgeElement("p", "", "");
  caution.append(knowledgeElement("strong", "", "قبل ما تعتمد على التفسير: "));
  caution.append(document.createTextNode(
    "التعبير ظن واجتهاد مش حكم شرعي، والمعبّر بيفسّر على قدر حال الرائي وأحوال بلده وزمنه، زي ما قرره ابن قتيبة في مقدمة كتابه. والشيخ ابن باز سُئل عن قراءة كتب تفسير الأحلام فقال: «لا أعلم حرجًا في قراءة كتب التفسير... لكن لا يعتمد عليها» — "
  ));
  const fatwa = knowledgeElement("a", "", "الفتوى كاملة");
  fatwa.href = "https://binbaz.org.sa/fatwas/14507";
  fatwa.target = "_blank";
  fatwa.rel = "noopener noreferrer";
  caution.append(fatwa);
  caution.append(document.createTextNode(". ولو الرؤيا ضايقتك، اعرضها على عالم ثقة."));
  note.append(caution);

  container.append(note);

  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      dreamRunSearch(event.target.value || "");
    }
  });

  let timer = null;
  input.addEventListener("input", event => {
    clearTimeout(timer);
    const value = event.target.value || "";
    timer = setTimeout(() => dreamRunSearch(value), 220);
  });

  button.addEventListener("click", () => dreamRunSearch(input.value || ""));

  dreamEnsureLoaded()
    .then(() => {
      dreamRenderChips();
      dreamRenderLetters();
    })
    .catch(() => {
      dreamStatus("مش قادر أحمّل التفسير دلوقتي. اتأكد من النت وجرّب تاني.");
    });
}

// تاب «تفسير الأحلام» بيتضاف جوه قائمة «زاد المسلم» لو مش موجود في الصفحة
function dreamRegisterTab() {
  const menu = document.querySelector(".knowledge-menu");
  if (!menu) return;
  if (menu.querySelector('.knowledge-tab[data-tab="dreams"]')) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "knowledge-tab";
  button.dataset.tab = "dreams";
  button.textContent = "تفسير الأحلام";

  // الزرار بيتضاف بعد ما أزرار التابات القديمة خدت الـlistener بتاعها، فبنربطه هنا
  button.addEventListener("click", () => {
    menu.querySelectorAll(".knowledge-tab").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    buildKnowledge("dreams");
  });

  const signs = [...menu.querySelectorAll(".knowledge-tab")]
    .find(item => (item.textContent || "").includes("علامات الساعة"));

  if (signs) menu.insertBefore(button, signs);
  else menu.appendChild(button);
}

dreamRegisterTab();
window.addEventListener("load", dreamRegisterTab);
