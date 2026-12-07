// FILTRY ZPRÁV A KE SCHVÁLENÍ PRO SUPER ADMINY (migrace 091, Albert 29. 11. 2026 večer, předal koordinátor S48: „message filters
// for super admins (Zprávy and Ke schválení: super clients only, needs-input, e-mail, new vs resent, topic; a preset for Pavel's
// super-client focus)“). Jen logika bez Reactu (tests/filtryzprav.test.mjs): stav filtru v adrese jako Přehled vedení
// (#/zpravy?sk=1&ceka=1&email=1&nz=znovu&q=…, ručně pokažená hodnota = výchozí), filtrování vláken podle příznaků serveru
// (zpravy_priznaky, migrace 091: co znamená „čeká na vstup“, „e-mail“ a „znovu poslané“, definuje jedno místo na serveru)
// a filtrování návrhů e-mailů na stránce Ke schválení (data má stránka celá, filtruje se tady). Volající filtry nemá (stránka
// je nekreslí, server mu příznaky odmítne). Kombinují se: každý zapnutý filtr zúží seznam dál.
// ⚠ Migrace 097 (Albert 30. 11. 2026 noc, balíček N1: „make sure that all the super admins can select only their super clients
// and the super clients which are under their callers“): na stránce Ke schválení filtr „Jen moji super klienti a mých
// volajících“, výchozí ZAPNUTÝ (adresa ho nese jen vypnutý: moje=0); bere muj_super_klient ze serveru (ke_schvaleni_muj),
// návrhy obyčejných klientů nechává vidět (schválit je smí každý super admin). NAHRAZUJE předvolbu „Pavel: super klienti“
// (super klienti + Čeká na vstup), která v praxi zapnula skoro všechny filtry; na Zprávách předvolba bez náhrady zmizela.
// ⚠ Migrace 099 (Albert 1. 12. 2026: „in all the filters where Pavel or Mikuláš, especially in the to approve section, filters out
// his clients, it should only show the clients Pavel called and, or like Pavel marked“): filtr se jmenuje „Jen moji klienti a mých
// volajících“ a bere muj ze serveru u KAŽDÉ položky: super klient jen jeho vlastníkovi (kdo ho označil, Volající svému super
// adminovi), obyčejný klient super adminovi svého Volajícího (bez volajícího Albertovi). NAHRAZUJE „obyčejní klienti zůstávají
// vidět všem“ a „Jen moji super klienti a mých volajících“; server bez 099 (pole muj chybí) dál po staru (097).
// ⚠ Migrace 099 večer (Albert 1. 12. 2026: „make sure that each Pavel and Mikuláš can filter out only their super clients, but also
// Pavel should be able to filter out Mikuláš's super clients and vice versa“; „No super clients are under me“): vedle „Jen moji“
// filtry podle vlastníka super klienta „Super klienti: <vlastník>“ (jeden z vlastníků, které karty mají; každý super admin smí
// kteréhokoli) a „Bez vlastníka“ (super klienti, které označil Albert nebo jeho Volající, dokud Albert neřekne, pod koho patří).
// Výběr vlastníka „Jen moji“ vypne (jinak by Pavel u Mikulášových super klientů neviděl nic) a zapnutí „Jen moji“ výběr zruší;
// adresa ho nese jako sv=<vlastník> (sv=- bez vlastníka). Server bez klíče vlastnik (bez 099) tyhle filtry nemá.
// ⚠ Albert 1. 12. 2026 ~20:45 (předal koordinátor S52, otázka 1): „Yes, by default for me the filter should be off. I should see all
// the super clients by default.“ Výchozí stav „Jen moji“ je podle přihlášeného (mojeVychoziPro): Albertovi (users.id 1) VYPNUTÝ,
// každému jinému super adminovi (Mikuláš, PavelB) dál zapnutý. Adresa nese jen odchylku od výchozího stavu přihlášeného (Albert
// zapnutý moje=1, ostatní vypnutý moje=0); moje=1 a moje=0 platí pro každého stejně. NAHRAZUJE „výchozí zapnutý pro každého super
// admina, i Alberta“ (097). Pilulka „ke schválení“ Albertovi počítá všechny čekající návrhy (pocet_ceka, superKlient.ts pocetCeka).
// ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45, živá session S53: „All the architects should get the approval, but make sure that by
// default they are filtered out, and only if you turn on like the normal client filter, you should be able to see the normal
// clients.“): stránka Ke schválení ukazuje napřed JEN super klienty (jenSuper, výchozí zapnutý pro každého super admina); pilulka
// „Běžní klienti“ (výchozí nestisknutá) ukáže i e-maily běžných klientů (architekti pod brzdou kontrola-vzdy, ručně zaškrtnutá
// kontrola odpovědí). Adresa ji nese jen stisknutou: bezni=1. Ostatní filtry se nemění a kombinují se s ní („Jen moji“, vlastníci,
// Super klienti, Čeká na vstup …); skryté e-maily běžných klientů stránka vždy řekne větou „Skryto N e-mailů běžných klientů“
// (skrytoBeznichText). „Zrušit filtry“ dál ukáže všechno (i běžné klienty). Pilulka v horní liště počítá jen super klienty
// (superKlient.ts pocetCeka, migrace 103: pocet_super_ceka / pocet_super_moje). NAHRAZUJE „Ke schválení ukazuje všechny návrhy“.
// ⚠ Migrace 104 (Albert 4. 12. 2026 ~22:25, živá session S54: „Miklas had a request that all of his clients' emails … need to be
// approved by him. So in the for approval section, he should essentially have all the clients“): super admin se zapnutým schvalováním
// týmu (server posílá schvaluje_tym, ke_schvaleni_seznam) má pilulku „Běžní klienti“ výchozí STISKNUTOU: stránka mu ukáže napřed
// super klienty i běžné klienty (s výchozím „Jen moji“ ty jeho a jeho Volajících). Adresa nese jen odchylku: bezni=0 = jen super
// klienti, bezni=1 platí pro každého stejně (bezniVychoziPro, bezniPodleTymu, bezniTymDoAdresy nad filtrZAdresy a filtrDoAdresy 103).
// Pilulka v horní liště mu počítá obojí (superKlient.ts pocetCeka: pocet_moje). NAHRAZUJE pro něj „stránka ukazuje napřed JEN super
// klienty“ (103); Albertovi, PavelB a každému super adminovi bez schvalování týmu beze změny, server bez 104 po staru.
// ⚠ Migrace 105 (Albert 5. 12. 2026 ~00:20, živá session S54: „he should be able to filter out people by the type of the email, and make
// sure that this is also available for everyone … for example, the first preview emails or the emails of all the possible stages“
// a „all of us should have the option, approve all, but make sure that the approve all only means that it approves all the emails which
// are waiting for approval in that specific filter“): na stránce Ke schválení řada „Typ e-mailu“ (TYPY_NAVRHU, stejné klíče a názvy
// jako server: kontrola_navrh_typ_text) s počtem u každého typu, jeden typ naráz, adresa typ=<klíč>; kombinuje se se všemi ostatními
// filtry (i „Super klienti“ a „Běžní klienti“). Tlačítko „Schválit vše“ pošle serveru JEN id karet, které stránka s filtry právě
// ukazuje a které jde schválit (kSchvaleniVse: čeká, smí rozhodnout, klient mezitím nenapsal); skryté karty a návrhy, které přišly
// po načtení stránky, se neschválí. Pro každého super admina; server bez 105 (bez typu u návrhů) řadu ani tlačítko nemá.

