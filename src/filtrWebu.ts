// Filtr ve volání „Jen kontakty s webem“ (migrace 110, Albert 7. 12. 2026: „when anyone is calling, add a filter, which by
// default stops giving you contacts which don't have websites … you can untick this filter … By default, this filter should be
// turned on, for all the cottages, architects, and all the trades“). Volba platí pro všechny segmenty a pamatuje se pro každého
// přihlášeného zvlášť v localStorage. Nic uloženého, smetí nebo nedostupný localStorage = zapnuto (výchozí). Server dostane
// p_jen_s_webem = true jen se zapnutým filtrem (src/api/supabase.ts); vypnutý filtr volá next_contact přesně jako před 110.

/** Klíč volby v localStorage; za ním id přihlášeného (každý má svoji volbu). */
export const LS_JEN_S_WEBEM = 'volacka_jen_s_webem_';

/** Je filtr pro tohoto člověka zapnutý? Uložené „0“ = vypnutý, cokoli jiného = zapnutý (výchozí). */
export function nactiJenSWebem(uid: number): boolean {
  try {
    return localStorage.getItem(LS_JEN_S_WEBEM + uid) !== '0';
  } catch {
    return true;
  }
}

/** Uloží volbu tohoto člověka („1“ zapnuto, „0“ vypnuto). */
export function ulozJenSWebem(uid: number, zapnuto: boolean): void {
  try {
    localStorage.setItem(LS_JEN_S_WEBEM + uid, zapnuto ? '1' : '0');
  } catch {
    // localStorage nedostupné: volba platí do reloadu
  }
}
