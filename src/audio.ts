import { useSyncExternalStore } from 'react';

/**
 * AudioManager — malá zvuková vrstva appky (Web Audio API, žádné závislosti).
 *
 * - 5 SFX (click / nav / success / error / send) se předdekóduje do AudioBufferů
 *   při prvním uživatelském gestu (autoplay policy: AudioContext se smí
 *   vytvořit/resumnout až po pointerdown).
 * - Každé přehrání má náhodně rozhozený playbackRate (standardní herní technika
 *   "pitch randomization": ±5–10 % podle GDC/Game Developer "The Power of Pitch
 *   Shifting" — opakované zvuky pak neznějí jako kulomet). Používáme ±6 %,
 *   u success/error jen ±3 %, aby zůstaly okamžitě rozpoznatelné.
 * - K pitchi přidáváme i drobný jitter hlasitosti (±10 %) — spolu s pitch
 *   randomizací je to nejlevnější způsob, jak opakovaný zvuk působí "živě".
 * - Hudba: <audio> loop /audio/lofi.mp3, volume 0.22. Soubor zatím nemusí
 *   existovat — selhání načtení je jen console.info a přepínač dál funguje.
 * - UI zvuky a hudba mají vlastní hlasitost a vypínač uložené v localStorage.
 */

export type SfxName = 'click' | 'nav' | 'success' | 'error' | 'send';

const SFX_NAMES: SfxName[] = ['click', 'nav', 'success', 'error', 'send'];

export function isSfxName(v: string | null | undefined): v is SfxName {
  return !!v && (SFX_NAMES as string[]).includes(v);
}

const LS_SFX = 'volacka_sfx_enabled';
const LS_MUSIC = 'volacka_music_enabled';
const LS_VOL_SFX = 'volacka_vol_sfx';
const LS_VOL_MUSIC = 'volacka_vol_music';

const SFX_BASE_VOLUME = 0.8; // rezerva, ať jitter +10 % nikdy neklipuje
const MUSIC_VOLUME = 0.22;

/** Rozptyl playbackRate: běžné SFX ±6 %, success/error ±3 %. */
const PITCH_SPREAD: Record<SfxName, number> = {
  click: 0.06,
  nav: 0.06,
  send: 0.06,
  success: 0.03,
  error: 0.03,
};

