// Test chování: weby na míru pro klienty A a s hvězdou (migrace 119, Albert 24. 12. 2026: „build them two if they are just the grade
// A“, „the star should mean all four options“, „they should be able to select which“) a pravidlo o cenách (Albert 25. 12. 2026).
//
// Měří čistá pravidla (src/navrhyNaMiru.ts: kolik webů komu, co se ukáže u A, B, C a hvězdy, nejvýš dva typy, věty po uložení, ceny),
// demo mock (objednávka vznikne s hovorem, mění se a končí jako na serveru, cizí klient, vypnutý přepínač) a co src/api/supabase.ts
// posílá serveru a dělá bez migrace 119 (fetch je podstrčený). Formulář, detail a Ke schválení proklikává tests/demo-e2e.mjs (blok WM),
// pravidla serveru měří db/tests migrace 119. Nikdy nesahá na živou DB. Spuštění:
//   node tests/navrhyNaMiru.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/navrhyNaMiru.test.mjs   (mutace v kopii)
// Výsledek: řádek „ALL OK (N kontrol)“, jinak řádky „FAIL <id>: <česky> (…)“ a kód 1.

import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.APP_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));

const uloziste = new Map([['volacka_supabase_url', 'https://test.example.invalid'], ['volacka_anon_key', 'test-klic']]);
globalThis.localStorage = {
  getItem: (k) => (uloziste.has(k) ? uloziste.get(k) : null),
  setItem: (k, v) => uloziste.set(k, String(v)),
  removeItem: (k) => uloziste.delete(k),
  get length() { return uloziste.size; },
  key: (i) => [...uloziste.keys()][i] ?? null,
};
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);
const odeslano = [];
let odpoved = { status: 200, telo: '{}' };
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') });
  return new Response(odpoved.telo, { status: odpoved.status, headers: { 'Content-Type': 'application/json' } });
};
globalThis.__volackaDemoTest = { volani: [], zpozdeni: () => 0 };

