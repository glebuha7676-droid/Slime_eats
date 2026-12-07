"""Install a browser-only wardrobe test at /preview/wardrobe, alongside the game."""
import argparse
import json
import re
import shutil
from pathlib import Path

KEY = 'slime_wardrobe_pages_preview_v1'

LANDING = """<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="slime-preview-revision" content="__REVISION__">
<title>Тестовая лаборатория · Slime Eats</title>
<style>
:root { color-scheme: dark; font-family: system-ui,sans-serif; color:#eafaff; background:#0b2238; }
* { box-sizing:border-box; }
body { margin:0; min-height:100svh; display:grid; place-items:center; padding:24px 12px;
       background: radial-gradient(ellipse at 50% 12%,#276189 0,transparent 58%), #0b2238; }
main { width:min(100%,410px); padding:22px; background:#12334d; border:2px solid #6ab3d7;
       border-radius:24px; box-shadow:inset 0 2px #a0dbefb5, 0 8px #081e31, 0 18px 48px #05131e89; }
small { color:#b3d9ee; font-weight:700; letter-spacing:.04em; }
h1 { margin:.28em 0; font-size:clamp(23px,7vw,32px); line-height:1.04; letter-spacing:-.03em; }
p { margin:12px 0 17px; color:#d5ecf8; line-height:1.44; }
nav { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; }
.pick { color:#143450; background:#c5f7df; text-align:center; text-decoration:none; padding:11px 6px;
        min-height:46px; display:grid; place-content:center; font-weight:800; border:1px solid #aaf2d1; border-radius:10px;
        box-shadow:0 3px #0a2335; }
.pick:hover,.pick:focus-visible { outline:2px solid #fff; outline-offset:2px; }
.rare { background:#b7eaff; border-color:#c4e6f4; }
.epic { background:#dfceff; border-color:#e4d7ff; }
.gold { background:#ffe3a2; border-color:#fff1b9; }
.all {grid-column:1/-1; background:#ccf7dd;}
.prism { grid-column:1/-1; background:linear-gradient(112deg,#bbf8eb,#e0d9fc 53%,#ffd1ed); border-color:#eee1fa; }
footer { margin-top:17px; padding-top:12px; border-top:1px solid #6ab3d758; }
footer a { color:#cbedff; text-underline-offset:3px; }
</style>
</head>
<body><main>
<small>SLIME EATS / ТЕСТОВАЯ СБОРКА</small>
<h1>Лаборатория капсул</h1>
<p>Выбери редкость. Гардероб откроется сразу, осколки уже на счёте. Нажми «Купить кейс», затем три раза коснись кейса.</p>
<nav aria-label="Выбрать редкость для теста">
<a class="pick" href="game/?rarity=common">Обычная</a>
<a class="pick rare" href="game/?rarity=rare">Редкая</a>
<a class="pick epic" href="game/?rarity=epic">Эпическая</a>
<a class="pick gold" href="game/?rarity=legendary">Легендарная</a>
<a class="pick prism" href="game/?rarity=prismatic">Призматическая</a>
<a class="pick all" href="game/?wardrobe=all">Примерить все аксессуары</a>
</nav>
<footer><small>Редкость в тесте гарантирована. Сохранение основной игры не меняется.</small><br>
<a href="game/">Открыть последнее сохранение</a> · <a href="../../">Основная игра</a></footer>
</main></body></html>
"""

BOOT = r"""(() => {
  const key = '__KEY__';
  const picks = {common:'round',rare:'aviator',epic:'moustache',legendary:'infinityGlasses',prismatic:'prismGlasses'};
  const url = new URL(location.href), tier = url.searchParams.get('rarity');
  const fitting = url.searchParams.get('wardrobe') === 'all';
  if (!fitting && !Object.hasOwn(picks,tier)) return;
  const stock = __STOCK__;
  try {
    localStorage.removeItem(key + '_backup');
    localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},
      unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:true,
      wardrobe:{accessories:fitting ? stock : stock.filter(x=>x!==picks[tier])}}));
    url.searchParams.delete('rarity');
    url.searchParams.delete('wardrobe');
    history.replaceState(null,'',url);
  } catch (_) { return; }
  let panelOpened=false, timeout=0;
  const go=()=>{
    if(!document.documentElement.classList.contains('app-ready'))return;
    if(!panelOpened){
      const wardrobe=document.querySelector('#wardrobeBtn');
      if(!wardrobe||wardrobe.disabled)return;
      panelOpened=true;wardrobe.click();
    }
    const tab=document.querySelector(fitting?'#wardrobeAccessoriesTab':'#wardrobeSynthesisTab');
    if(tab){tab.click();ready.disconnect();clearTimeout(timeout);}
  };
  const ready=new MutationObserver(go);
  ready.observe(document.documentElement,{subtree:true,attributes:true,childList:true});
  timeout=setTimeout(()=>ready.disconnect(),30000);
  go();
})();
"""


def one(text, pattern, replacement):
    result, count = re.subn(pattern, replacement, text)
    if count != 1:
        raise ValueError(f'Preview packaging expected one match for {pattern}, found {count}')
    return result


def stage(payload: Path, pages: Path, revision: str) -> None:
    if not re.fullmatch(r'[0-9a-f]{40}', revision):
        raise ValueError('Pin the preview to a full commit SHA')
    home = pages / 'preview' / 'wardrobe'
    game = home / 'game'
    # Separate directories also ensure a failure cannot prune the published root.
    if home.exists():
        raise FileExistsError(f'Unexpected preview output already exists: {home}')
    shutil.copytree(payload, game)
    runtime = game / 'game-runtime.js'
    js = runtime.read_text(encoding='utf-8')
    js = one(js, r"SAVE_KEY: 'slime_feed_and_fall_save'", f"SAVE_KEY: '{KEY}'")
    js = one(js, r"CLOUD_SAVE_KEY: 'slimeSave'", f"CLOUD_SAVE_KEY: '{KEY}_cloud'")
    js = one(js, r"LEGACY_SAVE_KEYS: \[[^\]\n]+\]", 'LEGACY_SAVE_KEYS: []')
    runtime.write_text(js, encoding='utf-8')
    catalogs = re.findall(r'const accessories\s*=\s*Object\.freeze\(\[(.*?)\]\);', js, flags=re.DOTALL)
    if len(catalogs) != 1:
        raise ValueError(f'Could not identify one accessory catalog: {len(catalogs)}')
    stock = re.findall(r"\{\s*id:'([^']+)',rarity:", catalogs[0])
    if len(stock) < 10 or len(stock) != len(set(stock)):
        raise ValueError('Invalid accessory catalog in wardrobe build')

    html = game / 'index.html'
    text = html.read_text(encoding='utf-8')
    text = one(text, r'(<script src="game-runtime\.js[^"]*" defer></script>)',
               f'<script src="wardrobe-demo.js?v={revision[:12]}"></script>\n  ' + r'\1')
    html.write_text(text.replace('<head>', f'<head>\n<meta name="slime-preview-revision" content="{revision}">', 1), encoding='utf-8')
    (game / 'wardrobe-demo.js').write_text(BOOT.replace('__KEY__', KEY).replace('__STOCK__', json.dumps(stock)), encoding='utf-8')
    (home / 'index.html').write_text(LANDING.replace('__REVISION__', revision), encoding='utf-8')


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('preview_runtime', type=Path)
    args.add_argument('published_root', type=Path)
    args.add_argument('revision')
    opts = args.parse_args()
    stage(opts.preview_runtime, opts.published_root, opts.revision)
