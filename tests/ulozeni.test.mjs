// Test uložení detailu klienta (migrace 088, Albert 29. 11. 2026: změna jediné věci, jen stav nebo jen poznámka, se „99 %
// of the time can't be saved“, tlačítko má „some requirements“). Super admin (i Albert) uloží stav bez důvodu a Odmítnuto bez
// výběru „Proč návrh odmítl“, Volající dál s nimi, žádné nové právo; tlačítko Uložit změny je vypnuté jen bez změny nebo
// při ukládání, co chybí, řekne věta u tlačítka (ulozeniChybi), klik s chybějícím polem pole zaměří a nic neodešle.
// ⚠ Migrace 089 (Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason. Keep the
// trade-firm zajem consent reason.“): důvod změny stavu nemusí ani Volající u svého klienta (NAHRAZUJE „Volající dál s nimi“
// pro důvod; výběr „Proč návrh odmítl“ mu zůstává povinný); firmu oboru na Mají zájem uloží každý kromě Alberta jen
// s důvodem (U12, U13). Všechny klienty smí každý super admin kromě Kryštofa (U14; server app_smi_upravit_v 089).
//
// Měří DEMO mock (src/api/mock.ts), který musí zrcadlit server (db/migration_088_super_admin_bez_duvodu.sql a od 089
// db/migration_089_volajici_bez_duvodu.sql, testy db/tests/test_088_super_admin_bez_duvodu.sql a
// db/tests/test_089_volajici_bez_duvodu.sql), pomocníky v src/ui.tsx a src/components/DuvodOdmitnuti.tsx a kotvy
// v src/components/KontaktDrawer.tsx a stránkách s detailem. Klikání měří tests/demo-e2e.mjs (bloky U088, T12k). Nikdy
// nesahá na živou DB. Spuštění:
//   node tests/ulozeni.test.mjs            (kořen appky = složka nad tests/)
//   APP_ROOT=/cesta/ke/kopii node tests/ulozeni.test.mjs   (mutace v kopii)
// Výsledek: řádek „ALL OK (N kontrol)", jinak řádky „FAIL <id>: <česky> (…)" a kód 1. Záporné případy ověřují TEXT hlášky.

import { build } from 'esbuild';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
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
// mock čeká 60 až 180 ms na každé volání; test to zkrátí na nulu
const puvodniTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...a) => puvodniTimeout(fn, 0, ...a);

