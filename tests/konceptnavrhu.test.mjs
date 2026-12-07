// Test chování: koncept návrhu e-mailu v Gmailu (migrace 093, Albert 30. 11. 2026: „…in the for approval section … there should
// be the link for the draft for the email the automation wants to send … they should be able to click on the link … which opens
// the draft, they can directly edit the email in the draft and then send it … if they edit it via the draft in the Gmail and
// send it, it should also like mark it as sent“).
//
// Měří: odkaz na koncept (src/gmail.ts konceptOdkaz), kdy ho karta návrhu ukáže a jakou větu pod ním (src/kontrola.ts
// navrhKoncept, navrhVysledek), kartu NavrhKarta vykreslenou na serveru (react-dom/server) pro super admina, demo mock (odkaz
// u čekajícího návrhu na stránce Ke schválení, po vrácení zmizí) a zapojení (npm test, typy). Pravidla na serveru měří
// db/tests/test_093_koncept_navrhu.sql, automatizaci orchestrator/tests/test_kontrola_koncept.sh. Nikdy nesahá na živou DB
// ani na Gmail. Spuštění:
//   node tests/konceptnavrhu.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/konceptnavrhu.test.mjs   (mutace v kopii)
// Výsledek: řádek „ALL OK (N kontrol)“, jinak řádky „FAIL <id>: <česky> (…)“ a kód 1.

import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.APP_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));

