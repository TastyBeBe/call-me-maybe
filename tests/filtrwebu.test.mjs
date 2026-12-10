// Test chování: filtr ve volání „Jen kontakty s webem“ (migrace 110, Albert 7. 12. 2026: „when anyone is calling, add a filter,
// which by default stops giving you contacts which don't have websites … By default, this filter should be turned on, for all
// the cottages, architects, and all the trades … aside from that, the algorithm which gives … the callers the contacts to call,
// should work the same“).
//
// Měří DEMO mock jako zrcadlo serveru (db/migration_110_filtr_jen_s_webem.sql, test db/tests/test_110_filtr_jen_s_webem.sql):
// kontaktMaVlastniWeb = kontakt_ma_vlastni_web (TABULKA_110B níž je doslova tabulka testu 110b, kontrola 361 je srovnává),
// nextContact se zapnutým filtrem nedá kontakt bez webu v chatách, u architektů ani na nice, vlastní zamčená karta (průchod 0)
// a vlastní naplánovaný hovor (0b) přijdou i bez webu, vypnutý filtr a volání bez parametru dá kontakty bez webu jako před 110;
// supabase.ts posílá p_jen_s_webem jen zapnutý (vypnutý = přesně dřívější tělo) a server bez 110 = hláška BEZ_110_FILTR (nikdy
// tiše bez filtru); volba v localStorage pro každého zvlášť, výchozí zapnutá (src/filtrWebu.ts); CallPage: zaškrtávátko ve
// hlavičce pro všechny segmenty, volba v refu (loadNext bez nových závislostí), obě volání nextContact s volbou; prázdná fronta
// se zaškrtnutým filtrem má ve všech segmentech „Kontakty s webem jsou obvolané.“ a radu filtr odškrtnout (prazdnaFrontaSFiltrem,
// S54, dodělávka po 110, 7. 12. 2026), odškrtnutý filtr dosavadní texty (bloky E a F). Nikdy nesahá na živou DB. Spuštění:
//   node tests/filtrwebu.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/filtrwebu.test.mjs   (mutace v kopii, kontrola 361)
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
// háček DEMO zkoušky (src/api/mock.ts): naplánovaný hovor, jehož čas nastal (průchod 0b)
globalThis.__volackaDemoTest = {};
// mock čeká desítky ms na každé volání; test to zkrátí na nulu
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);
// supabase.ts: žádný požadavek po síti, jen záznam, co by appka poslala; odpověď podle proměnné odpoved
const odeslano = [];
let odpoved = { status: 200, body: 'null' };
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') });
  return new Response(odpoved.body, { status: odpoved.status, headers: { 'Content-Type': 'application/json' } });
};

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export { mockApi, kontaktMaVlastniWeb, zapniDemoObory, nastavStavNikyDemo } from './src/api/mock.ts';",
        "export { supabaseApi, BEZ_110_FILTR, BEZ_064_OBOR } from './src/api/supabase.ts';",
        "export { nactiJenSWebem, ulozJenSWebem, LS_JEN_S_WEBEM, prazdnaFrontaSFiltrem } from './src/filtrWebu.ts';",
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
  const dir = mkdtempSync(join(tmpdir(), 'filtrwebu-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { mockApi: api, kontaktMaVlastniWeb, zapniDemoObory, nastavStavNikyDemo, supabaseApi, BEZ_110_FILTR, BEZ_064_OBOR,
  nactiJenSWebem, ulozJenSWebem, LS_JEN_S_WEBEM, prazdnaFrontaSFiltrem } = bundle;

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

/*
 * Pravdivostní tabulka kontakt_ma_vlastni_web DOSLOVA jako test 110b (db/tests/test_110_filtr_jen_s_webem.sql): segment, web,
 * ma_web, web_stav, čekaný výsledek. Kontrola 361 hlídá, že obě tabulky mají stejné řádky (měnit obě místa spolu).
 */
const TABULKA_110B = [
  ['chata', null, null, null, false], ['chata', '', null, null, false], ['chata', '   ', null, null, false],
  ['chata', 'https://www.chalupa-pod-lesem.cz', null, null, true], ['chata', 'chalupa-pod-lesem.cz', null, null, true],
  ['chata', '  https://www.chalupa.cz/  ', null, null, true], ['chata', null, 'má web', null, true], ['chata', null, 'ne', null, false],
  ['chata', 'https://www.facebook.com/chalupa', null, null, false], ['chata', 'facebook.com/chalupa', null, null, false],
  ['chata', 'HTTPS://M.FACEBOOK.COM/x', null, null, false], ['chata', 'http://fb.me/abc', null, null, false],
  ['chata', 'https://www.instagram.com/chalupa/', null, null, false], ['chata', 'https://youtu.be/abc', null, null, false],
  ['chata', 'https://www.youtube.com/@chalupa', null, null, false], ['chata', 'https://www.tiktok.com/@chalupa', null, null, false],
  ['chata', 'https://cz.linkedin.com/in/x', null, null, false], ['chata', 'https://x.com/chalupa', null, null, false],
  ['chata', 'https://www.rajce.idnes.cz/album', null, null, false], ['chata', 'https://jmeno.rajce.idnes.cz/album', null, null, false],
  ['chata', 'https://maps.app.goo.gl/xyz', null, null, false], ['chata', 'https://goo.gl/maps/xyz', null, null, false],
  ['chata', 'https://www.google.com/maps/place/Chalupa', null, null, false], ['chata', 'https://www.google.cz/maps?q=1', null, null, false],
  ['chata', 'https://maps.google.com/?q=chalupa', null, null, false], ['chata', 'https://sites.google.com/view/chalupa', null, null, true],
  ['chata', 'https://www.bazos.cz/inzerat/1', null, null, false], ['autoservis', 'https://auto.sbazar.cz/1-servis', null, null, false],
  ['chata', 'https://chalupa-test.lovable.app', null, null, false], ['chata', 'https://tastybebe.github.io/x-chata/', null, null, false],
  ['chata', 'https://jinyuzivatel.github.io/chalupa', null, null, true], ['chata', 'https://chalupa.webnode.cz', null, null, true],
  ['chata', 'https://www.chalupa.estranky.cz', null, null, true], ['chata', 'https://chalupa.wixsite.com/web', null, null, true],
  ['chata', 'https://www.box.com/chalupa', null, null, true], ['chata', 'https://mojefacebook.com', null, null, true],
  ['chata', 'https://facebook.com.mojechalupa.cz', null, null, true], ['chata', 'www.chalupa.cz/facebook.com', null, null, true],
  ['chata', 'https://www.facebook.com/chalupa', 'má web', null, false],
  ['architekt', 'https://ateliar.cz', null, null, true], ['architekt', 'https://ateliar.cz', null, 'potvrzeny', true],
  ['architekt', 'https://ateliar.cz', null, 'nenacten', true], ['architekt', 'https://ateliar.cz', null, 'roboti', true],
  ['architekt', 'https://ateliar.cz', null, 'nepotvrzeny', true], ['architekt', 'https://ateliar.cz', null, 'zaparkovany', false],
  ['architekt', 'https://ateliar.cz', null, 'jiny_web', false], ['architekt', 'https://ateliar.cz', null, 'zadny', false],
  ['architekt', 'https://ateliar.cz', null, 'jen_socialni', false], ['architekt', 'https://ateliar.cz', null, 'katalog', false],
  ['architekt', null, 'nemá web', null, false], ['autoservis', null, null, 'zadny', false],
  ['autoservis', 'https://servis-novak.cz', null, 'potvrzeny', true], ['autoservis', 'https://servis-novak.cz', null, null, true],
];

const petra = (await api.login('petra', 'volam')).token;   // Volající pod Albertem (id 2)
const honza = (await api.login('honza', 'volam')).token;   // Volající pod Mikulášem (id 3)

/* ---------------- A) kontaktMaVlastniWeb = kontakt_ma_vlastni_web ---------------- */
await blok('A', async () => {
  const spatne = TABULKA_110B.filter(([, web, ma_web, web_stav, cek]) => kontaktMaVlastniWeb({ web, ma_web, web_stav }) !== cek);
  over('A1', TABULKA_110B.length === 53 && spatne.length === 0,
    'kontaktMaVlastniWeb = server (tabulka testu 110b: bez adresy, sociální sítě, mapy, album, inzerát, náš náhled, podobné domény, bezplatné hostingy, stavy kontroly webu)',
    `${TABULKA_110B.length} řádků, špatně ${sl(spatne.slice(0, 4))}`);
  over('A2', kontaktMaVlastniWeb({ web: null, ma_web: null, live_url: 'https://chalupa.example.app' }) === false
    && kontaktMaVlastniWeb({ web: 'https://a.example.cz', ma_web: 'nemá web', web_stav: null }) === true,
    'live_url (náš web) se nečte, adresa s tečkou je web i s ma_web „nemá web“ (app_kontakt_ma_web, 054)');
});

/* ---------------- B) mock nextContact se zapnutým a vypnutým filtrem ---------------- */
// Vrácení karty bez výsledku má i v demu strop 10 za hodinu na člověka (jako server), proto málo tahů a víc lidí.
await blok('B', async () => {
  zapniDemoObory(['autoservis']);
  nastavStavNikyDemo('autoservis', 'zapnuto', true);
  const tah = async (tok, seg, filtr) => (filtr === undefined ? api.nextContact(tok, seg) : api.nextContact(tok, seg, filtr));
  // zapnutý filtr: žádná karta bez webu (filtr vyřadí všechny kandidáty bez webu, takže stačí jeden tah na segment). Honza:
  // Petra má v demu naplánovaný hovor na chatu 10 bez webu, jehož čas nastal, a ten jí průchod 0b dá i s filtrem (B6)
  for (const seg of ['chata', 'architekt', 'autoservis']) {
    const c = await tah(honza, seg, true);
    over(`B1 ${seg}`, !!c && kontaktMaVlastniWeb(c) && !c.zavolat, `${seg}: se zapnutým filtrem karta s vlastním webem`, c ? sl([c.id, c.web, c.web_stav]) : 'žádná karta');
    if (c) await api.returnContact(honza, c.id);
  }
  // architekti s vypnutým přepínačem 101 (pořadí 054): bez filtru vždy čerstvý architekt bez webu (301), s filtrem jen s webem
  const albert = (await api.login('admin', 'admin')).token;
  const mikulas = (await api.login('mikulas', 'mikulas')).token;
  globalThis.__volackaDemoTest.frontaPodleWebu('architekt', false);
  try {
    const bez = await tah(honza, 'architekt', false);
    over('B2', !!bez && !kontaktMaVlastniWeb(bez), 'vypnutý filtr (false): architekt bez webu jako před 110', bez ? sl([bez.id, bez.web]) : 'žádná karta');
    // průchod 0: vlastní zamčená karta bez webu přijde i se zapnutým filtrem
    const znovu = bez ? await tah(honza, 'architekt', true) : null;
    over('B3', !!bez && znovu?.id === bez.id, 'průchod 0: vlastní zamčená karta bez webu přijde i se zapnutým filtrem', `${bez?.id} / ${znovu?.id}`);
    if (bez) await api.returnContact(honza, bez.id);
    const bezParametru = await tah(mikulas, 'architekt');
    over('B4', !!bez && bezParametru?.id === bez.id, 'volání bez parametru = vypnutý filtr (jako server bez p_jen_s_webem)', `${bez?.id} / ${bezParametru?.id}`);
    if (bezParametru) await api.returnContact(mikulas, bezParametru.id);
    const s = await tah(albert, 'architekt', true);
    over('B5', !!s && kontaktMaVlastniWeb(s) && s.id !== bez?.id, 'zapnutý filtr: architekt s webem místo prvního bez webu', s ? sl([s.id, s.web]) : 'žádná karta');
    if (s) await api.returnContact(albert, s.id);
    // průchod 0b: vlastní naplánovaný hovor bez webu přijde i se zapnutým filtrem
    if (bez) {
      globalThis.__volackaDemoTest.naplanujDosly(bez.id, 2);
      const hovor = await tah(petra, 'architekt', true);
      over('B6', hovor?.id === bez.id && !!hovor?.zavolat, 'průchod 0b: vlastní naplánovaný hovor bez webu přijde i se zapnutým filtrem', `${hovor?.id} / ${sl(hovor?.zavolat)}`);
      if (hovor) await api.returnContact(petra, hovor.id);
    }
  } finally {
    globalThis.__volackaDemoTest.frontaPodleWebu('architekt', true);
  }
  // chaty bez filtru: aspoň jedna ze 6 karet bez webu (fronta demo má jednu chatu s webem a šest bez)
  let chataBez = null;
  for (let i = 0; i < 6 && !chataBez; i += 1) {
    const c = await tah(albert, 'chata', false);
    if (c && !kontaktMaVlastniWeb(c)) chataBez = c;
    if (c) await api.returnContact(albert, c.id);
  }
  over('B7', !!chataBez, 'vypnutý filtr: chaty dávají i chaty bez webu jako před 110');
  // nika, ve které zbyla jen firma bez webu (400): bez filtru ji dá, s filtrem je fronta prázdná (žádná náhrada bez webu)
  globalThis.__volackaDemoTest.vyprazdniNiku('autoservis', [400]);
  const f0 = await tah(petra, 'autoservis', false);
  over('B8', f0?.id === 400, 'vypnutý filtr: firma bez webu (400) z niky přijde', f0 ? String(f0.id) : 'žádná karta');
  if (f0) await api.returnContact(petra, f0.id);
  const f1 = await tah(petra, 'autoservis', true);
  over('B9', f1 === null, 'zapnutý filtr: nika jen s firmou bez webu = prázdná fronta', f1 ? String(f1.id) : 'null');
  const m = cti('src/api/mock.ts');
  over('B10', /async nextContact\(token: string, segment: Segment = 'chata', jenSWebem = false\)/.test(m)
    && (m.match(/\(!jenSWebem \|\| kontaktMaVlastniWeb\(c\)\)/g) ?? []).length === 1
    && (m.match(/pick\(callable\.filter/g) ?? []).length === 2,
    'mock: výchozí bez filtru jako server, filtr jednou v kandidátech průchodů 1 a 2 (callable), pořadí vrstev z filtrovaných kandidátů');
});

/* ---------------- C) supabase.ts: p_jen_s_webem jen zapnutý, server bez 110 = hláška ---------------- */
await blok('C', async () => {
  odeslano.length = 0;
  odpoved = { status: 200, body: 'null' };
  await supabaseApi.nextContact('tok', 'chata');
  await supabaseApi.nextContact('tok', 'architekt', false);
  await supabaseApi.nextContact('tok', 'autoservis', true);
  over('C1', odeslano.length === 3 && odeslano.every((o) => /\/rpc\/next_contact$/.test(o.url))
    && sl(odeslano[0].body) === '{"p_token":"tok","p_segment":"chata"}' && sl(odeslano[1].body) === '{"p_token":"tok","p_segment":"architekt"}'
    && sl(odeslano[2].body) === '{"p_token":"tok","p_segment":"autoservis","p_jen_s_webem":true}',
    'supabase.ts: vypnutý filtr pošle přesně dřívější tělo, zapnutý přidá p_jen_s_webem: true', sl(odeslano.map((o) => o.body)));
  odeslano.length = 0;
  odpoved = { status: 404, body: '{"code":"PGRST202","message":"Could not find the function public.next_contact(p_jen_s_webem, p_segment, p_token) in the schema cache"}' };
  let ch = '';
  try { await supabaseApi.nextContact('tok', 'chata', true); } catch (e) { ch = String(e && e.message); }
  over('C2', ch === BEZ_110_FILTR && odeslano.length === 1, 'server bez 110 se zapnutým filtrem: hláška BEZ_110_FILTR a žádný druhý pokus bez filtru', `${ch} / ${odeslano.length}`);
  odeslano.length = 0;
  ch = '';
  try { await supabaseApi.nextContact('tok', 'autoservis', false); } catch (e) { ch = String(e && e.message); }
  over('C3', ch === BEZ_064_OBOR && odeslano.length === 1, 'vypnutý filtr na serveru bez 028: nika dál hláškou BEZ_064_OBOR (jako před 110)', ch);
  odeslano.length = 0;
  try { await supabaseApi.nextContact('tok', 'chata', false); } catch { /* druhý pokus dostane tutéž chybu */ }
  over('C4', odeslano.length === 2 && sl(odeslano[1].body) === '{"p_token":"tok"}', 'vypnutý filtr: chaty na serveru bez 028 zkusí znovu jen s p_token (jako před 110)', sl(odeslano.map((o) => o.body)));
  odpoved = { status: 200, body: 'null' };
});

/* ---------------- D) volba v localStorage: výchozí zapnuto, každý zvlášť ---------------- */
await blok('D', async () => {
  uloziste.clear();
  const vychozi = nactiJenSWebem(2) && nactiJenSWebem(3);
  ulozJenSWebem(2, false);
  const vypnuto = !nactiJenSWebem(2) && nactiJenSWebem(3) && uloziste.get(`${LS_JEN_S_WEBEM}2`) === '0';
  ulozJenSWebem(2, true);
  const zapnuto = nactiJenSWebem(2) && uloziste.get(`${LS_JEN_S_WEBEM}2`) === '1';
  uloziste.set(`${LS_JEN_S_WEBEM}3`, 'smetí');
  const smeti = nactiJenSWebem(3);
  const puvodni = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => { throw new Error('nedostupné'); }, setItem: () => { throw new Error('nedostupné'); } };
  let bezUloziste = false;
  try { ulozJenSWebem(2, false); bezUloziste = nactiJenSWebem(2); } finally { globalThis.localStorage = puvodni; }
  over('D1', LS_JEN_S_WEBEM === 'volacka_jen_s_webem_' && vychozi && vypnuto && zapnuto && smeti && bezUloziste,
    'filtr je výchozí zapnutý, volba se pamatuje pro každého zvlášť (volacka_jen_s_webem_<id>), smetí a nedostupný localStorage = zapnuto',
    sl({ vychozi, vypnuto, zapnuto, smeti, bezUloziste }));
});

/* ---------------- E) CallPage: zaškrtávátko pro všechny segmenty, volba v refu, obě volání s volbou ---------------- */
await blok('E', async () => {
  const t = cti('src/pages/CallPage.tsx');
  const h = t.slice(t.indexOf('const hlavicka = ('), t.indexOf('const vzitHovor = '));
  over('E1', /import \{ nactiJenSWebem, prazdnaFrontaSFiltrem, ulozJenSWebem \} from '\.\.\/filtrWebu';/.test(t)
    && /const \[jenSWebem, setJenSWebem\] = useState<boolean>\(\(\) => nactiJenSWebem\(session\.user_id\)\);/.test(t)
    && /const jenSWebemRef = useRef<boolean>\(jenSWebem\);/.test(t),
    'CallPage: volba filtru z localStorage přihlášeného (výchozí zapnuto) ve stavu i v refu');
  over('E2', /<input type="checkbox" checked=\{jenSWebem\} disabled=\{busy\} onChange=\{\(e\) => zmenitFiltrWebu\(e\.target\.checked\)\} \/>\s*Jen kontakty s webem/.test(h)
    && !/jeObor\(segment\)\s*&&\s*<label className="checkbox-row filtr-webu"/.test(h),
    'CallPage: zaškrtávátko „Jen kontakty s webem“ ve hlavičce volání pro všechny segmenty');
  over('E3', (t.match(/getApi\(\)\.nextContact\(session\.token, seg, sWebem\)/g) ?? []).length === 2
    && !/getApi\(\)\.nextContact\(session\.token, seg\)/.test(t) && /const sWebem = jenSWebemRef\.current;/.test(t)
    && /\}, \[session\.token, session\.user_id\]\);/.test(t),
    'CallPage: obě volání nextContact (i po neúspěšném „Zavolat teď“) s volbou z refu, závislosti loadNext beze změny (kontrola 75)');
  over('E4', /ulozJenSWebem\(session\.user_id, zapnuto\);/.test(t) && /if \(!waitingForRegistry\.current && \(!kontakt \|\| loading\)\) void loadNext\(\);\n {2}\};/.test(t),
    'CallPage: přepnutí volbu uloží přihlášenému a bez karty načte další po načtení registru (karta na obrazovce zůstává)');
  // S54, dodělávka po 110 (7. 12. 2026): prázdná fronta se zaškrtnutým filtrem má vlastní nadpis a radu ve všech segmentech,
  // odškrtnutý filtr a nika, která neběží, dosavadní texty
  const pr = t.slice(t.indexOf('  if (empty) {'), t.indexOf('  if (!kontakt) {'));
  over('E5', /const sFiltrem = jenSWebem && !nikaStoji\n\s*\? prazdnaFrontaSFiltrem\(segment, jeObor\(segment\) \? \(nika\?\.nazev_mnozne \?\? segmentMnozne\(segment\)\) : undefined\)\n\s*: null;/.test(pr)
    && /\{sFiltrem \? \(\s*<>\s*<h2>\{sFiltrem\.nadpis\}<\/h2>\s*<p className="muted filtr-webu-prazdno">\{sFiltrem\.text\}<\/p>\s*<\/>\s*\) : jeObor\(segment\) \? \(/.test(pr)
    && !/nedává kontakty bez webu/.test(t),
    'CallPage: prázdná fronta se zaškrtnutým filtrem (mimo niku, která neběží) ukáže texty prazdnaFrontaSFiltrem místo dosavadních');
  over('E6', ['Fronta je prázdná!', 'Dej si kafe, nebo mrkni na svoje statistiky.', 'Architekti jsou obvolaní.',
    'teď nikdo k volání není.', 'ještě neběží.'].every((x) => pr.includes(x)),
    'CallPage: s odškrtnutým filtrem dosavadní texty prázdné fronty (chaty, architekti, nika, nika mimo provoz)');
});

