(() => {
  'use strict';

  const config = window.SlimeGameConfig;
  if (!config) throw new Error('SlimeGameConfig must be loaded before game-assets.js');

  const {
    ASSET_REVISION,
    FOOD_ASSET_ROOT,
    UI_ASSET_ROOT,
    FOOD_ART_OFFSETS,
    WORLD_SPRITE_NAMES
  } = config;
  const recipeFamilies = new Set(['fire', 'ice', 'electric', 'cosmos', 'nano', 'telekinesis', 'cloning', 'phantom', 'glitch', 'infinity', 'anomaly']);
  const worldSprites = {};
  const projectSprites = {};
  const thumbnailFitCache = new Map();
  const decodingImages = new WeakMap();
  const failedImages = new WeakSet();

  function decodeMineImage(image) {
    if (!image?.getAttribute('src')) return Promise.resolve();
    if (decodingImages.has(image)) return decodingImages.get(image);
    // Retrying a failed launch must also retry the cached Image, not just
    // attach another load listener to an already failed request.
    if (failedImages.delete(image) && image.complete && !image.naturalWidth) {
      const source = image.getAttribute('src');
      image.removeAttribute('src');
      image.src = source;
    }
    const job = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error('Mine image timed out')), 15000);
      function finish(error) {
        clearTimeout(timeout);
        image.removeEventListener('load', onLoad);
        image.removeEventListener('error', onError);
        error ? reject(error) : resolve();
      }
      const onError = () => finish(new Error('Mine image unavailable: ' + image.src));
      const onLoad = () => {
        if (!image.naturalWidth) return onError();
        if (image.decode) image.decode().then(() => finish(), error => finish(error));
        else finish();
      };
      if (image.complete) onLoad();
      else {
        image.addEventListener('load', onLoad, {once:true});
        image.addEventListener('error', onError, {once:true});
      }
    }).catch(error => {
      decodingImages.delete(image);
      failedImages.add(image);
      throw error;
    });
    decodingImages.set(image, job);
    return job;
  }

  function prepareMineImages(images) {
    return Promise.all([...new Set(images.filter(Boolean))].map(decodeMineImage));
  }

  const worldBackgroundNames = Object.freeze({ 1: 'slime', 3: 'candy', 4: 'magma', 5: 'sky', 6: 'asteroid' });
  const worldBackgrounds = {};
  const worldBackgroundLayers = {};

  function ensureWorldBackgroundLayers(worldId) {
    const name = worldBackgroundNames[worldId];
    if (!name) return [];
    const key = Number(worldId);
    if (!worldBackgroundLayers[key]) {
      worldBackgroundLayers[key] = [
        { suffix: 'far', speed: .08, opacity: 1, scale: 1.65 },
        { suffix: 'near', speed: .26, opacity: 1, scale: 1.17 }
      ].map(({ suffix, ...settings }) => {
        const image = new Image();
        image.decoding = 'async';
        image.src = versionedAsset(`assets/worlds/${name}/background/${suffix}.webp`);
        return Object.freeze({ image, directRepeat: true, loopBlend: name === 'slime' && suffix === 'near' ? .12 : 0, opaque: suffix === 'far', ...settings });
      });
      worldBackgrounds[worldId] = worldBackgroundLayers[key][0].image;
    }
    return worldBackgroundLayers[key];
  }

  function ensureWorldBackground(worldId) {
    ensureWorldBackgroundLayers(worldId);
    return worldBackgrounds[worldId] || null;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  const assetRevisions = Object.freeze({
    'assets/ui/wardrobe/faces/anime-icon.webp': 'slime-face-paint-3',
    'assets/ui/wardrobe/faces/anime-rig.webp': 'slime-face-paint-3',
    'assets/ui/wardrobe/faces/emoji-icon.webp': 'slime-face-emoji-restore',
    'assets/ui/wardrobe/faces/emoji-reactions-crosses.webp': 'slime-deeper-1',
    'assets/ui/wardrobe/faces/glam-icon.webp': 'slime-face-paint-3',
    'assets/ui/wardrobe/faces/glam-brows-clean.webp': 'slime-face-trim-1',
    'assets/ui/wardrobe/faces/sigma-icon.webp': 'slime-face-paint-3',
    'assets/ui/wardrobe/faces/sigma-portraits-readable.webp': 'slime-deeper-1',
    'assets/worlds/slime/planet-influence-50.webp': 'planet-silhouette-1',
    'assets/worlds/candy/planet-influence-50.webp': 'planet-silhouette-1',
    'assets/worlds/magma/planet-influence-50.webp': 'planet-silhouette-1',
    'assets/worlds/sky/planet-influence-50.webp': 'planet-silhouette-1',
    'assets/powers/infinity/ui/emblem.webp': 'power-emblems-1',
    'assets/powers/anomaly/ui/emblem.webp': 'power-emblems-1',
    'assets/worlds/asteroid/planet.webp': 'asteroid-shell-1',
    'assets/powers/frost/effects/frost-snow-front.webp': 'mine-art-1',
    'assets/powers/frost/effects/frost-snowflake.webp': 'mine-art-1',
    'assets/worlds/asteroid/background/far.webp': 'mine-art-1',
    'assets/worlds/asteroid/background/near.webp': 'mine-art-1',
    'assets/worlds/asteroid/blocks/fragile.webp': 'mine-art-1',
    'assets/worlds/asteroid/blocks/normal.webp': 'mine-art-1',
    'assets/worlds/asteroid/blocks/strong.webp': 'mine-art-1',
    'assets/worlds/candy/background/far.webp': 'mine-art-1',
    'assets/worlds/candy/background/near.webp': 'mine-art-1',
    'assets/worlds/candy/blocks/fragile.webp': 'mine-art-1',
    'assets/worlds/candy/blocks/normal.webp': 'mine-art-1',
    'assets/worlds/candy/blocks/strong.webp': 'mine-art-1',
    'assets/worlds/magma/background/far.webp': 'mine-art-1',
    'assets/worlds/magma/background/near.webp': 'mine-art-1',
    'assets/worlds/magma/blocks/fragile.webp': 'mine-art-1',
    'assets/worlds/magma/blocks/normal.webp': 'mine-art-1',
    'assets/worlds/magma/blocks/strong.webp': 'mine-art-1',
    'assets/worlds/shared/blocks/heart-stone.webp': 'mine-art-1',
    'assets/worlds/sky/background/far.webp': 'mine-art-1',
    'assets/worlds/sky/background/near.webp': 'mine-art-1',
    'assets/worlds/sky/blocks/fragile.webp': 'mine-art-1',
    'assets/worlds/sky/blocks/normal.webp': 'mine-art-1',
    'assets/worlds/sky/blocks/strong.webp': 'mine-art-1',
    'assets/worlds/slime/background/far.webp': 'mine-art-1',
    'assets/worlds/slime/background/near.webp': 'mine-art-1',
    'assets/worlds/slime/blocks/fragile.webp': 'mine-art-1',
    'assets/worlds/slime/blocks/normal.webp': 'mine-art-1',
    'assets/worlds/slime/blocks/strong.webp': 'mine-art-1'
  });

  function versionedAsset(source) {
    const value = window.SlimeAssetPaths?.resolve(String(source || '')) || String(source || '');
    if (!/^assets\//i.test(value)) return value;
    const [path, query = ''] = value.split('?');
    const parameters = new URLSearchParams(query);
    parameters.set('v', assetRevisions[path] || ASSET_REVISION);
    return `${path}?${parameters}`;
  }

  function ensureWorldSprites(worldId) {
    if (worldSprites[worldId] || !WORLD_SPRITE_NAMES[worldId]) return worldSprites[worldId] || null;
    worldSprites[worldId] = Object.fromEntries(WORLD_SPRITE_NAMES[worldId].map(name => {
      const image = new Image();
      const catalogSource = window.SlimeWorldCatalog?.assetSource?.(worldId, name);
      image.decoding = 'async';
      image.src = versionedAsset(catalogSource || `assets/world${worldId}/${name}.webp`);
      return [name, image];
    }));
    return worldSprites[worldId];
  }

  const vfxNames = new Set([
    'heal-cross',
    'cryo-1',
    'cryo-2',
    'cryo-3',
    'cryo-4',
    'damage-splash',
    'bomb-1',
    'bomb-2',
    'bomb-3',
    'bomb-4',
    'geyser-compact-1',
    'geyser-compact-2',
    'geyser-compact-3',
    'geyser-compact-4',
    'meteor-flight',
    'meteor-impact-1',
    'meteor-impact-2'
  ]);
  const vfxSprites = new Proxy({}, {
    get(sprites, name) {
      if (typeof name !== 'string' || !vfxNames.has(name)) return sprites[name];
      if (!sprites[name]) {
        const image = new Image();
        const geyserFrame = name.match(/^geyser-compact-(\d)$/)?.[1];
        image.src = versionedAsset(geyserFrame
          ? `assets/worlds/magma/effects/geyser/frame-${geyserFrame}.webp`
            : `assets/vfx/${name}.webp`);
        sprites[name] = image;
      }
      return sprites[name];
    }
  });

  function projectSprite(source) {
    if (!source) return null;
    if (!projectSprites[source]) {
      const image = new Image();
      image.src = versionedAsset(source);
      projectSprites[source] = image;
    }
    return projectSprites[source];
  }

  function foodImageSource(food) {
    const customImage = String(food.image || '').trim();
    const isEmbeddedImage = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(customImage);
    const isProjectAsset = /^assets\/(?:powers|legacy\/powers|ЕДА|food|runtime|ui\/recipe-categories)\/[\p{L}\p{N} _()./-]+\.(?:png|jpe?g|webp|gif)$/iu.test(customImage);
    if (isEmbeddedImage) return customImage;
    return versionedAsset(isProjectAsset ? customImage : `${FOOD_ASSET_ROOT}${food.id}.webp`);
  }

  function escapeAttribute(value) {
    return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function foodArtMarkup(food, className = 'food-model') {
    const [baseX, baseY] = FOOD_ART_OFFSETS[food.id] || [0, 0];
    const clampArt = (value, fallback, min, max) => Number.isFinite(Number(value))
      ? Math.max(min, Math.min(max, Number(value)))
      : fallback;
    const x = clampArt(food.artX, baseX, -30, 30);
    const y = clampArt(food.artY, baseY, -30, 30);
    const scale = clampArt(food.artScale, 1, .55, 1.6);
    const serve = window.SlimeDishPlacement?.scale(food.id) ?? 1;
    return `<img class="${className}" src="${escapeAttribute(foodImageSource(food))}" alt="" draggable="false" decoding="async" style="--food-x:${x}%;--food-y:${y}%;--food-scale:${scale};--food-present-scale:${serve}">`;
  }

  function centerFoodThumbnail(image, id) {
    if (!image) return;
    const applyFit = fit => {
      image.style.setProperty('--food-thumb-x', `${fit.x}%`);
      image.style.setProperty('--food-thumb-y', `${fit.y}%`);
      image.style.setProperty('--food-thumb-scale', String(fit.scale));
    };
    const known = window.SlimeFoodGroundBounds?.[id];
    if (known) {
      // Fit the painted area with the same portion scale, even offline.
      const [w,h,l,t,r,b] = known, edge = Math.max(w,h);
      const serve = window.SlimeDishPlacement?.scale(id) ?? 1;
      const scale = clamp(.88 * edge / Math.max(r-l,b-t), .72, 1.55) * serve;
      applyFit({scale, x:-((l+r-w) / 2 / edge) * scale * 100, y:-((t+b-h) / 2 / edge) * scale * 100});
      return;
    }
    const analyze = () => {
      const source = image.currentSrc || image.src;
      const cached = thumbnailFitCache.get(source);
      if (cached) return applyFit(cached);
      if (!image.naturalWidth || !image.naturalHeight) return;
      try {
        const sampleEdge = 96;
        const ratio = sampleEdge / Math.max(image.naturalWidth, image.naturalHeight);
        const width = Math.max(1, Math.round(image.naturalWidth * ratio));
        const height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        let minX = width;
        let minY = height;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (pixels[(y * width + x) * 4 + 3] < 18) continue;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }
        }
        if (maxX < minX || maxY < minY) return;
        const edge = Math.max(width, height);
        const visibleWidth = (maxX - minX + 1) / edge;
        const visibleHeight = (maxY - minY + 1) / edge;
        const centerX = ((minX + maxX + 1) / 2 - width / 2) / edge;
        const centerY = ((minY + maxY + 1) / 2 - height / 2) / edge;
        const scale = clamp(.88 / Math.max(visibleWidth, visibleHeight), .72, 1.55);
        const fit = {
          scale: Math.round(scale * 1000) / 1000,
          x: Math.round(-centerX * scale * 1000) / 10,
          y: Math.round(-centerY * scale * 1000) / 10
        };
        thumbnailFitCache.set(source, fit);
        applyFit(fit);
      } catch (_) {
        applyFit({ x: 0, y: 0, scale: 1 });
      }
    };
    if (image.complete && image.naturalWidth) analyze();
    else image.addEventListener('load', analyze, { once: true });
  }

  function uiIconMarkup(name, className = 'ui-inline-icon') {
    return `<img class="${className}" src="${UI_ASSET_ROOT}${name}.webp" alt="" aria-hidden="true" draggable="false" decoding="async">`;
  }

  function normalizeFood(value) {
    if (!value || typeof value !== 'object') return null;
    const id = String(value.id || '').trim();
    const name = String(value.name || '').trim();
    const recipeFamily = String(value.recipeFamily || '').trim();
    if (!/^[a-z][A-Za-z0-9_-]{0,47}$/.test(id) || !name || !recipeFamilies.has(recipeFamily)) return null;
    const image = String(value.image || '').trim();
    if (!image) return null;
    return {
      id,
      name,
      recipeFamily,
      image,
      ...(Number.isInteger(value.stage) && value.stage >= 1 && value.stage <= 3 ? { stage: value.stage } : {}),
      ...(value.requiresMutation ? { requiresMutation: String(value.requiresMutation).trim() } : {})
    };
  }

  function loadFoodCatalog() {
    const ids = new Set();
    return (Array.isArray(window.SLIME_FOOD_CATALOG) ? window.SLIME_FOOD_CATALOG : [])
      .map(normalizeFood)
      .filter(food => food && !ids.has(food.id) && ids.add(food.id));
  }

  window.SlimeGameAssets = Object.freeze({
    FOODS: loadFoodCatalog(),
    WORLD_SPRITES: worldSprites,
    WORLD_BACKGROUNDS: worldBackgrounds,
    ensureWorldBackground,
    ensureWorldBackgroundLayers,
    VFX_SPRITES: vfxSprites,
    versionedAsset,
    ensureWorldSprites,
    prepareMineImages,
    projectSprite,
    foodImageSource,
    foodArtMarkup,
    centerFoodThumbnail,
    uiIconMarkup,
    normalizeFood,
    loadFoodCatalog
  });
})();