let bundle;
{
  const out = await build({
    stdin: {
      contents: [
        "export { mockApi, zapniDemoObory } from './src/api/mock.ts';",
        "export * as uiModul from './src/ui.tsx';",
        "export * as duvodModul from './src/components/DuvodOdmitnuti.tsx';",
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
    define: { 'import.meta.env.BASE_URL': '"/"' },
  }).catch((e) => {
    console.log(`FAIL 0: appka nejde sestavit pro test (${String(e.message).split('\n').slice(0, 3).join(' | ')})`);
    process.exit(1);
  });
  const dir = mkdtempSync(join(tmpdir(), 'ulozeni-test-'));
  const f = join(dir, 'b.cjs');
  writeFileSync(f, out.outputFiles[0].text);
  bundle = createRequire(import.meta.url)(f);
  rmSync(dir, { recursive: true, force: true });
}
const { mockApi: api, zapniDemoObory, uiModul: U, duvodModul: D } = bundle;

let pocet = 0;
let chyby = 0;
function over(id, podminka, text, detail = '') {
  pocet += 1;
  if (!podminka) {
    chyby += 1;
    console.log(`FAIL ${id}: ${text}${detail ? ` (${detail})` : ''}`);
  }
}
/** Čeká chybu s DŮVODEM (vzor), ne jen jakoukoli chybu. */
async function chyba(id, fn, vzor, text) {
  try {
    await fn();
    over(id, false, text, 'prošlo, mělo selhat');
  } catch (e) {
    over(id, vzor.test(e.message), text, `hláška: ${e.message}`);
  }
}
async function blok(id, fn) {
  try {
    await fn();
  } catch (e) {
    over(id, false, 'blok testu spadl na nečekané chybě', String(e && e.stack));
  }
}
const presne = (t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const cti = (f) => readFileSync(join(ROOT, f), 'utf8');
const bezKomentaru = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const petra = (await api.login('petra', 'volam')).token;      // Volající pod Albertem (id 2)
const albert = (await api.login('admin', 'admin')).token;     // majitel (id 1)
const mikulas = (await api.login('mikulas', 'mikulas')).token; // super admin s plným přístupem (id 4)
const honza = (await api.login('honza', 'volam')).token;      // Volající pod Mikulášem (id 3)
const radek = async (id) => (await api.listKontakty(albert, { limit: 1000 })).rows.find((r) => r.id === id);

/* ---------------- U1–U3) pomocníci: kdo důvod potřebuje a co chybí k uložení ---------------- */
await blok('U1', async () => {
  // ⚠ migrace 089 (Albert 29. 11. 2026 večer): důvod nemusí ani Volající, stavChceDuvod roli nebere (userId, nový stav, segment);
  // NAHRAZUJE „důvod chce jen Volající“ z 088 (stavChceDuvod(userId, role, novy, segment))
  over('U1', U.stavChceDuvod.length === 3 && U.stavChceDuvod(1, 'odmitnuto', 'chata') === false && U.stavChceDuvod(4, 'odmitnuto', 'chata') === false
    && U.stavChceDuvod(2, 'odmitnuto', 'chata') === false && U.stavChceDuvod(3, 'pozdeji', 'architekt') === false
    && U.stavChceDuvod(2, 'nerelevantni', 'autoservis') === false && U.stavChceDuvod(2, null, null) === false
    && U.stavChceDuvod(1, 'zajem', 'autoservis') === false && U.STATUS_DUVOD_MAX === 500,
    'důvod změny stavu nechce appka od nikoho (Volající ani super admin, migrace 089; Albert nikdy), mimo firmu oboru na Mají zájem; nejvýš 500 znaků');
  // výjimka koordinátora S48 (29. 11. 2026, od 089 pro každého kromě Alberta): firma oboru na Mají zájem chce důvod (souhlas
  // s e-mailem)
  over('U1b', U.stavChceDuvod(4, 'zajem', 'autoservis') === true && U.stavChceDuvod(2, 'zajem', 'elektro') === true
    && U.stavChceDuvod(3, 'zajem', 'autoservis') === true
    && U.stavChceDuvod(4, 'nedovolano', 'autoservis') === false && U.stavChceDuvod(2, 'zajem', 'chata') === false
    && U.stavChceDuvod(2, 'zajem', 'architekt') === false && U.stavChceDuvod(2, 'zajem', 'Autoservis') === false
    && U.stavChceDuvod(1, 'zajem', 'stavby') === false
    && U.souhlasOboruZDuvodu('zajem', 'topeni') === true && U.souhlasOboruZDuvodu('zajem', null) === false,
    'firma oboru (rodina obor) na Mají zájem jen s důvodem u Volajícího i super admina; jiný stav, chata, architekt i smetí bez; Albert bez důvodu');
  over('U2a', U.ulozeniChybi({ duvodStavu: false, odmitnuti: null, poleOdmitnuti: 'detail-duvod-vyber' }) === null,
    'nic nechybí = null (tlačítko uloží)');
  const s = U.ulozeniChybi({ duvodStavu: true, odmitnuti: null, poleOdmitnuti: 'detail-duvod-vyber' });
  over('U2b', s?.pole === 'duvod-stavu' && s.napoveda === 'Než uložíš: napiš krátce, proč měníš stav (pole „Proč měníš stav“).'
    && s.kliknuto === 'Neuloženo: napiš krátce, proč měníš stav (pole „Proč měníš stav“). Pak ulož znovu.',
    'chybí důvod změny stavu: věta u tlačítka, hláška po kliku a pole duvod-stavu', JSON.stringify(s));
  const o = U.ulozeniChybi({ duvodStavu: false, odmitnuti: 'Vyber, proč návrh odmítl.', poleOdmitnuti: 'detail-duvod-vyber' });
  over('U2c', o?.pole === 'detail-duvod-vyber' && o.napoveda === 'Než uložíš: vyber, proč návrh odmítl (pole „Proč návrh odmítl“).'
    && o.kliknuto === 'Neuloženo: vyber, proč návrh odmítl (pole „Proč návrh odmítl“). Pak ulož znovu.',
    'chybí výběr „Proč návrh odmítl“: věta, hláška a pole výběru', JSON.stringify(o));
  const ob = U.ulozeniChybi({ duvodStavu: true, odmitnuti: 'Napiš, jaký jiný důvod klient řekl.', poleOdmitnuti: 'detail-duvod-text' });
  over('U2d', ob?.pole === 'detail-duvod-text'
    && ob.napoveda === 'Než uložíš: napiš, jaký jiný důvod klient řekl (pole „Proč návrh odmítl“) a napiš krátce, proč měníš stav (pole „Proč měníš stav“).',
    'chybí obojí: věta jmenuje obě pole v pořadí stránky, zaměří se první (výběr stojí nad důvodem stavu)', JSON.stringify(ob));
  const so = U.ulozeniChybi({ duvodStavu: true, odmitnuti: null, poleOdmitnuti: 'detail-duvod-vyber', souhlasOboru: true });
  over('U2e', so?.pole === 'duvod-stavu'
    && so.napoveda === 'Než uložíš: napiš krátce, proč má firma zájem (pole „Proč měníš stav“): bez důvodu se nezapíše její souhlas s e-mailem a náhled webu jí neodejde.'
    && so.kliknuto === 'Neuloženo: napiš krátce, proč má firma zájem (pole „Proč měníš stav“): bez důvodu se nezapíše její souhlas s e-mailem a náhled webu jí neodejde. Pak ulož znovu.'
    && U.ulozeniChybi({ duvodStavu: false, odmitnuti: null, poleOdmitnuti: 'x', souhlasOboru: true }) === null,
    'firma oboru na Mají zájem bez důvodu: věta řekne proč (souhlas s e-mailem, náhled neodejde)', JSON.stringify(so));
  over('U3', D.duvodChybiPro(D.PRAZDNA_VOLBA, false) === null && D.duvodChybiPro(D.PRAZDNA_VOLBA, true) === 'Vyber, proč návrh odmítl.'
    && D.duvodChybiPro({ duvod: 'jine', text: ' ' }, false) === 'Napiš, jaký jiný důvod klient řekl.'
    && D.duvodChybiPro({ duvod: 'cena', text: '' }, false) === null && D.duvodChybiPro({ duvod: 'cena', text: '' }, true) === null,
    'výběr „Proč návrh odmítl“: super admin (povinne false) bez výběru nic nechybí, vybraný musí být úplný; Volající povinně');
});

/* ---------------- U4–U8) mock = server 088: kdo uloží stav bez důvodu, jen poznámku a s čím ---------------- */
await blok('U4', async () => {
  // Petřin klient s návrhem (Mikuláš ho smí upravit, plný přístup 077); stav napřed, pak zpátky
  const moji = (await api.myKontakty(petra, 500, 0)).rows.filter((r) => r.smi_upravit !== false && r.first_proposal_at && r.status === 'navrh_odeslan');
  if (moji.length < 3) { over('U4', false, `Petra má málo klientů s návrhem (${moji.length}), test by nic neměřil`); return; }
  const [a, b, c] = moji;
  const ok = await api.updateKontakt(mikulas, a.id, { status: 'odmitnuto' });
  over('U4', ok.status === 'odmitnuto' && (await radek(a.id)).status === 'odmitnuto',
    'super admin (Mikuláš) změní stav bez důvodu (migrace 088, jako server)');
  await api.updateKontakt(albert, b.id, { status: 'odmitnuto' });
  over('U4b', (await radek(b.id)).status === 'odmitnuto', 'Albert změní stav bez důvodu (beze změny od 059)');
  await chyba('U6', () => api.updateKontakt(mikulas, c.id, { status: 'odmitnuto', status_duvod: 'a'.repeat(501) }),
    presne('Důvod změny stavu je moc dlouhý: nejvýš 500 znaků.'), 'strop 500 znaků platí i super adminovi');
  await chyba('U6b', () => api.updateKontakt(mikulas, c.id, { status_duvod: 'jen důvod' }),
    presne('Důvod změny stavu (status_duvod) patří jen ke změně stavu (status).'), 'důvod bez změny stavu ani super adminovi');
  await chyba('U6d', () => api.updateKontakt(petra, c.id, { status: 'odmitnuto', status_duvod: 'a'.repeat(501) }),
    presne('Důvod změny stavu je moc dlouhý: nejvýš 500 znaků.'), 'strop 500 znaků platí i Volajícímu');
  over('U5c', (await radek(c.id)).status === 'navrh_odeslan', 'odmítnutá změna (příliš dlouhý důvod) stav nezměnila');
  // ⚠ migrace 089 (Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason“): Volající
  // stav svého klienta bez důvodu změní (NAHRAZUJE U5 a U5b z 088: „Volající bez důvodu stav dál nezmění“)
  // chyba serveru (mocku) se tu zachytí, ať případ hlásí sám sebe (U5, U5b), ne pád celého bloku
  const zkus = (patch) => api.updateKontakt(petra, c.id, patch).catch((e) => ({ chyba: String(e && e.message) }));
  const bez = await zkus({ status: 'odmitnuto' });
  over('U5', bez.status === 'odmitnuto' && (await radek(c.id)).status === 'odmitnuto',
    'Volající změní stav svého klienta bez důvodu (migrace 089, jako server)', JSON.stringify({ status: bez.status, chyba: bez.chyba }));
  await api.updateKontakt(albert, c.id, { status: 'navrh_odeslan' });
  const mezery = await zkus({ status: 'odmitnuto', status_duvod: ' \n ' });
  over('U5b', mezery.status === 'odmitnuto', 'Volající s důvodem jen z mezer stav změní taky (důvod jako žádný)',
    JSON.stringify({ status: mezery.status, chyba: mezery.chyba }));
  await api.updateKontakt(albert, c.id, { status: 'navrh_odeslan' });
  const s = await api.updateKontakt(petra, c.id, { status: 'odmitnuto', status_duvod: 'nechce web' });
  over('U6c', s.status === 'odmitnuto', 'Volající s důvodem stav změní (napsaný důvod se pošle jako dřív)');
  // vrátit (Albert bez důvodu)
  for (const x of [a, b, c]) await api.updateKontakt(albert, x.id, { status: 'navrh_odeslan' });
});

await blok('U7', async () => {
  // jen poznámka: Volající u svého klienta i super admin, bez důvodu
  // klient bez řádků kolegů (ty jsou pro Volajícího jen ke čtení, migrace 045); každý připíše řádek do poznámky, jak ji vidí
  const k = (await api.myKontakty(petra, 500, 0)).rows.find((r) => r.smi_upravit !== false && !/jiný volající/.test(r.note ?? ''));
  if (!k) { over('U7', false, 'Petra nemá vlastního klienta bez řádků kolegů'); return; }
  const stav = k.status;
  const u1 = await api.updateKontakt(petra, k.id, { note: `${k.note ?? ''}\nPetra: zavolat v pondělí`.trim() });
  const pohledM = (await api.listKontakty(mikulas, { limit: 1000 })).rows.find((r) => r.id === k.id);
  const u2 = await api.updateKontakt(mikulas, k.id, { note: `${pohledM?.note ?? ''}\nMikuláš: domluveno`.trim() });
  const ulozeno = (await radek(k.id)).note ?? '';
  over('U7', /Petra: zavolat v pondělí/.test(u1.note ?? '') && /Mikuláš: domluveno/.test(u2.note ?? '')
    && /Petra: zavolat v pondělí/.test(ulozeno) && /Mikuláš: domluveno/.test(ulozeno) && (await radek(k.id)).status === stav,
    'jen poznámka se uloží Volajícímu u svého klienta i super adminovi, bez důvodu a se stavem beze změny', JSON.stringify(ulozeno));
  // Volající cizího klienta dál neupraví (žádné nové právo)
  const cizi = (await api.myKontakty(petra, 500, 0)).rows.map((r) => r.id);
  const honzuv = (await api.myKontakty(honza, 500, 0)).rows.find((r) => r.smi_upravit !== false && !cizi.includes(r.id));
  if (!honzuv) { over('U7b', false, 'Honza nemá vlastního klienta mimo Petřiny'); return; }
  await chyba('U7b', () => api.updateKontakt(petra, honzuv.id, { note: 'x' }), /není váš klient/,
    'Volající dál neupraví klienta jiného volajícího');
});

await blok('U8', async () => {
  // čekající hovor: změna stavu super admina bez důvodu ho zruší s „(bez důvodu)“, Albertova s „(bez důvodu, Albert)“ (jako server)
  const moji = (await api.myKontakty(petra, 500, 0)).rows.filter((r) => r.smi_upravit !== false && r.first_proposal_at && r.status === 'navrh_odeslan');
  const seznam = async () => (await api.zavolatSeznam(albert, null, true)).polozky;
  const volne = [];
  for (const r of moji) if (!(await seznam()).some((z) => z.kontakt_id === r.id && z.stav === 'ceka')) volne.push(r);
  if (volne.length < 3) { over('U8', false, `málo Petřiných klientů s návrhem bez čekajícího hovoru (${volne.length})`); return; }
  const [a, b, c] = volne;
  const za = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
  await api.zavolatNaplanovat(petra, a.id, za, 'test 088', null);
  await api.zavolatNaplanovat(petra, b.id, za, 'test 088', null);
  await api.zavolatNaplanovat(petra, c.id, za, 'test 089', null);
  await api.updateKontakt(mikulas, a.id, { status: 'nerelevantni' });
  await api.updateKontakt(albert, b.id, { status: 'nerelevantni' });
  // migrace 089: Volající bez důvodu taky „(bez důvodu)“ (server: výraz se neměnil, test 089 89b3)
  await api.updateKontakt(petra, c.id, { status: 'nerelevantni' });
  const vse = await seznam();
  const za1 = vse.find((z) => z.kontakt_id === a.id && z.stav === 'zruseno');
  const za2 = vse.find((z) => z.kontakt_id === b.id && z.stav === 'zruseno');
  const za3 = vse.find((z) => z.kontakt_id === c.id && z.stav === 'zruseno');
  over('U8', za1?.vysledek === 'zrušeno změnou stavu navrh_odeslan → nerelevantni: (bez důvodu)'
    && za2?.vysledek === 'zrušeno změnou stavu navrh_odeslan → nerelevantni: (bez důvodu, Albert)'
    && za3?.vysledek === 'zrušeno změnou stavu navrh_odeslan → nerelevantni: (bez důvodu)',
    'zrušený hovor: super admin i Volající bez důvodu „(bez důvodu)“, Albert „(bez důvodu, Albert)“',
    JSON.stringify([za1?.vysledek, za2?.vysledek, za3?.vysledek]));
  for (const x of [a, b, c]) await api.updateKontakt(albert, x.id, { status: 'navrh_odeslan' });
});

/* ---------------- U12) firma oboru na Mají zájem: super admin jen s důvodem (koordinátor S48 29. 11. 2026) ---------------- */
// Server: update_kontakt 088 (app_je_obor); souhlas firmy s e-mailem se z ruční změny počítá jen s napsaným důvodem.
await blok('U12', async () => {
  zapniDemoObory(['autoservis']);
  const firmy = (await api.listKontakty(albert, { limit: 1000 })).rows.filter((r) => r.segment === 'autoservis' && r.status === 'nekontaktovano');
  if (firmy.length < 3) { over('U12', false, `málo ukázkových firem oboru (${firmy.length}), test by nic neměřil`); return; }
  const [a, b, c] = firmy;
  await chyba('U12', () => api.updateKontakt(mikulas, a.id, { status: 'zajem' }),
    presne('Napište krátce důvod změny stavu (z nekontaktovano na zajem). Bez důvodu stav změnit nejde.'),
    'super admin firmu oboru na Mají zájem bez důvodu nezmění (hláška jako server 088)');
  over('U12b', (await radek(a.id)).status === 'nekontaktovano', 'odmítnutá změna firmy oboru stav nezměnila');
  const ok = await api.updateKontakt(mikulas, a.id, { status: 'zajem', status_duvod: 'chce náhled, řekl v telefonu' });
  over('U12c', ok.status === 'zajem', 'super admin s důvodem firmu oboru na Mají zájem změní');
  const jiny = await api.updateKontakt(mikulas, b.id, { status: 'nedovolano' });
  over('U12d', jiny.status === 'nedovolano', 'jiný stav firmy oboru super admin bez důvodu změní (výjimka je jen Mají zájem)');
  const al = await api.updateKontakt(albert, c.id, { status: 'zajem' });
  over('U12e', al.status === 'zajem', 'Albert firmu oboru na Mají zájem bez důvodu změní (beze změny od 059)');
  for (const x of [a, b, c]) await api.updateKontakt(albert, x.id, { status: 'nekontaktovano' });
});

/* ---------------- U13) Volající u své firmy oboru (migrace 089, Albert 29. 11. 2026 večer) ---------------- */
// „Keep the trade-firm zajem consent reason“: Volající firmu oboru na Mají zájem bez důvodu nezmění (z důvodu se počítá souhlas
// s e-mailem), s důvodem ano; jiný stav firmy bez důvodu ano. Firmy v demu nikdo nevolal, Albert je dá Petře a pak vrátí.
await blok('U13', async () => {
  zapniDemoObory(['autoservis']);
  const firmy = (await api.listKontakty(albert, { limit: 1000 })).rows.filter((r) => r.segment === 'autoservis' && r.status === 'nekontaktovano' && !r.last_caller);
  if (firmy.length < 2) { over('U13', false, `málo ukázkových firem oboru bez volajícího (${firmy.length}), test by nic neměřil`); return; }
  const [a, b] = firmy;
  for (const x of [a, b]) await api.updateKontakt(albert, x.id, { last_caller: 'Petra' });
  await chyba('U13', () => api.updateKontakt(petra, a.id, { status: 'zajem' }),
    presne('Napište krátce důvod změny stavu (z nekontaktovano na zajem). Bez důvodu stav změnit nejde.'),
    'Volající svou firmu oboru na Mají zájem bez důvodu nezmění (souhlas s e-mailem, hláška jako server 089)');
  await chyba('U13b', () => api.updateKontakt(petra, a.id, { status: 'zajem', status_duvod: '  ' }),
    /^Napište krátce důvod změny stavu \(z nekontaktovano na zajem\)/, 'ani s důvodem jen z mezer');
  over('U13c', (await radek(a.id)).status === 'nekontaktovano', 'odmítnutá změna firmy oboru stav nezměnila');
  const ok = await api.updateKontakt(petra, a.id, { status: 'zajem', status_duvod: 'chce náhled, řekl v telefonu' });
  over('U13d', ok.status === 'zajem', 'Volající s důvodem svou firmu oboru na Mají zájem změní');
  const jiny = await api.updateKontakt(petra, b.id, { status: 'nedovolano' });
  over('U13e', jiny.status === 'nedovolano', 'jiný stav své firmy oboru Volající bez důvodu změní (výjimka je jen Mají zájem)');
  for (const x of [a, b]) await api.updateKontakt(albert, x.id, { status: 'nekontaktovano', last_caller: null });
});

/* ---------------- U14) plný přístup: každý super admin kromě Kryštofa (migrace 089, Albert 29. 11. 2026 večer) ---------------- */
// „all super admins except Kryštof edit every client“ (NAHRAZUJE 077 „Only me, Pavel and Mikulas“). Mock pozná Kryštofa podle
// přihlašovacího jména krystof (server podle users.id 4); nový super admin smí všechny klienty hned, Kryštof jen svoje, svých
// lidí a klienty bez volajícího (jako od 077, podrobně segment.test.mjs SA a filtry.test.mjs O9).
await blok('U14', async () => {
  await api.createUser(albert, 'novysa089', 'novysa1', 'Nový super admin', 'super_admin');
  await api.createUser(albert, 'krystof', 'krystof1', 'Kryštof', 'super_admin');
  const novy = (await api.login('novysa089', 'novysa1')).token;
  const krystof = (await api.login('krystof', 'krystof1')).token;
  const k = (await api.myKontakty(petra, 500, 0)).rows.find((r) => r.smi_upravit !== false && !/jiný volající/.test(r.note ?? ''));
  if (!k) { over('U14', false, 'Petra nemá vlastního klienta bez řádků kolegů'); return; }
  const pohled = (await api.listKontakty(novy, { limit: 1000 })).rows.find((r) => r.id === k.id);
  const u = await api.updateKontakt(novy, k.id, { note: `${pohled?.note ?? ''}\nNový super admin: zavolám`.trim() });
  over('U14', pohled?.smi_upravit === true && u.smi_upravit !== false && /Nový super admin: zavolám/.test((await radek(k.id)).note ?? ''),
    'nový super admin (ne Kryštof) smí upravit Petřina klienta jiného týmu a seznam mu dá smi_upravit true', JSON.stringify({ smi: pohled?.smi_upravit }));
  const pohledK = (await api.listKontakty(krystof, { limit: 1000 })).rows.find((r) => r.id === k.id);
  await chyba('U14b', () => api.updateKontakt(krystof, k.id, { status: 'odmitnuto' }),
    presne('Tohle není váš klient — upravit ho může ten, kdo mu volá, jeho super admin nebo Albert. Příznak a zámek u něj měnit smíte.'),
    'Kryštof Petřina klienta dál neupraví (plný přístup nemá)');
  over('U14c', pohledK?.smi_upravit === false, 'Kryštofovi seznam dá u Petřina klienta smi_upravit false', JSON.stringify({ smi: pohledK?.smi_upravit }));
});

/* ---------------- U9–U11) detail a stránky: tlačítko nevypíná povinné pole, každá stránka vrací uložený řádek ---------------- */
await blok('U9', async () => {
  const dr = bezKomentaru(cti('src/components/KontaktDrawer.tsx'));
  over('U9', /disabled=\{busy \|\| !dirty\}/.test(dr) && !/disabled=\{busy \|\| !dirty \|\|/.test(dr)
    && !/title=\{duvodChybi/.test(dr),
    'Uložit změny je vypnuté jen bez změny nebo při ukládání (ne kvůli povinnému poli, ne vysvětlení jen v title)');
  // ⚠ migrace 089: stavChceDuvod bez role (NAHRAZUJE kotvu „stavChceDuvod(session.user_id, session.role, status, …)“ z 088)
  over('U9b', /const duvodPovinny = stavChceDuvod\(session\.user_id, status, segmentOf\(kontakt\)\);/.test(dr)
    && /const souhlasOboru = souhlasOboruZDuvodu\(status, segmentOf\(kontakt\)\);/.test(dr) && /\n\s*souhlasOboru,\n\s*\}\);/.test(dr)
    && /const duvodChybi = stavZmenen && duvodPovinny && duvod\.trim\(\) === '';/.test(dr)
    && /const odmitnutiPovinne = !isSuperAdmin\(session\.role\);/.test(dr)
    && /duvodChybiPro\(volbaDuvodu, odmitnutiPovinne\)/.test(dr) && /povinne=\{odmitnutiPovinne\}/.test(dr),
    'detail: důvod stavu podle role, nového stavu a segmentu (stavChceDuvod), věta o souhlasu oboru, výběr „Proč návrh odmítl“ super adminovi nepovinný');
  const save = dr.slice(dr.indexOf('const save = async () => {'), dr.indexOf('const clearLock = async'));
  const iChybi = save.indexOf('if (chybi) {');
  over('U9c', iChybi > -1 && iChybi < save.indexOf('const patch') && /setKliknutoChybi\(true\);/.test(save)
    && /document\.getElementById\(chybi\.pole\)/.test(save) && /scrollIntoView\(/.test(save) && /\.focus\(/.test(save)
    && save.indexOf('return;', iChybi) < save.indexOf('const patch'),
    'klik s chybějícím polem: napřed hláška, posun a zaměření pole, nic se neodešle');
  over('U9d', /\{dirty && chybi && \(\s*<p id="ulozit-chybi"/.test(dr) && /role=\{kliknutoChybi \? 'alert' : undefined\}/.test(dr)
    && /\{kliknutoChybi \? chybi\.kliknuto : chybi\.napoveda\}/.test(dr) && /aria-describedby=\{dirty && chybi \? 'ulozit-chybi' : undefined\}/.test(dr)
    && dr.indexOf('id="ulozit-chybi"') < dr.indexOf("{busy ? 'Ukládám…' : 'Uložit změny'}"),
    'věta, co chybí, stojí hned nad tlačítkem, dokud to chybí; po kliku jako hláška (role alert)');
  over('U9e', /\(povinné\)' : '\(nepovinné\)'/.test(dr) && /id="duvod-stavu"/.test(dr) && /id="detail-duvod"/.test(dr),
    'pole důvodu říká, jestli je povinné; id polí sedí s ulozeniChybi (duvod-stavu, detail-duvod-vyber a -text)');
  const komp = bezKomentaru(cti('src/components/DuvodOdmitnuti.tsx'));
  over('U10', /povinne = true,/.test(komp) && /required=\{povinne\}/.test(komp) && /disabled=\{povinne\}/.test(komp)
    && /\{povinne \? '\(povinné\)' : '\(nepovinné\)'\}/.test(komp),
    'výběr „Proč návrh odmítl“ je povinný jen s povinne (výchozí true: okno Zavolal/a jsem a volání beze změny)');
});

await blok('U11', async () => {
  // každá stránka, která otevírá detail, mu vrátí uložený řádek (onSaved); bez toho porovnával detail další úpravy se starým
  // řádkem a po uložené změně stavu chtěl důvod znovu (Ke schválení do 29. 11. 2026)
  const stranky = [];
  const projdi = (d) => {
    for (const x of readdirSync(d)) {
      const p = join(d, x);
      if (statSync(p).isDirectory()) projdi(p);
      else if (/\.tsx$/.test(x)) stranky.push(p);
    }
  };
  projdi(join(ROOT, 'src/pages'));
  const bez = [];
  let n = 0;
  for (const f of stranky) {
    const t = readFileSync(f, 'utf8');
    for (const m of t.matchAll(/<KontaktDrawer\b([\s\S]*?)\/>/g)) {
      n += 1;
      if (!/\bonSaved=\{/.test(m[1])) bez.push(relative(ROOT, f));
    }
  }
  over('U11', n >= 6 && bez.length === 0, 'každá stránka s detailem klienta předá onSaved (uložený řádek jde zpátky do detailu)',
    `detailů ${n}, bez onSaved: ${bez.join(', ')}`);
});

if (chyby === 0) {
  console.log(`ALL OK (${pocet} kontrol)`);
  process.exit(0);
}
console.log(`CHYB: ${chyby} z ${pocet}`);
process.exit(1);
