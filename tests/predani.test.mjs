// Test chování: značka předaného klienta „původně X“ (migrace 106, Albert 5. 12. 2026: „Make sure that all of their clients
// essentially stay marked as they belong to the people whom expire, but the clients should then go essentially under the
// person who was above the person who expired … But make sure that there's still like the old mark of whose client it
// initially was“).
//
// Měří odznak PredaniZnacka a větu predaniText (vykreslené přes react-dom/server), demo mock jako server po migraci 106
// (značku nese řádek jen tomu, kdo to jméno vidí: Albert a super admin ano, Volající u cizího kontaktu ne) a zapojení
// v detailu klienta (řádek „naposledy volal/a“), v seznamu Kontakty (sloupec Volal/a) a v Moji klienti (u jména).
// Nikdy nesahá na živou DB. Spuštění:
//   node tests/predani.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/predani.test.mjs   (mutace v kopii)
// Výsledek: řádek „ALL OK (N kontrol)“, jinak řádky „FAIL <id>: <česky> (…)“ a kód 1.

import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.APP_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));

const uloziste = new Map();
globalThis.localStorage = {
  getItem: (k) => (uloziste.has(k) ? uloziste.get(k) : null),
  setItem: (k, v) => uloziste.set(k, String(v)),
  removeItem: (k) => uloziste.delete(k),
  get length() { return uloziste.size; },
  key: (i) => [...uloziste.keys()][i] ?? null,
};
globalThis.sessionStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
// mock čeká desítky ms na každé volání; test to zkrátí na nulu
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export { default as PredaniZnacka, predaniText, predaniNapoveda } from './src/components/PredaniZnacka.tsx';",
        "export { mockApi } from './src/api/mock.ts';",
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
  const dir = mkdtempSync(join(tmpdir(), 'predani-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { PredaniZnacka, predaniText, predaniNapoveda, mockApi, createElement, renderToStaticMarkup } = bundle;

let pocet = 0;
let chyby = 0;
function over(id, podminka, text, detail = '') {
  pocet += 1;
  if (!podminka) {
    chyby += 1;
    console.log(`FAIL ${id}: ${text}${detail ? ` (${detail})` : ''}`);
  }
}
async function blok(id, fn) {
  try {
    await fn();
  } catch (e) {
    over(id, false, 'blok testu spadl na nečekané chybě', String(e && e.stack));
  }
}
const cti = (soubor) => readFileSync(join(ROOT, soubor), 'utf8');
const bezKomentaru = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1').replace(/\{\s*\}/g, '');
const znacka = (k, compact = false) => renderToStaticMarkup(createElement(PredaniZnacka, { kontakt: k, compact }));
const KDY = '2026-12-05T11:00:00Z';

// A: odznak a věta
await blok('A', async () => {
  const h = znacka({ puvodni_volajici: 'Eda', predano_at: KDY });
  over('A1', h.includes('>původně Eda<') && h.includes('badge neutral predani-znacka') && !h.includes('compact'), 'odznak „původně Eda“ chybí', h);
  over('A2', h.includes('title="Dřív klient Volajícího Eda. Když přišel/a o přístup, převzal ho 5. 12. 2026 super admin nad ním."'),
    'nápověda odznaku neříká, čí klient byl a kdy ho převzal super admin', h);
  over('A3', znacka({ puvodni_volajici: 'Eda', predano_at: KDY }, true).includes('predani-znacka compact'), 'odznak v řádku seznamu není compact');
  for (const [id, k] of [['A4', { puvodni_volajici: null, predano_at: null }], ['A5', {}], ['A6', { puvodni_volajici: '  ', predano_at: KDY }]]) {
    over(id, znacka(k) === '' && predaniText(k) === null && predaniNapoveda(k) === null, 'nepředaný klient (nebo bez klíčů) má značku', JSON.stringify(k));
  }
  over('A7', predaniText({ puvodni_volajici: 'Eda', predano_at: KDY }) === 'původně Eda, předáno 5. 12. 2026', 'věta do detailu s dnem předání',
    predaniText({ puvodni_volajici: 'Eda', predano_at: KDY }));
  over('A8', predaniText({ puvodni_volajici: 'Eda', predano_at: null }) === 'původně Eda'
    && predaniNapoveda({ puvodni_volajici: 'Eda' }) === 'Dřív klient Volajícího Eda. Když přišel/a o přístup, převzal ho super admin nad ním.',
    'věta bez dne předání');
  over('A9', znacka({ puvodni_volajici: '<b>Eda</b>', predano_at: KDY }).includes('&lt;b&gt;Eda&lt;/b&gt;'), 'jméno ve značce není escapované');
});

// B: demo mock jako server po migraci 106 (app_kontakt_ven: značku vidí jen ten, kdo to jméno vidí)
await blok('B', async () => {
  const albert = (await mockApi.login('admin', 'admin')).token;
  const mikulas = (await mockApi.login('mikulas', 'mikulas')).token;
  const petra = (await mockApi.login('petra', 'volam')).token;
  const honza = (await mockApi.login('honza', 'volam')).token;
  const vse = (await mockApi.listKontakty(albert, { limit: 500 })).rows;
  const a98 = vse.find((r) => r.id === 98);
  over('B1', a98 && a98.last_caller === 'Mikuláš' && a98.puvodni_volajici === 'Honza' && typeof a98.predano_at === 'string',
    'Albert nevidí u předaného klienta 98 vedoucího Mikuláše a značku „původně Honza“', JSON.stringify(a98 && { l: a98.last_caller, p: a98.puvodni_volajici, d: a98.predano_at }));
  over('B2', vse.filter((r) => r.puvodni_volajici).length === 1, 'v demu je předaný jiný klient než 98', vse.filter((r) => r.puvodni_volajici).map((r) => r.id).join(','));
  const m98 = (await mockApi.myKontakty(mikulas, 500)).rows.find((r) => r.id === 98);
  over('B3', m98 && m98.puvodni_volajici === 'Honza' && m98.je_muj === true, 'Mikuláš (super admin nad Honzou) nevidí svého předaného klienta 98 se značkou',
    JSON.stringify(m98 && { p: m98.puvodni_volajici, m: m98.je_muj }));
  for (const [id, token, kdo] of [['B4', petra, 'Petra'], ['B5', honza, 'Honza']]) {
    const r = (await mockApi.listKontakty(token, { limit: 500 })).rows.find((x) => x.id === 98);
    // 98 Volajícímu nepatří (nevolal mu): cizí řádek jen s allowlistem, značka v něm není (jako server, allowlist 045)
    over(id, r && r.skryto === true && !('puvodni_volajici' in r) && !('predano_at' in r), `${kdo}: cizí řádek 98 nese značku předání`,
      JSON.stringify(r && { s: r.skryto, p: r.puvodni_volajici }));
  }
});

// C: zapojení v detailu, v seznamu Kontakty a v Moji klienti
await blok('C', async () => {
  const kd = bezKomentaru(cti('src/components/KontaktDrawer.tsx'));
  over('C1', /import \{ predaniNapoveda, predaniText \} from '\.\/PredaniZnacka';/.test(kd), 'detail klienta neimportuje větu předání');
  over('C2', /naposledy volal\/a: \{kontakt\.last_caller \|\| '—'\}\s*\{predaniText\(kontakt\) \? <> · <span className="predani-text" title=\{predaniNapoveda\(kontakt\) \?\? undefined\}>\{predaniText\(kontakt\)\}<\/span><\/> : null\}\s*\{' '\}· změněno/.test(kd),
    'detail klienta: za „naposledy volal/a“ chybí „původně X, předáno D“');
  const admin = bezKomentaru(cti('src/pages/AdminPage.tsx'));
  over('C3', /<td role="cell" data-label="volal\/a">\s*\{jenZaklad\(r\) \? <Skryto \/> : <>\{r\.last_caller \|\| '—'\} <PredaniZnacka kontakt=\{r\} compact \/><\/>\}\s*<\/td>/.test(admin),
    'seznam Kontakty: ve sloupci Volal/a chybí značka předání (u cizího kontaktu Skryto)');
  const moji = bezKomentaru(cti('src/pages/MojiPage.tsx'));
  over('C4', /<SegmentBadge kontakt=\{r\} compact \/> <button type="button" className="kompakt-jmeno">\{kontaktJmeno\(r\)\}<\/button>\{' '\}\s*<PredaniZnacka kontakt=\{r\} compact \/>\s*<\/td>/.test(moji),
    'Moji klienti: u jména chybí značka předání');
  for (const [id, s] of [['C5', admin], ['C6', moji]]) {
    over(id, /import PredaniZnacka from '\.\.\/components\/PredaniZnacka';/.test(s), 'stránka neimportuje PredaniZnacka');
  }
  const typy = cti('src/api/types.ts');
  over('C7', /last_caller: string \| null;\s*\/\*\*[\s\S]{0,900}?\*\/\s*puvodni_volajici\?: string \| null;\s*predano_at\?: string \| null;/.test(typy),
    'typ Kontakt nemá puvodni_volajici a predano_at hned za last_caller');
  const css = cti('src/styles.css');
  over('C8', /\.badge\.predani-znacka \{[^}]*max-width: 100%;[^}]*text-overflow: ellipsis;/.test(css) && /\.badge\.predani-znacka\.compact \{/.test(css)
    && !/\.badge\.predani-znacka[^{]*\{[^}]*white-space: normal/.test(css), 'styly značky předání chybí (jeden řádek, dlouhé jméno se třemi tečkami)');
  const mock = bezKomentaru(cti('src/api/mock.ts'));
  over('C9', /if \(c\.puvodni_volajici && maskedName\(u, c\.puvodni_volajici\) !== c\.puvodni_volajici\) \{\s*delete r\.puvodni_volajici;\s*delete r\.predano_at;\s*\}/.test(mock),
    'mock nemaskuje značku předání jako server (app_kontakt_ven 106)');
});

if (chyby) process.exit(1);
console.log(`ALL OK (${pocet} kontrol)`);
