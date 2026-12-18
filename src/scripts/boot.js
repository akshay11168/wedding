const CACHE = 'wedding-assets-v1';

function sameOrigin(url) {
  try {
    return new URL(url, location.origin).origin === location.origin;
  } catch {
    return false;
  }
}

function collectAssets() {
  const urls = new Set();
  const add = (value) => {
    if (!value || value.startsWith('data:')) return;
    const absolute = new URL(value, location.origin);
    if (absolute.origin === location.origin) urls.add(absolute.href);
  };

  document.querySelectorAll('img').forEach((img) => {
    add(img.dataset.src || img.getAttribute('src'));
  });
  document.querySelectorAll('image').forEach((node) => add(node.getAttribute('href')));

  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      const text = rule.cssText || '';
      for (const match of text.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) add(match[2]);
    }
  }

  add('/page-2/section-6/2nd-page-background-6-section.webp');
  return [...urls];
}

function collectPdfs() {
  return [...document.querySelectorAll('a[href*=".pdf"]')]
    .map((link) => link.href)
    .filter((href, index, all) => href && all.indexOf(href) === index);
}

async function storedOrFetch(url) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await fetch(url);
  if (response.ok && (sameOrigin(url) || response.type === 'basic' || response.type === 'cors')) {
    await cache.put(url, response.clone());
  }
  return response;
}

function decodeImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    const finish = () => resolve();
    img.onload = finish;
    img.onerror = finish;
    img.src = url;
    if (img.complete) finish();
  });
}

async function warm(url) {
  await storedOrFetch(url);
  const path = new URL(url, location.origin).pathname;
  if (/\.(?:webp|png|jpe?g|gif|svg)$/i.test(path)) await decodeImage(url);
}

async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    if (navigator.serviceWorker.controller) return;
    await new Promise((resolve) => {
      const stop = setTimeout(resolve, 2500);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        clearTimeout(stop);
        resolve();
      }, { once: true });
    });
  } catch {
    // The page can still cache files through the Cache API.
  }
}

async function prepare() {
  const status = document.querySelector('.boot-status');
  const assets = collectAssets();
  let done = 0;
  const update = () => {
    if (status) status.textContent = `Loading images ${done} of ${assets.length}`;
  };
  update();

  await Promise.all(assets.map(async (url) => {
    try {
      await warm(url);
    } catch {
      // A missing file should not keep the invitation closed.
    }
    done += 1;
    update();
  }));

  try {
    await document.fonts.ready;
  } catch {
    // Fall back to the fonts already on screen.
  }

  document.querySelectorAll('img[data-src]').forEach((img) => {
    if (img.dataset.src && img.getAttribute('src') !== img.dataset.src) img.src = img.dataset.src;
  });
}

await registerWorker();
await Promise.race([
  prepare(),
  new Promise((resolve) => setTimeout(resolve, 25000)),
]);

document.documentElement.classList.add('is-ready');
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
document.documentElement.classList.remove('is-booting');

collectPdfs().forEach((url) => {
  storedOrFetch(url).catch(() => {});
});
