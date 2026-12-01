// Test chování: hodnocení webu architekta A až F na kartě hovoru, v detailu a v seznamech (migrace 100, Albert 1. 12. 2026:
// „go through all the architects which have websites … rate them … make sure you add it to the app, and so we can know what
// grade each architect gets. And the callers can see it. Essentially, the grades should work the same way as they work for
// the trades“).
//
// Měří panel „jejich web“ u architekta (vykreslený přes react-dom/server: odkaz, odznak s písmenem a slovem, věta o stavu,
// nejvýš dvě věty o nedostatcích, den kontroly, nápověda „architektovi řekni konkrétní nedostatek“), písmeno v seznamech
// (HodnoceniVSeznamu: architekt a nika ano, chata nikdy), demo mock (ukázkoví architekti nesou šest klíčů hodnocení webu
// i u Volajícího, který jim nevolal, jako server po migraci 100) a zapojení na kartě hovoru, v detailu a v seznamu
// Kontakty. Firmy oborů beze změny (nápověda „firmě“, panel na kartě oboru). Nikdy nesahá na živou DB. Spuštění:
//   node tests/webarchitektu.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/webarchitektu.test.mjs   (mutace v kopii)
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
        "export { default as JejichWeb, HodnoceniVSeznamu, komuNedostatek } from './src/components/JejichWeb.tsx';",
        "export * as W from './src/webFirmy.ts';",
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
  const dir = mkdtempSync(join(tmpdir(), 'webarchitektu-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { JejichWeb, HodnoceniVSeznamu, komuNedostatek, W, mockApi, createElement, renderToStaticMarkup } = bundle;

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
const panel = (k, naKarte = false) => renderToStaticMarkup(createElement(JejichWeb, { kontakt: k, naKarte }));
const pismeno = (k) => renderToStaticMarkup(createElement(HodnoceniVSeznamu, { kontakt: k }));
const SEST = ['web_hodnoceni', 'web_stav', 'web_priorita', 'web_hodnoceno_do', 'web_duvod', 'web_socialni'];
const arch = (p) => ({
  id: 9001, segment: 'architekt', web: 'https://atelier-ukazka.example.cz', web_hodnoceni: 'C', web_stav: 'potvrzeny',
  web_priorita: 4, web_hodnoceno_do: '2026-12-01', web_duvod: 'Web působí zastarale. Text na webu je špatně čitelný.', web_socialni: null, ...p,
});

// A: panel „jejich web“ u architekta
await blok('A', async () => {
  const h = panel(arch(), true);
  over('A1', h.includes('href="https://atelier-ukazka.example.cz/"') && h.includes('>https://atelier-ukazka.example.cz<'), 'panel architekta nemá odkaz na jeho web', h);
  over('A2', h.includes('C · průměrný') && h.includes('hodnoceni-webu neutral'), 'panel architekta nemá odznak „C · průměrný“', h);
  over('A3', h.includes('Má průměrný web.'), 'panel architekta nemá větu o stavu webu podle písmene', h);
  over('A4', h.includes('<li>Web působí zastarale.</li>') && h.includes('<li>Text na webu je špatně čitelný.</li>'), 'panel architekta nemá věty o nedostatcích', h);
  over('A5', h.includes('hodnoceno k 1. 12. 2026'), 'panel architekta nemá den kontroly', h);
  over('A6', h.includes('architektovi řekni konkrétní nedostatek') && !h.includes('firmě řekni'), 'nápověda odznaku architekta mluví o firmě', h);
  over('A7', h.includes('jejich-web na-karte'), 'panel na kartě hovoru nemá třídu na-karte', h);
  const b = panel(arch({ web_hodnoceni: 'A', web_stav: 'potvrzeny', web_priorita: 5, web_duvod: null }));
  over('A8', b.includes('A · dobrý') && b.includes('Má dobrý web.') && !b.includes('<li>'), 'architekt s A: odznak, věta, bez nedostatků', b);
  const n = panel(arch({ web_hodnoceni: null, web_stav: 'nenacten', web_priorita: 3, web_duvod: null }));
  over('A9', n.includes('Web se při kontrole nepodařilo otevřít, ověř si ho.') && !n.includes('hodnoceni-webu'), 'architekt s webem, který se neotevřel: věta bez odznaku', n);
  const r = panel(arch({ web_hodnoceni: null, web_stav: 'roboti', web_priorita: 6, web_duvod: null }));
  over('A10', r.includes('Web má, ale nešel ohodnotit.'), 'architekt s webem, který nešel ohodnotit (roboti)', r);
  const j = panel(arch({ web_hodnoceni: null, web_stav: 'jiny_web', web_priorita: 1, web_duvod: null }));
  over('A11', j.includes('Adresa webu dnes vede na cizí stránku.') && j.includes('nemá vlastní web'), 'architekt, jehož adresa vede na cizí web: věta a odznak', j);
  const bez = panel(arch({ web_hodnoceni: null, web_stav: null, web_priorita: null, web_hodnoceno_do: null, web_duvod: null }));
  over('A12', bez.includes('Web má, hodnocení chybí.') && !bez.includes('hodnoceno k'), 'architekt s webem bez hodnocení (není v tabulce)', bez);
  // firma oboru beze změny: nápověda „firmě“
  const o = panel({ ...arch(), segment: 'autoservis' });
  over('A13', o.includes('firmě řekni konkrétní nedostatek') && !o.includes('architektovi'), 'firma oboru: nápověda změněná', o);
  over('A14', komuNedostatek('architekt') === 'architektovi' && komuNedostatek('elektro') === 'firmě' && komuNedostatek(null) === 'firmě',
    'komu se čte nedostatek');
});

// B: písmeno v seznamech
await blok('B', async () => {
  over('B1', pismeno(arch()).includes('>C<'), 'architekt s hodnocením nemá písmeno v seznamu', pismeno(arch()));
  over('B2', pismeno({ ...arch(), segment: 'autoservis', web_hodnoceni: 'D' }).includes('>D<'), 'firma oboru přišla o písmeno v seznamu');
  over('B3', pismeno({ ...arch(), segment: 'chata' }) === '', 'chata dostala písmeno hodnocení webu');
  over('B4', pismeno(arch({ web_hodnoceni: null })) === '' && pismeno(arch({ web_hodnoceni: 'G' })) === '', 'architekt bez platného písmene má odznak');
  over('B5', pismeno({ ...arch(), segment: null }) === '', 'kontakt bez segmentu dostal písmeno');
});

// C: demo mock jako server po migraci 100
await blok('C', async () => {
  const petra = (await mockApi.login('petra', 'volam')).token;
  const albert = (await mockApi.login('admin', 'admin')).token;
  const vse = await mockApi.listKontakty(petra, { limit: 200, segment: 'architekt' });
  const ar = vse.rows.filter((r) => r.segment === 'architekt');
  over('C1', ar.length >= 4 && ar.every((r) => SEST.every((k) => k in r)), 'ukázkoví architekti u Volající nenesou šest klíčů hodnocení webu',
    ar.map((r) => `${r.id}:${SEST.filter((k) => !(k in r)).join(',')}`).join(' | '));
  const r300 = ar.find((r) => r.id === 300);
  over('C2', r300 && r300.je_muj === false && r300.skryto === true && r300.web_hodnoceni === 'C' && !('status' in r300),
    'cizí architekt 300: hodnocení webu ano, stav ne (allowlist)', JSON.stringify(r300));
  const a = await mockApi.listKontakty(albert, { limit: 200, segment: 'architekt' });
  const a303 = a.rows.find((r) => r.id === 303);
  over('C3', a303 && a303.web_hodnoceni === 'A' && a303.web_stav === 'potvrzeny' && a303.web_priorita === 5 && 'status' in a303,
    'Albert vidí architekta 303 s hodnocením i stavem', JSON.stringify(a303 && { h: a303.web_hodnoceni, s: a303.web_stav }));
  const a302 = a.rows.find((r) => r.id === 302);
  over('C4', a302 && a302.web_stav === 'nenacten' && a302.web_hodnoceni === null, 'architekt 302: web se neotevřel, bez písmene');
  const a301 = a.rows.find((r) => r.id === 301);
  over('C5', a301 && SEST.every((k) => a301[k] === null), 'architekt 301 bez webu: klíče hodnocení null');
  const chaty = (await mockApi.listKontakty(albert, { limit: 200, segment: 'chata' })).rows;
  over('C6', chaty.length > 0 && chaty.every((r) => !SEST.some((k) => k in r)), 'řádek chaty nese klíče hodnocení webu (server je chatě nikdy nedá)');
});

// D: zapojení na kartě hovoru, v detailu a v seznamu Kontakty
await blok('D', async () => {
  const call = bezKomentaru(cti('src/pages/CallPage.tsx'));
  const archVetev = call.slice(call.indexOf(') : architekt ? ('), call.indexOf(') : architekt ? (') + 1500);
  over('D1', /<div className="call-row jejich-web-radek">\s*<span className="k">web<\/span>\s*\{hasWeb \? \(\s*<JejichWeb kontakt=\{kontakt\} naKarte \/>\s*\) : \(\s*<span className="badge yellow">web nenalezen v registru<\/span>/.test(archVetev),
    'karta hovoru architekta: řádek web nemá panel „jejich web“ (bez webu odznak „web nenalezen v registru“)');
  over('D2', (call.match(/<JejichWeb kontakt=\{kontakt\} naKarte \/>/g) ?? []).length === 2, 'panel „jejich web“ není na kartě oboru i architekta (dvakrát)');
  const kd = bezKomentaru(cti('src/components/KontaktDrawer.tsx'));
  const au = kd.slice(kd.indexOf('function ArchitektUdaje('), kd.indexOf('function OborUdaje('));
  over('D3', (au.match(/<WebArchitekta kontakt=\{kontakt\} \/>/g) ?? []).length === 2, 'detail architekta: panel webu chybí ve větvi pro Volající nebo pro admina');
  over('D4', /function WebArchitekta\(\{ kontakt \}: \{ kontakt: Kontakt \}\) \{\s*if \(!\(kontakt\.web \?\? ''\)\.trim\(\)\) return null;[\s\S]{0,200}<JejichWeb kontakt=\{kontakt\} \/>/.test(au),
    'detail architekta: panel webu jen s webem, tentýž JejichWeb');
  over('D5', (kd.match(/\{kontakt\.web && rodinaOf\(segmentOf\(kontakt\)\) === 'chata' && \(/g) ?? []).length === 2 && !/rodinaOf\(segmentOf\(kontakt\)\) !== 'obor' && \(/.test(kd),
    'detail: řádek s holým odkazem nahoře jen u chaty (architekt má odkaz v panelu, obor v údajích firmy)');
  const admin = cti('src/pages/AdminPage.tsx');
  over('D6', /<HodnoceniVSeznamu kontakt=\{r\} \/>/.test(admin), 'seznam Kontakty: písmeno hodnocení webu chybí');
  const css = cti('src/styles.css');
  over('D7', /\.call-card\.seg-architekt \.call-row\.jejich-web-radek/.test(css) && /\.arch-udaje \.jejich-web/.test(css), 'styly panelu u architekta chybí');
  // návrh oborů 6.8: slovo pro školní hodnocení appka u webu nepoužívá (ani v nových řádcích)
  for (const [f, z] of [['src/components/JejichWeb.tsx', cti('src/components/JejichWeb.tsx')], ['WebArchitekta', au], ['karta architekta', archVetev]]) {
    over('D8', !/(?<!po)známk/i.test(bezKomentaru(z)), `${f}: slovo „známka“ u hodnocení webu`);
  }
});

if (chyby) process.exit(1);
console.log(`ALL OK (${pocet} kontrol)`);
