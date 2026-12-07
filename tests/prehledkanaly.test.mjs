// Test kanálů po návrhu v appce (migrace 096, Albert 30. 11. 2026, otázka 10: odmítnutí při dovolání je odpověď a „… how many people
// answered with email and how many people we had to call, and how many people refused us via email and how many people refused us via
// call. And how many people approved us via email, and how many people approved us via call?“; zdroj pravdy
// db/migration_096_prehled_kanaly.sql v repu webdomov, app_prehled_navrhy, app_prehled_po_navrhu a app_prehled_trychtyr; ⚠ od migrace
// 102, Albert 1. 12. 2026 ~22:10: odmítnutí s neznámým kanálem se počítá jako odmítnutí telefonem, db/migration_102_odmitnuti_telefon.sql).
//
// Měří (vlastní kohorta: čtrnáct klientů s prvním návrhem 60 dní před pevným dneškem testu, kdy demo jiný návrh nemá):
//  K1  prehled_trychtyr: po_navrhu.kanaly = tři řádky (Odpověděli, Odmítli, Přijali) s pravidly a buňkami; Odpověděli a od migrace
//      102 i Odmítli bez buňky Kanál nezjištěn (má ji jen Přijali); součet buněk = řádek; Odpověděli = krok Odpověděl,
//  K2  pravidla: odmítnutí při dovolání je odpověď telefonem; ⚠ od 1. 12. 2026 večer i „Mluvili jsme“ a „Nic z toho výše“ (Albert:
//      „that means that the client picked up“), ne odmítnutí ani přijetí, poznámka se nečte; „Nedovolal/a jsem se“ a dovolání před
//      návrhem ne; rozhoduje první odpověď; odmítnutí telefonem má přednost; e-mail až po zápisu odmítnutí a ruční odmítnutí bez
//      e-mailu = ⚠ od migrace 102 telefonem (dřív nezjištěno); „Chce web“
//      = přijetí telefonem, prodej po e-mailu = e-mailem, prodej bez e-mailu = nezjištěno,
//  K3  řádky prokliku každé buňky a řádku = přesně její klienti (celkem = číslo); neplatné výběry „Neplatný filtr: vyber.kanal“
//      (od migrace 102 i Odmítli s kanálem nezjisteno),
//  K4  k datu: Odpověděli nedostupné s větou 073, před začátkem historie i Odmítli a Přijali nedostupné, bez čísel a prokliků,
//  K5  Volající prehled_trychtyr nedostane („Přehled vidí jen super admin.“),
//  K6  tabulka kanálů (KanalyPoNavrhu.tsx): sloupce, řádky, čísla jako tlačítka s názvem, pomlčka u odpovědi bez kanálu (od 102
//      i u Odmítli, s vlastním vysvětlením), pravidla
//      pod tabulkou; záložka Komunikace ji ukáže jen s kanaly (server bez 096 je nepošle).
// Pevné hodiny (tests/hodiny.mjs): výsledek nezávisí na dnešním datu. Nikdy nesahá na síť ani živou DB.
// Spuštění: node tests/prehledkanaly.test.mjs (APP_ROOT=/cesta/ke/kopii pro mutace). Výsledek „ALL OK (N kontrol)“ nebo „FAIL …“ a kód 1.

import './hodiny.mjs';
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
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);
globalThis.__volackaDemoTest = {};

