/* Shared visual-only feedback. Keep the game's existing input and sound handlers. */
(() => {
  'use strict';

  if (!Element.prototype.animate || !window.CSS?.supports('scale', '1')) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = 'button, input:is([type="button"], [type="submit"], [type="reset"]), [role~="button"], [role~="tab"]';
  const unavailable = '[aria-disabled="true" i], [inert], [hidden], [data-press-feedback="off"]';
  const states = new Map();
  const pointers = new Map();
  const keys = new Map();
  const options = { capture: true, passive: true };
  const maxAnimations = 6;
  const rest = 1;
  const downScale = .965;
  const runDownScale = .98; // The painted gameplay controls already have their own inset state.
  const overshoot = 1.006;
  const settleAt = .69;

  const canPress = control => control && control.isConnected && !control.matches(':disabled')
    && !control.closest(unavailable);
  const controlAt = target => target instanceof Element ? target.closest(controls) : null;

  function forget(state) {
    states.delete(state.control);
    state.animation.cancel();
    if (state.pointer !== undefined) pointers.delete(state.pointer);
    if (state.key !== undefined) keys.delete(state.key);
  }

  function cancelAll() {
    for (const state of states.values()) forget(state);
  }

  function currentScale(state) {
    const progress = state.animation.effect.getComputedTiming().progress ?? 0;
    if (state.holding || !state.settle)
      return state.from + (state.to - state.from) * progress;
    if (progress < settleAt) return state.from + (overshoot - state.from) * progress / settleAt;
    return overshoot + (rest - overshoot) * (progress - settleAt) / (1 - settleAt);
  }

  function start(control) {
    if (motion.matches || !canPress(control)) return null;
    const former = states.get(control);
    if (former?.holding) return null;
    const from = former ? currentScale(former) : rest;
    if (former) forget(former);
    if (states.size >= maxAnimations) {
      const oldestRelease = Array.from(states.values()).find(state => !state.holding);
      if (!oldestRelease) return null;
      forget(oldestRelease);
    }
    const to = control.matches('.fall-button, .ultimate-control, .run-menu-btn') ? runDownScale : downScale;
    // Animate the individual scale additively: center/translate/flip/idle animations keep their own transforms.
    const animation = control.animate([{ scale: String(from) }, { scale: String(to) }], {
      id: 'slime-press', duration: 85, easing: 'cubic-bezier(.23,.72,.28,1)', fill: 'both', composite: 'add',
    });
    const state = { control, animation, from, to, holding: true };
    states.set(control, state);
    return state;
  }

  function release(state, activate) {
    if (!state?.holding) return;
    let from = currentScale(state);
    const { control, to } = state;
    forget(state);
    if (motion.matches || !canPress(control)) return;
    // A very fast tap still leaves a small release pulse; a drag-out never gets that pulse.
    if (activate) from = Math.min(from, rest + (to - rest) * .32);
    if (from === rest) return;
    const frames = activate
      ? [{ scale: String(from) }, { scale: String(overshoot), offset: settleAt }, { scale: '1' }]
      : [{ scale: String(from) }, { scale: '1' }];
    const animation = control.animate(frames, {
      id: 'slime-press', duration: activate ? 170 : 105, easing: 'cubic-bezier(.2,.62,.34,1)', composite: 'add',
    });
    const released = { control, animation, from, to: rest, settle: activate };
    states.set(control, released);
    animation.onfinish = () => {
      if (states.get(control) === released) forget(released);
    };
  }

  document.addEventListener('pointerdown', event => {
    // Don't filter isPrimary: a second finger can use abilities while the first steers.
    if (event.button !== 0 || pointers.has(event.pointerId)) return;
    const state = start(controlAt(event.target));
    if (!state) return;
    state.pointer = event.pointerId;
    pointers.set(event.pointerId, state);
  }, options);

  const outsideCapture = (state, event) => {
    // Capture retargets pointermove to the control even after a drag out. Cache bounds
    // once for that gesture so touch movement doesn't force layout every frame.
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAll(); }, options);
  motion.addEventListener?.('change', () => { if (motion.matches) cancelAll(); });
})();
