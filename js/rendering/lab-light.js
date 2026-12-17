(() => {
  'use strict';

  const smooth = (start, end, time) => {
    const value = Math.max(0, Math.min(1, (time - start) / (end - start)));
    return value * value * (3 - 2 * value);
  };

  // These are light/material colors, not replacements for the dishes or reactor.
  const PALETTES = {
    fire:        ['#fff6d8', '#ffbd50', '#ff822c', '#ea4731', '#fff1aa'],
    frost:       ['#f3ffff', '#b9edff', '#67d4ff', '#477bff', '#d2f9ff'],
    electric:    ['#fffde4', '#ffe768', '#ffba39', '#d98124', '#a2ebff'],
    nano:        ['#e7ffff', '#71eaff', '#39bdfb', '#496bea', '#ffe487'],
    telekinesis: ['#ffefff', '#eca0ff', '#c24cfb', '#8149dc', '#ffcbf0'],
    cloning:     ['#f5ffdd', '#b9fa79', '#62db60', '#269b74', '#f4ffa6'],
    anomaly:     ['#ffeaff', '#ef92ff', '#9c62ff', '#6545e5', '#71f4ec'],
    infinity:    ['#fbf2ff', '#cfa1ff', '#9270ff', '#5547d0', '#99edff']
  };
  const paletteFor = id => {
    const [white, soft, key, deep, accent] = PALETTES[id] || PALETTES.frost;
    return { white, soft, key, deep, accent };
  };
  const rgb = color => [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  const setLightColors = (element, palette) => {
    for (const key of ['white', 'soft', 'key', 'deep']) {
      if (palette) element.style.setProperty('--lab-fx-' + key, palette[key]);
      else element.style.removeProperty('--lab-fx-' + key);
    }
  };

  function lightTexture(palette) {
    const texture = document.createElement('canvas');
    texture.width = texture.height = 96;
    const context = texture.getContext('2d');
    const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, palette?.white || '#efffff');
    gradient.addColorStop(.22, palette ? palette.soft + 'cd' : '#a8ebffcd');
    gradient.addColorStop(.52, palette ? palette.key + '69' : '#5ad9ff63');
    gradient.addColorStop(1, palette ? palette.deep + '00' : '#55bfff00');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 96, 96);
    return texture;
  }

  function beamTexture(startWidth, endWidth, feather = .14, palette) {
    const texture = document.createElement('canvas');
    texture.width = 192;
    texture.height = 56;
    const context = texture.getContext('2d');
    const pixels = context.createImageData(texture.width, texture.height);
    const center = palette ? rgb(palette.white) : [227, 247, 255];
    const outside = palette ? rgb(palette.key) : [161, 225, 255];
    for (let x = 0; x < texture.width; x++) {
      const distance = x / (texture.width - 1);
      const halfWidth = startWidth + (endWidth - startWidth) * distance;
      const lengthFade = smooth(0, .045, distance) * (1 - smooth(.6, 1, distance));
      for (let y = 0; y < texture.height; y++) {
        const edge = Math.abs(2 * y / (texture.height - 1) - 1) / halfWidth;
        const index = (y * texture.width + x) * 4;
        const core = 1 - Math.min(1, edge);
        for (let channel = 0; channel < 3; channel++) {
          pixels.data[index + channel] = outside[channel] + (center[channel] - outside[channel]) * core;
        }
        pixels.data[index + 3] = 224 * lengthFade * (1 - smooth(feather, 1, edge));
      }
    }
    context.putImageData(pixels, 0, 0);
    return texture;
  }

  function beam(context, texture, fromX, fromY, toX, toY, breadth, opacity) {
    const dx = toX - fromX;
    const dy = toY - fromY;
    context.save();
    context.translate(fromX, fromY);
    context.rotate(Math.atan2(dy, dx));
    context.globalAlpha = opacity;
    context.drawImage(texture, 0, -breadth / 2, Math.hypot(dx, dy), breadth);
    context.restore();
  }

  function rewardSparks(context, x, y, width, progress, palette) {
    if (progress <= 0 || progress >= 1) return;
    const spread = 1 - (1 - progress) ** 2;
    context.save();
    for (let index = 0; index < 18; index++) {
      const angle = index * 2.39996;
      const distance = width * (.055 + spread * (.17 + (index % 5) * .024));
      const size = (index % 4 === 0 ? 6 : 3) * (1 - progress * .65);
      context.globalAlpha = (1 - progress) ** .72;
      context.fillStyle = index % 3 === 0 ? palette.white : index % 5 === 0 ? palette.accent : palette.soft;
      context.save();
      context.translate(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * .66 + progress ** 2 * 13);
      context.rotate(angle + progress);
      context.beginPath();
      context.moveTo(0, -size);
      context.quadraticCurveTo(size * .18, -size * .18, size * .7, 0);
      context.quadraticCurveTo(size * .18, size * .18, 0, size);
      context.quadraticCurveTo(-size * .18, size * .18, -size * .7, 0);
      context.quadraticCurveTo(-size * .18, -size * .18, 0, -size);
      context.fill();
      context.restore();
    }
    context.restore();
  }

  window.SlimeLabLight = Object.freeze({ smooth, paletteFor, setLightColors, lightTexture, beamTexture, beam, rewardSparks });
})();