let pocet = 0;
let chyby = 0;
function over(id, podminka, text, detail = '') {
  pocet += 1;
  if (!podminka) {
    chyby += 1;
    console.log(`FAIL ${id}: ${text}${detail ? ` (${detail})` : ''}`);
  }
}
async function chyba(id, fn, veta, text) {
  try {
    await fn();
    over(id, false, text, 'prošlo, mělo selhat');
  } catch (e) {
    over(id, e?.message === veta, text, `hláška: ${e?.message}`);
  }
}
async function blok(id, fn) {
  try {
    await fn();
  } catch (e) {
    over(id, false, 'blok testu spadl na nečekané chybě', String(e && e.stack).split('\n').slice(0, 4).join(' | '));
  }
}
async function balicek(radky) {
  const out = await build({
    stdin: { contents: radky.join('\n'), resolveDir: ROOT, loader: 'tsx' },
    bundle: true, format: 'cjs', platform: 'node', jsx: 'automatic', write: false, logLevel: 'silent',
    define: { 'import.meta.env.BASE_URL': '"/"', 'process.env.NODE_ENV': '"production"' },
  });
  const dir = mkdtempSync(join(tmpdir(), 'prehled-kanaly-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  try {
    return createRequire(import.meta.url)(f);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const stejne = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const denPraha = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const DEN = 86400000;

let UI = null;
try {
  UI = await balicek([
    "export { default as TabulkaKanalu, nazevBunky, SLOUPCE_KANALU } from './src/pages/prehled/KanalyPoNavrhu.tsx';",
    "export { renderToStaticMarkup } from 'react-dom/server';",
    "export { createElement } from 'react';",
  ]);
} catch (e) {
  over('K6a', false, 'tabulka kanálů (KanalyPoNavrhu.tsx) nejde sestavit', String(e.message).split('\n').slice(0, 2).join(' | '));
}
// mock jako poslední balíček: háček __volackaDemoTest patří k instanci API.mockApi
let API = null;
try {
  API = await balicek(["export * from './src/api/mock.ts';"]);
} catch (e) {
  over('M0', false, 'mock nejde sestavit', String(e.message).split('\n')[0]);
}
const hacek = globalThis.__volackaDemoTest;
const T = 'demo-1-x';
const VOL = 'demo-2-x';

// ---- kohorta testu: první návrh 60 dní před dneškem v 10:00 UTC, klienti jako kopie ukázkového klienta 90 ----
const NAVRH = Date.now() - 60 * DEN;
const iso = (dnu) => new Date(NAVRH + dnu * DEN).toISOString();
const OD = denPraha(NAVRH);
const F = { od: OD, do: OD };
const K = {};
let zakladni = false;
if (API && typeof hacek?.prehledDemo === 'function') {
  const D = hacek.prehledDemo();
  zakladni = !D.kontakty.some((c) => c.first_proposal_at && denPraha(c.first_proposal_at) === OD);
  const vzor = D.kontakty.find((c) => c.id === 90);
  let id = 96000;
  const novy = (stitek, zmeny) => {
    const c = { ...vzor, id: ++id, name: `Test kanálů ${stitek}`, first_proposal_at: iso(0), last_client_reply_at: null, status: 'navrh_odeslan',
      status_changed_at: iso(-1), hvezda_at: null, ...zmeny };
    D.kontakty.push(c);
    K[stitek] = c.id;
    return c.id;
  };
  let zid = 96000;
  const mail = (kid, dnu) => D.zpravy.push({ id: ++zid, kontakt_id: kid, smer: 'prichozi', druh: 'clovek', prijato_at: iso(dnu), vazba: 'vlakno', vlakno_id: `test${zid}` });
  const dov = (kid, vysledek, dnu) => D.dovolani.push({ kontakt_id: kid, vysledek, at: iso(dnu) });
  let did = 96000;
  const duvod = (kid, zdroj, dnu) => D.duvody.push({ id: ++did, kontakt_id: kid, faze: 'nahled', duvod: 'ma_web', text: null, zdroj, zapsal: 'test', at: iso(dnu) });
  mail(novy('KM', {}), 1);
  dov(novy('KT', {}), 'chce_web', 2);
  dov(novy('KNE', { status: 'odmitnuto', status_changed_at: iso(1) }), 'nechce', 1);
  const kmt = novy('KMT', { status: 'odmitnuto', status_changed_at: iso(3) });
  mail(kmt, 1);
  dov(kmt, 'nechce', 3);
  mail(novy('KPM', { status: 'schvaleno', status_changed_at: iso(3) }), 1);
  novy('KPX', { status: 'schvaleno', status_changed_at: iso(3) });
  const kop = novy('KOP', { status: 'odmitnuto', status_changed_at: iso(5) });
  duvod(kop, 'worker', 1);
  mail(kop, 3);
  const kom = novy('KOM', { status: 'odmitnuto', status_changed_at: iso(2) });
  mail(kom, 1);
  duvod(kom, 'worker', 2);
  dov(novy('KML', {}), 'mluvili', 1);
  // ⚠ od migrace 102 (Albert 1. 12. 2026 ~22:10): ruční odmítnutí bez e-mailu (stav Odmítnuto, žádný hovor ani e-mail) = telefonem
  novy('KOR', { status: 'odmitnuto', status_changed_at: iso(2) });
  // ⚠ od 1. 12. 2026 večer (Albert: „Mluvili jsme“ a „Nic z toho výše“ = klient to zvedl): Nic z toho výše dřív než e-mail = telefon,
  // po e-mailu = e-mail (rozhoduje první odpověď); Nedovolal/a jsem se ani Mluvili jsme před návrhem odpověď nejsou
  const kjn = novy('KJN', {});
  dov(kjn, 'jine', 1);
  mail(kjn, 2);
  const kje = novy('KJE', {});
  mail(kje, 1);
  dov(kje, 'jine', 2);
  dov(novy('KND', {}), 'nedovolano', 1);
  dov(novy('KMP', {}), 'mluvili', -1);
}
// očekávání: odpovedel / odmitl / prijal kanál (null = ne); ⚠ od migrace 102 KOP (e-mail až po zápisu odmítnutí) a KOR (ruční
// odmítnutí bez e-mailu) odmítli telefonem (dřív nezjištěno)
const OCEK = {
  KM: ['email', null, null], KT: ['telefon', null, 'telefon'], KNE: ['telefon', 'telefon', null], KMT: ['email', 'telefon', null],
  KPM: ['email', null, 'email'], KPX: [null, null, 'nezjisteno'], KOP: ['email', 'telefon', null], KOM: ['email', 'email', null], KOR: [null, 'telefon', null],
  KML: ['telefon', null, null], KJN: ['telefon', null, null], KJE: ['email', null, null], KND: [null, null, null], KMP: [null, null, null],
};
const RADKY = ['odpovedel', 'odmitl', 'prijal'];
const ocekKlienti = (krok, kanal) => Object.entries(OCEK).filter(([, v]) => { const x = v[RADKY.indexOf(krok)]; return x !== null && (kanal === null || x === kanal); })
  .map(([s]) => K[s]).sort((a, b) => a - b);

let kanaly = null;
await blok('K1', async () => {
  if (!API) return;
  over('K0', zakladni && Object.keys(K).length === 14, 'kohorta testu: v den 60 dní zpět demo jiný návrh nemá (jinak by test počítal cizí klienty)', OD);
  const o = await API.mockApi.prehledTrychtyr(T, F);
  const p = o.data.po_navrhu;
  kanaly = p.kanaly;
  over('K1a', p.kohorta.n === 14 && !!kanaly && stejne(kanaly.radky.map((r) => [r.klic, r.nazev]), [['odpovedel', 'Odpověděli'], ['odmitl', 'Odmítli'], ['prijal', 'Přijali']]),
    'po_navrhu.kanaly: kohorta 14, řádky Odpověděli, Odmítli, Přijali v tomhle pořadí', JSON.stringify({ n: p.kohorta.n, radky: kanaly?.radky.map((r) => r.klic) }));
  if (!kanaly) return;
  over('K1b', kanaly.popis === API.KANALY_POPIS && kanaly.radky.every((r, i) => r.pravidlo === API.RADKY_KANALU[i].pravidlo && r.pravidlo.length > 40),
    'popis a pravidla řádků jsou věty serveru (konstanty mocku, kontrola 332 je srovná s migrací 096)');
  over('K1c', stejne(kanaly.radky.map((r) => r.kanaly.map((b) => b.kanal)), [['email', 'telefon'], ['email', 'telefon'], ['email', 'telefon', 'nezjisteno']]),
    'buňky: Odpověděli e-mailem a telefonem (odpověď má kanál vždy), Odmítli od migrace 102 taky (bez e-mailu = telefonem), Přijali i Kanál nezjištěn');
  over('K1d', kanaly.radky.every((r) => r.n === r.kanaly.reduce((s, b) => s + b.n, 0)),
    'součet buněk = řádek (každý klient v řádku jednou)', JSON.stringify(kanaly.radky.map((r) => [r.klic, r.n, r.kanaly.map((b) => b.n)])));
  const odp = p.kroky.find((k) => k.klic === 'odpovedel');
  over('K1e', odp && odp.n === kanaly.radky[0].n, 'Odpověděli (kanály) = krok Odpověděl trychtýře', `${odp?.n} / ${kanaly.radky[0].n}`);
  over('K1f', kanaly.radky[0].kvalita === odp?.kvalita && kanaly.radky[0].duvod === odp?.duvod && kanaly.radky.slice(1).every((r) => r.kvalita === 'dostupne')
    && kanaly.radky.every((r) => r.proklik?.filtr?.vyber?.krok === r.klic && r.kanaly.every((b) => b.proklik?.filtr?.vyber?.kanal === b.kanal && b.proklik.filtr.vyber.krok === r.klic)),
    'Odpověděli s kvalitou a důvodem kroku Odpověděl, Odmítli a Přijali dostupné; prokliky po_navrhu s krokem řádku a kanálem buňky',
    JSON.stringify(kanaly.radky.map((r) => [r.klic, r.kvalita, r.duvod])));
  // K2: čísla a pravidla
  const cisla = Object.fromEntries(kanaly.radky.map((r) => [r.klic, [r.n, ...r.kanaly.map((b) => b.n)]]));
  // ⚠ od 1. 12. 2026 večer: odpověděli i KML (Mluvili jsme) a KJN (Nic z toho výše dřív než e-mail) telefonem, KJE e-mailem;
  // ⚠ od migrace 102: odmítli telefonem i KOP a KOR (bez e-mailu napsaného do zápisu odmítnutí)
  over('K2a', stejne(cisla, { odpovedel: [10, 6, 4], odmitl: [5, 1, 4], prijal: [3, 1, 1, 1] }),
    'kanály kohorty: odpovědělo 10 (e-mail 6, telefon 4), odmítli 5 (e-mail 1, telefon 4 s KOP a KOR), přijali 3 (1, 1, 1)', JSON.stringify(cisla));
});

await blok('K3', async () => {
  if (!API || !kanaly) return;
  for (const r of kanaly.radky) {
    for (const b of [{ kanal: null, n: r.n, proklik: r.proklik }, ...r.kanaly]) {
      const o = await API.mockApi.prehledRadky(T, 'kontakty', b.proklik.filtr, null, 200);
      const ids = o.data.radky.map((x) => x.kontakt_id).sort((a, c) => a - c);
      over(`K3a-${r.klic}-${b.kanal ?? 'celkem'}`, o.data.celkem === b.n && stejne(ids, ocekKlienti(r.klic, b.kanal)),
        `řádky prokliku ${r.klic} / ${b.kanal ?? 'celkem'} = klienti buňky (celkem = číslo)`, `${o.data.celkem} vs ${b.n}: ${ids.join(',')}`);
    }
  }
  // KNE: odmítnutí při dovolání je odpověď telefonem; ⚠ od 1. 12. 2026 večer i KML (Mluvili jsme) a KJN (Nic z toho výše), ne KND
  // (Nedovolal/a jsem se), KMP (Mluvili jsme před návrhem) ani KJE (Nic z toho výše až po e-mailu: první odpověď e-mailem)
  const odpTel = await API.mockApi.prehledRadky(T, 'kontakty', { ...F, vyber: { metrika: 'po_navrhu', krok: 'odpovedel', kanal: 'telefon' } }, null, 200);
  const tel = new Set(odpTel.data.radky.map((x) => x.kontakt_id));
  over('K2b', tel.has(K.KNE) && tel.has(K.KML) && tel.has(K.KJN) && !tel.has(K.KND) && !tel.has(K.KMP) && !tel.has(K.KJE),
    'odpověď telefonem: Nechce web, Mluvili jsme a Nic z toho výše (klient to zvedl); Nedovolal/a jsem se, dovolání před návrhem a pozdější hovor po e-mailu ne',
    [...tel].join(','));
  // Mluvili jsme a Nic z toho výše nejsou odmítnutí ani přijetí
  const odm = await API.mockApi.prehledRadky(T, 'kontakty', { ...F, vyber: { metrika: 'po_navrhu', krok: 'odmitl' } }, null, 200);
  const pri = await API.mockApi.prehledRadky(T, 'kontakty', { ...F, vyber: { metrika: 'po_navrhu', krok: 'prijal' } }, null, 200);
  over('K2c', ![K.KML, K.KJN, K.KJE].some((k) => odm.data.radky.some((x) => x.kontakt_id === k) || pri.data.radky.some((x) => x.kontakt_id === k)),
    '„Mluvili jsme“ a „Nic z toho výše“ nejsou odmítnutí ani přijetí');
  for (const [vyber, popis] of [
    [{ metrika: 'po_navrhu', kanal: 'email' }, 'kanál bez kroku'],
    [{ metrika: 'po_navrhu', krok: 'nabidka', kanal: 'email' }, 'kanál u kroku bez kanálů'],
    [{ metrika: 'po_navrhu', krok: 'odpovedel', kanal: 'nezjisteno' }, 'odpověď bez kanálu'],
    [{ metrika: 'po_navrhu', krok: 'odmitl', kanal: 'nezjisteno' }, 'odmítnutí bez kanálu (od migrace 102)'],
    [{ metrika: 'po_navrhu', krok: 'odmitl', kanal: 'posta' }, 'neznámý kanál'],
    [{ metrika: 'navrhy', kanal: 'email' }, 'kanál u jiné metriky'],
  ]) {
    await chyba(`K3b ${popis}`, () => API.mockApi.prehledRadky(T, 'kontakty', { ...F, vyber }), 'Neplatný filtr: vyber.kanal', `výběr: ${popis} → „Neplatný filtr: vyber.kanal“`);
  }
});

await blok('K4', async () => {
  if (!API) return;
  const d = hacek.prehledDemo();
  // k datu po začátku historie: Odpověděli nedostupné (poslední odpověď klienta se nezaznamenává), Odmítli a Přijali dostupné
  const k1 = new Date(Math.max(Date.parse(d.historieOd) + 3600000, Date.now() - 3600000)).toISOString();
  const o1 = await API.mockApi.prehledTrychtyr(T, { od: OD, do: denPraha(k1), k_datu: k1 });
  const r1 = o1.data.po_navrhu.kanaly?.radky ?? [];
  over('K4a', r1[0]?.kvalita === 'nedostupne' && r1[0]?.n === null && r1[0]?.proklik === null
    && r1[0]?.duvod === 'Poslední odpověď klienta se nezaznamenává; odpovědi po návrhu jsou jen pro dnešek.' && r1.slice(1).every((r) => r.kvalita === 'dostupne'),
    'k datu: Odpověděli nedostupné s větou 073, Odmítli a Přijali dostupné', JSON.stringify(r1.map((r) => [r.klic, r.kvalita])));
  // k datu před začátkem historie: všechny řádky nedostupné, bez čísel a prokliků
  const k0 = new Date(Date.parse(d.historieOd) - 3600000).toISOString();
  const o0 = await API.mockApi.prehledTrychtyr(T, { od: OD, do: denPraha(k0), k_datu: k0 });
  const r0 = o0.data.po_navrhu.kanaly?.radky ?? [];
  over('K4b', r0.length === 3 && r0.every((r) => r.kvalita === 'nedostupne' && r.n === null && r.proklik === null && !!r.duvod && r.kanaly.every((b) => b.n === null && b.proklik === null))
    && r0[1].duvod.startsWith('Historie změn stavů a cen začíná'),
    'k datu před začátkem historie: všechny řádky nedostupné s důvodem, bez čísel a prokliků', JSON.stringify(r0.map((r) => [r.klic, r.kvalita, r.duvod])));
});

await blok('K5', async () => {
  if (!API) return;
  await chyba('K5a', () => API.mockApi.prehledTrychtyr(VOL, F), 'Přehled vidí jen super admin.', 'Volající prehled_trychtyr nedostane');
  await chyba('K5b', () => API.mockApi.prehledRadky(VOL, 'kontakty', { ...F, vyber: { metrika: 'po_navrhu', krok: 'odmitl', kanal: 'telefon' } }),
    'Přehled vidí jen super admin.', 'Volající řádky kanálů nedostane');
});

await blok('K6', async () => {
  if (!UI || !kanaly) return;
  const otevreno = [];
  const html = UI.renderToStaticMarkup(UI.createElement(UI.TabulkaKanalu, { kanaly, onProklik: (p, nazev) => otevreno.push(nazev) }));
  over('K6b', html.includes('data-tabulka="kanaly"') && stejne([...html.matchAll(/<tr data-radek="([a-z]+)"/g)].map((m) => m[1]), ['email', 'telefon', 'nezjisteno', 'celkem'])
    && ['Kanál', 'Odpověděli', 'Odmítli', 'Přijali', 'E-mailem', 'Telefonem', 'Kanál nezjištěn', 'Celkem'].every((s) => html.includes(`>${s}</th>`)) && html.includes('<tfoot>'),
    'tabulka kanálů: sloupce Kanál, Odpověděli, Odmítli, Přijali; řádky E-mailem, Telefonem, Kanál nezjištěn a v patičce Celkem', html.slice(0, 300));
  over('K6c', html.includes('aria-label="Zobrazit řádky: Odmítli telefonem"') && html.includes('aria-label="Zobrazit řádky: Přijali, kanál nezjištěn"')
    && html.includes('aria-label="Zobrazit řádky: Odpověděli celkem"'),
    'čísla s řádky jsou tlačítka „Zobrazit řádky: Odmítli telefonem“, „… kanál nezjištěn“ a „… celkem“');
  const nezRadek = (html.match(/<tr data-radek="nezjisteno"[\s\S]*?<\/tr>/) ?? [''])[0];
  over('K6d', /data-krok="odpovedel"><span class="prehled-cislo"[^>]*>—<\/span>/.test(nezRadek), 'Odpověděli bez buňky Kanál nezjištěn: pomlčka, ne nula');
  // ⚠ od migrace 102: Odmítli bez buňky Kanál nezjištěn, pomlčka s vysvětlením, že odmítnutí bez e-mailu je telefonem
  over('K6h', /data-krok="odmitl"><span class="prehled-cislo" title="Odmítnutí bez e-mailu se počítá jako telefonem">—<\/span>/.test(nezRadek)
    && /data-krok="prijal"><button/.test(nezRadek) && !html.includes('aria-label="Zobrazit řádky: Odmítli, kanál nezjištěn"'),
    'Odmítli bez buňky Kanál nezjištěn: pomlčka s vysvětlením (bez e-mailu = telefonem), Přijali v tom řádku číslo', nezRadek.slice(0, 400));
  over('K6e', kanaly.radky.every((r) => html.includes(r.pravidlo.replace(/„/g, '„'))) && html.includes('class="prehled-kanaly-pravidla"'),
    'pravidla řádků pod tabulkou (věty serveru)');
  over('K6f', UI.nazevBunky({ nazev: 'Odmítli' }, 'email') === 'Odmítli e-mailem' && UI.nazevBunky({ nazev: 'Přijali' }, null) === 'Přijali celkem',
    'název čísla do nadpisu řádků');
  const zk = readFileSync(join(ROOT, 'src/pages/prehled/ZalozkaKomunikace.tsx'), 'utf8');
  over('K6g', zk.includes('{p.kanaly ? <TabulkaKanalu kanaly={p.kanaly} onProklik={otevri} /> : null}'),
    'záložka Komunikace ukáže tabulku kanálů jen s kanaly (server bez 096 je nepošle)');
});

console.log(chyby === 0 ? `ALL OK (${pocet} kontrol)` : `CHYB: ${chyby} z ${pocet}`);
process.exit(chyby === 0 ? 0 : 1);