import type { ChatThread, KeSchvaleniPolozka, NavrhKeKontrole, SchvalitVseVysledek, ZpravyPriznaky } from './api/types';
import { OWNER_USER_ID } from './roles';

/** Nové = vlákno nebo návrh, ve kterém automatizace nic neposílala znovu; Znovu poslané = opak; Vše = bez filtru. */
export type NoveZnovu = 'vse' | 'nove' | 'znovu';

export interface FiltrZprav {
  /** jen klienti s označením Web na míru (super klienti, migrace 086) */
  superKlienti: boolean;
  /** Ke schválení (103): jen super klienti, výchozí zapnutý; vypnutý = stisknutá pilulka „Běžní klienti“ (bezni=1 v adrese).
   *  Zprávy ho nemají (vždy false). */
  jenSuper: boolean;
  /** Ke schválení (097): super klienti jen moji a mých Volajících (muj_super_klient), obyčejní klienti zůstávají; Zprávy ho nemají */
  moje: boolean;
  /** Ke schválení (099 večer): jen super klienti tohoto vlastníka (jeho jméno), VLASTNIK_ZADNY = bez vlastníka, null = vypnuto */
  vlastnik: string | null;
  /** Ke schválení (105): jen e-maily tohoto typu (klíč typu, TYPY_NAVRHU), null = všechny typy. Zprávy ho nemají (vždy null). */
  typ: string | null;
  /** automatizace čeká na člověka (Zprávy: příznak ceka; Ke schválení: návrh čeká na rozhodnutí) */
  ceka: boolean;
  /** vlákna o e-mailech (jen Zprávy; na stránce Ke schválení je e-mail každá karta) */
  email: boolean;
  noveZnovu: NoveZnovu;
  /** hledaný text (předmět a text zpráv, u návrhu předmět, text, adresa a jméno klienta) */
  hledat: string;
}

/** Všechno vypnuté: Zprávy bez filtru; na Ke schválení „Zrušit filtry“ = vidět všechno (i „Jen moji“ vypnuté). */
export const FILTR_VYCHOZI: FiltrZprav = { superKlienti: false, jenSuper: false, moje: false, vlastnik: null, typ: null, ceka: false, email: false, noveZnovu: 'vse', hledat: '' };
/** Hodnota filtru vlastníka (a adresy sv=-) pro super klienty bez vlastníka (099 večer). */
export const VLASTNIK_ZADNY = '-';
/** Nejdelší jméno vlastníka z adresy (ručně pokažená adresa nic nerozbije). */
const VLASTNIK_MAX = 100;
/** Výchozí filtr stránky Ke schválení (097): „Jen moji super klienti a mých volajících“ zapnutý, ostatní vypnuté. ⚠ Od 1. 12. 2026
 *  večer jen pro super adminy kromě Alberta; Albertův výchozí filtr je FILTR_VYCHOZI (vše vypnuté, mojeVychoziPro). ⚠ Od migrace 103
 *  stránka ke každému výchozímu filtru přidá jenSuper (filtrZAdresy s bezni: true); tahle konstanta je tvar 097 bez něj. */
export const FILTR_VYCHOZI_NAVRHY: FiltrZprav = { ...FILTR_VYCHOZI, moje: true };

/**
 * Je filtr „Jen moji klienti a mých volajících“ výchozí zapnutý pro přihlášeného? ⚠ Albert 1. 12. 2026 ~20:45: „by default for me
 * the filter should be off. I should see all the super clients by default.“ Albert (users.id 1) ne, každý jiný super admin ano (097).
 */
export function mojeVychoziPro(userId: number | null | undefined): boolean {
  return userId !== OWNER_USER_ID;
}

/**
 * Je pilulka „Běžní klienti“ na stránce Ke schválení výchozí stisknutá? ⚠ Migrace 104 (Albert 4. 12. 2026: „in the for approval
 * section, he should essentially have all the clients“): jen super adminovi, kterému server řekne schvaluje_tym (zapnuté schvalování
 * týmu); ostatním ne (103: napřed jen super klienti). Server bez 104 klíč nemá = ne.
 */
