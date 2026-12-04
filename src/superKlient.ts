/**
 * Web na míru, super klienti (migrace 086, Albert 27. 11. 2026): „anyone for their client, but of course the super admins
 * should also be able to do it for anyone … even when you're in the call feature, you should be able to toggle this“.
 * Čisté pomocníky pro přepínač, odznaky a stránku Ke schválení (tests/superKlient.test.mjs). Co kdo smí, rozhoduje server
 * (super_klient_detail: viditelne, smi_menit; ke_schvaleni_seznam jen super admin).
 */
import type { KeSchvaleni, KeSchvaleniPolozka, SuperKlientDetail, SuperKlientOdznak } from './api/types';

export const WEB_NA_MIRU = 'Web na míru';
export const BEZ_NAHLEDU = 'bez našeho náhledu';
/** Krátký tvar do úzkých řádků seznamů (telefon): vidět bez najetí myší (oprava 28. 11. 2026, nález 12). */
export const BEZ_NAHLEDU_KRATCE = 'bez náhledu';
export const CHCE = 'Chce i náš náhled';
export const NECHCE = 'Nechce náš náhled, jen náhled na míru';
export const ZAMCENO = 'Web na míru u tohoto klienta mění jen jeho Volající nebo super admin.';
export const KONTROLA_ZUSTAVA = 'U klienta s označením Web na míru zůstává kontrola zapnutá; nejdřív zruš označení Web na míru.';

/** Volba v přepínači (oprava 28. 11. 2026 po nezávislé recenzi): zapnout s volbou našeho náhledu, nebo zrušit. Zapnutí bez
 *  výběru „chce“ / „nechce“ se nikdy neposílá (dřív první uložení bralo „chce“ a mohlo zařadit nový náhled klientovi, který ho
 *  nechce). */
export interface WnmVolba {
  zapnout: boolean;
  /** u zapnutí vybráno (true = chce i náš náhled), u zrušení null */
  chce: boolean | null;
}
/** ⚠ Od 30. 11. 2026 (Albert: „by default … he wants our simple preview is selected already. And of course, it can be changed.“)
 *  NAHRAZUJE „zaškrtnutí napřed zeptá chce / nechce bez předvolby“ (oprava 28. 11. 2026, nález 1d): předvybrané je „chce“,
 *  pořád se ale nic neuloží, dokud to člověk nepotvrdí (detail tlačítkem, okno po hovoru a karta hovoru se zapsaným hovorem). */
export const VYCHOZI_CHCE = true;
export function vychoziVolba(): WnmVolba {
  return { zapnout: true, chce: VYCHOZI_CHCE };
}
export const VYBER_NAHLED = 'Předvybrané je „Chce i náš náhled“; když ho klient nechce, přepni. Uloží se až tlačítkem.';
export const ULOZIT_WNM = 'Uložit Web na míru';
export const ZRUSIT_OTAZKA = 'Opravdu zrušit Web na míru? Čekající nový náhled ze šablony a e-mail k první verzi se zruší; '
  + 'kontrola odpovědí zůstane zapnutá.';
export const ZRUSIT_ANO = 'Zrušit Web na míru';
export const ZRUSIT_NE = 'Ponechat';

/** Mění volba něco proti uloženému stavu? Okno po hovoru a karta hovoru ji pošlou až po zapsání výsledku hovoru. */
export function wnmMeni(d: Pick<SuperKlientDetail, 'oznacen' | 'chce_nahled'> | null | undefined, v: WnmVolba | null | undefined): boolean {
  if (!v) return false;
  if (!v.zapnout) return !!d?.oznacen;
  if (v.chce === null) return false;
  return !d?.oznacen || d.chce_nahled !== v.chce;
}

/** Věta pod přepínačem v okně po hovoru a na kartě hovoru: co se uloží, až se zapíše výsledek hovoru. */
export function wnmOdlozeneText(v: WnmVolba | null | undefined): string {
  if (!v) return '';
  if (!v.zapnout) return 'Po zapsání hovoru se Web na míru zruší.';
  return v.chce === false
    ? 'Po zapsání hovoru se zapne Web na míru: klient nechce náš náhled, jen náhled na míru.'
    : 'Po zapsání hovoru se zapne Web na míru: klient chce i náš náhled.';
}

/** Přepínač se ukáže, jen když ho server uživateli u kontaktu ukazuje (Volající jen u svého klienta a karty, kterou volá). */
export function prepinacViditelny(d: Pick<SuperKlientDetail, 'viditelne'> | null | undefined): boolean {
  return !!d && d.viditelne === true;
}

