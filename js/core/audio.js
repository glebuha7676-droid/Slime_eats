(() => {
  'use strict';

  const SOUND_ROOT = 'assets/audio/';
  function resolveSound(file) {
    const source = file.startsWith('assets/') ? file : SOUND_ROOT + file;
    return window.SlimeAssetPaths?.resolve(source) || source;
  }
  // Increase this value whenever sound files are replaced under the same names.
  // The query string prevents phones and GitHub Pages from keeping stale audio.
  const SOUND_ASSET_VERSION = window.SlimeGameConfig.ASSET_REVISION;
  const ULTIMATE_ASSET_VERSION = 'elemental-cartoon-4';
  // The earlier full mix is retained for comparison, but default playback
  // changes only interface actions. All three profiles share progression.
  const profile = new URLSearchParams(window.location?.search || '').get('audio');
  const TRIAL = profile === 'previous';
  const SOFT_UI = !TRIAL && profile !== 'original';
  const LAYERED_VFX = SOFT_UI && profile !== 'before-vfx';
  const VFX_BANK = 'vfx-layered-1/';
  const vfx = (name, volume, group, spacing = 140) =>
    ({file: VFX_BANK + name + '.mp3', volume, group, spacing, size: 1});
  const VFX_CUES = {
    portalOpen: vfx('portal-open', .70, 'portal-opening', 240),
    portalPass: vfx('portal-pass', .73, 'portal-pass', 220),
    portalShort: vfx('portal-open-short', .69, 'portal-opening', 240),
    mealBeam: vfx('meal-beam', .70, 'foodBeam', 160),
    mealFlash: vfx('meal-ready', .77, 'foodReveal', 140),
    evolutionCharge: vfx('evo-rise-gel', .73, 'evolutionBuild', 155),
    evolutionReady: vfx('evo-ready-gel', .80, 'evolutionReveal', 155),
    homeRewardBurst: vfx('reward', .77, 'reward', 200),
    formHatch: vfx('form-grow', .67, 'form', 250),
    formHush: vfx('form-rest', .66, 'form', 250),
    win: vfx('victory', .78, 'result', 350), fail: vfx('try-again', .67, 'result', 350),
    epic: vfx('impact', .65, 'vfx-accent', 275), coreClean: vfx('core-clean', .79, 'vfx-core', 360),
    fireWindup: vfx('fire-gather', .67, 'ability-charge', 125),
    fireRelease: vfx('fire-bloom', .73, 'ability-impact', 125),
    frostThrow: vfx('snow-throw', .68, 'ability-charge', 125),
    frostBurst: vfx('snow-split', .70, 'ability-impact', 125),
    electricDash: vfx('arc-dash', .66, 'ability-charge', 125),
    electricDischarge: vfx('arc-land', .71, 'ability-impact', 125)
  };
  const themedEvolution = Object.fromEntries(['fire', 'ice'].map(theme => [theme, {
    evolutionCharge: vfx('evo-rise-' + theme, .73, 'evolutionBuild', 155),
    evolutionReady: vfx('evo-ready-' + theme, .80, 'evolutionReveal', 155)
  }]));
  const ULTIMATE_VFX = Object.fromEntries(Object.entries({
    infinityCharge: ['infinity-charge',.69], infinityFusion: ['infinity-fuse',.72],
    infinityLaunch: ['infinity-out',.75], infinityTail: ['infinity-tail',.66],
    phoenixSummon: ['phoenix-rise',.69], phoenixFlight: ['phoenix-flight',.73],
    blizzardGather: ['blizzard-rise',.67], blizzardSurge: ['blizzard-surge',.72],
    thunderCharge: ['thunder-build',.68], thunderWarning: ['thunder-warning',.56],
    thunderStrike: ['thunder-land',.71], thunderFinale: ['thunder-finale',.73]
  }).map(([name,[stem,volume]]) => [name, vfx(stem,volume,'ultimate',0)]));
  const effectCue = (kind, flavor) => {
    if (!LAYERED_VFX) return null;
    if (kind === 'portalOpen' && flavor === 'reduced') return VFX_CUES.portalShort;
    const theme = flavor === 'frost' ? 'ice' : flavor;
    return themedEvolution[theme]?.[kind] || VFX_CUES[kind] || null;
  };
  const UI_BANK = 'ui-soft-r1/';
  const soft = (name, volume, group = 'ui', spacing = 52) =>
    ({file: UI_BANK + name + '.wav', volume, group, spacing, size: 1});
  const UI_CUES = {
    tap: soft('tap', .70), uiPress: soft('press', .74), uiTab: soft('tab', .70), uiSelect: soft('select', .74),
    uiConfirm: soft('confirm', .78, 'confirm', 84), uiBack: soft('back', .72),
    uiToggle: soft('toggle', .71), uiOpen: soft('open', .75, 'panel', 52),
    uiClose: soft('close', .74, 'panel', 46), uiError: soft('locked', .74, 'locked', 160),
    uiWorld: soft('world', .78, 'world', 100),
    mealSwitch: soft('swap', .73), uiFood: soft('reroll', .76),
    uiStart: soft('start', .78, 'confirm', 98),
    mealBeam: soft('food-beam', .70, 'foodBeam', 140),
    mealFlash: soft('food-made', .78, 'foodReveal', 120),
    machineFill: soft('lab-start', .78, 'machine', 100),
    machineProcess: soft('lab-bed', .45, 'motor', 150),
    machineReady: soft('lab-ready', .82, 'machineReveal', 150),
    evolutionCharge: soft('upgrade-rise', .76, 'evolutionBuild', 150),
    evolutionReady: soft('upgrade-done', .85, 'evolutionReveal', 150),
    homeRewardBurst: soft('reward', .80, 'reward', 140),
    homeRewardCollect: soft('pickup', .73, 'pickup', 84)
  };
  const PAUSE_INTERFACE = new Set(['uiOpen','uiClose','uiBack','uiToggle','uiPress','uiConfirm']);
  const softCue = kind => SOFT_UI && (document.body?.dataset.screen === 'home' || PAUSE_INTERFACE.has(kind))
    ? UI_CUES[kind] : null;
  const BANK = 'lab-sound-trial/';
  const trial = (name, volume, group = 'ui', spacing = 42, size = 1) =>
    ({file: BANK + name + '.wav', volume, group, spacing, size});
  const TRIAL_CUES = {
    tap: trial('tap', .66), uiPress: trial('action', .66),
    uiTab: trial('tab', .62), uiSelect: trial('select', .65), uiConfirm: trial('confirm', .75),
    uiBack: trial('back', .67), uiToggle: trial('toggle', .65),
    uiOpen: trial('open', .71, 'panel', 62, 2), uiClose: trial('close', .71, 'panel', 50, 2),
    uiError: trial('deny', .67, 'locked', 160), uiWorld: trial('planet', .72, 'panel', 70, 2),
    mealSwitch: trial('mutation-switch', .67), uiFood: trial('reroll', .70),
    dispenseBuild: trial('dispense-build', .61, 'conveyor', 500),
    mealBeam: trial('meal-laser', .68, 'conveyor', 120),
    mealFlash: trial('meal-made', .72, 'foodResult', 100),
    dispenseReady: trial('meal-made', .69, 'foodResult', 100),
    feedThrow: trial('throw-food', .73, 'feedAction', 110),
    feedCatch: trial('mouth-catch', .74, 'feedCatch', 90),
    chew1: trial('chew-1', .65, 'chew', 95), chew2: trial('chew-2', .67, 'chew', 95),
    chew3: trial('chew-3', .63, 'chew', 95), eatSwallow: trial('gulp', .73, 'swallow', 180),
    happy: trial('slime-happy', .68, 'reaction', 260),
    pet: trial('pet', .68, 'petting', 180),
    evolutionCharge: trial('evolution-charge', .73, 'evolution', 150),
    evolutionReady: trial('evolution-ready', .83, 'evolution', 150),
    formHatch: trial('form-hatch', .65, 'form', 180), formHush: trial('form-hush', .70, 'form', 180),
    machineFill: trial('reactor-start', .74, 'machine', 100),
    machineProcess: trial('reactor-working', .29, 'motor', 150),
    machineReady: trial('reactor-end', .83, 'machine', 100),
    portalOpen: trial('portal-open', .82, 'portal', 100),
    portalPass: trial('portal-pass', .80, 'portal', 100, 2),
    homeRewardBurst: trial('reward-burst', .76, 'reward', 160), homeRewardCollect: trial('reward-pickup', .68, 'pickup', 72),
    coin: trial('token', .65, 'pickup', 72, 2),
    bounce: trial('bounce', .70, 'bounce', 77, 2),
    epic: trial('rare-game', .70, 'bigGameplay', 130, 2),
    fail: trial('retry', .73, 'result', 220),
    win: trial('win', .78, 'result', 220),
    shieldPop: trial('shield', .73, 'shield', 120),
    mineBeep: trial('mine-beep', .51, 'alert', 120),
    mineAlertBeep: trial('mine-alert', .60, 'alert', 104)
  };
  const TEST_ONLY_CUES = new Set(['uiBack','uiToggle','dispenseBuild','dispenseReady','feedThrow',
    'feedCatch','chew1','chew2','chew3','pet','formHatch','formHush']);
  const CAPSULE_PROTECTED_MS = 850;
  const TRIAL_MUSIC = {
    menu: { file: 'quiet-laboratory', volume: .142 },
    anomaly: { file: 'chamber-after-dark', volume: .157 }
  };
  const MUSIC_DIR = 'music/';
  const WORLD_ONE_MINE = 'assets/worlds/slime/audio';
  const FIRE_MINE = 'assets/powers/fire/audio';
  const DEFAULT_MINE = 'mining';
  const TOY_MINE = 'mining-toy';
  const MINE_ASSETS = {
    breakFragile: { file: 'fragile', volume: .60, group: 'breakage', spacing: 48 },
    dryStone: { file: 'dry-chip', volume: .70, group: 'breakage', spacing: 48, directory: 'stone-ui-trial' },
    breakStone: { file: 'stone', volume: .62, group: 'breakage', spacing: 48 },
    breakBedrock: { file: 'bedrock', volume: .64, group: 'breakage', spacing: 48 },
    hitSoft: { file: 'impact-soft', volume: .48, group: 'impact', spacing: 54, directory: WORLD_ONE_MINE },
    hit: { file: 'impact', volume: .57, group: 'impact', spacing: 54 },
    hitHard: { file: 'impact-heavy', volume: .62, group: 'impact', spacing: 54 },
    fireIgnite: { file: 'ignite', volume: .54, group: 'ignite', spacing: 125, directory: FIRE_MINE },
    fireAsh: { file: 'ash', volume: .57, group: 'ash', spacing: 95, directory: FIRE_MINE },
    crystal: { file: 'ore-1', volume: .60, group: 'pickup', spacing: 100 }
  };
  const materialRows = [
    ['slime', 'stone', 'heavy'],
    ['snow', 'glacier', 'ice'],
    ['cracker', 'chocolate', 'caramel'],
    ['ash', 'volcanic', 'heavy'],
    ['cloud', 'stone', 'gold'],
    ['porous', 'veined', 'core-rock']
  ];
  const fieldMaterials = new Set(['slime', 'stone', 'heavy', 'snow', 'cracker', 'chocolate', 'caramel', 'ash', 'volcanic', 'gold', 'cloud']);
  for (const row of materialRows) {
    for (const file of row) {
      if (fieldMaterials.has(file)) {
        MINE_ASSETS['hit-' + file] = {file:'hit-' + file, directory:'materials', takes:3, volume:.65, group:'impact', spacing:54};
      }
      MINE_ASSETS[file] = {file: file === 'ash' ? 'ash-soft' : file, directory:'materials', takes:fieldMaterials.has(file) ? 3 : 2, volume:.67, group:'breakage', spacing:48};
    }
  }
  function trialMineFile(kind, directory, variant) {
    if (kind === 'crystal') return BANK + (variant || 'ore-1') + '.wav';
    if (directory === 'materials' && MINE_ASSETS[kind]) {
      const field = kind.replace(/^hit-/, '').replace('core-rock', 'core');
      const take = Number(variant?.split('-').at(-1)) || 0;
      return `${BANK}materials/${field}-${kind.startsWith('hit-') ? 'hit' : 'break'}-${take}.wav`;
    }
    if ([WORLD_ONE_MINE,DEFAULT_MINE,TOY_MINE,'stone-ui-trial'].includes(directory) && MINE_ASSETS[kind]) {
      return `${BANK}${directory === TOY_MINE ? TOY_MINE : DEFAULT_MINE}/${variant || MINE_ASSETS[kind].file}.wav`;
    }
    return null;
  }

  const MINE_RATES = [.99, 1.035, .965];
  const SOUND_ASSETS = {
    rewardWheelStart: { file: 'reward-terminal/start.mp3', volume: .59, size: 1 },
    rewardWheelTick: { file: 'reward-terminal/index.mp3', volume: .48, size: 2 },
    rewardWheelDetent: { file: 'reward-terminal/detent.mp3', volume: .57, size: 2 },
    rewardWheelLand: { file: 'reward-terminal/land.mp3', volume: .66, size: 1 },
    rewardWheelRare: { file: 'reward-terminal/rare.mp3', volume: .69, size: 1 },
    rewardGift: { file: 'reward-terminal/gift.mp3', volume: .66, size: 1 },
    tap: { file: 'arcade-foley/tap.wav', volume: .64, size: 3 },
    uiPress: { file: 'lab-controls/pad-press.wav', volume: 0.45, size: 3 },
    uiWorld: { file: 'lab-controls/screen-swipe.wav', volume: 0.45, size: 2 },
    uiFood: { file: 'lab-controls/food.wav', volume: .53, size: 2 },
    uiOpen: { file: 'lab-controls/panel-lift.wav', volume: 0.34, size: 2 },
    uiClose: { file: 'lab-controls/panel-seat.wav', volume: 0.36, size: 2 },
    uiTab: { file: 'arcade-foley/tap.wav', volume: 0.29, size: 2 },
    uiSelect: { file: 'arcade-foley/tap.wav', volume: 0.29, size: 2 },
    mealSwitch: { file: 'lab-controls/lab-select.wav', volume: .54, size: 2 },
    mealBeam: { file: 'lab-controls/meal-beam.wav', volume: .53, size: 1 },
    mealFlash: { file: 'lab-controls/light-burst.wav', volume: 0.5, size: 1 },
    evolutionCharge: { file: 'lab-controls/evolution-charge.wav', volume: .50, size: 1 },
    portalOpen: { file: 'lab-controls/portal-unfold.wav', volume: .48, size: 1 },
    portalPass: { file: 'lab-controls/portal-pass.wav', volume: .46, size: 1 },
    uiConfirm: { file: 'arcade-foley/uiConfirm.wav', volume: 0.48, size: 2 },
    uiError: { file: 'lab-controls/locked.wav', volume: 0.4, size: 1 },
    machineFill: { file: 'lab-controls/reactor-start.wav', volume: 0.5, size: 1 },
    machineProcess: { file: 'lab-controls/reactor-field.wav', volume: 0.33, size: 1 },
    machineReady: { file: 'lab-controls/synthesis-success.wav', volume: .67, size: 1 },
    evolutionReady: { file: 'lab-controls/evolution-reward.wav', volume: .59, size: 1 },
    homeRewardBurst: { file: 'lab-controls/home-reward-burst.wav', volume: .46, size: 1 },
    homeRewardCollect: { file: 'lab-controls/home-reward-collect.wav', volume: .36, size: 2 },
    eatSwallow: { file: 'eat-swallow.ogg', volume: .38, size: 2 },
    wardrobeScanner: { file:'wardrobe/scanner.mp3',volume:.53,size:1 },
    wardrobeSeat: { file:'wardrobe/seat.mp3',volume:.45,size:2 },
    wardrobeTapLight: { file:'wardrobe/tap-light.mp3',volume:.45,size:2 },
    wardrobeTapDeep: { file:'wardrobe/tap-deep.mp3',volume:.48,size:2 },
    wardrobeTension: { file:'wardrobe/tension.mp3',volume:.43,size:1 },
    wardrobeLatch: { file:'wardrobe/latch.mp3',volume:.44,size:1 },
    wardrobeHinge: { file:'wardrobe/hinge.mp3',volume:.46,size:1 },
    wardrobeMint: { file:'wardrobe/mint.mp3',volume:.51,size:1 },
    wardrobePrism: { file:'wardrobe/prism.mp3',volume:.51,size:1 },
    wardrobeViolet: { file:'wardrobe/violet.mp3',volume:.53,size:1 },
    wardrobeGold: { file:'wardrobe/gold.mp3',volume:.54,size:1 },
    wardrobeSpectrum: { file:'wardrobe/spectrum.mp3',volume:.55,size:1 },
    wardrobeOpalCharge: { file:'wardrobe/opal-charge.mp3',volume:.48,size:1 },
    wardrobeSend: { file:'wardrobe/send.mp3',volume:.48,size:1 },
    wardrobePocket: { file:'wardrobe/pocket.mp3',volume:.49,size:1 },
    fireWindup: { file: 'assets/powers/fire/audio/fire-gather.wav', volume: .63, size: 1 },
    fireRelease: { file: 'assets/powers/fire/audio/fire-bloom.wav', volume: .66, size: 1 },
    frostThrow: { file: 'assets/powers/frost/audio/snowflake-breath.wav', volume: .63, size: 1 },
    frostBurst: { file: 'assets/powers/frost/audio/snowflake-split.wav', volume: .64, size: 1 },
    electricDash: { file: 'assets/powers/electric/audio/arc-dash.wav', volume: .65, size: 1 },
    electricDischarge: { file: 'assets/powers/electric/audio/arc-break.wav', volume: .64, size: 1 },
    technoShot: { file: 'assets/powers/techno/audio/techno-shot.wav', volume: .48, size: 2 },
    technoPierceShot: { file: 'assets/powers/techno/audio/techno-pierce-shot.wav', volume: .55, size: 2 },
    happy: { file: 'happy.ogg', volume: .36, size: 2 },
    reroll: { file: 'reroll.ogg', volume: .32, size: 2 },
    bounce: { file: 'bounce.ogg', volume: .36, size: 2 },
    epic: { file: 'epic.ogg', volume: .38, size: 2 },
    coin: { file: 'coin.ogg', volume: .34, size: 3 },
    fail: { file: 'fail.ogg', volume: .35, size: 1 },
    win: { file: 'win.ogg', volume: .38, size: 1 }
  };
  const ULTIMATE_ASSETS = {
    infinityCharge: 'assets/powers/infinity/audio/infinity-charge.wav',
    infinityFusion: 'assets/powers/infinity/audio/infinity-fusion.wav',
    infinityLaunch: 'assets/powers/infinity/audio/infinity-launch.wav',
    infinityTail: 'assets/powers/infinity/audio/infinity-tail.wav',
    phoenixSummon: 'assets/powers/fire/audio/casual-phoenix-summon.wav',
    phoenixFlight: 'assets/powers/fire/audio/casual-phoenix-flight-emberwing.wav',
    blizzardGather: 'assets/powers/frost/audio/blizzard-gather.wav',
    blizzardSurge: 'assets/powers/frost/audio/blizzard-surge.wav',
    thunderCharge: 'assets/powers/electric/audio/thunder-charge.wav',
    thunderWarning: 'assets/powers/electric/audio/thunder-warning.wav',
    thunderStrike: 'assets/powers/electric/audio/thunder-strike.wav',
    thunderFinale: 'assets/powers/electric/audio/thunder-finale.wav'
  };
  const ELEMENTAL_CUE_LEVELS = {
    phoenixSummon: .82, phoenixFlight: .86, blizzardGather: .78, blizzardSurge: .85,
    thunderCharge: .82, thunderWarning: .61, thunderStrike: .79, thunderFinale: .82
  };
  const SEEKABLE_ULTIMATE_CUES = new Set(Object.keys(ELEMENTAL_CUE_LEVELS));
  const INTERFACE_CUES = ['uiPress', 'uiTab', 'uiSelect', 'uiOpen', 'uiClose', 'mealSwitch', 'mealBeam', 'mealFlash', 'uiWorld', 'machineFill', 'machineProcess', 'machineReady', 'evolutionReady', 'homeRewardBurst', 'homeRewardCollect', 'eatSwallow', 'evolutionCharge', 'portalOpen', 'portalPass'];
  const ACTIVE_ABILITY_CUES = ['fireWindup', 'fireRelease', 'frostThrow', 'frostBurst', 'electricDash', 'electricDischarge'];
  const MUSIC = {
    menu: { file: 'cozy-stage-menu', volume: .12 },
    anomaly: { file: 'tense-future', volume: .14 }
  };

  function assetPaths() {
    const files = Object.values(SOUND_ASSETS).map(cue => cue.file);
    for (const file of Object.values(ULTIMATE_ASSETS)) files.push(file);
    for (const cue of [...Object.values(UI_CUES), ...Object.values(TRIAL_CUES), ...Object.values(VFX_CUES),
      ...Object.values(themedEvolution).flatMap(Object.values), ...Object.values(ULTIMATE_VFX)]) files.push(cue.file);
    for (const [collection, dir] of [[MUSIC, MUSIC_DIR], [TRIAL_MUSIC, BANK]]) {
      for (const { file } of Object.values(collection)) files.push(`${dir}${file}.ogg`, `${dir}${file}.mp3`);
    }
    for (const [kind, cue] of Object.entries(MINE_ASSETS)) {
      if (kind === 'crystal') {
        files.push(...[1, 3, 5].flatMap(value => [`ore-field/ore-${value}.wav`, trialMineFile(kind,'ore-field',`ore-${value}`)]));
      } else if (cue.takes) {
        for (let take = 0; take < cue.takes; take++) {
          const variant = `${cue.file}-${take}`;
          files.push(`${cue.directory}/${variant}.wav`, trialMineFile(kind,cue.directory,variant));
        }
      } else {
        const directories = cue.directory ? [cue.directory] : [WORLD_ONE_MINE, DEFAULT_MINE, TOY_MINE];
        for (const directory of directories) {
          files.push(`${directory}/${cue.file}.wav`, trialMineFile(kind,directory));
        }
      }
    }
    return [...new Set(files.filter(Boolean).map(resolveSound))];
  }

  function createAudioSystem({ isEnabled = () => true, mineSound = 'default', mineWorld = () => null } = {}) {
    let audioContext = null;
    let mealTimers = [];
    let cueSerial = 0, muteEpoch = 0, capsuleProtectedUntil = 0;
    const trialGroupTime = new Map(), trialVoices = new Map();
    function stopMealSounds() {
      mealTimers.forEach(clearTimeout);
      mealTimers = [];
    }
    let pendingCrystal = null;
    const ultimateTracks = new Map();
    const soundPools = new Map();
    const takeIndex = new Map();
    const lastMineCue = new Map();
    let musicName = null;
    let musicPlayback = null;
    let musicStart = null;
    const fadingMedia = new Set();
    let musicRequest = 0;
    const musicOffsets = {};
    const musicBuffers = {};

    // Keep the foreground cue at its authored level; ease just the background.
    const playingBackground = new Map();
    let duckLevel = 1;
    let duckUntil = 0;
    let duckFrame = 0;
    function updateDuck(now) {
      const remaining = duckUntil - now;
      const target = remaining > 0 ? .70 : 1;
      const step = remaining > 0 ? .37 : .095;
      duckLevel += (target - duckLevel) * step;
      if (Math.abs(1 - duckLevel) < .004 && remaining <= 0) duckLevel = 1;
      for (const [audio, volume] of playingBackground) {
        if (audio.paused || audio.ended) playingBackground.delete(audio);
        else audio.volume = volume * duckLevel;
      }
      const music = musicPlayback;
      if (music?.duckGain) music.duckGain.gain.setTargetAtTime(duckLevel, audioContext.currentTime, .018);
      if (music?.audio) music.audio.volume = music.audio.fadeVolume * duckLevel;
      duckFrame = duckLevel < 1 || remaining > 0 ? requestAnimationFrame(updateDuck) : 0;
    }

    function duckForAbility(seconds) {
      if (!isEnabled() || document.hidden) return;
      duckUntil = Math.max(duckUntil, performance.now() + seconds * 1000);
      if (!duckFrame) updateDuck(performance.now());
    }

    function getAudioContext() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      audioContext ||= new Context();
      return audioContext;
    }

    function fadeMedia(audio, target, seconds, done) {
      const from = audio.fadeVolume ?? audio.volume;
      const started = performance.now();
      function step(now) {
        const t = Math.min(1, (now - started) / (seconds * 1000));
        audio.fadeVolume = from + (target - from) * t;
        audio.volume = audio.fadeVolume * duckLevel;
        if (t < 1) audio.fadeFrame = requestAnimationFrame(step);
        else done?.();
      }
      cancelAnimationFrame(audio.fadeFrame);
      audio.fadeFrame = requestAnimationFrame(step);
    }

    function pauseMusic(immediate = false) {
      musicRequest++;
      musicStart = null;
      if (!musicPlayback) return;
      const { name, source, gain, startedAt, offset, audio } = musicPlayback;
      musicPlayback = null;
      if (audio) {
        musicOffsets[name] = audio.currentTime;
        cancelAnimationFrame(audio.fadeFrame);
        if (immediate) audio.pause();
        else {
          fadingMedia.add(audio);
          fadeMedia(audio, 0, .65, () => { audio.pause(); fadingMedia.delete(audio); });
        }
        return;
      }
      musicOffsets[name] = (offset + audioContext.currentTime - startedAt) % source.buffer.duration;
      const now = audioContext.currentTime;
      gain.gain.cancelAndHoldAtTime ? gain.gain.cancelAndHoldAtTime(now) : gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, immediate ? .006 : .16);
      source.stop(now + (immediate ? .025 : .78));
    }

    async function startMusic(name, request) {
      const track = (TRIAL ? TRIAL_MUSIC : MUSIC)[name];
      const base = `assets/audio/${TRIAL ? BANK : MUSIC_DIR}${track.file}`;
      const isCurrent = () => request === musicRequest && name === musicName && isEnabled();
      if (location.protocol !== 'file:' && audioContext) {
        try {
          musicBuffers[name] ||= fetch(`${base}.ogg`).then(response => {
            if (!response.ok) throw new Error('Music download failed');
            return response.arrayBuffer();
          }).then(bytes => audioContext.decodeAudioData(bytes));
          const buffer = await musicBuffers[name];
          if (!isCurrent()) return;
          const source = audioContext.createBufferSource();
          const gain = audioContext.createGain();
          const now = audioContext.currentTime;
          const offset = (musicOffsets[name] || 0) % buffer.duration;
          source.buffer = buffer;
          source.loop = true;
          const duckGain = audioContext.createGain();
          duckGain.gain.value = duckLevel;
          source.connect(gain).connect(duckGain).connect(audioContext.destination);
          source.onended = () => { source.disconnect(); gain.disconnect(); duckGain.disconnect(); };
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(track.volume, now+.95);
          source.start(now, offset);
          musicPlayback = {name, source, gain, duckGain, offset, startedAt:now};
          return;
        } catch {
          delete musicBuffers[name];
        }
      }
      if (!isCurrent()) return;
      const audio = new Audio();
      const format = audio.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
      audio.src = `${base}.${format}`;
      audio.loop = true;
      audio.fadeVolume = audio.volume = 0;
      audio.currentTime = musicOffsets[name] || 0;
      musicPlayback = {name,audio};
      try { await audio.play(); if (isCurrent()) fadeMedia(audio, track.volume, .95); }
      catch { if (isCurrent()) musicPlayback = null; }
    }

    function setMusic(name, { gesture = false, restart = false } = {}) {
      if (musicName !== name || restart || !isEnabled()) pauseMusic();
      if (restart && name) musicOffsets[name] = 0;
      musicName = name;
      if (!name || !isEnabled()) return;
      // Do not start the new music or prime audio on a mere page load.
      if ((TRIAL || SOFT_UI) && !audioContext && !gesture) return;
      if (location.protocol !== 'file:') {
        const context = getAudioContext();
        if (context?.state === 'suspended' && (gesture || !musicPlayback)) context.resume().catch(() => {});
      }
      if (musicPlayback || musicStart) return;
      const request = ++musicRequest;
      musicStart = startMusic(name, request).finally(() => {
        if (request === musicRequest) musicStart = null;
      });
    }

    function mineDirectory() {
      if (mineWorld() === 1) return WORLD_ONE_MINE;
      return mineSound === 'toy' ? TOY_MINE : DEFAULT_MINE;
    }

    function preloadMineAudio({ fire = false } = {}) {
      if (!isEnabled() || document.hidden || typeof Audio === 'undefined') return false;
      const directory = mineDirectory();
      for (const [name, config] of Object.entries(MINE_ASSETS)) {
        if (!config.directory || config.directory === directory || (fire && config.directory === FIRE_MINE)) {
          getSoundPool(name, name === 'crystal' ? 'ore-field' : config.directory || directory);
        }
      }
      getSoundPool('crystal', 'ore-field', 'ore-3');
      getSoundPool('crystal', 'ore-field', 'ore-5');
      return true;
    }

    function preloadInterfaceAudio() {
      if (!isEnabled() || document.hidden || typeof Audio === 'undefined') return;
      if (!TRIAL && !SOFT_UI) { for (const name of INTERFACE_CUES) getSoundPool(name); return; }
      // Only tiny, near-certain cues preload at home. No music, mining, long
      // synthesis stems, or ability banks compete with the critical boot art.
      for (const name of ['uiPress','uiOpen','uiClose','uiTab','uiSelect','tap','uiToggle','uiStart']) getSoundPool(name);
    }

    function preloadWardrobeAudio() {
      if (!isEnabled() || document.hidden) return;
      for (const name of Object.keys(SOUND_ASSETS)) {
        if (name.startsWith('wardrobe')) getSoundPool(name);
      }
    }

    function preloadGameAudio() {
      if (!isEnabled() || document.hidden || typeof Audio === 'undefined') return false;
      preloadInterfaceAudio();
      preloadMineAudio();
      for (const name of ACTIVE_ABILITY_CUES) getSoundPool(name);
      getSoundPool('technoShot');
      getSoundPool('technoPierceShot');
      for (const name of Object.keys(ULTIMATE_ASSETS)) getSoundPool(name);
      if (location.protocol !== 'file:') {
        for (const name of SEEKABLE_ULTIMATE_CUES) preloadUltimateTrack(name);
      }
      return true;
    }

    function preloadUltimateTrack(name) {
      if (ultimateTracks.has(name)) return;
      const [audio] = getSoundPool(name);
      // A local Blob can seek after a pause even if the preview server ignores byte ranges.
      const track = { url: '' };
      ultimateTracks.set(name, track);
      fetch(audio.src).then(response => {
        if (!response.ok) throw new Error('Ultimate audio unavailable');
        return response.blob();
      }).then(blob => {
        track.url = URL.createObjectURL(blob);
        if (audio.paused && audio.currentTime === 0) {
          audio.preload = 'auto';
          audio.src = track.url;
        }
      }).catch(() => { ultimateTracks.delete(name); });
    }

    function playUltimateCue(name, latenessMs = 0, { resume = false } = {}) {
      if (!ULTIMATE_ASSETS[name] || !isEnabled() || document.hidden) return;
      const audio = getSoundPool(name)?.[0];
      if (!audio) return;
      const offset = Math.max(0, latenessMs) / 1000;
      if (Number.isFinite(audio.duration) && offset >= audio.duration) return;
      audio.pause();
      const localUrl = ultimateTracks.get(name)?.url;
      if (localUrl && audio.src !== localUrl) {
        audio.src = localUrl;
      }
      const continuing = resume && Math.abs(audio.currentTime - offset) < .06;
      if (!continuing) audio.currentTime = offset;
      duckForAbility(Number.isFinite(audio.duration) ? audio.duration - offset : .55);
      audio.play()?.catch(() => {});
    }

    function fallbackSound(kind = 'tap') {
      if (!isEnabled() || document.hidden) return;
      try {
        if (!getAudioContext()) return;
        if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const now = audioContext.currentTime;
        const configs = {
          tap: [300, .035, 'sine'], eatSwallow: [420, .08, 'sine'],
          happy: [680, .13, 'sine'], reroll: [220, .08, 'triangle'],
          hit: [105, .075, 'square'], hitHard: [82, .11, 'square'], break: [145, .09, 'sawtooth'], bounce: [260, .055, 'sine'],
          epic: [760, .18, 'sine'], coin: [900, .06, 'sine'], fail: [110, .22, 'sawtooth'], win: [620, .32, 'triangle'],
          shieldPop: [620, .095, 'sine'], mineBeep:[430,.055,'sine'], mineAlertBeep:[570,.045,'sine']
        };
        const [frequency, duration, type] = configs[kind] || configs.tap;
        oscillator.frequency.setValueAtTime(frequency, now);
        if (kind === 'shieldPop') oscillator.frequency.exponentialRampToValueAtTime(75, now + duration);
        oscillator.type = type;
        if(kind==='mineBeep'||kind==='mineAlertBeep'){
          gain.gain.setValueAtTime(.001,now);
          gain.gain.exponentialRampToValueAtTime(kind==='mineBeep'?.014:.022,now+.006);
        }else gain.gain.setValueAtTime(.045, now);
        gain.gain.exponentialRampToValueAtTime(.001, now + duration);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + duration);
      } catch (_) {
        // Audio is an optional enhancement; gameplay must continue without it.
      }
    }

    function getSoundPool(kind, directory, variant, flavor) {
      const ultimate = ULTIMATE_ASSETS[kind];
      const mine = MINE_ASSETS[kind];
      const mineFile = mine ? (TRIAL && trialMineFile(kind,directory,variant)) || `${directory}/${variant || mine.file}.wav` : null;
      const trialCue = effectCue(kind, flavor) || softCue(kind) || (TRIAL ? TRIAL_CUES[kind] : null);
      const key = mineFile || (SOFT_UI && trialCue ? trialCue.file : kind);
      if (soundPools.has(key)) return soundPools.get(key);
      const config = ultimate ? (LAYERED_VFX && ULTIMATE_VFX[kind]) || { file: ultimate, volume: ELEMENTAL_CUE_LEVELS[kind] ?? 1, size: 1 }
        : mine ? { file: mineFile, volume: mine.volume, size: MINE_RATES.length } : trialCue || SOUND_ASSETS[kind];
      if (!config || typeof Audio === 'undefined') return null;
      const version = config.file.startsWith(VFX_BANK) ? 'layered-vfx-1' : config.file.startsWith(UI_BANK) ? 'soft-interface-1' : config.file.startsWith(BANK) ? 'slime-sound-trial-1' : ultimate ? ULTIMATE_ASSET_VERSION : ACTIVE_ABILITY_CUES.includes(kind) ? 'elemental-cartoon-4' : directory === 'materials' ? 'material-field-8' : SOUND_ASSET_VERSION;
      const pool = Array.from({ length: config.size }, () => {
        const source = resolveSound(config.file);
        const audio = new Audio();
        audio.preload = SEEKABLE_ULTIMATE_CUES.has(kind) && location.protocol !== 'file:' ? 'none' : 'auto';
        audio.src = new URL(`${source}?v=${version}`, document.baseURI).href;
        audio.volume = config.volume;
        audio.loop = kind === 'machineProcess';
        return audio;
      });
      pool.cursor = 0;
      soundPools.set(key, pool);
      return pool;
    }

    function playSoundAsset(kind, crystalValue = 0, flavor) {
      if (kind === 'break') kind = 'breakStone';
      const mine = MINE_ASSETS[kind];
      const trialCue = effectCue(kind, flavor) || softCue(kind) || (TRIAL && TRIAL_CUES[kind]);
      const now = performance.now();
      if ((TRIAL || SOFT_UI) && kind.startsWith('wardrobe')) {
        // Preserve the approved chest mix. Generic UI ticks yield to its reveal.
        if (/^(wardrobeMint|wardrobePrism|wardrobeViolet|wardrobeGold|wardrobeSpectrum|wardrobeOpalCharge)$/.test(kind)) {
          capsuleProtectedUntil = now + CAPSULE_PROTECTED_MS;
        }
      }
      if (trialCue) {
        if (now < capsuleProtectedUntil && ((trialCue.group === 'ui' && kind !== 'uiConfirm') || trialCue.group === 'vfx-accent')) return;
        if (now - (trialGroupTime.get(trialCue.group) ?? -Infinity) < trialCue.spacing) return;
        trialGroupTime.set(trialCue.group, now);
      }
      if (mine) {
        const now = performance.now();
        if (now - (lastMineCue.get(mine.group) ?? -Infinity) < mine.spacing) return;
        lastMineCue.set(mine.group, now);
      }
      const directory = kind === 'crystal' ? 'ore-field' : mine ? mine.directory || mineDirectory() : null;
      const worldOneCrystal = kind === 'crystal';
      let materialFile;
      if (directory === 'materials') {
        const take = takeIndex.get(kind) || 0;
        materialFile = mine.file + '-' + take;
        takeIndex.set(kind, (take + 1) % mine.takes);
      }
      const variant = worldOneCrystal && crystalValue >= 3 ? (crystalValue >= 5 ? 'ore-5' : 'ore-3') : materialFile;
      const pool = getSoundPool(kind, directory, variant, flavor);
      if (!pool) {
        if (!mine && !TEST_ONLY_CUES.has(kind)) fallbackSound(kind);
        return;
      }
      const slot = pool.cursor++ % pool.length;
      const audio = pool[slot];
      if (trialCue) {
        for (const [voice, state] of trialVoices) {
          if (voice.paused || voice.ended) trialVoices.delete(voice);
          else if (voice !== audio && state.group === trialCue.group && ['panel','form','ui','vfx-accent','ability-charge','ability-impact'].includes(trialCue.group)) {
            voice.pause(); trialVoices.delete(voice); playingBackground.delete(voice);
          }
        }
        // Keep bounded overlap: texture tails can yield, portals/reveals and
        // existing elemental/wardrobe sounds are never stolen by buttons.
        if (trialVoices.size >= 5 && !trialVoices.has(audio)) {
          const item = [...trialVoices].find(([,state]) => ['ui','chew','conveyor','reaction','petting','pickup','vfx-accent'].includes(state.group));
          if (item) { item[0].pause(); trialVoices.delete(item[0]); playingBackground.delete(item[0]); }
          else if (['ui','chew','reaction','petting','pickup','vfx-accent'].includes(trialCue.group)) return;
        }
        trialVoices.set(audio, trialCue);
      }
      if (SOFT_UI && kind === 'machineProcess') {
        cancelAnimationFrame(audio.fadeFrame);
        fadingMedia.delete(audio);
        delete audio.fadeVolume;
      }
      if (!audio.paused) audio.pause();
      audio.currentTime = 0;
      if (mine) {
        audio.preservesPitch = false;
        audio.playbackRate = worldOneCrystal || mine.takes === 3 ? 1 : MINE_RATES[slot];
      }
      if (ACTIVE_ABILITY_CUES.includes(kind)) {
        duckForAbility(Number.isFinite(audio.duration) ? audio.duration : .48);
      } else {
        const volume = trialCue?.volume ?? (mine?.volume ?? SOUND_ASSETS[kind].volume) * (TRIAL && mine ? .88 : 1);
        playingBackground.set(audio, volume);
        audio.volume = volume * duckLevel;
        audio.onended = () => { playingBackground.delete(audio); trialVoices.delete(audio); };
      }
      const attempt = audio.play();
      if (attempt?.catch) attempt.catch(error => {
        if (trialVoices.has(audio) && audio.paused) trialVoices.delete(audio);
        if (!mine && error?.name !== 'AbortError' && !trialCue) fallbackSound(kind);
      });
    }

    function preloadRewardsAudio() {
      if (!isEnabled() || document.hidden) return;
      for (const name of ['rewardWheelStart','rewardWheelTick','rewardWheelDetent','rewardWheelLand','rewardWheelRare','rewardGift']) getSoundPool(name);
    }

    function sound(kind = 'tap', timing = {}) {
      if (kind === 'coreClean' && !LAYERED_VFX) kind = 'epic';
      if (!isEnabled() || document.hidden || !TRIAL && TEST_ONLY_CUES.has(kind) && !effectCue(kind, timing.flavor) && !softCue(kind) && !SOUND_ASSETS[kind]) return;
      if (kind === 'uiStart' && !softCue(kind)) kind = 'uiPress';
      cueSerial++;
      if (kind === 'crystal') {
        if (pendingCrystal) {
          pendingCrystal.value = Math.max(pendingCrystal.value, timing.value || 0);
          return;
        }
        const cue = { value: timing.value || 0 };
        pendingCrystal = cue;
        // When one strike breaks several veins, use the richest reward's chime.
        queueMicrotask(() => {
          if (pendingCrystal !== cue) return;
          pendingCrystal = null;
          if (isEnabled() && !document.hidden) playSoundAsset(kind, cue.value);
        });
        return;
      }
      if (kind === 'eat' || kind === 'eatSlow') {
        stopMealSounds();
        if (TRIAL) playSoundAsset('feedThrow');
        const swallowDelay = timing.swallowDelay ?? (kind === 'eatSlow' ? 2530 : 720);
        const schedule = (cue, delay) => mealTimers.push(setTimeout(() => {
          if (isEnabled() && !document.hidden) playSoundAsset(cue);
        }, delay));
        if (TRIAL) {
          const catchMs = timing.catchMs ?? 250;
          const chews = timing.chews ?? 2;
          const step = (swallowDelay-catchMs) / Math.max(1,chews);
          schedule('feedCatch',catchMs);
          for (let i=0;i<chews;i++) schedule(`chew${1+i%3}`,catchMs + Math.round((i+.35)*step));
        }
        schedule('eatSwallow',swallowDelay);
        return;
      }
      playSoundAsset(kind, 0, timing.flavor);
    }

    function installControlAudio() {
      if (!TRIAL && !SOFT_UI) return;
      // Let the action handlers speak first, then fill unscored UI paths. No
      // physical input noise for held shaft steering or for a disabled option.
      document.addEventListener('click', event => {
        if (!event.isTrusted || !isEnabled()) return;
        const el = event.target.closest?.('button,[role="button"],input[type="checkbox"],input[type="radio"]');
        if (!el || el.matches(':disabled,[aria-disabled="true"],[data-offer-index],#fallLeftBtn,#fallRightBtn,#fallAttackBtn,#abilityBtn,#infinitySwapBtn,#wardrobeTapCase,#worldStartBtn')
          || el.closest('[inert]') || el.getAttribute('aria-busy') === 'true') return;
        if (SOFT_UI && document.body.dataset.screen !== 'home' && !el.closest('#runMenuOverlay,#resultOverlay')) return;
        const serial = cueSerial, epoch = muteEpoch;
        const kind = el.matches('input,[role="switch"],[aria-pressed]:not([role="tab"])') ? 'uiToggle'
          : el.matches('[role="tab"]') ? 'uiTab'
          : /закрыть|назад|позже|отмена|отменить|close|back|cancel/i.test(el.getAttribute('aria-label') || el.textContent.trim()) ? 'uiBack'
          : 'tap';
        setTimeout(() => {
          if (cueSerial === serial && epoch === muteEpoch && !event.defaultPrevented && isEnabled() && !document.hidden) sound(kind);
        },0);
      },{capture:true, passive:true});
    }

    function stopSynthMotor() {
      for (const key of ['machineProcess', UI_CUES.machineProcess.file]) {
        const motor = soundPools.get(key)?.[0];
        if (!motor) continue;
        trialVoices.delete(motor);
        playingBackground.delete(motor);
        if (key === UI_CUES.machineProcess.file && !motor.paused && !document.hidden) {
          fadingMedia.add(motor);
          fadeMedia(motor, 0, .085, () => { motor.pause(); fadingMedia.delete(motor); });
        } else motor.pause();
      }
    }

    function stopUltimateAudio() {
      duckUntil = 0;
      for (const name of Object.keys(ULTIMATE_ASSETS)) {
        const audio = soundPools.get(name)?.[0];
        audio?.pause();
      }
    }

    function stopAllSounds() {
      cancelAnimationFrame(duckFrame);
      duckFrame = duckUntil = 0;
      duckLevel = 1;
      playingBackground.clear();
      pauseMusic(true);
      for (const audio of fadingMedia) {
        cancelAnimationFrame(audio.fadeFrame);
        audio.pause();
      }
      fadingMedia.clear();
      lastMineCue.clear();
      pendingCrystal = null;
      stopMealSounds();
      muteEpoch++;
      trialVoices.clear();
      trialGroupTime.clear();
      capsuleProtectedUntil = 0;
      soundPools.forEach((pool, kind) => pool.forEach(audio => {
        audio.pause();
        if (!ULTIMATE_ASSETS[kind]) audio.currentTime = 0;
      }));
      if (audioContext?.state === 'running') audioContext.suspend().catch(() => {});
    }

    return Object.freeze({ sound, stopSynthMotor, materialRows, stopAllSounds, preloadInterfaceAudio, preloadRewardsAudio, preloadWardrobeAudio, preloadGameAudio, preloadMineAudio, playUltimateCue, stopUltimateAudio, setMusic, installControlAudio });
  }

  window.SlimeAudio = Object.freeze({ createAudioSystem, assetPaths, isLabTrial: TRIAL, hasSoftUI: SOFT_UI, hasLayeredVfx: LAYERED_VFX });
})();