export function bezniVychoziPro(k: { schvaluje_tym?: unknown } | null | undefined): boolean {
  return k?.schvaluje_tym === true;
}
/**
 * Filtr Ke schválení z adresy pro super admina se schvalováním týmu (104). filtrZAdresy čte „Jen super klienti“ jako 103 (výchozí
 * zapnutý); tady se jeho výchozí stav otočí: bez bezni v adrese (i s pokaženou hodnotou) a s bezni=1 je „Běžní klienti“ stisknutá
 * (jenSuper vypnutý), bezni=0 nestisknutá (jen super klienti). Bez schvalování týmu (tym false) filtr beze změny.
 */
export function bezniPodleTymu(f: FiltrZprav, p: URLSearchParams, tym: boolean): FiltrZprav {
  if (!tym || p.get('bezni') === '0') return f;
  return { ...f, jenSuper: false };
}
/**
 * Typ e-mailu z adresy (105, jen stránka Ke schválení se serverem 105): typ=<klíč> vybere jeden typ; bez něj, s pokaženou hodnotou
 * nebo se serverem bez 105 (dostupne false) všechny typy. Zbytek filtru beze změny (filtrZAdresy, bezniPodleTymu); do adresy typ píše
 * filtrDoAdresy.
 */
export function typPodleAdresy(f: FiltrZprav, p: URLSearchParams, dostupne: boolean): FiltrZprav {
  const typ = dostupne ? vybranyTyp({ typ: (p.get('typ') ?? '').trim() }) : null;
  return typ === f.typ ? f : { ...f, typ };
}
/**
 * Adresa s filtrem Ke schválení pro super admina se schvalováním týmu (104). filtrDoAdresy píše stisknutou pilulku „Běžní klienti“
 * (bezni=1) jako 103; jemu je stisknutá výchozí, takže se nepíše, a nestisknutá (jen super klienti) se píše bezni=0. Bez
 * schvalování týmu (tym false) adresa beze změny.
 */
export function bezniTymDoAdresy(p: URLSearchParams, f: FiltrZprav, tym: boolean): URLSearchParams {
  if (!tym) return p;
  const q = new URLSearchParams(p);
  if (f.jenSuper === true) q.set('bezni', '0');
  else q.delete('bezni');
  return q;
}

/** Nejkratší hledaný text, se kterým se ptá server (jedno písmeno by našlo skoro všechno). */
export const HLEDAT_MIN = 2;
/** Nejdelší hledaný text (server delší odmítne). */
export const HLEDAT_MAX = 200;

/** Parametry adresy, které filtr používá (ostatní, třeba ?vlakno=, zůstávají). */
const KLICE = ['sk', 'bezni', 'moje', 'sv', 'typ', 'ceka', 'email', 'nz', 'q'] as const;
/** Platný klíč typu e-mailu (105) v adrese i ve filtru: malá písmena a podtržítko (ručně pokažená adresa nic nerozbije). */
const TYP_VZOR = /^[a-z_]{1,40}$/;

/**
 * Filtr z adresy; neznámá nebo pokažená hodnota = výchozí. `email` jen kde stránka filtr E-mail má; `moje` jen Ke schválení se
 * serverem 097: moje=1 zapnutý, moje=0 vypnutý, bez hodnoty (nebo pokažená) výchozí stav přihlášeného `mojeVychozi`
 * (mojeVychoziPro: Albert vypnutý, ostatní super admini zapnutý); `vlastnik` jen Ke schválení se serverem 099 večer (sv=<jméno>, sv=-);
 * `bezni` jen Ke schválení (103): jenSuper výchozí zapnutý pro každého, bezni=1 ho vypne (ukáže i běžné klienty), jiná hodnota nic.
 * Typ e-mailu (105) tu vždy null: čte ho jen stránka Ke schválení přes typPodleAdresy.
 */
export function filtrZAdresy(
  p: URLSearchParams,
  { email = true, moje = false, mojeVychozi = true, vlastnik = false, bezni = false }: { email?: boolean; moje?: boolean; mojeVychozi?: boolean; vlastnik?: boolean; bezni?: boolean } = {}
): FiltrZprav {
  const nz = p.get('nz');
  const sv = vlastnik ? (p.get('sv') ?? '').trim().slice(0, VLASTNIK_MAX) : '';
  const f: FiltrZprav = {
    superKlienti: p.get('sk') === '1',
    jenSuper: bezni && p.get('bezni') !== '1',
    moje: moje && (p.get('moje') === '1' || (mojeVychozi && p.get('moje') !== '0')),
    vlastnik: sv === '' ? null : sv,
    typ: null,
    ceka: p.get('ceka') === '1',
    email: email && p.get('email') === '1',
    noveZnovu: nz === 'nove' || nz === 'znovu' ? nz : 'vse',
    hledat: (p.get('q') ?? '').slice(0, HLEDAT_MAX),
  };
  // 099 večer: výběr vlastníka „Jen moji“ vypíná (adresa ho nese i s moje=0, ručně pokažená bez něj se čte stejně)
  if (f.vlastnik !== null) f.moje = false;
  return f;
}

/**
 * Nové parametry adresy s filtrem; výchozí hodnoty se nepíšou (u `moje` výchozí stav přihlášeného `mojeVychozi`: ostatním super
 * adminům se píše jen vypnutý moje=0, Albertovi jen zapnutý moje=1; u `bezni` (103, jen Ke schválení) jen stisknutá pilulka
 * „Běžní klienti“ bezni=1), cizí parametry zůstávají.
 */
