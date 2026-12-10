// Run against the compiled sample preview. Exercise real playback through a
// silent final gain so a regression cannot play sound on the test machine.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

const pw = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_MODULE || join(homedir(), 'webdomov/architect-templates/node_modules/playwright')
);
const base = new URL(process.env.REVIEW_URL || 'http://127.0.0.1:57863/review/demo/');

function observeAudio() {
  const edges = new Map();
  const silent = new Map();
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...args) {
    edges.set(this, target);
    if (target === this.context.destination) {
      if (!silent.has(this.context)) {
        const mute = this.context.createGain();
        mute.gain.value = 0;
        connect.call(mute, target);
        silent.set(this.context, mute);
      }
      return connect.call(this, silent.get(this.context), ...args);
    }
    return connect.call(this, target, ...args);
  };

  let music;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    music = [...edges.keys()].find(node => node.mediaElement === this);
    if (!music) throw new Error('Blocked music outside the silent test graph');
    return play.call(this);
  };

  function outputGain(source) {
    let level = 1;
    for (let node = source; node; node = edges.get(node)) {
      if (node instanceof GainNode) level *= node.gain.value;
      if (node === source.context.destination) return level;
    }
    return 0;
  }
  window.sound = {
    get effects() {
      const sources = [...edges.keys()].filter(node => node instanceof AudioBufferSourceNode);
      return sources.map(outputGain);
    },
    get music() { return outputGain(music); },
    get paused() { return !music || music.mediaElement.paused; },
    get playing() { return !!music && !this.paused && music.mediaElement.currentTime > 0; },
  };
}

for (const engine of ['chromium', 'webkit']) {
  const mobile = engine === 'webkit';
  const browser = await pw[engine].launch({ headless: true, args: mobile ? [] : ['--mute-audio'] });
  try {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
      isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
    });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === base.origin && url.pathname.startsWith(base.pathname)
        ? route.continue() : route.abort();
    });
    await context.addInitScript(observeAudio);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const header = page.locator('.audio-toggle');
    const effects = page.getByRole('button', { name: 'Zvuky aplikace', exact: true });
    const music = page.getByRole('button', { name: 'Hudba', exact: true });
    const effectsLevel = page.getByRole('slider', { name: /Zvuky aplikace/ });
    const musicLevel = page.getByRole('slider', { name: /Hudba/ });
    async function openSound() {
      await page.locator('.review-note').waitFor();
      if (mobile) await page.locator('.hub-dock button').tap();
      await header.click();
    }
    async function checkSettings(sfx, musicOn, sfxVolume, musicVolume) {
      assert.equal(await effects.getAttribute('aria-pressed'), String(sfx));
      assert.equal(await music.getAttribute('aria-pressed'), String(musicOn));
      assert.equal(await effectsLevel.inputValue(), String(sfxVolume));
      assert.equal(await musicLevel.inputValue(), String(musicVolume));
    }

    await page.goto(base.href + '#/');
    await openSound();
    await checkSettings(true, false, 100, 100);
    assert.equal(await page.evaluate(() => sound.paused), true);
    await music.click();
    await page.waitForFunction(() => sound.playing && sound.music > 0);
    const fullGain = await page.evaluate(() => sound.music);
    await musicLevel.fill('37');
    await page.waitForFunction(full => Math.abs(sound.music / full - 0.37) < 0.001, fullGain);
    await effectsLevel.fill('43');
    await page.waitForFunction(() => sound.effects.some(gain => gain > 0));

    // Previously started sounds must follow the slider too.
    await effectsLevel.press('Home');
    await page.waitForFunction(() => sound.effects.every(gain => gain === 0));
    assert.equal(await page.evaluate(() => sound.playing), true);
    await musicLevel.press('Home');
    await page.waitForFunction(() => sound.paused && sound.music === 0);
    assert.equal(await header.evaluate(el => el.classList.contains('off')), true);

    await page.reload();
    await openSound();
    await checkSettings(true, true, 0, 0);
    assert.equal(await page.evaluate(() => sound.paused), true);
    await musicLevel.fill('37');
    await page.waitForFunction(() => sound.playing && sound.music > 0);
    await effectsLevel.fill('43');
    await effects.click();
    await page.reload();
    await openSound();
    await checkSettings(false, true, 43, 37);
    await page.waitForFunction(() => sound.playing && sound.music > 0);
    await music.click();
    await page.waitForFunction(() => sound.paused);
    await effects.click();
    await page.reload();
    await openSound();
    await checkSettings(true, false, 43, 37);
    assert.equal(await page.evaluate(() => sound.paused), true);
    assert.deepEqual(errors, []);
    console.log(engine, 'sound defaults, zero, resume, toggles and saved levels passed');
  } finally {
    await browser.close();
  }
}
