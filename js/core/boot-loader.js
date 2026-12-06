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
  // The manifest describes the complete release, not the critical path.
  // Warming every URL duplicated browser requests and gated Ready on assets
  // from screens the player had not opened. Scene modules still request their
  // full-quality artwork; only the first screen and selected mine are gated.
  async function prepare() {
    if (!manifest?.assets?.length) throw new Error('Resource manifest unavailable');
    paint(22, 'Готовим лабораторию…');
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
  function finish(platform, sprites = [], {accessory = 'none'} = {}) {
    return finishing ??= (async () => {
      await ready;
      const visible = new Set([...document.images].filter(firstView));
      for (const sprite of sprites) if (sprite?.getAttribute('src')) visible.add(sprite);
      let decoded = 0;
      const jobs = [...visible].map(image => decodeImage(image));
      jobs.push(window.SlimeAvatarRenderer?.whenReady?.(accessory), window.MenuPetpet?.whenReady?.());
      await Promise.all(jobs.map(async job => {
        await job;
        paint(22 + (++decoded / jobs.length) * 76);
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
