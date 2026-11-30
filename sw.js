/* S&R Lounge — 정적 셸 Service Worker
 *
 * - GitHub Pages 의 정적 파일(index.html·manifest·아이콘)만 다룬다.
 * - Apps Script(/exec) 등 외부 출처 요청은 fetch 핸들러에서 그대로 통과시킨다(가로채지 않음).
 * - 새 배포(sw.js 바이트 변경) 시 skipWaiting + clients.claim 으로 즉시 교체한다.
 */
var VERSION = '0dbfdb89';
var CACHE = 'snr-lounge-' + VERSION;
var SHELL = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './assets/bot-iruki.png', './assets/bot-profi.png', './assets/bot-somari.png', './assets/bot-spark.png', './assets/lounge-bg.png', './assets/user-avatar.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* HTTP 캐시에 남은 옛 index.html 을 피하려고 cache: 'reload' 로 받는다 */
      return Promise.all(SHELL.map(function (url) {
        return fetch(new Request(url, { cache: 'reload' })).then(function (res) {
          if (res && res.ok) return cache.put(url, res);
        }).catch(function () { /* 오프라인 설치 등은 무시하고 진행 */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k.indexOf('snr-lounge-') === 0) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 외부 출처(Apps Script /exec, Drive 이미지 등)는 건드리지 않는다 */
  if (url.origin !== self.location.origin) return;
  /* 이 사이트(스코프) 밖 경로도 통과 */
  if (url.pathname.indexOf('/snr-lounge/') !== 0) return;

  if (req.mode === 'navigate') {
    /* 화면은 네트워크 우선, 실패하면 마지막 셸로 오프라인 폴백 */
    event.respondWith(
      fetch(req, { cache: 'reload' }).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || new Response('<h1>S&amp;R Lounge</h1><p>오프라인입니다. 연결 후 다시 열어 주세요.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
