// Test Pavlových reportů v appce (migrace 087, Pavel 25. 11. 2026, Albert 26. 11. 2026; spec
// docs/superpowers/specs/2026-11-28-pavel-reporty-design.md §3 a §4, zdroj pravdy db/migration_087_pavel_reporty.sql).
//
// Měří:
//  A)  mock jako server: Volající dostane u obou funkcí „Přehled vidí jen super admin.“ ještě před parametry, super admin obálku
//      Přehledu; kombinace: součet = řádky, filtr lidí jen jejich návrhy, zájem nikdy víc než návrhy, definice sloupců;
//      navázání: volby a jejich věty doslova jako 087, limit a kurzor jako prehled_radky, stránky bez překryvu v pořadí klíče
//      (skupina, termín, známka), celkem = součet počtů, volba skupiny počty nemění, k datu prázdný seznam s null,
//  S)  API proti serveru bez 087 (PGRST202, žádná síť: fetch je podvržený): věta BEZ_087_PREHLED, ne věta o migraci 073;
//      parametry doslova jako server (p_token, p_filtr, p_volby, p_kurzor, p_limit),
//  H)  čisté pomocníky bloku navázání (src/navazani.ts): skupiny v pořadí serveru s popisky, termín dnem nebo časem, kdo psal
//      naposled, úkoly do textu, přepínání čipů.
// Nikdy nesahá na živou DB. Spuštění: node tests/pavelreporty.test.mjs. Výsledek „ALL OK (N kontrol)“ nebo řádky „FAIL …“ a kód 1.

