(() => {
  'use strict';
  // Lab presentation: badge assets, backgrounds and player-facing copy.
  const LAB_STAGE_BADGES = [null, 'assets/ui/lab/stage-i.webp', 'assets/ui/lab/stage-ii.webp', 'assets/ui/lab/stage-iii.webp'];
  const LAB_BACKDROPS = Object.freeze({
    anomaly: 'assets/powers/anomaly/ui/background.webp',
    cloning: 'assets/powers/spores/ui/background.webp',
    cosmos: 'assets/legacy/powers/cosmos/ui/background.webp',
    electric: 'assets/powers/electric/ui/background.webp',
    fire: 'assets/powers/fire/ui/background.webp',
    frost: 'assets/powers/frost/ui/background.webp',
    glitch: 'assets/legacy/powers/glitch/ui/background.webp',
    infinity: 'assets/powers/infinity/ui/background.webp',
    nano: 'assets/powers/techno/ui/background.webp',
    phantom: 'assets/legacy/powers/phantom/ui/background.webp',
    telekinesis: 'assets/powers/psionics/ui/background.webp'
  });
  const LAB_ABILITY_COPY = {
    anomaly: ['После применения меняет приём', 'Применяет случайную базовую активку', 'Полный хаос. Перезарядка активки короче на 40%', 'Применяет случайную ульту'],
    fire: ['Поджигает блоки', 'Поджигает блоки впереди', 'Средние блоки лучше горят', 'Призывает феникса'],
    frost: ['Превращает породу в снег', 'Снежинка замораживает путь вперёд', 'Новая ледяная форма', 'Замораживает целые ряды'],
    electric: ['Бьёт соседний блок током', 'Рывок сквозь породу и разряды', 'Молния бьёт ещё один блок', 'Обрушивает шесть молний'],
    cosmos: ['Разгоняется сквозь хрупкие блоки', 'Гравитация. 3 секунды бьёт на 2 и разгоняется сквозь обычные блоки', 'На 220% разгона удар взрывает 3×3 блока', 'Пролетает сквозь породу кометой'],
    nano: ['Дрон стреляет вниз раз в секунду', 'Дрон выпускает шесть выстрелов на дистанцию до 8 блоков', 'Неоновый луч проходит сквозь первый блок', 'Управляй мехом-бурильщиком 6 секунд'],
    telekinesis: ['Бросает породу под себя', 'Сжимает 4 блока. Коснись цели для броска', 'Осколки передают лишний урон соседям', 'Сжимает породу псионическим прессом'],
    cloning: ['Копит одну спору за 2 секунды, максимум три', 'Взрыв 3×3 и два грибочка за спору', 'На втором ударе грибочек взрывается и ломает блок', 'Ульта в разработке'],
    phantom: ['Духи ставят взрывные метки', 'Выпускает восемь духов', 'Летит сквозь породу с метками', 'Призывает призрачный поезд'],
    glitch: ['Связывает блоки общим уроном', 'Превращает колючку в полезный блок', 'Даёт выбрать сбой', 'Усиленный сбой меняет большую область'],
    infinity: ['Щит каждые 8 секунд', 'Синяя сфера стягивает блоки', 'Открывает красную сферу', 'Фиолетовая сфера пробивает породу']
  };

  window.SlimeLaboratoryConfig = Object.freeze({ LAB_STAGE_BADGES, LAB_BACKDROPS, LAB_ABILITY_COPY });
})();