/** Texty odznaku: „Web na míru“ a u „nechce“ ještě „bez našeho náhledu“. */
export function odznakText(o: Pick<SuperKlientOdznak, 'chce_nahled'> | null | undefined): string[] {
  if (!o) return [];
  return o.chce_nahled === false ? [WEB_NA_MIRU, BEZ_NAHLEDU] : [WEB_NA_MIRU];
}

/**
 * Řádek „Super klient: <vlastník> (označil/a …) · Volal(a): <kdo volal první>“ na kartě Ke schválení a u přepínače Web na míru
 * (migrace 099, Albert 1. 12. 2026: „It should still show the original color for that client, but it should be under Mikuláš if
 * Mikuláš marked him … But make sure that we can still see who called them in the initial call“). Vlastník = kdo klienta označil
 * (Volající svému super adminovi). Prázdný řetězec bez vlastníka (server bez 099 ho nepošle). Barvu klienta (stav) nemění nic.
 */
export const SUPER_KLIENT_RADEK = 'Super klient';
/** ⚠ Migrace 099 večer (Albert 1. 12. 2026: „No super clients are under me … you should just ask me under whom he is“): super klient
 *  bez vlastníka (označil ho Albert nebo jeho Volající) má v řádku „Super klient: bez vlastníka (označil/a …)“. */
export const BEZ_VLASTNIKA = 'bez vlastníka';
const maKlic = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
export function vlastnikRadek(v: { vlastnik?: string | null; oznacil?: string | null; volal_prvni?: string | null } | null | undefined): string {
  // bez klíče vlastnik (server bez 099) řádek není; vlastnik null = super klient bez vlastníka (server 099 večer)
  if (!v || !maKlic(v, 'vlastnik') || v.vlastnik === undefined) return '';
  return `${SUPER_KLIENT_RADEK}: ${v.vlastnik || BEZ_VLASTNIKA}${v.oznacil ? ` (označil/a ${v.oznacil})` : ''}${v.volal_prvni ? ` · Volal(a): ${v.volal_prvni}` : ''}`;
}
/** Detail Web na míru od serveru s 099 (super admin dostane klíč volal_prvni, i prázdný): vlastník je kdo označil, ne nadřízený volajícího.
 *  Od 099 večer bere vlastnik (null = bez vlastníka; odpovedny je pak Albert, který jen schvaluje); bez klíče vlastnik odpovedny. */
export function detailVlastnik(d: Pick<SuperKlientDetail, 'oznacen' | 'odpovedny' | 'vlastnik' | 'oznacil' | 'volal_prvni'> | null | undefined): string {
  if (!d || !d.oznacen || !maKlic(d, 'volal_prvni')) return '';
  return vlastnikRadek({ vlastnik: maKlic(d, 'vlastnik') ? (d.vlastnik ?? null) : (d.odpovedny ?? null), oznacil: d.oznacil, volal_prvni: d.volal_prvni });
}

/** Pořadí karet na stránce Ke schválení: super klienti napřed, pak čekající, pak nejstarší. */
export function poradiKaret<T extends Pick<KeSchvaleniPolozka, 'navrh' | 'super_klient'>>(p: T[]): T[] {
  return [...p].sort((a, b) =>
    Number(b.super_klient !== null) - Number(a.super_klient !== null)
    || Number(b.navrh.stav === 'ceka') - Number(a.navrh.stav === 'ceka')
    || String(a.navrh.vytvoreno).localeCompare(String(b.navrh.vytvoreno))
    || a.navrh.id - b.navrh.id);
}

/**
 * Počet čekajících návrhů na pilulce „ke schválení“. ⚠ Od migrace 097 (balíček N1) bere pocet_moje: tolik karet ukáže stránka
 * s výchozím filtrem „Jen moji super klienti a mých volajících“ (obyčejní klienti a moji super klienti; ⚠ od 099 „Jen moji klienti
 * a mých volajících“: návrhy s muj); server bez 097 posílá jen pocet_ceka (všechny, o kterých smí rozhodnout).
 * ⚠ Albert 1. 12. 2026 ~20:45 („by default for me the filter should be off“): pilulka počítá jako výchozí filtr přihlášeného
 * (`mojeVychozi`, zpravyFiltr.ts mojeVychoziPro): Albertovi (filtr výchozí vypnutý) pocet_ceka, ostatním super adminům pocet_moje.
 * ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45): jen super klienti, jako výchozí stránka: Albertovi pocet_super_ceka, ostatním
 * pocet_super_moje; server bez 103 (klíče chybí) dál pocet_ceka / pocet_moje. NAHRAZUJE „pilulka počítá i běžné klienty“.
 * ⚠ Migrace 104 (Albert 4. 12. 2026: „in the for approval section, he should essentially have all the clients“): super admin se
 * zapnutým schvalováním týmu (schvaluje_tym) má výchozí stránku i s běžnými klienty, pilulka mu proto počítá obojí: pocet_moje
 * (výchozí „Jen moji“ zapnutý) nebo pocet_ceka. NAHRAZUJE pro něj „jen super klienti“ (103); ostatním beze změny.
 */