function audioUrl(file: string): string {
  return import.meta.env.BASE_URL + 'audio/' + file;
}

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Uložená hlasitost; chybí-li nebo je rozbitá, jede se na plné. */
function readVol(key: string): number {
  const raw = lsGet(key);
  if (raw === null) return 1;
  const n = Number(raw);
  return Number.isFinite(n) ? clamp01(n) : 1;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lsSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode apod. — nastavení prostě nepřežije reload
  }
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private effectsGain: GainNode | null = null;
  private activeEffects = new Set<AudioBufferSourceNode>();
  private musicGain: GainNode | null = null;
  private unlocked = false;
  private preloadStarted = false;
  private musicEl: HTMLAudioElement | null = null;
  private musicWarned = false;
  private listeners = new Set<() => void>();

  // Bez uložené volby hrají jen zvuky aplikace.
  private sfxEnabled = lsGet(LS_SFX) !== '0';
  private musicEnabled = lsGet(LS_MUSIC) === '1';
  private sfxVol = readVol(LS_VOL_SFX);
  private musicVol = readVol(LS_VOL_MUSIC);

  /* ---------- stav + odběry pro React ---------- */

  get sfxOn(): boolean {
    return this.sfxEnabled;
  }

  get musicOn(): boolean {
    return this.musicEnabled;
  }

  get sfxVolume(): number {
    return this.sfxVol;
  }

  get musicVolume(): number {
    return this.musicVol;
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  // An installed app can return from the background without reloading.
  restoreSettings() {
    this.sfxEnabled = lsGet(LS_SFX) !== '0';
    this.musicEnabled = lsGet(LS_MUSIC) === '1';
    this.sfxVol = readVol(LS_VOL_SFX);
    this.musicVol = readVol(LS_VOL_MUSIC);
    this.updateEffects();
    this.updateMusic();
    this.emit();
  }

  private updateEffects() {
    // All playing effects pass through this gain, including the slider preview.
    const level = this.sfxEnabled ? this.sfxVol : 0;
    if (this.effectsGain) this.effectsGain.gain.value = level;
    if (level === 0) {
      // Raising the slider again must not bring back the tail of an old sound.
      for (const source of this.activeEffects) source.stop();
      this.activeEffects.clear();
    }
  }

  setSfx(on: boolean) {
    if (this.sfxEnabled === on) return;
    this.sfxEnabled = on;
    lsSet(LS_SFX, on ? '1' : '0');
    this.updateEffects();
    this.emit();
  }

  /** Posuvníky. Hodnota se ořízne na 0–1 a hned se projeví (i u běžící hudby). */
  setSfxVolume(v: number) {
    this.sfxVol = clamp01(v);
    lsSet(LS_VOL_SFX, String(this.sfxVol));
    this.updateEffects();
    this.emit();
  }

  setMusicVolume(v: number) {
    this.musicVol = clamp01(v);
    lsSet(LS_VOL_MUSIC, String(this.musicVol));
    this.updateMusic();
    this.emit();
  }

  setMusic(on: boolean) {
    if (this.musicEnabled === on) return;
    this.musicEnabled = on;
    lsSet(LS_MUSIC, on ? '1' : '0');
    this.updateMusic();
    this.emit();
  }

  /* ---------- odemčení při prvním gestu ---------- */

  /** Volá se z capture pointerdown listeneru — první gesto odemkne audio. */
  unlock() {
    if (!this.unlocked) {
      this.unlocked = true;
      try {
        this.ctx = new AudioContext();
        this.effectsGain = this.ctx.createGain();
        this.effectsGain.connect(this.ctx.destination);
        this.updateEffects();
      } catch {
        console.info('[audio] Web Audio API není k dispozici — zvuky vypnuty.');
      }
    }
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    if (this.musicEnabled && this.musicVol > 0 && this.musicEl?.paused !== false) this.updateMusic();
    if (!this.preloadStarted && this.ctx) {
      this.preloadStarted = true;
      void this.preload();
    }
  }

  private async preload() {
    const ctx = this.ctx;
    if (!ctx) return;
    await Promise.all(
      SFX_NAMES.map(async (name) => {
        try {
          const res = await fetch(audioUrl(name + '.mp3'));
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = await ctx.decodeAudioData(await res.arrayBuffer());
          this.buffers.set(name, buf);
        } catch (e) {
          console.info(`[audio] SFX "${name}" se nepodařilo načíst:`, e);
        }
      })
    );
  }

  /* ---------- SFX ---------- */

  play(name: SfxName) {
    if (!this.sfxEnabled || this.sfxVol <= 0) return;
    const ctx = this.ctx;
    const buf = this.buffers.get(name);
    if (!ctx || !buf || !this.effectsGain) return;
    if (ctx.state === 'suspended') void ctx.resume();
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      // pitch randomization: ±3–6 % na každé přehrání (viz komentář nahoře)
      const spread = PITCH_SPREAD[name];
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread;
      const gain = ctx.createGain();
      // volume jitter ±10 % — druhá půlka triku proti monotónnosti
      gain.gain.value = SFX_BASE_VOLUME * (1 + (Math.random() * 2 - 1) * 0.1);
      src.connect(gain);
      gain.connect(this.effectsGain);
      src.onended = () => this.activeEffects.delete(src);
      src.start();
      this.activeEffects.add(src);
    } catch (e) {
      console.info('[audio] přehrání SFX selhalo:', e);
    }
  }

  /* ---------- hudba ---------- */

  private ensureMusicEl(): HTMLAudioElement {
    if (!this.musicEl) {
      const el = new Audio(audioUrl('lofi.mp3'));
      el.loop = true;
      // iOS can ignore HTMLMediaElement.volume. Control the level in Web Audio.
      if (this.ctx) {
        try {
          const gain = this.ctx.createGain();
          gain.gain.value = 0;
          this.ctx.createMediaElementSource(el).connect(gain);
          gain.connect(this.ctx.destination);
          this.musicGain = gain;
        } catch {
          // Older browsers can still use the element's own volume and pause.
          this.musicGain = null;
        }
      }
      el.preload = 'auto';
      el.addEventListener('error', () => {
        if (!this.musicWarned) {
          this.musicWarned = true;
          console.info('[audio] lofi.mp3 zatím není k dispozici — hudba se přeskočí.');
        }
      });
      this.musicEl = el;
    }
    return this.musicEl;
  }

  private updateMusic() {
    if (!this.unlocked) return;
    const level = this.musicEnabled ? MUSIC_VOLUME * this.musicVol : 0;
    if (level === 0) {
      if (this.musicGain) this.musicGain.gain.value = 0;
      if (this.musicEl) {
        this.musicEl.muted = true;
        this.musicEl.pause();
      }
      return;
    }
    const el = this.ensureMusicEl();
    if (this.musicGain) this.musicGain.gain.value = level;
    else el.volume = level;
    el.muted = false;
    if (!el.paused && !el.error) return;
    // po dřívějším selhání zkusit načíst znovu — soubor mezitím mohl přibýt
    if (el.error) {
      this.musicWarned = false;
      el.load();
    }
    el.play().catch((error) => {
      if (error?.name === 'AbortError' || error?.name === 'NotAllowedError') return;
      if (!this.musicWarned) {
        this.musicWarned = true;
        console.info('[audio] hudbu se nepodařilo spustit (soubor chybí, nebo blokace prohlížeče).');
      }
    });
  }
}

/** Jediná instance pro celou appku. */
export const audio = new AudioManager();

/** React hook: stav obou kanálů (vypínač + hlasitost) a jejich settery. */
export function useAudioSettings() {
  const sfxOn = useSyncExternalStore(audio.subscribe, () => audio.sfxOn);
  const musicOn = useSyncExternalStore(audio.subscribe, () => audio.musicOn);
  const sfxVolume = useSyncExternalStore(audio.subscribe, () => audio.sfxVolume);
  const musicVolume = useSyncExternalStore(audio.subscribe, () => audio.musicVolume);
  return {
    sfxOn,
    musicOn,
    sfxVolume,
    musicVolume,
    setSfx: (on: boolean) => audio.setSfx(on),
    setMusic: (on: boolean) => audio.setMusic(on),
    setSfxVolume: (v: number) => audio.setSfxVolume(v),
    setMusicVolume: (v: number) => audio.setMusicVolume(v),
  };
}