export function filtrDoAdresy(
  f: FiltrZprav,
  puvodni: URLSearchParams,
  { moje = false, mojeVychozi = true, bezni = false }: { moje?: boolean; mojeVychozi?: boolean; bezni?: boolean } = {}
): URLSearchParams {
  const p = new URLSearchParams(puvodni);
  for (const k of KLICE) p.delete(k);
  if (f.superKlienti) p.set('sk', '1');
  if (bezni && f.jenSuper !== true) p.set('bezni', '1');
  if (moje && f.moje !== mojeVychozi) p.set('moje', f.moje ? '1' : '0');
  const sv = vybranyVlastnik(f);
  if (sv !== null) p.set('sv', sv.slice(0, VLASTNIK_MAX));
  const ty = vybranyTyp(f);   // 105
  if (ty !== null) p.set('typ', ty);
  if (f.ceka) p.set('ceka', '1');
  if (f.email) p.set('email', '1');
  if (f.noveZnovu !== 'vse') p.set('nz', f.noveZnovu);
  if (f.hledat !== '') p.set('q', f.hledat.slice(0, HLEDAT_MAX));
  return p;
}

/** Vybraný vlastník super klientů (099 večer), null = výběr vypnutý (i u starého objektu filtru bez klíče vlastnik). */
export function vybranyVlastnik(f: Pick<FiltrZprav, 'vlastnik'>): string | null {
  return typeof f.vlastnik === 'string' && f.vlastnik !== '' ? f.vlastnik : null;
}
/** Vybraný typ e-mailu (105), null = všechny typy (i u starého objektu filtru bez klíče typ nebo s pokaženou hodnotou). */
export function vybranyTyp(f: Partial<Pick<FiltrZprav, 'typ'>>): string | null {
  return typeof f.typ === 'string' && TYP_VZOR.test(f.typ) ? f.typ : null;
}

/** Kolik filtrů je zapnutých (hledání se počítá, jen když má aspoň HLEDAT_MIN znaků). */
export function pocetZapnutych(f: FiltrZprav): number {
  return [f.superKlienti, f.jenSuper === true, f.moje, vybranyVlastnik(f) !== null, vybranyTyp(f) !== null, f.ceka, f.email, f.noveZnovu !== 'vse', hledanyText(f) !== null].filter(Boolean).length;
}
export function filtrZapnuty(f: FiltrZprav): boolean {
  return pocetZapnutych(f) > 0 || f.hledat !== '';
}

/** Hledaný text pro server a pro porovnání: oříznutý, aspoň HLEDAT_MIN znaků, jinak null (= bez hledání). */
export function hledanyText(f: Pick<FiltrZprav, 'hledat'>): string | null {
  const t = f.hledat.trim();
  return t.length >= HLEDAT_MIN ? t.slice(0, HLEDAT_MAX) : null;
}

/** Potřebuje filtr příznaky ze serveru (zpravy_priznaky)? Super klienti stačí odznaky, ostatní ne. */
export function potrebujePriznaky(f: FiltrZprav): boolean {
  return f.ceka || f.email || f.noveZnovu !== 'vse' || hledanyText(f) !== null;
}

/** Text bez rozdílu velkých a malých písmen (doslova, jako ILIKE na serveru: diakritika rozhoduje). */
function obsahuje(kde: string | null | undefined, co: string): boolean {
  return !!kde && kde.toLocaleLowerCase('cs').includes(co.toLocaleLowerCase('cs'));
}

/** Množiny id z příznaků (jednou na odpověď serveru). */
export interface PriznakyMnoziny {
  ceka: Set<number>;
  email: Set<number>;
  znovu: Set<number>;
  hledani: Set<number> | null;
  /** hledaný text, ke kterému patří `hledani` (oříznutý) */
  hledat: string | null;
}
export function mnozinyPriznaku(p: ZpravyPriznaky | null | undefined, hledat: string | null): PriznakyMnoziny | null {
  if (!p) return null;
  return {
    ceka: new Set(p.ceka ?? []),
    email: new Set(p.email ?? []),
    znovu: new Set(p.znovu ?? []),
    hledani: Array.isArray(p.hledani) ? new Set(p.hledani) : null,
    hledat,
  };
}

type Klic = 'superKlienti' | 'jenSuper' | 'moje' | 'vlastnik' | 'typ' | 'ceka' | 'email' | 'nove' | 'znovu' | 'hledat';

/** Sedí vlákno na jeden filtr? `null` = nejde rozhodnout (příznaky se ještě načítají nebo nesedí k hledanému textu). */
function vlaknoSedi(t: ChatThread, k: Klic, f: FiltrZprav, pr: PriznakyMnoziny | null, jeSuperKlient: (kid: number) => boolean): boolean | null {
  switch (k) {
    case 'superKlienti':
      return t.kontakt_id !== null && jeSuperKlient(t.kontakt_id);
    case 'moje':   // jen Ke schválení (Zprávy filtr nemají a nezapínají)
    case 'vlastnik':
    case 'jenSuper':   // 103: jen Ke schválení
    case 'typ':        // 105: jen Ke schválení
      return true;
    case 'ceka':
      return pr ? pr.ceka.has(t.id) : null;
    case 'email':
      return pr ? pr.email.has(t.id) : null;
    case 'nove':
      return pr ? !pr.znovu.has(t.id) : null;
    case 'znovu':
      return pr ? pr.znovu.has(t.id) : null;
    case 'hledat': {
      const h = hledanyText(f);
      if (h === null) return true;
      // hned bez serveru: předmět, jméno klienta a náhled poslední zprávy; server přidá text všech zpráv vlákna
      if (obsahuje(t.subject, h) || obsahuje(t.kontakt_name, h) || obsahuje(t.last_message_preview, h)) return true;
      if (!pr || pr.hledani === null || pr.hledat !== h) return null;
      return pr.hledani.has(t.id);
    }
  }
}

function zapnuteKlice(f: FiltrZprav): Klic[] {
  const k: Klic[] = [];
  if (f.superKlienti) k.push('superKlienti');
  if (f.jenSuper === true) k.push('jenSuper');
  if (f.moje) k.push('moje');
  if (vybranyVlastnik(f) !== null) k.push('vlastnik');
  if (vybranyTyp(f) !== null) k.push('typ');
  if (f.ceka) k.push('ceka');
  if (f.email) k.push('email');
  if (f.noveZnovu === 'nove') k.push('nove');
  if (f.noveZnovu === 'znovu') k.push('znovu');
  if (hledanyText(f) !== null) k.push('hledat');
  return k;
}

