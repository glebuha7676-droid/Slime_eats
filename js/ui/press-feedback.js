/* Shared visual-only feedback. Keep the game's existing input and sound handlers. */
(() => {
  'use strict';

  if (!Element.prototype.animate) return;
  // Some skins author an explicit important opacity. Their CSS consumes this
  // typed additive value rather than removing those skin guarantees.
  let fadeProperty = false;
  try {
    window.CSS?.registerProperty({ name: '--slime-press-fade', syntax: '<number>', inherits: false, initialValue: '0' });
    fadeProperty = typeof window.CSS?.registerProperty === 'function';
  } catch (_) {}
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = 'button, input:is([type="button"], [type="submit"], [type="reset"]), [role~="button"], [role~="tab"]';
  const unavailable = '[aria-disabled="true" i], [inert], [hidden], .hidden, [data-press-feedback="off"]';
  const states = new Map(), pointers = new Map(), keys = new Map();
  const options = { capture: true, passive: true };
  const maxAnimations = 6;
  const rest = 0;
  const normal = -.106;
  const run = -.062; // Steering already has a painted inset animation.
  const gleam = .027;

  const canPress = control => control && control.isConnected && !control.matches(':disabled')
    && !control.closest(unavailable);
  const controlAt = target => target instanceof Element ? target.closest(controls) : null;
  const paintFor = control => control.classList.contains('wardrobe-case-hit')
    ? control.closest('.wardrobe-chamber')?.querySelector('.wardrobe-capsule-shell') || control
    : control;

  const lifecycle = new MutationObserver(() => {
    for (const state of states.values())
      if (!canPress(state.control) || !state.paint.isConnected) forget(state);
  });
  const watch = control => {
    if (states.size === 1) lifecycle.observe(document.documentElement, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['aria-disabled', 'disabled', 'hidden', 'inert', 'data-screen', 'data-press-feedback'],
    });
    const panel = control.closest('.overlay, .screen');
    if (panel) lifecycle.observe(panel, { attributes: true, attributeFilter: ['class'] });
  };

  function forget(state, reconcile = true) {
    if (states.get(state.control) !== state) return;
    states.delete(state.control);
    state.animation.cancel();
    if (state.pointer !== undefined) pointers.delete(state.pointer);
    if (state.key !== undefined) keys.delete(state.key);
    if (reconcile && !states.size) lifecycle.disconnect();
  }

  function cancelAll() {
    for (const state of states.values()) forget(state, false);
    lifecycle.disconnect();
  }

  function shadeNow(state) {
    // WAAPI gives us the eased progress. The knots use the same offsets as the
    // visual frames, so interrupting a release never restarts at full brightness.
    const progress = state.animation.effect.getComputedTiming().progress ?? 0;
    const { knots } = state;
    for (let i = 1; i < knots.length; i++) {
      const [a, x] = knots[i - 1], [b, y] = knots[i];
      if (progress <= b) return x + (y - x) * ((progress - a) / (b - a));
    }
    return knots.at(-1)[1];
  }

  function track(control, paint, knots, duration, easing, holding, down) {
    // Color and opacity paint on the same pixels. Unlike an additive transform,
    // the hit target never scales or moves during the gesture. Additive effects
    // keep the existing filters, artwork, shadows, transforms and game inputs.
    const pinnedSkin = fadeProperty && paint.matches(
      '#worldPrevBtn,#worldNextBtn,#worldStartBtn,#wardrobeBtn,.mutation-lab-button,.conveyor-food-pick');
    const frames = knots.map(([offset, shade]) => {
      const fade = String(Math.min(0, shade * .73));
      const layer = pinnedSkin ? { '--slime-press-fade': fade }
        : { filter: `brightness(${1 + shade})`, opacity: fade };
      return { offset, ...layer, ...(paint !== control ? { scale: String(1 + shade * .23) } : {}) };
    });
    const animation = paint.animate(frames, {
      id: 'slime-press', duration, easing, fill: holding ? 'both' : 'none', composite: 'add',
    });
    const state = { control, paint, animation, knots, holding, down };
    states.set(control, state);
    watch(control);
    if (!holding) animation.onfinish = () => forget(state);
    return state;
  }

  function start(control) {
    if (motion.matches || document.hidden || !canPress(control)) return null;
    const former = states.get(control);
    if (former?.holding) return null;
    const from = former ? shadeNow(former) : rest;
    if (former) forget(former);
    if (states.size >= maxAnimations) {
      const oldestRelease = Array.from(states.values()).find(state => !state.holding);
      if (!oldestRelease) return null;
      forget(oldestRelease);
    }
    const down = control.matches('.fall-button, .ultimate-control, .run-menu-btn') ? run : normal;
    return track(control, paintFor(control), [[0, from], [1, down]], 92, 'cubic-bezier(.18,.58,.28,1)', true, down);
  }

  function release(state, activate) {
    if (!state?.holding) return;
    const from = shadeNow(state), { control, paint, down } = state;
    forget(state);
    if (motion.matches || document.hidden || !canPress(control) || !paint.isConnected) return;
    if (!activate && Math.abs(from) < .001) return;
    // A very quick tap gets an actual, continuous down-and-back pulse, not a
    // fabricated darker release starting value. Cancel never gets a highlight.
    const knots = !activate ? [[0, from], [1, rest]]
      : from > down * .42 ? [[0, from], [.29, down * .72], [.71, gleam], [1, rest]]
        : [[0, from], [.70, gleam], [1, rest]];
    track(control, paint, knots, activate ? 184 : 112, 'cubic-bezier(.24,.36,.40,1)', false, down);
  }

  document.addEventListener('pointerdown', event => {
    // Don't filter isPrimary: a second finger can use abilities while the first steers.
    if (event.button !== 0 || pointers.has(event.pointerId)) return;
    const state = start(controlAt(event.target));
    if (!state) return;
    state.pointer = event.pointerId;
    if (event.pointerType !== 'mouse') state.bounds = state.control.getBoundingClientRect();
    pointers.set(event.pointerId, state);
  }, options);

  const outsideCapture = (state, event) => {
    // Touch capture can retarget pointermove to the control after a drag out.
    if (!state.control.hasPointerCapture?.(event.pointerId)) return false;
    const { left, top, right, bottom } = state.bounds ??= state.control.getBoundingClientRect();
    const slop = 3;
    return event.clientX < left - slop || event.clientX > right + slop
      || event.clientY < top - slop || event.clientY > bottom + slop;
  };

  document.addEventListener('pointermove', event => {
    const state = pointers.get(event.pointerId);
    if (state && outsideCapture(state, event)) release(state, false);
  }, options);
  document.addEventListener('pointerout', event => {
    const state = pointers.get(event.pointerId);
    if (state && !state.control.contains(event.relatedTarget)) release(state, false);
  }, options);
  document.addEventListener('pointerup', event => {
    const state = pointers.get(event.pointerId);
    if (state) release(state, !outsideCapture(state, event) && state.control.contains(event.target));
  }, options);
  for (const type of ['pointercancel', 'lostpointercapture']) {
    document.addEventListener(type, event => release(pointers.get(event.pointerId), false), options);
  }

  const keyId = event => event.code || event.key;
  const keyActivation = event => event.key === 'Enter' || event.key === ' ';
  document.addEventListener('keydown', event => {
    if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || !keyActivation(event)) return;
    const state = start(controlAt(event.target));
    if (!state) return;
    state.key = keyId(event);
    keys.set(state.key, state);
  }, options);
  document.addEventListener('keyup', event => release(keys.get(keyId(event)), true), options);
  document.addEventListener('focusout', event => {
    const state = states.get(controlAt(event.target));
    if (state?.key !== undefined && !state.control.contains(event.relatedTarget)) release(state, false);
  }, options);

  document.addEventListener('click', event => {
    // Assistive activation can produce a trusted click without either physical event.
    if (!event.isTrusted || event.detail !== 0) return;
    const control = controlAt(event.target);
    if (!states.has(control)) release(start(control), true);
  }, options);

  window.addEventListener('blur', cancelAll, { passive: true });
  window.addEventListener('resize', cancelAll, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAll(); }, options);
  const preferenceChanged = () => { if (motion.matches) cancelAll(); };
  if (motion.addEventListener) motion.addEventListener('change', preferenceChanged);
  else motion.addListener?.(preferenceChanged);
})();
