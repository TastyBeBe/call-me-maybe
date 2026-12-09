import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || join(homedir(),'webdomov/architect-templates/node_modules/playwright'));
const root = new URL(process.env.REVIEW_ROOT || 'http://127.0.0.1:57863/review/');
for (const engine of ['chromium','webkit']) {
  const browser = await pw[engine].launch({headless:true,args:engine==='chromium'?['--mute-audio']:[]});
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin===root.origin && u.pathname.startsWith(root.pathname)) return r.continue();
      errors.push(u.origin); return r.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.addInitScript(()=>{
      localStorage.volacka_session='production-sentinel';
      localStorage.volacka_supabase_url='https://invalid.example';
      localStorage['cmm-candidate:volacka_sfx_enabled']='0';
      localStorage['cmm-candidate:volacka_music_enabled']='0';
    });
    for(const dir of ['demo','app']){
      const base=new URL(dir+'/',root).href;
      await page.goto(base+'#/install');
      await page.locator('.install-card').waitFor();
      await page.getByRole('button',{name:'Android'}).click();
      assert.match(await page.locator('ol').innerText(),/Chromu/);
      await page.getByRole('button',{name:'iPhone'}).click();
      assert.match(await page.locator('ol').innerText(),/Safari/);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
      if(process.env.SHOTS) await page.screenshot({path:join(process.env.SHOTS,engine+'-'+dir+'-install.png')});
      const manifest=await page.evaluate(async()=>await (await fetch(document.querySelector('link[rel=manifest]').href)).json());
      assert.equal(manifest.display,'standalone');
      assert.equal(new URL(manifest.start_url,base).href,base);
      assert.equal(new URL(manifest.scope,base).href,base);
      assert.equal(manifest.short_name,dir==='demo'?'Ukázka':'Call me maybe');
      for(const icon of [...manifest.icons,{src:'./icons/hub-180.png',sizes:'180x180'}]){
        const size=await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return img.width+'x'+img.height;},icon.src);
        assert.equal(size,icon.sizes);
      }
      if(engine==='chromium'){
        const cdp=await ctx.newCDPSession(page);
        const {errors:manifestErrors}=await cdp.send('Page.getAppManifest');
        assert.deepEqual(manifestErrors.filter(e=>e.critical),[]);
        await page.waitForFunction(()=>navigator.serviceWorker.controller);
        assert.equal(await page.evaluate(async()=>(await navigator.serviceWorker.ready).scope),base);
        const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
        console.log(dir,'Chromium installability',installabilityErrors);
        assert.deepEqual(installabilityErrors,[]);
        await cdp.detach();
      }
      await page.goto(base+'#/moji');
      if(dir==='demo'){
        await page.locator('.kompakt-jmeno').first().waitFor();
        await page.locator('.hub-dock button').click();
        await page.getByRole('button',{name:'Odhlásit'}).click();
        await page.getByRole('button',{name:/Petra/}).click();
        await page.locator('.hub-dock').waitFor();
        await page.goto(base+'#/automatizace');
        await page.waitForURL(base+'#/');
        await page.goto(base+'#/setup');
        assert.equal(await page.locator('#su').count(),0);
      }else{
        await page.locator('#username').waitFor();
        assert.equal(await page.evaluate(()=>localStorage.volacka_session),'production-sentinel');
        assert.equal(await page.evaluate(()=>localStorage.getItem('cmm-candidate:volacka_session')),null);
        if(process.env.SHOTS) await page.screenshot({path:join(process.env.SHOTS,engine+'-login.png')});

      }
    }
    assert.deepEqual(errors,[]);
    console.log(engine,'install guide, icons, isolation and role checks passed');
    await ctx.close();
  } finally { await browser.close(); }
}