export interface VysledekFiltru<T> {
  radky: T[];
  /** některý zapnutý filtr čeká na příznaky ze serveru (řádky, o kterých se nedá rozhodnout, zatím nejsou v seznamu) */
  ceka: boolean;
}

/** Vlákna podle filtru (pořadí ze serveru zůstává). */
export function filtrujVlakna(
  vlakna: ChatThread[],
  f: FiltrZprav,
  pr: PriznakyMnoziny | null,
  jeSuperKlient: (kid: number) => boolean
): VysledekFiltru<ChatThread> {
  const klice = zapnuteKlice(f);
  let nejiste = false;
  const radky = vlakna.filter((t) =>
    klice.every((k) => {
      const s = vlaknoSedi(t, k, f, pr, jeSuperKlient);
      if (s === null) nejiste = true;
      return s === true;
    })
  );
  return { radky, ceka: nejiste };
}

/** Počty u tlačítek filtrů: kolik vláken by zůstalo, kdyby se tenhle filtr přidal k ostatním zapnutým (null = nejde spočítat). */
export interface PoctyFiltru {
  superKlienti: number | null;
  /** jen Ke schválení (097) */
  moje?: number | null;
  /** jen Ke schválení (099 večer): kolik karet ukáže výběr vlastníka (klíč jméno, VLASTNIK_ZADNY = bez vlastníka) s ostatními filtry
   *  kromě „Jen moji“ (výběr vlastníka ho vypne) */
  vlastnici?: Record<string, number>;
  /** jen Ke schválení (103): kolik e-mailů běžných klientů ukáže pilulka „Běžní klienti“ s ostatními zapnutými filtry (tolik jich
   *  je skrytých, dokud je jenSuper zapnutý) */
  bezni?: number;
  /** jen Ke schválení (105): kolik karet ukáže výběr typu e-mailu (klíč typu) s ostatními zapnutými filtry (bez jiného výběru typu) */
  typy?: Record<string, number>;
  ceka: number | null;
  email: number | null;
  nove: number | null;
  znovu: number | null;
}
function pocet<T>(radky: T[], sedi: (r: T) => boolean | null): number | null {
  let n = 0;
  for (const r of radky) {
    const s = sedi(r);
    if (s === null) return null;
    if (s) n += 1;
  }
  return n;
}
export function poctyVlaken(
  vlakna: ChatThread[],
  f: FiltrZprav,
  pr: PriznakyMnoziny | null,
  jeSuperKlient: (kid: number) => boolean
): PoctyFiltru {
  const klice = zapnuteKlice(f);
  const sOstatnimi = (vynech: Klic[], pridej: Klic) => (t: ChatThread): boolean | null => {
    let nejiste = false;
    for (const k of [...klice.filter((x) => !vynech.includes(x)), pridej]) {
      const s = vlaknoSedi(t, k, f, pr, jeSuperKlient);
      if (s === false) return false;
      if (s === null) nejiste = true;
    }
    return nejiste ? null : true;
  };
  return {
    superKlienti: pocet(vlakna, sOstatnimi(['superKlienti'], 'superKlienti')),
    ceka: pocet(vlakna, sOstatnimi(['ceka'], 'ceka')),
    email: pocet(vlakna, sOstatnimi(['email'], 'email')),
    nove: pocet(vlakna, sOstatnimi(['nove', 'znovu'], 'nove')),
    znovu: pocet(vlakna, sOstatnimi(['nove', 'znovu'], 'znovu')),
  };
}

/* ---------- Ke schválení: návrhy e-mailů (data má stránka celá) ---------- */

/**
 * Znovu poslaný návrh: jeho žádost o schválení už automatizace připomněla (pripominek > 0, „PŘIPOMÍNKA: návrh e-mailu“), je to
 * nová verze vráceného návrhu (nahrazuje_id), nebo e-mail klientovi posílá něco znovu („posílám znovu odkaz“, „ještě jednou“,
 * „opět“, „přeposílám“, „připomínám“; super klienti 29. 11. 2026: #101 a #102). Stejný význam jako „znovu“ ve Zprávách.
 */
const ZNOVU_V_TEXTU = /(^|[^\p{L}\p{N}])(znovu|ještě jednou|opět|přeposílám|připomínám)(?![\p{L}\p{N}])/iu;
export function navrhZnovu(n: Pick<NavrhKeKontrole, 'pripominek' | 'nahrazuje_id' | 'predmet' | 'telo'>): boolean {
  return (n.pripominek ?? 0) > 0 || n.nahrazuje_id !== null || ZNOVU_V_TEXTU.test(`${n.predmet ?? ''}\n${n.telo ?? ''}`);
}

/** Návrh čeká na rozhodnutí (schválit nebo vrátit); schválený už jen čeká na odeslání automatizací. */
export function navrhCeka(n: Pick<NavrhKeKontrole, 'stav'>): boolean {
  return n.stav === 'ceka';
}

/**
 * Jen moji klienti a mých volajících. ⚠ Od migrace 099 bere muj ze serveru u každé položky (super klient, kterého přihlášený vlastní,
 * obyčejný klient, kterému volal on nebo jeho Volající). Server bez 099 (097): obyčejný klient (bez Web na míru) projde vždy, super
 * klient jen s muj_super_klient (označil ho přihlášený nebo jeho Volající, je jeho odpovědný super admin nebo schvalovatel).
 */
export function navrhMuj(p: Pick<KeSchvaleniPolozka, 'super_klient' | 'muj_super_klient' | 'muj'>): boolean {
  if (typeof p.muj === 'boolean') return p.muj;
  return p.super_klient === null || p.muj_super_klient === true;
}
/** Umí server filtr „Jen moji“ (097, od 099 muj)? Každá položka nese muj nebo muj_super_klient; prázdná stránka filtr nekreslí. */
export function mojeDostupne(polozky: Pick<KeSchvaleniPolozka, 'muj_super_klient' | 'muj'>[]): boolean {
  return polozky.length > 0 && polozky.every((p) => typeof p.muj === 'boolean' || typeof p.muj_super_klient === 'boolean');
}

