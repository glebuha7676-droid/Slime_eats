/* Each LED eye has one silhouette per frame. The glass itself never moves with the gaze. */
(() => {
  'use strict';
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const states = new WeakMap();
  const c = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = x => { x = c(x); return x * x * (3 - 2 * x); };
  const out = x => 1 - (1 - c(x)) ** 3;
  const progress = (t, a, b) => smooth((t - a) / (b - a));
  const pulse = (t, a, b, d) => progress(t, a, b) * (1 - progress(t, b, d));

  // Glyph, aperture, width, vertical intention, independent tilt, inward focus, response time.
  const moods = Object.freeze({
    idle:         ['neutral',   .93, 1.00,  0.0,  .000, 0.0, 170],
    focused:      ['neutral',  1.00,  .98, -0.5,  .013, 1.1, 157],
    anticipating: ['neutral',   .78, 1.03, -3.2,  .047, 2.5, 173],
    hungry:       ['surprised', .90,  .97, -1.4, -.015, 1.4, 163],
    chewing:      ['happy',    1.04, 1.00,  2.7,  .023, 0.6, 148],
    savoring:     ['happy',     .94, 1.03,  0.9, -.027, 0.0, 195],
    petting:      ['happy',     .89,  .98,  3.1, -.040, 0.0, 201],
    pleased:      ['happy',    1.00, 1.02,  1.2, -.018, 0.0, 171],
    surprised:    ['surprised',1.04, 1.02, -3.0, -.024, 0.0, 120],
    joy:          ['happy',    1.02, 1.03, -2.0, -.033, 0.0, 148],
    impact:      ['power',     .69, 1.07,  2.1,  .058, 2.3,  88],
    power:       ['power',     .91, 1.02, -0.5,  .047, 2.0, 130],
    hurt:        ['hurt',      .72, 1.07,  1.4, -.022, 1.6,  87],
  });
  const sequence = [[0,0],[4.5,-1.7],[.75,.65],[-4.7,-.35],[-1.2,-1.9]];
  const idleGaze = (t, axis) => {
    const n = Math.floor(t / 1450), age = t - n * 1450, i = (n % sequence.length + sequence.length) % sequence.length;
    return mix(sequence[i][axis], sequence[(i + 1) % sequence.length][axis], progress(age, 1050, 1170));
  };
  const urgent = key => key === 'hurt' || key === 'impact';
  function eyeTransition(t, side, record) {
    const to = moods[record.target];
    const fast = urgent(record.target), old = side < 0 ? record.left : record.right;
    const age = Math.max(0, t - record.since - (fast || side < 0 ? 0 : 13));
    const phase = c(age / to[6]), moved = fast ? 0.78 + 0.22 * out(phase) : smooth(phase);
    const change = old[0] !== to[0];
    const slot = fast || !change || phase >= 0.50 ? to[0] : old[0];
    // Exchange contours only while their aperture is almost closed; never alpha-stack images.
    const tuck = change && !fast ? pulse(phase, 0, .50, 1) * .75 : 0;
    const recoil = fast ? (1 - out(phase)) : 0;
    return [
      slot,
      mix(old[1], to[1], moved) * (1 - tuck) * (1 - recoil * .38),
      mix(old[2], to[2], moved) * (1 + recoil * .06),
      mix(old[3], to[3], moved) + recoil * 1.9 + tuck * 1.6,
      mix(old[4], to[4], moved) + recoil * .045,
      mix(old[5], to[5], moved)
    ];
  }
  function draw(ctx, o, pose, helpers) {
    const paint = helpers?.faceSprite, has = helpers?.has;
    if (!paint) return false;
    paint(ctx, 'led-base', o, 380, 417, 265);
    const now = Number.isFinite(o.timestamp) ? o.timestamp : performance.now();
    const key = Object.hasOwn(moods, o.emotion) ? o.emotion : 'focused';
    const available = glyph => !has || has('led-' + glyph);
    const fallback = glyph => available(glyph) ? glyph : available(pose?.current) ? pose.current : 'neutral';
    if (reduce?.matches) {
      // Preserve readable gameplay changes without pulse, gaze sweep, half blink or overshoot.
      const steady = moods[key];
      paint(ctx, 'led-' + fallback(steady[0]), o, 380, 417 + steady[3] * 0.5, 265,
        {scaleY: steady[1]});
      states.delete(ctx);
      return true;
    }
    let rec = states.get(ctx);
    const gx = c(Number(o.gazeX) || 0, -1, 1), gy = c(Number(o.gazeY) || 0, -1, 1);
    const blinkRequest = Boolean(o.blink);
    if (!rec || now < rec.last || now - rec.last > 390) {
      // A reopened wardrobe or restarted replay begins on its actual first expression.
      const p = moods[key];
      rec = { target: key, left: p, right: p, since: now - 240, last: now, x: gx, y: gy,
        blinkIn: blinkRequest ? now - 38 : -Infinity, blinkRequest };
      states.set(ctx, rec);
    } else {
      if (rec.target !== key) {
        // Restage from the current pixels on a rapid interrupt, not from stale end poses.
        rec.left = eyeTransition(now, -1, rec);
        rec.right = eyeTransition(now, 1, rec);
        rec.since = now;
        rec.target = key;
      }
      if (blinkRequest && !rec.blinkRequest) rec.blinkIn = now;
      rec.blinkRequest = blinkRequest;
      const dt = c(now - rec.last, 0, 64), follow = 1 - Math.exp(-dt / 65);
      rec.x = mix(rec.x, gx, follow); rec.y = mix(rec.y, gy, follow);
      rec.last = now;
    }
    const age = now - rec.blinkIn, steady = key === 'idle' || key === 'focused';
    const clock = (now % 5700 + 5700) % 5700;
    const chew = key === 'chewing' ? (Math.max(0, o.emotionTime || 0) % 420) : 0;
    // A real blink closes both dots to dash rows, briefly holds, then opens more slowly.
    const ambientBlink = steady ? pulse(clock, 3790, 3839, 3946) : 0;
    const manualBlink = progress(age, 0, 42) * (1 - progress(age, 64, 158));
    const hit = urgent(key);
    const close = hit && now - rec.since < 150 ? 0
      : Math.max(c(Number(o.eyeClosure) || 0), ambientBlink, manualBlink);
    const openNudge = key === 'chewing' ? .13 * pulse(chew, 60, 120, 209) - .21 * pulse(chew, 224, 273, 361) : 0;
    const bounce = key === 'joy' ? pulse(now - rec.since, 13, 118, 380) : 0;
    const lookStrength = steady ? 1 : key === 'anticipating' ? .72 : .17;
    const drift = (1 - close) * (1 - Math.max(Math.abs(rec.x), Math.abs(rec.y)) * .8);
    const dx = (rec.x * 8.9 + idleGaze(now, 0) * lookStrength * drift) * (hit ? .30 : 1);
    const dy = rec.y * 5.1 + (idleGaze(now, 1) + Math.sin(now / 940) * .7) * lookStrength * drift;
    const r = o.radius, f = o.cuteV2 ? 1 : .82, unit = r * f / 172;
    const eyeY = (f - (o.cuteV2 ? 0 : 24)) * r / 172;
    for (const side of [-1, 1]) {
      const [glyph, aperture, span, y, angle, inward] = eyeTransition(now, side, rec);
      const closed = close > .83 && available('blink');
      const cx = side * 54 * unit;
      // The centre divider crops away the other eye from each shared sprite atlas cell.
      ctx.save(); ctx.beginPath();
      ctx.rect(side < 0 ? -r * 1.3 : 0, -r, r * 1.3, r * 2);
      ctx.clip();
      const stagger = key === 'anticipating' ? side * 1.6 : key === 'petting' ? -side * 1.2 : 0;
      ctx.translate(cx + (dx - inward * side) * unit, eyeY + (y + dy + stagger - 3.8 * bounce) * unit);
      ctx.rotate(angle * side * (1 - close));
      const height = closed ? .87 + .13 * close : c((aperture + openNudge + bounce * .13) * (1 - close * .92), .10, 1.19);
      ctx.scale(mix(span, 1.03, close), height);
      ctx.translate(-cx, -eyeY);
      paint(ctx, 'led-' + fallback(closed ? 'blink' : glyph), o, 380, 417, 265);
      ctx.restore();
    }
    return true;
  }
  window.SlimeLedPerformance = Object.freeze({ draw });
})();
