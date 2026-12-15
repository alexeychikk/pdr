/// <reference lib="webworker" />
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { runConcurrently } from './runConcurrently';

declare const self: ServiceWorkerGlobalScope;

/** Requests in flight while precaching; Workbox alone fetches one file at a time (ADR 0011). */
const PRECACHE_CONCURRENCY = 8;
const REVISION_PARAM = '__WB_REVISION__';

/** Content images shown from Wikimedia Commons (ADR 0010): cached once viewed, for offline use. */
const COMMONS_IMAGES = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//;
const COMMONS_CACHE_DAYS = 90;

const precache = new PrecacheController();
precache.addToCacheList(self.__WB_MANIFEST);

function precacheAll(event: ExtendableEvent): Promise<void> {
  const tasks = [...precache.getURLsToCacheKeys()].map(([url, cacheKey]) => () => {
    const request = new Request(url, {
      integrity: precache.getIntegrityForCacheKey(cacheKey),
      cache: new URL(cacheKey).searchParams.has(REVISION_PARAM) ? 'reload' : 'default',
      credentials: 'same-origin',
    });
    return Promise.all(precache.strategy.handleAll({ params: { cacheKey }, request, event }));
  });
  return runConcurrently(tasks, PRECACHE_CONCURRENCY);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAll(event));
});
self.addEventListener('activate', (event) => {
  void precache.activate(event);
  event.waitUntil(self.clients.claim());
});
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

cleanupOutdatedCaches();
registerRoute(new PrecacheRoute(precache));
registerRoute(new NavigationRoute(precache.createHandlerBoundToURL('index.html')));
registerRoute(
  COMMONS_IMAGES,
  new CacheFirst({
    cacheName: 'commons-images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({
        maxEntries: 300,
        maxAgeSeconds: COMMONS_CACHE_DAYS * 24 * 60 * 60,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);