/** Vlastník super klienta na kartě (099 večer): jméno, null = bez vlastníka; undefined = obyčejný klient nebo server bez 099. */
export function vlastnikKarty(p: Pick<KeSchvaleniPolozka, 'super_klient'>): string | null | undefined {
  const s = p.super_klient;
  if (!s || !Object.prototype.hasOwnProperty.call(s, 'vlastnik') || s.vlastnik === undefined) return undefined;
  return s.vlastnik || null;
}
/** Sedí karta na výběr vlastníka? Jen super klient toho vlastníka (VLASTNIK_ZADNY: super klient bez vlastníka). */
export function navrhVlastnika(p: Pick<KeSchvaleniPolozka, 'super_klient'>, vlastnik: string | null): boolean {
  if (vlastnik === null) return true;
  const v = vlastnikKarty(p);
  if (v === undefined) return false;
  return vlastnik === VLASTNIK_ZADNY ? v === null : v === vlastnik;
}
/**
 * Vlastníci super klientů na stránce (099 večer): jména seřazená podle abecedy (cs) a jestli je některý super klient bez vlastníka.
 * `dostupne` = server posílá vlastníka (klíč vlastnik u super klienta); bez super klientů nebo se serverem bez 099 filtry nejsou.
 */
export function vlastniciNavrhu(polozky: Pick<KeSchvaleniPolozka, 'super_klient'>[]): { jmena: string[]; bez: boolean; dostupne: boolean } {
  const jmena = new Set<string>();
  let bez = false;
  let dostupne = false;
  for (const p of polozky) {
    const v = vlastnikKarty(p);
    if (v === undefined) continue;
    dostupne = true;
    if (v === null) bez = true;
    else jmena.add(v);
  }
  return { jmena: [...jmena].sort((a, b) => a.localeCompare(b, 'cs')), bez, dostupne };
}

/** Typ e-mailu návrhu (105); null = server bez 105 (pole typ chybí). */
export function navrhTyp(n: Pick<NavrhKeKontrole, 'typ'>): string | null {
  return typeof n.typ === 'string' && n.typ !== '' ? n.typ : null;
}
/** Popis typu e-mailu pro pilulku: klíč, název a vysvětlení do bubliny. */
export interface TypNavrhu {
  klic: string;
  text: string;
  vysvetleni: string;
}
/**
 * Typy e-mailů (migrace 105, Albert 5. 12. 2026: „the first preview emails or the emails of all the possible stages the email are
 * for“), stejné klíče a názvy jako server (kontrola_navrh_typ_text), v pořadí fází, ve kterých klientovi píšeme. Typ určí server
 * při uložení návrhu (db/migration_105_typ_navrhu_schvalit_vse.sql, kontrola_navrh_typ_urci).
 */
export const TYPY_NAVRHU: readonly TypNavrhu[] = [
  { klic: 'prvni_navrh', text: 'První návrh webu',
    vysvetleni: 'První e-mail s náhledem webu po jeho postavení (i nové poslání návrhu, třeba na opravenou adresu).' },
  { klic: 'web_na_miru', text: 'Web na míru (SK1)',
    vysvetleni: 'E-mail klientovi s Web na míru: náhled podle jeho zadání nebo rámec SK1 „Návrh webu a inspirace“.' },
  { klic: 'jiny_vzhled', text: 'Jiný vzhled', vysvetleni: 'E-mail s jiným vzhledem webu (nový náhled z jiné šablony).' },
  { klic: 'pripominka', text: 'Připomínka',
    vysvetleni: 'Připomínka klientovi, který se po návrhu neozval (i domluvené „ozvěte se později“).' },
  { klic: 'po_odmitnuti', text: 'Po odmítnutí', vysvetleni: 'E-mail po odmítnutí nebo „Nekontaktovat“ v appce.' },
  { klic: 'odpoved', text: 'Odpověď klientovi', vysvetleni: 'Odpověď na e-mail, který klient poslal.' },
  { klic: 'pokyn', text: 'Na pokyn týmu',
    vysvetleni: 'E-mail, o který požádal někdo z týmu: zpráva v appce (Dovolání, vzkaz, poznámka) nebo živá session.' },
  { klic: 'faktura', text: 'Faktura a platba', vysvetleni: 'Faktura za hotový web a e-maily o platbě.' },
  { klic: 'ostatni', text: 'Ostatní', vysvetleni: 'Všechno ostatní (třeba odložená zpráva nebo stažení náhledu).' },
];
/** Popis typu podle klíče; neznámý typ (novější server) má název ze serveru (typ_text), jinak klíč. */
export function typPopis(klic: string, textServeru?: string | null): TypNavrhu {
  const t = TYPY_NAVRHU.find((x) => x.klic === klic);
  if (t) return t;
  const text = (textServeru ?? '').trim() || klic;
  return { klic, text, vysvetleni: text };
}
/**
 * Typy e-mailů na stránce (105): v pořadí TYPY_NAVRHU (neznámý typ ze serveru na konec) a jestli je filtr dostupný: server posílá
 * typ u každé karty (migrace 105). Bez karet nebo se serverem bez 105 řada „Typ e-mailu“ ani „Schválit vše“ nejsou.
 */
