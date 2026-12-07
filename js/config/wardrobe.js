/* Cosmetics are independent of mutation bodies and never change run statistics. */
(() => {
  'use strict';
  const accessories = Object.freeze([
    {id:'round',rarity:'common',name:'Очки ботаника',description:'Круглая оправа для любознательных.',image:'assets/ui/wardrobe/accessories/round.webp'},
    {id:'moustache',rarity:'epic',name:'Усы',description:'Пышные усы с завитыми кончиками.',image:'assets/ui/wardrobe/accessories/moustache.webp'},
    {id:'visor',rarity:'epic',name:'Киберочки',description:'Синий визор из лаборатории.',image:'assets/ui/wardrobe/accessories/visor.webp'},
    {id:'blindfold',rarity:'common',name:'Повязка',description:'Тёмная повязка с узелком сбоку.',image:'assets/ui/wardrobe/accessories/blindfold.webp'},
    {id:'aviator',rarity:'rare',name:'Очки пилота',description:'Тёмные линзы в лёгкой оправе.',image:'assets/ui/wardrobe/accessories/aviator.webp'},
    {id:'pixel',rarity:'rare',name:'Пиксельные очки',description:'Чёрные очки с пиксельным бликом.',image:'assets/ui/wardrobe/accessories/pixel.webp'},
    {id:'pirate',rarity:'rare',name:'Повязка пирата',description:'Повязка на один глаз.',image:'assets/ui/wardrobe/accessories/pirate.webp'},
    {id:'lashes',rarity:'common',name:'Ресницы',description:'Две дуги с аккуратными ресничками.',image:'assets/ui/wardrobe/accessories/lashes-code.png'},
    {id:'infinityGlasses',rarity:'legendary',name:'Очки Бесконечности',description:'Сине-фиолетовые линзы с космическим бликом.',image:'assets/ui/wardrobe/accessories/infinity-glasses.webp'},
    {id:'prismGlasses',rarity:'prismatic',name:'Очки «Призма»',description:'Цветные грани преломляют свет, как маленькая радуга.',image:'assets/ui/wardrobe/accessories/prism-glasses.webp'},
    {id:'catFace',rarity:'rare',name:'Кошачья мордочка',description:'Бархатные ушки, носик и усики.',image:'assets/ui/wardrobe/reactive/catFace.webp'},
    {id:'sigmaFace',rarity:'epic',name:'Сигма',description:'Одна невозмутимая ухмылка и точёный подбородок.',image:'assets/ui/wardrobe/reactive/sigmaFace.webp'},
    {id:'robloxFace',rarity:'rare',name:'Модное лицо',description:'Смешной косой взгляд и маленькая улыбка.',image:'assets/ui/wardrobe/reactive/robloxFace.webp'},
    {id:'animeFace',rarity:'legendary',name:'Аниме-лицо',description:'Большие глаза и собственные выражения.',image:'assets/ui/wardrobe/reactive/animeFace.webp'},
    {id:'emojiFace',rarity:'prismatic',name:'Эмодзи-лицо',description:'Эмодзи под настроение, обычное лицо в покое.',image:'assets/ui/wardrobe/reactive/emojiFace.webp'},
    {id:'ledMask',rarity:'epic',name:'LED-маска',description:'Глаза на визоре следят за взглядом и реагируют. Рот остаётся обычным.',image:'assets/ui/wardrobe/reactive/led-icon.webp'},
    {id:'buttonEyes',rarity:'rare',name:'Глаза-пуговицы',description:'Две тёмные пуговки с лиловыми стежками.',image:'assets/ui/wardrobe/reactive/button-eye.webp'},
    {id:'pixelHearts',rarity:'legendary',name:'Пиксельные сердца',description:'Три сердца показывают запас Силы в забеге.',image:'assets/ui/wardrobe/reactive/heart-full.webp'},
    {id:'catHeadphones',rarity:'epic',name:'Кото-наушники',description:'Сиреневые ушки, мягкие амбушюры и микрофон.',image:'assets/ui/wardrobe/reactive/headphones-icon.webp'},
    {id:'flowerCrown',rarity:'rare',name:'Цветочный венок',description:'Живые листья и цветы вокруг макушки.',image:'assets/ui/wardrobe/reactive/flower-crown-icon.webp'},
    {id:'aura100',rarity:'legendary',name:'+100 ауры',description:'Корона, пиксельные очки и золотой эффект. На Силу не влияет.',image:'assets/ui/wardrobe/reactive/aura-wearable-icon.webp'}
  ]);
  const emotions = Object.freeze([
    {id:'laugh',name:'Тык-тык',description:'Палец тыкает с разных сторон. Слайм удивляется!',image:'assets/ui/tutorial-pointer.webp'},
    {id:'love',name:'Сердечки',description:'Слайму нравится! Радуется и выпускает сердечки.',image:'assets/ui/heart-jelly.webp'},
    {id:'petpet',name:'Тап-тап',description:'Ласковое поглаживание. Слайм довольно жмурится.',image:'assets/ui/wardrobe/emotions/petpet-icon.webp'},
    {id:'proud',comingSoon:true,name:'Маленькая победа',description:'Гордо выпрямляется и празднует.'},
    {id:'shy',comingSoon:true,name:'Смущение',description:'Робко прячется и улыбается.'},
    {id:'surprise',comingSoon:true,name:'Вот это да!',description:'Удивляется и отскакивает назад.'},
    {id:'grumpy',comingSoon:true,name:'Ворчун',description:'Надувается, а потом снова улыбается.'}
  ]);
  const rarities=Object.freeze({common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная',prismatic:'Призматическая'});
  const catalogs = {accessories,emotions};
  const accessoryTaps=3;
  const costs = Object.freeze({accessories:30,emotions:20});
  function normalize(value) {
    const source = value && typeof value === 'object' ? value : {};
    const alias=id=>id==='explorer'?'stars':id==='pilot'?'blindfold':id;
    const owned = (key, fallback) => [...new Set([...(fallback || []),...(Array.isArray(source[key]) ? source[key] : [])])]
      .map(id=>key==='accessories'?alias(id):id).filter((id,index,list)=>list.indexOf(id)===index)
      .filter(id => catalogs[key].some(item => item.id === id)||(key==='accessories'&&['mask','stars','beard'].includes(id)));
    const result = {version:1,accessories:owned('accessories'),emotions:owned('emotions',['laugh']),
      accessory:alias(source.accessory) || 'none',emotion:source.emotion || 'laugh',lastPrize:null};
    if (!result.accessories.includes(result.accessory)||!accessories.some(item=>item.id===result.accessory)) result.accessory = 'none';
    if (!result.emotions.includes(result.emotion)||emotions.find(item=>item.id===result.emotion)?.comingSoon) result.emotion = 'laugh';
    const prize=source.lastPrize && {category:source.lastPrize.category,id:source.lastPrize.category==='accessories'?alias(source.lastPrize.id):source.lastPrize.id};
    if (prize && catalogs[prize.category]?.some(item => item.id === prize.id&&!item.comingSoon)
      && result[prize.category].includes(prize.id)) {
      result.lastPrize = prize;
    }
    if (accessories.some(item=>item.id===source.pendingAccessory)&&!result.accessories.includes(source.pendingAccessory)) {
      result.pendingAccessory=source.pendingAccessory;
      // A paid capsule from older builds was already ready to claim.
      result.pendingAccessoryTaps=Number.isInteger(source.pendingAccessoryTaps)
        ? Math.min(accessoryTaps,Math.max(0,source.pendingAccessoryTaps)) : accessoryTaps;
    }
    return result;
  }
  function remaining(value, category) {
    const state = normalize(value);
    return (catalogs[category] || []).filter(item => !item.comingSoon&&!state[category].includes(item.id)
      && (category!=='accessories'||item.id!==state.pendingAccessory));
  }
  function chooseItem(pool, random) {
    const roll = Number(random());
    return pool[Math.min(pool.length-1,Math.floor(Math.max(0,Number.isFinite(roll)?roll:0)*pool.length))];
  }
  function beginAccessorySynthesis(save, random=Math.random) {
    const state=normalize(save.wardrobe);
    if(state.pendingAccessory)return {ok:false,reason:'pending'};
    const pool=remaining(state,'accessories'),cost=costs.accessories;
    if(!pool.length)return {ok:false,reason:'complete'};
    if(!Number.isFinite(save.researchUnits)||save.researchUnits<cost)return {ok:false,reason:'balance'};
    const item=chooseItem(pool,random);
    // Persist the payment and the reserved accessory together. Reopening never rerolls.
    state.pendingAccessory=item.id;state.pendingAccessoryTaps=0;
    save.researchUnits-=cost;save.wardrobe=state;
    return {ok:true,item,cost};
  }
  function tapAccessoryCase(save) {
    const state=normalize(save.wardrobe);
    if(!state.pendingAccessory||state.pendingAccessoryTaps>=accessoryTaps)return {ok:false,reason:'sealed'};
    state.pendingAccessoryTaps++;
    save.wardrobe=state;
    return {ok:true,taps:state.pendingAccessoryTaps};
  }
  function claimAccessory(save) {
    const state=normalize(save.wardrobe),item=accessories.find(entry=>entry.id===state.pendingAccessory);
    if(!item)return {ok:false,reason:'pending'};
    if(state.pendingAccessoryTaps<accessoryTaps)return {ok:false,reason:'sealed'};
    delete state.pendingAccessory;delete state.pendingAccessoryTaps;
    state.accessories.push(item.id);state.lastPrize={category:'accessories',id:item.id};
    save.wardrobe=state;
    return {ok:true,item};
  }
  function purchase(save, category, random = Math.random) {
    if (!catalogs[category]) return {ok:false,reason:'category'};
    const state = normalize(save.wardrobe), pool = remaining(state,category),cost = costs[category];
    if (category==='accessories'&&state.pendingAccessory)return {ok:false,reason:'pending'};
    if (!pool.length) return {ok:false,reason:'complete'};
    if (!Number.isFinite(save.researchUnits) || save.researchUnits < cost) return {ok:false,reason:'balance'};
    const item = chooseItem(pool,random);
    state[category].push(item.id);
    state.lastPrize = {category,id:item.id};
    save.researchUnits -= cost;
    save.wardrobe = state;
    return {ok:true,item,category,cost};
  }
  window.SlimeWardrobe = Object.freeze({catalogs,rarities,costs,normalize,remaining,purchase,beginAccessorySynthesis,tapAccessoryCase,claimAccessory,accessoryTaps});
})();
