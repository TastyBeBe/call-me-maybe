/**
 * Weby na míru pro klienty A a s hvězdou (migrace 119, Albert 24. 12. 2026: „build them two if they are just the grade A“, „the star
 * should mean all four options“, „they should be able to select which“). Klient se známkou A dostane dva návrhy webu na míru, klient
 * s hvězdou čtyři. Objednávku zakládá server sám ve chvíli, kdy se uloží hovor, známka nebo hvězda; appka jen ukáže, co klient dostane,
 * pošle vybrané typy a řekne stav. Tady jsou pravidla a texty, komponenty jsou v components/NavrhyNaMiru.tsx.
 *
 * Všechno kromě cen platí jen se zapnutým přepínačem na serveru (weby_na_miru_typy: zapnuto). Vypnutý přepínač, chyba i server bez
 * migrace 119 = appka jako před ní. Pravidlo o cenách (Albert 25. 12. 2026) na přepínači nezávisí.
 */
import type { Kontakt, ObjednavkaWebu, TypyWebuVysledek, TypWebuNaMiru, WebyNaMiruNabidka } from './api/types';
import { segmentOf } from './segment';

export const WEBY_NA_MIRU = 'Weby na míru';
export const UKAZKA = 'Ukázka';
export const VYBERTE_ZA_ME = 'Vyberte za mě';

/** Popisek pod známkou: bez webů na míru dosavadní, s nimi říká, co A znamená a co klient dostane (Albert 25. 12. 2026). */
export const ZNAMKY = 'A = žhaví · B = zájem · C = chtějí, ale vlažně';
export const ZNAMKY_S_WEBY = 'A = jen ti úplně nejlepší, dostanou 2 weby na míru · B = mají zájem · C = chtějí, ale vlažně';

export const VYPNUTO: WebyNaMiruNabidka = { zapnuto: false, typy: [] };
/** Kolik typů smí volající u známky A vybrat, když to server neřekne. */
export const TYPU_NEJVYS = 2;

/** hvezda_kdo hvězdy od automatizace (HVEZDA_AUTOMATIZACE v ui.tsx; odtud ji načíst nejde, api by importovalo samo sebe). */
const AUTOMATIZACE = 'automatizace';

const jeText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';

/** Odpověď weby_na_miru_typy: nic jiného než zapnutý přepínač s typy se nebere jako zapnuté; odkaz jen https. */
export function nabidkaZOdpovedi(r: unknown): WebyNaMiruNabidka {
  const o = (r ?? {}) as Partial<WebyNaMiruNabidka>;
  if (o.zapnuto !== true || !Array.isArray(o.typy)) return VYPNUTO;
  const typy = o.typy
    .filter((t): t is TypWebuNaMiru => !!t && Number.isInteger(t.cislo) && jeText(t.nazev))
    .map((t) => ({
      cislo: t.cislo,
      nazev: t.nazev,
      veta: jeText(t.veta) ? t.veta : '',
      ukazka_url: jeText(t.ukazka_url) && /^https:\/\//i.test(t.ukazka_url) ? t.ukazka_url : null,
    }));
  if (typy.length === 0) return VYPNUTO;
  return { ...o, zapnuto: true, typy };
}

/** Kolik návrhů klientovi patří (jako navrhy_na_miru_narok na serveru). */
export type PocetNavrhu = 0 | 2 | 4;

/** 4 s hvězdou od člověka (teď zaškrtnutou, nebo dřívější), 2 se známkou A, jinak 0. Hvězda od automatizace weby nezakládá. */
export function pocetNavrhu(rating: string | null | undefined, hvezda: boolean, kontakt?: Pick<Kontakt, 'hvezda_at' | 'hvezda_kdo'> | null): PocetNavrhu {
  if (hvezda || (kontakt?.hvezda_at && kontakt.hvezda_kdo !== AUTOMATIZACE)) return 4;
  return rating === 'A' ? 2 : 0;
}

/**
 * Karta, u které je předem jasné, že objednávka nevznikne (navrhy_na_miru_prekazka na serveru): klient už dostal první návrh, má náhled
 * ze šablony, nebo ho člověk označil Web na míru a web staví Albert. Formulář u něj zůstane jako dřív, ať volající neslíbí weby, které
 * klient nedostane. Ostatní překážky (kolega z ateliéru, stejný e-mail) zná jen server a řekne je po uložení hovoru.
 */
export function objednavkaNevznikne(
  k: Pick<Kontakt, 'first_proposal_at' | 'live_url' | 'segment' | 'lovable_project_id'>,
  oznacen: boolean
): boolean {
  return oznacen || !!k.first_proposal_at || jeText(k.live_url) || (segmentOf(k) === 'chata' && !!k.lovable_project_id);
}

/** Začátek pravidla (navrhy_na_miru_pravidlo.plati_od v migraci 119), dokud ho server v nabídce neposílá. */
export const PRAVIDLO_OD = '2026-12-24T15:14:00+01:00';

/** Co o klientovi potřebuje hvezdaObjedna (okno „Zavolal/a jsem“ dostává řádek seznamu, detailu nebo kalendáře). */
export type KlientProHvezdu = Pick<
  Kontakt,
  'id' | 'status' | 'rating' | 'status_changed_at' | 'first_proposal_at' | 'live_url' | 'segment' | 'lovable_project_id'