export function typyNavrhu(polozky: Pick<KeSchvaleniPolozka, 'navrh'>[]): { typy: TypNavrhu[]; dostupne: boolean } {
  const nalezene = new Map<string, string | null | undefined>();
  for (const p of polozky) {
    const t = navrhTyp(p.navrh);
    if (t !== null && !nalezene.has(t)) nalezene.set(t, p.navrh.typ_text);
  }
  const typy = [
    ...TYPY_NAVRHU.filter((t) => nalezene.has(t.klic)),
    ...[...nalezene.entries()].filter(([k]) => !TYPY_NAVRHU.some((t) => t.klic === k)).map(([k, text]) => typPopis(k, text)),
  ];
  return { typy, dostupne: polozky.length > 0 && polozky.every((p) => navrhTyp(p.navrh) !== null) };
}

function navrhSedi(p: KeSchvaleniPolozka, k: Klic, f: FiltrZprav): boolean {
  switch (k) {
    case 'superKlienti':
    case 'jenSuper':   // 103: výchozí stránka jen se super klienty
      return p.super_klient !== null;
    case 'moje':
      return navrhMuj(p);
    case 'vlastnik':
      return navrhVlastnika(p, vybranyVlastnik(f));
    case 'typ':
      return navrhTyp(p.navrh) === vybranyTyp(f);
    case 'ceka':
      return navrhCeka(p.navrh);
    case 'email':
      return true;
    case 'nove':
      return !navrhZnovu(p.navrh);
    case 'znovu':
      return navrhZnovu(p.navrh);
    case 'hledat': {
      const h = hledanyText(f);
      if (h === null) return true;
      return [p.navrh.predmet, p.navrh.telo, p.navrh.komu, p.kontakt.name, p.kontakt.firma, p.kontakt.email, p.kontakt.phone].some((x) => obsahuje(x, h));
    }
  }
}

export function filtrujNavrhy<T extends KeSchvaleniPolozka>(polozky: T[], f: FiltrZprav): T[] {
  const klice = zapnuteKlice({ ...f, email: false });
  return polozky.filter((p) => klice.every((k) => navrhSedi(p, k, f)));
}

export function poctyNavrhu(polozky: KeSchvaleniPolozka[], f: FiltrZprav): PoctyFiltru {
  const klice = zapnuteKlice({ ...f, email: false });
  const n = (vynech: Klic[], pridej: Klic) =>
    polozky.filter((p) => [...klice.filter((x) => !vynech.includes(x)), pridej].every((k) => navrhSedi(p, k, f))).length;
  // 099 večer: počet u vlastníka = jeho super klienti s ostatními filtry, bez „Jen moji“ a bez jiného výběru vlastníka
  const ostatni = klice.filter((x) => x !== 'moje' && x !== 'vlastnik');
  const vl = vlastniciNavrhu(polozky);
  const vlastnici: Record<string, number> = {};
  for (const v of [...vl.jmena, ...(vl.bez ? [VLASTNIK_ZADNY] : [])]) {
    vlastnici[v] = polozky.filter((p) => navrhVlastnika(p, v) && ostatni.every((k) => navrhSedi(p, k, f))).length;
  }
  // 103: běžní klienti, které by pilulka „Běžní klienti“ přidala k ostatním zapnutým filtrům (= kolik jich jenSuper teď skrývá)
  const bezni = polozky.filter((p) => p.super_klient === null && klice.every((k) => k === 'jenSuper' || navrhSedi(p, k, f))).length;
  // 105: počet u typu = karty toho typu s ostatními zapnutými filtry (bez jiného výběru typu)
  const bezTypu = klice.filter((x) => x !== 'typ');
  const typy: Record<string, number> = {};
  for (const t of typyNavrhu(polozky).typy) {
    typy[t.klic] = polozky.filter((p) => navrhTyp(p.navrh) === t.klic && bezTypu.every((k) => navrhSedi(p, k, f))).length;
  }
  return {
    superKlienti: n(['superKlienti'], 'superKlienti'),
    moje: n(['moje', 'vlastnik'], 'moje'),
    vlastnici,
    bezni,
    typy,
    ceka: n(['ceka'], 'ceka'),
    email: null,
    nove: n(['nove', 'znovu'], 'nove'),
    znovu: n(['nove', 'znovu'], 'znovu'),
  };
}

/**
 * Věta o skrytých e-mailech běžných klientů (103, Albert 1. 12. 2026 ~23:45: „by default they are filtered out“): ať nic nezmizí
 * potichu. n = kolik jich pilulka „Běžní klienti“ přidá (PoctyFiltru.bezni); 0 = žádná věta.
 */
export function skrytoBeznichText(n: number | null | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return '';
  if (n === 1) return 'Skryt 1 e-mail běžného klienta. Ukáže ho filtr „Běžní klienti“.';
  if (n >= 2 && n <= 4) return `Skryty ${n} e-maily běžných klientů. Ukáže je filtr „Běžní klienti“.`;
  return `Skryto ${n} e-mailů běžných klientů. Ukáže je filtr „Běžní klienti“.`;
}

/* ---------- Ke schválení: „Schválit vše“ (migrace 105) ---------- */

/** Nejvíc návrhů najednou (jako server, kontrola_navrh_schvalit_vse; stránka jich ze serveru dostane nejvýš 200). */
export const SCHVALIT_VSE_MAX = 200;

/**
 * Id návrhů, které „Schválit vše“ pošle serveru (migrace 105, Albert 5. 12. 2026: „it approves all the emails he is seeing with that
 * filter“): jen karty, které stránka s aktivními filtry ukazuje (karty = filtrujNavrhy), a z nich jen ty, které jde schválit: čeká,
 * přihlášený smí rozhodnout, klient mezitím nenapsal. Skryté karty a návrhy, které přišly po načtení stránky, tu nejsou, takže čekají.
 */
export function kSchvaleniVse(karty: Pick<KeSchvaleniPolozka, 'navrh'>[]): number[] {
  return karty
    .filter((p) => p.navrh.stav === 'ceka' && p.navrh.smi_rozhodnout === true && p.navrh.zastaraly !== true)
    .map((p) => p.navrh.id);
}