export function pocetCeka(k: (Pick<KeSchvaleni, 'pocet_ceka'> & PoctySuperBezni & { pocet_moje?: number }) | null | undefined, mojeVychozi = true): number {
  // ⚠ Migrace 104: schvalování týmu = výchozí stránka se super i běžnými klienty, pilulka počítá jako před 103 (pocet_moje / pocet_ceka)
  if (k && k.schvaluje_tym === true) return mojeVychozi && cislo(k.pocet_moje) ? k.pocet_moje : cislo(k.pocet_ceka) ? k.pocet_ceka : 0;
  // ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45: „by default they are filtered out“): výchozí stránka ukazuje jen super klienty, pilulka
  // proto počítá jen je: pocet_super_moje (výchozí „Jen moji“ zapnutý) nebo pocet_super_ceka (Albert). Server bez 103 po staru (níž).
  if (k && cislo(k.pocet_super_ceka)) return mojeVychozi && cislo(k.pocet_super_moje) ? k.pocet_super_moje : k.pocet_super_ceka;
  if (mojeVychozi && k && typeof k.pocet_moje === 'number' && Number.isFinite(k.pocet_moje)) return k.pocet_moje;
  return k && Number.isFinite(k.pocet_ceka) ? k.pocet_ceka : 0;
}
/** Klíče migrace 103 (ke_schvaleni_pocet a ke_schvaleni_seznam): čekající návrhy super klientů a běžných klientů zvlášť. */
export interface PoctySuperBezni {
  pocet_super_ceka?: number;
  pocet_super_moje?: number;
  pocet_bezni_ceka?: number;
  pocet_bezni_moje?: number;
  /** ⚠ Migrace 104: přihlášený má zapnuté schvalování týmu (výchozí stránka i s běžnými klienty); server bez 104 klíč nemá */
  schvaluje_tym?: boolean;
}
const cislo = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/**
 * Kolik e-mailů běžných klientů čeká mimo výchozí stránku (103): pocet_bezni_moje (výchozí „Jen moji“ zapnutý) nebo pocet_bezni_ceka
 * (Albert). Bublina pilulky „ke schválení“ to řekne, ať nic nezmizí potichu. Server bez 103 = null (pilulka počítá všechno).
 * ⚠ Migrace 104: super admin se schvalováním týmu (schvaluje_tym) = null: výchozí stránka běžné klienty neskrývá, pilulka je počítá.
 */
export function pocetBezni(k: PoctySuperBezni | null | undefined, mojeVychozi = true): number | null {
  if (k && k.schvaluje_tym === true) return null;
  if (!k || !cislo(k.pocet_bezni_ceka)) return null;
  return mojeVychozi && cislo(k.pocet_bezni_moje) ? k.pocet_bezni_moje : k.pocet_bezni_ceka;
}
/** Bublina pilulky „ke schválení“ (103): kolik e-mailů super klientů čeká a kolik běžných klientů je mimo výchozí stránku. Server
 *  bez 103 (bezniN null): pilulka počítá všechno, bublina pak jen „Čeká ke schválení: N“. ⚠ Od migrace 104 stejně super admin se
 *  schvalováním týmu (pocetBezni null): jeho pilulka počítá super i běžné klienty. */
export function pilulkaTitulek(superN: number, bezniN: number | null): string {
  if (bezniN === null) return `Čeká ke schválení: ${superN}`;
  const zaklad = `Čeká ke schválení: ${superN} (super klienti)`;
  return bezniN > 0 ? `${zaklad}; běžní klienti: ${bezniN} (filtr „Běžní klienti“)` : zaklad;
}

/* Odznaky do seznamů: načtou se jednou za sezení (jako zobrazeni.ts) a znovu po každé změně přepínače. */
let odznaky = new Map<number, SuperKlientOdznak>();
let verze = 0;
const posluchaci = new Set<() => void>();
export function nastavOdznaky(seznam: SuperKlientOdznak[]): void {
  odznaky = new Map(seznam.map((o) => [o.kontakt_id, o]));
  verze += 1;
  posluchaci.forEach((f) => f());
}
export function odznakPro(kontaktId: number): SuperKlientOdznak | undefined {
  return odznaky.get(kontaktId);
}
export function verzeOdznaku(): number {
  return verze;
}
export function sledujOdznaky(f: () => void): () => void {
  posluchaci.add(f);
  return () => {
    posluchaci.delete(f);
  };
}