>;

/**
 * Objedná klientovi čtyři weby hvězda, kterou volající dává až v okně „Zavolal/a jsem“? Okno na rozdíl od formuláře „Mají zájem“ zájem
 * nezapisuje, takže rozhoduje, co už je uložené (navrhy_na_miru_srovnej_kontakt): čekající objednávku dvou webů hvězda zvýší, novou
 * založí jen klientovi se zájmem od začátku pravidla, u kterého nic nebrání. Klient A bez objednávky nějakou překážku má, jinak by ji měl.
 */
export function hvezdaObjedna(
  k: KlientProHvezdu,
  objednavka: Pick<ObjednavkaWebu, 'stav' | 'pocet' | 'zdroj'> | null,
  oznacen: boolean,
  platiOd: string = PRAVIDLO_OD
): boolean {
  if (objednavka) return objednavka.stav === 'ceka' && objednavka.pocet === 2 && objednavka.zdroj !== 'pokyn';
  return k.status === 'zajem' && k.rating !== 'A' && !objednavkaNevznikne(k, oznacen)
    && Date.parse(k.status_changed_at ?? '') >= Date.parse(platiOd);
}

/** Klik na typ: zaškrtnutý odebere, nezaškrtnutý přidá, dokud jich není nejvýš `nejvys`. */
export function prepniTyp(vyber: readonly number[], cislo: number, nejvys: number): number[] {
  if (vyber.includes(cislo)) return vyber.filter((x) => x !== cislo);
  return vyber.length >= nejvys ? [...vyber] : [...vyber, cislo].sort((a, b) => a - b);
}

/** „vyber nejvýš 2“, po výběru i kolik už je vybráno. */
export function pocitadlo(vybrano: number, nejvys: number): string {
  return `vyber nejvýš ${nejvys}${vybrano > 0 ? ` · vybráno ${vybrano}` : ''}`;
}

/** Názvy vybraných typů; prázdný výběr = „Vyberte za mě“. */
export function typyText(typy: readonly number[], nabidka: WebyNaMiruNabidka): string {
  if (typy.length === 0) return VYBERTE_ZA_ME;
  return typy.map((c) => nabidka.typy.find((t) => t.cislo === c)?.nazev ?? `typ ${c}`).join(', ');
}

const navrhu = (n: number): string => `${n} ${n === 1 ? 'návrh' : n < 5 ? 'návrhy' : 'návrhů'}`;

/** Řádek v detailu klienta: „2 návrhy, čeká na stavbu (klient nemá zapsaný e-mail) · 3D model, Velké fotky“. */
export function objednavkaText(o: ObjednavkaWebu, nabidka: WebyNaMiruNabidka): string {
  return `${navrhu(o.pocet)}, ${o.stav_text}${o.ceka_na ? ` (${o.ceka_na})` : ''} · ${typyText(o.typy, nabidka)}`;
}

/**
 * Věta po uloženém hovoru, když server řekl něco jiného, než volající viděl ve formuláři: objednávka nevznikla, nebo má míň návrhů.
 * Prázdná = klient dostane, co formulář ukázal (u čtyř návrhů server typy neukládá, takže `ulozeno` false tam není chyba).
 */
export function vetaPoUlozeni(r: TypyWebuVysledek | null | undefined, ceka: PocetNavrhu): string {
  if (!r?.zapnuto) return 'zájem je uložený, ale weby na míru se neobjednaly (jsou vypnuté).';
  if (r.pocet === 4 && ceka === 4) return '';
  if (!r.ulozeno) return `zájem je uložený, ale pozor: ${r.proc ?? 'typy webu se neuložily.'}`;
  return ceka === 4 && r.pocet ? `zájem je uložený, ale pozor: klient dostane ${navrhu(r.pocet)} webu na míru, ne 4.` : '';
}

/**
 * Cenu webu i hostingu klienta A, s hvězdou (i od automatizace) nebo Web na míru určují lidé a výchozí není žádná (Albert 25. 12. 2026:
 * „always ask us first“; PLAYBOOK [2026-12-25]). Formulář mu proto žádnou nenapoví. Vybraná známka platí před uloženou.
 */
export function cenuUrcujiLide(
  rating: string | null | undefined,
  hvezda: boolean,
  webNaMiru: boolean,
  kontakt?: Pick<Kontakt, 'rating' | 'hvezda_at'> | null
): boolean {
  return webNaMiru || hvezda || !!kontakt?.hvezda_at || (rating || kontakt?.rating) === 'A';
}
export const CENU_URCUJI_LIDE = 'Nedohodnutou cenu nech prázdnou. Automatizace se na ni zeptá Alberta, Mikuláše nebo Pavla.';

/** Věta pro schvalovatele na kartě Ke schválení (Albert 24. 12. 2026, migrace 118); klient bez A a bez hvězdy ji nemá. */
export function schvalovaniText(k: Pick<Kontakt, 'rating' | 'hvezda_at'>): string {
  const proc = [k.rating === 'A' ? 'známku A' : '', k.hvezda_at ? 'hvězdu' : ''].filter(Boolean).join(' a ');
  return proc ? `Klient má ${proc}: každý e-mail pro něj potřebuje schválení.` : '';
}
