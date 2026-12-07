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

/**
 * Texty prázdné fronty se zaškrtnutým filtrem (S54, dodělávka po migraci 110, 7. 12. 2026). Prázdná je jen fronta kontaktů
 * s webem, kontakty bez webu dál čekají: proto ne „Fronta je prázdná! … Dej si kafe“ ani „Architekti jsou obvolaní“, ale proč
 * a co s tím, ve všech segmentech. segment = chata, architekt nebo klíč niky oboru; nazevMnozne = název niky v množném čísle
 * („autoservisy“). S odškrtnutým filtrem má CallPage dosavadní texty.
 */
export function prazdnaFrontaSFiltrem(segment: string, nazevMnozne?: string): { nadpis: string; text: string } {
  const nadpis = 'Kontakty s webem jsou obvolané.';
  const rada = 'Odškrtni nahoře „Jen kontakty s webem“ a dostaneš i';
  if (segment === 'chata') {
    return { nadpis, text: `Teď není žádná chata s webem k obvolání. ${rada} chaty bez webu.` };
  }
  if (segment === 'architekt') {
    return {
      nadpis,
      text: `Teď není žádný architekt s webem k obvolání: buď jsou obvolaní, nebo je má kolega rozdělané (zámek platí 2 hodiny). ${rada} architekty bez webu.`,
    };
  }
  return { nadpis, text: `V oboru ${nazevMnozne || segment} teď nikdo s webem k volání není. ${rada} firmy bez webu.` };
}
