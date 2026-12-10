// Test chování: soukromé poznámky lidí ke klientům (migrace 092, Albert 30. 11. 2026, Pavlova žádost: „there should be a separate
// note which the caller can write just for himself … the automation shouldn't bother with their note … So once they call once
// again, they have the notes for these clients.“ a „this extra note should be both for the callers and for the super admins …
// any super admin can read this note“).
//
// Měří čisté pomocníky (src/components/SoukromaPoznamka.tsx: oříznutí jako server, co je změna, co se uloží samo, řádek stavu),
// vykreslení načtené poznámky přes react-dom/server (Volající, super admin s poznámkami ostatních, Kryštof mimo rozsah, poznámka
// jen ke čtení), demo mock jako server (kdo čte a píše, karta se zámkem, Kryštof, oříznutí, strop, smazání, stejný text), co
// src/api/supabase.ts posílá serveru (fetch je podstrčený, server bez 092 = BEZ_092_POZNAMKY) a zapojení v detailu a na kartě
// hovoru (zdrojový text: plný detail ano, zúžený ne; karta uloží poznámku před výsledkem i před vrácením). Pravidla na serveru
// měří db/tests/test_092_poznamky_lidi.sql, klikání a ukládání v prohlížeči tests/demo-e2e.mjs (bloky PL). Nikdy nesahá na DB.
// Spuštění:
//   node tests/poznamkylidi.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/poznamkylidi.test.mjs   (mutace v kopii)
// Výsledek: řádek „ALL OK (N kontrol)“, jinak řádky „FAIL <id>: <česky> (…)“ a kód 1.

