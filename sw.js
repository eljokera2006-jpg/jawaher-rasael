/* Service worker بسيط للموقع: بدون أي كاش.
   وظيفته الوحيدة إن المتصفح يعتبر الموقع تطبيق قابل للتثبيت،
   وكل الطلبات بتروح للشبكة زي ما هي عشان التحديثات توصل على طول. */

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function () {
  /* من غير respondWith: المتصفح يكمّل الطلب للشبكة طبيعي، ومفيش أي تخزين. */
});
