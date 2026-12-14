/* Shared visual-only feedback. Keep the game's existing input and sound handlers. */
(() => {
  'use strict';

  if (!Element.prototype.animate) return;
  // Typed variables let the button's face catch the light independently of
  // its stationary hit target, including skins with explicitly pinned opacity.
  const registerNumber = name => {
    try {
      if (!window.CSS?.registerProperty) return false;
      CSS.registerProperty({ name, syntax: '<number>', inherits: false, initialValue: '0' });
      return true;
    } catch (error) { return error.name === 'InvalidModificationError'; }
  };
  const fadeProperty = registerNumber('--slime-press-fade');
  const depthProperty = registerNumber('--slime-press-depth');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = 'button, summary, input:is([type="button"], [type="submit"], [type="reset"]), [role~="button"], [role~="tab"]';
  const unavailable = '[aria-disabled="true" i], [inert], [hidden], .hidden, [data-press-feedback="off"]';
  const states = new Map(), pointers = new Map(), keys = new Map();
  const options = { capture: true, passive: true };
  const maxAnimations = 6;
  const rest = 0;
  const normal = -.146;
  const run = -.083; // Do not mute live ability and steering reads.
  const gleam = .024;
  const runButton = '.fall-button, .ultimate-control, .run-menu-btn';
  const springFrames = [[0,0,0,0],[.18,-.060,-.080,2],[.56,.035,.055,-1],[.79,-.006,-.012,.4],[1,0,0,0]];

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
    for (const layer of state.faces) layer.cancel();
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

  function track(control, paint, knots, duration, easing, holding, down, rebound=false) {
    // Animate paint and existing artwork, never the interactive rectangle.
    // Avoid a synthetic child/wrapper that could change native label, layout
    // or pointer behavior. Text-only buttons still get a physical inset.
    const pinnedSkin = fadeProperty && paint.matches(
      '#worldPrevBtn,#worldNextBtn,#worldStartBtn,#wardrobeBtn,.mutation-lab-button,.conveyor-food-pick');
    const skin = getComputedStyle(paint), small = control.matches(runButton);
    const authoredRim = skin.getPropertyValue('--slime-tactile-rim').trim() === 'authored';
    const paintedSurface = paint === control && !authoredRim && !pinnedSkin &&
      (skin.backgroundImage !== 'none' || !['transparent', 'rgba(0, 0, 0, 0)'].includes(skin.backgroundColor));
    const depthOf = shade => shade <= 0 ? Math.min(1, shade / down) : -.12 * shade / gleam;
    const frames = knots.map(([offset, shade]) => {
      const depth = depthOf(shade), pressed = Math.max(0, depth);
      const fade = String(Math.min(0, shade * .56));
      const layer = pinnedSkin ? { '--slime-press-fade': fade }
        : { filter: `brightness(${1 + shade * .84})`, opacity: fade };
      if (depthProperty) layer['--slime-press-depth'] = String(depth);
      if (paintedSurface) layer.boxShadow =
        `inset 0 ${pressed * (small ? 1.7 : 3.2)}px ${pressed * (small ? 2 : 3.5)}px rgba(8,41,59,${pressed * .33}), inset 0 -${pressed * 1.2}px 0 rgba(248,255,255,${pressed * .27})`;
      if (paint !== control) layer.scale = String(1 - depth * .026);
      return { offset, ...layer };
    });
    const options = { duration, easing, fill: holding ? 'both' : 'none', composite: 'add' };
    const animation = paint.animate(frames, { ...options, id: 'slime-press' });
    const faces = [];
    if (paint === control && !control.matches('#wardrobePet,#slime')) {
      for (const part of [...control.children].filter(node =>
        node.matches('span,b,strong,small,em,i,img,svg') &&
        !node.matches('[hidden],.hidden,.sr-only,.visually-hidden')
      ).slice(0, 4)) {
        const offsets = knots.map(([offset, shade]) => {
          const depth = depthOf(shade);
          return { offset, translate: `0 ${depth * (small ? 1 : 2)}px`, scale: String(1 - depth * (small ? .018 : .032)) };
        });
        faces.push(part.animate(offsets, { ...options, id: 'slime-press-face' }));
      }
    }
    if(rebound) {
      // The laboratory's press → rebound → slight return. Only the release
      // moves the whole face; while held its full target stays stable.
      const strength=small?.62:1;
      faces.push(paint.animate(springFrames.map(([offset,x,y,drop])=>({
        offset,scale:`${1+x*strength} ${1+y*strength}`,translate:`0 ${drop*strength}px`
      })),{duration:255,easing:'ease-out',composite:'add',id:'slime-button-spring'}));
    }
    const state = { control, paint, animation, faces, knots, holding, down };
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
    const down = control.matches(runButton) ? run : normal;
    return track(control, paintFor(control), [[0, from], [1, down]], 74, 'cubic-bezier(.18,.62,.27,1)', true, down);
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
      : from > down * .42 ? [[0, from], [.23, down * .76], [.71, gleam], [1, rest]]
        : [[0, from], [.69, gleam], [1, rest]];
    track(control, paint, knots, activate ? 255 : 110, 'cubic-bezier(.25,.36,.44,1)', false, down, activate);
  }

  window.SlimePressFeedback=Object.freeze({
    pulse(control) {
      // Tabs and arrows can rebuild synchronously; give the replacement the
      // same finish instead of running a second effect on a live control.
      if(!states.has(control))release(start(control),true);
    }
  });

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
    if (!event.isTrusted) return;
    const control = controlAt(event.target);
    if (!canPress(control)) return;
    // Assistive activation can produce a trusted click without either physical event.
    if (event.detail === 0 && !states.has(control)) release(start(control), true);
    if (!control.id || motion.matches) return;
    const surface=control.closest('.overlay,.screen,.modal');
    const id=control.id;
    requestAnimationFrame(()=>{
      if(control.isConnected || !surface?.isConnected)return;
      const next=document.getElementById(id);
      // A render can replace the same action (for instance a toggle). Never
      // migrate an animation to a different button or a newly opened menu.
      if(next && surface.contains(next) && next.getClientRects().length)window.SlimePressFeedback.pulse(next);
    });
  }, options);

  window.addEventListener('blur', cancelAll, { passive: true });
  window.addEventListener('resize', cancelAll, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAll(); }, options);
  const preferenceChanged = () => { if (motion.matches) cancelAll(); };
  if (motion.addEventListener) motion.addEventListener('change', preferenceChanged);
  else motion.addListener?.(preferenceChanged);
})();