import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
let odpovedServeru = () => new Response('{"verze": 92, "kontakt_id": 9, "max": 4000, "smi_psat": true, "moje": null, "ostatni": null}',
  { status: 200, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') });
  return odpovedServeru(String(url));
};
globalThis.__volackaDemoTest = { volani: [], zpozdeni: () => 0 };

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export * as P from './src/components/SoukromaPoznamka.tsx';",
        "export { AuthProvider, LS_SESSION } from './src/auth.tsx';",
        "export { mockApi } from './src/api/mock.ts';",
        "export { supabaseApi, BEZ_092_POZNAMKY } from './src/api/supabase.ts';",
        "export { createElement } from 'react';",
        "export { renderToStaticMarkup } from 'react-dom/server';",
      ].join('\n'),
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    write: false,
    logLevel: 'silent',
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.PROD': 'false' },
  }).catch((e) => {
    console.log(`FAIL 0: appka nejde sestavit pro test (${String(e.message).split('\n').slice(0, 3).join(' | ')})`);
    process.exit(1);
  });
  const dir = mkdtempSync(join(tmpdir(), 'poznamkylidi-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { P, AuthProvider, LS_SESSION, mockApi, supabaseApi, BEZ_092_POZNAMKY, createElement, renderToStaticMarkup } = bundle;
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
async function chyba(fn) {
  try {
    await fn();
    return '';
  } catch (e) {
    return String(e && e.message);
  }
}
const cti = (soubor) => readFileSync(join(ROOT, soubor), 'utf8');
const VETA = 'Soukromou poznámku si napíšeš jen u svého klienta nebo u karty, kterou právě voláš.';

/* ---------- PL1: pomocníci (oříznutí jako server, změna, uložit samo, řádek stavu) ---------- */
{
  over('PL1a', P.poznamkaNormalizuj('  \n a\n b \t\n ') === 'a\n b' && P.poznamkaNormalizuj(null) === '' && P.POZNAMKA_LIDI_MAX === 4000,
    'oříznutí mezer a prázdných řádků na krajích jako server; strop 4 000');
  over('PL1b', !P.poznamkaZmenena(' text ', 'text') && P.poznamkaZmenena('text2', 'text') && P.poznamkaZmenena('', 'text') && !P.poznamkaZmenena(' ', ''),
    'změna se měří po oříznutí (mezery navíc nejsou změna)');
  over('PL1c', P.poznamkaUlozitSama('nový', '') && P.poznamkaUlozitSama('jiný', 'starý') && !P.poznamkaUlozitSama('', 'starý')
    && !P.poznamkaUlozitSama('  ', 'starý') && !P.poznamkaUlozitSama('starý ', 'starý'),
    'samo se uloží jen neprázdný změněný text; smazání jen tlačítkem');
  const iso = '2026-11-30T14:42:00.000Z';
  over('PL1d', P.poznamkaStavText({ uklada: true, draft: 'a', ulozeno: '', upravenoAt: null }) === 'Ukládám…'
    && P.poznamkaStavText({ uklada: false, draft: 'a', ulozeno: '', upravenoAt: null }) === P.POZNAMKA_LIDI_NEULOZENO
    && P.poznamkaStavText({ uklada: false, draft: '', ulozeno: 'a', upravenoAt: iso }) === P.POZNAMKA_LIDI_SMAZAT
    && /^uloženo 30\. 11\. 2026/.test(P.poznamkaStavText({ uklada: false, draft: 'a', ulozeno: 'a', upravenoAt: iso }))
    && P.poznamkaStavText({ uklada: false, draft: '', ulozeno: '', upravenoAt: null }) === '',
    'řádek stavu: ukládám, neuloženo, smazat tlačítkem, „uloženo <čas>“, nic',
    P.poznamkaStavText({ uklada: false, draft: 'a', ulozeno: 'a', upravenoAt: iso }));
  over('PL1e', P.POZNAMKA_LIDI_NADPIS === 'Moje poznámka (jen pro mě, automatizace ji nečte)' && P.POZNAMKA_LIDI_OSTATNI === 'Poznámky ostatních'
    && /automatizace ji nečte/i.test(P.POZNAMKA_LIDI_NAPOVEDA), 'nadpisy podle zadání (S50) a nápověda, že automatizace poznámku nečte');
}

/* ---------- PL2: vykreslení načtené poznámky (react-dom/server) ---------- */
{
  const kresli = (data, o = {}) => renderToStaticMarkup(createElement(P.PoznamkaLidiPohled, {
    data, draft: o.draft ?? data.moje?.text ?? '', ulozeno: o.ulozeno ?? data.moje?.text ?? '', uklada: !!o.uklada, chyba: o.chyba ?? '',
    naKarte: !!o.naKarte, jaSuper: !!o.jaSuper, idPole: 'pole-x',
  }));
  const moje = { text: 'Volat po 17. hodině', vytvoreno_at: '2026-11-29T10:00:00Z', upraveno_at: '2026-11-30T14:42:00Z' };
  const cizi = [{ autor_id: 2, autor: 'Petra', text: 'Rozhoduje manželka', vytvoreno_at: '2026-11-28T10:00:00Z', upraveno_at: '2026-11-30T09:00:00Z' },
    { autor_id: 4, autor: 'Mikuláš', text: 'Cena domluvená po telefonu', vytvoreno_at: '2026-11-27T10:00:00Z', upraveno_at: '2026-11-29T09:00:00Z' }];
  const vol = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje, ostatni: null });
  over('PL2a', vol.includes(P.POZNAMKA_LIDI_NADPIS) && /<textarea[^>]*id="pole-x"[^>]*maxLength="4000"/.test(vol) && vol.includes('Volat po 17. hodině')
    && /uloženo 30\. 11\. 2026/.test(vol) && !vol.includes(P.POZNAMKA_LIDI_OSTATNI) && vol.includes('<label for="pole-x">'),
    'Volající: nadpis se štítkem pole, pole se stropem, „uloženo <čas>“, žádné poznámky ostatních', vol.slice(0, 400));
  over('PL2b', /<button type="button" class="pill-btn sm go poznamka-lidi-ulozit" disabled="">Uložit<\/button>/.test(vol),
    'bez změny je Uložit vypnuté', (vol.match(/<button[^>]*>[^<]*<\/button>/) ?? [''])[0]);
  const sup = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje: null, ostatni: cizi }, { jaSuper: true });
  over('PL2c', sup.includes('Poznámky ostatních') && sup.includes('data-poznamky-ostatnich="2"') && sup.includes('<strong>Petra</strong>')
    && sup.includes('Rozhoduje manželka') && sup.includes('<strong>Mikuláš</strong>') && sup.indexOf('Petra') < sup.indexOf('Mikuláš')
    && (sup.match(/<textarea/g) ?? []).length === 1,
    'super admin: poznámky ostatních (jméno, čas, text) jen ke čtení, v pořadí od serveru; jediné pole je jeho vlastní', sup.slice(0, 300));
  const kry = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje: null, ostatni: null }, { jaSuper: true });
  const kryKarta = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje: null, ostatni: null }, { jaSuper: true, naKarte: true });
  over('PL2d', kry.includes(P.POZNAMKA_LIDI_CIZI_ROZSAH) && !kryKarta.includes(P.POZNAMKA_LIDI_CIZI_ROZSAH) && !vol.includes(P.POZNAMKA_LIDI_CIZI_ROZSAH),
    'super admin bez plného přístupu (Kryštof): v detailu věta, proč ostatní nevidí; na kartě ani Volajícímu ne');
  const ro = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: false, moje, ostatni: null });
  const nic = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: false, moje: null, ostatni: null });
  over('PL2e', ro.includes('poznamka-lidi-ro') && ro.includes('Volat po 17. hodině') && !ro.includes('<textarea') && nic === '',
    'vlastní poznámka jen ke čtení, když psát nesmí; bez poznámky a bez práva nic', nic);
  const zmena = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje, ostatni: null }, { draft: 'Volat po 18. hodině' });
  const smaz = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje, ostatni: null }, { draft: '  ' });
  over('PL2f', />Uložit<\/button>/.test(zmena) && !/disabled=""[^>]*>Uložit/.test(zmena) && zmena.includes(P.POZNAMKA_LIDI_NEULOZENO)
    && /class="pill-btn sm warn poznamka-lidi-ulozit">Smazat poznámku<\/button>/.test(smaz) && smaz.includes(P.POZNAMKA_LIDI_SMAZAT),
    'změna zapne Uložit a řekne „Neuloženo“; prázdné pole nabídne Smazat poznámku', zmena.slice(0, 200));
  const kar = kresli({ verze: 92, kontakt_id: 9, max: 4000, smi_psat: true, moje: null, ostatni: cizi }, { naKarte: true, jaSuper: true });
  over('PL2g', kar.includes('poznamka-lidi na-karte') && /rows="3"/.test(kar) && /rows="4"/.test(sup) && kar.includes('Poznámky ostatních'),
    'na kartě hovoru kratší pole a stejné poznámky ostatních pro super admina');
  localStorage.setItem(LS_SESSION, JSON.stringify({ token: 'demo-2-x', user_id: 2, display_name: 'Petra', role: 'admin' }));
  const nacita = renderToStaticMarkup(createElement(AuthProvider, null, createElement(P.default, { kontaktId: 9 })));
  over('PL2h', nacita.includes('data-poznamka-lidi="nacitam"') && nacita.includes('Načítám poznámku…') && nacita.includes(P.POZNAMKA_LIDI_NADPIS),
    'před odpovědí serveru nadpis a „Načítám poznámku…“', nacita.slice(0, 200));
  localStorage.removeItem(LS_SESSION);
}

