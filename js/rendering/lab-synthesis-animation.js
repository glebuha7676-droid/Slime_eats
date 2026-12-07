(() => {
  'use strict';

  const DURATION = 2.95;
  const REVEAL = 2.16;
  const { smooth, lightTexture, beamTexture, beam, rewardSparks } = window.SlimeLabLight;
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

  function drawPlatePulse(context, glow, center, plate, width, time, charge) {
    // The energy couples to the painted plate first. The impact spreads along
    // that plane, not through the chamber: a very short soft wash and one rim.
    const settle = 1 - smooth(REVEAL - .13, REVEAL + .06, time);
    if (charge > .01 && settle > 0) {
      glow(center, plate, width * .086, width * .029, charge * settle * .72);
    }
    const ripple = (time - REVEAL) / .49;
    if (ripple < 0 || ripple >= 1) return;
    const travel = 1 - (1 - ripple) ** 2.7;
    const spread = width * (.056 + travel * .20);
    const opacity = (1 - ripple) ** 2;
    glow(center, plate, width * (.13 + travel * .16), width * (.036 + travel * .04), opacity * .92);
    context.globalAlpha = opacity * .85;
    context.strokeStyle = '#c4f4ff';
    context.lineWidth = Math.max(.60, width * (.006 - travel * .0035));
    context.beginPath();
    context.ellipse(center, plate, spread, spread * .237, 0, 0, 2 * Math.PI);
    context.stroke();
  }

  function drawRefitReveal(context, glow, center, plate, flashY, width, time) {
    const fromHit = time - REVEAL;
    const bloom = smooth(-.10, .016, fromHit) * (1 - smooth(.025, .27, fromHit));
    const flash = smooth(-.032, .014, fromHit) * (1 - smooth(.021, .13, fromHit));
    const expansion = smooth(0, .24, fromHit);
    if (bloom > 0) {
      glow(center, flashY, width * (.17 + expansion * .052), width * (.18 + expansion * .035), bloom * .76);
    }
    if (flash > 0) glow(center, flashY, width * .091, width * .110, flash * .95);
    if (fromHit <= 0 || fromHit >= .65) return;
    // Each spark has a ballistic path, a short leading glow and a cool
    // palette distinct from the warm reward reveal on the legacy machine.
    for (let index = 0; index < 12; index++) {
      const p = (fromHit - (index % 4) * .014) / (.44 + (index % 5) * .036);
      if (p <= 0 || p >= 1) continue;
      const direction = index % 2 ? 1 : -1;
      const drift = (.075 + (index % 5) * .034) * (1 - (1 - p) ** 2);
      const lift = (.13 + (index % 4) * .073) * p - .17 * p ** 2;
      const x = center + direction * width * (.026 + drift);
      const y = plate - width * (.018 + lift);
      const size = width * (.0047 + (index % 3) * .002) * (1 - .45 * p);
      const alpha = smooth(0, .12, p) * (1 - p) ** 1.4;
      glow(x, y, size * 2.55, size * 2.55, alpha * .7);
      context.globalAlpha = alpha;
      context.fillStyle = SPARK_COLORS[index % SPARK_COLORS.length];
      context.beginPath();
      context.ellipse(x, y, size * .72, size * 1.42, direction * .61, 0, 2 * Math.PI);
      context.fill();
    }
  }

  function play(tray, { isActive, onProgress, onReveal }) {
    const canvas = tray.querySelector('.lab-synthesis-visual');
    const dish = tray.querySelector('.lab-tray-food-art');
    const context = canvas?.getContext('2d');
    if (!context || !dish?.naturalWidth) return Promise.resolve();

    const machine = tray.closest('.lab-synthesis-machine');
    const refit = machine?.hasAttribute('data-refit');
    const halo = lightTexture();
    const violet = refit ? conduitLight(halo) : null;
    const mainBeam = refit ? beamTexture(.53, .68, .06) : beamTexture(.20, .96);
    const beamCore = refit ? beamTexture(.82, .88, .53) : null;
    const sideBeam = refit ? null : beamTexture(.39, .93, .07);
    const sideLenses = [...tray.querySelectorAll('.lab-chamber-node')];
    const nozzleLens = tray.querySelector('.lab-synthesis-nozzle');
    const lenses = [...(refit ? [] : sideLenses), nozzleLens].filter(Boolean);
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
    if (refit && machine !== tray) observer.observe(machine);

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
      const emitters = lenses.map(lens => {
        const lensRect = lens.getBoundingClientRect();
        return {
          x: (lensRect.left + lensRect.width / 2 - frame.left) * sx,
          y: (lensRect.top + lensRect.height / 2 - frame.top) * sy
        };
      });
      const bounds = window.SlimeFoodGroundBounds?.[dish.closest('.lab-tray-food').dataset.foodId];
      const visibleTop = bounds ? bounds[3] / bounds[1] : 0;
      const visibleBottom = bounds ? bounds[5] / bounds[1] : 1;
      const reactorRect = reactor?.getBoundingClientRect();
      const core = reactorRect && {
        x: (reactorRect.left + reactorRect.width / 2 - frame.left) * sx,
        y: (reactorRect.top + reactorRect.height / 2 - frame.top) * sy,
        radius: reactorRect.width * sx * .47
      };
      const spriteRect = refit && machine.getBoundingClientRect();
      const art = spriteRect && {
        x: (spriteRect.left - frame.left) * sx,
        y: (spriteRect.top - frame.top) * sy,
        width: spriteRect.width * sx,
        height: spriteRect.height * sy,
      };
      geometry = {
        width, height, density, dishWidth, dishHeight, visibleTop, visibleBottom, emitters, core,
        dishX: (rect.left - frame.left) * sx, dishY: (rect.top - frame.top) * sy,
        center: art ? art.x + .565 * art.width : width / 2,
        plate: art ? art.y + .726 * art.height : height - .265 * width,
        conduit: art && conduitGeometry(art.x, art.y, art.width, art.height),
      };
      needsLayout = false;
    }

    function draw(time) {
      if (needsLayout) layout();
      if (!geometry) return;
      const { width, height, density, center, plate, dishWidth, dishHeight, dishX, dishY, visibleTop, visibleBottom, emitters, core, conduit } = geometry;
      const meeting = refit ? plate - height * .175 : Math.max(width * .56, plate - width * .17);
      const charge = refit ? smooth(.57, .84, time) : smooth(.03, .88, time);
      const release = smooth(REVEAL - .06, REVEAL + .30, time);
      const drawCycle = time * (8 + 4 * time);
      const power = refit
        ? charge * (1 - smooth(REVEAL - .025, REVEAL + .115, time)) * (.82 + .14 * smooth(1.05, 2.08, time) + .04 * Math.sin(drawCycle))
        : charge * (1 - release) * (.86 + .14 * Math.sin(drawCycle - .8));
      const coreCharge = smooth(0, .57, time) * (1 - release) * (refit ? .75 + .15 * Math.sin(drawCycle) : .65 + .35 * Math.sin(drawCycle));
      const sidePower = smooth(.18, .91, time) * (1 - release);
      const burst = smooth(2.00, REVEAL, time) * (1 - smooth(REVEAL + .08, 2.58, time));
      const orbit = smooth(.38, .92, time) * (1 - smooth(1.82, REVEAL, time));
      const material = smooth(.65, REVEAL, time);

      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      if (conduit) drawConduit(context, conduit, violet, time);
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
          const intakeX = core.x + core.radius * (refit ? 0 : .62);
          const intakeY = core.y - core.radius * (refit ? .59 : 0);
          glow(intakeX, intakeY, core.radius * .58, core.radius * .46, coreCharge * .8, violet || halo);
          for (let index = 0; index < 5; index += 1) {
            const progress = (time * 1.85 + index * .21) % 1;
            const axial = -.64 + 1.26 * progress;
            const inward = (index - 2) * .27 * (1 - progress) + .09 * Math.sin(progress * 6.3);
            const x = core.x + core.radius * (refit ? inward : axial);
            const y = core.y + core.radius * (refit ? -axial : inward);
            const size = core.radius * (.14 + .06 * (index % 2));
            glow(x, y, size * 1.6, size, coreCharge * Math.sin(Math.PI * progress), violet || halo);
          }
          context.restore();
        }
      }
      const nozzle = nozzleLens ? emitters[emitters.length - 1] : null;
      if (nozzleLens) nozzleLens.style.opacity = power;
      if (effects) effects.style.opacity = smooth(2.63, DURATION, time);
      if (refit) {
        if (nozzle && power > .01) {
          // Both passes share the same exact axis: halo and core of one beam.
          const endY = plate + width * .033;
          beam(context, mainBeam, nozzle.x, nozzle.y, center, endY, width * .105, power * .90);
          beam(context, beamCore, nozzle.x, nozzle.y, center, endY, width * .020, power);
        }
        drawPlatePulse(context, glow, center, plate, width, time, power);
      } else {
        if (nozzle) beam(context, mainBeam, nozzle.x, nozzle.y, center, plate + width * .01, width * .54, power);
        for (let index = 0; index < Math.min(2, sideLenses.length); index++) {
          const lens = emitters[index];
          sideLenses[index].style.opacity = sidePower * (.85 + .15 * Math.sin(time * 10 + index * Math.PI));
          beam(context, sideBeam, lens.x, lens.y, center + width * .065 * (index ? -1 : 1), meeting + width * .13, width * .21, sidePower * .6);
        }
      }

      if (material > 0) {
        const edge = visibleBottom + .13 - (visibleBottom - visibleTop + .27) * material;
        food.globalCompositeOperation = 'source-over';
        food.clearRect(0, 0, buffer.width, buffer.height);
        food.drawImage(sprite, 0, 0);
        food.globalCompositeOperation = 'source-atop';
        food.fillStyle = `rgba(193,245,255,${(refit ? .94 : .86) * (1 - smooth(1.87, 2.39, time))})`;
        food.fillRect(0, 0, buffer.width, buffer.height);
        if (material < 1) {
          const reveal = food.createLinearGradient(0, (edge - .11) * buffer.height, 0, (edge + .11) * buffer.height);
          reveal.addColorStop(0, 'transparent');
          reveal.addColorStop(1, '#fff');
          food.globalCompositeOperation = 'destination-in';
          food.fillStyle = reveal;
          food.fillRect(0, 0, buffer.width, buffer.height);
        }
        const pop = smooth(REVEAL - .08, REVEAL + .07, time) * (1 - smooth(REVEAL + .07, 2.65, time));
        const scale = .84 + .16 * material + pop * .21;
        const lift = width * (.015 + .024 * material) * (1 - smooth(REVEAL, 2.89, time));
        context.globalAlpha = smooth(.65, 1.14, time);
        context.drawImage(buffer, center + (dishX - center) * scale, plate + (dishY - plate) * scale - lift,
          dishWidth * scale, dishHeight * scale);
      }

      const flashY = (meeting + dishY + dishHeight * (visibleTop + visibleBottom) * .5) * .5;
      if (refit) {
        drawRefitReveal(context, glow, center, plate, flashY, width, time);
        context.globalAlpha = 1;
        return;
      }

      const ripple = smooth(REVEAL, 2.74, time);
      if (time >= REVEAL && time < 2.74) {
        const spread = .08 + .29 * ripple;
        context.globalAlpha = .86 * (1 - ripple);
        context.strokeStyle = '#c5f7ff';
        context.lineWidth = 1.8 - ripple;
        context.beginPath();
        context.ellipse(center, plate, width * spread, width * spread * .22, 0, 0, 2 * Math.PI);
        context.stroke();
        context.globalAlpha *= .62;
        context.strokeStyle = '#fff1af';
        context.beginPath();
        context.ellipse(center, plate, width * spread * .74, width * spread * .16, 0, 0, 2 * Math.PI);
        context.stroke();
      }
      glow(center, flashY, width * (.23 + ripple * .18), width * (.24 + ripple * .14), burst * .94);
      glow(center, flashY, width * .105, width * .12, burst * .85);
      const pullTime = Math.min(time, REVEAL);
      for (let index = 0; index < 19; index++) {
        const arrival = (index / 19 + pullTime * .83) % 1;
        const angle = index * 2.4 + arrival * 1.7 + pullTime * 1.5;
        const pull = smooth(0, 1, arrival);
        const distance = width * (.23 - pull * .15 - material * .035 + ripple * .25);
        const x = center + Math.cos(angle) * distance;
        const y = meeting + Math.sin(angle) * distance * .66;
        const radius = 2.9 + index % 4 * .62;
        const inward = orbit * smooth(.0, .2, arrival) * (1 - smooth(.80, 1, arrival));
        glow(x, y, radius, radius, Math.max(inward * .87, .76 * ripple * (1 - ripple) * 4));
      }
      rewardSparks(context, center, flashY, width * 1.14, smooth(REVEAL, 2.89, time), true);
      context.globalAlpha = 1;
    }

    return new Promise(resolve => {
      let startedAt;
      const finish = () => {
        observer.disconnect();
        context.clearRect(0, 0, canvas.width / (geometry?.density || 1), canvas.height / (geometry?.density || 1));
        lenses.forEach(lens => lens.style.removeProperty('opacity'));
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
