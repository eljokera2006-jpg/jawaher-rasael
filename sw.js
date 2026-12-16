/* جواهر في رسائل — عامل الخدمة: الموقع يشتغل بدون نت بعد أول زيارة */
const CACHE_NAME = "jawaher-offline-v4";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./script.js",
  "./style.css",
  "./manifest.json",
  "./adhkar.json",
  "./knowledge.json",
  "./quran/quran-uthmani.json",
  "./fatawa/index.json"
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

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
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

  // صفحات الموقع: جرّب النت الأول، ولو مفيش نت هات الصفحة المخزنة
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match("./index.html").then(hit => hit || caches.match("./")))
    );
    return;
  }

  if (!sameOrigin) return;

  const isData = /\.json(\?|$)/i.test(url.pathname + url.search);

  // ملفات البيانات (الكتب، الشروح، الفتاوى): النت الأول عشان التحديثات تبان فورًا، والكاش لو مفيش نت
  if (isData) {
    event.respondWith(
      fetch(request)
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

  // باقي الملفات (الستايل، السكربت، الصور): من الكاش فورًا مع تحديث في الخلفية
  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request)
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
