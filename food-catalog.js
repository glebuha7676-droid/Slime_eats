(() => {
  'use strict';

  const foods = [
    ['watermelon', 'Энергетик', 'assets/powers/electric/food/1-energy-can.webp', 'electric', null, 1],
    ['bigBurger', 'Электроконфеты', 'assets/powers/electric/food/2-candy.webp', 'electric', null, 2],
    ['mochi', 'Электролапша', 'assets/powers/electric/food/3-noodles.webp', 'electric', null, 3],
    ['hotDog', 'Огненные ягоды', 'assets/powers/fire/food/1-berries.webp', 'fire', null, 1],
    ['flamingPopcorn', 'Пламенный перец', 'assets/powers/fire/food/2-pepper.webp', 'fire', null, 2],
    ['lavaDessert', 'Огненный рамен', 'assets/powers/fire/food/3-ramen.webp', 'fire', null, 3],
    ['absoluteZero', 'Ледяное эскимо', 'assets/powers/frost/food/1-popsicle.webp', 'ice', null, 1],
    ['doublePopsicle', 'Ледяная крошка', 'assets/powers/frost/food/2-shaved-ice.webp', 'ice', null, 2],
    ['lollipops', 'Замёрзшие ягоды', 'assets/powers/frost/food/3-berries.webp', 'ice', null, 3],
    ['antiGravityBun', 'Планетные конфеты', 'assets/legacy/powers/cosmos/food/1-planet-candy.webp', 'cosmos', 'cosmos', 1],
    ['cometCola', 'Звёздные конфеты', 'assets/legacy/powers/cosmos/food/2-star-candy.webp', 'cosmos', 'cosmos', 2],
    ['pocketGalaxy', 'Галактическое желе', 'assets/legacy/powers/cosmos/food/3-galaxy-jelly.webp', 'cosmos', 'cosmos', 3],
    ['nanoChip', 'Механическая закуска', 'assets/powers/techno/food/1-mechanical-snack.webp', 'nano', 'nano', 1],
    ['nanoCore', 'Техносуп', 'assets/powers/techno/food/2-circuit-soup.webp', 'nano', 'nano', 2],
    ['nanoModule', 'Технодесерт', 'assets/powers/techno/food/3-tech-dessert.webp', 'nano', 'nano', 3],
    ['telekinesisStone', 'Псионические кристаллы', 'assets/powers/psionics/food/1-crystal-sweets.webp', 'telekinesis', 'telekinesis', 1],
    ['telekinesisShard', 'Пси-пончик', 'assets/powers/psionics/food/2-psionic-donut.webp', 'telekinesis', 'telekinesis', 2],
    ['telekinesisCore', 'Псионический эликсир', 'assets/powers/psionics/food/3-psionic-potion.webp', 'telekinesis', 'telekinesis', 3],
    ['cloneDrop', 'Грибная закуска', 'assets/powers/spores/food/1-mushrooms.webp', 'cloning', 'cloning', 1],
    ['cloneJelly', 'Грибной торт', 'assets/powers/spores/food/2-mushroom-cake.webp', 'cloning', 'cloning', 2],
    ['cloneSeed', 'Грибной напиток', 'assets/powers/spores/food/3-spore-drink.webp', 'cloning', 'cloning', 3],
    ['phantomMist', 'Призрачная эссенция', 'assets/legacy/powers/phantom/food/1-ghost-essence.webp', 'phantom', 'phantom', 1],
    ['phantomDrop', 'Суп с духами', 'assets/legacy/powers/phantom/food/2-ghost-soup.webp', 'phantom', 'phantom', 2],
    ['phantomEssence', 'Фантомный плод', 'assets/legacy/powers/phantom/food/3-ghost-fruit.webp', 'phantom', 'phantom', 3],
    ['glitchPixel', 'Глитч-бургер', 'assets/legacy/powers/glitch/food/1-glitch-burger.webp', 'glitch', 'glitch', 1],
    ['glitchByte', 'Глитч-суши', 'assets/legacy/powers/glitch/food/2-glitch-sushi.webp', 'glitch', 'glitch', 2],
    ['glitchCore', 'Глитч-морковка', 'assets/legacy/powers/glitch/food/3-glitch-carrot.webp', 'glitch', 'glitch', 3],
    ['fuseCoals', 'Фитильные угольки', 'assets/legacy/powers/explosion/food/1-coals.webp', 'blast', 'explosion', 1],
    ['volcanicShake', 'Вулканический коктейль', 'assets/legacy/powers/explosion/food/2-volcanic-shake.webp', 'blast', 'explosion', 2],
    ['chocolateBoom', 'Шоколадный бум', 'assets/legacy/powers/explosion/food/3-chocolate-boom.webp', 'blast', 'explosion', 3],
    ['infinityDaifuku', 'Дайфуку с дзундой', 'assets/powers/infinity/food/1-daifuku.webp', 'infinity', null, 1],
    ['infinityDaifukuDuo', 'Двойной дайфуку', 'assets/powers/infinity/food/2-daifuku-duo.webp', 'infinity', null, 2],
    ['infinityDaifukuTrio', 'Лавандовый дайфуку', 'assets/powers/infinity/food/3-daifuku-trio.webp', 'infinity', null, 3],
    ...[1, 2, 3].map(stage => [`anomalyCore${stage}`, 'Сгусток Аномалии', 'assets/powers/anomaly/food/core.webp', 'anomaly', 'anomaly', stage])
  ];

  window.SLIME_FOOD_CATALOG = foods.map(([id, name, image, recipeFamily, requiresMutation, stage]) => ({
    id,
    name,
    recipeFamily,
    image,
    ...(requiresMutation ? { requiresMutation } : {}),
    ...(stage ? { stage } : {})
  }));
})();
