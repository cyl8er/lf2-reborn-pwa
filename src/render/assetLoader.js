// Concurrency-limited, auto-retrying cached Image loader for classic LF2 sprites & stage layers.
// Prevents burst-request throttling on strict proxies and flaky mobile connections.

const IMAGE_CACHE = new Map();
const LOAD_QUEUE = [];
const MAX_CONCURRENT = 4;
let activeLoads = 0;

function pumpQueue() {
  while (activeLoads < MAX_CONCURRENT && LOAD_QUEUE.length > 0) {
    const entry = LOAD_QUEUE.shift();
    if (!entry || entry.loaded || entry.loading) continue;
    startEntryLoad(entry);
  }
}

function startEntryLoad(entry) {
  entry.loading = true;
  activeLoads++;

  const img = new Image();
  img.decoding = 'async';

  img.onload = () => {
    entry.img = img;
    entry.loaded = true;
    entry.loading = false;
    entry.error = false;
    activeLoads = Math.max(0, activeLoads - 1);
    entry.waiters.forEach((fn) => fn(img));
    entry.waiters.length = 0;
    pumpQueue();
  };

  img.onerror = () => {
    entry.loading = false;
    activeLoads = Math.max(0, activeLoads - 1);
    if (entry.retries < 3) {
      entry.retries++;
      const delay = 250 * entry.retries;
      setTimeout(() => {
        if (!entry.loaded) {
          LOAD_QUEUE.push(entry);
          pumpQueue();
        }
      }, delay);
    } else {
      entry.error = true;
      entry.waiters.forEach((fn) => fn(null));
      entry.waiters.length = 0;
    }
    pumpQueue();
  };

  const bust = entry.retries > 0 ? `${entry.src.includes('?') ? '&' : '?'}r=${entry.retries}` : '';
  img.src = entry.src + bust;
}

function ensureEntry(src) {
  let entry = IMAGE_CACHE.get(src);
  if (!entry) {
    entry = { src, img: null, loaded: false, loading: false, error: false, retries: 0, waiters: [] };
    IMAGE_CACHE.set(src, entry);
    LOAD_QUEUE.push(entry);
    pumpQueue();
  }
  return entry;
}

export function getImage(src) {
  if (!src) return null;
  const entry = ensureEntry(src);
  return entry.loaded && !entry.error ? entry.img : null;
}

export function preloadImages(urls) {
  const unique = [...new Set(urls.filter(Boolean))];
  return Promise.all(
    unique.map(
      (src) =>
        new Promise((resolve) => {
          const entry = ensureEntry(src);
          if (entry.loaded) {
            resolve(entry.img);
          } else if (entry.error) {
            resolve(null);
          } else {
            entry.waiters.push(resolve);
          }
        })
    )
  );
}
