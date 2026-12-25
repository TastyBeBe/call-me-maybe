// Test chování: důležitá zpráva (migrace 121, Albert 25. 12. 2026: „when the caller from from now on loads the website for the first
// time, it will give them this message, and they need to like hit OK that they read it, and then the message disappears“).
//
// Měří pravidla v src/dulezitaZprava.ts (kdy se appka ptá, kdy zprávu ukáže a kdy s ní počká, limit 3 s, OK, víc zpráv za sebou,
// nezapsané potvrzení, odhlášení), demo mock (pro koho zpráva je, pořadí, potvrzení po znovunačtení) a co src/api/supabase.ts posílá
// serveru a dělá bez migrace 121 (fetch je podstrčený). Okno samo proklikává tests/demo-e2e.mjs (blok DZ), pravidla serveru měří
// db/tests migrace 121. Nikdy nesahá na živou DB. Spuštění:
//   node tests/dulezitaZprava.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/dulezitaZprava.test.mjs   (mutace v kopii)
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
const odeslano = [];
let odpoved = { status: 200, telo: '{}' };
globalThis.fetch = async (url, init) => {
  odeslano.push({ url: String(url), body: JSON.parse(init?.body ?? '{}'), keepalive: init?.keepalive });
  return new Response(odpoved.telo, { status: odpoved.status, headers: { 'Content-Type': 'application/json' } });
};

