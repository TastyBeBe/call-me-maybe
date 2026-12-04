// Test chování: filtry Zpráv a Ke schválení pro super adminy a profil klienta ze jména (migrace 091, Albert 29. 11. 2026 večer:
// „message filters for super admins (Zprávy and Ke schválení: super clients only, needs-input, e-mail, new vs resent, topic;
// a preset for Pavel's super-client focus)“ a „Client names are clickable everywhere and open the profile drawer: super admins
// see all clients, callers only their own.“).
//
// Měří čisté pomocníky (src/zpravyFiltr.ts: adresa, předvolba, filtrování a počty vláken i návrhů), vzory mocku na stejných
// větách jako db/tests/test_091 (parita se serverem), demo mock (zpravyPriznaky jen super admin, kontaktKarta jako řádek
// Kontaktů, Volající jen svého klienta), co src/api/supabase.ts posílá serveru (fetch je podstrčený), bránu jména pro Volajícího
// vykreslenou přes react-dom/server a zapojení ve stránkách. Pravidla na serveru měří db/tests/test_091_filtry_zprav_karta_klienta.sql.
// Nikdy nesahá na živou DB. Spuštění:
//   node tests/filtryzprav.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/filtryzprav.test.mjs   (mutace v kopii)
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
let odpovedServeru = () => new Response('{"verze": 91, "ceka": [], "email": [], "znovu": [], "hledani": null}', { status: 200, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') });
  return odpovedServeru(String(url));
};
// háček demo zkoušky: mock do něj dá kontrolaNavrh (návrh e-mailu ke schválení)
globalThis.__volackaDemoTest = { volani: [], zpozdeni: () => 0 };

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export * as F from './src/zpravyFiltr.ts';",
        "export { pocetCeka } from './src/superKlient.ts';",
        "export * as SK from './src/superKlient.ts';",
        "export { KlientJmeno, jmenoKlikatelne, KARTA_TITULEK, UDALOST_KARTA } from './src/components/KartaKlienta.tsx';",
        "export { default as FiltryZprav } from './src/components/FiltryZprav.tsx';",
        "export { AuthProvider, LS_SESSION } from './src/auth.tsx';",
        "export { mockApi, ZPRAVY_VZORY_091 } from './src/api/mock.ts';",
        "export { supabaseApi, BEZ_091_FILTRY, BEZ_091_KARTA } from './src/api/supabase.ts';",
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
  const dir = mkdtempSync(join(tmpdir(), 'filtryzprav-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { F, KlientJmeno, jmenoKlikatelne, KARTA_TITULEK, FiltryZprav, AuthProvider, LS_SESSION, mockApi, ZPRAVY_VZORY_091: V,
  supabaseApi, BEZ_091_FILTRY, BEZ_091_KARTA, createElement, renderToStaticMarkup, pocetCeka, SK } = bundle;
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
const ids = (r) => r.map((x) => x.id ?? x.navrh?.id).join(',');

/* ---------- FZ1 až FZ3: adresa, předvolba, hledaný text ---------- */
{
  const f = F.filtrZAdresy(new URLSearchParams('sk=1&ceka=1&email=1&nz=znovu&q=faktura&vlakno=6'));
  over('FZ1a', f.superKlienti && f.ceka && f.email && f.noveZnovu === 'znovu' && f.hledat === 'faktura', 'filtr z adresy (všechny volby)', JSON.stringify(f));
  const p = F.filtrDoAdresy(f, new URLSearchParams('vlakno=6'));
  over('FZ1b', p.get('vlakno') === '6' && JSON.stringify(F.filtrZAdresy(p)) === JSON.stringify(f), 'zápis do adresy nechá cizí parametr a jde přečíst zpátky', p.toString());
  const pokazene = F.filtrZAdresy(new URLSearchParams('sk=2&ceka=ano&nz=xx'));
  over('FZ1c', JSON.stringify(pokazene) === JSON.stringify(F.FILTR_VYCHOZI), 'ručně pokažená adresa = výchozí filtr', JSON.stringify(pokazene));
  over('FZ1d', F.filtrZAdresy(new URLSearchParams('email=1'), { email: false }).email === false, 'Ke schválení filtr E-mail z adresy nebere');
  over('FZ1e', F.filtrZAdresy(new URLSearchParams(`q=${'x'.repeat(250)}`)).hledat.length === F.HLEDAT_MAX, 'hledaný text z adresy nejvýš 200 znaků');
  over('FZ1f', F.filtrDoAdresy(F.FILTR_VYCHOZI, new URLSearchParams('sk=1&q=a&vlakno=2')).toString() === 'vlakno=2', 'výchozí filtr v adrese nic nenechá');
  // ⚠ migrace 097 (Albert 30. 11. 2026 noc, balíček N1): filtr „Jen moji super klienti a mých volajících“ NAHRAZUJE předvolbu Pavel
  const navrhy = (q) => F.filtrZAdresy(new URLSearchParams(q), { email: false, moje: true });
  over('FZ2a', navrhy('').moje === true && navrhy('moje=0').moje === false && navrhy('moje=1').moje === true
    && F.filtrZAdresy(new URLSearchParams('')).moje === false && F.filtrZAdresy(new URLSearchParams('moje=1')).moje === false,
    'Ke schválení: „Jen moji“ výchozí zapnutý, vypnutý jen moje=0; Zprávy ho nemají');
  over('FZ2b', F.filtrDoAdresy(F.FILTR_VYCHOZI_NAVRHY, new URLSearchParams('vlakno=3'), { moje: true }).toString() === 'vlakno=3'
    && F.filtrDoAdresy(F.FILTR_VYCHOZI, new URLSearchParams(''), { moje: true }).toString() === 'moje=0'
    && F.filtrDoAdresy({ ...F.FILTR_VYCHOZI, moje: true }, new URLSearchParams('moje=0')).toString() === ''
    && F.PREDVOLBA_PAVEL === undefined && F.predvolbaPavel === undefined && F.jePredvolbaPavel === undefined,
    'zápis „Jen moji“ do adresy (výchozí se nepíše, vypnutý moje=0); předvolba Pavel je pryč');
  // ⚠ Albert 1. 12. 2026 ~20:45 (otázka 1: „by default for me the filter should be off. I should see all the super clients by
  // default.“): Albertovi (users.id 1) výchozí vypnutý, zapne ho moje=1; ostatním super adminům dál výchozí zapnutý
  const albert = (q) => F.filtrZAdresy(new URLSearchParams(q), { email: false, moje: true, mojeVychozi: false });
  over('FZ2c', F.mojeVychoziPro(1) === false && F.mojeVychoziPro(2) === true && F.mojeVychoziPro(4) === true && F.mojeVychoziPro(2211) === true
    && albert('').moje === false && albert('moje=1').moje === true && albert('moje=0').moje === false && albert('moje=ano').moje === false
    && navrhy('moje=ano').moje === true
    && F.filtrZAdresy(new URLSearchParams('moje=1'), { email: false, moje: false, mojeVychozi: false }).moje === false,
    'Ke schválení: Albertovi „Jen moji“ výchozí vypnutý (zapne ho moje=1), ostatním super adminům výchozí zapnutý; server bez 097 filtr nemá');
  const albertDo = (f, q = '') => F.filtrDoAdresy(f, new URLSearchParams(q), { moje: true, mojeVychozi: false }).toString();
  const svA = F.filtrDoAdresy({ ...F.FILTR_VYCHOZI, vlastnik: 'Mikuláš' }, new URLSearchParams(''), { moje: true, mojeVychozi: false });
  over('FZ2d', albertDo(F.FILTR_VYCHOZI, 'vlakno=3') === 'vlakno=3' && albertDo({ ...F.FILTR_VYCHOZI, moje: true }) === 'moje=1'
    && albertDo(F.FILTR_VYCHOZI, 'moje=1') === '' && albert(albertDo({ ...F.FILTR_VYCHOZI, moje: true, ceka: true })).moje === true
    && svA.get('sv') === 'Mikuláš' && svA.get('moje') === null
    && F.filtrZAdresy(svA, { email: false, moje: true, mojeVychozi: false, vlastnik: true }).vlastnik === 'Mikuláš',
    'zápis do adresy pro Alberta: výchozí (vypnutý) se nepíše, zapnutý moje=1 jde přečíst zpátky; výběr vlastníka bez moje', svA.toString());
  over('FZ3', F.hledanyText({ hledat: ' a ' }) === null && F.hledanyText({ hledat: '  ab ' }) === 'ab' && F.pocetZapnutych({ ...F.FILTR_VYCHOZI, hledat: 'a' }) === 0
    && F.potrebujePriznaky({ ...F.FILTR_VYCHOZI, superKlienti: true }) === false && F.potrebujePriznaky({ ...F.FILTR_VYCHOZI, hledat: 'ab' }) === true,
    'hledá se až od dvou znaků; super klienti nepotřebují server');
}

/* ---------- FZ4 a FZ5: vlákna podle příznaků (kombinace, čekání na server, hledání) a počty ---------- */
{
  const vl = [
    { id: 1, kontakt_id: 95, kontakt_name: 'Chalupa Pod Skálou', subject: 'Kontrola odpovědí: Chalupa Pod Skálou', last_message_preview: 'KE SCHVÁLENÍ: návrh e-mailu #1' },
    { id: 2, kontakt_id: 9, kontakt_name: 'Chata Jizerky', subject: 'Klient neodpovídá — poslat upomínku?', last_message_preview: 'Mám poslat druhou upomínku?' },
    { id: 3, kontakt_id: null, kontakt_name: null, subject: 'Systém', last_message_preview: 'hotovo' },
    { id: 4, kontakt_id: 23, kontakt_name: 'Apartmán', subject: 'Apartmán: návrh znovu', last_message_preview: 'Návrh jsem poslal znovu e-mailem.' },
  ];
  const jeSuper = (kid) => kid === 95;
  const pr = F.mnozinyPriznaku({ verze: 91, ceka: [1, 2], email: [1, 4], znovu: [4], hledani: null }, null);
  const s = (f, p = pr) => F.filtrujVlakna(vl, { ...F.FILTR_VYCHOZI, ...f }, p, jeSuper);
  over('FZ4a', ids(s({ superKlienti: true }).radky) === '1', 'Super klienti = vlákna klientů s odznakem Web na míru');
  over('FZ4b', ids(s({ ceka: true }).radky) === '1,2' && ids(s({ ceka: true, superKlienti: true }).radky) === '1', 'Čeká na vstup a kombinace s Super klienti');
  over('FZ4c', ids(s({ email: true }).radky) === '1,4' && ids(s({ noveZnovu: 'znovu' }).radky) === '4' && ids(s({ noveZnovu: 'nove' }).radky) === '1,2,3',
    'E-mail, Znovu poslané a Nové');
  over('FZ4d', ids(s({ ceka: true, noveZnovu: 'znovu' }).radky) === '' && s({ ceka: true, noveZnovu: 'znovu' }).ceka === false, 'filtry se kombinují (A zároveň)');
  const bez = s({ ceka: true }, null);
  over('FZ4e', bez.radky.length === 0 && bez.ceka === true, 'bez příznaků ze serveru filtr čeká (nic nevymyslí)');
  const hl = s({ hledat: 'neodpov' }, null);
  over('FZ4f', ids(hl.radky) === '2' && hl.ceka === true, 'hledání hned bez serveru najde předmět a náhled, ostatní čekají na server', `${ids(hl.radky)} ${hl.ceka}`);
  const prH = F.mnozinyPriznaku({ verze: 91, ceka: [], email: [], znovu: [], hledani: [3] }, 'neodpov');
  over('FZ4g', ids(s({ hledat: 'neodpov' }, prH).radky) === '2,3' && s({ hledat: 'neodpov' }, prH).ceka === false, 'server přidá vlákna, kde je text ve starší zprávě');
  const prJiny = F.mnozinyPriznaku({ verze: 91, ceka: [], email: [], znovu: [], hledani: [3] }, 'jiný text');
  over('FZ4h', s({ hledat: 'neodpov' }, prJiny).ceka === true && ids(s({ hledat: 'neodpov' }, prJiny).radky) === '2', 'výsledek serveru pro jiný text se nepoužije');
  over('FZ4i', ids(s({ hledat: 'CHATA jiz' }).radky) === '2', 'hledání bez ohledu na velikost písmen (i ve jménu klienta)');
  const pc = F.poctyVlaken(vl, { ...F.FILTR_VYCHOZI, ceka: true }, pr, jeSuper);
  over('FZ5a', pc.superKlienti === 1 && pc.ceka === 2 && pc.email === 1 && pc.nove === 2 && pc.znovu === 0, 'počty u tlačítek s ostatními zapnutými filtry', JSON.stringify(pc));
  const pc0 = F.poctyVlaken(vl, F.FILTR_VYCHOZI, null, jeSuper);
  over('FZ5b', pc0.superKlienti === 1 && pc0.ceka === null && pc0.email === null, 'bez příznaků počet jen u Super klienti', JSON.stringify(pc0));
}

/* ---------- FZ6 až FZ8: návrhy na stránce Ke schválení ---------- */
{
  const n = (o) => ({ pripominek: 0, nahrazuje_id: null, predmet: 'Návrh', telo: 'Dobrý den, posílám odkaz na návrh.', ...o });
  over('FZ6a', F.navrhZnovu(n({ pripominek: 1 })) && F.navrhZnovu(n({ nahrazuje_id: 5 })), 'připomenutý návrh a nová verze vráceného návrhu jsou znovu poslané');
  over('FZ6b', F.navrhZnovu(n({ telo: 'Jak jsme se domluvili, posílám znovu odkaz na návrh vašeho nového webu.' }))
    && F.navrhZnovu(n({ telo: 'Posílám vám ještě jednou odkaz na návrh webu.' })), 'e-mail, který posílá odkaz znovu (super klienti #101 a #102)');
  over('FZ6c', !F.navrhZnovu(n({})) && !F.navrhZnovu(n({ telo: 'Opětovně děkuji a znovuzrozený web ukážu.' })), 'nový návrh a slova, která znovu jen obsahují, nejsou znovu poslané');
  const p = (id, o) => ({ navrh: n({ id, stav: 'ceka', komu: 'a@example.cz', ...o.navrh }), super_klient: o.sk ? { chce_nahled: true, faze: 'zadani_prijato', faze_text: 'x' } : null,
    muj_super_klient: !!o.muj, kontakt: { id: 100 + id, name: o.jmeno ?? `Klient ${id}`, firma: null, email: null, phone: null } });
  const pol = [p(1, { sk: true, muj: true, navrh: { pripominek: 1 } }), p(2, { navrh: { stav: 'schvaleno' } }), p(3, { sk: true, jmeno: 'Ing. arch. Landa' }), p(4, { navrh: { telo: 'Posílám znovu.' } })];
  const fn = (f) => ids(F.filtrujNavrhy(pol, { ...F.FILTR_VYCHOZI, ...f }));
  over('FZ7a', fn({ superKlienti: true }) === '1,3' && fn({ ceka: true }) === '1,3,4' && fn({ superKlienti: true, ceka: true }) === '1,3', 'Super klienti, Čeká na vstup a obojí');
  // 097: „Jen moji super klienti a mých volajících“: cizí super klient (3) pryč, obyčejní klienti (2, 4) zůstanou
  over('FZ7d', fn({ moje: true }) === '1,2,4' && fn({ moje: true, superKlienti: true }) === '1' && F.navrhMuj(pol[1]) && !F.navrhMuj(pol[2])
    && F.mojeDostupne(pol) && !F.mojeDostupne(pol.map(({ muj_super_klient, ...x }) => x)) && !F.mojeDostupne([]),
    '„Jen moji“: moji super klienti a obyčejní klienti; se Super klienti jen moji; server bez 097 (pole chybí) filtr nemá');
  over('FZ7b', fn({ noveZnovu: 'znovu' }) === '1,4' && fn({ noveZnovu: 'nove' }) === '2,3', 'Nové a Znovu poslané u návrhů');
  over('FZ7c', fn({ hledat: 'landa' }) === '3' && fn({ hledat: 'a@example' }) === '1,2,3,4' && fn({ email: true }) === '1,2,3,4', 'hledání v návrhu a jménu; E-mail na návrhy nepůsobí');
  const pc = F.poctyNavrhu(pol, { ...F.FILTR_VYCHOZI, superKlienti: true });
  over('FZ8', pc.superKlienti === 2 && pc.ceka === 2 && pc.znovu === 1 && pc.nove === 1 && pc.email === null && pc.moje === 1, 'počty návrhů (i „Jen moji“)', JSON.stringify(pc));
  // 097: pilulka bere pocet_moje (výchozí filtr stránky), server bez 097 pocet_ceka
  over('FZ8b', pocetCeka({ pocet_ceka: 7, pocet_moje: 4 }) === 4 && pocetCeka({ pocet_ceka: 7 }) === 7 && pocetCeka({ pocet_ceka: 3, pocet_moje: 0 }) === 0,
    'pilulka „ke schválení“: pocet_moje, bez 097 pocet_ceka');
  // ⚠ Albert 1. 12. 2026 ~20:45: pilulka počítá jako výchozí filtr přihlášeného; Albertovi (výchozí vypnutý) všechny čekající
  over('FZ8c', pocetCeka({ pocet_ceka: 7, pocet_moje: 4 }, false) === 7 && pocetCeka({ pocet_ceka: 7, pocet_moje: 4 }, true) === 4
    && pocetCeka({ pocet_ceka: 3 }, false) === 3 && pocetCeka(null, false) === 0 && pocetCeka({ pocet_ceka: 7, pocet_moje: 4 }, F.mojeVychoziPro(1)) === 7
    && pocetCeka({ pocet_ceka: 7, pocet_moje: 4 }, F.mojeVychoziPro(4)) === 4,
    'pilulka „ke schválení“ Albertovi pocet_ceka (filtr výchozí vypnutý), ostatním super adminům pocet_moje');
}

/* ---------- FZ9: vzory mocku na větách testu 091 (parita se serverem) ---------- */
{
  const email = (b) => V.RE_EMAIL_ZPRAVA.test(b);
  over('FZ9a', email('Klientce jsem poslal e-mail s odkazem.') && email('Dovolání (PavelB): Chce web: napiš znovu mail s připomenutím')
    && email('Pan Malý nereaguje na fakturu ani maily.') && email('Pan Ouřecký dnes odepsal na připomínku.') && email('E-mail se vrátil.'),
    'e-mail: slovo e-mail, mail, maily, odepsal (91d1)');
  over('FZ9b', !email('Přihlas se jako albert@gmail.com a pak na info@email.cz.') && !email('mailer') && V.RE_EMAIL_PREDMET.test('Návrh se nedoručil: X'),
    'adresa e-mailem není; předmět „nedoručil“ je (91d2, 91d4)');
  const zn = (b) => V.RE_ZNOVU.test(b);
  over('FZ9c', zn('PŘIPOMÍNKA: návrh e-mailu #1 čeká na schválení od 27. 11. 2026 (už 48 h).') && zn('Návrh webu jsem firmě poslal znovu e-mailem. Odkaz zůstal stejný.')
    && zn('Hotovo: návrh webu jsem firmě přeposlal znovu na stejný odkaz.') && zn('Návrh poslán znovu na jana@example.cz') && zn('Dobry den Mikulasi, jen pripominam: pani Rauova'),
    'znovu poslané: připomínka, znovu poslaný návrh, přeposlal, poslán znovu, připomínám (91e1, 91e2)');
  over('FZ9d', !zn('Automatizace poptávku nepřeposlala. Paní jsem napsal, že se jí ozveme znovu v lednu.') && !zn('Návrh webu odešel klientce poprvé.')
    && !zn('Připomínka: dnes se znovu ozvat panu Bartošovi.'), '„nepřeposlala“, „ozveme se znovu“ a připomínka hovoru nejsou znovu poslané (91e3, 91e6)');
  over('FZ9e', V.RE_POSLEDNI_OTAZNIK.test('Mikuláši, přišly peníze? Když ano, přepnu stav.') && !V.RE_POSLEDNI_OTAZNIK.test('Hotovo: náhled je na https://example.cz/?a=1 a nic dalšího.')
    && V.RE_OTAZKA.test('Otázka pro Alberta: poslat návrh?') && V.RE_OTAZKA.test('Otázka na cenu: cena webu') && !V.RE_OTAZKA.test('Odpověď: Otázka pro Alberta'),
    'otazník na konci věty, ne v odkazu; začátek otázky automatizace (91c14, 91c15)');
  over('FZ9f', V.RE_NENI_ODPOVED.test('Dovolání (PavelB): Chce web: zavolá zítra') && V.RE_NENI_ODPOVED.test('Poznámka (Martina): volat v pondělí')
    && V.RE_NENI_ODPOVED.test('Naplánovaný hovor hotový (Eva): hotovo') && !V.RE_NENI_ODPOVED.test('Ano, pošli.') && V.RE_ROZHODNUTO.test('Albert rozhodl (živá session): pošli.'),
    'co odpovědí není (hovor, poznámka, kalendář) a zápis rozhodnutí (91c3, 91c4, 91c10)');
}

/* ---------- FZ10: demo mock zpravyPriznaky (jen super admin, ukázková vlákna 6 a 7, hledání ve starší zprávě) ---------- */
const A = 'demo-1-test', P = 'demo-2-test', M = 'demo-4-test';
{
  over('FZ10a', (await chyba(() => mockApi.zpravyPriznaky(P, null))) === 'Filtry zpráv vidí jen super admin.'
    && (await chyba(() => mockApi.zpravyPriznaky(P, 'faktura'))) === 'Filtry zpráv vidí jen super admin.', 'Volající příznaky nedostane (ani s hledáním)');
  await mockApi.superKlientiOdznaky(A);   // ukázkový super klient 95 a jeho návrh ke schválení
  const j = await mockApi.zpravyPriznaky(A, null);
  over('FZ10b', j.verze === 91 && j.hledani === null && Array.isArray(j.ceka) && Array.isArray(j.email) && Array.isArray(j.znovu), 'tvar odpovědi', JSON.stringify(j));
  over('FZ10c', j.ceka.includes(6) && j.email.includes(6) && !j.znovu.includes(6), 'vlákno 6: otázka automatizace bez odpovědi (čeká na vstup, e-mail)', JSON.stringify(j));
  over('FZ10d', j.znovu.includes(7) && j.email.includes(7) && !j.ceka.includes(7), 'vlákno 7: znovu poslaný návrh (znovu poslané, e-mail)', JSON.stringify(j));
  over('FZ10e', j.ceka.includes(2) && j.email.includes(2) && !j.ceka.includes(1) && j.email.includes(4), 'vlákno 2: poslední slovo s otazníkem a „maily“; 1 bez otázky; systémové 4 Albertovi', JSON.stringify(j));
  const t95 = (await mockApi.listThreads(A)).find((t) => t.kontakt_id === 95);
  over('FZ10f', !!t95 && j.ceka.includes(t95.id) && j.email.includes(t95.id), 'vlákno super klienta s návrhem ke schválení: čeká na vstup a e-mail', JSON.stringify(t95));
  const h = await mockApi.zpravyPriznaky(A, '  nízkém rozlišení ');
  over('FZ10g', JSON.stringify(h.hledani) === '[1]', 'hledání najde text ve starší zprávě vlákna (náhled ho nemá)', JSON.stringify(h.hledani));
  over('FZ10h', JSON.stringify((await mockApi.zpravyPriznaky(A, 'mlýnek')).hledani) === '[6]', 'hledání ve jménu klienta bez ohledu na velikost písmen');
  const m = await mockApi.zpravyPriznaky(M, 'POZOR');
  over('FZ10i', !m.email.includes(4) && !m.ceka.includes(4) && !(m.hledani ?? []).includes(4), 'systémové vlákno jiný super admin než Albert nevidí ani ve filtrech');
  over('FZ10j', /moc dlouhý/.test(await chyba(() => mockApi.zpravyPriznaky(A, 'x'.repeat(201)))), 'hledaný text přes 200 znaků odmítnut');
  const n2 = hacek.kontrolaNavrh(95, 'Re: Doplnění', 'Posílám znovu odkaz.');
  const j2 = await mockApi.zpravyPriznaky(A, null);
  over('FZ10k', typeof n2 === 'number' && j2.znovu.includes(t95.id), 'nová verze návrhu (nahrazuje starší) je znovu poslané', JSON.stringify({ n2, z: j2.znovu }));
}

/* ---------- FZ11: demo mock kontaktKarta (řádek jako Kontakty, Volající jen svého) ---------- */
{
  const radek = async (tok, kid) => {
    const k = (await mockApi.listKontakty(tok, { search: null, limit: 500 })).rows.find((r) => r.id === kid);
    return k;
  };
  const kA = await mockApi.kontaktKarta(A, 22);
  over('FZ11a', JSON.stringify(kA) === JSON.stringify(await radek(A, 22)), 'Albert: řádek kontaktu jako v Kontaktech', JSON.stringify(kA).slice(0, 200));
  const kP = await mockApi.kontaktKarta(P, 9);
  over('FZ11b', JSON.stringify(kP) === JSON.stringify(await radek(P, 9)) && kP.skryto === false, 'Volající u svého klienta: jeho řádek z Kontaktů, celý');
  const cizi = await chyba(() => mockApi.kontaktKarta(P, 22));
  const nic = await chyba(() => mockApi.kontaktKarta(P, 99999));
  over('FZ11c', cizi === 'Profil klienta otevřeš jen u svého klienta.' && nic === cizi, 'Volající u cizího i neexistujícího klienta stejnou větou', `${cizi} | ${nic}`);
  over('FZ11d', (await chyba(() => mockApi.kontaktKarta(A, 99999))) === 'Kontakt id=99999 neexistuje.', 'super admin u neexistujícího kontaktu');
  over('FZ11e', (await mockApi.kontaktKarta(M, 9)).smi_upravit === true && (await mockApi.kontaktKarta(M, 9)).skryto === false, 'super admin vidí cizího klienta celého');
}

/* ---------- FZ12: co supabase.ts posílá serveru ---------- */
{
  odeslano.length = 0;
  await supabaseApi.zpravyPriznaky('tok', '  faktura ');
  await supabaseApi.zpravyPriznaky('tok', '   ');
  await supabaseApi.zpravyPriznaky('tok');
  over('FZ12a', odeslano.length === 3 && odeslano.every((o) => o.url.endsWith('/rest/v1/rpc/zpravy_priznaky'))
    && JSON.stringify(odeslano.map((o) => o.body)) === JSON.stringify([{ p_token: 'tok', p_hledat: 'faktura' }, { p_token: 'tok', p_hledat: null }, { p_token: 'tok', p_hledat: null }]),
    'zpravy_priznaky s oříznutým hledáním (prázdné = null)', JSON.stringify(odeslano));
  odeslano.length = 0;
  odpovedServeru = () => new Response('{"id": 22, "name": "X"}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  const k = await supabaseApi.kontaktKarta('tok', 22);
  over('FZ12b', k.id === 22 && odeslano.length === 1 && odeslano[0].url.endsWith('/rest/v1/rpc/kontakt_karta')
    && JSON.stringify(odeslano[0].body) === JSON.stringify({ p_token: 'tok', p_kontakt_id: 22 }), 'kontakt_karta s číslem kontaktu', JSON.stringify(odeslano));
  odpovedServeru = () => new Response('{"code": "PGRST202", "message": "Could not find the function"}', { status: 404, headers: { 'Content-Type': 'application/json' } });
  over('FZ12c', (await chyba(() => supabaseApi.zpravyPriznaky('tok', null))) === BEZ_091_FILTRY && (await chyba(() => supabaseApi.kontaktKarta('tok', 1))) === BEZ_091_KARTA
    && /migraci 091/.test(BEZ_091_FILTRY) && /migraci 091/.test(BEZ_091_KARTA), 'server bez 091: srozumitelná věta, ne PGRST202');
  odpovedServeru = () => new Response('{"code": "P0001", "message": "Profil klienta otevřeš jen u svého klienta."}', { status: 400, headers: { 'Content-Type': 'application/json' } });
  over('FZ12d', (await chyba(() => supabaseApi.kontaktKarta('tok', 1))) === 'Profil klienta otevřeš jen u svého klienta.', 'věta serveru projde doslova');
}

/* ---------- FZ13: brána jména (super admin každého, Volající jen svého) vykreslená přes react-dom/server ---------- */
{
  over('FZ13a', jmenoKlikatelne('super_admin', false) && jmenoKlikatelne('admin', true) && !jmenoKlikatelne('admin', false) && !jmenoKlikatelne('caller', true)
    && !jmenoKlikatelne(null, true), 'kdo smí otevřít profil ze jména');
  const kresli = (role, props) => {
    if (role) localStorage.setItem(LS_SESSION, JSON.stringify({ token: 'demo-2-x', user_id: 2, display_name: 'X', role }));
    else localStorage.removeItem(LS_SESSION);
    return renderToStaticMarkup(createElement(AuthProvider, null, createElement(KlientJmeno, props)));
  };
  const svuj = { id: 9, name: 'Chata Jizerky', skryto: false };
  const cizi = { id: 22, name: 'Roubenka Mlýnek', skryto: true };
  const vA = kresli('admin', { kontaktId: 9, kontakt: svuj, jmeno: 'Chata Jizerky' });
  const vB = kresli('admin', { kontaktId: 22, kontakt: cizi, jmeno: 'Roubenka Mlýnek' });
  const vC = kresli('super_admin', { kontaktId: 22, kontakt: cizi, jmeno: 'Roubenka Mlýnek' });
  const vD = kresli('admin', { kontaktId: 22, jmeno: 'Roubenka Mlýnek' });
  const vE = kresli('admin', { kontaktId: 9, jmeno: 'Chata Jizerky', vlastni: true });
  const vF = kresli(null, { kontaktId: 9, jmeno: 'Chata Jizerky', vlastni: true });
  const vG = kresli('super_admin', { kontaktId: null, jmeno: 'bez čísla' });
  const tlacitko = (h) => /^<button type="button" class="klient-odkaz[^"]*" data-klient="\d+" title="[^"]+">/.test(h) && h.includes(`title="${KARTA_TITULEK}"`);
  over('FZ13b', tlacitko(vA) && tlacitko(vC) && tlacitko(vE), 'tlačítko: Volající u svého klienta, super admin u cizího', `${vA} | ${vC} | ${vE}`);
  over('FZ13c', vB === '<span>Roubenka Mlýnek</span>' && vD === '<span>Roubenka Mlýnek</span>' && vF === '<span>Chata Jizerky</span>' && vG === '<span>bez čísla</span>',
    'obyčejný text: cizí klient Volajícího (i bez řádku), nepřihlášený, bez čísla kontaktu', `${vB} | ${vD} | ${vF} | ${vG}`);
  localStorage.removeItem(LS_SESSION);
}

/* ---------- FZ14: řada filtrů ---------- */
{
  const f = { ...F.FILTR_VYCHOZI, ceka: true };
  const pocty = { superKlienti: 1, ceka: 3, email: 2, nove: 2, znovu: 1 };
  const z = renderToStaticMarkup(createElement(FiltryZprav, { filtr: f, onFiltr: () => {}, pocty, stranka: 'zpravy', zobrazeno: 3, celkem: 10 }));
  const n = renderToStaticMarkup(createElement(FiltryZprav, { filtr: F.FILTR_VYCHOZI, onFiltr: () => {}, pocty, stranka: 'navrhy', zobrazeno: 4, celkem: 4 }));
  over('FZ14a', z.includes('>E-mail 2<') && z.includes('filtr-zprav-email') && !n.includes('filtr-zprav-email') && z.includes('>Čeká na vstup 3<') && z.includes('>Znovu poslané 1<')
    && !z.includes('Pavel') && !n.includes('Pavel') && !z.includes('filtr-zprav-moje') && !n.includes('filtr-zprav-moje'),
    'Zprávy mají E-mail, Ke schválení ne; počty u tlačítek; předvolba Pavel nikde, „Jen moji“ jen se serverem 097', z.slice(0, 300));
  over('FZ14b', z.includes('Zrušit filtry') && !n.includes('Zrušit filtry') && z.includes('Zobrazeno 3 z 10.') && /aria-pressed="true"[^>]*>Čeká na vstup/.test(z.replace(/title="[^"]*"/g, '')),
    'Zrušit filtry a věta „Zobrazeno“ jen se zapnutým filtrem; zapnutý filtr je stisknutý');
  // 097: Ke schválení se serverem 097 má jako první pilulku „Jen moji super klienti a mých volajících“, výchozí stisknutou
  const m = renderToStaticMarkup(createElement(FiltryZprav, { filtr: F.FILTR_VYCHOZI_NAVRHY, onFiltr: () => {}, pocty: { ...pocty, moje: 2 }, stranka: 'navrhy',
    zobrazeno: 2, celkem: 4, mojeDostupne: true }));
  const mz = renderToStaticMarkup(createElement(FiltryZprav, { filtr: { ...F.FILTR_VYCHOZI, moje: true }, onFiltr: () => {}, pocty, stranka: 'zpravy',
    zobrazeno: 3, celkem: 3, mojeDostupne: true }));
  const bez = m.replace(/title="[^"]*"/g, '');
  // ⚠ 099 (Albert 1. 12. 2026): pilulka se jmenuje „Jen moji klienti a mých volajících“ (filtruje i obyčejné klienty podle Volajících)
  over('FZ14c', /aria-pressed="true"[^>]*>Jen moji klienti a mých volajících 2</.test(bez) && bez.indexOf('filtr-zprav-moje') < bez.indexOf('filtr-zprav-superKlienti')
    && m.includes('Zrušit filtry') && m.includes('Zobrazeno 2 z 4.') && !mz.includes('Jen moji'),
    '„Jen moji“ první a stisknutá, Zrušit filtry a „Zobrazeno 2 z 4“ ukážou cestu ke všemu; Zprávy ho nekreslí', bez.slice(0, 400));
  // ⚠ Albert 1. 12. 2026 ~20:45: Albertova výchozí řada (FILTR_VYCHOZI): „Jen moji“ první, nestisknutá s počtem, bez Zrušit filtry
  const ma = renderToStaticMarkup(createElement(FiltryZprav, { filtr: F.FILTR_VYCHOZI, onFiltr: () => {}, pocty: { ...pocty, moje: 2 }, stranka: 'navrhy',
    zobrazeno: 4, celkem: 4, mojeDostupne: true })).replace(/title="[^"]*"/g, '');
  over('FZ14d', /aria-pressed="false"[^>]*>Jen moji klienti a mých volajících 2</.test(ma) && ma.indexOf('filtr-zprav-moje') < ma.indexOf('filtr-zprav-superKlienti')
    && !ma.includes('Zrušit filtry') && !ma.includes('Zobrazeno'),
    'Albertova výchozí řada: „Jen moji“ první a nestisknutá (zapne ji klik), bez Zrušit filtry a věty „Zobrazeno“', ma.slice(0, 400));
}

/* ---------- FZ16: DEMO mock „Jen moji“ (097) ---------- */
{
  // super klient 95 (ukázka mocku) označila Petra, Volající pod Albertem: pro Alberta můj, pro Mikuláše ne; obyčejný klient 9 pro oba
  await mockApi.kontrolaNastav('demo-1-test', 9, true);
  hacek.kontrolaNavrh(9, 'Re: Obyčejný klient 097', 'Dobrý den,\n\nposílám návrh.');
  const a = await mockApi.keSchvaleni('demo-1-test');
  const m = await mockApi.keSchvaleni('demo-4-test');
  const pol = (ks, kid) => ks.navrhy.find((x) => x.kontakt.id === kid);
  const pa = await mockApi.keSchvaleniPocet('demo-1-test');
  const pm = await mockApi.keSchvaleniPocet('demo-4-test');
  over('FZ16a', pol(a, 95)?.muj_super_klient === true && pol(m, 95)?.muj_super_klient === false && pol(m, 9)?.muj_super_klient === false
    && pol(m, 95) !== undefined, 'DEMO: super klient Petry je Albertův, ne Mikulášův; Mikuláš ho ve Ke schválení vidí (097: všechny návrhy)',
    JSON.stringify({ a95: pol(a, 95)?.muj_super_klient, m95: pol(m, 95)?.muj_super_klient }));
  // ⚠ 099: obyčejný klient 9 (volala mu Petra, Volající pod Albertem) je ve „Jen moji“ jen Albertův, Mikulášovi chybí i on
  const cekaMuj = (ks) => ks.navrhy.filter((x) => x.navrh.stav === 'ceka' && x.muj).length;
  over('FZ16b', pa.pocet_moje === pa.pocet_ceka && pm.pocet_moje === pm.pocet_ceka - 2 && F.mojeDostupne(m.navrhy)
    && m.pocet_moje === pm.pocet_moje && pm.pocet_moje === cekaMuj(m) && pa.pocet_moje === cekaMuj(a),
    'DEMO: pocet_moje bez cizího super klienta i bez obyčejného klienta jiného týmu (099); seznam i pilulka stejně', JSON.stringify({ pa, pm }));
  // ⚠ 099 večer (Albert 1. 12. 2026: „No super clients are under me“): super klient 95 (označila Petra pod Albertem) je bez vlastníka,
  // ve „Jen moji“ ho má Albert (rozhoduje o něm)
  over('FZ16c', pol(a, 9)?.muj === true && pol(m, 9)?.muj === false && pol(a, 95)?.muj === true && pol(m, 95)?.muj === false
    && 'vlastnik' in (pol(a, 95)?.super_klient ?? {}) && pol(a, 95)?.super_klient?.vlastnik === null && pol(a, 95)?.super_klient?.oznacil === 'Petra'
    && pol(a, 95)?.super_klient?.volal_prvni === 'Petra',
    'DEMO 099: muj u každé položky; super klient 95 (označila Albertova Volající Petra) je bez vlastníka a ve „Jen moji“ Albertův, volala mu Petra',
    JSON.stringify({ a9: pol(a, 9)?.muj, m9: pol(m, 9)?.muj, sk: pol(a, 95)?.super_klient }));
}

/* ---------- FZ17: vlastník super klienta = kdo ho označil (migrace 099, Albert 1. 12. 2026) ---------- */
{
  // čisté pomocníky: filtr bere muj, bez něj po staru (097); řádek „Super klient: … · Volal(a): …“ jen se serverem 099
  const sk = { chce_nahled: true, faze: 'ceka_na_zadani', faze_text: 'x' };
  over('FZ17a', !F.navrhMuj({ super_klient: null, muj_super_klient: false, muj: false }) && F.navrhMuj({ super_klient: null, muj_super_klient: false, muj: true })
    && F.navrhMuj({ super_klient: sk, muj_super_klient: true, muj: true }) && !F.navrhMuj({ super_klient: sk, muj_super_klient: false, muj: false })
    && F.navrhMuj({ super_klient: null, muj_super_klient: false }) && F.mojeDostupne([{ muj: false }]) && !F.mojeDostupne([{}]),
    '„Jen moji klienti a mých volajících“: muj ze serveru rozhoduje i u obyčejného klienta; bez muj (server 097) obyčejný klient zůstane');
  over('FZ17b', SK.vlastnikRadek({ vlastnik: 'Mikuláš', oznacil: 'Mikuláš', volal_prvni: 'SimonD' }) === 'Super klient: Mikuláš (označil/a Mikuláš) · Volal(a): SimonD'
    && SK.vlastnikRadek({ vlastnik: 'PavelB', oznacil: 'VeraB', volal_prvni: null }) === 'Super klient: PavelB (označil/a VeraB)'
    && SK.vlastnikRadek({ vlastnik: null, oznacil: 'X' }) === 'Super klient: bez vlastníka (označil/a X)' && SK.vlastnikRadek({ oznacil: 'X' }) === ''
    && SK.vlastnikRadek(null) === ''
    && SK.detailVlastnik({ oznacen: true, odpovedny: 'Albert', oznacil: 'Petra', volal_prvni: 'Petra' }) === 'Super klient: Albert (označil/a Petra) · Volal(a): Petra'
    && SK.detailVlastnik({ oznacen: true, odpovedny: 'Albert', vlastnik: null, oznacil: 'Petra', volal_prvni: 'Petra' }) === 'Super klient: bez vlastníka (označil/a Petra) · Volal(a): Petra'
    && SK.detailVlastnik({ oznacen: true, odpovedny: 'Mikuláš', vlastnik: 'Mikuláš', oznacil: 'Mikuláš', volal_prvni: null }) === 'Super klient: Mikuláš (označil/a Mikuláš)'
    && SK.detailVlastnik({ oznacen: true, odpovedny: 'Albert', oznacil: 'Petra' }) === '' && SK.detailVlastnik({ oznacen: false, odpovedny: 'Albert', volal_prvni: null }) === '',
    'řádek vlastníka: kdo označil a kdo volal první, bez vlastníka „bez vlastníka“ (099 večer); server bez 099 (bez klíče vlastnik či volal_prvni) ani neoznačený klient řádek nemá');
  // DEMO mock: Mikuláš (4) označí Petřina klienta 7 (Petra je Volající pod Albertem): vlastník i schvalovatel Mikuláš, „Jen moji“ jen jemu
  const idN = hacek.superOznacZa(7, 4, 'Re: Návrh webu (099)');
  const a = await mockApi.keSchvaleni('demo-1-test');
  const m = await mockApi.keSchvaleni('demo-4-test');
  const p7a = a.navrhy.find((x) => x.navrh.id === idN);
  const p7m = m.navrhy.find((x) => x.navrh.id === idN);
  over('FZ17c', idN !== null && p7m?.muj === true && p7m?.muj_super_klient === true && p7a?.muj === false && p7a?.muj_super_klient === false
    && p7m?.super_klient?.vlastnik === 'Mikuláš' && p7m?.super_klient?.oznacil === 'Mikuláš' && p7m?.super_klient?.volal_prvni === 'Petra'
    && p7m?.schvalovatel === 'Mikuláš',
    'DEMO: Mikuláš označí klienta Albertovy Volající: patří Mikulášovi (schvaluje on), Albertovi ve „Jen moji“ ne; volala mu Petra',
    JSON.stringify({ p7m: p7m && { muj: p7m.muj, sk: p7m.super_klient, schv: p7m.schvalovatel }, a: p7a?.muj }));
  const dm = await mockApi.superKlientDetail('demo-4-test', 7);
  const dp = await mockApi.superKlientDetail('demo-2-test', 7);
  over('FZ17d', dm.odpovedny === 'Mikuláš' && dm.oznacil === 'Mikuláš' && dm.volal_prvni === 'Petra' && dp.viditelne === true && dp.odpovedny === 'Mikuláš'
    && !('volal_prvni' in dp),
    'DEMO detail: vlastník Mikuláš, volala Petra; Volající Petra vidí vlastníka, kdo volal první ne (hovory kolegů, 045)', JSON.stringify({ dm, dp }));
  // uložení znovu jiným super adminem (Albert) vlastníka nemění
  await mockApi.superKlientNastav('demo-1-test', 7, true, false);
  over('FZ17e', (await mockApi.superKlientDetail('demo-1-test', 7)).odpovedny === 'Mikuláš'
    && (await mockApi.keSchvaleni('demo-4-test')).navrhy.find((x) => x.navrh.id === idN)?.muj === true,
    'DEMO: uložení znovu Albertem vlastníka (Mikuláš) nemění');
  // neoznačený klient: náhled vlastníka pro přihlášeného (super admin on sám, Volající jeho super admin)
  over('FZ17f', (await mockApi.superKlientDetail('demo-4-test', 9)).odpovedny === 'Mikuláš' && (await mockApi.superKlientDetail('demo-1-test', 9)).odpovedny === 'Albert'
    && (await mockApi.superKlientDetail('demo-2-test', 9)).odpovedny === 'Albert', 'DEMO: u neoznačeného klienta vlastník = kdo by ho teď označil');
  // ⚠ Albert 1. 12. 2026 ~20:45 („by default for me the filter should be off. I should see all the super clients by default.“):
  // Albertova výchozí stránka (bez „Jen moji“) ukáže i Mikulášova super klienta 7 a pilulka počítá všechny čekající (pocet_ceka),
  // tolik čekajících karet stránka ukáže; Mikuláš dál výchozí „Jen moji“ a pocet_moje
  const a2 = await mockApi.keSchvaleni('demo-1-test');
  const m2 = await mockApi.keSchvaleni('demo-4-test');
  const pa2 = await mockApi.keSchvaleniPocet('demo-1-test');
  const pm2 = await mockApi.keSchvaleniPocet('demo-4-test');
  // ⚠ 103: FZ17g měří stránku a pilulku bez filtru „Jen super klienti“ (server bez 103, staré klíče pilulky); s 103 FZ17h
  const vychoziStranka = (ks, uid, bezni = false) => F.filtrujNavrhy(ks.navrhy, F.filtrZAdresy(new URLSearchParams(''),
    { email: false, moje: F.mojeDostupne(ks.navrhy), mojeVychozi: F.mojeVychoziPro(uid), vlastnik: F.vlastniciNavrhu(ks.navrhy).dostupne, bezni }));
  const cekaV = (r) => r.filter((x) => x.navrh.stav === 'ceka').length;
  const stare = (k) => ({ pocet_ceka: k.pocet_ceka, pocet_moje: k.pocet_moje });
  const va = vychoziStranka(a2, 1);
  const vm = vychoziStranka(m2, 4);
  over('FZ17g', va.length === a2.navrhy.length && va.some((x) => x.navrh.id === idN) && pa2.pocet_moje < pa2.pocet_ceka
    && SK.pocetCeka(stare(pa2), F.mojeVychoziPro(1)) === pa2.pocet_ceka && cekaV(va) === pa2.pocet_ceka
    && vm.length < m2.navrhy.length && !vm.some((x) => x.kontakt.id === 95) && SK.pocetCeka(stare(pm2), F.mojeVychoziPro(4)) === pm2.pocet_moje
    && cekaV(vm) === pm2.pocet_moje,
    'DEMO: Albertova výchozí stránka bez „Jen moji“ ukáže všechno (i Mikulášova super klienta) a pilulka počítá všechny čekající; Mikuláš dál jen svoje a pocet_moje',
    JSON.stringify({ pa2, pm2, va: va.length, a: a2.navrhy.length, vm: vm.length, m: m2.navrhy.length }));
  // ⚠ 103 (Albert 1. 12. 2026 ~23:45: „by default they are filtered out“): výchozí stránka jen super klienti (i Mikulášův 7 pro
  // Alberta), pilulka pocet_super_ceka (Albert) a pocet_super_moje (Mikuláš), tolik čekajících karet stránka ukáže
  const va3 = vychoziStranka(a2, 1, true);
  const vm3 = vychoziStranka(m2, 4, true);
  // ⚠ 104: DEMO Mikuláš má zapnuté schvalování týmu (jako na serveru); FZ17h ho měří jako super admina BEZ přepínače (PavelB),
  // schvalování týmu měří FZ20. NAHRAZUJE „Mikulášova pilulka pocet_super_moje“ (bez přepínače platí dál).
  const bezTymu = (k) => ({ ...k, schvaluje_tym: false });
  over('FZ17h', va3.length > 0 && va3.every((x) => x.super_klient !== null) && va3.some((x) => x.navrh.id === idN)
    && va3.length === a2.navrhy.filter((x) => x.super_klient !== null).length
    && SK.pocetCeka(pa2, F.mojeVychoziPro(1)) === pa2.pocet_super_ceka && cekaV(va3) === pa2.pocet_super_ceka
    && vm3.every((x) => x.super_klient !== null && x.muj) && SK.pocetCeka(bezTymu(pm2), F.mojeVychoziPro(4)) === pm2.pocet_super_moje
    && cekaV(vm3) === pm2.pocet_super_moje,
    'DEMO 103: výchozí stránka jen super klienti (Albert všechny, Mikuláš svoje), pilulka počítá totéž (pocet_super_ceka, pocet_super_moje)',
    JSON.stringify({ pa2, pm2, va3: va3.length, vm3: vm3.length }));
}

/* ---------- FZ18: filtry podle vlastníka super klienta (migrace 099 večer, Albert 1. 12. 2026: „make sure that each Pavel and
   Mikuláš can filter out only their super clients, but also Pavel should be able to filter out Mikuláš's super clients and vice
   versa“; „No super clients are under me“) ---------- */
{
  const sk = (vlastnik) => ({ chce_nahled: true, faze: 'ceka_na_zadani', faze_text: 'x', vlastnik, oznacil: 'X', volal_prvni: null });
  const pol = (id, super_klient, muj, stav = 'ceka') => ({ navrh: { id, stav, predmet: 'p', telo: 't', komu: 'k', pripominek: 0, nahrazuje_id: null },
    super_klient, muj, muj_super_klient: !!super_klient && muj, schvalovatel: 'S', gmail_thread_id: null, kontakt: { id, name: 'K' + id } });
  const P = [pol(1, sk('PavelB'), true), pol(2, sk('Mikuláš'), false), pol(3, sk(null), false), pol(4, null, true), pol(5, sk('PavelB'), true, 'schvaleno'),
    pol(6, { chce_nahled: true, faze: 'ceka_na_zadani', faze_text: 'x' }, false)];
  const vl = F.vlastniciNavrhu(P);
  over('FZ18a', JSON.stringify(vl) === JSON.stringify({ jmena: ['Mikuláš', 'PavelB'], bez: true, dostupne: true })
    && JSON.stringify(F.vlastniciNavrhu([pol(4, null, true), pol(6, { chce_nahled: true, faze: 'x', faze_text: 'x' }, false)])) === JSON.stringify({ jmena: [], bez: false, dostupne: false })
    && F.vlastnikKarty(P[2]) === null && F.vlastnikKarty(P[3]) === undefined && F.vlastnikKarty(P[5]) === undefined,
    'vlastníci z karet: jména podle abecedy, bez vlastníka, server bez 099 (bez klíče vlastnik) a obyčejný klient filtry nemají', JSON.stringify(vl));
  const f = (o) => ({ ...F.FILTR_VYCHOZI, ...o });
  over('FZ18b', ids(F.filtrujNavrhy(P, f({ vlastnik: 'PavelB' }))) === '1,5' && ids(F.filtrujNavrhy(P, f({ vlastnik: 'Mikuláš' }))) === '2'
    && ids(F.filtrujNavrhy(P, f({ vlastnik: F.VLASTNIK_ZADNY }))) === '3' && ids(F.filtrujNavrhy(P, f({ vlastnik: 'PavelB', ceka: true }))) === '1'
    && ids(F.filtrujNavrhy(P, f({ moje: true }))) === '1,4,5' && F.pocetZapnutych(f({ vlastnik: 'PavelB' })) === 1 && F.filtrZapnuty(f({ vlastnik: '-' }))
    && F.pocetZapnutych({ superKlienti: false, moje: false, ceka: false, email: false, noveZnovu: 'vse', hledat: '' }) === 0,
    'výběr vlastníka: jen jeho super klienti (Pavel i Mikulášovy), „Bez vlastníka“ jen super klienti bez vlastníka, kombinuje se s ostatními filtry; starý objekt filtru bez klíče nic nezapne');
  const pc = F.poctyNavrhu(P, f({ moje: true }));
  over('FZ18c', pc.vlastnici?.PavelB === 2 && pc.vlastnici?.['Mikuláš'] === 1 && pc.vlastnici?.[F.VLASTNIK_ZADNY] === 1 && pc.moje === 3
    && F.poctyNavrhu(P, f({ vlastnik: 'Mikuláš' })).moje === 3 && F.poctyNavrhu(P, f({ ceka: true })).vlastnici?.PavelB === 1,
    'počty u vlastníků nezávisí na „Jen moji“ (výběr ho vypne) ani na jiném vybraném vlastníkovi, ostatní filtry ano', JSON.stringify(pc));
  const a1 = F.filtrZAdresy(new URLSearchParams('sv=Mikul%C3%A1%C5%A1&moje=0&ceka=1'), { email: false, moje: true, vlastnik: true });
  const a2 = F.filtrZAdresy(new URLSearchParams('sv=Mikul%C3%A1%C5%A1'), { email: false, moje: true, vlastnik: true });
  const a3 = F.filtrZAdresy(new URLSearchParams('sv=Mikul%C3%A1%C5%A1'), { email: false, moje: true });
  const zp = F.filtrDoAdresy(a1, new URLSearchParams('x=1'), { moje: true });
  over('FZ18d', a1.vlastnik === 'Mikuláš' && !a1.moje && a1.ceka && a2.vlastnik === 'Mikuláš' && !a2.moje && a3.vlastnik === null && a3.moje
    && zp.get('sv') === 'Mikuláš' && zp.get('moje') === '0' && zp.get('x') === '1'
    && JSON.stringify(F.filtrZAdresy(zp, { email: false, moje: true, vlastnik: true })) === JSON.stringify(a1)
    && F.filtrZAdresy(new URLSearchParams('sv=-'), { email: false, moje: true, vlastnik: true }).vlastnik === F.VLASTNIK_ZADNY
    && F.filtrZAdresy(new URLSearchParams('sv=' + 'x'.repeat(300)), { email: false, moje: true, vlastnik: true }).vlastnik.length === 100,
    'adresa: sv=<vlastník> (sv=- bez vlastníka) vypne „Jen moji“ a jde přečíst zpátky; stránka bez filtrů vlastníka sv nečte', zp.toString());
  // vykreslení: pilulky hned za „Jen moji“, vybraný stisknutý, „Jen moji“ při výběru vypnutý; Zprávy je nekreslí
  const r = (filtr, stranka = 'navrhy') => renderToStaticMarkup(createElement(FiltryZprav, { filtr, onFiltr: () => {}, pocty: F.poctyNavrhu(P, filtr),
    stranka, zobrazeno: 1, celkem: 6, mojeDostupne: true, vlastnici: vl })).replace(/title="[^"]*"/g, '');
  const h = r(f({ moje: true }));
  const hv = r(f({ vlastnik: 'Mikuláš' }));
  over('FZ18e', /aria-pressed="false"[^>]*data-vlastnik="Mikuláš">Super klienti: Mikuláš 1</.test(h) && /data-vlastnik="PavelB">Super klienti: PavelB 2</.test(h)
    && /data-vlastnik="-">Bez vlastníka 1</.test(h) && h.indexOf('filtr-zprav-moje') < h.indexOf('data-vlastnik="Mikuláš"')
    && h.indexOf('data-vlastnik="-"') < h.indexOf('filtr-zprav-superKlienti')
    && /aria-pressed="true"[^>]*data-vlastnik="Mikuláš"/.test(hv) && /aria-pressed="false"[^>]*>Jen moji klienti a mých volajících/.test(hv)
    && !r(f({}), 'zpravy').includes('data-vlastnik')
    && !renderToStaticMarkup(createElement(FiltryZprav, { filtr: f({}), onFiltr: () => {}, pocty: null, stranka: 'navrhy', zobrazeno: 1, celkem: 1,
      mojeDostupne: true, vlastnici: { jmena: [], bez: false, dostupne: false } })).includes('data-vlastnik'),
    'pilulky „Super klienti: <vlastník>“ a „Bez vlastníka“ za „Jen moji“ s počty, vybraný stisknutý a „Jen moji“ vypnutý; Zprávy ani server bez 099 je nemají', h.slice(0, 600));
  // DEMO: Mikuláš označil 7 (FZ17c), Pavel 095 označí 11, super klient 95 (Petra pod Albertem) je bez vlastníka
  const pavel = hacek.superAdminNavic();
  const idP = hacek.superOznacZa(11, pavel.id, 'Re: Návrh webu (099 večer)');
  const m = await mockApi.keSchvaleni('demo-4-test');
  const pv = await mockApi.keSchvaleni(`demo-${pavel.id}-test`);
  const vm = F.vlastniciNavrhu(m.navrhy);
  const p11 = pv.navrhy.find((x) => x.navrh.id === idP);
  over('FZ18f', idP !== null && JSON.stringify(vm) === JSON.stringify({ jmena: ['Mikuláš', 'Pavel 095'], bez: true, dostupne: true })
    && p11?.super_klient?.vlastnik === 'Pavel 095' && p11?.muj === true && p11?.schvalovatel === 'Pavel 095'
    && F.filtrujNavrhy(pv.navrhy, f({ vlastnik: 'Mikuláš' })).every((x) => x.super_klient?.vlastnik === 'Mikuláš')
    && F.filtrujNavrhy(pv.navrhy, f({ vlastnik: 'Mikuláš' })).length >= 1
    && F.filtrujNavrhy(m.navrhy, f({ vlastnik: 'Pavel 095' })).map((x) => x.kontakt.id).join(',') === '11'
    && F.filtrujNavrhy(m.navrhy, f({ vlastnik: F.VLASTNIK_ZADNY })).map((x) => x.kontakt.id).join(',') === '95',
    'DEMO: Pavel si vyfiltruje Mikulášovy super klienty a Mikuláš Pavlovy; „Bez vlastníka“ = super klient 95 (označila Albertova Volající)',
    JSON.stringify({ vm, p11: p11?.super_klient }));
  const d95 = await mockApi.superKlientDetail('demo-4-test', 95);
  const d9 = await mockApi.superKlientDetail('demo-1-test', 9);
  over('FZ18g', 'vlastnik' in d95 && d95.vlastnik === null && d95.odpovedny === 'Albert' && SK.detailVlastnik(d95) === 'Super klient: bez vlastníka (označil/a Petra) · Volal(a): Petra'
    && d9.vlastnik === null && d9.odpovedny === 'Albert' && (await mockApi.superKlientDetail('demo-4-test', 9)).vlastnik === 'Mikuláš',
    'DEMO detail: super klient bez vlastníka (schvaluje Albert); u neoznačeného klienta Albert vlastníkem není, Mikuláš ano', JSON.stringify({ d95, d9 }));
}

/* ---------- FZ19: Ke schválení napřed jen super klienti, filtr „Běžní klienti“ (migrace 103, Albert 1. 12. 2026 ~23:45: „All the
   architects should get the approval, but make sure that by default they are filtered out, and only if you turn on like the normal
   client filter, you should be able to see the normal clients.“) ---------- */
{
  const bk = (q, o = {}) => F.filtrZAdresy(new URLSearchParams(q), { email: false, moje: true, bezni: true, ...o });
  over('FZ19a', bk('').jenSuper === true && bk('', { mojeVychozi: false }).jenSuper === true && bk('bezni=1').jenSuper === false
    && bk('bezni=0').jenSuper === true && bk('bezni=ano').jenSuper === true && bk('bezni=1&moje=0').moje === false
    && F.filtrZAdresy(new URLSearchParams('bezni=1')).jenSuper === false && F.filtrZAdresy(new URLSearchParams('')).jenSuper === false
    && F.FILTR_VYCHOZI.jenSuper === false,
    'adresa: „Jen super klienti“ výchozí zapnutý pro každého super admina, bezni=1 ho vypne; Zprávy ho nemají (vždy vypnutý)');
  const doA = (f, o = {}) => F.filtrDoAdresy(f, new URLSearchParams('vlakno=3'), { moje: true, bezni: true, ...o }).toString();
  over('FZ19b', doA({ ...F.FILTR_VYCHOZI_NAVRHY, jenSuper: true }) === 'vlakno=3' && doA({ ...F.FILTR_VYCHOZI_NAVRHY, jenSuper: false }) === 'vlakno=3&bezni=1'
    && doA({ ...F.FILTR_VYCHOZI, jenSuper: true }, { mojeVychozi: false }) === 'vlakno=3'
    && doA(F.FILTR_VYCHOZI) === 'vlakno=3&bezni=1&moje=0' && doA(F.FILTR_VYCHOZI, { mojeVychozi: false }) === 'vlakno=3&bezni=1'
    && bk(doA({ ...F.FILTR_VYCHOZI_NAVRHY, jenSuper: false, ceka: true })).jenSuper === false
    && F.filtrDoAdresy({ ...F.FILTR_VYCHOZI, jenSuper: false }, new URLSearchParams('bezni=1')).toString() === '',
    'zápis do adresy: výchozí se nepíše, stisknuté „Běžní klienti“ bezni=1 (i po „Zrušit filtry“), jde přečíst zpátky; Zprávy bezni nepíšou');
  const n = (o) => ({ pripominek: 0, nahrazuje_id: null, predmet: 'Návrh', telo: 'Dobrý den.', komu: 'a@example.cz', ...o });
  const sk = (v) => ({ chce_nahled: true, faze: 'zadani_prijato', faze_text: 'x', vlastnik: v, oznacil: v, volal_prvni: null });
  const P = [
    { navrh: n({ id: 1, stav: 'ceka' }), super_klient: sk('PavelB'), muj: true, muj_super_klient: true, kontakt: { id: 101, name: 'S1' } },
    { navrh: n({ id: 2, stav: 'ceka' }), super_klient: sk('Mikuláš'), muj: false, muj_super_klient: false, kontakt: { id: 102, name: 'S2' } },
    { navrh: n({ id: 3, stav: 'ceka' }), super_klient: null, muj: true, muj_super_klient: false, kontakt: { id: 103, name: 'B1' } },
    { navrh: n({ id: 4, stav: 'schvaleno' }), super_klient: null, muj: false, muj_super_klient: false, kontakt: { id: 104, name: 'B2' } },
  ];
  const fz = (o) => ({ ...F.FILTR_VYCHOZI, ...o });
  const fi = (o) => ids(F.filtrujNavrhy(P, fz(o)));
  over('FZ19c', fi({ jenSuper: true }) === '1,2' && fi({}) === '1,2,3,4' && fi({ jenSuper: true, moje: true }) === '1' && fi({ moje: true }) === '1,3'
    && fi({ superKlienti: true }) === '1,2' && fi({ jenSuper: true, ceka: true }) === '1,2' && fi({ ceka: true }) === '1,2,3'
    && fi({ jenSuper: true, vlastnik: 'Mikuláš' }) === '2' && fi({ vlastnik: 'Mikuláš' }) === '2',
    'filtr: výchozí jen super klienti, „Běžní klienti“ ukáže i ostatní; „Jen moji“, Super klienti, Čeká na vstup a vlastník mají svůj význam dál');
  const pc = (o) => F.poctyNavrhu(P, fz(o));
  over('FZ19d', pc({ jenSuper: true }).bezni === 2 && pc({ jenSuper: true, moje: true }).bezni === 1 && pc({ jenSuper: true, superKlienti: true }).bezni === 0
    && pc({ jenSuper: true, vlastnik: 'PavelB' }).bezni === 0 && pc({ jenSuper: true, ceka: true }).bezni === 1 && pc({}).bezni === 2
    && pc({ jenSuper: true }).superKlienti === 2 && pc({ jenSuper: true }).ceka === 2 && pc({ jenSuper: true }).moje === 1
    && F.pocetZapnutych(fz({ jenSuper: true })) === 1 && F.filtrZapnuty(fz({ jenSuper: true })) && !F.filtrZapnuty(F.FILTR_VYCHOZI),
    'počty: „Běžní klienti“ = kolik e-mailů běžných klientů přidá k ostatním filtrům; „Jen super klienti“ se počítá jako zapnutý filtr',
    JSON.stringify(pc({ jenSuper: true })));
  over('FZ19e', F.skrytoBeznichText(0) === '' && F.skrytoBeznichText(null) === '' && F.skrytoBeznichText(undefined) === ''
    && F.skrytoBeznichText(1) === 'Skryt 1 e-mail běžného klienta. Ukáže ho filtr „Běžní klienti“.'
    && F.skrytoBeznichText(3) === 'Skryty 3 e-maily běžných klientů. Ukáže je filtr „Běžní klienti“.'
    && F.skrytoBeznichText(5) === 'Skryto 5 e-mailů běžných klientů. Ukáže je filtr „Běžní klienti“.'
    && F.skrytoBeznichText(22) === 'Skryto 22 e-mailů běžných klientů. Ukáže je filtr „Běžní klienti“.',
    'věta o skrytých e-mailech běžných klientů (1, 2 až 4, 5 a víc; 0 = žádná)');
  const r = (filtr, o = {}) => renderToStaticMarkup(createElement(FiltryZprav, { filtr, onFiltr: () => {}, pocty: F.poctyNavrhu(P, filtr),
    stranka: 'navrhy', zobrazeno: F.filtrujNavrhy(P, filtr).length, celkem: P.length, mojeDostupne: true, bezniDostupne: true, ...o }));
  const h1 = r(fz({ jenSuper: true }));
  const h2 = r(fz({}));
  const h3 = r(fz({ jenSuper: true }), { stranka: 'zpravy' });
  const h4 = r(fz({ jenSuper: true }), { bezniDostupne: false });
  over('FZ19f', /aria-pressed="false"[^>]*>Běžní klienti 2</.test(h1) && h1.indexOf('filtr-zprav-superKlienti') < h1.indexOf('filtr-zprav-bezni')
    && h1.indexOf('filtr-zprav-bezni') < h1.indexOf('filtr-zprav-ceka') && /data-skryto-bezni[^>]*>Skryty 2 e-maily běžných klientů\. Ukáže je filtr „Běžní klienti“\.</.test(h1)
    && h1.includes('Zobrazeno 2 z 4.') && h1.includes('Zrušit filtry')
    && /aria-pressed="true"[^>]*>Běžní klienti 2</.test(h2) && !h2.includes('data-skryto-bezni')
    && !h3.includes('filtr-zprav-bezni') && !h3.includes('data-skryto-bezni') && !h4.includes('filtr-zprav-bezni') && !h4.includes('data-skryto-bezni'),
    'řada filtrů: „Běžní klienti“ za Super klienti, výchozí nestisknutá s počtem a větou o skrytých; stisknutá bez věty; Zprávy ji nemají', h1.slice(0, 600));
  over('FZ19g', pocetCeka({ pocet_ceka: 9, pocet_moje: 5, pocet_super_ceka: 3, pocet_super_moje: 1, pocet_bezni_ceka: 6, pocet_bezni_moje: 4 }, false) === 3
    && pocetCeka({ pocet_ceka: 9, pocet_moje: 5, pocet_super_ceka: 3, pocet_super_moje: 1, pocet_bezni_ceka: 6, pocet_bezni_moje: 4 }, true) === 1
    && pocetCeka({ pocet_ceka: 9, pocet_moje: 5, pocet_super_ceka: 3 }, true) === 3 && pocetCeka({ pocet_ceka: 9, pocet_moje: 5 }, true) === 5
    && pocetCeka({ pocet_ceka: 9, pocet_moje: 5 }, false) === 9 && pocetCeka({ pocet_ceka: 9, pocet_super_ceka: 0, pocet_super_moje: 0 }, false) === 0
    && SK.pocetBezni({ pocet_bezni_ceka: 6, pocet_bezni_moje: 4 }, false) === 6 && SK.pocetBezni({ pocet_bezni_ceka: 6, pocet_bezni_moje: 4 }, true) === 4
    && SK.pocetBezni({ pocet_ceka: 9 }, true) === null && SK.pocetBezni(null) === null
    && SK.pilulkaTitulek(3, 6) === 'Čeká ke schválení: 3 (super klienti); běžní klienti: 6 (filtr „Běžní klienti“)'
    && SK.pilulkaTitulek(0, 0) === 'Čeká ke schválení: 0 (super klienti)' && SK.pilulkaTitulek(2, null) === 'Čeká ke schválení: 2',
    'pilulka „ke schválení“ (103): jen super klienti (Albert pocet_super_ceka, ostatní pocet_super_moje), server bez 103 po staru; bublina s běžnými klienty');
  // DEMO mock jako server: počty super a běžných klientů zvlášť, součty, seznam i pilulka stejně, sedí s kartami
  const kontrolaPocty = (k, ks) => {
    const ceka = ks.navrhy.filter((x) => x.navrh.stav === 'ceka');
    return k.pocet_ceka === k.pocet_super_ceka + k.pocet_bezni_ceka && k.pocet_moje === k.pocet_super_moje + k.pocet_bezni_moje
      && k.pocet_super_ceka === ceka.filter((x) => x.super_klient !== null).length && k.pocet_bezni_ceka === ceka.filter((x) => x.super_klient === null).length
      && k.pocet_super_moje === ceka.filter((x) => x.super_klient !== null && x.muj).length && k.pocet_bezni_moje === ceka.filter((x) => x.super_klient === null && x.muj).length
      && ['pocet_ceka', 'pocet_moje', 'pocet_super_ceka', 'pocet_super_moje', 'pocet_bezni_ceka', 'pocet_bezni_moje'].every((c) => ks[c] === k[c]);
  };
  const a3 = await mockApi.keSchvaleni('demo-1-test');
  const m3 = await mockApi.keSchvaleni('demo-4-test');
  const pa3 = await mockApi.keSchvaleniPocet('demo-1-test');
  const pm3 = await mockApi.keSchvaleniPocet('demo-4-test');
  over('FZ19h', kontrolaPocty(pa3, a3) && kontrolaPocty(pm3, m3) && pa3.pocet_bezni_ceka >= 1 && pa3.pocet_super_ceka >= 1,
    'DEMO mock jako server 103: počty super a běžných klientů zvlášť, součty, seznam i pilulka stejně a sedí s kartami', JSON.stringify({ pa3, pm3 }));
  const ks = cti('src/pages/KeSchvaleniPage.tsx');
  const app = cti('src/App.tsx');
  const fzz = cti('src/components/FiltryZprav.tsx');
  over('FZ19i', ks.includes('vlastnik: vlastnici.dostupne, bezni: true })') && ks.includes('{ moje, mojeVychozi, bezni: true })') && /\n\s*bezniDostupne\n/.test(ks)
    && app.includes('title={pilulkaTitulek(keSchvaleni, keSchvaleniBezni)}') && app.includes('setBezni(pocetBezni(k, mojeVychozi));')
    && fzz.includes("const skryto = !zpravy && bezniDostupne && filtr.jenSuper ? skrytoBeznichText(pocty?.bezni) : '';"),
    'zapojení: stránka Ke schválení s filtrem „Běžní klienti“ (čte i zapisuje bezni), řada filtrů s větou o skrytých, pilulka s bublinou');
}

/* ---------- FZ20: schvalování týmu (migrace 104, Albert 4. 12. 2026 ~22:25: „Miklas had a request that all of his clients' emails,
   all emails we are sending to his clients, need to be approved by him. So in the for approval section, he should essentially have all
   the clients“): super admin se zapnutým přepínačem (schvaluje_tym) má „Běžní klienti“ výchozí stisknutou, bezni=0 = jen super
   klienti, pilulka počítá super i běžné klienty (pocet_moje); ostatním a serveru bez 104 beze změny ---------- */
{
  over('FZ20a', F.bezniVychoziPro({ schvaluje_tym: true }) === true && F.bezniVychoziPro({ schvaluje_tym: false }) === false
    && F.bezniVychoziPro({}) === false && F.bezniVychoziPro(null) === false && F.bezniVychoziPro(undefined) === false
    && F.bezniVychoziPro({ schvaluje_tym: 'true' }) === false && F.bezniVychoziPro({ schvaluje_tym: 1 }) === false,
    'výchozí stisknutá „Běžní klienti“ jen se schvaluje_tym === true (server bez 104 = ne)');
  const ct = (q, tym, o = {}) => F.bezniPodleTymu(F.filtrZAdresy(new URLSearchParams(q), { email: false, moje: true, bezni: true, ...o }), new URLSearchParams(q), tym);
  over('FZ20b', ct('', true).jenSuper === false && ct('bezni=1', true).jenSuper === false && ct('bezni=0', true).jenSuper === true
    && ct('bezni=ano', true).jenSuper === false && ct('', true).moje === true && ct('moje=0', true).moje === false
    && ct('', true, { mojeVychozi: false }).moje === false && ct('sk=1&ceka=1', true).superKlienti === true && ct('sk=1&ceka=1', true).ceka === true
    && ct('', false).jenSuper === true && ct('bezni=1', false).jenSuper === false && ct('bezni=0', false).jenSuper === true
    && ct('bezni=ano', false).jenSuper === true,
    'adresa: se schvalováním týmu „Běžní klienti“ výchozí stisknutá (bez bezni, i s pokaženou hodnotou), bezni=0 jen super klienti; bez něj jako 103');
  const zt = (f, tym, o = {}) => F.bezniTymDoAdresy(F.filtrDoAdresy(f, new URLSearchParams('vlakno=3'), { moje: true, bezni: true, ...o }), f, tym).toString();
  const zpet = (f, tym, o = {}) => ct(zt(f, tym, o), tym, o);
  const ff = (o) => ({ ...F.FILTR_VYCHOZI_NAVRHY, ...o });
  over('FZ20c', zt(ff({ jenSuper: false }), true) === 'vlakno=3' && zt(ff({ jenSuper: true }), true) === 'vlakno=3&bezni=0'
    && zt(F.FILTR_VYCHOZI, true) === 'vlakno=3&moje=0' && zt(ff({ jenSuper: false, ceka: true }), true) === 'vlakno=3&ceka=1'
    && zt(ff({ jenSuper: false }), false) === 'vlakno=3&bezni=1' && zt(ff({ jenSuper: true }), false) === 'vlakno=3'
    && zpet(ff({ jenSuper: true }), true).jenSuper === true && zpet(ff({ jenSuper: false }), true).jenSuper === false
    && zpet(F.FILTR_VYCHOZI, true).jenSuper === false && zpet(F.FILTR_VYCHOZI, true).moje === false
    && zpet(ff({ jenSuper: true }), false).jenSuper === true && zpet(ff({ jenSuper: false }), false).jenSuper === false,
    'zápis do adresy: se schvalováním týmu se stisknutá nepíše, nestisknutá bezni=0, „Zrušit filtry“ jen moje=0; bez něj jako 103; jde přečíst zpátky');
  const plne = { pocet_ceka: 9, pocet_moje: 5, pocet_super_ceka: 3, pocet_super_moje: 1, pocet_bezni_ceka: 6, pocet_bezni_moje: 4 };
  over('FZ20d', pocetCeka({ ...plne, schvaluje_tym: true }, true) === 5 && pocetCeka({ ...plne, schvaluje_tym: true }, false) === 9
    && pocetCeka({ ...plne, schvaluje_tym: false }, true) === 1 && pocetCeka(plne, true) === 1 && pocetCeka(plne, false) === 3
    && pocetCeka({ pocet_ceka: 9, schvaluje_tym: true }, true) === 9 && pocetCeka({ pocet_ceka: Number.NaN, schvaluje_tym: true }, false) === 0
    && SK.pocetBezni({ ...plne, schvaluje_tym: true }, true) === null && SK.pocetBezni({ ...plne, schvaluje_tym: false }, true) === 4
    && SK.pilulkaTitulek(pocetCeka({ ...plne, schvaluje_tym: true }, true), SK.pocetBezni({ ...plne, schvaluje_tym: true }, true)) === 'Čeká ke schválení: 5',
    'pilulka se schvalováním týmu počítá super i běžné klienty (pocet_moje, Albertovi pocet_ceka), bublina bez věty o běžných; bez něj jako 103');
  // DEMO mock jako server: Mikulášovi zapnuté, Albertovi ne; háček přepne; výchozí stránka i pilulka sedí s kartami
  const m4 = await mockApi.keSchvaleni('demo-4-test');
  const p4 = await mockApi.keSchvaleniPocet('demo-4-test');
  const a4 = await mockApi.keSchvaleniPocet('demo-1-test');
  const vyp = hacek.schvalujeTym?.(4, false);
  const p4v = await mockApi.keSchvaleniPocet('demo-4-test');
  const zap = hacek.schvalujeTym?.(4, true);
  const p4z = await mockApi.keSchvaleniPocet('demo-4-test');
  over('FZ20e', m4.schvaluje_tym === true && p4.schvaluje_tym === true && a4.schvaluje_tym === false && vyp === true && p4v.schvaluje_tym === false
    && zap === true && p4z.schvaluje_tym === true && hacek.schvalujeTym?.(2, true) === false && (await mockApi.keSchvaleniPocet('demo-1-test')).schvaluje_tym === false,
    'DEMO: schvalování týmu zapnuté Mikulášovi (jako server po 104), Albertovi ne; háček ho přepne, Volajícímu ho nezapne', JSON.stringify({ p4, a4, p4v }));
  // obyčejný klient Mikulášova Volajícího Honzy s návrhem ke schválení: výchozí stránka ho ukáže a pilulka ho počítá
  const honzuv = hacek.mojeKontaktId?.(3) ?? null;
  if (honzuv !== null) hacek.kontrolaObycejny?.(honzuv);
  const m5 = await mockApi.keSchvaleni('demo-4-test');
  const p5 = await mockApi.keSchvaleniPocet('demo-4-test');
  const vych5 = F.filtrujNavrhy(m5.navrhy, F.bezniPodleTymu(F.filtrZAdresy(new URLSearchParams(''),
    { email: false, moje: F.mojeDostupne(m5.navrhy), mojeVychozi: F.mojeVychoziPro(4), vlastnik: F.vlastniciNavrhu(m5.navrhy).dostupne, bezni: true }),
  new URLSearchParams(''), F.bezniVychoziPro(m5)));
  const ceka5 = vych5.filter((x) => x.navrh.stav === 'ceka').length;
  over('FZ20f', honzuv !== null && vych5.some((x) => x.kontakt.id === honzuv && x.super_klient === null) && vych5.every((x) => x.muj)
    && vych5.some((x) => x.super_klient !== null) && SK.pocetCeka(p5, F.mojeVychoziPro(4)) === p5.pocet_moje && ceka5 === p5.pocet_moje
    && p5.pocet_moje === p5.pocet_super_moje + p5.pocet_bezni_moje && p5.pocet_bezni_moje >= 1 && SK.pocetBezni(p5, true) === null,
    'DEMO: Mikulášova výchozí stránka ukáže jeho super klienty i obyčejného klienta jeho Volajícího, pilulka počítá totéž (pocet_moje)',
    JSON.stringify({ honzuv, p5, n: vych5.length, ceka5 }));
  // řada filtrů s výchozím filtrem schvalování týmu: „Běžní klienti“ stisknutá, žádná věta o skrytých
  const fTym = F.bezniPodleTymu(F.filtrZAdresy(new URLSearchParams(''), { email: false, moje: true, bezni: true }), new URLSearchParams(''), true);
  const hT = renderToStaticMarkup(createElement(FiltryZprav, { filtr: fTym, onFiltr: () => {}, pocty: F.poctyNavrhu(m5.navrhy, fTym), stranka: 'navrhy',
    zobrazeno: F.filtrujNavrhy(m5.navrhy, fTym).length, celkem: m5.navrhy.length, mojeDostupne: true, bezniDostupne: true }));
  over('FZ20g', /class="pill-btn sm filtr-zprav-bezni go" aria-pressed="true"/.test(hT) && !hT.includes('data-skryto-bezni')
    && /aria-pressed="true"[^>]*>Jen moji klienti a mých volajících/.test(hT) && F.FILTR_VYSVETLENI.bezni.includes('schvalování týmu'),
    'řada filtrů: se schvalováním týmu „Běžní klienti“ stisknutá, bez věty o skrytých; „Jen moji“ dál zapnutý', hT.slice(0, 500));
  const ks = cti('src/pages/KeSchvaleniPage.tsx');
  const sk = cti('src/superKlient.ts');
  const mk = cti('src/api/mock.ts');
  const iTym = sk.indexOf("  if (k && k.schvaluje_tym === true) return mojeVychozi && cislo(k.pocet_moje) ? k.pocet_moje : cislo(k.pocet_ceka) ? k.pocet_ceka : 0;\n");
  over('FZ20h', ks.includes('  const tym = bezniVychoziPro(data);\n')
    && ks.includes('() => bezniPodleTymu(filtrZAdresy(searchParams, { email: false, moje, mojeVychozi, vlastnik: vlastnici.dostupne, bezni: true }), searchParams, tym),')
    && ks.includes('[searchParams, moje, mojeVychozi, vlastnici.dostupne, tym]')
    && ks.includes('setSearchParams(bezniTymDoAdresy(filtrDoAdresy({ ...f, email: false }, searchParams, { moje, mojeVychozi, bezni: true }), f, tym), { replace: true });')
    && ks.includes('<p className="muted" data-schvaluje-tym>')
    && iTym >= 0 && iTym < sk.indexOf('  if (k && cislo(k.pocet_super_ceka)) return mojeVychozi')
    && sk.includes('  if (k && k.schvaluje_tym === true) return null;\n  if (!k || !cislo(k.pocet_bezni_ceka)) return null;')
    && mk.includes('    schvaluje_tym: kontrolaTymZapnuto.has(user.id),   // 104\n') && mk.includes('const kontrolaTymZapnuto = new Set<number>([4]);'),
    'zapojení: stránka čte i zapisuje výchozí stav schvalování týmu, úvodní věta, pilulka a bublina, DEMO jako server');
}

/* ---------- FZ15: zapojení ve stránkách ---------- */
{
  const zp = cti('src/pages/ZpravyPage.tsx');
  const ks = cti('src/pages/KeSchvaleniPage.tsx');
  const app = cti('src/App.tsx');
  const host = cti('src/components/KartaKlienta.tsx');
  over('FZ15a', /\{isSuper && \(\s*<FiltryZprav/.test(zp) && /if \(!isSuper\) return;\s*const moje = \+\+priznakyCislo\.current;/.test(zp),
    'Zprávy: řada filtrů a dotaz na příznaky jen pro super admina');
  const polozka = zp.slice(zp.indexOf('className="thread-item-open"'), zp.indexOf('</button>', zp.indexOf('className="thread-item-open"')));
  over('FZ15b', polozka.length > 0 && !polozka.includes('KlientJmeno') && (zp.match(/<KlientJmeno/g) ?? []).length === 2,
    'Zprávy: jméno klienta v seznamu i hlavičce, v seznamu mimo tlačítko vlákna (ne tlačítko v tlačítku)');
  over('FZ15c', ks.includes('stranka="navrhy"') && ks.includes('mojeDostupne={moje}')
    && ks.includes('filtrZAdresy(searchParams, { email: false, moje, mojeVychozi, vlastnik: vlastnici.dostupne, bezni: true })')
    && ks.includes('vlastnici={vlastnici}') && ks.includes('vlastniciNavrhu(vsechny)')
    && /<KlientJmeno kontaktId=\{p\.kontakt\.id\} kontakt=\{p\.kontakt\}[^>]*onOtevri=\{onProfil\}/.test(ks)
    && ks.includes('          onSaved={(k) => setProfil(k)}\n'), 'Ke schválení: filtry, jméno otevře profil stránky, detail s onSaved (088)');
  // ⚠ Albert 1. 12. 2026 ~20:45: výchozí „Jen moji“ podle přihlášeného na stránce i v pilulce horní lišty
  over('FZ15h', ks.includes('const mojeVychozi = mojeVychoziPro(session.user_id);')
    && ks.includes('filtrDoAdresy({ ...f, email: false }, searchParams, { moje, mojeVychozi, bezni: true })')
    && app.includes('useKeSchvaleniPocet(session?.token ?? null, !!session && isSuperAdmin(session.role), mojeVychoziPro(session?.user_id))')
    && app.includes('setPocet(pocetCeka(k, mojeVychozi))'),
    'Ke schválení a pilulka: výchozí „Jen moji“ podle přihlášeného (Albertovi vypnutý, pilulka pocet_ceka)');
  over('FZ15d', app.includes('<KartaKlientaHost />') && host.includes('onSaved={(k) => setKarta(k)}') && host.includes("getApi()\n        .kontaktKarta(token, p.kontaktId)"),
    'jeden hostitel detailu v appce, s onSaved, řádek podle čísla (kontakt_karta)');
  for (const [f, n] of [['src/components/prehled/ProklikPanel.tsx', 1], ['src/pages/prehled/ZalozkaVedeni.tsx', 1], ['src/pages/prehled/ObnovyHostingu.tsx', 1],
    ['src/pages/prehled/NastaveniNaklady.tsx', 1], ['src/pages/prehled/Navazani.tsx', 1], ['src/pages/AutomatizacePage.tsx', 2], ['src/pages/StatsPage.tsx', 1],
    ['src/zavolat.tsx', 1]]) {
    over(`FZ15e ${f}`, (cti(f).match(/<KlientJmeno/g) ?? []).length === n, `jméno klienta otevře profil (${n}×)`);
  }
  const pk = cti('package.json');
  over('FZ15g', pk.includes('node tests/filtryzprav.test.mjs'), 'test je v npm test');
}

if (chyby === 0) console.log(`ALL OK (${pocet} kontrol)`);
process.exit(chyby === 0 ? 0 : 1);