/* ---------- PL3: demo mock jako server: autor ---------- */
const A = 'demo-1-test', PE = 'demo-2-test', HO = 'demo-3-test', MI = 'demo-4-test', EV = 'demo-5-test';
{
  const j0 = await mockApi.poznamkyLidi(PE, 93);
  over('PL3a', j0.verze === 92 && j0.kontakt_id === 93 && j0.max === 4000 && j0.smi_psat === true && j0.moje === null && j0.ostatni === null,
    'Petra u svého klienta: prázdný stav jako server', JSON.stringify(j0));
  const j1 = await mockApi.poznamkyLidiUloz(PE, 93, '  \n Volat po 17. hodině \n\n');
  over('PL3b', j1.moje?.text === 'Volat po 17. hodině' && j1.ostatni === null && (await mockApi.poznamkyLidi(PE, 93)).moje?.text === 'Volat po 17. hodině',
    'uložení ořízne kraje a autor ji přečte', JSON.stringify(j1));
  const cas = j1.moje.upraveno_at;
  const puvodniNow = Date.now;
  Date.now = () => puvodniNow() + 60000;
  const j2 = await mockApi.poznamkyLidiUloz(PE, 93, 'Volat po 17. hodině ');
  const j3 = await mockApi.poznamkyLidiUloz(PE, 93, 'Volat po 18. hodině');
  Date.now = puvodniNow;
  over('PL3c', j2.moje.upraveno_at === cas && j3.moje.text === 'Volat po 18. hodině' && j3.moje.vytvoreno_at === j1.moje.vytvoreno_at,
    'stejný text čas nezmění, jiný ho změní (vznik zůstane)', JSON.stringify({ cas, j2: j2.moje.upraveno_at, j3: j3.moje }));
  over('PL3d', (await chyba(() => mockApi.poznamkyLidiUloz(PE, 93, 'x'.repeat(4001)))) === 'Soukromá poznámka může mít nejvýš 4 000 znaků.'
    && (await mockApi.poznamkyLidi(PE, 93)).moje.text === 'Volat po 18. hodině' && (await mockApi.poznamkyLidiUloz(PE, 93, 'y'.repeat(4000))).moje.text.length === 4000,
    'strop 4 000 znaků (4 001 odmítnuto, uložená zůstane; 4 000 projde)');
  const sm = await mockApi.poznamkyLidiUloz(PE, 93, ' \n\t ');
  over('PL3e', sm.moje === null && (await mockApi.poznamkyLidi(PE, 93)).moje === null && (await mockApi.poznamkyLidiUloz(PE, 93, '')).smi_psat === true,
    'prázdný text poznámku smaže; smazání neexistující nevadí', JSON.stringify(sm));
  await mockApi.poznamkyLidiUloz(PE, 93, 'Petra: rozhoduje manželka');
}