/* ---------------- F) texty prázdné fronty se zaškrtnutým filtrem (S54, dodělávka po 110, 7. 12. 2026) ---------------- */
await blok('F', async () => {
  const c = prazdnaFrontaSFiltrem('chata');
  const a = prazdnaFrontaSFiltrem('architekt');
  const o = prazdnaFrontaSFiltrem('autoservis', 'autoservisy');
  const o2 = prazdnaFrontaSFiltrem('elektro');
  const RADA = 'Odškrtni nahoře „Jen kontakty s webem“ a dostaneš i';
  over('F1', c.nadpis === 'Kontakty s webem jsou obvolané.'
    && c.text === `Teď není žádná chata s webem k obvolání. ${RADA} chaty bez webu.`,
    'chaty: nadpis „Kontakty s webem jsou obvolané.“ a rada odškrtnout filtr pro chaty bez webu', sl(c));
  over('F2', a.nadpis === 'Kontakty s webem jsou obvolané.'
    && a.text === `Teď není žádný architekt s webem k obvolání: buď jsou obvolaní, nebo je má kolega rozdělané (zámek platí 2 hodiny). ${RADA} architekty bez webu.`,
    'architekti: proč (obvolaní nebo zámek kolegy) a rada odškrtnout filtr', sl(a));
  over('F3', o.nadpis === 'Kontakty s webem jsou obvolané.'
    && o.text === `V oboru autoservisy teď nikdo s webem k volání není. ${RADA} firmy bez webu.`
    && o2.text === `V oboru elektro teď nikdo s webem k volání není. ${RADA} firmy bez webu.`,
    'obory: název niky v množném čísle (bez názvu klíč niky) a rada odškrtnout filtr', sl({ o, o2 }));
  over('F4', [c, a, o].every((x) => !/Fronta je prázdná|Dej si kafe|Architekti jsou obvolaní/.test(x.nadpis + x.text)),
    'se zaškrtnutým filtrem žádný z dosavadních textů celé prázdné fronty');
});

if (chyby) process.exit(1);
console.log(`ALL OK (${pocet} kontrol)`);