import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    write: false,
    logLevel: 'silent',
    define: { 'import.meta.env.BASE_URL': '"/"', 'process.env.NODE_ENV': '"production"' },
  });
  const dir = mkdtempSync(join(tmpdir(), 'pavel-reporty-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  try {
    return createRequire(import.meta.url)(f);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const SUPER = 'demo-4-test087';     // Mikuláš, super admin
const VOLAJICI = 'demo-2-test087';  // Petra, Volající (role admin)
const JEN_SUPER = 'Přehled vidí jen super admin.';
const den = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

let M = null;
try {
  M = await balicek(["export { mockApi } from './src/api/mock.ts';", "export * from './src/navazani.ts';", "export { supabaseApi, BEZ_087_PREHLED, BEZ_073_PREHLED } from './src/api/supabase.ts';"]);
} catch (e) {
  over('0', false, 'mock, src/navazani.ts nebo supabase.ts nejde sestavit', String(e.message).split('\n').slice(0, 3).join(' | '));
}

if (M) {
  const api = M.mockApi;
  // ---- A) mock jako server ----
  await blok('A1', async () => {
    await chyba('A1a', () => api.prehledKombinace(VOLAJICI, { nesmysl: 1 }), JEN_SUPER, 'Volající dostane u kombinací větu serveru ještě před filtrem');
    await chyba('A1b', () => api.prehledNavazani(VOLAJICI, { nesmysl: 1 }, { x: 1 }, 'kurzor', 0), JEN_SUPER, 'Volající dostane u navázání větu serveru ještě před parametry');
  });
  await blok('A2', async () => {
    const o = await api.prehledKombinace(SUPER, { od: den(Date.now() - 60 * 86400000) });
    over('A2a', o.api_verze === '1' && Array.isArray(o.data.radky) && o.meta.filtr?.atribuce === 'posledni_zajem', 'kombinace vrací obálku Přehledu s normalizovaným filtrem');
    const soucet = (k) => o.data.radky.reduce((a, r) => a + r[k], 0);
    over('A2b', o.data.radky.length > 0, 'demo má v posledních 60 dnech aspoň jeden návrh (jinak test nic neměří)');
    for (const k of ['navrhy', 'odpovedelo', 'zajem', 'bez_sablony']) over(`A2c-${k}`, soucet(k) === o.data.soucet[k], `součet ${k} = řádky`, `${soucet(k)} ≠ ${o.data.soucet[k]}`);
    over('A2d', o.data.radky.every((r) => r.zajem <= r.navrhy && r.odpovedelo + r.odpovedi_neznamo <= r.navrhy), 'zájem ani odpovědi nejsou víc než návrhy');
    over('A2e', typeof o.data.sloupce.zajem === 'string' && /za zájem se nepočítá/.test(o.data.sloupce.odpovedelo), 'definice sloupců: odpověď se za zájem nepočítá');
    over('A2f', o.data.radky.some((r) => r.sablona === null) && o.data.radky.some((r) => r.sablona !== null), 'demo ukazuje řádek se šablonou i „bez šablony“');
    const lide = [...new Set(o.data.radky.map((r) => r.osoba?.user_id).filter((x) => x))];
    if (lide.length > 0) {
      const p = await api.prehledKombinace(SUPER, { od: den(Date.now() - 60 * 86400000), lide: [lide[0]] });
      over('A2g', p.data.radky.length > 0 && p.data.radky.every((r) => r.osoba?.user_id === lide[0]), 'filtr lidí dá jen návrhy připsané vybranému člověku');
    }
    const k = await api.prehledKombinace(SUPER, { od: den(Date.now() - 60 * 86400000), k_datu: new Date(Date.now() - 3600000).toISOString().replace(/\.\d+Z$/, 'Z') });
    over('A2h', k.meta.varovani.some((w) => w.kod === 'K_DATU_MINULOST'), 'kombinace k datu nesou varování K_DATU_MINULOST');
  });
  await blok('A3', async () => {
    await chyba('A3a', () => api.prehledNavazani(SUPER, null, { x: 1 }), 'Neplatné volby: x', 'neznámá volba větou 087');
    await chyba('A3b', () => api.prehledNavazani(SUPER, null, { skupina: ['vse'] }), 'Neplatné volby: skupina', 'neplatná skupina větou 087');
    await chyba('A3c', () => api.prehledNavazani(SUPER, null, { znamka: 'A' }), 'Neplatné volby: znamka', 'známka jako text místo pole větou 087');
    await chyba('A3d', () => api.prehledNavazani(SUPER, null, null, null, 0), 'Neplatný limit: 0 (povoleno 1 až 200).', 'limit 0 větou prehled_radky');
    await chyba('A3e', () => api.prehledNavazani(SUPER, null, null, null, 201), 'Neplatný limit: 201 (povoleno 1 až 200).', 'limit 201 větou prehled_radky');
    await chyba('A3f', () => api.prehledNavazani(SUPER, null, null, 'nesmysl', 50), 'Neplatný kurzor.', 'nesmyslný kurzor větou prehled_radky');
  });
  await blok('A4', async () => {
    const cele = await api.prehledNavazani(SUPER, null, null, null, 200);
    const n = cele.data.celkem;
    over('A4a', typeof n === 'number' && n >= 3 && cele.data.radky.length === n, 'demo seznam navázání má aspoň 3 klienty a stránka 200 je celá', String(n));
    const pocty = cele.data.pocty;
    over('A4b', pocty && Object.values(pocty).reduce((a, b) => a + b, 0) === n, 'součet počtů po skupinách = celkem');
    const PORADI = ['k_navazani', 'overit', 'zakaznik', 'archiv', 'nenavazovat'];
    over('A4c', cele.data.radky.every((r, i, a) => i === 0 || PORADI.indexOf(a[i - 1].skupina) <= PORADI.indexOf(r.skupina)), 'řádky jsou seřazené podle skupiny v pořadí serveru');
    over('A4d', cele.data.radky.every((r) => !('phone' in r) && !('email' in r)), 'řádky nenesou telefon ani e-mail');
    // stránky po 2: bez překryvu, dohromady celý seznam ve stejném pořadí, poslední bez kurzoru
    const ids = [];
    let kurzor = null;
    for (let i = 0; i < 100; i += 1) {
      const s = await api.prehledNavazani(SUPER, null, null, kurzor, 2);
      ids.push(...s.data.radky.map((r) => r.kontakt_id));
      over(`A4e${i}`, s.data.celkem === n, 'každá stránka nese stejné celkem');
      kurzor = s.data.dalsi_kurzor;
      if (!kurzor) break;
    }
    over('A4f', JSON.stringify(ids) === JSON.stringify(cele.data.radky.map((r) => r.kontakt_id)), 'stránky po 2 dají celý seznam ve stejném pořadí bez překryvu');
    const s1 = await api.prehledNavazani(SUPER, null, null, null, 1);
    await chyba('A4g', () => api.prehledNavazani(SUPER, null, { skupina: ['overit'] }, s1.data.dalsi_kurzor, 1), 'Kurzor patří k jinému filtru nebo zdroji; načtěte řádky znovu od začátku.', 'kurzor jiných voleb větou prehled_radky');
    const sk = PORADI.find((g) => (pocty?.[g] ?? 0) > 0);
    const jen = await api.prehledNavazani(SUPER, null, { skupina: [sk] }, null, 200);
    over('A4h', jen.data.celkem === pocty[sk] && jen.data.radky.every((r) => r.skupina === sk) && JSON.stringify(jen.data.pocty) === JSON.stringify(pocty), 'volba skupiny dá jen tu skupinu a počty se nezmění');
    over('A4i', JSON.stringify(jen.data.volby) === JSON.stringify({ skupina: [sk], znamka: null }), 'odpověď nese normalizované volby');
    const bez = await api.prehledNavazani(SUPER, null, { znamka: ['bez'] }, null, 200);
    over('A4j', bez.data.radky.every((r) => r.znamka === null), 'volba známky bez dá jen klienty bez známky');
    const kd = await api.prehledNavazani(SUPER, { k_datu: new Date(Date.now() - 3600000).toISOString().replace(/\.\d+Z$/, 'Z'), od: den(Date.now() - 3600000) }, null, null, 50);
    over('A4k', kd.data.radky.length === 0 && kd.data.celkem === null && kd.data.pocty === null && kd.meta.varovani.some((w) => w.kod === 'K_DATU_MINULOST'), 'k datu prázdný seznam s celkem a počty null a varováním');
    over('A4l', cele.data.radky.every((r) => r.skupina !== 'overit' || r.duvody_overeni.length > 0), 'každý řádek „napřed ověřit“ nese aspoň jeden důvod');
  });

  // ---- S) API proti serveru bez 087 (podvržený fetch, žádná síť) ----
  await blok('S1', async () => {
    const volani = [];
    globalThis.fetch = async (url, init) => {
      volani.push({ url: String(url), body: JSON.parse(init.body) });
      return { ok: false, status: 404, json: async () => ({ code: 'PGRST202', message: 'Could not find the function' }) };
    };
    await chyba('S1a', () => M.supabaseApi.prehledKombinace('t', { od: '2026-11-01' }), M.BEZ_087_PREHLED, 'kombinace na serveru bez 087 ukážou větu o migraci 087');
    await chyba('S1b', () => M.supabaseApi.prehledNavazani('t', null, { skupina: ['overit'] }, 'k', 20), M.BEZ_087_PREHLED, 'navázání na serveru bez 087 ukáže větu o migraci 087');
    over('S1c', M.BEZ_087_PREHLED !== M.BEZ_073_PREHLED && /087/.test(M.BEZ_087_PREHLED), 'věta 087 není věta 073');
    over('S1d', volani[0]?.url.endsWith('/rest/v1/rpc/prehled_kombinace') && JSON.stringify(Object.keys(volani[0].body)) === '["p_token","p_filtr"]', 'kombinace volají rpc/prehled_kombinace s p_token a p_filtr', JSON.stringify(volani[0]));
    over('S1e', volani[1]?.url.endsWith('/rest/v1/rpc/prehled_navazani')
      && JSON.stringify(volani[1].body) === JSON.stringify({ p_token: 't', p_filtr: null, p_volby: { skupina: ['overit'] }, p_kurzor: 'k', p_limit: 20 }), 'navázání volá rpc/prehled_navazani s parametry doslova', JSON.stringify(volani[1]));
  });

  // ---- H) čisté pomocníky bloku navázání ----
  await blok('H1', async () => {
    over('H1a', JSON.stringify(M.SKUPINY_NAVAZANI.map((s) => s.klic)) === JSON.stringify(['k_navazani', 'overit', 'zakaznik', 'archiv', 'nenavazovat']), 'skupiny v pořadí serveru');
    over('H1b', M.SKUPINY_NAVAZANI.every((s) => typeof s.nazev === 'string' && s.nazev.length > 0), 'každá skupina má český popisek');
    over('H1c', M.terminText('2026-12-01') === '1. 12. 2026', 'termín jen dnem bez času', M.terminText('2026-12-01'));
    over('H1d', /\d/.test(M.terminText('2026-12-01T09:30:00+00:00')) && M.terminText('2026-12-01T09:30:00+00:00') !== '1. 12. 2026', 'termín s časem ukáže i čas', M.terminText('2026-12-01T09:30:00+00:00'));
    const r = { naposled: 'klient', posledni_klient_at: '2026-11-20T10:00:00Z', posledni_my_at: '2026-11-19T10:00:00Z' };
    over('H1e', /^Klient/.test(M.naposledText(r)), 'naposled psal klient', M.naposledText(r));
    over('H1f', M.naposledText({ naposled: null, posledni_klient_at: null, posledni_my_at: null }) === 'zatím nikdo', 'bez zpráv „zatím nikdo“');
    const ukoly = { naplanovany_hovor: { kdy: '2026-12-01T09:30:00Z', osoba: { display_name: 'Petra' }, poznamka: null }, oznaceni: { kategorie: 'navrh', lhuta_do: '2026-12-02', pokusy: 1, posledni_pokus_at: null }, ke_schvaleni: 2, automatizace_pracuje: true, otazka: false };
    const t = M.ukolyText(ukoly);
    over('H1g', t.length === 4 && t.some((x) => /Petra/.test(x)) && t.some((x) => /2 e-mail/.test(x)) && t.some((x) => /automatizace/i.test(x)), 'úkoly do textu: hovor, označení, e-maily ke schválení, automatizace', JSON.stringify(t));
    over('H1h', M.ukolyText({ naplanovany_hovor: null, oznaceni: null, ke_schvaleni: 0, automatizace_pracuje: false, otazka: false }).length === 0, 'bez úkolů prázdný seznam');
    over('H1i', JSON.stringify(M.prepniVolbu(null, 'overit')) === '["overit"]' && M.prepniVolbu(['overit'], 'overit') === null
      && JSON.stringify(M.prepniVolbu(['overit'], 'archiv')) === '["archiv"]', 'čip skupiny: jedna vybraná, druhé kliknutí zruší');
  });
}

if (chyby === 0) console.log(`ALL OK (${pocet} kontrol)`);
else {
  console.log(`${chyby} z ${pocet} kontrol neprošlo`);
  process.exit(1);
}