/* ---------- PL4: demo mock: jiný Volající, společný klient, karta se zámkem ---------- */
{
  const e = await mockApi.poznamkyLidi(EV, 93);
  over('PL4a', e.smi_psat === false && e.moje === null && e.ostatni === null && !JSON.stringify(e).includes('manželka'),
    'Eva u Petřina klienta: nic, psát nesmí', JSON.stringify(e));
  const ch1 = await chyba(() => mockApi.poznamkyLidiUloz(EV, 93, 'podvrh'));
  const ch2 = await chyba(() => mockApi.poznamkyLidiUloz(EV, 99999, 'podvrh'));
  const nx = await mockApi.poznamkyLidi(EV, 99999);
  over('PL4b', ch1 === VETA && ch2 === VETA && JSON.stringify({ ...nx, kontakt_id: 0 }) === JSON.stringify({ ...e, kontakt_id: 0 })
    && (await mockApi.poznamkyLidi(PE, 93)).moje.text === 'Petra: rozhoduje manželka',
    'cizí i neexistující kontakt stejnou větou a stejnou odpovědí; Petřina poznámka zůstala', `${ch1} | ${ch2}`);
  // kontakt 2 volala Petra i Honza: každý jen svou
  await mockApi.poznamkyLidiUloz(PE, 2, 'P2 Petra');
  await mockApi.poznamkyLidiUloz(HO, 2, 'P2 Honza');
  const p2 = await mockApi.poznamkyLidi(PE, 2);
  const h2 = await mockApi.poznamkyLidi(HO, 2);
  over('PL4c', p2.moje.text === 'P2 Petra' && p2.ostatni === null && h2.moje.text === 'P2 Honza' && h2.ostatni === null
    && !JSON.stringify(p2).includes('Honza') && !JSON.stringify(h2).includes('P2 Petra'),
    'společný klient: každý Volající jen svou poznámku', JSON.stringify({ p2, h2 }));
  // karta, kterou Eva volá (next_contact ji zamkne): psát smí; kolega bez vztahu ke kartě ne; po vypršení zámku jen vlastní
  // existující. Mock dává karty z fronty v různém pořadí a některou kdysi volal kolega (ten si u svého klienta psát smí): vezme
  // se karta, ke které má Petra nebo Honza vztah žádný
  let karta = null;
  let kolega = null;
  for (let i = 0; i < 8 && !kolega; i += 1) {
    if (karta) await mockApi.returnContact(EV, karta.id);
    karta = await mockApi.nextContact(EV, 'chata');
    if (!karta) break;
    for (const t of [PE, HO]) if (!kolega && (await mockApi.poznamkyLidi(t, karta.id)).smi_psat === false) kolega = t;
  }
  over('PL4d0', !!karta && karta.lock_by === 5 && !!kolega, 'Eva dostala kartu se zámkem, ke které kolega vztah nemá', JSON.stringify(karta?.id));
  if (karta && kolega) {
    const k1 = await mockApi.poznamkyLidiUloz(EV, karta.id, 'Na kartě');
    const kh = await chyba(() => mockApi.poznamkyLidiUloz(kolega, karta.id, 'cizí karta'));
    over('PL4d', k1.moje?.text === 'Na kartě' && k1.smi_psat === true && kh === VETA,
      'Volající píše na kartě, kterou volá (zámek); kolega bez vztahu ke kartě ne', `${JSON.stringify(k1.moje)} | ${kh}`);
    const puvodniNow = Date.now;
    Date.now = () => puvodniNow() + 3 * 3600000;
    const k2 = await mockApi.poznamkyLidiUloz(EV, karta.id, 'Na kartě později');
    const k3 = await mockApi.poznamkyLidiUloz(EV, karta.id, '');
    const k4 = await chyba(() => mockApi.poznamkyLidiUloz(EV, karta.id, 'znovu'));
    Date.now = puvodniNow;
    over('PL4e', k2.moje?.text === 'Na kartě později' && k3.moje === null && k3.smi_psat === false && k4 === VETA,
      'po vypršení zámku vlastní poznámku upraví i smaže, novou nenapíše', JSON.stringify({ k2: k2.moje, k3, k4 }));
    await mockApi.returnContact(EV, karta.id);
  }
}

