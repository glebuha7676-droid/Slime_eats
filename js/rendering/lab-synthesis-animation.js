(() => {
  'use strict';

  const DURATION = 2.95;
  const REVEAL = 2.16;
  const { smooth, lightTexture, beamTexture, beam } = window.SlimeLabLight;
  const SPARK_COLORS = ['#d4f7ff', '#eafcff', '#b5c3ff'];

  // Coordinates use the full, untrimmed machine sprite. Sample the glass elbow
  // once so a packet crosses the straight runs and the bend at the same speed.
  function conduitGeometry(x, y, width, height) {
    const point = (u, v) => [x + width * u, y + height * v];
    const points = [point(.140, .343), point(.140, .245)];
    for (let step = 1; step <= 20; step++) {
      const t = step / 20;
      const a = 1 - t;
      points.push(point(
        a ** 3 * .140 + 3 * a ** 2 * t * .140 + 3 * a * t ** 2 * .187 + t ** 3 * .234,
        a ** 3 * .245 + 3 * a ** 2 * t * .197 + 3 * a * t ** 2 * .165 + t ** 3 * .165
      ));
    }
    points.push(point(.347, .165));
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(
        points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]
      ));
    }
    const clip = new Path2D();
    clip.moveTo(...point(.116, .344));
    clip.lineTo(...point(.116, .244));
    clip.bezierCurveTo(...point(.116, .179), ...point(.171, .143), ...point(.235, .143));
    clip.lineTo(...point(.348, .143));
    clip.lineTo(...point(.348, .190));
    clip.lineTo(...point(.235, .190));
    clip.bezierCurveTo(...point(.193, .190), ...point(.164, .215), ...point(.164, .246));
    clip.lineTo(...point(.164, .344));
    clip.closePath();
    return { points, lengths, clip, unit: Math.min(width, height) };
  }

  function conduitLight(halo) {
    const light = document.createElement('canvas');
    light.width = halo.width;
    light.height = halo.height;
    const context = light.getContext('2d');
    context.drawImage(halo, 0, 0);
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = '#b06cff';
    context.globalAlpha = .67;
    context.fillRect(0, 0, light.width, light.height);
    return light;
  }

  const CONDUIT_TAIL_OPACITY = [.95, .60, .46, .32, .20];

  function drawConduit(context, geometry, light, time) {
    const release = 1 - smooth(REVEAL - .16, REVEAL + .08, time);
    if (time < .08 || release <= 0) return;
    const { points, lengths, clip, unit } = geometry;
    const total = lengths[lengths.length - 1];
    const size = unit * .035;
    const cycle = .28;
    const travelTime = .57;
    const first = Math.max(0, Math.ceil((time - .08 - travelTime) / cycle));
    const last = Math.min(7, Math.floor((time - .08) / cycle));
    context.save();
    context.clip(clip);
    context.globalCompositeOperation = 'screen';
    const fed = Math.min(total, total * Math.max(0, (time - .08) / travelTime));
    context.beginPath();
    context.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      const fraction = Math.min(1, (fed - lengths[i - 1]) / (lengths[i] - lengths[i - 1]));
      if (fraction <= 0) break;
      context.lineTo(points[i - 1][0] + (points[i][0] - points[i - 1][0]) * fraction,
        points[i - 1][1] + (points[i][1] - points[i - 1][1]) * fraction);
    }
    context.lineCap = 'round';
    context.lineWidth = unit * .019;
    context.strokeStyle = '#b28cff';
    context.globalAlpha = release * (.31 + .08 * Math.sin(time * 10));
    context.stroke();
    for (let index = first; index <= last; index++) {
      const progress = (time - .08 - index * cycle) / travelTime;
      const intensity = smooth(0, .12, progress) * (1 - smooth(.87, 1, progress)) * release;
      for (let tail = CONDUIT_TAIL_OPACITY.length - 1; tail >= 0; tail--) {
        const sample = progress - tail * .037;
        if (sample < 0 || sample > 1) continue;
        const along = sample * total;
        let next = 1;
        while (next < lengths.length - 1 && lengths[next] < along) next++;
        const fraction = (along - lengths[next - 1]) / (lengths[next] - lengths[next - 1]);
        const x = points[next - 1][0] + (points[next][0] - points[next - 1][0]) * fraction;
        const y = points[next - 1][1] + (points[next][1] - points[next - 1][1]) * fraction;
        const radius = size * (1 - tail * .10);
        context.globalAlpha = intensity * CONDUIT_TAIL_OPACITY[tail];
        context.drawImage(light, x - radius, y - radius, radius * 2, radius * 2);
      }
    }
    context.restore();
  }

  function drawPlatePulse(glow, center, plate, width, time, power) {
    // The light stops at the plate; the reflection spreads across its surface.
    glow(center, plate, width * .13, width * .028, power * .84);
    glow(center, plate, width * .053, width * .012, power);
    const age = time - REVEAL;
    const spread = smooth(0, .35, age);
    const pulse = smooth(-.045, .045, age) * (1 - smooth(.08, .42, age));
    if (pulse > 0) {
      glow(center, plate, width * (.16 + spread * .10), width * (.056 + spread * .018), pulse);
      glow(center, plate - width * .008, width * .104, width * .024, pulse);
      glow(center, plate - width * .105, width * .225, width * .137, pulse * .53);
    }
  }

  function drawReveal(context, glow, center, plate, foodCenter, width, time) {
    const age = time - REVEAL;
    const bloom = smooth(-.05, .06, age) * (1 - smooth(.09, .40, age));
    const flash = smooth(-.035, .035, age) * (1 - smooth(.055, .18, age));
    if (bloom > 0) glow(center, foodCenter, width * .22, width * .14, bloom * .83);
    if (flash > 0) glow(center, plate - width * .045, width * .105, width * .088, flash * .94);
    if (age <= 0 || age > .60) return;
    for (let index = 0; index < 6; index++) {
      const progress = (age - index * .014) / (.38 + index * .023);
      if (progress <= 0 || progress >= 1) continue;
      const direction = index % 2 ? 1 : -1;
      const drift = (.085 + index * .020) * (1 - (1 - progress) ** 2);
      const lift = (.23 + index * .019) * progress - .13 * progress ** 2;
      const x = center + direction * width * (.034 + drift);
      const y = plate - width * (.05 + lift);
      const size = width * (.0037 + index % 3 * .0014);
      const opacity = smooth(0, .13, progress) * (1 - progress) ** 1.3;
      glow(x, y, size * 3, size * 3, opacity * .85);
      context.globalAlpha = opacity;
      context.fillStyle = SPARK_COLORS[index % SPARK_COLORS.length];
      context.beginPath();
      context.arc(x, y, size, 0, 2 * Math.PI);
      context.fill();
    }
  }

  function play(tray, { isActive, onProgress, onReveal }) {
    const canvas = tray.querySelector('.lab-synthesis-visual');
    const dish = tray.querySelector('.lab-tray-food-art');
    const context = canvas?.getContext('2d');
    const nozzleLens = tray.querySelector('.lab-synthesis-nozzle');
    if (!context || !dish?.naturalWidth || !nozzleLens) return Promise.resolve();

    const machine = tray.closest('.lab-synthesis-machine');
    const halo = lightTexture();
    const violet = conduitLight(halo);
    const beamHalo = beamTexture(.43, .95, .04);
    const beamBody = beamTexture(.47, .83, .20);
    const beamCore = beamTexture(.72, .46, .42);
    const reactor = machine?.querySelector('.lab-core-reactor');
    const effects = tray.querySelector('.lab-food-effects');
    const sprite = document.createElement('canvas');
    const buffer = document.createElement('canvas');
    const food = buffer.getContext('2d');
    if (!food) return Promise.resolve();
    let geometry;
    let needsLayout = true;
    let revealed = false;
    const observer = new ResizeObserver(() => { needsLayout = true; });
    observer.observe(tray);
    observer.observe(machine);

    function layout() {
      const frame = tray.getBoundingClientRect();
      const rect = dish.getBoundingClientRect();
      const width = tray.clientWidth;
      const height = tray.clientHeight;
      if (!width || !height) return;
      const sx = width / frame.width;
      const sy = height / frame.height;
      const density = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      const dishWidth = rect.width * sx;
      const dishHeight = rect.height * sy;
      sprite.width = buffer.width = Math.ceil(dishWidth * density);
      sprite.height = buffer.height = Math.ceil(dishHeight * density);
      sprite.getContext('2d').drawImage(dish, 0, 0, sprite.width, sprite.height);
      // The beam starts at the same element that lights the painted lens.
      const nozzleRect = nozzleLens.getBoundingClientRect();
      const nozzle = {
        x: (nozzleRect.left + nozzleRect.width / 2 - frame.left) * sx,
        y: (nozzleRect.top + nozzleRect.height / 2 - frame.top) * sy
      };
      const bounds = window.SlimeFoodGroundBounds?.[dish.closest('.lab-tray-food').dataset.foodId];
      const visibleTop = bounds ? bounds[3] / bounds[1] : 0;
      const visibleBottom = bounds ? bounds[5] / bounds[1] : 1;
      const reactorRect = reactor?.getBoundingClientRect();
      const core = reactorRect && {
        x: (reactorRect.left + reactorRect.width / 2 - frame.left) * sx,
        y: (reactorRect.top + reactorRect.height / 2 - frame.top) * sy,
        radius: reactorRect.width * sx * .47
      };
      const spriteRect = machine.getBoundingClientRect();
      const art = {
        x: (spriteRect.left - frame.left) * sx,
        y: (spriteRect.top - frame.top) * sy,
        width: spriteRect.width * sx,
        height: spriteRect.height * sy,
      };
      geometry = {
        width, height, density, dishWidth, dishHeight, visibleTop, visibleBottom, nozzle, core,
        dishX: (rect.left - frame.left) * sx, dishY: (rect.top - frame.top) * sy,
        plate: art.y + .726 * art.height,
        conduit: conduitGeometry(art.x, art.y, art.width, art.height),
      };
      needsLayout = false;
    }

    function draw(time) {
      if (needsLayout) layout();
      if (!geometry) return;
      const { width, height, density, plate, dishWidth, dishHeight, dishX, dishY, visibleTop, visibleBottom, nozzle, core, conduit } = geometry;
      const center = nozzle.x;
      const charge = smooth(.64, .90, time);
      const collapse = smooth(REVEAL + .035, REVEAL + .35, time);
      const power = charge * (1 - collapse) * (.90 + .10 * Math.sin(time * 13));
      const coreCharge = smooth(0, .57, time) * (1 - collapse) * (.75 + .15 * Math.sin(time * 13));
      const material = smooth(.89, 1.58, time);
      const color = smooth(1.50, 2.065, time);

      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      drawConduit(context, conduit, violet, time);
      const glow = (x, y, radiusX, radiusY, opacity, texture = halo) => {
        context.globalAlpha = opacity;
        context.drawImage(texture, x - radiusX, y - radiusY, radiusX * 2, radiusY * 2);
      };
      if (core) {
        reactor.style.setProperty('--core-charge', coreCharge.toFixed(3));
        if (coreCharge > .015) {
          // The separated reactor draws energy upwards into the glass pipe.
          context.save();
          context.beginPath();
          context.arc(core.x, core.y, core.radius, 0, 2 * Math.PI);
          context.clip();
          const intakeX = core.x;
          const intakeY = core.y - core.radius * .59;
          glow(intakeX, intakeY, core.radius * .58, core.radius * .46, coreCharge * .8, violet);
          for (let index = 0; index < 5; index += 1) {
            const progress = (time * 1.85 + index * .21) % 1;
            const axial = -.64 + 1.26 * progress;
            const inward = (index - 2) * .27 * (1 - progress) + .09 * Math.sin(progress * 6.3);
            const x = core.x + core.radius * inward;
            const y = core.y + core.radius * -axial;
            const size = core.radius * (.14 + .06 * (index % 2));
            glow(x, y, size * 1.6, size, coreCharge * Math.sin(Math.PI * progress), violet);
          }
          context.restore();
        }
      }
      nozzleLens.style.opacity = power;
      if (effects) effects.style.opacity = smooth(2.64, DURATION, time);
      if (power > .01) {
        const breadth = width * (1 - collapse * .84) * (.91 + .09 * charge);
        // All three layers share one vertical axis and one illuminated footprint.
        beam(context, beamHalo, center, nozzle.y, center, plate + width * .038, breadth * .245, power * .80);
        beam(context, beamBody, center, nozzle.y, center, plate + width * .026, breadth * .123, power * .83);
        beam(context, beamCore, center, nozzle.y, center, plate + width * .014, breadth * .047, power * .97);
      }
      drawPlatePulse(glow, center, plate, width, time, power);

      if (material > 0) {
        const edge = visibleBottom + .10 - (visibleBottom - visibleTop + .21) * material;
        food.globalCompositeOperation = 'source-over';
        food.clearRect(0, 0, buffer.width, buffer.height);
        food.drawImage(sprite, 0, 0);
        food.globalCompositeOperation = 'source-atop';
        food.fillStyle = `rgb(250 255 255 / ${1 - color})`;
        food.fillRect(0, 0, buffer.width, buffer.height);
        if (material < 1) {
          const reveal = food.createLinearGradient(0, (edge - .085) * buffer.height, 0, (edge + .085) * buffer.height);
          reveal.addColorStop(0, 'transparent');
          reveal.addColorStop(1, '#fff');
          food.globalCompositeOperation = 'destination-in';
          food.fillStyle = reveal;
          food.fillRect(0, 0, buffer.width, buffer.height);
        }
        const foodCenter = dishY + dishHeight * (visibleTop + visibleBottom) * .5;
        const light = (1 - color) * smooth(.9, 1.30, time);
        if (light > 0) glow(center, foodCenter, width * .105, width * .11, light * .38);
        context.globalAlpha = smooth(.89, 1.12, time);
        context.drawImage(buffer, dishX, dishY, dishWidth, dishHeight);
        drawReveal(context, glow, center, plate, foodCenter, width, time);
      }
      context.globalAlpha = 1;
    }

    return new Promise(resolve => {
      let startedAt;
      const finish = () => {
        observer.disconnect();
        context.clearRect(0, 0, canvas.width / (geometry?.density || 1), canvas.height / (geometry?.density || 1));
        nozzleLens.style.removeProperty('opacity');
        reactor?.style.removeProperty('--core-charge');
        effects?.style.removeProperty('opacity');
        resolve();
      };
      function tick(timestamp) {
        if (!isActive()) { finish(); return; }
        startedAt ??= timestamp;
        const time = Math.min(DURATION, (timestamp - startedAt) / 1000);
        draw(time);
        onProgress(Math.min(time / REVEAL, 1));
        if (!revealed && time >= REVEAL) {
          revealed = true;
          onReveal();
        }
        if (time < DURATION) requestAnimationFrame(tick);
        else finish();
      }
      requestAnimationFrame(tick);
    });
  }

  window.SlimeLabSynthesisAnimation = Object.freeze({ play });
})();
