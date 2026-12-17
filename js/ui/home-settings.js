(() => {
  'use strict';
  const key = 'slime_home_menu_preferences_v1';
  const $ = id => document.getElementById(id);
  const ruCopy = new WeakMap();
  // These locales translate the game menu and pause menu, not the rest of the game.
  // Flag artwork represents a common locale, not a country restriction.
  // Source: lipis/flag-icons v7.5.0 (MIT), assets/ui/language-flags/LICENSE.txt.
  const locales = Object.freeze([
    ['ru','Русский','assets/ui/language-flags/ru.webp'],
    ['en','English','assets/ui/language-flags/gb.webp'],
    ['es','Español','assets/ui/language-flags/es.webp'],
    ['pt-BR','Português (Brasil)','assets/ui/language-flags/br.webp'],
    ['fr','Français','assets/ui/language-flags/fr.webp'],
    ['de','Deutsch','assets/ui/language-flags/de.webp'],
    ['tr','Türkçe','assets/ui/language-flags/tr.webp'],
    ['pl','Polski','assets/ui/language-flags/pl.webp'],
    ['uk','Українська','assets/ui/language-flags/ua.webp'],
    ['zh-CN','简体中文','assets/ui/language-flags/cn.webp'],
    ['ja','日本語','assets/ui/language-flags/jp.webp'],
    ['ko','한국어','assets/ui/language-flags/kr.webp'],
  ].map(([code,name,flag])=>Object.freeze({code,name,flag})));
  const byCode = new Map(locales.map(l=>[l.code,l]));
  const keys = [
    'Open game menu','Close menu','Menu','Menu language','Sound','On','Off','Graphics','Auto','Performance',
    'Fewer particles and heavy effects','Adapts effects to your device','BACK','EXIT GAME',
    'Your progress is kept on this device. You can return anytime.','EXIT',
    'The game is stopped. You can close the tab or return to the lab.','RETURN TO LAB','See you!','Exit the game?',
    'RUN PAUSED','RESUME','SOUND ON','SOUND OFF','Controls','Button layout','Two hands','Arrows at the edges',
    'Arrows on right','Attacks on left','RESTART RUN','END RUN','SKIP TUTORIAL','Pause'
  ];
  const rows = {
    es:[
      'Abrir menú del juego','Cerrar menú','Menú','Idioma del menú','Sonido','Activado','Desactivado','Gráficos','Auto','Rendimiento',
      'Menos partículas y efectos exigentes','Ajusta los efectos a tu dispositivo','Atrás','Salir del juego',
      'El progreso se guarda en este dispositivo. Puedes volver cuando quieras.','Salir',
      'El juego está detenido. Puedes cerrar la pestaña o volver al laboratorio.','Volver al laboratorio','¡Hasta pronto!','¿Salir del juego?',
      'Partida en pausa','Continuar','Sonido activado','Sonido desactivado','Controles','Distribución de botones',
      'Dos manos','Flechas en los bordes','Flechas a la derecha','Ataques a la izquierda','Reiniciar partida','Terminar partida','Omitir tutorial','Pausa'
    ],
    'pt-BR':[
      'Abrir menu do jogo','Fechar menu','Menu','Idioma do menu','Som','Ligado','Desligado','Gráficos','Auto','Desempenho',
      'Menos partículas e efeitos pesados','Ajusta os efeitos ao seu dispositivo','Voltar','Sair do jogo',
      'Seu progresso fica salvo neste dispositivo. Você pode voltar quando quiser.','Sair',
      'O jogo está parado. Você pode fechar a aba ou voltar ao laboratório.','Voltar ao laboratório','Até logo!','Sair do jogo?',
      'Partida pausada','Continuar','Som ligado','Som desligado','Controles','Disposição dos botões',
      'Duas mãos','Setas nas bordas','Setas à direita','Ataques à esquerda','Reiniciar partida','Encerrar partida','Pular tutorial','Pausa'
    ],
    fr:[
      'Ouvrir le menu du jeu','Fermer le menu','Menu','Langue du menu','Son','Activé','Désactivé','Graphismes','Auto','Performances',
      'Moins de particules et d’effets lourds','Adapte les effets à ton appareil','Retour','Quitter le jeu',
      'Ta progression est enregistrée sur cet appareil. Tu peux revenir quand tu veux.','Quitter',
      'Le jeu est arrêté. Tu peux fermer l’onglet ou revenir au laboratoire.','Retour au labo','À bientôt !','Quitter le jeu ?',
      'Partie en pause','Reprendre','Son activé','Son désactivé','Commandes','Disposition des boutons',
      'Deux mains','Flèches aux extrémités','Flèches à droite','Attaques à gauche','Recommencer','Terminer la partie','Passer le tutoriel','Pause'
    ],
    de:[
      'Spielmenü öffnen','Menü schließen','Menü','Menüsprache','Ton','An','Aus','Grafik','Auto','Leistung',
      'Weniger Partikel und aufwendige Effekte','Passt Effekte an dein Gerät an','Zurück','Spiel verlassen',
      'Dein Fortschritt bleibt auf diesem Gerät gespeichert. Du kannst jederzeit zurückkehren.','Verlassen',
      'Das Spiel ist angehalten. Du kannst den Tab schließen oder zurück ins Labor.','Zurück ins Labor','Bis bald!','Spiel verlassen?',
      'Lauf pausiert','Fortsetzen','Ton an','Ton aus','Steuerung','Tastenanordnung',
      'Zwei Hände','Pfeile am Rand','Pfeile rechts','Angriffe links','Lauf neu starten','Lauf beenden','Tutorial überspringen','Pause'
    ],
    tr:[
      'Oyun menüsünü aç','Menüyü kapat','Menü','Menü dili','Ses','Açık','Kapalı','Grafik','Otomatik','Performans',
      'Daha az parçacık ve yoğun efekt','Efektleri cihazına göre ayarlar','Geri','Oyundan çık',
      'İlerlemen bu cihazda saklanır. İstediğin zaman dönebilirsin.','Çık',
      'Oyun durduruldu. Sekmeyi kapatabilir ya da laboratuvara dönebilirsin.','Laboratuvara dön','Görüşürüz!','Oyundan çıkılsın mı?',
      'Koşu duraklatıldı','Devam et','Ses açık','Ses kapalı','Kontroller','Düğme düzeni',
      'İki el','Oklar kenarlarda','Oklar sağda','Saldırılar solda','Yeniden başlat','Koşuyu bitir','Eğitimi atla','Duraklat'
    ],
    pl:[
      'Otwórz menu gry','Zamknij menu','Menu','Język menu','Dźwięk','Włączony','Wyłączony','Grafika','Auto','Wydajność',
      'Mniej cząsteczek i wymagających efektów','Dopasowuje efekty do urządzenia','Wstecz','Wyjdź z gry',
      'Postępy zostaną zapisane na tym urządzeniu. Możesz wrócić w każdej chwili.','Wyjdź',
      'Gra jest zatrzymana. Możesz zamknąć kartę lub wrócić do laboratorium.','Wróć do laboratorium','Do zobaczenia!','Wyjść z gry?',
      'Rozgrywka wstrzymana','Wznów','Dźwięk włączony','Dźwięk wyłączony','Sterowanie','Układ przycisków',
      'Dwie ręce','Strzałki przy krawędziach','Strzałki po prawej','Ataki po lewej','Zacznij od nowa','Zakończ rozgrywkę','Pomiń samouczek','Pauza'
    ],
    uk:[
      'Відкрити меню гри','Закрити меню','Меню','Мова меню','Звук','Увімкнено','Вимкнено','Графіка','Авто','Продуктивність',
      'Менше частинок і складних ефектів','Добирає ефекти для твого пристрою','Назад','Вийти з гри',
      'Прогрес збережеться на цьому пристрої. Можна повернутися будь-коли.','Вийти',
      'Гру зупинено. Можна закрити вкладку або повернутися до лабораторії.','До лабораторії','До зустрічі!','Вийти з гри?',
      'Забіг призупинено','Продовжити','Звук увімкнено','Звук вимкнено','Керування','Розкладка кнопок',
      'Дві руки','Стрілки по краях','Стрілки праворуч','Атаки ліворуч','Почати заново','Завершити забіг','Пропустити навчання','Пауза'
    ],
    'zh-CN':[
      '打开游戏菜单','关闭菜单','菜单','菜单语言','声音','开启','关闭','画质','自动','性能优先',
      '减少粒子和高负载特效','根据设备调整特效','返回','退出游戏',
      '进度会保存在此设备上。你可以随时回来。','退出',
      '游戏已停止。你可以关闭标签页或返回实验室。','返回实验室','下次见！','退出游戏？',
      '探险暂停','继续','声音已开启','声音已关闭','操作','按键布局',
      '双手操作','方向键在两侧','方向键在右侧','攻击键在左侧','重新开始','结束探险','跳过教程','暂停'
    ],
    ja:[
      'ゲームメニューを開く','メニューを閉じる','メニュー','メニューの言語','サウンド','オン','オフ','画質','自動','軽量モード',
      'パーティクルや重い演出を減らす','端末に合わせて演出を調整','戻る','ゲームを終了',
      '進行状況はこの端末に保存されます。いつでも戻れます。','終了',
      'ゲームを停止しました。タブを閉じるか、ラボに戻れます。','ラボに戻る','またね！','ゲームを終了しますか？',
      'プレイを一時停止中','再開','サウンド オン','サウンド オフ','操作','ボタン配置',
      '両手操作','矢印は両端','矢印は右側','攻撃は左側','やり直す','プレイを終える','チュートリアルをスキップ','一時停止'
    ],
    ko:[
      '게임 메뉴 열기','메뉴 닫기','메뉴','메뉴 언어','소리','켜짐','꺼짐','그래픽','자동','성능 우선',
      '입자와 무거운 효과를 줄입니다','기기에 맞춰 효과를 조절합니다','뒤로','게임 나가기',
      '진행 상황은 이 기기에 저장됩니다. 언제든 돌아올 수 있습니다.','나가기',
      '게임이 정지되었습니다. 탭을 닫거나 실험실로 돌아갈 수 있습니다.','실험실로 돌아가기','또 봐요!','게임에서 나갈까요?',
      '탐험 일시 정지','계속하기','소리 켜짐','소리 꺼짐','조작','버튼 배치',
      '양손 조작','방향키를 양쪽에','방향키를 오른쪽에','공격키를 왼쪽에','다시 시작','탐험 종료','튜토리얼 건너뛰기','일시 정지'
    ],
  };
  const lookup = new Map(keys.map((name,index)=>[name,index]));
  let prefs = {language:'ru',graphics:'auto'}, currentView = 'settings', handlers, returnFocus;
  let languageButtons = [];

  function matchLocale(raw) {
    if (typeof raw !== 'string') return null;
    const value = raw.replaceAll('_','-').toLowerCase();
    return locales.find(l=>l.code.toLowerCase()===value)
      || locales.find(l=>l.code.toLowerCase().split('-')[0]===value.split('-')[0]) || null;
  }

  function label(ru, en) {
    if (prefs.language === 'ru') return ru;
    const translated = rows[prefs.language]?.[lookup.get(en)];
    if (!translated) return en;
    return en.toUpperCase() === en ? translated.toLocaleUpperCase(prefs.language) : translated;
  }

  const isOpen = () => !($('homeMenuOverlay')?.classList.contains('hidden') ?? true);
  const exited = () => isOpen() && currentView === 'exited';
  const performanceMode = () => prefs.graphics === 'performance';

  function restorePreferences() {
    try {
      const existing = JSON.parse(localStorage.getItem(key) || '{}') || {};
      prefs = {
        language: (matchLocale(existing.language) || matchLocale(document.documentElement.dataset.platformLanguage))?.code || 'ru',
        graphics: existing.graphics === 'performance' ? 'performance' : 'auto'
      };
    } catch (_) {}
  }

  function store() {
    try { localStorage.setItem(key,JSON.stringify(prefs)); } catch (_) {}
  }

  function flag(art, locale) {
    if (art.getAttribute('src') !== locale.flag) art.src = locale.flag;
  }

  function mountLanguages() {
    const list = $('homeLanguageList');
    languageButtons = locales.map(locale=>{
      const b = document.createElement('button');
      b.type='button';
      b.className='home-console-key home-language-option';
      b.dataset.homeLanguage=locale.code;
      b.lang=locale.code;
      const image=document.createElement('img');
      image.className='home-language-flag';
      image.alt='';
      image.width=26;
      image.height=19;
      flag(image,locale);
      const name=document.createElement('span');
      name.textContent=locale.name;
      const check=document.createElement('span');
      check.className='home-language-check';
      check.setAttribute('aria-hidden','true');
      check.textContent='✓';
      b.append(image,name,check);
      return b;
    });
    list.replaceChildren(...languageButtons);
  }

  function updateLanguageButtons() {
    const locale=byCode.get(prefs.language);
    const current=$('homeLanguageValue');
    current.textContent=locale.name;
    current.lang=locale.code;
    flag($('homeLanguageFlag'),locale);
    for(const b of languageButtons) {
      const active=b.dataset.homeLanguage===prefs.language;
      b.setAttribute('aria-pressed',String(active));
      b.tabIndex=active?0:-1;
    }
  }

  function applyPreference() {
    document.documentElement.classList.toggle('manual-performance', performanceMode());
    // Avoid claiming that the other game screens are translated.
    for(const id of ['homeMenuOverlay','runMenuOverlay']) $(id).lang=prefs.language;
    document.querySelectorAll('[data-home-menu-en]').forEach(node => {
      if (!ruCopy.has(node)) ruCopy.set(node,node.textContent);
      const next = label(ruCopy.get(node),node.dataset.homeMenuEn);
      if (node.textContent !== next) node.textContent=next;
    });
    $('homeMenuBtn').setAttribute('aria-label', label('Открыть меню игры','Open game menu'));
    $('homeSoundBtn').setAttribute('aria-label', label('Звук','Sound'));
    $('homeMenuCloseBtn').setAttribute('aria-label', label('Закрыть меню','Close menu'));
    $('endRunBtn')?.setAttribute('aria-label',label('Пауза','Pause'));
    $('tutorialPauseBtn')?.setAttribute('aria-label',label('Пауза','Pause'));
    if(prefs.language!=='ru') document.querySelectorAll('[data-run-layout]').forEach(node=>{
      const title=node.querySelector('b'), detail=node.querySelector('small');
      if(title&&detail) node.setAttribute('aria-label', title.textContent+': '+detail.textContent);
    });
    else document.querySelectorAll('[data-run-layout]').forEach(node=>{
      node.setAttribute('aria-label', node.dataset.runLayout==='classic'
        ? 'Две руки: стрелки по краям, атака слева, ульта справа'
        : 'Стрелки справа: обе стрелки справа, атака и ульта слева');
    });
    updateLanguageButtons();
    document.querySelectorAll('[data-home-graphics]').forEach(node =>
      node.setAttribute('aria-pressed',String(node.dataset.homeGraphics===prefs.graphics))
    );
    $('homeGraphicsHint').textContent=performanceMode()
      ? label('Меньше частиц и тяжёлых эффектов','Fewer particles and heavy effects')
      : label('Адаптирует эффекты под устройство','Adapts effects to your device');
    refreshSound();
    renderView(currentView);
  }

  function refreshSound() {
    const enabled = handlers.soundEnabled();
    $('homeSoundBtn').classList.toggle('is-muted',!enabled);
    $('homeSoundBtn').setAttribute('aria-pressed',String(enabled));
    $('homeSoundState').textContent = enabled ? label('Включён','On') : label('Выключен','Off');
  }

  function renderView(view) {
    currentView = view;
    $('homeMenuSettings').hidden = view !== 'settings';
    $('homeMenuLeave').hidden = view !== 'confirm';
    $('homeMenuExited').hidden = view !== 'exited';
    $('homeLanguagePicker').hidden = view !== 'language';
    $('homeLanguageOpenBtn').setAttribute('aria-expanded',String(view==='language'));
    $('homeMenuCloseBtn').hidden = view === 'exited';
    $('homeMenuTitle').textContent = view === 'exited'
      ? label('До встречи!','See you!')
      : view === 'confirm' ? label('Выйти из игры?','Exit the game?')
      : view === 'language' ? label('Язык меню','Menu language') : label('Меню','Menu');
  }

  function focus(id) { $(id)?.focus({preventScroll:true}); }

  function focusLanguage(b) {
    if(!b) return;
    for(const option of languageButtons) option.tabIndex=option===b?0:-1;
    b.focus({preventScroll:true});
    const wrap=$('homeLanguageList');
    const rb=b.getBoundingClientRect(), rw=wrap.getBoundingClientRect();
    if(rb.top<rw.top+4) wrap.scrollTop-=rw.top+4-rb.top;
    else if(rb.bottom>rw.bottom-4) wrap.scrollTop+=rb.bottom-rw.bottom+4;
  }

  function openLanguage() {
    renderView('language');
    focusLanguage(languageButtons.find(b=>b.dataset.homeLanguage===prefs.language));
    handlers.onSelect();
  }

  function chooseLanguage(code) {
    if (!byCode.has(code)) return;
    if (prefs.language !== code) {
      prefs={...prefs,language:code};
      store();
      applyPreference();
      handlers.onLanguageChange();
    }
    renderView('settings');
    focus('homeLanguageOpenBtn');
    handlers.onSelect();
  }

  function open() {
    if (isOpen() || !handlers.canOpen()) return;
    returnFocus = document.activeElement;
    renderView('settings');
    refreshSound();
    $('homeMenuOverlay').classList.remove('hidden');
    $('homeMenuBtn').setAttribute('aria-expanded','true');
    handlers.onOpen();
    $('homeMenuOverlay').querySelector('.home-menu-modal').focus({preventScroll:true});
  }

  function close() {
    if (!isOpen()) return;
    renderView('settings');
    $('homeMenuOverlay').classList.add('hidden');
    $('homeMenuBtn').setAttribute('aria-expanded','false');
    handlers.onClose();
    (returnFocus instanceof HTMLElement ? returnFocus : $('homeMenuBtn')).focus({preventScroll:true});
  }

  function back() {
    if (currentView === 'exited') return;
    if (currentView === 'language' || currentView === 'confirm') {
      const fromLanguage=currentView==='language';
      renderView('settings');
      focus(fromLanguage?'homeLanguageOpenBtn':'homeExitBtn');
      return;
    }
    close();
  }

  function bind(options) {
    handlers = options;
    restorePreferences();
    mountLanguages();
    applyPreference();
    $('homeMenuBtn').addEventListener('click',open);
    $('homeMenuBackBtn').addEventListener('click',close);
    $('homeMenuCloseBtn').addEventListener('click',back);
    $('homeLanguageOpenBtn').addEventListener('click',openLanguage);
    $('homeLanguageBackBtn').addEventListener('click',back);
    const list=$('homeLanguageList');
    list.addEventListener('click', event=>{
      const target=event.target.closest('button[data-home-language]');
      if(target) chooseLanguage(target.dataset.homeLanguage);
    });
    list.addEventListener('keydown', event=>{
      const current=languageButtons.indexOf(event.target);
      if(current<0) return;
      const columns=getComputedStyle(list).gridTemplateColumns.split(' ').length;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key];
      const next=event.key==='Home'?0:event.key==='End'?languageButtons.length-1:
        delta?Math.max(0,Math.min(languageButtons.length-1,current+delta)):-1;
      if(next<0) return;
      event.preventDefault();
      focusLanguage(languageButtons[next]);
    });
    $('homeMenuOverlay').addEventListener('click', event => { if (event.target === event.currentTarget) back(); });
    $('homeMenuOverlay').addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const candidates = [...event.currentTarget.querySelectorAll('button:not(:disabled)')].filter(el=>el.offsetWidth>0&&el.tabIndex>=0);
      if (!candidates.length) return;
      const active = document.activeElement;
      const first = candidates[0], last = candidates[candidates.length-1];
      if ((event.shiftKey && active===first) || (!event.shiftKey && active===last) || !candidates.includes(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({preventScroll:true});
      }
    });
    $('homeSoundBtn').addEventListener('click',() => {handlers.onToggleSound();refreshSound();});
    document.querySelectorAll('[data-home-graphics]').forEach(node=>node.addEventListener('click',()=>{
      if (prefs.graphics===node.dataset.homeGraphics) return;
      prefs={...prefs,graphics:node.dataset.homeGraphics};
      applyPreference();
      store();
      handlers.onLayoutChange();
      handlers.onSelect();
    }));
    $('homeExitBtn').addEventListener('click',()=>{renderView('confirm');handlers.onSelect();focus('homeExitBackBtn');});
    $('homeExitBackBtn').addEventListener('click',back);
    $('homeExitConfirmBtn').addEventListener('click',()=>{renderView('exited');handlers.onExit();focus('homeReturnBtn');});
    $('homeReturnBtn').addEventListener('click',close);
  }

  window.SlimeHomeSettings=Object.freeze({bind,back,isOpen,exited,performanceMode,label});
})();