/* ---------- PL5: demo mock: super admini a Kryštof ---------- */
{
  const a = await mockApi.poznamkyLidi(A, 93);
  over('PL5a', a.smi_psat && a.moje === null && Array.isArray(a.ostatni) && a.ostatni.length === 1 && a.ostatni[0].autor === 'Petra'
    && a.ostatni[0].autor_id === 2 && a.ostatni[0].text === 'Petra: rozhoduje manželka' && typeof a.ostatni[0].upraveno_at === 'string',
    'Albert čte Petřinu poznámku (autor, text, čas)', JSON.stringify(a));
  const puvodniNow = Date.now;
  Date.now = () => puvodniNow() + 120000;
  await mockApi.poznamkyLidiUloz(A, 93, 'Albert: nabídnout hosting');
  Date.now = puvodniNow;
  const m = await mockApi.poznamkyLidi(MI, 93);
  over('PL5b', m.ostatni.length === 2 && m.ostatni[0].autor === 'Albert' && m.ostatni[1].autor === 'Petra',
    'Mikuláš čte poznámky Volající i super admina, nejnovější první', JSON.stringify(m.ostatni));
  const a2 = await mockApi.poznamkyLidi(A, 93);
  const p = await mockApi.poznamkyLidi(PE, 93);
  over('PL5c', a2.moje.text === 'Albert: nabídnout hosting' && a2.ostatni.length === 1 && a2.ostatni[0].autor === 'Petra'
    && p.ostatni === null && !JSON.stringify(p).includes('hosting'),
    'super admin má svou jako svou, ne mezi ostatními; Volající poznámku super admina nevidí', JSON.stringify({ a2, p }));
  over('PL5d', (await chyba(() => mockApi.poznamkyLidi(A, 99999))) === 'Kontakt id=99999 neexistuje.'
    && (await chyba(() => mockApi.poznamkyLidiUloz(A, 99999, 'x'))) === 'Kontakt id=99999 neexistuje.'
    && (await mockApi.poznamkyLidiUloz(MI, 22, 'Mikuláš u Honzova')).moje.text === 'Mikuláš u Honzova',
    'super admin u neexistujícího kontaktu věta o neexistenci; píše i u klienta, kterého nevede');
  // Kryštof: super admin bez plného přístupu (089); test si ho zakládá jako ostatní testy (přihlašovací jméno krystof)
  await mockApi.createUser(A, 'krystof', 'krystof1', 'Kryštof', 'super_admin');
  const kr = (await mockApi.login('krystof', 'krystof1')).token;
  const k1 = await mockApi.poznamkyLidi(kr, 93);
  const k2 = await mockApi.poznamkyLidiUloz(kr, 93, 'Kryštof si poznamenal');
  over('PL5e', k1.ostatni === null && k1.smi_psat === true && k2.moje.text === 'Kryštof si poznamenal' && k2.ostatni === null
    && (await mockApi.poznamkyLidi(A, 93)).ostatni.some((x) => x.autor === 'Kryštof'),
    'Kryštof mimo svůj rozsah ostatní nevidí, vlastní píše; Albert jeho poznámku čte', JSON.stringify({ k1, k2 }));
  await mockApi.createUser(kr, 'matej092', 'matej092x', 'Matěj 092', 'admin');
  const mt = (await mockApi.login('matej092', 'matej092x')).token;
  hacek.nastavVolajiciho(96, 'Matěj 092');
  await mockApi.poznamkyLidiUloz(mt, 96, 'Matěj u svého');
  const k3 = await mockApi.poznamkyLidi(kr, 96);
  over('PL5f', Array.isArray(k3.ostatni) && k3.ostatni.some((x) => x.text === 'Matěj u svého'), 'Kryštof čte poznámku svého Volajícího u jeho klienta', JSON.stringify(k3));
  over('PL5g', /Neplatná nebo vypršelá relace/.test(await chyba(() => mockApi.poznamkyLidi('demo-99-x', 93))), 'bez platného sezení nic');
  const st = hacek.stav().poznamkyLidi;
  over('PL5h', Array.isArray(st) && st.some((x) => x.kontakt_id === 93 && x.user_id === 2 && x.text === 'Petra: rozhoduje manželka'),
    'háček stav() ukáže uložené poznámky (e2e bloky PL)', JSON.stringify(st?.slice(0, 2)));
}

