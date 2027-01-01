/* جواهر في رسائل — عامل الخدمة: الموقع يشتغل بدون نت بعد أول زيارة */
const CACHE_NAME = "jawaher-offline-v109";

// مفتاح اختبار: بيخلّي العامل يتصرف كأن النت مقطوع (لاختبار الأوفلاين بجد)
let offlineTest = false;
self.addEventListener("message", event => {
  if (event.data && event.data.type === "offline-test") {
    offlineTest = Boolean(event.data.value);
  }
});

function netFetch(request) {
  if (offlineTest) return Promise.reject(new Error("offline-test"));
  return fetch(request);
}
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./script.js",
  "./style.css",
  "./manifest.json",
  "./adhkar-ready.json",
  "./ayat-day.json",
  "./faq.json",
  "./jawhar.json",
  "./tarajim.json",
  "./quran/pages.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(
        CORE_ASSETS.map(url =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

// ملفات المحتوى اللي محتاجينها أوفلاين: الفقه والعقيدة (knowledge.json وأبواب fiqh) والتفسير والأحاديث
// بتتحمّل في الخلفية بعد التثبيت من غير ما تعطّل أول فتح للموقع
const OFFLINE_CONTENT = [
  "./knowledge.json",
  "./fiqh/index.json",
  "./hadith/bukhari-muslim.json",
  "./dreams.json",
  "./qisas-sahaba.json",
  "./qisas-sahabiyyat.json",
  "./qisas-tabiin.json",
  "./tarajim-ulama.json",
  "./alamat-saa.json",
  "./tib-nabawi.json",
  "./qisas-quran.json"
];

function cacheUrls(urls) {
  return caches.open(CACHE_NAME).then(cache =>
    Promise.all(
      urls.map(url =>
        cache.match(url).then(hit => {
          if (hit) return null;
          return cache.add(new Request(url, { cache: "reload" })).catch(() => null);
        })
      )
    )
  );
}

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );

  // تحميل المحتوى في الخلفية بعد ما الصفحة تشتغل (بحد أقصى ٢٠ ثانية)
  event.waitUntil(
    Promise.race([
      cacheUrls(OFFLINE_CONTENT),
      new Promise(resolve => setTimeout(resolve, 20000))
    ]).catch(() => null)
  );
});

// الصفحة تطلب تخزين ملفات قسم معيّن أول ما يتفتح (زي أبواب الفقه)
self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "precache" && Array.isArray(data.urls) && data.urls.length) {
    event.waitUntil(cacheUrls(data.urls.slice(0, 60)).catch(() => null));
  }
});

function isAudio(request) {
  const url = request.url;
  return request.destination === "audio" ||
    /\.(mp3|m4a|ogg|wav)(\?|$)/i.test(url) ||
    /mp3quran|everyayah|islamcan|altilawat/i.test(url);
}

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // الصوت مش بنخزنه: كبير ومش محتاج أوفلاين
  if (isAudio(request)) return;

  // صفحات تانية تحت نفس النطاق (زي /db/) مالهاش علاقة بالموقع: نسيبها للشبكة عادي
  const appRoot = new URL("./", self.location).pathname;
  if (request.mode === "navigate" && url.pathname !== appRoot && url.pathname !== appRoot + "index.html") {
    return;
  }

  // صفحات الموقع: جرّب النت الأول، ولو مفيش نت هات الصفحة المخزنة
  if (request.mode === "navigate") {
    event.respondWith(
      netFetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match("./index.html").then(hit => hit || caches.match("./")))
    );
    return;
  }

  // التفسير بييجي من CDN خارجي: بنخزنه أول ما يتفتح عشان يشتغل بعدها أوفلاين
  if (/cdn\.jsdelivr\.net\/gh\/spa5k\/tafsir_api/.test(url.href)) {
    event.respondWith(
      caches.match(request).then(cached => {
        const network = netFetch(request)
          .then(response => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(error => cached || Promise.reject(error));

        return cached || network;
      })
    );
    return;
  }

  if (!sameOrigin) return;

  const isData = /\.json(\?|$)/i.test(url.pathname + url.search);

  // ملفات البيانات (الكتب، الشروح، الفتاوى): النت الأول عشان التحديثات تبان فورًا، والكاش لو مفيش نت
  if (isData) {
    event.respondWith(
      netFetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // الستايل والسكربت: النت الأول عشان أي تحديث يبان من أول تحميل، والكاش لو مفيش نت
  // ignoreSearch مهم: بيتحطّ لهم ?v= جديد كل إصدار والكاش متخزّن من غير البصمة
  if (/\.(css|js)(\?|$)/i.test(url.pathname)) {
    event.respondWith(
      netFetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  // باقي الملفات (الصور وغيرها): من الكاش فورًا مع تحديث في الخلفية
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      const network = netFetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || network;
    })
  );
});


// لما حد يدوس على إشعار الأذان: نفتح الموقع أو نرجّع التاب
self.addEventListener("notificationclick", event => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
      return null;
    })
  );
});