const out = await build({
  stdin: {
    contents: [
      "export * as D from './src/dulezitaZprava.ts';",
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
const dir = mkdtempSync(join(tmpdir(), 'dulezita-zprava-test-'));
writeFileSync(join(dir, 'b.cjs'), out.outputFiles[0].text);
/** Nově načtená appka (stránka po znovunačtení): paměť mocku prázdná, localStorage zůstává. */
const nactiAppku = () => {
  const pozadavek = createRequire(import.meta.url);
  delete pozadavek.cache[join(dir, 'b.cjs')];
  for (const k of Object.keys(pozadavek.cache)) if (k.endsWith('/b.cjs')) delete pozadavek.cache[k];
  return pozadavek(join(dir, 'b.cjs'));
};
const { D, mockApi, supabaseApi } = nactiAppku();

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
const chvili = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// --- p) text a odpověď serveru
over('p1', stejne(D.odstavce('Ahoj,\n\nprvní věta.\r\n  Druhá věta. \n'), ['Ahoj,', 'první věta.', 'Druhá věta.']), 'řádky = odstavce, prázdné se vynechají', JSON.stringify(D.odstavce('Ahoj,\n\nprvní věta.\r\n  Druhá věta. \n')));
over('p2', stejne(D.odstavce('Jeden odstavec <b>bez</b> úprav.'), ['Jeden odstavec <b>bez</b> úprav.']), 'text se nemění, značky zůstanou jako text');
const Z = (id, text = `Zpráva ${id}`) => ({ id, nadpis: 'Důležitá zpráva', text });
over('p3', stejne(D.zpravaZOdpovedi({ verze: 121, zprava: Z(7), zbyva: 2 }), { zprava: Z(7), zbyva: 2 }), 'odpověď serveru se převezme');
over('p4', [null, undefined, '', [], {}, { verze: 121, zprava: null, zbyva: 0 }, { zprava: { id: 'x', text: 'a' } }, { zprava: { id: 1 } }, { zprava: { id: 1, text: '  ' } }]
  .every((v) => stejne(D.zpravaZOdpovedi(v), { zprava: null, zbyva: 0 })), 'nic nebo neznámý tvar = žádná zpráva');
over('p5', D.zpravaZOdpovedi({ zprava: { id: 1, text: 'a' } }).zprava.nadpis === 'Důležitá zpráva', 'bez nadpisu platí výchozí');

// --- o) kdy zpráva počká: otevřené okno, formulář hovoru, rozepsané políčko
const dok = (aktivni = null, okno = false) => ({ activeElement: aktivni, querySelector: () => (okno ? {} : null) });
const pole = (tagName, value = '', type = 'text') => ({ tagName, value, type });
over('o1', !D.jePrace(dok()) && !D.jePrace(dok({ tagName: 'BODY' })), 'volná stránka: zpráva se ukáže');
over('o2', D.jePrace(dok(null, true)), 'otevřené okno nebo formulář: zpráva počká');
let hledano = '';
D.jePrace({ activeElement: null, querySelector: (s) => { hledano = s; return null; } });
over('o3', ['dialog[open]', '[role="dialog"]', '.modal', '.drawer', '.zajem-form'].every((s) => hledano.split(/,\s*/).includes(s)), 'hledají se okna, detail klienta i formulář „Mají zájem“', hledano);
over('o4', D.jePrace(dok(pole('TEXTAREA', 'píšu'))) && D.jePrace(dok(pole('INPUT', 'a'))) && D.jePrace(dok({ tagName: 'DIV', isContentEditable: true })), 'rozepsané políčko: zpráva počká');
over('o5', !D.jePrace(dok(pole('TEXTAREA', ' '))) && !D.jePrace(dok(pole('INPUT', 'on', 'checkbox'))), 'prázdné políčko a zaškrtávátko nevadí');

// --- h) hlídač: kdy se ptá, co ukáže a co udělá OK
/** Hlídač s podstrčeným serverem a hodinami; `odpovedi` = fronta odpovědí dulezitaZpravaMoje (funkce, hodnota nebo chyba). */
function hlidac({ moje = [], precteno = [], prace = () => false, limitMs = 40 } = {}) {
  const s = { ted: 1e12, volani: [], ukazano: [], prace };
  const dalsi = async (fronta) => {
    const o = fronta.length > 1 ? fronta.shift() : fronta[0];
    const v = typeof o === 'function' ? await o() : o;
    if (v instanceof Error) throw v;
    return v ?? { zprava: null, zbyva: 0 };
  };
  s.h = D.vytvorHlidac({
    api: {
      dulezitaZpravaMoje: (t) => { s.volani.push(`moje ${t}`); return dalsi(moje); },
      dulezitaZpravaPrecteno: (t, id) => { s.volani.push(`ok ${id}`); return dalsi(precteno); },
    },
    token: 't', prace: () => s.prace(), ukaz: (v) => s.ukazano.push(v ? `${v.zprava.id}${v.uklada ? ' ukládá' : ''}` : '-'),
    ted: () => s.ted, limitMs,
  });
  return s;
}
const JEDNA = { zprava: Z(1), zbyva: 0 };
const PRVNI = { zprava: Z(1), zbyva: 1 };
const DRUHA = { zprava: Z(2), zbyva: 0 };
const NIC = { zprava: null, zbyva: 0 };

let s = hlidac({ moje: [JEDNA] });
await s.h.zeptat();
over('h1', stejne(s.ukazano, ['1']) && stejne(s.volani, ['moje t']), 'po načtení se zeptá jednou a zprávu hned ukáže', JSON.stringify(s));
await s.h.potvrdit();
over('h2', stejne(s.ukazano, ['1']) && s.volani.length === 1, `OK do ${D.OCHRANA_MS} ms od objevení neplatí`, JSON.stringify(s));
s.ted += D.OCHRANA_MS;
await Promise.all([s.h.potvrdit(), s.h.potvrdit()]);
over('h3', stejne(s.ukazano, ['1', '-']) && stejne(s.volani, ['moje t', 'ok 1']), 'OK zprávu zavře a potvrdí jednou, i po dvojím stisku', JSON.stringify(s));

s = hlidac({ moje: [NIC] });
await s.h.zeptat();
over('h4', s.ukazano.length === 0, 'nic nepřečteného = neukáže se nic');

s = hlidac({ moje: [PRVNI], precteno: [() => chvili(15).then(() => DRUHA), NIC] });
await s.h.zeptat();
s.ted += 5000;
const okPrvni = s.h.potvrdit();
over('h5', stejne(s.ukazano, ['1', '1 ukládá']), 'čeká další: okno zůstane, dokud server potvrzení nevezme', JSON.stringify(s.ukazano));
await s.h.potvrdit();
await okPrvni;
over('h6', stejne(s.ukazano, ['1', '1 ukládá', '2']) && s.volani.length === 2, 'pak hned další zpráva; druhý stisk mezitím nic neposlal', JSON.stringify(s));
await s.h.potvrdit();
over('h7', s.ukazano.length === 3, 'ani u druhé neplatí stisk hned po objevení');
s.ted += 5000;
await s.h.potvrdit();
over('h8', stejne(s.ukazano.slice(3), ['-']) && stejne(s.volani, ['moje t', 'ok 1', 'ok 2']), 'po druhé je konec', JSON.stringify(s));

// server mlčí, spadne nebo odpoví pozdě
s = hlidac({ moje: [() => chvili(90).then(() => JEDNA)] });
await s.h.zeptat();
await chvili(80);
over('h9', s.ukazano.length === 0, 'odpověď po limitu se neukáže', JSON.stringify(s.ukazano));
over('h10', D.CEKANI_MS === 3000 && D.ZNOVU_MS === 600000, 'limit 3 s a nejvýš jeden dotaz za 10 minut');
s = hlidac({ moje: [new Error('Server neodpovídá.')] });
await s.h.zeptat();
over('h11', s.ukazano.length === 0, 'chyba serveru = jako by žádná zpráva nebyla');

// uprostřed práce počká na návrat na Domů, bez dalšího dotazu
let formular = true;
s = hlidac({ moje: [JEDNA], prace: () => formular });
await s.h.zeptat();
s.h.cekajici();
s.h.navrat();
over('h12', s.ukazano.length === 0, 'přes otevřený formulář se neukáže');
formular = false;
s.h.cekajici();
over('h13', stejne(s.ukazano, ['1']) && s.volani.length === 1, 'na Domů s volnou stránkou se ukáže, server se znovu neptá', JSON.stringify(s));

// návrat na Domů: nejvýš jeden dotaz za 10 minut
s = hlidac({ moje: [NIC, JEDNA] });
await s.h.zeptat();
s.ted += D.ZNOVU_MS - 1;
s.h.navrat();
over('h14', s.volani.length === 1, 'do 10 minut se znovu neptá');
s.ted += 1;
s.h.navrat();
s.h.navrat();
await chvili();
over('h15', s.volani.length === 2 && stejne(s.ukazano, ['1']), 'po 10 minutách se zeptá jednou a novou zprávu ukáže', JSON.stringify(s));
s.ted += D.ZNOVU_MS;
s.h.navrat();
await chvili();
over('h16', s.volani.length === 2, 's otevřenou zprávou se neptá');

// čekající zpráva se ukáže, zatímco běží nový dotaz: jeho odpověď ji po OK nevrátí
formular = true;
s = hlidac({ moje: [JEDNA, () => chvili(15).then(() => JEDNA)], precteno: [() => chvili(15).then(() => NIC)], prace: () => formular });
await s.h.zeptat();
formular = false;
s.ted += D.ZNOVU_MS;
s.h.navrat();
s.h.cekajici();
await chvili(25);
s.ted += 5000;
const okJednou = s.h.potvrdit();
s.h.cekajici();
await okJednou;
s.h.cekajici();
over('h23', stejne(s.ukazano, ['1', '-']) && stejne(s.volani, ['moje t', 'moje t', 'ok 1']), 'jedna zpráva se ukáže jednou, i když se na ni server mezitím ptal znovu', JSON.stringify(s));

// potvrzení se nezapsalo: okno zmizí, zpráva se v téhle appce nevrátí a potvrzení se pošle znovu
s = hlidac({ moje: [JEDNA], precteno: [new Error('Server neodpovídá.'), DRUHA] });
await s.h.zeptat();
s.ted += 5000;
await s.h.potvrdit();
over('h17', stejne(s.ukazano, ['1', '-']), 'nezapsané potvrzení okno nedrží', JSON.stringify(s.ukazano));
s.ted += D.ZNOVU_MS;
s.h.navrat();
await chvili(5);
over('h18', stejne(s.volani, ['moje t', 'ok 1', 'moje t', 'ok 1']) && stejne(s.ukazano, ['1', '-', '2']), 'potvrzení se pošle znovu a ukáže se až další zpráva', JSON.stringify(s));
s = hlidac({ moje: [JEDNA], precteno: [new Error('Server neodpovídá.'), JEDNA] });
await s.h.zeptat();
s.ted += 5000;
await s.h.potvrdit();
s.ted += D.ZNOVU_MS;
s.h.navrat();
await chvili(5);
over('h24', stejne(s.ukazano, ['1', '-']), 'potvrzení se nezapsalo ani podruhé: zpráva se v téhle appce stejně nevrátí', JSON.stringify(s));
s = hlidac({ moje: [PRVNI], precteno: [() => new Promise(() => {})] });
await s.h.zeptat();
s.ted += 5000;
await Promise.race([s.h.potvrdit(), chvili(1000)]);
over('h19', stejne(s.ukazano, ['1', '1 ukládá', '-']), 'server po OK mlčí: okno po limitu zmizí', JSON.stringify(s.ukazano));

// zpráva zveřejněná mezi otázkou a OK počká na návrat na Domů, nevyskočí do práce
s = hlidac({ moje: [JEDNA], precteno: [DRUHA] });
await s.h.zeptat();
s.ted += 5000;
await s.h.potvrdit();
over('h20', stejne(s.ukazano, ['1', '-']), 'nová zpráva po posledním OK hned nevyskočí', JSON.stringify(s.ukazano));
s.h.navrat();
over('h21', stejne(s.ukazano, ['1', '-', '2']), 'a ukáže se na Domů', JSON.stringify(s.ukazano));

// odhlášení: pozdní odpověď se jinému člověku neukáže
s = hlidac({ moje: [() => chvili(10).then(() => JEDNA)] });
const dotaz = s.h.zeptat();
s.h.konec();
await dotaz;
over('h22', s.ukazano.length === 0, 'po odhlášení se odpověď zahodí');

// --- m) demo mock: jako na serveru (kdo ji dostane, pořadí, potvrzení), ve výchozím stavu žádná
const P = 'demo-2-t';   // Petra, Volající
const A = 'demo-1-t';   // Albert
over('m1', stejne(await mockApi.dulezitaZpravaMoje(P), NIC), 'bez zapnutí v DEMO žádná zpráva není');
uloziste.set('volacka_demo_dulezita_zprava', '2');
const demo = nactiAppku().mockApi;
const prvni = await demo.dulezitaZpravaMoje(P);
over('m2', prvni.zbyva === 1 && prvni.zprava?.nadpis === 'Důležitá zpráva', 'Volající má dvě, začíná nejstarší', JSON.stringify(prvni));
const SCHVALENO = 'Ahoj, ve formuláři „Mají zájem“ je novinka. Klient se známkou A dostane 2 návrhy webu na míru, klient s hvězdou 4. U áčka můžeš vybrat nejvýš dva typy webu (každý má ukázku), nebo nech „Vyberte za mě“. Áčko proto dávej jen těm úplně nejlepším, běžný zájem je B. Návrhy budou obvykle do týdne, neslibuj je na zítra. Nedohodnutou cenu nech prázdnou.';
over('m3', D.odstavce(prvni.zprava?.text ?? '').join(' ') === SCHVALENO, 'ukázka má schválený text slovo od slova', prvni.zprava?.text);
over('m4', (await demo.dulezitaZpravaMoje(A)).zbyva === 0 && (await demo.dulezitaZpravaMoje(A)).zprava?.id === prvni.zprava?.id, 'zpráva jen pro volající super adminovi nepřijde');
const druha = await demo.dulezitaZpravaPrecteno(P, prvni.zprava.id);
over('m5', druha.zprava?.id !== prvni.zprava.id && druha.zbyva === 0, 'OK vrátí další zprávu', JSON.stringify(druha));
over('m6', stejne(await demo.dulezitaZpravaPrecteno(P, prvni.zprava.id), druha), 'opakované OK nic nezmění');
over('m7', stejne(await demo.dulezitaZpravaPrecteno(A, druha.zprava.id), await demo.dulezitaZpravaMoje(A)) && stejne(await demo.dulezitaZpravaMoje(P), druha), 'potvrzení cizí zprávy se tiše odmítne');
await demo.dulezitaZpravaPrecteno(P, druha.zprava.id);
const poNacteni = nactiAppku().mockApi;
over('m8', stejne(await poNacteni.dulezitaZpravaMoje(P), NIC), 'potvrzené se po znovunačtení nevrátí');
over('m9', (await poNacteni.dulezitaZpravaMoje(A)).zprava?.id === prvni.zprava.id, 'potvrzení platí jen pro toho, kdo ho dal');
over('m10', await poNacteni.dulezitaZpravaMoje('neplatny').then(() => false, (e) => /relace/.test(String(e))), 'bez přihlášení chyba jako na serveru');
uloziste.set('volacka_demo_dulezita_zprava', '1');
over('m11', (await nactiAppku().mockApi.dulezitaZpravaMoje('demo-3-t')).zbyva === 0, 'zapnutá jen jedna');

// --- s) co posílá supabase.ts a server bez migrace 121
odpoved = { status: 200, telo: JSON.stringify({ verze: 121, zprava: Z(5), zbyva: 1 }) };
over('s1', stejne(await supabaseApi.dulezitaZpravaMoje('t'), { zprava: Z(5), zbyva: 1 }) && odeslano.at(-1).url.endsWith('/rpc/dulezita_zprava_moje') && stejne(odeslano.at(-1).body, { p_token: 't' }), 'dulezita_zprava_moje', JSON.stringify(odeslano.at(-1)));
odpoved.telo = '{"verze": 121, "zprava": null, "zbyva": 0, "precteno": true}';
over('s2', stejne(await supabaseApi.dulezitaZpravaPrecteno('t', 5), NIC) && odeslano.at(-1).url.endsWith('/rpc/dulezita_zprava_precteno') && stejne(odeslano.at(-1).body, { p_token: 't', p_zprava_id: 5 }), 'dulezita_zprava_precteno', JSON.stringify(odeslano.at(-1)));
over('s3', odeslano.at(-1).keepalive === true, 'potvrzení dojde, i když člověk appku hned zavře');
odpoved = { status: 404, telo: '{"code":"PGRST202","message":"Could not find the function public.dulezita_zprava_moje(p_token) in the schema cache"}' };
over('s4', stejne(await supabaseApi.dulezitaZpravaMoje('t').catch(String), NIC), 'server bez 121 = žádná zpráva, ne chyba');
odpoved = { status: 400, telo: '{"code":"P0001","message":"Neplatná nebo vypršelá relace. Přihlaste se znovu."}' };
over('s5', await supabaseApi.dulezitaZpravaMoje('t').then(() => false, (e) => /relace/.test(String(e))), 'jiná chyba se nevydává za „žádná zpráva“');

rmSync(dir, { recursive: true, force: true });
if (chyby > 0) {
  console.log(`CHYB: ${chyby} z ${pocet} kontrol`);
  process.exit(1);
}
console.log(`ALL OK (${pocet} kontrol)`);
