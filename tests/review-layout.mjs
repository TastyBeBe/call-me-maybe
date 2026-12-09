// Exercise a compiled showcase on localhost or its published URL. No live login,
// outbound calls, third-party requests or business data are needed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || join(homedir(),'webdomov/architect-templates/node_modules/playwright'));
const base = new URL(process.env.REVIEW_URL || 'http://127.0.0.1:57863/review/demo/');
const out = process.env.SHOTS;
if (out) mkdirSync(out,{recursive:true});
const routes = process.env.ROUTES?.split(',') ?? ['','moji','oznacene','admin','zpravy','call','jak-volat','kalendar','rozvrh','stats','uzivatele','ke-schvaleni','automatizace',...['vedeni','lide','pipeline','klienti','komunikace','finance','dodani','prognoza','nastaveni/cile'].map(x=>'prehled/'+x)];
const errors = [];
let checks = 0;
for (const spec of (process.env.SCREENS || 'chromium:1440,chromium:1024,webkit:390,chromium:360,webkit:320').split(',')) {
  const [engine,w] = spec.split(':');
  const width = Number(w), mobile = width < 800;
  const browser = await pw[engine].launch({headless:true,args:engine==='chromium'?['--mute-audio']:[]});
  try {
    const ctx = await browser.newContext({viewport:{width,height:mobile?844:960},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',r=>{
      const u = new URL(r.request().url());
      if (u.origin===base.origin && u.pathname.startsWith(base.pathname)) return r.continue();
      errors.push('Unexpected request '+u.origin); return r.abort();
    });
    await ctx.addInitScript(()=>{
      localStorage.setItem('volacka_session','production-sentinel');
      localStorage.setItem('procop_progress_99','untouched');
      localStorage.setItem('cmm-showcase:volacka_sfx_enabled','0');
      localStorage.setItem('cmm-showcase:volacka_music_enabled','0');
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>errors.push(spec+' '+page.url()+' '+e.message));
    for (const route of routes) {
      await page.goto(base.href+'#/'+route);
      await page.waitForTimeout(540);
      const data = await page.evaluate(()=>({
        hash:location.hash, title:document.querySelector('h1')?.textContent,
        width:document.documentElement.scrollWidth,
        demo:document.querySelector('.review-note')?.textContent.includes('Ukázka'),
        offenders:[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1 && !el.closest('svg')).slice(0,8).map(el=>el.tagName+'.'+el.className),
        isolated:localStorage.volacka_session==='production-sentinel' && localStorage.procop_progress_99==='untouched',
      }));
      if (!data.demo || !data.isolated || data.width>width || !data.hash.startsWith('#/'+route) || data.hash.includes('login')) errors.push([spec,route,data]);
      checks++;
      const snap = async name=>{if(out) await page.screenshot({path:join(out,engine+'-'+width+'-'+name+'.png')});};
      await snap(route.replaceAll('/','-')||'home');
      if(route==='oznacene') {
        const first=page.locator('.kompakt-jmeno').first();
        await first.waitFor();
        await first.click();
        await page.locator('.drawer').waitFor();
        await snap('detail');
        await page.locator('.drawer > .drawer-close').first().click();
        const toggle=page.locator(mobile?'.filtr-telefon-btn':'.filtr-rozbalit');
        if(await toggle.getAttribute('aria-expanded')!=='true') await toggle.click();
        await snap('filters');
        const star=page.locator('.hvezda-filtr');
        await star.click();
        assert.equal(await star.getAttribute('aria-pressed'),'true');
        await star.click();
        if(mobile) {
          await page.locator('.filtr-sheet-hotovo').click();
          await page.locator('.hub-dock button').click();
          await snap('menu');
          await page.locator('.hub-sheet a[href="#/moji"]').click();
        }
      }
    }
    await ctx.close();
    console.log(spec,'complete');
  } finally { await browser.close(); }
}
console.log(checks,'route and viewport checks',JSON.stringify(errors,null,2));
assert.deepEqual(errors,[]);
