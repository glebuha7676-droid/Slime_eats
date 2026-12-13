(() => {
  'use strict';
  const screen = document.getElementById('bootScreen');
  const fill = document.getElementById('bootFill');
  const percent = document.getElementById('bootPercent');
  const status = document.getElementById('bootStatus');
  const retry = document.getElementById('bootRetry');
  let done = false, failed = false, previous = -1, finishing;
  const manifest = window.SlimeBootManifest;
  const startedAt = performance.now();
  function paint(value, message) {
    if (failed) return;
    const rounded = Math.max(previous, Math.min(100, Math.floor(value)));
    if (rounded !== previous) {
      previous = rounded;
      fill.style.width = `${rounded}%`;
      percent.textContent = `${rounded}%`;
      screen.setAttribute('aria-valuenow', String(rounded));
    }
    if (message && status.textContent !== message) status.textContent = message;
  }
  function fail(error) {
    if (done || failed) return;
    failed = true;
    screen.dataset.state = 'error';
    status.textContent = 'Не удалось загрузить игру. Проверьте соединение.';
    retry.hidden = false;
    console.error('Loading failed:', error);
  }
  retry.addEventListener('click', () => location.reload());
  window.addEventListener('error', event => {
    if (!done && (event.error || event.target?.tagName === 'SCRIPT')) fail(event.error || new Error('Script unavailable'));
  }, true);
  const root = new URL('./', document.baseURI);
  const supported = /^https?:$/.test(root.protocol);
  const workerURL = manifest?.release && new URL('asset-cache-sw.js?rev=' + manifest.release, root);
  let controlled = false;

  async function openGameCache() {
    if (!supported || !workerURL || !('serviceWorker' in navigator) || !('caches' in window)) return null;
    const sw = navigator.serviceWorker;
    let timer;
    function matchingController() { return sw.controller?.scriptURL === workerURL.href; }
    try {
      await Promise.race([
        (async () => {
          if (!matchingController()) {
            await sw.register(workerURL.href, {scope:root.pathname,updateViaCache:'none'});
            while (!matchingController()) {
              await new Promise(resolve => setTimeout(resolve, 70));
              if (!timer) return;
            }
          }
        })(),
        new Promise(resolve => {timer = setTimeout(resolve, 4500);})
      ]);
      if (!matchingController()) return null;
      const cache = await caches.open('slime-game-assets:' + root.pathname + ':' + manifest.release);
      controlled = true;
      return cache;
    } catch (_) {
      // Some embedded browsers don't grant worker/storage access. In that case
      // launch still waits for the full download and the live image preparation.
      return null;
    } finally { clearTimeout(timer); timer = null; }
  }

  async function download(entry, cache) {
    const key = new URL(entry.url, root);
    if (key.origin !== root.origin || !key.pathname.startsWith(root.pathname)) throw new Error('Invalid asset path');
    if (cache && await cache.match(key.href)) return;
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      try {
        const url = new URL(key);
        if (cache) url.searchParams.set('slime-release',manifest.release);
        const response = await fetch(url.href,{signal:controller.signal,cache:attempt ? 'reload' : 'default'});
        if (!response.ok || response.status !== 200) throw new Error('HTTP '+response.status);
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength !== entry.bytes) throw new Error('Unexpected asset size: '+entry.url);
        if (cache) {
          const contentType = response.headers.get('content-type') || 'application/octet-stream';
          await cache.put(key.href, new Response(bytes,{headers:{
            'Content-Type':contentType,'Content-Length':String(bytes.byteLength)
          }}));
        }
        return;
      } catch (error) {
        lastError = error;
      } finally { clearTimeout(timeout); }
    }
    throw lastError;
  }

  async function prepare() {
    if (!manifest?.assets?.length) throw new Error('Resource manifest unavailable');
    // A file:// build already has all files locally; fetch() on file: is not
    // portable. The actual mine images still go through the decoding gate.
    if (!supported) { paint(88,'Готовим текстуры…'); return; }
    paint(2,'Проверяем ресурсы игры…');
    const cache = await openGameCache();
    const assets = manifest.assets;
    const size = assets.reduce((sum, entry) => sum + entry.bytes, 0);
    let cursor = 0, loaded = 0, files = 0, halted = false;
    const statusText = () => 'Ресурсы: '+Math.floor(loaded/1048576)+' / '+Math.ceil(size/1048576)+' МБ';
    const concurrency = navigator.connection?.saveData ? 4 : 8;
    async function lane() {
      while (!halted && cursor < assets.length) {
        const entry = assets[cursor++];
        try { await download(entry, cache); }
        catch (error) { halted = true; throw error; }
        loaded += entry.bytes;
        files++;
        paint(2 + loaded / size * 86,files === assets.length ? 'Готовим текстуры…' : statusText());
      }
    }
    await Promise.all(Array.from({length:concurrency},lane));
    document.documentElement.dataset.bootAssets=String(files);
    document.documentElement.dataset.bootBytes=String(size);
    document.documentElement.dataset.bootAssetCache=controlled ? 'worker' : 'browser';
    if (controlled) navigator.serviceWorker.controller?.postMessage('slime-assets-ready');
  }
  async function decodeImage(image) {
    if (!image || !image.getAttribute('src')) return;
    if (!image.complete) await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error('Image load timeout')), 20000);
      const finish = error => {
        clearTimeout(timeout);
        image.removeEventListener('load', onLoad); image.removeEventListener('error', onError);
        error ? reject(error) : resolve();
      };
      const onLoad = () => finish(), onError = () => finish(new Error(`Image unavailable: ${image.src}`));
      image.addEventListener('load', onLoad, {once:true}); image.addEventListener('error', onError, {once:true});
    });
    if (!image.naturalWidth) throw new Error(`Image unavailable: ${image.src}`);
    if (image.decode) await image.decode();
  }
  const ready = prepare();
  ready.catch(fail);
  const firstView = image => image?.getAttribute('src') && image.loading !== 'lazy' &&
    !image.closest?.('[hidden], .hidden, .screen:not(.active)');
  function finish(platform, sprites = [], {accessory = 'none', warm} = {}) {
    return finishing ??= (async () => {
      await ready;
      const visible = new Set([...document.images].filter(firstView));
      for (const sprite of sprites) if (sprite?.getAttribute('src')) visible.add(sprite);
      let decoded = 0;
      const jobs = [...visible].map(image => decodeImage(image));
      jobs.push(window.SlimeAvatarRenderer?.whenReady?.(accessory), window.MenuPetpet?.whenReady?.(), warm?.());
      await Promise.all(jobs.map(async job => {
        await job;
        paint(88 + (++decoded / jobs.length) * 10);
      }));
      if (failed) throw new Error('Startup failed');
      paint(100, 'Всё готово!');
      // Commit decoded artwork before announcing Ready, including on the SDK.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (failed) throw new Error('Startup failed');
      document.documentElement.classList.remove('app-booting');
      document.documentElement.classList.add('app-ready');
      screen.hidden = true;
      done = true;
      document.documentElement.dataset.bootMs = String(Math.round(performance.now() - startedAt));
      platform?.ready?.();
    })().catch(error => { fail(error); throw error; });
  }
  window.SlimeBootLoader = Object.freeze({ready, finish, fail});
})();