/** Tvar podle počtu: 1, 2 až 4, jinak (0 a 5 a víc). */
function tvar(n: number, jeden: string, dva: string, pet: string): string {
  return n === 1 ? jeden : n >= 2 && n <= 4 ? dva : pet;
}

/** Otázka potvrzení „Schválit vše“ s počtem zobrazených e-mailů, které se schválí: „Schválit 12 zobrazených e-mailů?“ */
export function schvalitVseOtazka(n: number): string {
  return `Schválit ${n} ${tvar(n, 'zobrazený e-mail', 'zobrazené e-maily', 'zobrazených e-mailů')}?`;
}

/** Věta po „Schválit vše“: kolik se schválilo a kolik přeskočilo (důvody vypíše stránka pod ní, SchvalitVseVysledek.preskocene). */
export function schvalitVseVysledekText(v: Pick<SchvalitVseVysledek, 'schvaleno' | 'preskoceno'>): string {
  const s = Number.isFinite(v.schvaleno) ? v.schvaleno : 0;
  const p = Number.isFinite(v.preskoceno) ? v.preskoceno : 0;
  const ok = s <= 0
    ? 'Nic se neschválilo.'
    : `${tvar(s, 'Schválen', 'Schváleny', 'Schváleno')} ${s} ${tvar(s, 'e-mail', 'e-maily', 'e-mailů')}, `
      + `${s === 1 ? 'odejde' : 'odejdou'} při nejbližším běhu automatizace.`;
  if (p <= 0) return ok;
  return `${ok} ${tvar(p, 'Přeskočen', 'Přeskočeny', 'Přeskočeno')} ${p} ${tvar(p, 'e-mail', 'e-maily', 'e-mailů')}:`;
}

/* ---------- texty (tlačítka a vysvětlení v bublině) ---------- */

export const FILTR_TEXTY = {
  superKlienti: 'Super klienti',
  /** 103: pilulka, která ukáže i e-maily běžných klientů (výchozí stránka jen super klienti) */
  bezni: 'Běžní klienti',
  moje: 'Jen moji klienti a mých volajících',
  /** 099 večer: „Super klienti: <vlastník>“ */
  vlastnik: 'Super klienti',
  bezVlastnika: 'Bez vlastníka',
  /** 105: řada pilulek podle typu e-mailu */
  typ: 'Typ e-mailu',
  /** 105: tlačítko a potvrzení hromadného schválení */
  schvalitVse: 'Schválit vše',
  ceka: 'Čeká na vstup',
  email: 'E-mail',
  vse: 'Vše',
  nove: 'Nové',
  znovu: 'Znovu poslané',
  zrusit: 'Zrušit filtry',
} as const;

export const FILTR_VYSVETLENI = {
  superKlienti: 'Jen klienti s označením Web na míru.',
  bezni:
    'Ukáže i e-maily běžných klientů (bez Web na míru): architektů, kterým každý e-mail schvaluje člověk, klientů s ručně '
    + 'zaškrtnutou kontrolou odpovědí a klientů týmu, jehož super admin schvaluje každý e-mail svým klientům (schvalování týmu). '
    + 'Bez ní stránka ukazuje jen super klienty; kdo schvaluje svůj tým, ji má stisknutou hned. Schválit smí každý super admin všechno.',
  vlastnik:
    'Jen super klienti, kteří patří tomuhle super adminovi (označil je on nebo jeho Volající). Vypne „Jen moji“; schválit smí '
    + 'každý super admin všechno.',
  bezVlastnika:
    'Super klienti bez vlastníka: označil je Albert nebo jeho Volající a Albert ještě neřekl, pod koho patří (Pavel, nebo Mikuláš). '
    + 'Do té doby je schvaluje Albert. Vypne „Jen moji“.',
  moje:
    'Jen tvoji klienti a klienti tvých Volajících: klient s Web na míru patří tomu, kdo ho označil (označil-li ho Volající, jeho '
    + 'super adminovi), ostatní klienti tomu, kdo jim volal. Schválit smí každý super admin všechno. Vypni, a uvidíš všechno.',
  cekaZpravy:
    'Automatizace čeká na člověka: její otázka bez odpovědi (odpověď z hovoru nebo poznámky se nepočítá), návrh e-mailu '
    + 'ke schválení, nebo se automatizace naposledy na něco zeptala.',
  cekaNavrhy: 'Návrh čeká, až ho schválíš nebo vrátíš s poznámkou (schválený už jen čeká na odeslání).',
  email: 'Vlákna o e-mailech: návrh ke schválení, odeslaný nebo přijatý e-mail, nedoručený e-mail.',
  noveZpravy: 'Vlákna, ve kterých automatizace nic neposílala znovu.',
  znovuZpravy:
    'Automatizace něco poslala znovu: připomínku návrhu ke schválení, novou verzi vráceného návrhu, návrh nebo e-mail '
    + 'klientovi znovu, zopakovanou otázku.',
  noveNavrhy: 'První verze e-mailu, která klientovi nic znovu neposílá a ještě nebyla připomenutá.',
  znovuNavrhy: 'E-mail posílá klientovi něco znovu (třeba odkaz na náhled), je to nová verze vráceného návrhu, nebo už byl připomenutý.',
  hledatZpravy: 'Hledá v předmětu, ve všech zprávách vlákna a ve jménu klienta.',
  hledatNavrhy: 'Hledá v předmětu a textu e-mailu, v adrese a ve jménu klienta.',
  typ: 'Jen e-maily jednoho typu (podle fáze, ve které klientovi píšeme). Kombinuje se s ostatními filtry; znovu klik typ vypne.',
  schvalitVse:
    'Schválí jen e-maily, které teď vidíš s vybranými filtry a které čekají na schválení. E-maily skryté filtrem a ty, které přijdou '
    + 'mezitím, počkají. Každý odejde při nejbližším běhu automatizace, stejně jako po tlačítku „Schválit a odeslat“ u návrhu.',
} as const;
