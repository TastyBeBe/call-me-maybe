// Pevné hodiny testů (1. 12. 2026, balíček D pomocníka S51; paměť „test_date_window_time_bomb“): testy Přehledu a demo data
// mocku počítají „dnešek“ a období „Tento měsíc“ z hodin. Prvního v měsíci je období skoro prázdné a část kontrol padala jen
// kvůli kalendáři (11 kroků e2e v blocích PV a PZ, prehledparita Q2a a prehledzalozky Z5e od 1. 12. 2026; P7f 28. 11. 2026),
// ne kvůli kódu. Tenhle modul pustí Node před každým testem (NODE_OPTIONS=--import=./tests/hodiny.mjs v package.json), takže
// testy i všechno, co spouštějí (vite, tsc, esbuild přes node), běží v čase TEST_NOW. Čas dál plyne (posun od skutečného času,
// ne zmrazení): časovače, debounce a měření trvání se chovají jako dřív.
//
// TEST_NOW (ISO okamžik) přepíše výchozí okamžik; TEST_NOW=skutecny hodiny nepřepíše (kontrolní běh ve skutečném čase).
// Výchozí okamžik je středa uprostřed měsíce v pražském dopoledni: žádný přechod času, žádný konec měsíce ani svátek.
// e2e (tests/demo-e2e.mjs) stejný posun vloží i do prohlížeče (hodinyProStranku níž), aby appka v DEMO a test počítaly
// se stejným dneškem.
export const VYCHOZI_TEST_NOW = '2026-11-18T10:00:00+01:00';

const RealDate = globalThis.Date;
const pozadovano = process.env.TEST_NOW;
const cil = pozadovano === 'skutecny' ? null : RealDate.parse(pozadovano || VYCHOZI_TEST_NOW);
if (pozadovano && pozadovano !== 'skutecny' && Number.isNaN(cil)) {
  throw new Error(`tests/hodiny.mjs: TEST_NOW „${pozadovano}“ není platný okamžik ISO 8601`);
}
/** Posun hodin v ms (0 = skutečný čas); e2e ho předá stránce. */
export const POSUN_MS = cil === null ? 0 : cil - RealDate.now();

if (POSUN_MS !== 0 && !globalThis.__hodinyTestu) {
  const posun = POSUN_MS;
  class TestDate extends RealDate {
    constructor(...a) {
      if (a.length === 0) super(RealDate.now() + posun);
      else super(...a);
    }
    static now() {
      return RealDate.now() + posun;
    }
  }
  globalThis.Date = TestDate;
  globalThis.__hodinyTestu = { posun, skutecneDate: RealDate };
}

/**
 * Zdroj skriptu pro page.addInitScript: v prohlížeči stejný posun (Date() a Date.now() plynou od TEST_NOW, new Date(x)
 * beze změny). Volat s POSUN_MS z tohoto modulu, ať test i stránka mají stejný dnešek.
 */
export function hodinyProStranku(posun) {
  return `(() => {
  const posun = ${Number(posun) || 0};
  if (!posun || globalThis.__hodinyTestu) return;
  const RealDate = globalThis.Date;
  class TestDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + posun); else super(...a); }
    static now() { return RealDate.now() + posun; }
  }
  globalThis.Date = TestDate;
  globalThis.__hodinyTestu = { posun };
})();`;
}