/* ---------- PL6: co supabase.ts posílá serveru ---------- */
{
  odeslano.length = 0;
  const r = await supabaseApi.poznamkyLidi('tok', 9);
  const u = await supabaseApi.poznamkyLidiUloz('tok', 9, '  text  ');
  over('PL6a', r.verze === 92 && u.verze === 92 && odeslano.length === 2 && odeslano[0].url.endsWith('/rest/v1/rpc/poznamky_lidi_cti')
    && JSON.stringify(odeslano[0].body) === '{"p_token":"tok","p_kontakt_id":9}' && odeslano[1].url.endsWith('/rest/v1/rpc/poznamky_lidi_uloz')
    && JSON.stringify(odeslano[1].body) === '{"p_token":"tok","p_kontakt_id":9,"p_text":"  text  "}',
    'parametry RPC doslova (text jde, jak je; ořízne server)', JSON.stringify(odeslano));
  odpovedServeru = () => new Response('{"code": "PGRST202", "message": "Could not find the function"}', { status: 404, headers: { 'Content-Type': 'application/json' } });
  over('PL6b', (await chyba(() => supabaseApi.poznamkyLidi('tok', 9))) === BEZ_092_POZNAMKY && (await chyba(() => supabaseApi.poznamkyLidiUloz('tok', 9, 'x'))) === BEZ_092_POZNAMKY
    && /migraci 092/.test(BEZ_092_POZNAMKY), 'server bez migrace 092: věta, že detail i volání jedou dál');
  odpovedServeru = () => new Response(`{"code": "P0001", "message": "${VETA}"}`, { status: 400, headers: { 'Content-Type': 'application/json' } });
  over('PL6c', (await chyba(() => supabaseApi.poznamkyLidiUloz('tok', 9, 'x'))) === VETA, 'věta serveru projde doslova');
}

