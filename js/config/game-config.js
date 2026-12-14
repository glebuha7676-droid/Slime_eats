(() => {
  'use strict';

  const CAMPAIGN_DEPTHS = Object.freeze({1:450,3:500,4:550,5:600,6:650});
  const LEGACY_CAMPAIGN_DEPTH = 500;
  const WORLD_LEVELS = Object.fromEntries([1, 3, 4, 5, 6].map(id => [id, [
      ...Array.from({ length: 5 }, () => ({
        depth: CAMPAIGN_DEPTHS[id],
        features: { dynamite: false, medkit: true, hazards: true, boss: false },
        utilityCadence: 0, sections: ['descent']
      }))
    ] ]));

  const WORLDS = [
    {
      id: 1, name: 'Каменные глубины', targetDepth: 500, reward: 300,
      pathWidth: 3, minPathWidth: 3, turnRate: .08,
      hardCap: .08, reinforcedCap: .018, oreChance: .075, specialChance: .16,
      sky: '#63825b', earth: '#3b3027', deep: '#171c20', accent: '#54d7b0', icon: '🌿',
      materials: ['packedDirt', 'stone', 'obsidian'], palette: 'earth',
      cellSize: 72, hazardChance: .055
    },
    {
      id: 2, name: 'Ледяная пещера', targetDepth: 1000, reward: 700,
      active: false, status: 'removed',
      pathWidth: 3, minPathWidth: 2, turnRate: .18,
      hardCap: .15, reinforcedCap: .02, oreChance: .06, specialChance: .115,
      sky: '#4b7f97', earth: '#244452', deep: '#10232d', accent: '#67e8f9', icon: '🧊',
      materials: ['iceLight', 'snowPacked', 'glacier'], palette: 'ice',
      cellSize: 72, hazardChance: .075
    },
    {
      id: 3, name: 'Конфетная фабрика', targetDepth: 1000, reward: 1550,
      pathWidth: 2, minPathWidth: 2, turnRate: .28,
      hardCap: .27, reinforcedCap: .07, oreChance: .075, specialChance: .095,
      sky: '#8f4b82', earth: '#4a244d', deep: '#21142d', accent: '#f472b6', icon: '🍬',
      materials: ['candy', 'cookie', 'stone'], palette: 'candy',
      cellSize: 72
    },
    {
      id: 4, name: 'Магмовое ядро', targetDepth: 1000, reward: 3300,
      pathWidth: 2, minPathWidth: 1, turnRate: .37,
      hardCap: .39, reinforcedCap: .15, oreChance: .09, specialChance: .082,
      sky: '#7d3426', earth: '#45221e', deep: '#1b1112', accent: '#fb7185', icon: '🌋',
      materials: ['basalt', 'lavaRock', 'metal'], palette: 'lava',
      cellSize: 72
    },
    {
      id: 5, name: 'Небесный мир', targetDepth: 500, reward: 3300,
      pathWidth: 3, minPathWidth: 2, turnRate: .18,
      sky: '#686699', earth: '#363650', deep: '#24273d', accent: '#edcf78', icon: '☁️',
      materials: ['sand', 'sandstone', 'desertBedrock'], palette: 'sky', cellSize: 72
    }
  ];

  WORLDS.push({...WORLDS[0],id:6,name:'Очаг аномалии',earth:'#352044',deep:'#160e26',accent:'#b2ef44',icon:'🌀'});

  // One temporary gameplay template; planets differ only in their presentation.
  for (const world of WORLDS) if (world.active !== false) {
    Object.assign(world, { sharedDescent: true, targetDepth: CAMPAIGN_DEPTHS[world.id], cellSize: 72,
      pathWidth: 3, minPathWidth: 3, turnRate: .08 });
  }

  const PHYSICS = {
    gridCell: 55,
    gravityBase: 240,
    gravityPerWorld: 0,
    maxFallSpeedBase: 360,
    maxFallSpeedWorld1: 305,
    maxFallSpeedPerWorld: 0,
    weakBreakDrag: .70,
    fragileBreakDrag: .64,
    snowBreakDrag: .82,
    snowflakeBreakDrag: .90,
    denseBreakDrag: .92,
    flightKeepSoft: .80,
    flightKeepDense: .55,
    flightKeepHard: .28,
    impactClusterMs: 150,
    bounceMin: 70,
    bounceMax: 215,
    sideBounceMax: 195,
    bounceGraceMs: 165,
    segmentMinRows: 3,
    segmentMaxRows: 6
  };

  const BLOCK_TIERS = {
    soft: { label: 'Лёгкий', shock: .55, drag: .99, coin: .72 },
    dense: { label: 'Плотный', shock: .82, drag: .95, coin: 1 },
    hard: { label: 'Твёрдый', shock: 1.05, drag: .91, coin: 1.45 },
    reinforced: { label: 'Усиленный', shock: 1.22, drag: .88, coin: 2.05 },
    special: { label: 'Особый', shock: .72, drag: .96, coin: 1.30 }
  };

  const WORLD_SPRITE_NAMES = {
    6: ['ground-weak','stone','stone-reinforced','stone-hazard','ground-weak-liquid','stone-liquid','stone-reinforced-liquid','heal','portal'],
    1: ['dirt-grass', 'ground-weak', 'stone', 'stone-reinforced', 'ground-weak-liquid', 'stone-liquid', 'stone-reinforced-liquid', 'stone-hazard', 'heal', 'portal'],
    // These two sprites belong to the frost mutation; there is no playable ice world.
    2: ['snow-packed', 'snowflake'],
    3: ['candy-light', 'cookie-packed', 'candy-normal', 'candy-reinforced', 'stone-hazard', 'ground-weak-liquid', 'stone-liquid', 'stone-reinforced-liquid', 'heal', 'portal'],
    4: ['ash', 'volcanic-earth', 'basalt', 'stone-hazard', 'ground-weak-liquid', 'stone-liquid', 'stone-reinforced-liquid', 'heal', 'portal'],
    5: ['sand', 'sandstone', 'desert-bedrock', 'stone-hazard', 'ground-weak-liquid', 'stone-liquid', 'stone-reinforced-liquid', 'heal', 'portal']
  };

  const FOOD_ART_OFFSETS = {
    apple: [3.4, -5], blackHoleCandy: [5, -3.8], bun: [-5.6, -7.8], burger: [2.2, -.9], cheese: [0, -1.9],
    diamondJelly: [3.1, 1.9], donut: [-1.9, -3.1], dragonRamen: [3.1, 2.8], giantMochi: [7.5, -1.6],
    giantPizza: [-.9, 3.4], goldenFeast: [1.9, 6.2], gummy: [-5, 2.5], hotdog: [.9, -2.5], iceCream: [1.6, .9],
    jellyShield: [0, -2.8], kingPudding: [5.9, -.9], magnetCandy: [-1.2, -3.1], moonMochi: [-1.9, -3.4],
    pepper: [-2.5, -7.8], phoenixPepper: [-2.8, 0], popcorn: [-1.2, -4.1], powerPizza: [-.9, 1.2], prismApple: [5.9, 0],
    prismBerry: [6.2, 8.1], prismPear: [10.9, 7.5], pudding: [-4.7, -2.5], rainbowCake: [1.6, 6.6],
    rainbowHeart: [-1.2, 7.5], soda: [-3.4, .6], spicyBurger: [-2.8, .9], starFruit: [1.6, -1.9], steak: [1.2, -1.6],
    voidFruit: [5.9, 7.5], yogurt: [-2.5, -6.6]
  };

  const SKINS = [
    { id: 'classic', name: 'Классический', className: 'skin-classic', icon: '🟢', condition: 'Доступен сразу', colors: ['#e9ff9c', '#67d348', '#2fa345'] },
    { id: 'cat', name: 'Котик', className: 'skin-cat', icon: '🐱', world: 2, condition: 'Пройди первую шахту', colors: ['#ffe0e8', '#ff92ad', '#dc557b'] },
    { id: 'water', name: 'Капля воды', className: 'skin-water', icon: '💧', world: 3, condition: 'Открой шахту 2', colors: ['#e3fbff', '#50c9f2', '#1688c6'] },
    { id: 'honey', name: 'Медовый', className: 'skin-honey', icon: '🍯', cost: 15, condition: 'Купить за 15 осколков Аномалии', colors: ['#fff0a6', '#f4a629', '#c96b15'] },
    { id: 'dumpling', name: 'Дамплинг', className: 'skin-dumpling', icon: '🥟', world: 4, condition: 'Открой шахту 3', colors: ['#fff9e8', '#ead9b7', '#ba8d62'] },
    { id: 'ball', name: 'Футбольный мяч', className: 'skin-ball', icon: '⚽', cost: 12, condition: 'Купить за 12 осколков Аномалии', colors: ['#ffffff', '#edf2f5', '#b9c7d1'] }
  ];

  const UPGRADES = {
    stomachLevel: {
      name: 'Желудок', icon: 'stomach', max: 4,
      description: 'Увеличивает количество продуктов в одном забеге.',
      costs: [0, 1, 2, 7]
    }
  };

  const DEFAULT_SAVE = {
    schemaVersion: 29,
    mutationExperience: {},
    mutationMastery: {},
    selectedMutation: 'fire',
    researchUnits: 0,
    researchProgress: 0,
    mutationProgress: 0,
    mutationInvestTapCount: 0,
    unlockedMutations: ['fire'],
    mutationLevels: {fire:1},
    mutationUltimateStages: {},
    discoveredForms: [],
    unseenForms: [],
    activeMutationPool: ['fire'],
    tutorialStep: 'feed',
    onboarding: { version: 7, enabled: true, introSeen: false, firstRunFinished: false, secondRunFinished: false, controlsLearned: false, fireLearned:false, hazardLearned:false, healLearned: false, veinsLearned: false, developmentSeen: false, stageSeen: false, abilityLearned: false, quest: '', pendingMemo: '' },
    tutorialGiftClaimed: false,
    tutorialSecondGiftClaimed: false,
    legacyStarterAccess: false,
    world: 1,
    worldBest: { 1: 0, 2: 0, 3: 0, 4: 0 },
    unlockedWorlds: [1],
    unseenWorlds: [],
    worldLastRun: { 1: 0, 2: 0, 3: 0, 4: 0 },
    lastRunDepth: {},
    levelFailures: {},
    selectedLevels: { 1: 1, 2: 1, 3: 1, 4: 1 },
    unlockedLevels: { 1: 1, 2: 1, 3: 1, 4: 1 },
    stomachLevel: 1,
    bestDepth: 0,
    endlessBestScore: { 1: 0, 2: 0, 3: 0, 4: 0 },
    endlessBestDepth: { 1: 0, 2: 0, 3: 0, 4: 0 },
    endlessRuns: { 1: 0, 2: 0, 3: 0, 4: 0 },
    homeMode: 'campaign',
    selectedSkin: 'classic',
    unlockedSkins: ['classic'],
    wardrobe: {version:1,accessories:[],emotions:['laugh'],accessory:'none',emotion:'laugh',lastPrize:null},
    selectedTrail: 'none',
    unlockedTrails: ['none'],
    lastDailyDate: '', dailyStreak: 0,
    lastWheelDate: '', wheelAdDate: '', wheelAdSpins: 0,
    rewards: null,
    pendingHealthBoost: 0, pendingExtraRerolls: 0,
    activeDraft: null,
    pendingWheel: null,
    totalRuns: 0,
    gameCompleted: false,
    sound: true
  };

  window.SlimeGameConfig = Object.freeze({
    SAVE_KEY: 'slime_feed_and_fall_save',
    CLOUD_SAVE_KEY: 'slimeSave',
    LEGACY_SAVE_KEYS: ['slime_feed_and_fall_v10', 'slime_feed_and_fall_v9', 'slime_feed_and_fall_v8', 'slime_feed_and_fall_v7', 'slime_feed_and_fall_v6', 'slime_feed_and_fall_v5', 'slime_feed_and_fall_v4', 'slime_feed_and_fall_v3'],
    VIEW_W: 440,
    VIEW_H: 840,
    LEVEL_COUNT: 5,
    LEVEL_DEPTH_RATIOS: [.36, .52, .68, .84, 1],
    ASSET_REVISION: '20261022-v700',
    FOOD_ASSET_ROOT: 'assets/ЕДА/Общий пул/',
    UI_ASSET_ROOT: 'assets/ui/',
    WORLD_LEVELS,
    LEGACY_CAMPAIGN_DEPTH,
    WORLDS,
    PHYSICS,
    BLOCK_TIERS,
    WORLD_SPRITE_NAMES,
    FOOD_ART_OFFSETS,
    SKINS,
    UPGRADES,
    DEFAULT_SAVE
  });
})();
