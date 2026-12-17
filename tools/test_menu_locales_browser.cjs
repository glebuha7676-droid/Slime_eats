const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

const expected = {
  ru:['Русский','Меню','Язык меню','ПРОДОЛЖИТЬ'],
  en:['English','Menu','Menu language','RESUME'],
  es:['Español','Menú','Idioma del menú','CONTINUAR'],
  'pt-BR':['Português (Brasil)','Menu','Idioma do menu','CONTINUAR'],
  fr:['Français','Menu','Langue du menu','REPRENDRE'],
  de:['Deutsch','Menü','Menüsprache','FORTSETZEN'],
  tr:['Türkçe','Menü','Menü dili','DEVAM ET'],
  pl:['Polski','Menu','Język menu','WZNÓW'],
  uk:['Українська','Меню','Мова меню','ПРОДОВЖИТИ'],
  'zh-CN':['简体中文','菜单','菜单语言','继续'],
  ja:['日本語','メニュー','メニューの言語','再開'],
  ko:['한국어','메뉴','메뉴 언어','계속하기']
};
const url=process.env.QA_URL || 'http://127.0.0.1:8809/';
const output=process.env.QA_OUT || 'outputs/locales-browser';
const profile=process.env.QA_PREF_KEY || 'slime_home_menu_preferences_v1';

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM || undefined,
    args:['--no-sandbox','--disable-dev-shm-usage','--allow-file-access-from-files']
  });
  const result=[];
  try {
    for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375},{width:1280,height:920}]){
      const ctx=await browser.newContext({viewport,hasTouch:viewport.width<1000,reducedMotion:'reduce'});
      await ctx.addInitScript(key=>{
        try { if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({language:'ru',graphics:'auto'})); }catch(_){}
      },profile);
      const page=await ctx.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      const ready=()=>page.waitForFunction(()=>window.SlimeHomeSettings && document.querySelectorAll('[data-home-language]').length===12 && document.body.dataset.screen==='home',null,{timeout:35000});
      await page.goto(url);await ready();
      const modal=page.locator('#homeMenuOverlay .home-menu-modal');
      const picker=page.locator('#homeLanguagePicker');
      const list=page.locator('#homeLanguageList');
      const button=page.locator('#homeLanguageOpenBtn');
      const opt=code=>page.locator('[data-home-language="'+code+'"]');
      const active=()=>page.evaluate(()=>document.activeElement?.dataset.homeLanguage||document.activeElement?.id);
      await page.locator('#homeMenuBtn').click();
      await button.focus();
      await page.keyboard.press('Enter');
      await picker.waitFor({state:'visible'});
      assert.equal(await active(),'ru');
      await page.keyboard.press('ArrowRight'); assert.equal(await active(),'en');
      const cols=await list.evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length);
      await page.keyboard.press('ArrowDown'); assert.equal(await active(),cols===1?'es':'pt-BR');
      await page.keyboard.press('End'); assert.equal(await active(),'ko');
      assert(await list.evaluate(n=> n.scrollHeight <= n.clientHeight || n.scrollTop > 0),'keyboard scroll follows focus');
      await page.keyboard.press('Home'); assert.equal(await active(),'ru');
      await page.keyboard.press('Escape');
      assert.equal(await active(),'homeLanguageOpenBtn');assert(await picker.isHidden());
      await button.click();
      await list.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())));
      const buttons=await page.locator('.home-language-option').evaluateAll(nodes=>nodes.map(n=>{
        const i=n.querySelector('img'),rect=n.getBoundingClientRect();
        return [n.dataset.homeLanguage,i.naturalWidth,i.naturalHeight,rect.width,rect.height,n.querySelectorAll('span')[0].textContent,n.lang];
      }));
      assert.equal(buttons.length,12);
      for(const [code,w,h,width,height,native,lang] of buttons) {
        assert.equal(w,64,[code,w,h]); assert.equal(h,48,[code,w,h]);
        assert(width>=44 && height>=44,[code,width,height]);assert.equal(native,expected[code][0]);assert.equal(lang,code);
      }
      assert.equal(await list.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
      assert.equal(await page.locator('[data-home-language][aria-pressed=true]').count(),1);
      await page.screenshot({path:output+'/chooser-'+viewport.width+'.png'});
      for(const [code,[name,header,choose,resume]] of Object.entries(expected)){
        if(await picker.isHidden()) await button.click();
        await opt(code).click();
        assert.equal((await page.locator('#homeMenuTitle').textContent()).trim(),header);
        assert.equal(await page.locator('#homeLanguageValue').textContent(),name);
        assert.equal(await page.locator('#runMenuOverlay').getAttribute('lang'),code);
        assert.equal((await page.locator('#resumeRunBtn b').textContent()).trim(),resume);
        assert.equal(await active(),'homeLanguageOpenBtn');
        assert.equal(await button.getAttribute('aria-expanded'),'false');
        assert.equal(await modal.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true,code+' has horizontal overflow');
        await button.click();
        assert.equal((await page.locator('#homeMenuTitle').textContent()).trim(),choose);
        assert.equal(await opt(code).getAttribute('aria-pressed'),'true');
        await page.locator('#homeLanguageBackBtn').click();
      }
      await button.click();await opt('pl').click();
      await page.screenshot({path:output+'/settings-pl-'+viewport.width+'.png'});
      await page.locator('#homeMenuCloseBtn').click();
      assert(await modal.isHidden());
      await page.keyboard.press('q');
      assert(await page.locator('#adminToolsOverlay').isVisible());
      await page.keyboard.press('q');
      assert(await page.locator('#adminToolsOverlay').isHidden());
      await page.reload();await ready();
      await page.locator('#homeMenuBtn').click();
      assert.equal(await page.locator('#homeLanguageValue').textContent(),'Polski');
      await page.locator('#homeExitBtn').click();
      assert.equal(await page.locator('#homeMenuTitle').textContent(),'Wyjść z gry?');
      await page.locator('#homeExitBackBtn').click();
      if(viewport.width===1280){
        await button.click();await opt('ja').click();await page.locator('#homeMenuCloseBtn').click();
        const food=page.locator('#foodChoices .conveyor-food-pick').first();
        const f=await food.boundingBox(),m=await page.locator('#menuSlimeMouth').boundingBox();
        await page.mouse.move(f.x+f.width/2,f.y+f.height/2);await page.mouse.down();
        await page.mouse.move(m.x+m.width/2,m.y+m.height/2,{steps:12});await page.mouse.up();
        const start=page.locator('#worldStartBtn');
        await page.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled,null,{timeout:15000});
        await start.click();
        await page.waitForFunction(()=>document.body.dataset.screen==='drop',null,{timeout:20000});
        await page.locator('#endRunBtn').click();
        await page.locator('#runMenuOverlay').waitFor({state:'visible'});
        assert.equal(await page.locator('#runMenuTitle').textContent(),'メニュー');
        assert.match((await page.locator('#runSoundLabel').textContent()).trim(),/^サウンド/);
        await page.screenshot({path:output+'/pause-ja-gameplay.png'});
        await page.keyboard.press('q');
        assert(await page.locator('#adminToolsOverlay').isHidden());
        await page.locator('#resumeRunBtn').click();
        assert(await page.locator('#runMenuOverlay').isHidden());
      }
      assert.deepEqual(errors,[]);
      result.push({width:viewport.width,height:viewport.height,locales:12,keyboard:true,packedFlags:true,activeLabel:true,reload:true,runPause:viewport.width===1280});
      console.log(JSON.stringify(result.at(-1)));
      await ctx.close();
    }
    await fs.writeFile(output+'/checks.json',JSON.stringify(result,null,2));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