const out = await build({
  stdin: {
    contents: [
      "export * as N from './src/navrhyNaMiru.ts';",
      "export { mockApi } from './src/api/mock.ts';",
      "export { supabaseApi } from './src/api/supabase.ts';",
    ].join('\n'),
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true, format: 'cjs', platform: 'node', jsx: 'automatic', write: false, logLevel: 'silent',
  define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.PROD': 'false' },
}).catch((e) => {
  console.log(`FAIL 0: appka nejde sestavit pro test (${String(e.message).split('\n').slice(0, 3).join(' | ')})`);
  process.exit(1);
});
const dir = mkdtempSync(join(tmpdir(), 'navrhy-na-miru-test-'));
writeFileSync(join(dir, 'b.cjs'), out.outputFiles[0].text);
const { N, mockApi, supabaseApi } = createRequire(import.meta.url)(join(dir, 'b.cjs'));
rmSync(dir, { recursive: true, force: true });
const hacek = globalThis.__volackaDemoTest;

let pocet = 0;
let chyby = 0;
function over(id, podminka, text, detail = '') {
  pocet += 1;
  if (!podminka) {
    chyby += 1;
    console.log(`FAIL ${id}: ${text}${detail ? ` (${detail})` : ''}`);
  }
}
const stejne = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function chyba(fn) {
  try {
    await fn();
    return '';
  } catch (e) {
    return String(e && e.message);
  }
}

// --- n1 kolik webů komu a co se ukáže
const novy = { segment: 'chata', rating: null, hvezda_at: null, hvezda_kdo: null, first_proposal_at: null, live_url: null, lovable_project_id: null };
const clovek = { ...novy, hvezda_at: '2026-12-01T10:00:00Z', hvezda_kdo: 'Honza' };
const automat = { ...novy, hvezda_at: '2026-12-01T10:00:00Z', hvezda_kdo: 'automatizace' };
over('n1a', N.pocetNavrhu('A', false, novy) === 2, 'známka A = dva weby');
over('n1b', ['B', 'C', '', null, undefined].every((r) => N.pocetNavrhu(r, false, novy) === 0), 'B, C a nevybraná známka = žádný');
over('n1c', ['A', 'B', 'C', ''].every((r) => N.pocetNavrhu(r, true, novy) === 4), 'hvězda = čtyři u každé známky');
over('n1d', N.pocetNavrhu('B', false, clovek) === 4, 'dřívější hvězda od člověka platí');
over('n1e', N.pocetNavrhu('B', false, automat) === 0 && N.pocetNavrhu('A', false, automat) === 2, 'hvězda od automatizace weby nezakládá');
over('n1f', N.objednavkaNevznikne(novy, false) === false, 'nový klient objednávku dostane');
over('n1g', N.objednavkaNevznikne(novy, true) && N.objednavkaNevznikne({ ...novy, first_proposal_at: '2026-12-01' }, false)
  && N.objednavkaNevznikne({ ...novy, live_url: 'https://x.example' }, false) && N.objednavkaNevznikne({ ...novy, lovable_project_id: 'x' }, false),
  'označený klient, klient s návrhem nebo s náhledem ji nedostane');
over('n1h', N.objednavkaNevznikne({ ...novy, segment: 'architekt', lovable_project_id: 'x' }, false) === false, 'projekt Lovable brání jen chatě');

// --- n2 výběr typů: nejvýš dva
over('n2a', stejne(N.prepniTyp([], 4, 2), [4]) && stejne(N.prepniTyp([4], 1, 2), [1, 4]), 'první a druhý typ, seřazené');
over('n2b', stejne(N.prepniTyp([1, 4], 2, 2), [1, 4]), 'třetí typ vybrat nejde');
over('n2c', stejne(N.prepniTyp([1, 4], 1, 2), [4]), 'zaškrtnutý typ jde odebrat');
over('n2d', N.pocitadlo(0, 2) === 'vyber nejvýš 2' && N.pocitadlo(2, 2) === 'vyber nejvýš 2 · vybráno 2', 'počítadlo');

// --- n3 texty doslova ze zadání
over('n3a', N.ZNAMKY_S_WEBY === 'A = jen ti úplně nejlepší, dostanou 2 weby na míru · B = mají zájem · C = chtějí, ale vlažně', 'nový popisek známek');
over('n3b', N.ZNAMKY === 'A = žhaví · B = zájem · C = chtějí, ale vlažně', 'dosavadní popisek známek');
over('n3c', N.WEBY_NA_MIRU === 'Weby na míru' && N.UKAZKA === 'Ukázka' && N.VYBERTE_ZA_ME === 'Vyberte za mě', 'nadpis, odkaz a výchozí volba');

// --- n4 odpověď serveru
const TYP = { cislo: 1, nazev: '3D model', veta: 'Věta.', ukazka_url: 'https://ukazka.example/' };
over('n4a', [null, {}, { zapnuto: false, typy: [TYP] }, { zapnuto: 'true', typy: [TYP] }, { zapnuto: true }, { zapnuto: true, typy: [] }, 'x']
  .every((r) => N.nabidkaZOdpovedi(r).zapnuto === false), 'vypnuto i nečekaná odpověď = nic navíc');
const nab = N.nabidkaZOdpovedi({ zapnuto: true, typy_max: 2, veta_a: 'Věta A', typy: [TYP, { cislo: 2, nazev: 'Dva', veta: null, ukazka_url: 'javascript:alert(1)' }, { nazev: 'bez čísla' }] });
over('n4b', nab.zapnuto && nab.veta_a === 'Věta A' && nab.typy.length === 2 && nab.typy[0].ukazka_url === TYP.ukazka_url, 'zapnuto: typy a věta', JSON.stringify(nab));
over('n4c', nab.typy[1].ukazka_url === null && nab.typy[1].veta === '', 'odkaz jen https, chybějící věta prázdná');
over('n4d', N.typyText([], nab) === 'Vyberte za mě' && N.typyText([1, 2], nab) === '3D model, Dva' && N.typyText([9], nab) === 'typ 9', 'názvy typů');
const obj = { stav: 'ceka', stav_text: 'čeká na stavbu', pocet: 2, typy: [1], ceka_na: 'klient nemá zapsaný e-mail' };
over('n4e', N.objednavkaText(obj, nab) === '2 návrhy, čeká na stavbu (klient nemá zapsaný e-mail) · 3D model', 'řádek v detailu', N.objednavkaText(obj, nab));

// --- n5 věta po uloženém hovoru
over('n5a', N.vetaPoUlozeni({ zapnuto: true, ulozeno: true, pocet: 2, typy: [1] }, 2) === '' && N.vetaPoUlozeni({ zapnuto: true, ulozeno: false, pocet: 4 }, 4) === '',
  'klient dostane, co formulář ukázal = žádná věta');
over('n5b', /neobjednaly/.test(N.vetaPoUlozeni({ zapnuto: false, ulozeno: false }, 2)) && /neobjednaly/.test(N.vetaPoUlozeni(null, 4)), 'přepínač se mezitím vypnul');
over('n5c', N.vetaPoUlozeni({ zapnuto: true, ulozeno: false, proc: 'Klient nemá objednané weby na míru.' }, 2) === 'zájem je uložený, ale pozor: Klient nemá objednané weby na míru.',
  'objednávka nevznikla');
over('n5d', /klient dostane 2 návrhy webu na míru, ne 4/.test(N.vetaPoUlozeni({ zapnuto: true, ulozeno: true, pocet: 2 }, 4)), 'server objednal míň, než formulář slíbil');
over('n5e', N.vetaPoUlozeni({ zapnuto: true, ulozeno: false, pocet: 4, proc: 'Klient dostane všechny čtyři typy.' }, 2)
  === 'zájem je uložený, ale pozor: Klient dostane všechny čtyři typy.', 'server objednal víc (hvězdu mezitím dal kolega)');

// --- n6 ceny (nezávisle na přepínači)
over('n6a', N.cenuUrcujiLide('A', false, false, novy) && N.cenuUrcujiLide('B', true, false, novy) && N.cenuUrcujiLide('', false, true, novy)
  && N.cenuUrcujiLide('B', false, false, clovek) && N.cenuUrcujiLide('C', false, false, automat), 'A, každá hvězda a Web na míru: cenu určují lidé');
over('n6b', !N.cenuUrcujiLide('B', false, false, novy) && !N.cenuUrcujiLide('C', false, false, novy) && !N.cenuUrcujiLide('', false, false, novy), 'B, C a nevybraná známka jako dřív');
over('n6c', N.cenuUrcujiLide('', false, false, { ...novy, rating: 'A' }) && !N.cenuUrcujiLide('B', false, false, { ...novy, rating: 'A' }), 'uložená známka platí, dokud se nevybere nová');
over('n6d', /Alberta, Mikuláše nebo Pavla/.test(N.CENU_URCUJI_LIDE) && !/\d/.test(N.CENU_URCUJI_LIDE), 'věta řekne, koho se automatizace zeptá, a žádnou částku');

// --- n7 Ke schválení
over('n7', N.schvalovaniText({ rating: 'A', hvezda_at: null }) === 'Klient má známku A: každý e-mail pro něj potřebuje schválení.'
  && /^Klient má hvězdu:/.test(N.schvalovaniText({ rating: 'B', hvezda_at: 'x' })) && /^Klient má známku A a hvězdu:/.test(N.schvalovaniText({ rating: 'A', hvezda_at: 'x' }))
  && N.schvalovaniText({ rating: 'B', hvezda_at: null }) === '', 'věta pro schvalovatele');

// --- n8 hvězda až v okně „Zavolal/a jsem“: kdy klientovi objedná čtyři weby (okno zájem nezapisuje, rozhoduje uložený stav)
const sZajmem = { ...novy, id: 9, status: 'zajem', rating: 'B', status_changed_at: '2026-12-24T14:14:00+00:00' };
const ceka2 = { stav: 'ceka', pocet: 2, zdroj: 'znamka_a' };
const klientA = { ...sZajmem, rating: 'A' };
over('n8a', N.hvezdaObjedna(sZajmem, null, false) && N.hvezdaObjedna({ ...sZajmem, rating: 'C' }, null, false), 'B a C se zájmem od začátku pravidla: nová objednávka');
over('n8b', ['2026-12-24T14:13:59+00:00', '2026-11-01T10:00:00Z', null, undefined].every((d) => !N.hvezdaObjedna({ ...sZajmem, status_changed_at: d }, null, false)),
  'zájem starší než pravidlo nebo bez data: nic');
over('n8c', !N.hvezdaObjedna(sZajmem, null, false, '2026-12-28T00:00:00Z') && N.hvezdaObjedna({ ...sZajmem, status_changed_at: '2026-12-01T10:00:00Z' }, null, false, '2026-11-30T00:00:00Z'),
  'začátek pravidla ze serveru má přednost');
over('n8d', ['zajem', 'eskalace', 'pozdeji'].every((status) => N.hvezdaObjedna({ ...klientA, status, status_changed_at: null }, ceka2, true)),
  'čekající objednávka dvou webů se zvýší (klient je kvůli ní označený Web na míru)');
over('n8e', ['stavi_se', 'ke_schvaleni', 'vraceno', 'schvaleno'].every((stav) => !N.hvezdaObjedna(klientA, { ...ceka2, stav }, true))
  && !N.hvezdaObjedna(klientA, { ...ceka2, pocet: 4, zdroj: 'hvezda' }, true) && !N.hvezdaObjedna(klientA, { ...ceka2, zdroj: 'pokyn' }, true),
  'rozdělané weby, čtyři objednané i ruční objednávku hvězda nemění');
over('n8f', !N.hvezdaObjedna(klientA, null, false), 'klient A bez objednávky má překážku: nic');
over('n8g', ['navrh_odeslan', 'pozdeji', 'eskalace', 'nedovolano', 'odmitnuto'].every((status) => !N.hvezdaObjedna({ ...sZajmem, status }, null, false)), 'bez objednávky jen klient ve stavu Zájem');
over('n8h', !N.hvezdaObjedna(sZajmem, null, true) && !N.hvezdaObjedna({ ...sZajmem, first_proposal_at: '2026-12-25' }, null, false)
  && !N.hvezdaObjedna({ ...sZajmem, live_url: 'https://x.example' }, null, false) && !N.hvezdaObjedna({ ...sZajmem, lovable_project_id: 'x' }, null, false),
  'označený klient, klient s návrhem nebo s náhledem: nic, jako ve formuláři');

// --- m demo mock (tokeny demo-<id>-test: 1 Albert, 2 Petra, 3 Honza, 4 Mikuláš)
const P = 'demo-2-test', H = 'demo-3-test', M = 'demo-4-test';
const objednavka = (kid) => hacek.stav().objednavkyWebu.filter((o) => o.kontakt_id === kid).pop() ?? null;
const naMiru = (kid) => hacek.stav().webNaMiru.includes(kid);
/** další karta z fronty chat zapsaná jako zájem */
async function zajem(token, rating) {
  const k = await mockApi.nextContact(token, 'chata', false);
  await mockApi.resolveCall(token, { kontakt_id: k.id, outcome: 'zajem', rating, cena_web: null, cena_hosting: null, note: null, email: null });
  return k.id;
}
const NABIDKA = await mockApi.webyNaMiruTypy(P);
over('m1a', stejne(NABIDKA, { zapnuto: false, typy: [] }), 'DEMO má přepínač vypnutý', JSON.stringify(NABIDKA));
const bez = await zajem(P, 'A');
over('m1b', objednavka(bez) === null && !naMiru(bez), 'vypnuto: známka A nic neobjedná');
over('m1c', stejne(await mockApi.nastavTypyWebu(P, bez, [1]), { zapnuto: false, ulozeno: false }) && stejne(await mockApi.webyNaMiruStav(P, bez), { zapnuto: false }),
  'vypnuto: typy ani stav nic neřeknou');
hacek.webyNaMiru(true);
const zap = await mockApi.webyNaMiruTypy(P);
over('m2a', zap.zapnuto && zap.typy.length === 4 && zap.typy_max === 2 && zap.veta_a === 'Klient dostane 2 návrhy webu na míru, obvykle do týdne. Neslibuj mu je na zítra.'
  && zap.veta_hvezda === 'Klient dostane 4 návrhy webu na míru, obvykle do týdne. Neslibuj mu je na zítra.', 'zapnuto: čtyři typy a věty ze zadání');
await mockApi.updateKontakt(P, bez, { note: 'něco nového' });
over('m2b', objednavka(bez) === null, 'zájem starší než zapnutí se sám neobjedná');
const a = await zajem(P, 'A');
over('m3a', objednavka(a)?.pocet === 2 && objednavka(a).stav === 'ceka' && stejne(objednavka(a).typy, []) && naMiru(a), 'A: dva weby, výchozí „Vyberte za mě“, označený Web na míru', JSON.stringify(objednavka(a)));
let r = await mockApi.nastavTypyWebu(P, a, [4, 1, 4]);
over('m3b', r.ulozeno && stejne(r.typy, [1, 4]) && stejne(objednavka(a).typy, [1, 4]), 'dva typy se uloží seřazené a bez opakování', JSON.stringify(r));
over('m3c', /nejvýš dva typy/.test(await chyba(() => mockApi.nastavTypyWebu(P, a, [1, 2, 3]))) && /Typ webu 9 neexistuje/.test(await chyba(() => mockApi.nastavTypyWebu(P, a, [9]))),
  'tři typy ani neznámý typ server nevezme');
// fronta dává kartu náhodně: e-mail si test nastaví sám a za cizího vezme Volajícího, který klientovi nikdy nevolal
await mockApi.updateKontakt(M, a, { email: null });
r = await mockApi.webyNaMiruStav(P, a);
over('m3d', r.viditelne && r.objednavka.typy_smi_zmenit && r.objednavka.stav_text === 'čeká na stavbu' && r.objednavka.ceka_na === 'klient nemá zapsaný e-mail', 'stav v detailu Volajícího', JSON.stringify(r));
await mockApi.updateKontakt(M, a, { email: 'klient@example.cz' });
over('m3d2', (await mockApi.webyNaMiruStav(P, a)).objednavka.ceka_na === null, 's e-mailem už objednávka na nic nečeká');
const cizi = [3, 5].find((u) => !hacek.stav().callLog.some((l) => l.kontakt_id === a && l.user_id === u));
over('m3e', !!cizi && /není váš klient/.test(await chyba(() => mockApi.nastavTypyWebu(`demo-${cizi}-test`, a, [])))
  && stejne(await mockApi.webyNaMiruStav(`demo-${cizi}-test`, a), { zapnuto: true, kontakt_id: a, viditelne: false }),
  'cizí Volající typ nevybere ani stav neuvidí', String(cizi));
r = await mockApi.nastavTypyWebu(M, a, []);
over('m3f', r.ulozeno && stejne(objednavka(a).typy, []), 'super admin vrátí „Vyberte za mě“');
await mockApi.nastavHvezdu(P, a, true);
r = await mockApi.nastavTypyWebu(P, a, []);
over('m4a', objednavka(a).pocet === 4 && r.ulozeno === false && r.pocet === 4 && stejne(r.typy, [1, 2, 3, 4]), 'hvězda: čtyři weby, nic k vybrání', JSON.stringify(r));
await mockApi.nastavHvezdu(P, a, false);
over('m4b', objednavka(a).pocet === 2, 'bez hvězdy zase dva');
await mockApi.updateKontakt(P, a, { rating: 'B' });
over('m4c', objednavka(a).stav === 'zruseno' && !naMiru(a), 'z A na B: objednávka i označení končí');
await mockApi.updateKontakt(P, a, { rating: 'A' });
over('m4d', objednavka(a).stav === 'ceka' && naMiru(a), 'zpátky na A: nová objednávka');
hacek.objednavkaWebu(a, 'ke_schvaleni', 'https://navrhy.example/');
r = await mockApi.nastavTypyWebu(P, a, [2]);
over('m5a', r.ulozeno === false && /už se staví/.test(r.proc), 'po začátku stavby typ změnit nejde', JSON.stringify(r));
over('m5b', (await mockApi.webyNaMiruStav(P, a)).objednavka.start_url === null && (await mockApi.webyNaMiruStav(M, a)).objednavka.start_url === 'https://navrhy.example/',
  'odkaz na návrhy má před schválením jen super admin');
over('m5c', /teď zrušit nejde/.test(await chyba(() => mockApi.superKlientNastav(P, a, false, null))), 'rozdělané weby odškrtnutí Webu na míru nezruší');
hacek.objednavkaWebu(a, 'schvaleno', 'https://navrhy.example/');
over('m5d', (await mockApi.webyNaMiruStav(P, a)).objednavka.start_url === 'https://navrhy.example/', 'po schválení ho má i Volající');
const b = await zajem(P, 'B');
r = await mockApi.nastavTypyWebu(P, b, []);
over('m6a', objednavka(b) === null && !naMiru(b) && r.ulozeno === false && r.proc === 'Klient nemá objednané weby na míru.', 'B: nic se neobjedná');
hacek.hvezdaAutomatizace(b, 'klient píše, že web chce hned');
over('m6b', objednavka(b) === null, 'hvězda od automatizace nic neobjedná');
const c = await zajem(P, 'A');
await mockApi.superKlientNastav(P, c, true, true);
over('m7a', objednavka(c).stav === 'zruseno' && naMiru(c), 'označení člověkem čekající objednávku ukončí (web staví Albert)');
await mockApi.superKlientNastav(P, c, false, null);
await mockApi.updateKontakt(P, c, { rating: 'B' });
await mockApi.updateKontakt(P, c, { rating: 'A' });
over('m7b', objednavka(c).stav === 'ceka', 'bez označení si A weby zase objedná');
await mockApi.superKlientNastav(P, c, false, null);
await mockApi.updateKontakt(P, c, { rating: 'B' });
await mockApi.updateKontakt(P, c, { rating: 'A' });
over('m7c', objednavka(c).stav === 'zruseno' && objednavka(c).pokynem, 'co zrušil člověk, se samo nevrátí');
hacek.webyNaMiru(true, true);
r = await mockApi.webyNaMiruStav(H, 121);
over('m8a', stejne(r.objednavka?.typy, [2, 4]) && r.objednavka.ceka_na === null, 'ukázka: klient A s vybranými typy', JSON.stringify(r));
const ks = await mockApi.keSchvaleni(M);
over('m8b', [122, 123].every((id) => ks.navrhy.some((n) => n.kontakt.id === id && n.schvalovatel === 'Mikuláš')), 'ukázka: e-maily klienta s hvězdou a klienta A čekají na Mikuláše');
const faze = async (token, kid) => { const d = await mockApi.superKlientDetail(token, kid); return [d.faze, d.faze_text]; };
const texty = [];
for (const s of ['stavi_se', 'ke_schvaleni', 'vraceno', 'ceka']) {
  hacek.objednavkaWebu(121, s);
  texty.push(await faze(H, 121));
}
over('m8c', stejne(texty, ['staví se', 'hotové, čeká na schválení', 'vrácené, upraví se podle připomínek', 'čeká na stavbu']
  .map((s) => ['ceka_na_zadani', `objednané weby na míru (${s})`])), 'Web na míru v detailu: s otevřenou objednávkou říká, jak daleko je', JSON.stringify(texty));
/** Hvězda v okně „Zavolal/a jsem“: [ukázala by appka větu o čtyřech webech, má je klient po zápisu opravdu objednané] */
async function hvezdaVOkne(token, kid) {
  const radek = (await mockApi.myKontakty(token, 500)).rows.find((x) => x.id === kid);
  const slib = N.hvezdaObjedna(radek, (await mockApi.webyNaMiruStav(token, kid)).objednavka ?? null,
    !!(await mockApi.superKlientDetail(token, kid)).oznacen, (await mockApi.webyNaMiruTypy(token)).plati_od);
  await mockApi.zapisHovor(token, kid, 'nedovolano', null, true);
  const o = objednavka(kid);
  return [slib, o?.stav === 'ceka' && o.pocet === 4];
}
over('m9a', stejne(await hvezdaVOkne(H, 121), [true, true]), 'okno: čekající objednávka dvou webů se zvýší na čtyři a věta to řekne');
over('m9b', objednavka(124) === null && stejne(await hvezdaVOkne(H, 124), [true, true]), 'okno: klientovi B s novým zájmem hvězda weby objedná a věta to řekne');
over('m9c', stejne(await hvezdaVOkne(H, 123), [false, false]), 'okno: starší klient A s návrhem nedostane nic a věta není');
over('m9d', stejne(await hvezdaVOkne(P, b), [false, false]), 'okno: klient B se zájmem starším než pravidlo nedostane nic a věta není');
await mockApi.superKlientNastav(P, b, true, true);
over('m8d', stejne([await faze(P, b), await faze(H, 122)], [['ceka_na_zadani', 'čeká na zadání od klienta'], ['prvni_verze', 'první verze webu na míru hotová, úpravy dělá automatizace']]),
  'Web na míru bez otevřené objednávky: text jako dřív');

// --- s co posílá supabase.ts a server bez migrace 119
odpoved = { status: 200, telo: JSON.stringify({ zapnuto: true, typy: [TYP], veta_a: 'Věta' }) };
over('s1a', (await supabaseApi.webyNaMiruTypy('t')).typy.length === 1 && odeslano.at(-1).url.endsWith('/rpc/weby_na_miru_typy') && stejne(odeslano.at(-1).body, { p_token: 't' }), 'weby_na_miru_typy');
odpoved.telo = '{"zapnuto": true, "ulozeno": true, "typy": [1, 4]}';
await supabaseApi.nastavTypyWebu('t', 9, [1, 4]);
over('s1b', odeslano.at(-1).url.endsWith('/rpc/nastav_typy_webu') && stejne(odeslano.at(-1).body, { p_token: 't', p_kontakt_id: 9, p_typy: [1, 4] }), 'nastav_typy_webu', JSON.stringify(odeslano.at(-1)));
await supabaseApi.webyNaMiruStav('t', 9);
over('s1c', odeslano.at(-1).url.endsWith('/rpc/weby_na_miru_stav') && stejne(odeslano.at(-1).body, { p_token: 't', p_kontakt_id: 9 }), 'weby_na_miru_stav');
odpoved = { status: 404, telo: '{"code":"PGRST202","message":"Could not find the function public.weby_na_miru_typy(p_token) in the schema cache"}' };
const bez119 = [await supabaseApi.webyNaMiruTypy('t').catch(String), await supabaseApi.webyNaMiruStav('t', 9).catch(String)];
over('s2a', stejne(bez119, [{ zapnuto: false, typy: [] }, { zapnuto: false }]), 'server bez 119 = vypnuto, ne chyba', JSON.stringify(bez119));
over('s2b', /migrace 119/.test(await chyba(() => supabaseApi.nastavTypyWebu('t', 9, []))), 'typy proti serveru bez 119: srozumitelná hláška');
odpoved = { status: 400, telo: '{"code":"P0001","message":"Vyber nejvýš dva typy webu."}' };
over('s2c', /nejvýš dva/.test(await chyba(() => supabaseApi.nastavTypyWebu('t', 9, [1, 2, 3]))) && (await chyba(() => supabaseApi.webyNaMiruTypy('t'))) !== '', 'jiná chyba se nespolkne');

if (chyby > 0) {
  console.log(`CHYB: ${chyby} z ${pocet} kontrol`);
  process.exit(1);
}
console.log(`ALL OK (${pocet} kontrol)`);