/* ---------- PL7: zapojení v detailu a na kartě hovoru (zdrojový text) ---------- */
{
  const d = cti('src/components/KontaktDrawer.tsx');
  const zaklad = d.slice(d.indexOf('if (jenZaklad(kontakt)) {'), d.indexOf('<div className="drawer">'));
  const plny = d.slice(d.indexOf('<div className="drawer">'));
  over('PL7a', zaklad.length > 500 && !/SoukromaPoznamka/.test(zaklad) && (plny.match(/<SoukromaPoznamka key=\{kontakt\.id\} kontaktId=\{kontakt\.id\} \/>/g) ?? []).length === 1,
    'detail: soukromá poznámka jednou v plném detailu (s key podle klienta), v zúženém detailu cizího kontaktu ne (045)');
  over('PL7b', plny.indexOf('<SoukromaPoznamka') > plny.indexOf("{busy ? 'Ukládám…' : 'Uložit změny'}") && plny.indexOf('<SoukromaPoznamka') < plny.indexOf('<KontaktThreads'),
    'detail: poznámka pod tlačítkem Uložit změny (vlastní Uložit), nad Vzkazy agentovi');
  const c = cti('src/pages/CallPage.tsx');
  const karta = c.slice(c.indexOf('<div className={`card call-card'));
  over('PL7c', (karta.match(/<SoukromaPoznamka key=\{kontakt\.id\} ref=\{poznamkaRef\} kontaktId=\{kontakt\.id\} naKarte \/>/g) ?? []).length === 1
    && karta.indexOf('<SoukromaPoznamka') < karta.indexOf('<div className="outcome-row">') && karta.indexOf('<SoukromaPoznamka') > karta.indexOf('note-history'),
    'karta hovoru: poznámka jednou, pod poznámkami klienta a nad tlačítky výsledku, s ref a key podle karty');
  const telo = (jm) => {
    const i = c.indexOf(`const ${jm} = async`);
    return i < 0 ? '' : c.slice(i, c.indexOf('\n  };\n', i));
  };
  const res = telo('resolve'), ph = telo('prepnoutHned'), pnh = telo('prepnoutNaHovor');
  over('PL7d', res.indexOf('await ulozitPoznamku()') > 0 && res.indexOf('await ulozitPoznamku()') < res.indexOf('resolveCall(')
    && ph.indexOf('await ulozitPoznamku()') > 0 && ph.indexOf('await ulozitPoznamku()') < ph.indexOf('returnContact(')
    && pnh.indexOf('ulozitPoznamku()') > 0 && pnh.indexOf('ulozitPoznamku()') < pnh.indexOf('returnContact('),
    'karta uloží rozepsanou poznámku dřív, než výsledek nebo vrácení kartu uvolní (zámek)', `${res.length} ${ph.length} ${pnh.length}`);
  over('PL7e', /if \(chybaPoznamky\) \{\s*audio\.play\('error'\);\s*if \(!vOkne\) setError\(chybaPoznamky\);\s*return chybaPoznamky;\s*\}/.test(res)
    && /if \(chybaPoznamky\) \{\s*setBusy\(false\);\s*setError\(chybaPoznamky\);/.test(ph),
    'neuložená poznámka zastaví výsledek i vrácení a ukáže chybu (poznámka se neztratí potichu)');
  const s = cti('src/components/SoukromaPoznamka.tsx');
  over('PL7f', /onBlur=\{\(\) => \{\s*if \(poznamkaUlozitSama\(draftRef\.current, ulozenoRef\.current\)\) void ulozText\(draftRef\.current\);/.test(s)
    && /zije\.current = false;\s*const t = draftRef\.current;\s*if \(poznamkaUlozitSama\(t, ulozenoRef\.current\)\) void ulozTextRef\.current\(t\);/.test(s),
    'pole: samo se uloží po odchodu z pole a při zavření (jen neprázdný změněný text)');
  // poznámky nikam jinam: jen api a komponenta je znají (žádný export, CSV, Přehled, seznam)
  const kde = [];
  const prohledej = (adr) => {
    for (const f of readFileSyncDir(adr)) {
      const t = readFileSync(f, 'utf8');
      if (/poznamkyLidi|poznamky_lidi/.test(t)) kde.push(f.slice(ROOT.length + 1));
    }
  };
  prohledej(join(ROOT, 'src'));
  over('PL7g', JSON.stringify(kde.sort()) === JSON.stringify(['src/api/mock.ts', 'src/api/supabase.ts', 'src/api/types.ts', 'src/components/SoukromaPoznamka.tsx']),
    'soukromé poznámky zná jen api a komponenta (žádné CSV, Přehled ani seznam)', kde.join(', '));
  over('PL7h', cti('package.json').includes('node tests/poznamkylidi.test.mjs'), 'test je v npm test');
}

function readFileSyncDir(adr) {
  const { readdirSync, statSync } = createRequire(import.meta.url)('node:fs');
  const out = [];
  for (const j of readdirSync(adr)) {
    const p = join(adr, j);
    if (statSync(p).isDirectory()) out.push(...readFileSyncDir(p));
    else if (/\.(ts|tsx)$/.test(j)) out.push(p);
  }
  return out;
}

if (chyby === 0) console.log(`ALL OK (${pocet} kontrol)`);
process.exit(chyby === 0 ? 0 : 1);