const uloziste = new Map([
  ['volacka_supabase_url', 'https://test.example.invalid'],
  ['volacka_anon_key', 'test-klic'],
  ['volacka_session', JSON.stringify({ token: 'tok', user_id: 1, display_name: 'Albert', role: 'super_admin' })],
]);
globalThis.localStorage = {
  getItem: (k) => (uloziste.has(k) ? uloziste.get(k) : null),
  setItem: (k, v) => uloziste.set(k, String(v)),
  removeItem: (k) => uloziste.delete(k),
  get length() { return uloziste.size; },
  key: (i) => [...uloziste.keys()][i] ?? null,
};
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);
globalThis.fetch = async () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
globalThis.__volackaDemoTest = { volani: [], zpozdeni: () => 0 };

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export * as K from './src/kontrola.ts';",
        "export * as G from './src/gmail.ts';",
        "export { mockApi } from './src/api/mock.ts';",
        "export { NavrhKarta } from './src/components/KontrolaOdpovedi.tsx';",
        "export { AuthProvider } from './src/auth.tsx';",
        "export { renderToStaticMarkup } from 'react-dom/server';",
        "export { createElement } from 'react';",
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
    loader: { '.mp3': 'empty', '.png': 'empty', '.svg': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.PROD': 'false' },
  }).catch((e) => {
    console.log(`FAIL 0: appka nejde sestavit pro test (${String(e.message).split('\n').slice(0, 3).join(' | ')})`);
    process.exit(1);
  });
  const dir = mkdtempSync(join(tmpdir(), 'koncept-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { K, G, mockApi, NavrhKarta, AuthProvider, renderToStaticMarkup, createElement: h } = bundle;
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
const cti = (soubor) => readFileSync(join(ROOT, soubor), 'utf8');
const ODKAZ = 'https://mail.google.com/mail/?authuser=domovwebu%40gmail.com#drafts?compose=18c9a1b2c3d4e5f6';

// --- odkaz na koncept
over('KN1', G.konceptOdkaz('18c9a1b2c3d4e5f6') === ODKAZ, 'odkaz otevře koncept v Gmailu automatizace (authuser, #drafts?compose=id zprávy)',
  G.konceptOdkaz('18c9a1b2c3d4e5f6'));
over('KN2', [null, undefined, '', '  ', 'abc', 'x y z 123', '<script>', 'r-1234567"'].every((x) => G.konceptOdkaz(x) === null),
  'bez platného id zprávy žádný odkaz');

// --- kdy karta odkaz ukáže
const zaklad = {
  id: 7, kontakt_id: 9, stav: 'ceka', stav_text: 'čeká na schválení', druh: 'odpoved', komu: 'a@example.cz', predmet: 'Re: Web',
  telo: 'Dobrý den', priloha_nazev: null, chat_thread_id: 2, zadost_zprava_id: 50, vytvoreno: '2026-11-30T08:41:00Z',
  pripominek: 0, pripomenuto_at: null, rozhodl: null, rozhodnuto_at: null, poznamka: null, odeslat_po: null, odeslano_at: null,
  duvod: null, nahrazen_id: null, nahrazuje_id: null, zastaraly: false, smi_rozhodnout: true,
  koncept_mid: '18c9a1b2c3d4e5f6', koncept_stav: 'zalozen', koncept_duvod: null, upraveno_v_gmailu: false, odeslano_rucne: false,
};
const k1 = K.navrhKoncept(zaklad);
over('KN3', k1?.odkaz === ODKAZ && k1.veta === 'Když ho pošleš z Gmailu, appka ho sama označí jako odeslaný.'
  && K.KONCEPT_TLACITKO === 'Upravit a poslat v Gmailu', 'čekající návrh s konceptem: odkaz a věta o označení odeslaného', JSON.stringify(k1));
over('KN4', K.navrhKoncept({ ...zaklad, stav: 'schvaleno' })?.odkaz === ODKAZ, 'schválený a ještě neodeslaný návrh odkaz má (může odejít z Gmailu hned)');
// ⚠ od migrace 095 (Albert 30. 11. 2026 večer: „any of the super admins can just click on the draft“): odkaz má každý super admin,
// kterému ho server pošle (kontrola_koncept_smi); NAHRAZUJE KN5 „kdo o návrhu nesmí rozhodnout, odkaz nevidí“
over('KN5', K.navrhKoncept({ ...zaklad, smi_rozhodnout: false })?.odkaz === ODKAZ, 'super admin bez práva rozhodnout odkaz má, když ho server pošle (095)');
over('KN26', K.navrhKoncept({ ...zaklad, smi_rozhodnout: false, koncept_mid: null }) === null
  && K.navrhKoncept({ ...zaklad, smi_rozhodnout: false, koncept_mid: null, koncept_stav: 'nejde', koncept_duvod: 'x' }) === null,
  'bez odkazu od serveru (server bez 095): super admin bez práva rozhodnout nedostane ani odkaz, ani matoucí větu');
over('KN6', ['vraceno', 'odesila', 'odeslano', 'nahrazeno', 'zruseno', 'neodeslano', 'chyba'].every((s) => K.navrhKoncept({ ...zaklad, stav: s }) === null),
  'vrácený, odesílaný a skončený návrh odkaz nemá');
const { koncept_mid: _a, koncept_stav: _b, koncept_duvod: _c, upraveno_v_gmailu: _d, odeslano_rucne: _e, ...bez093 } = zaklad;
over('KN7', K.navrhKoncept(bez093) === null, 'server bez migrace 093 (pole chybí): žádný odkaz ani věta');
over('KN8', K.navrhKoncept({ ...zaklad, koncept_mid: null, koncept_stav: null })?.odkaz === null
  && /se připravuje, odkaz na něj tu bude do 15 minut/.test(K.navrhKoncept({ ...zaklad, koncept_mid: null, koncept_stav: null }).veta)
  && /se připravuje/.test(K.navrhKoncept({ ...zaklad, koncept_mid: null, koncept_stav: 'chyba', koncept_duvod: 'Gmail 500' })?.veta ?? ''),
  'koncept se teprve zakládá (nebo založení selhalo): bez odkazu věta, že bude do 15 minut');
const nejde = K.navrhKoncept({ ...zaklad, koncept_mid: null, koncept_stav: 'nejde', koncept_duvod: 'zpráva je na koncept v Gmailu moc velká (velká příloha)' });
over('KN9', nejde?.odkaz === null && /není \(zpráva je na koncept v Gmailu moc velká \(velká příloha\)\); schval ho, nebo vrať s poznámkou tady\./.test(nejde.veta),
  'koncept vědomě nejde: věta s důvodem a co dělat místo toho', JSON.stringify(nejde));
over('KN10', K.navrhKoncept({ ...zaklad, koncept_stav: 'chybi' })?.odkaz === null, 'koncept, který v Gmailu chybí, odkaz nemá');

// --- věta pod odeslaným návrhem
const odesl = { ...zaklad, stav: 'odeslano', odeslano_at: '2026-11-30T13:12:00Z', rozhodnuto_at: '2026-11-30T13:05:00Z' };
over('KN11', K.navrhVysledek({ ...odesl, odeslano_rucne: true, rozhodl: 'odesláno ručně z Gmailu' }) === 'Odesláno ručně z Gmailu 30. 11. 2026 14:12.',
  'koncept poslaný z Gmailu: věta „Odesláno ručně z Gmailu“', K.navrhVysledek({ ...odesl, odeslano_rucne: true, rozhodl: 'odesláno ručně z Gmailu' }));
over('KN12', K.navrhVysledek({ ...odesl, odeslano_rucne: true, rozhodl: 'Mikuláš' }) === 'Odesláno ručně z Gmailu 30. 11. 2026 14:12. Schválil/a Mikuláš 30. 11. 2026 14:05.',
  'schválený a pak poslaný z Gmailu: i kdo schválil', K.navrhVysledek({ ...odesl, odeslano_rucne: true, rozhodl: 'Mikuláš' }));
over('KN13', K.navrhVysledek({ ...odesl, upraveno_v_gmailu: true, rozhodl: 'Albert' }) === 'Schválil/a Albert 30. 11. 2026 14:05. Odesláno 30. 11. 2026 14:12 ve znění upraveném v Gmailu.',
  'upravený v Gmailu a schválený: věta o upraveném znění');
over('KN14', K.navrhVysledek({ ...odesl, rozhodl: 'Albert' }) === 'Schválil/a Albert 30. 11. 2026 14:05. Odesláno 30. 11. 2026 14:12.', 'obyčejné odeslání beze změny');

// --- karta vykreslená pro super admina
const karta = (n) => renderToStaticMarkup(h(AuthProvider, null, h(NavrhKarta, { navrh: n, onZmena: () => {} })));
const html1 = karta(zaklad);
const akce = /<div class="navrh-akce">(.*?)<\/div>/s.exec(html1)?.[1] ?? '';
over('KN15', /<a class="pill-btn" data-koncept-odkaz="true" href="https:\/\/mail\.google\.com\/mail\/\?authuser=domovwebu%40gmail\.com#drafts\?compose=18c9a1b2c3d4e5f6" target="_blank" rel="noreferrer">Upravit a poslat v Gmailu<\/a>/.test(akce)
  && akce.indexOf('Schválit a odeslat') >= 0 && akce.indexOf('Vrátit s poznámkou') < akce.indexOf('Upravit a poslat v Gmailu'),
  'karta: odkaz jako tlačítko v řadě se Schválit a Vrátit (za nimi), v novém okně', akce.slice(0, 400));
over('KN16', html1.includes('<p class="muted navrh-koncept-veta">Když ho pošleš z Gmailu, appka ho sama označí jako odeslaný.</p>'),
  'karta: věta o označení pod tlačítky');
const html2 = karta({ ...zaklad, stav: 'schvaleno', rozhodl: 'Albert', rozhodnuto_at: '2026-11-30T09:00:00Z' });
over('KN17', html2.includes('data-koncept-odkaz') && !html2.includes('Schválit a odeslat'), 'schválený návrh: jen odkaz, bez tlačítek rozhodnutí');
const html3 = karta({ ...zaklad, smi_rozhodnout: false });
over('KN18', html3.includes('data-koncept-odkaz') && html3.includes('navrh-koncept-veta') && !html3.includes('Schválit a odeslat')
  && !html3.includes('Vrátit s poznámkou'), 'super admin bez práva rozhodnout (095): odkaz a věta ano, Schválit a Vrátit ne');
const html4 = karta({ ...zaklad, stav: 'vraceno', rozhodl: 'Albert', rozhodnuto_at: '2026-11-30T09:00:00Z', poznamka: 'Kratší' });
over('KN19', !html4.includes('data-koncept-odkaz') && !html4.includes('navrh-koncept-veta'), 'vrácený návrh: bez odkazu');
const html5 = karta({ ...zaklad, koncept_mid: null, koncept_stav: 'nejde', koncept_duvod: 'velká příloha' });
over('KN20', !html5.includes('data-koncept-odkaz') && html5.includes('navrh-koncept-veta') && html5.includes('velká příloha'), 'koncept nejde: jen věta s důvodem');

// --- demo mock: odkaz na stránce Ke schválení, po vrácení pryč
const A = 'demo-1-test';
await mockApi.kontrolaNastav(A, 9, true);
const n1 = hacek.kontrolaNavrh(9, 'Re: Koncept', 'Dobrý den,\n\nkoncept v Gmailu.');
let ks = await mockApi.keSchvaleni(A);
let p1 = ks.navrhy.find((x) => x.navrh.id === n1)?.navrh;
over('KN21', p1?.koncept_stav === 'zalozen' && G.konceptOdkaz(p1.koncept_mid) !== null && K.navrhKoncept(p1)?.odkaz,
  'DEMO: čekající návrh na stránce Ke schválení má odkaz na koncept', JSON.stringify(p1));
await mockApi.navrhVratit(A, n1, 'Kratší prosím');
const d = await mockApi.kontrolaDetail(A, 9);
const v1 = d.navrhy.find((x) => x.id === n1);
over('KN22', v1?.stav === 'vraceno' && v1.koncept_mid === null && K.navrhKoncept(v1) === null, 'DEMO: po vrácení s poznámkou odkaz zmizí');
// migrace 095: super admin, který o návrhu nesmí rozhodnout (není schvalovatel, Mikuláš ani Albert), dostane odkaz v detailu
// klienta, schválit ani vrátit nesmí a na stránce Ke schválení návrh nevidí (beze změny)
// ⚠ od migrace 097 (Albert 30. 11. 2026 noc: „all the super admins should be able to approve all the emails“) takový super admin
// není: každý aktivní super admin má odkaz, smí schválit a vrátit a na stránce Ke schválení návrh vidí (KN27, KN28 obráceně)
const nu = await mockApi.createUser(A, 'test095-' + Date.now(), 'heslo-095', 'Test 095', 'super_admin', null);
const B = `demo-${nu?.id ?? nu?.user_id}-test095`;
const n2 = hacek.kontrolaNavrh(9, 'Re: Koncept 095', 'Dobrý den,\n\nkoncept pro každého super admina.');
const d2 = await mockApi.kontrolaDetail(B, 9);
const v2 = d2.navrhy.find((x) => x.id === n2);
over('KN27', v2?.smi_rozhodnout === true && G.konceptOdkaz(v2.koncept_mid) !== null && K.navrhKoncept(v2)?.odkaz,
  'DEMO: super admin, který kontrolu nezapnul, má v detailu klienta odkaz na koncept (095) i Schválit a Vrátit (097)', JSON.stringify(v2));
let chyba095 = '';
try { await mockApi.navrhSchvalit(B, n2); } catch (e) { chyba095 = String(e?.message ?? e); }
const ks2 = await mockApi.keSchvaleni(B);
over('KN28', chyba095 === '' && ks2.navrhy.some((x) => x.navrh.id === n2),
  'DEMO: od 097 schválí i super admin, který kontrolu nezapnul, a Ke schválení mu návrh ukáže', chyba095);

// --- zapojení
const komp = cti('src/components/KontrolaOdpovedi.tsx');
const pkg = cti('package.json');
const typy = cti('src/api/types.ts');
over('KN23', komp.includes('const koncept = navrhKoncept(navrh);') && komp.includes('data-koncept-odkaz'), 'karta návrhu bere odkaz z navrhKoncept');
over('KN24', pkg.includes('node tests/konceptnavrhu.test.mjs'), 'test je v npm test');
over('KN25', /koncept_mid\?: string \| null;/.test(typy) && /odeslano_rucne\?: boolean;/.test(typy), 'typ návrhu zná pole konceptu (volitelná, server bez 093)');

console.log(chyby ? `SOME FAILED (${chyby} z ${pocet})` : `ALL OK (${pocet} kontrol)`);
process.exit(chyby ? 1 : 0);
