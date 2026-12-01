// Test chování: fronta volání podle hodnocení webu ve vrstvách 90/10 a blok „Úspěšnost podle hodnocení webu“ ve Statistikách
// (migrace 101, Albert 1. 12. 2026: „every one in ten calls … should be either B or C … so we can get some statistics even on
// the B and C grades“, „as long as we have any architects to call, the callers still keep getting them“ a „make sure that we
// get proper statistics on all the grades, and even with no website“).
//
// Měří DEMO mock jako zrcadlo serveru (db/migration_101_fronta_podle_webu.sql, test db/tests/test_101_fronta_podle_webu.sql):
// pravdivostní tabulka pořadí vrstev (poradiVrstev = fronta_poradi_vrstev), vrstva kontaktu (vrstvaWebu = fronta_vrstva_webu),
// klíč pořadí (klicFronty = výraz ORDER BY průchodů 1 a 2; s vypnutým přepínačem přesně vrstvaFronty 054 a poradiFronty R7),
// pořadí karty (poradiKarty = fronta_poradi_karty, přepínač výchozí zapnuto s podílem 0,1, poměr hodů 90/10), skutečné karty
// nextContact podle hodu (hlavní vrstva 1, boční B a C, vyčerpaná vrstva 1 = další v pořadí bez zastavení), statistiky jen
// super adminovi (mock i supabase.ts: RPC statistiky_hodnoceni_webu, bez 101 hláška BEZ_101_HODNOCENI) a zapojení bloku na
// stránce Statistiky jen pro super admina (vzhled telefonu jako tabulka zájmu: data-label u každého čísla). Nikdy nesahá na
// živou DB. Spuštění:
//   node tests/hodnocenifronta.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/hodnocenifronta.test.mjs   (mutace v kopii, kontroly 350 a 351)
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
globalThis.sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
// mock čeká desítky ms na každé volání; test to zkrátí na nulu
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);
// supabase.ts: žádný požadavek po síti, jen záznam, co by appka poslala; odpověď podle proměnné odpoved
const odeslano = [];
let odpoved = { status: 200, body: '{"kategorie":[],"segmenty":[]}' };
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') });
  return new Response(odpoved.body, { status: odpoved.status, headers: { 'Content-Type': 'application/json' } });
};

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export { mockApi, vrstvaWebu, poradiVrstev, poradiKarty, klicFronty, nastavFrontuPodleWebuDemo, vrstvaFronty, poradiFronty, zapniDemoObory } from './src/api/mock.ts';",
        "export { supabaseApi, BEZ_101_HODNOCENI } from './src/api/supabase.ts';",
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
  const dir = mkdtempSync(join(tmpdir(), 'hodnocenifronta-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { mockApi: api, vrstvaWebu, poradiVrstev, poradiKarty, klicFronty, nastavFrontuPodleWebuDemo, vrstvaFronty, poradiFronty,
  zapniDemoObory, supabaseApi, BEZ_101_HODNOCENI } = bundle;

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
const sl = (s) => JSON.stringify(s);

const petra = (await api.login('petra', 'volam')).token;   // Volající pod Albertem (id 2)
const honza = (await api.login('honza', 'volam')).token;   // Volající pod Mikulášem (id 3)
const albert = (await api.login('admin', 'admin')).token;  // majitel, super admin (id 1)
const mikulas = (await api.login('mikulas', 'mikulas')).token; // super admin (id 4)

/* ---------------- A) pořadí vrstev a vrstva kontaktu = server ---------------- */
await blok('A', async () => {
  // stejná tabulka jako test 101 (101b)
  const tab = [[true, true, false, [1, 2, 3]], [true, false, false, [1, 2, 3]], [true, true, true, [2, 1, 3]], [true, false, true, [2, 1, 3]],
    [false, true, false, [2, 3, 1]], [false, true, true, [3, 2, 1]], [false, false, false, [3, 2, 1]], [false, false, true, [3, 2, 1]]];
  const spatne = tab.filter(([a, b, c, o]) => sl(poradiVrstev(a, b, c)) !== sl(o));
  over('A1', spatne.length === 0, 'poradiVrstev = fronta_poradi_vrstev (vrstva 1 → [1,2,3] nebo boční [2,1,3], pak vrstva 2 → [2,3,1] nebo [3,2,1], pak [3,2,1])', sl(spatne));
  const W = 'https://a.example.cz';
  const vr = [
    ['architekt', { web: null, ma_web: 'nemá web' }, 1], ['architekt', { web: W, ma_web: 'má web', web_stav: 'zaparkovany' }, 1],
    ['architekt', { web: W, web_stav: 'jiny_web' }, 1], ['architekt', { web: W, web_stav: 'nenacten', web_priorita: 3 }, 1],
    ['architekt', { web: W, web_hodnoceni: 'D' }, 1], ['architekt', { web: W, web_hodnoceni: 'E' }, 1], ['architekt', { web: W, web_hodnoceni: 'F' }, 1],
    ['architekt', { web: W, web_hodnoceni: 'A', web_priorita: 5 }, 3], ['architekt', { web: W, web_hodnoceni: 'B' }, 2], ['architekt', { web: W, web_hodnoceni: 'C' }, 2],
    ['architekt', { web: W }, 2], ['architekt', { web: W, web_stav: 'roboti' }, 2], ['architekt', { ma_web: 'má web' }, 2],
    ['autoservis', { web_priorita: 1 }, 1], ['autoservis', { web_priorita: 2, web_hodnoceni: 'E' }, 1], ['autoservis', { web_priorita: 3 }, 1],
    ['autoservis', { web_hodnoceni: 'D' }, 1], ['autoservis', { web_priorita: 4, web_hodnoceni: 'C' }, 2], ['autoservis', { web_priorita: 5, web_hodnoceni: 'B' }, 2],
    ['autoservis', { web_priorita: 6 }, 2], ['autoservis', {}, 2], ['stavby', { web_priorita: 5, web_hodnoceni: 'A' }, 3],
    ['chata', { web: null }, 0], ['chata', { web_hodnoceni: 'F' }, 0],
  ];
  const spatneV = vr.filter(([s, c, o]) => vrstvaWebu(s, c) !== o);
  over('A2', spatneV.length === 0, 'vrstvaWebu = fronta_vrstva_webu (architekt bez webu, zaparkovaný, jiný web, nenačtený, D až F = 1, A = 3, jinak 2; nika priorita 1 až 3 nebo D až F = 1, A = 3, jinak 2; chata 0)', sl(spatneV));
});

/* ---------------- B) klíč pořadí = ORDER BY průchodů 1 a 2 ---------------- */
await blok('B', async () => {
  // s vypnutým přepínačem (poradi null) přesně pořadí před 101
  const p = [];
  for (const web of [null, 'https://w.example.cz']) for (const n of [0, 1, 2, 3]) {
    const c = { web, ma_web: null };
    if (klicFronty('architekt', c, null, n) !== vrstvaFronty('architekt', web, null, n)) p.push(`architekt ${web} ${n}`);
    if (klicFronty('chata', c, null, n) !== 0) p.push(`chata ${n}`);
  }
  for (const pr of [null, 1, 2, 3, 4, 5, 6]) for (const h of [null, 'A', 'B', 'C', 'D', 'E', 'F']) for (const n of [0, 2]) {
    const c = { web_priorita: pr, web_hodnoceni: h };
    if (klicFronty('autoservis', c, null, n) !== poradiFronty('autoservis', pr, h, n)) p.push(`autoservis ${pr} ${h} ${n}`);
  }
  over('B1', p.length === 0, 'vypnutý přepínač: klíč = vrstvaFronty 054 u architekta, poradiFronty R7 u niky, 0 u chaty', p.slice(0, 5).join(', '));
  // se zapnutým: 2 × pozice vrstvy v pořadí + 1 za dvě a víc nedovolání (stejné klíče jako test 101, 101f1)
  const firmy = [[{ web_priorita: 1 }, 0], [{ web_priorita: 2, web_hodnoceni: 'D' }, 2], [{ web_priorita: 4, web_hodnoceni: 'C' }, 0],
    [{ web_priorita: 5, web_hodnoceni: 'B' }, 0], [{ web_priorita: 5, web_hodnoceni: 'A' }, 0]];
  const kl = (por) => firmy.map(([c, n]) => klicFronty('autoservis', c, por, n)).join();
  over('B2', kl([1, 2, 3]) === '2,3,4,4,6' && kl([2, 1, 3]) === '4,5,2,2,6' && kl([2, 3, 1]) === '6,7,2,2,4' && kl([3, 2, 1]) === '6,7,4,4,2',
    'zapnutý přepínač: klíč 2 × pozice vrstvy + 1 za dvě nedovolání (P1, P2 D se 2 nedovoláními, C, B, A)', [kl([1, 2, 3]), kl([2, 1, 3]), kl([2, 3, 1]), kl([3, 2, 1])].join(' | '));
  const m = cti('src/api/mock.ts');
  over('B3', /const poradi = poradiKarty\(segment, pool, Math\.random\(\)\);\s*const v = pool\.map\(\(c\) => klicFronty\(segment, c, poradi, nedovolani\(c\)\)\);/.test(m)
    && (m.match(/pick\(callable\.filter/g) ?? []).length === 2, 'nextContact: oba průchody přes pick s pořadím karty a klíčem klicFronty');
});

/* ---------------- C) pořadí karty, přepínač a poměr 90/10 ---------------- */
await blok('C', async () => {
  const t1 = [{ web: null }], t2 = [{ web: 'https://x.example.cz', web_hodnoceni: 'C' }], t3 = [{ web: 'https://y.example.cz', web_hodnoceni: 'A' }];
  over('C1', sl(poradiKarty('architekt', [...t1, ...t2], 0.5)) === '[1,2,3]' && sl(poradiKarty('architekt', [...t1, ...t2], 0.05)) === '[2,1,3]'
    && sl(poradiKarty('architekt', [...t2, ...t3], 0.5)) === '[2,3,1]' && sl(poradiKarty('architekt', [...t2, ...t3], 0.05)) === '[3,2,1]'
    && sl(poradiKarty('architekt', t3, 0.5)) === '[3,2,1]' && poradiKarty('chata', t1, 0.5) === null,
    'poradiKarty: vrstva 1 → [1,2,3] / boční [2,1,3], po ní [2,3,1] / [3,2,1], pak [3,2,1]; chata null');
  nastavFrontuPodleWebuDemo('architekt', false);
  const vyp = poradiKarty('architekt', t1, 0.5);
  const obor = poradiKarty('autoservis', [{ web_priorita: 1 }], 0.5);
  nastavFrontuPodleWebuDemo('architekt', true);
  over('C2', vyp === null && sl(obor) === '[1,2,3]', 'vypnutý přepínač architektů = null (dřívější pořadí), obory zůstanou zapnuté');
  // výchozí podíl 0,1: z 10 000 rovnoměrných hodů (pevná posloupnost) je boční vrstva kolem 1 000
  let s = 101, bocni = 0;
  for (let i = 0; i < 10000; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    if (sl(poradiKarty('architekt', [...t1, ...t2], s / 2147483648)) === '[2,1,3]') bocni += 1;
  }
  over('C3', bocni >= 900 && bocni <= 1100, 'poměr 90/10: boční vrstva v 10 % karet', `${bocni} z 10 000`);
});

/* ---------------- D) skutečné karty nextContact podle hodu (demo architekti 300 C, 301 bez webu, 302 web se nenačetl) ---------------- */
await blok('D', async () => {
  const puvodni = Math.random;
  const vrstva = async (id) => {
    const r = (await api.listKontakty(albert, { segment: 'architekt', limit: 1000 })).rows.find((x) => x.id === id);
    return vrstvaWebu('architekt', r ?? {});
  };
  try {
    Math.random = () => 0.5; // hlavní hod
    const a = await api.nextContact(petra, 'architekt');
    over('D1', !!a && (await vrstva(a.id)) === 1, 'hlavní hod: karta z vrstvy 1 (bez webu, F, E, D, nenačtený web)', a && `${a.id}`);
    if (a) await api.returnContact(petra, a.id);
    Math.random = () => 0.05; // boční hod
    const b = await api.nextContact(honza, 'architekt');
    over('D2', !!b && b.id === 300 && (await vrstva(b.id)) === 2, 'boční hod (každá desátá karta): architekt z vrstvy B a C (300)', b && `${b.id}`);
    if (b) await api.returnContact(honza, b.id);
    // vrstva 1 vyčerpaná (301 a 302 drží jiní): hlavní hod dá dalšího v pořadí, fronta se nezastaví
    Math.random = () => 0.5;
    const x1 = await api.nextContact(petra, 'architekt');
    const x2 = await api.nextContact(albert, 'architekt');
    const c = await api.nextContact(honza, 'architekt');
    over('D3', !!x1 && !!x2 && [x1.id, x2.id].sort().join() === '301,302' && !!c && c.id === 300,
      'vrstva 1 došla: volající dostane nejbližší možnost (B a C), nezůstane bez karty', `${x1?.id} ${x2?.id} → ${c?.id}`);
    for (const [t, k] of [[petra, x1], [albert, x2], [honza, c]]) if (k) await api.returnContact(t, k.id);
  } finally {
    Math.random = puvodni;
  }
});

/* ---------------- E) statistiky podle hodnocení webu ---------------- */
await blok('E', async () => {
  let chyba = '';
  try { await api.statistikyHodnoceniWebu(petra); } catch (e) { chyba = String(e && e.message); }
  over('E1', chyba === 'Statistiky ostatních vidí jen super admin.', 'Volajícímu mock statistiky odmítne hláškou all_stats (045)', chyba);
  const d = await api.statistikyHodnoceniWebu(mikulas);
  const arch = d.segmenty.find((s) => s.segment === 'architekt');
  const rad = (k) => arch?.radky.find((r) => r.kategorie === k);
  const pocetArch = (await api.listKontakty(albert, { segment: 'architekt', limit: 1000 })).rows.length;
  over('E2', sl(d.kategorie) === sl(['bez_webu', 'F', 'E', 'D', 'C', 'B', 'A', 'nenacten', 'nehodnoceno']) && d.segmenty[0]?.segment === 'architekt'
    && !d.segmenty.some((s) => s.segment === 'chata') && arch.celkem.kontaktu === pocetArch
    && arch.radky.reduce((a, r) => a + r.kontaktu, 0) === arch.celkem.kontaktu,
    'statistiky: kategorie v pořadí, architekti první, chaty nikdy, celkem = všichni demo architekti', sl(d).slice(0, 300));
  over('E3', rad('C')?.kontaktu >= 1 && rad('bez_webu')?.kontaktu >= 1 && rad('nenacten')?.kontaktu >= 1 && rad('A')?.kontaktu >= 1,
    'demo architekti v kategoriích C (300), bez webu (301), web se nenačetl (302) a A (303)', sl(arch?.radky));
  // 302: dvakrát nedovoláno v demo hovorech = voláno, ne dovoláno; úspěšnost bez dovolaných = null
  over('E4', rad('nenacten')?.volano >= 1 && rad('nenacten')?.dovolano === 0 && rad('nenacten')?.uspesnost === null,
    'voláno a dovoláno jako server: hovory jen s nedovoláno = voláno, ne dovoláno, úspěšnost null', sl(rad('nenacten')));
  zapniDemoObory(['autoservis']);
  const d2 = await api.statistikyHodnoceniWebu(albert);
  over('E5', d2.segmenty.some((s) => s.segment === 'autoservis' && s.radky.length >= 3), 'zapnutá nika má vlastní řádky (bez webu, známky, nenačtený web)', sl(d2.segmenty.map((s) => s.segment)));
  // supabase.ts: RPC statistiky_hodnoceni_webu jen s p_token; server bez 101 (PGRST202) = hláška BEZ_101_HODNOCENI
  odeslano.length = 0;
  odpoved = { status: 200, body: '{"kategorie":["bez_webu"],"segmenty":[]}' };
  const sp = await supabaseApi.statistikyHodnoceniWebu('tok');
  over('E6', odeslano.length === 1 && /\/rpc\/statistiky_hodnoceni_webu$/.test(odeslano[0].url) && sl(odeslano[0].body) === '{"p_token":"tok"}' && sp.kategorie[0] === 'bez_webu',
    'supabase.ts volá RPC statistiky_hodnoceni_webu jen s p_token', sl(odeslano));
  odpoved = { status: 404, body: '{"code":"PGRST202","message":"Could not find the function public.statistiky_hodnoceni_webu(p_token) in the schema cache"}' };
  let ch = '';
  try { await supabaseApi.statistikyHodnoceniWebu('tok'); } catch (e) { ch = String(e && e.message); }
  over('E7', ch === BEZ_101_HODNOCENI, 'server bez migrace 101: hláška BEZ_101_HODNOCENI, ostatní statistiky dál', ch);
});

/* ---------------- F) blok na stránce Statistiky jen pro super admina ---------------- */
await blok('F', async () => {
  const stats = cti('src/pages/StatsPage.tsx');
  over('F1', /\{isSuper && <HodnoceniWebuStatistiky token=\{session\.token\} \/>\}/.test(stats)
    && (stats.match(/<HodnoceniWebuStatistiky\b/g) ?? []).length === 1
    && /import HodnoceniWebuStatistiky from '\.\.\/components\/HodnoceniWebuStatistiky';/.test(stats),
    'Statistiky: blok „Úspěšnost podle hodnocení webu“ jen pod isSuper (Volající ho nevidí, 045)');
  const k = cti('src/components/HodnoceniWebuStatistiky.tsx');
  // 1. 12. 2026 (S52): vlastní třídy bloku a tabulky se styly tabulky zájmu (styles.css), ne třídy „Zájem podle volajících“, jinak
  // lokátory e2e ZV a LP3a (.zajem-volajici table.zajem-tabulka) najdou dvě tabulky. ⚠ NAHRAZUJE className="zajem-tabulka".
  const css = cti('src/styles.css');
  over('F2', /\.statistikyHodnoceniWebu\(token\)/.test(k) && /Úspěšnost podle hodnocení webu/.test(k) && /className="hodnoceni-webu-tabulka"/.test(k)
    && (k.match(/data-label="/g) ?? []).length === 9 && !/className="[^"]*\b(zajem-volajici|zajem-tabulka|zajem-wrap)\b/.test(k)
    && /table\.hodnoceni-webu-tabulka > thead/.test(css) && /table\.hodnoceni-webu-tabulka td\[data-label\]::before/.test(css),
    'blok čte statistiky ze serveru a na telefonu vypadá jako tabulka zájmu (9 čísel s popiskem, vlastní třída tabulky se styly tabulky zájmu)');
  over('F3', !/listKontakty|nextContact|prehled/i.test(k.replace(/\/\*[\s\S]*?\*\//g, '')), 'blok nic nepočítá sám a nesahá na Přehled vedení');
});

if (chyby) process.exit(1);
console.log(`ALL OK (${pocet} kontrol)`);
