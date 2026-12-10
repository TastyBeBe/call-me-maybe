import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type {
  CekaniKind,
  CekaniKos,
  ChatMessage,
  DphStav,
  FlagKind,
  Kontakt,
  KontaktStatus,
  OborNika,
  OznaceniKategorie,
  Razeni,
  Rodina,
  Segment,
  ZnamkaFiltr,
} from './api';
import {
  BoltIcon,
  BrickIcon,
  BriefcaseIcon,
  CompassIcon,
  FlagIcon,
  FlameIcon,
  HomeIcon,
  HvezdaIcon,
  PhoneIcon,
  WrenchIcon,
} from './icons';
import { nikaInfo, STAV_NIKY_POPISEK, useNiky, viditelneNiky } from './obory';
import { isoDen, posunDen, prahaCas, prahaDen } from './praha';
import { jeKlicNiky, rodinaOf, SEGMENTY, segmentOf } from './segment';
import { OWNER_USER_ID } from './roles';
import { useZobrazenyStav } from './zobrazeni';

/** České popisky statusů kontaktu. */
export const STATUS_LABELS: Record<KontaktStatus, string> = {
  nekontaktovano: 'Nekontaktováno',
  nedovolano: 'Nedovoláno',
  odmitnuto: 'Odmítnuto',
  // migrace 050 (Albert 21. 10. 2026): kontakt není relevantní (starší člověk, není majitel); nevolá se, nepíše se
  nerelevantni: 'Nerelevantní',
  // migrace 059 (Albert 30. 10. 2026): nechce, abychom mu psali nebo volali; automatizace mu nic nepošle
  nekontaktovat: 'Nekontaktovat',
  zajem: 'Mají zájem',
  web_ve_vyrobe: 'Web ve výrobě',
  navrh_odeslan: 'Návrh odeslán',
  // migrace 059: odešla jednorázová nabídka poloviční ceny a čeká se na odpověď
  sleva_nabidnuta: 'Nabídnuta sleva',
  ceka_na_klienta: 'Čeká na klienta',
  // migrace 059: klient si řekl o čas
  pozdeji: 'Ozve se později',
  // migrace 059: návrh i nabídka odešly, klient do lhůty nenapsal. ⚠ Migrace 060 (Albert 1. 11. 2026: „you don't close
  // them, you archive them … we can pick them back up where they left off“) NAHRAZUJE popisek „Neodpověděl“: je to archiv,
  // ne konec (nová zpráva klienta nebo vstup člověka ho vrátí do práce)
  bez_odpovedi: 'Archiv – neodpověděl',
  upravy_ve_vyrobe: 'Úpravy ve výrobě',
  schvaleno: 'Schváleno',
  faktura_odeslana: 'Faktura odeslána',
  zaplaceno: 'Zaplaceno',
  domena_pripojena: 'Doména připojena',
  hotovo: 'Hotovo',
  pozastaveno: 'Pozastaveno',
  eskalace: 'Eskalace',
};

export const ALL_STATUSES = Object.keys(STATUS_LABELS) as KontaktStatus[];

/**
 * Důvod ruční změny stavu (migrace 059, Albert 30. 10. 2026): server (update_kontakt) změnu stavu bez krátkého důvodu
 * odmítne. Nejvýš 500 znaků, mezery a konce řádků server sloučí.
 * ⚠ Migrace 088 (Albert 29. 11. 2026: super admin změní u klienta jednu malou věc a uloží; žádný Volající nedostane nové
 * právo): důvod nemusí Albert (users.id 1) ani super admin (role super_admin), Volající (role admin) ano. NAHRAZUJE
 * „Albert (users.id 1) ho mít nemusí“ (jen Albert). Napsaný důvod se uloží vždy (status_duvod).
 * VÝJIMKA (koordinátor S48 29. 11. 2026, server 088 stejně): firmu oboru (rodina obor, rodinaOf) na Mají zájem (`novy`
 * zajem) super admin uloží jen s důvodem: souhlas firmy s e-mailem se z ruční změny počítá jen s napsaným důvodem, bez něj
 * by se nezapsal a náhled by firmě nikdy neodešel. Albert dál bez důvodu.
 * ⚠ Migrace 089 (Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason. Keep the
 * trade-firm zajem consent reason.“): důvod nemusí ani Volající (role admin) u klienta, kterého smí upravit; NAHRAZUJE
 * „Volající (role admin) ano“ z 088. Důvod chce appka (jako server 089) od každého kromě Alberta jen u firmy oboru měněné na
 * Mají zájem (souhlasOboruZDuvodu), na roli nezáleží; proto stavChceDuvod roli nebere (od 089 bez parametru role). Výběr
 * „Proč návrh odmítl“ (DuvodOdmitnuti) je jiná věc a Volajícímu zůstává povinný (KontaktDrawer, odmitnutiPovinne).
 */
export const STATUS_DUVOD_MAX = 500;
export function stavChceDuvod(
  userId: number,
  novy: KontaktStatus | null | undefined,
  segment: string | null | undefined
): boolean {
  if (userId === OWNER_USER_ID) return false;
  return souhlasOboruZDuvodu(novy, segment);
}

/** Změna firmy oboru na Mají zájem: z jejího důvodu se počítá souhlas firmy s e-mailem (migrace 064 a 088). */
export function souhlasOboruZDuvodu(novy: KontaktStatus | null | undefined, segment: string | null | undefined): boolean {
  return novy === 'zajem' && rodinaOf(segment) === 'obor';
}

/**
 * Co chybí k uložení detailu klienta (KontaktDrawer, migrace 088, Albert 29. 11. 2026: „the save button won't let them,
 * there are some requirements“; ⚠ NAHRAZUJE tlačítko vypnuté s vysvětlením jen v title, které na telefonu nikdo neviděl).
 * Tlačítko Uložit změny je vypnuté jen bez změny nebo při ukládání. Co chybí, říká věta `napoveda` u tlačítka, dokud to
 * chybí; klik na tlačítko ukáže `kliknuto` (role alert) a k poli `pole` (id v detailu, první chybějící v pořadí stránky)
 * posune a zaměří ho. `odmitnuti` = co chybí ve výběru „Proč návrh odmítl“ (duvodChybiPro z DuvodOdmitnuti, null = nic),
 * `duvodStavu` = povinný důvod změny stavu chybí (stavChceDuvod). `souhlasOboru` (souhlasOboruZDuvodu: firma oboru na Mají
 * zájem, koordinátor S48 29. 11. 2026) věta řekne proč: bez důvodu se nezapíše souhlas firmy s e-mailem a náhled jí neodejde.
 * Nic nechybí = null.
 */
export interface UlozeniChybi {
  pole: string;
  napoveda: string;
  kliknuto: string;
}
export const SOUHLAS_OBORU_VETA =
  'napiš krátce, proč má firma zájem (pole „Proč měníš stav“): bez důvodu se nezapíše její souhlas s e-mailem a náhled webu jí neodejde';
export function ulozeniChybi(o: {
  duvodStavu: boolean;
  odmitnuti: string | null;
  poleOdmitnuti: string;
  souhlasOboru?: boolean;
}): UlozeniChybi | null {
  const co: { pole: string; veta: string }[] = [];
  // pořadí jako na stránce: výběr „Proč návrh odmítl“ stojí nad polem „Proč měníš stav“
  if (o.odmitnuti) {
    const v = o.odmitnuti.trim().replace(/\.$/, '');
    co.push({ pole: o.poleOdmitnuti, veta: `${v.charAt(0).toLocaleLowerCase('cs')}${v.slice(1)} (pole „Proč návrh odmítl“)` });
  }
  if (o.duvodStavu) {
    co.push({ pole: 'duvod-stavu', veta: o.souhlasOboru ? SOUHLAS_OBORU_VETA : 'napiš krátce, proč měníš stav (pole „Proč měníš stav“)' });
  }
  if (co.length === 0) return null;
  const vety = co.map((c) => c.veta).join(' a ');
  return { pole: co[0].pole, napoveda: `Než uložíš: ${vety}.`, kliknuto: `Neuloženo: ${vety}. Pak ulož znovu.` };
}

/**
 * Věta pod důvodem změny stavu v detailu (audit soudržnosti 2. 11. 2026, nález R4). Důvod čte automatizace jen u Odmítnuto
 * (job rucni_odmitnuti, PLAYBOOK [2026-10-30] bod 6) a u architekta i u Nekontaktovat (stažení náhledu); u ostatních stavů
 * ho žádný agent nečte. ⚠ NAHRAZUJE „Důvod si přečte automatizace a podle něj pokračuje (třeba u „Odmítnuto“ po návrhu
 * pošle jednu nabídku poloviční ceny).“ z migrace 059, které slibovalo čtení u každé změny. Důvody předá až migrace 062.
 */
export const DUVOD_STAVU_NAPOVEDA =
  'Důvod čte automatizace jen u Odmítnuto (u architekta i u Nekontaktovat). Pokyn pro agenta napište do Vzkazů agentovi.';

/** Barvy status badge — výrazné, rozlišitelné, v paletě appky. */
export const STATUS_COLORS: Record<KontaktStatus, { bg: string; fg: string }> = {
  nekontaktovano: { bg: '#fdf6e9', fg: '#7b7695' },
  nedovolano: { bg: '#f6cd5e', fg: '#221e33' },
  odmitnuto: { bg: '#b9b3a7', fg: '#221e33' },
  // klidná šedofialová: konečný stav jako odmítnuto, ale jiná barva (nepočítá se jako odmítnutí)
  nerelevantni: { bg: '#c9c0e0', fg: '#221e33' },
  // migrace 059 (Albert 30. 10. 2026): tmavá vínová = nepsat, nevolat (jiná než eskalace a odmítnuto)
  nekontaktovat: { bg: '#7a2e3a', fg: '#fdf6e9' },
  // světle lososová vedle Návrh odeslán: nabídka odešla, čeká se
  sleva_nabidnuta: { bg: '#f3b49b', fg: '#221e33' },
  // klidná modrá: ozve se později (má vlastní budík)
  pozdeji: { bg: '#9fc6dc', fg: '#221e33' },
  // světlá teplá šedá vedle Odmítnuto: neodpověděl
  bez_odpovedi: { bg: '#e3dccf', fg: '#221e33' },
  zajem: { bg: '#3ea45c', fg: '#fdf6e9' },
  web_ve_vyrobe: { bg: '#d95b32', fg: '#fdf6e9' },
  navrh_odeslan: { bg: '#e4926f', fg: '#221e33' },
  ceka_na_klienta: { bg: '#e8b04b', fg: '#221e33' },
  upravy_ve_vyrobe: { bg: '#c4703f', fg: '#fdf6e9' },
  schvaleno: { bg: '#7bbf6a', fg: '#221e33' },
  faktura_odeslana: { bg: '#8e7cc3', fg: '#fdf6e9' },
  zaplaceno: { bg: '#2e7d4f', fg: '#fdf6e9' },
  domena_pripojena: { bg: '#4a90d9', fg: '#fdf6e9' },
  hotovo: { bg: '#221e33', fg: '#fdf6e9' },
  pozastaveno: { bg: '#a2988a', fg: '#221e33' },
  eskalace: { bg: '#e2596f', fg: '#fdf6e9' },
};

// třída status-badge (20. 10. 2026): podle ní e2e ověří, že detail cizího kontaktu Volajícího žádný stav neukazuje
// Migrace 071 (Albert 17. 11. 2026): s `kontaktId` odznak ukáže zobrazený stav přihlášeného u toho kontaktu
// (src/zobrazeni.ts, zobrazene_stavy), jinak skutečný; mění se jen popisek a barva, nikdy data
export function StatusBadge({ status, kontaktId }: { status: KontaktStatus; kontaktId?: number | null }) {
  const s = useZobrazenyStav(kontaktId, status);
  const c = STATUS_COLORS[s] ?? { bg: '#fdf6e9', fg: '#221e33' };
  return (
    <span className="badge status-badge" style={{ background: c.bg, color: c.fg }}>
      {STATUS_LABELS[s] ?? s}
    </span>
  );
}

/* ---------- Volající vidí stav jen u svých klientů (migrace 045, Albert 20. 10. 2026) ---------- */

/**
 * Cizí kontakt Volajícího (server poslal skryto true): jen jméno, telefon, e-mail, web, město, studio a IČO jako
 * dřív. Stav, známka, ceny, poznámky, příznak, kdo volal, nový web ani čekání v řádku nejsou. Albert 20. 10. 2026:
 * „they should only be able to see the status or how the website is going for the people they actually called“.
 * ⚠ NAHRAZUJE „Kontakty celé databáze se stavy vidí každý“ (migrace 023).
 */
export function jenZaklad(k: Pick<Kontakt, 'skryto'> | null | undefined): boolean {
  return k?.skryto === true;
}

/** Nápověda u cizího kontaktu (Kontakty, detail, karta ve volání). */
export const SKRYTO_NAPOVEDA =
  'Stav, poznámky a průběh webu vidíš jen u svých klientů, kterým jsi volal/a. U ostatních kontaktů jen jméno a kontakt.';

/** Buňka tabulky u cizího kontaktu: pomlčka bez hodnoty, vysvětlení v title. */
export function Skryto() {
  return (
    <span className="muted skryto" title={SKRYTO_NAPOVEDA}>
      —
    </span>
  );
}

/* ---------- červené příznaky (migrace 005) ---------- */

/** Krátké popisky příznaků — to, co uvidí volající i admin. */
export const FLAG_LABELS: Record<FlagKind, string> = {
  chybi_info: 'Nevíme, o koho jde',
  chybi_email: 'Chybí e-mail',
  email_neoveren: 'Neověřený e-mail',
  info_neoverene: 'Údaje z internetu',
  jine: 'Něco není v pořádku',
  neodpovida: 'Neodpovídá — zavolat',
};

/** Delší vysvětlení příznaku. Takhle ho ukazuje KARTA HOVORU; detail kontaktu bere
 *  flagHintDetail (níž), protože e-mail zapsaný v detailu příznak sám neruší. */
export const FLAG_HINTS: Record<FlagKind, string> = {
  chybi_info:
    'Nedokázali jsme dohledat, o jaký objekt jde — chybí lokalita i inzerát. Web nejde postavit naslepo.',
  // Samo zmizí jen při hovoru: resolve_call ruší chybi_email, když je e-mail vyplněný u zájmu
  // (pravidlo z migrace 005, vrácené migrací 029; appka posílá e-mail jen u zájmu).
  chybi_email:
    'Na tohoto klienta nemáme funkční e-mail, takže mu nejde poslat návrh. Až ho zjistíš při hovoru, zapiš ho do pole E-mail a ulož zájem — příznak pak zmizí sám.',
  email_neoveren:
    'E-mail jsme dohledali na internetu, ale klient ho nepotvrdil. Při hovoru ho prosím ověř.',
  info_neoverene:
    'Texty a fotky na webu pocházejí z internetu, klient je zatím nepotvrdil. Může v nich být nepřesnost.',
  jine: 'U tohoto klienta je něco nedořešeného — podrobnosti jsou v poznámce níže.',
  // ⚠ Migrace 060 (Albert 1. 11. 2026) NAHRAZUJE slib „příznak zmizí sám, jakmile se ozve nebo mu někdo zavolá“: hovor
  // s klientem mimo frontu se nedal zapsat, takže slib neplatil. Příznak je jen historie (migrace staré zrušila, nový nejde
  // dát); klienty, kteří mlčí, ukazuje označení k zavolání.
  neodpovida:
    'Klient si web vyžádal, my mu odpověděli a od té doby mlčí. Zavolej mu prosím. Je to starý příznak: od 1. 11. 2026 takové klienty ukazuje označení „Neodpověděl na změny“.',
};

/** Vysvětlení příznaku v DETAILU kontaktu. E-mail zapsaný v detailu ukládá update_kontakt,
 *  a ten příznak neruší (samo zmizí jen při hovoru, resolve_call). Nápověda proto tady
 *  nesmí slibovat, že příznak zmizí sám (kontakt 978, 18. 9.: e-mail zapsaný, příznak zůstal).
 *  Volající (readOnly) nemá tlačítko Vyřešeno ani pole e-mailu. */
/** U architekta (migrace 028) nejde u chybi_info o objekt a inzerát, ale o to, kdo je architekt
 *  (audit celé automatizace 1. 10. 2026, APP-2). Ostatní příznaky mají text společný. */
const FLAG_HINTS_ARCHITEKT: Partial<Record<FlagKind, string>> = {
  chybi_info:
    'Nedokázali jsme ověřit, o kterého architekta nebo ateliér jde (registr ČKA, ARES, web). Web nejde postavit naslepo.',
};

/** U firmy oboru (migrace 064, návrh 6.4) jde u chybi_info o to, která firma to je. */
const FLAG_HINTS_OBOR: Partial<Record<FlagKind, string>> = {
  chybi_info: 'Nepodařilo se ověřit, o kterou firmu jde (název, telefon a web nesedí dohromady). Web nejde postavit naslepo.',
};

/** Nápověda příznaku podle segmentu kontaktu (karta hovoru); od migrace 064 i pro niky oboru (rodina obor). */
export function flagHint(kind: FlagKind, segment?: string): string {
  const rodina = rodinaOf(segment);
  return (
    (rodina === 'architekt' && FLAG_HINTS_ARCHITEKT[kind]) ||
    (rodina === 'obor' && FLAG_HINTS_OBOR[kind]) ||
    FLAG_HINTS[kind]
  );
}

export function flagHintDetail(kind: FlagKind, readOnly: boolean, segment?: string): string {
  if (kind === 'chybi_email') {
    return readOnly
      ? 'Na tohoto klienta nemáme funkční e-mail, takže mu nejde poslat návrh. Když ho zjistíš, dej ho vědět svému super adminovi, příznak pak zruší on nebo ona.'
      : 'Na tohoto klienta nemáme funkční e-mail, takže mu nejde poslat návrh. E-mail zapsaný tady v detailu příznak sám nezruší — až je věc vyřešená, klikni na Vyřešeno.';
  }
  return flagHint(kind, segment);
}

export const ALL_FLAGS = Object.keys(FLAG_LABELS) as FlagKind[];

/**
 * Příznaky jen pro super adminy a Alberta (migrace 061, Albert 2. 11. 2026: „This should be exclusive to the super admins …
 * only the super admins will see this flag, but the callers don't need to see the [flag]“): „Údaje z internetu“. Volající
 * je nevidí nikde (pilulka, odznak, počet, karta ve volání, detail ani výběr druhu v detailu). Server 061 mu je neposílá,
 * tohle je druhá pojistka v appce.
 */
export const JEN_SUPER_FLAGS: FlagKind[] = ['info_neoverene'];

/** Vidí přihlášený tenhle druh příznaku? Super admin a Albert všechny, Volající všechny kromě JEN_SUPER_FLAGS. */
export function priznakVidi(kind: FlagKind | null | undefined, jaSuper: boolean): boolean {
  return !!kind && (jaSuper || !JEN_SUPER_FLAGS.includes(kind));
}

/**
 * Řádek pro přihlášeného: příznak, který nesmí vidět, zmizí i s poznámkou, časem a autorem (jako app_kontakt_ven od 061),
 * takže je řádek jako bez příznaku. Volající takový příznak v detailu nahradí vlastním („Označit klienta“), jak 061 dovolí.
 */
export function priznakProRoli<T extends Pick<Kontakt, 'flag_kind'>>(k: T, jaSuper: boolean): T {
  return k.flag_kind && !priznakVidi(k.flag_kind, jaSuper)
    ? { ...k, flag_kind: null, flag_note: null, flagged_at: null, flagged_by: null }
    : k;
}

/**
 * Příznaky, které jde v detailu nasadit (migrace 060, Albert 1. 11. 2026): bez `neodpovida`, ten nahradilo označení
 * k zavolání a server ho odmítne. ALL_FLAGS zůstává na popisky a počty (starý server ho může poslat).
 */
export const VOLITELNE_FLAGS: FlagKind[] = ALL_FLAGS.filter((f) => f !== 'neodpovida');

export const FLAG_COLORS: Record<FlagKind, { bg: string; fg: string }> = {
  chybi_info: { bg: '#c0392b', fg: '#fdf6e9' },
  chybi_email: { bg: '#e2596f', fg: '#fdf6e9' },
  email_neoveren: { bg: '#e4926f', fg: '#221e33' },
  info_neoverene: { bg: '#e8b04b', fg: '#221e33' },
  jine: { bg: '#a2988a', fg: '#221e33' },
  neodpovida: { bg: '#7a5cc4', fg: '#fdf6e9' },
};

/** Červený praporek v seznamech. Bez příznaku nevykreslí nic. */
export function FlagBadge({
  kontakt,
  compact = false,
}: {
  kontakt: Pick<Kontakt, 'flag_kind' | 'flag_note'>;
  compact?: boolean;
}) {
  const kind = kontakt.flag_kind;
  if (!kind) return null;
  const c = FLAG_COLORS[kind] ?? { bg: '#c0392b', fg: '#fdf6e9' };
  const label = FLAG_LABELS[kind] ?? kind;
  const title = kontakt.flag_note ? `${label} — ${kontakt.flag_note}` : label;
  if (compact) {
    return (
      <span className="flag-dot" style={{ color: c.bg }} title={title} aria-label={title}>
        <FlagIcon size={15} />
      </span>
    );
  }
  return (
    <span className="badge flag-badge" style={{ background: c.bg, color: c.fg }} title={title}>
      <FlagIcon size={13} /> {label}
    </span>
  );
}

/* ---------- označení k zavolání, mlčení a hvězda (migrace 060, Albert 1. 11. 2026) ---------- */

/** Dvě kategorie označení: každá jde filtrovat zvlášť. */
export const OZNACENI_LABELS: Record<OznaceniKategorie, string> = {
  navrh: 'Neodpověděl na návrh',
  zmeny: 'Neodpověděl na změny',
};

/** Co označení znamená a co s ním volající udělá (detail, okno Zavolal/a jsem). Bez slibu e-mailu (připomínku řídí přepínač). */
export const OZNACENI_HINTS: Record<OznaceniKategorie, string> = {
  navrh: 'Dostal od nás náhled webu a víc než 5 pracovních dní neodpověděl. Zavolej mu a zeptej se, jestli se na web podíval.',
  zmeny: 'Napsal nám, my jsme změny udělali a odpověděli, a od té doby víc než 5 pracovních dní mlčí. Zavolej mu a zeptej se, jestli se na změny podíval.',
};

export const ALL_OZNACENI = Object.keys(OZNACENI_LABELS) as OznaceniKategorie[];

export const OZNACENI_COLORS: Record<OznaceniKategorie, { bg: string; fg: string }> = {
  navrh: { bg: '#4a90d9', fg: '#fdf6e9' },
  zmeny: { bg: '#2f6d8f', fg: '#fdf6e9' },
};

/** Odznak kategorie označení (seznamy, detail). Bez označení nevykreslí nic. */
export function OznaceniBadge({ kategorie }: { kategorie: OznaceniKategorie | null | undefined }) {
  if (!kategorie || !OZNACENI_LABELS[kategorie]) return null;
  const c = OZNACENI_COLORS[kategorie];
  return (
    <span className={`badge oznaceni-badge ozn-${kategorie}`} style={{ background: c.bg, color: c.fg }} title={OZNACENI_HINTS[kategorie]}>
      <PhoneIcon size={12} /> {OZNACENI_LABELS[kategorie]}
    </span>
  );
}

/**
 * Označený klient, kterému se náš e-mail vrátil (audit soudržnosti 2. 11. 2026, nález STUCK-9): příznak „Chybí e-mail“
 * (chybi_email) u otevřeného označení dává odraz e-mailu (orchestrator/odrazy.py), klient návrh (u změn naši poslední
 * zprávu) nejspíš nikdy neviděl. Řádek Označených to řekne hned vedle skupiny, ať se volající neptá, jestli se na web
 * podíval. Bez označení nic: tam stačí příznak sám. Jiné druhy příznaku ne (email_neoveren = adresa funguje, jen ji
 * klient nepotvrdil).
 */
export function emailSeVratil(k: Pick<Kontakt, 'ozn_kategorie' | 'flag_kind'>): boolean {
  return !!k.ozn_kategorie && k.flag_kind === 'chybi_email';
}

/** Nápověda u „e-mail se vrátil“ podle skupiny označení (title; co dál, říká poznámka příznaku v témže řádku). */
export function emailSeVratilNapoveda(kategorie: OznaceniKategorie | null | undefined): string {
  const co = kategorie === 'zmeny' ? 'naši poslední zprávu' : 'návrh webu';
  return `Náš e-mail se vrátil jako nedoručený, klient ${co} nejspíš neviděl. Při hovoru zjisti platný e-mail (víc v poznámce příznaku).`;
}

/** „e-mail se vrátil“ vedle odznaku skupiny označení (řádek Označených). Jinak nevykreslí nic. */
export function EmailSeVratil({ kontakt }: { kontakt: Pick<Kontakt, 'ozn_kategorie' | 'flag_kind'> }) {
  if (!emailSeVratil(kontakt)) return null;
  return (
    <span className="badge ozn-odraz" title={emailSeVratilNapoveda(kontakt.ozn_kategorie)}>
      e-mail se vrátil
    </span>
  );
}

/* ---------- „Zavolal/a jsem“ i bez označení a šestý výsledek „Chce web“ (migrace 062, Albert 2. 11. 2026) ---------- */
// Albert 2. 11. 2026: „I would like to have this also in my clients section … even if the client isn't marked yet and you call
// them again, you should have like a I called them button … you can even add [it] to the contacts section“. Server
// (zapis_hovor) sám vybere větev: otevřené označení přihlášeného = zápis jako v 061, jinak další hovor bez označení
// (oznaceno false). Appka jen neukáže tlačítko tam, kde by ho server odmítl (rozhodnutí D3 a D11 zadání 062).

/**
 * Stavy, u kterých se dovolání BEZ označení nezapisuje (D11): fronta volání (nekontaktovano a nedovolano: hovor se zapíše
 * výsledkem ve Volání), Nekontaktovat a Nerelevantní (nevolá se) a odmítnutí, s náhledem i bez něj, i s nabídnutou slevou
 * (Albert 2. 11. 2026: „if the client refuses the preview on the first call, I don't think we should be calling them
 * again“). Kampaňová chata ve stavu Nabídnuta sleva tlačítko má přes své označení (dovolatSmi).
 */
export const DOVOLANI_NE: KontaktStatus[] = ['nekontaktovano', 'nedovolano', 'nekontaktovat', 'nerelevantni', 'odmitnuto', 'sleva_nabidnuta'];

/**
 * Klient web objednal (D3): „Nechce web“ ani „Nechce, abychom ho kontaktovali“ se mu tlačítkem nezapíše (stav se mění
 * v detailu, od migrací 088 a 089 i bez důvodu). Eskalace a Pozastaveno po prodeji pozná jen server (podle historie prodeje).
 */
export const PRODEJ: KontaktStatus[] = ['schvaleno', 'faktura_odeslana', 'zaplaceno', 'domena_pripojena', 'hotovo'];

/**
 * Starý příznak „NEKONTAKTOVAT …“ (poznámka příznaku z doby před stavem nekontaktovat, ARCHITEKTI-PRAVIDLA M bod 2): server
 * dovolání odmítne jako u stavu Nekontaktovat (⚠ 3. 11. 2026, ověření 062, DB F3; stejný výraz jako oznaceni_kandidati).
 */
export function priznakNekontaktovat(k: Partial<Pick<Kontakt, 'flag_note'>>): boolean {
  return (k.flag_note ?? '').replace(/^\s+/, '').toUpperCase().startsWith('NEKONTAKTOVAT');
}

/**
 * Má řádek „Zavolal/a jsem“? (D11) Ne u cizího kontaktu Volajícího (skryto) a ne s příznakem NEKONTAKTOVAT (ověření 062,
 * DB F3); u otevřeného označení, které přihlášený vidí, vždy (jako Označené od 060); jinak jen ten, kdo klienta smí upravit
 * (smi_upravit), a ne ve stavech DOVOLANI_NE. ⚠ 3. 11. 2026 NAHRAZUJE vzorec D11 bez příznaku.
 */
export function dovolatSmi(
  k: Pick<Kontakt, 'skryto' | 'ozn_kategorie' | 'smi_upravit' | 'status'> & Partial<Pick<Kontakt, 'flag_note'>>
): boolean {
  return !jenZaklad(k) && !priznakNekontaktovat(k) && (!!k.ozn_kategorie || (k.smi_upravit === true && !DOVOLANI_NE.includes(k.status)));
}

/** Má klient náhled webu? (odkaz na nový web nebo odeslaný návrh; okno „Zavolal/a jsem“ podle toho říká, co udělá automatizace) */
export function maNahled(k: Pick<Kontakt, 'live_url' | 'first_proposal_at'>): boolean {
  return !!k.live_url || !!k.first_proposal_at;
}

/* ---------- menu stavů a plánování hovoru v detailu (migrace 062, rozhodnutí D19; Albert 2. 11. 2026: „Limit it“) ---------- */

/** Stav, který nastavuje jen automatizace, když nabídku pošle (update_kontakt ho od 062 člověku odmítne). */
export const STAVY_JEN_AUTOMATIZACE: KontaktStatus[] = ['sleva_nabidnuta'];
/** Stavy jen pro klienta, který už dostal návrh (first_proposal_at): klient ve frontě volání má Naplánovat hovor. */
export const STAVY_JEN_PO_NAVRHU: KontaktStatus[] = ['pozdeji', 'bez_odpovedi'];
/** Stavy, ve kterých se hovor neplánuje (zavolat_naplanovat je od 062 odmítne a změna na ně zruší čekající hovory). */
export const STAVY_BEZ_HOVORU: KontaktStatus[] = ['nekontaktovat', 'nerelevantni', 'odmitnuto'];

/**
 * Stavy v rozbalovacím menu detailu (D19): bez Nabídnuté slevy a bez Ozve se později a Archivu u klienta bez návrhu; stávající
 * stav klienta je v menu vždy (jinak by výběr nic neukazoval). Server (update_kontakt) to hlídá sám, menu jen neukáže, co by
 * odmítl.
 */
export function stavyVMenu(k: Pick<Kontakt, 'status' | 'first_proposal_at'>): KontaktStatus[] {
  return ALL_STATUSES.filter(
    (s) => s === k.status || (!STAVY_JEN_AUTOMATIZACE.includes(s) && (!STAVY_JEN_PO_NAVRHU.includes(s) || !!k.first_proposal_at))
  );
}

/** Jde klientovi v detailu naplánovat hovor? (D19: u Nekontaktovat, Nerelevantní a Odmítnuto ne) */
export function hovorPlanovatSmi(k: Pick<Kontakt, 'status'>): boolean {
  return !STAVY_BEZ_HOVORU.includes(k.status);
}

/** Věta pod důvodem změny stavu na Nekontaktovat, Nerelevantní nebo Odmítnuto (D19: čekající hovory klienta se zruší). */
export const ZMENA_RUSI_HOVORY = 'Naplánované hovory klienta se tím zruší.';

/** Známky ve filtru seznamů: A, B, C a „bez známky“ (rating null). */
export const ZNAMKA_FILTR_LABELS: Record<ZnamkaFiltr, string> = { A: 'A', B: 'B', C: 'C', bez: 'bez známky' };
export const ALL_ZNAMKY_FILTR = Object.keys(ZNAMKA_FILTR_LABELS) as ZnamkaFiltr[];

/** „1 prac. den“, „3 prac. dny“, „12 prac. dní“ (mlci_pd od serveru); bez mlčení „—“. */
export function formatMlci(pd: number | null | undefined): string {
  if (pd === null || pd === undefined || Number.isNaN(pd)) return '—';
  const slovo = pd === 1 ? 'den' : pd >= 2 && pd <= 4 ? 'dny' : 'dní';
  return `${pd} prac. ${slovo}`;
}

/**
 * „Mlčí od“ (Albert 1. 11. 2026): u označení na návrh od prvního návrhu, u označení na změny a bez označení od naší
 * poslední zprávy. Klient, který nemlčí (mlci_pd null), nemlčí od ničeho.
 */
export function mlciOd(
  k: Pick<Kontakt, 'mlci_pd' | 'ozn_kategorie' | 'ozn_mlci_od' | 'first_proposal_at' | 'last_our_reply_at'>
): string | null {
  if (k.ozn_mlci_od) return k.ozn_mlci_od;
  if (k.mlci_pd === null || k.mlci_pd === undefined) return null;
  return k.ozn_kategorie === 'navrh' ? k.first_proposal_at ?? k.last_our_reply_at : k.last_our_reply_at;
}

/** Den YYYY-MM-DD (lhůta od serveru) jako „5. 11. 2026“. */
export function formatDatumDne(datum: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(datum ?? '');
  if (!m) return '—';
  return `${Number(m[3])}. ${Number(m[2])}. ${m[1]}`;
}

/** Lhůta na zavolání (bez slibu e-mailu: platí, ať je přepínač připomínek zapnutý, nebo ne; odeslanou připomínku ukáže pripominkaOdeslanaText). */
export function lhutaText(datum: string | null | undefined): string {
  return datum ? `Lhůta na zavolání do ${formatDatumDne(datum)}` : '';
}

/**
 * Buňka „Mlčí“ v seznamech (Kontakty, Moji klienti): odznak označení, kolik pracovních dní klient mlčí, a pod tím naše
 * poslední zpráva a kdy klient napsal naposledy (nebo „nikdy“). Cizí kontakt Volajícího (skryto) má pomlčku jako ostatní
 * soukromé buňky (045): server mu klíče mlčení ani označení nepošle.
 */
export function MlceniBunka({ kontakt }: { kontakt: Kontakt }) {
  if (jenZaklad(kontakt)) return <Skryto />;
  const od = mlciOd(kontakt);
  return (
    <span className="mlceni-bunka">
      <OznaceniBadge kategorie={kontakt.ozn_kategorie} />
      <span className={`mlci-pd${kontakt.mlci_pd != null && kontakt.mlci_pd >= 5 ? ' dlouho' : ''}`} title={od ? `mlčí od ${formatDatumPraha(od)}` : undefined}>
        {formatMlci(kontakt.mlci_pd)}
      </span>
      <span className="muted mlci-zpravy">
        naše {kontakt.last_our_reply_at ? formatDatumPraha(kontakt.last_our_reply_at) : '—'} · klient{' '}
        {kontakt.last_client_reply_at ? formatDatumPraha(kontakt.last_client_reply_at) : 'nikdy'}
      </span>
    </span>
  );
}

/**
 * hvezda_kdo hvězdy od automatizace (migrace 063, Albert 1. 11. 2026: hvězdu dává i automatizace, když zpráva klienta jasně
 * ukazuje velký zájem). Není to jméno kolegy, server ho nemaskuje; appka ho ukáže i s důvodem.
 */
export const HVEZDA_AUTOMATIZACE = 'automatizace';

/** „dala ji automatizace“ nebo „dal/a Petra“ (popisek hvězdy, přehled). */
export function hvezdaKdoText(kdo: string | null | undefined): string {
  return kdo === HVEZDA_AUTOMATIZACE ? 'dala ji automatizace' : `dal/a ${kdo || '—'}`;
}

/** Kdo a kdy hvězdu dal (title u odznaku a v detailu); u automatizace „dala ji automatizace … · důvod“. */
export function hvezdaPopis(k: Pick<Kontakt, 'hvezda_at' | 'hvezda_kdo' | 'hvezda_duvod'>): string {
  if (!k.hvezda_at) return 'Bez hvězdy';
  return `Velký zájem (hvězda) · ${hvezdaKdoText(k.hvezda_kdo)} ${formatDatumPraha(k.hvezda_at)}${k.hvezda_duvod ? ` · ${k.hvezda_duvod}` : ''}`;
}

/**
 * Pod lhůtou v Označených (migrace 063, Albert 1. 11. 2026: po lhůtě na zavolání pošle automatizace jednu připomínku
 * e-mailem): „Připomínka odeslána 18. 11. 2026“ z ozn_pripominka_at; bez připomínky prázdné.
 */
export function pripominkaOdeslanaText(iso: string | null | undefined): string {
  return iso ? `Připomínka odeslána ${formatDatumPraha(iso)}` : '';
}

/** Odznak hvězdy (jen ke čtení). Bez hvězdy, nebo u cizího kontaktu (klíč chybí), nevykreslí nic. */
export function HvezdaOdznak({ kontakt }: { kontakt: Pick<Kontakt, 'hvezda_at' | 'hvezda_kdo' | 'hvezda_duvod'> }) {
  if (!kontakt.hvezda_at) return null;
  const popis = hvezdaPopis(kontakt);
  return (
    <span className="hvezda-odznak" title={popis} aria-label={popis}>
      <HvezdaIcon size={16} />
    </span>
  );
}

export function Spinner({ label = 'Načítám…' }: { label?: string }) {
  return <div className="loading">{label}</div>;
}

export function ErrorBox({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <div className="error-box">{children}</div>;
}

/** Potvrzovací modal ve stylu appky. */
export function ConfirmModal({
  title,
  children,
  confirmLabel,
  confirmClass = 'warn',
  cancelLabel = 'Zpět',
  onConfirm,
  onCancel,
  busy = false,
  confirmDisabled = false,
  scrimClassName,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  confirmClass?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** potvrzení zatím nejde (Přehled vedení úkol 12: ve volání chybí povinný důvod odmítnutí klienta s návrhem) */
  confirmDisabled?: boolean;
  /** třída navíc pro pozadí okna (úkol 12: `nad-prokchopem` = okno nad sloupcem prasátka, styles.css) */
  scrimClassName?: string;
}) {
  return (
    <div className={scrimClassName ? `scrim ${scrimClassName}` : 'scrim'} onClick={onCancel}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{title}</h3>
        {children && <div className="modal-body">{children}</div>}
        <div className="modal-actions">
          <button className="pill-btn" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button className={`pill-btn ${confirmClass}`} onClick={onConfirm} disabled={busy || confirmDisabled}>
            {busy ? 'Ukládám…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Telefonní čísla oddělená čárkou nebo středníkem vykreslí jako klikatelné tel: odkazy.
 * Středník mají v tabulce architekti (migrace 028); chatám se nic nemění.
 * `onDial` (karta ve volání) se zavolá při kliknutí na číslo: vytočená karta je rozdělaná
 * a přepnutí segmentu ji tiše nevrátí do fronty (audit APP-3).
 */
export function PhoneLinks({ phone, onDial }: { phone: string | null; onDial?: () => void }) {
  if (!phone || !phone.trim()) return <span className="muted">bez telefonu</span>;
  const parts = phone
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <span className="phone-links">
      {parts.map((p, i) => (
        <a key={i} className="phone-link" href={`tel:${p.replace(/\s+/g, '')}`} onClick={onDial}>
          {p}
        </a>
      ))}
    </span>
  );
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

/* ---------------------------------------------------------------------------
   Čekání na odpověď (migrace 014). Popisky a délka čekání česky.
   --------------------------------------------------------------------------- */

export const CEKANI_LABELS: Record<CekaniKind, string> = {
  ceka_prvni: 'Čeká na první odpověď',
  ceka_po_odpovedi: 'Čeká po naší odpovědi',
};

export const CEKANI_HINTS: Record<CekaniKind, string> = {
  ceka_prvni: 'Poslali jsme návrh webu a klient se zatím vůbec neozval.',
  ceka_po_odpovedi: 'Klient si web vyžádal, my mu odpověděli a od té doby mlčí.',
};

export const ALL_CEKANI = Object.keys(CEKANI_LABELS) as CekaniKind[];

/** Koše podle stáří — výchozí je `k_zavolani`, aby začátek seznamu nezaplavili roční mlčenlivci. */
export const KOS_LABELS: Record<CekaniKos, string> = {
  cerstve: 'Čerstvé (do 7 dní)',
  k_zavolani: 'K zavolání (7–30 dní)',
  vlazne: 'Vlažné (1–2 měsíce)',
  vychladle: 'Vychladlé (2+ měsíce)',
};

export const ALL_KOSE = Object.keys(KOS_LABELS) as CekaniKos[];

/** „3 dny", „14 dní", „2 měsíce" — jak dlouho už se čeká. */
export function formatCekani(since: string | null | undefined): string {
  if (!since) return '—';
  const t = new Date(since).getTime();
  if (Number.isNaN(t)) return '—';
  const dny = Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
  if (dny === 0) return 'dnes';
  if (dny < 60) return `${dny} ${dny === 1 ? 'den' : dny <= 4 ? 'dny' : 'dní'}`;
  const m = Math.floor(dny / 30);
  return `${m} ${m <= 4 ? 'měsíce' : 'měsíců'}`;
}

/* ---------------------------------------------------------------------------
   Řazení seznamů (migrace 056, Albert 27. 10. 2026: „sort them … from the newest to the oldest updated client“;
   ⚠ migrace 057, Albert 28. 10. 2026: „both filters. One for the latest change regarding anything like if we send them a
   proposal or status change, and the second one should be just the last time they were called“). Poslední změna = sloupec
   „Změněno“ (posledni_zmena: nejpozdější z úpravy v appce, změny stavu, odeslaného návrhu a odpovědí, i od automatizace;
   ⚠ NAHRAZUJE „updated_at, ne změna stavu od agenta“ z 056). Poslední hovor = sloupec s datem a časem posledního hovoru
   (posledni_hovor; Volajícímu jen jeho vlastní hovory, 045). Kontakty pro každého, Moji klienti jen super admin.
   ⚠ Migrace 060 (Albert 1. 11. 2026: Volající mají v Moji klienti všechny filtry, nad svými klienty) NAHRAZUJE „Moji klienti
   jen super admin“: řazení i filtry mají v Moji klienti a v Označených všichni; přibylo „Nejdéle bez odpovědi“ (mlceni)
   a „Hvězda nejdřív“ (hvezda).
   --------------------------------------------------------------------------- */

export const RAZENI_LABELS: Record<Razeni, string> = {
  zmena_nejnovejsi: 'Podle poslední změny (od nejnovější)',
  zmena_nejstarsi: 'Podle poslední změny (od nejstarší)',
  hovor_nejnovejsi: 'Podle posledního hovoru (od nejnovějšího)',
  hovor_nejstarsi: 'Podle posledního hovoru (od nejstaršího)',
  // migrace 060 (Albert 1. 11. 2026: „sort by longest silence / star first“)
  mlceni: 'Nejdéle bez odpovědi',
  hvezda: 'Hvězda nejdřív',
};

/** Volajícímu se do posledního hovoru počítají jen jeho hovory (migrace 057, 045): popisky to říkají. */
export const RAZENI_LABELS_MOJE: Record<Razeni, string> = {
  ...RAZENI_LABELS,
  hovor_nejnovejsi: 'Podle mého posledního hovoru (od nejnovějšího)',
  hovor_nejstarsi: 'Podle mého posledního hovoru (od nejstaršího)',
};

export const ALL_RAZENI = Object.keys(RAZENI_LABELS) as Razeni[];

/** Nadpis sloupce s posledním hovorem (migrace 057): Volajícímu „Můj poslední hovor“ (počítají se jen jeho hovory). */
export function hovorNadpis(jenMojeHovory: boolean): string {
  return jenMojeHovory ? 'Můj poslední hovor' : 'Poslední hovor';
}

/** Nápověda ke sloupci s posledním hovorem (title). */
export function hovorNapoveda(jenMojeHovory: boolean): string {
  return jenMojeHovory
    ? 'Kdy jsi klientovi naposledy volal/a ty (hovory kolegů se nepočítají).'
    : 'Kdy klientovi naposledy kdokoli volal (datum a čas hovoru).';
}

/**
 * Čas pro sloupec „Změněno“ (migrace 057): posledni_zmena od serveru; když chybí (server bez 057, řádek z úpravy v detailu)
 * nebo je starší, updated_at (úprava v appce ho posune hned, seznam se pak načte znovu).
 */
export function zmenenoKdy(k: Pick<Kontakt, 'updated_at' | 'posledni_zmena'>): string {
  const z = k.posledni_zmena;
  if (!z) return k.updated_at;
  return new Date(z).getTime() >= new Date(k.updated_at).getTime() ? z : k.updated_at;
}

/**
 * Výběr řazení seznamu; '' = výchozí pořadí serveru. `jenMojeHovory` = Volající: do posledního hovoru se mu počítají jen
 * jeho hovory (migrace 057), popisky to říkají.
 */
export function RazeniSelect({
  value,
  onChange,
  jenMojeHovory = false,
}: {
  value: Razeni | '';
  onChange: (r: Razeni | '') => void;
  jenMojeHovory?: boolean;
}) {
  const popisky = jenMojeHovory ? RAZENI_LABELS_MOJE : RAZENI_LABELS;
  return (
    <select
      className="razeni-select"
      value={value}
      onChange={(e) => onChange(e.target.value as Razeni | '')}
      aria-label="Řazení"
      title={`Poslední změna = sloupec Změněno (úprava v appce, změna stavu, odeslaný návrh nebo odpověď, i od automatizace). Poslední hovor = ${
        jenMojeHovory ? 'kdy jsi klientovi naposledy volal/a ty' : 'kdy klientovi naposledy kdokoli volal'
      }. Nejdéle bez odpovědi = kolik pracovních dní klient mlčí od naší poslední zprávy. Hvězda nejdřív = klienti s velkým zájmem napřed.`}
    >
      <option value="">Řazení: výchozí</option>
      {ALL_RAZENI.map((r) => (
        <option key={r} value={r}>
          {popisky[r]}
        </option>
      ))}
    </select>
  );
}

/** Do kterého koše čekání spadá — stejné hranice jako v SQL (kontakt_kos). */
export function kosOf(since: string | null | undefined): CekaniKos | null {
  if (!since) return null;
  const t = new Date(since).getTime();
  if (Number.isNaN(t)) return null;
  const dny = (Date.now() - t) / 86_400_000;
  if (dny < 7) return 'cerstve';
  if (dny < 30) return 'k_zavolani';
  if (dny < 60) return 'vlazne';
  return 'vychladle';
}

/**
 * Popisek u zprávy, která navrhuje pravidlo pro všechny agenty (migrace 024). Návrh se
 * do pravidel dostane, až ho schválí Albert — do té doby se jím řídí jen tenhle případ.
 */
export function pravidloPopisek(m: Pick<ChatMessage, 'apply_always' | 'pravidlo_stav'>): string {
  switch (m.pravidlo_stav) {
    case 'ceka':
      return ' · návrh pravidla — čeká na Albertovo schválení';
    case 'zapsano':
      return ' · pravidlo schválené a zapsané';
    case 'zamitnuto':
      return ' · návrh pravidla Albert nepřijal';
    default:
      return m.apply_always ? ' · návrh pravidla' : '';
  }
}

/* ---------------------------------------------------------------------------
   Segment: chaty a architekti (migrace 028, docs/ARCHITEKTI.md oddíl 9) a od migrace 064 niky rodiny obor
   (Albert 7. 11. 2026, návrh oborů 6.1 a 6.2). Odkud se segment bere, ví jen src/segment.ts (segmentOf, rodinaOf);
   štítky nik jen z registru (src/obory.ts), appka žádnou niku nezná jménem.
   --------------------------------------------------------------------------- */

/** Tlačítka přepínače ve volání (obor = tlačítko první řady „Obory“). */
export const SEGMENT_NAZEV: Record<Rodina, string> = { chata: 'Chaty', architekt: 'Architekti', obor: 'Obory' };
/** Eyebrow a filtry („volání · architekti"). */
export const SEGMENT_MNOZNE: Record<Rodina, string> = { chata: 'chaty', architekt: 'architekti', obor: 'obory' };
/** „Po tomhle hovoru dostaneš architekta." */
export const SEGMENT_AKUZATIV: Record<Rodina, string> = { chata: 'chatu', architekt: 'architekta', obor: 'firmu z oboru' };
/** Odznak u jednoho kontaktu. */
export const SEGMENT_JEDNOTNE: Record<Rodina, string> = { chata: 'chata', architekt: 'architekt', obor: 'obor' };

/** Štítek segmentu na tlačítku: chata a architekt z mapy, nika z registru (neznámá = obecné „Obory“). */
export function segmentNazev(s: Segment): string {
  const r = rodinaOf(s);
  return r === 'obor' ? (nikaInfo(s)?.nazev ?? SEGMENT_NAZEV.obor) : SEGMENT_NAZEV[r];
}
/** „volání · autoservisy“ */
export function segmentMnozne(s: Segment): string {
  const r = rodinaOf(s);
  return r === 'obor' ? (nikaInfo(s)?.nazev_mnozne ?? SEGMENT_MNOZNE.obor) : SEGMENT_MNOZNE[r];
}
/** „Po tomhle hovoru dostaneš autoservis.“ */
export function segmentAkuzativ(s: Segment): string {
  const r = rodinaOf(s);
  return r === 'obor' ? (nikaInfo(s)?.nazev_akuzativ ?? SEGMENT_AKUZATIV.obor) : SEGMENT_AKUZATIV[r];
}
/** Odznak u jednoho kontaktu („Autoservis“). */
export function segmentJednotne(s: Segment): string {
  const r = rodinaOf(s);
  return r === 'obor' ? (nikaInfo(s)?.nazev_jednotne ?? SEGMENT_JEDNOTNE.obor) : SEGMENT_JEDNOTNE[r];
}

/**
 * Jméno kontaktu do seznamů a nadpisů: u architekta bez jména je to jeho studio; u firmy oboru (migrace 064) napřed
 * název firmy, pak jméno osoby. Chaty a architekti beze změny.
 */
export function kontaktJmeno(k: Pick<Kontakt, 'name' | 'firma'> & { segment?: Segment | null }): string {
  if (rodinaOf(k.segment) === 'obor') return k.firma || k.name || '(beze jména)';
  return k.name || k.firma || '(beze jména)';
}

/** Ikona niky podle `ikona` z registru; neznámá nebo chybějící = obecný kufřík. */
const IKONY_NIK: Record<string, typeof BriefcaseIcon> = {
  autoservis: WrenchIcon,
  stavby: BrickIcon,
  topeni: FlameIcon,
  elektro: BoltIcon,
};

function SegmentIkona({ segment, size }: { segment: Segment; size: number }) {
  const r = rodinaOf(segment);
  if (r === 'architekt') return <CompassIcon size={size} />;
  if (r === 'chata') return <HomeIcon size={size} />;
  const ikona = nikaInfo(segment)?.ikona;
  const I = (ikona && IKONY_NIK[ikona]) || BriefcaseIcon;
  return <I size={size} />;
}

/**
 * Přepínač „Koho voláš" ve volání. Volba se pamatuje na zařízení (src/segment.ts).
 * Od migrace 064 (návrh 6.2): první řada Chaty · Architekti · Obory, po volbě „Obory“ druhá řada nik z registru
 * (jen viditelné: zapnuté, super adminovi i zkouška a pozastaveno se štítkem stavu). Dokud žádná nika viditelná není,
 * tlačítko „Obory“ chybí a přepínač je jako dřív. Obě řady se při 360 px zalomí.
 */
export function SegmentSwitch({
  value,
  onChange,
  disabled = false,
}: {
  value: Segment;
  onChange: (s: Segment) => void;
  disabled?: boolean;
}) {
  const niky = viditelneNiky(useNiky());
  const naNice = jeKlicNiky(value);
  const [otevreno, setOtevreno] = useState(naNice);
  useEffect(() => {
    if (naNice) setOtevreno(true);
  }, [naNice]);
  const druhaRada = niky.length > 0 && (otevreno || naNice);
  return (
    <div className="segment-switch-wrap">
      {/* s-obory: zúžení tlačítek na telefonu jen s třetím tlačítkem „Obory“; bez nik vypadá přepínač bajtově jako dřív */}
      <div className={`segmented segment-switch${niky.length > 0 ? ' s-obory' : ''}`} role="group" aria-label="Koho voláš">
        {SEGMENTY.map((s) => (
          <button
            key={s}
            type="button"
            className={`${s}${value === s ? ' active' : ''}`}
            aria-pressed={value === s}
            disabled={disabled}
            onClick={() => {
              setOtevreno(false);
              onChange(s);
            }}
          >
            <SegmentIkona segment={s} size={18} /> {segmentNazev(s)}
          </button>
        ))}
        {niky.length > 0 && (
          <button
            type="button"
            className={`obor${naNice ? ' active' : ''}`}
            aria-pressed={naNice}
            aria-expanded={druhaRada}
            disabled={disabled}
            onClick={() => setOtevreno((o) => !o || naNice)}
          >
            <BriefcaseIcon size={18} /> {SEGMENT_NAZEV.obor}
          </button>
        )}
      </div>
      {druhaRada && (
        <div className="segmented segment-switch segment-niky" role="group" aria-label="Který obor voláš">
          {niky.map((n) => (
            <button
              key={n.klic}
              type="button"
              className={`nika${value === n.klic ? ' active' : ''}`}
              aria-pressed={value === n.klic}
              disabled={disabled}
              title={n.stav && n.stav !== 'zapnuto' ? `Obor je ve stavu ${STAV_NIKY_POPISEK[n.stav]}: fronta je prázdná, dokud ho Albert nezapne.` : undefined}
              onClick={() => onChange(n.klic)}
            >
              <SegmentIkona segment={n.klic} size={16} /> {n.nazev}
              {n.stav && n.stav !== 'zapnuto' && <span className="nika-stav">{STAV_NIKY_POPISEK[n.stav]}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Filtr seznamů „vše / chaty / architekti". Výchozí vše, nepamatuje se (9.6). Od migrace 064 za nimi viditelné niky
 * z registru (stejné jako na přepínači); bez nich je filtr jako dřív.
 */
export function SegmentFilter({
  value,
  onChange,
}: {
  value: Segment | '';
  onChange: (s: Segment | '') => void;
}) {
  const niky: OborNika[] = viditelneNiky(useNiky());
  const volby: { v: Segment | ''; label: string }[] = [
    { v: '', label: 'vše' },
    ...SEGMENTY.map((s) => ({ v: s, label: segmentMnozne(s) })),
    ...niky.map((n) => ({ v: n.klic, label: n.nazev_mnozne })),
  ];
  return (
    <div
      className={`segmented segment-filter${niky.length > 0 ? ' s-niky' : ''}`}
      role="group"
      aria-label={niky.length > 0 ? 'Segment: chaty, architekti nebo obor' : 'Chaty, nebo architekti'}
    >
      {volby.map((o) => (
        <button
          key={o.v || 'vse'}
          type="button"
          className={value === o.v ? 'active' : ''}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Odznak segmentu. `compact` (seznamy) = jen u architekta a firmy oboru, ať se seznamy chat vizuálně
 * nemění; plný (detail kontaktu) u všech. U niky štítek z registru (třída seg-obor).
 */
export function SegmentBadge({
  kontakt,
  compact = false,
}: {
  kontakt: Pick<Kontakt, 'segment'>;
  compact?: boolean;
}) {
  const s = segmentOf(kontakt);
  const r = rodinaOf(s);
  if (compact && r === 'chata') return null;
  const nazev = r === 'obor' ? (nikaInfo(s)?.nazev_jednotne ?? 'Obor') : r === 'architekt' ? 'Architekt' : 'Chata';
  return (
    <span className={`badge seg-${r}`} title={nazev}>
      <SegmentIkona segment={s} size={12} /> {r === 'obor' ? segmentJednotne(s).toLowerCase() : SEGMENT_JEDNOTNE[r]}
    </span>
  );
}

/** DPH architekta a studia (9.3). */
export const DPH_LABELS: Record<DphStav, string> = {
  platce: 'plátce DPH',
  neplatce: 'neplátce DPH',
  identifikovana_osoba: 'identifikovaná osoba, ne plný plátce',
  neovereno: 'DPH neověřeno',
};

/**
 * Řádek „obrat“ na kartě architekta ve volání (Albert 3. 10. 2026, audit APP-8, migrace 037).
 * Volající IČO architekta nevidí. Registrace k DPH je veřejná a povinná nad 2 000 000 Kč obratu
 * za rok (paušální daň veřejná není), takže DPH je jediný veřejný signál, jestli vydělává víc:
 * plátce osobně NEBO ateliér = nad 2 mil.; známý neplátce nebo identifikovaná osoba a nikdo
 * plátce = do 2 mil.; jinak null (karta ukáže „nezjištěno“). Cenu z toho appka nenavrhuje.
 */
export const OBRAT_NAD = 'nad 2 mil. Kč ročně (plátce DPH)';
export const OBRAT_DO = 'do 2 mil. Kč ročně (neplátce DPH)';
export function obratArchitekta(
  dphOsobni: DphStav | null | undefined,
  dphFirma: DphStav | null | undefined
): string | null {
  if (dphOsobni === 'platce' || dphFirma === 'platce') return OBRAT_NAD;
  const neplatce = (d: DphStav | null | undefined) => d === 'neplatce' || d === 'identifikovana_osoba';
  if (neplatce(dphOsobni) || neplatce(dphFirma)) return OBRAT_DO;
  return null;
}

/** „12345678 · neplátce DPH"; bez IČO null (detail pak ukáže „nezjištěno"). */
export function icoDph(ico: string | null | undefined, dph: DphStav | null | undefined): string | null {
  if (!ico) return null;
  return dph && DPH_LABELS[dph] ? `${ico} · ${DPH_LABELS[dph]}` : ico;
}

/* ⚠ Zdroj telefonu („odkud máme číslo“) v appce není (Albert 19. 10. 2026, migrace 043; NAHRAZUJE [ALBERT 10]).
   Popisky zdroje čísla (pro kartu i pro větu ve scénáři) a funkce k nim jsou proto pryč. */

/* ---------------------------------------------------------------------------
   Ceny a čas naplánovaných hovorů (migrace 050, Albert 21. 10. 2026). Čas vždy v Praze (src/praha.ts),
   stejně jako server: „zavolat v 15:00“ je 15:00 u klienta.
   --------------------------------------------------------------------------- */

const NBSP = '\u00a0';

/** Tisíce oddělené nezlomitelnou mezerou: 7000 -> „7 000“ (číslo se nezalomí). */
function tisice(n: number): string {
  const [cele, des] = Math.abs(n).toFixed(Number.isInteger(n) ? 0 : 2).split('.');
  const s = cele.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${n < 0 ? '-' : ''}${s}${des ? `,${des}` : ''}`;
}

/** „7 000 Kč“ (celé koruny). */
export function formatKc(n: number): string {
  return `${tisice(Math.round(n))}${NBSP}Kč`;
}

/** „75 €“, „75,50 €“. */
export function formatEur(n: number): string {
  return `${tisice(Math.round(n * 100) / 100)}${NBSP}€`;
}

/** Částka v měně výdělku (kc | eur). */
export function formatCastka(n: number, mena: 'kc' | 'eur' | null | undefined): string {
  return mena === 'eur' ? formatEur(n) : formatKc(n);
}

/**
 * Zástupné hodnoty ceny, které znamenají „nezadáno“ (x, xx, X, Xx, yx, -, —, od 22. 10. 2026 i n/a, n.a. a nula:
 * „0“, „00“, „0 Kč“, „0,-“). Migrace 051 (Albert 22. 10. 2026): cena při „Mají zájem“ je nepovinná a nedohodnutá cena se
 * ukazuje jako „n/a“. Volající do 22. 10. kvůli povinnému poli psali výplně („Xx“, „hosting 0“), ty zůstávají, jak jsou,
 * a čtou se jako nezadané; nula není cena (po revizi DB 22. 10. 2026, automatizace 0 jako cenu nikdy nebere).
 * Stejný vzor má server v app_cena_nezadana (db/migration_051_cena_na.sql), po trim() se stejnou sadou mezer jako
 * JavaScript; měnit jen spolu (tabulka vzorků v tests/volani.test.mjs a v test_051, kontrola 205).
 */
const CENA_ZASTUPNA = /^(?:x{1,3}|yx|[-–—]{1,3}|n\/a|n\.a\.|0+(?:\s*(?:kč|kc|czk|,-))?)$/i;

/**
 * Cena webu nebo hostingu zatím není dohodnutá (migrace 051, Albert 22. 10. 2026: „there's n/a on the hosting and on the
 * prices when we haven't arranged them yet“): prázdná, jen mezery nebo zástupná hodnota (CENA_ZASTUPNA). Zrcadlo serverové
 * app_cena_nezadana: stejná nezadaná cena se v Moji klienti, v detailu i ve výdělku ukáže jako „n/a“ a do výdělku se
 * nepočítá. Text „n/a“ se do databáze nikdy nezapisuje, prázdné pole se uloží jako null.
 */
export function cenaNezadana(text: string | null | undefined): boolean {
  const t = (text ?? '').trim();
  return t === '' || CENA_ZASTUPNA.test(t);
}

/** Co appka ukáže místo nedohodnuté ceny (Albert 22. 10. 2026, „n/a“, ne „dohodou“ ani pomlčka). */
export const CENA_NA = 'n/a';

/**
 * Cena tak, jak ji appka pošle serveru (volání i detail kontaktu): nedohodnutá (prázdná nebo zástupná, třeba napsané
 * „n/a“ nebo „0“) = null, jinak text oříznutý o mezery. Po revizi DB 22. 10. 2026: update_kontakt uloží, co dostane, takže
 * text „n/a“ do databáze nesmí odejít nikdy; resolve_call by ho sám zahodil, appka ho stejně pošle jako null.
 */
export function cenaProServer(text: string | null | undefined): string | null {
  return cenaNezadana(text) ? null : (text ?? '').trim();
}
/** Čisté číslo, případně s Kč, Kc, CZK nebo „,-“: ukáže se jako „7 000 Kč“. */
const CENA_CISLO = /^(\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)\s*(?:kč|kc|czk|,-)?$/i;
const CENA_DELKA = 26;

/**
 * Cena webu nebo hostingu v Moji klienti: čisté číslo jako „7 000 Kč“, jiný text (190/měs, 6000-7000 po domluvě)
 * tak, jak ho kdo zapsal, dlouhý zkrácený (celý v `cele` pro title); prázdné a zástupné (x, -, n/a) = null (nezadáno,
 * stránka ukáže „n/a“, cenaNezadana).
 */
export function cenaText(text: string | null | undefined): { text: string; cele: string } | null {
  if (cenaNezadana(text)) return null;
  const t = (text ?? '').trim();
  const m = CENA_CISLO.exec(t);
  if (m) return { text: formatKc(Number(m[1].replace(/[ .\u00a0]/g, ''))), cele: t };
  const znaky = [...t];
  return { text: znaky.length > CENA_DELKA ? `${znaky.slice(0, CENA_DELKA - 1).join('')}…` : t, cele: t };
}

const DNY_KRATCE = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'];
const DNY_KDY = ['v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu', 'v neděli'];
const DNY_NAZEV = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'];

/** Čas v Praze bez úvodní nuly: „9:00“, „15:30“. */
export function formatCas(iso: string): string {
  return prahaCas(iso).replace(/^0(\d)/, '$1');
}

/** „23. 10.“ z YYYY-MM-DD. */
function denMesic(datum: string): string {
  const [, m, d] = datum.split('-').map(Number);
  return `${d}. ${m}.`;
}

/** „čt 23. 10. v 15:00“ (Praha). */
export function formatKdy(iso: string | null | undefined): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '—';
  const datum = prahaDen(iso);
  return `${DNY_KRATCE[isoDen(datum) - 1]} ${denMesic(datum)} v ${formatCas(iso)}`;
}

/** Datum v Praze „21. 10. 2026“ (výdělek: den prodeje jako server, i když je telefon v jiném pásmu). */
export function formatDatumPraha(iso: string | null | undefined): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '—';
  const [y, m, d] = prahaDen(iso).split('-').map(Number);
  return `${d}. ${m}. ${y}`;
}

/** Nadpis dne v kalendáři: „pátek 24. 10.“ (YYYY-MM-DD). */
export function formatDenNadpis(datum: string): string {
  return `${DNY_NAZEV[isoDen(datum) - 1]} ${denMesic(datum)}`;
}

/** Den i s rokem: „neděle 25. 10. 2026“ (YYYY-MM-DD; statistiky za jeden den, migrace 056). */
export function formatDenSRokem(datum: string): string {
  return `${formatDenNadpis(datum)} ${datum.slice(0, 4)}`;
}

/** Věta „dnes v 15:00“, „zítra v 9:00“, „ve čtvrtek 23. 10. v 15:00“ (dnes = YYYY-MM-DD v Praze). */
export function formatKdyVeta(iso: string, dnes: string = prahaDen(new Date())): string {
  const datum = prahaDen(iso);
  if (datum === dnes) return `dnes v ${formatCas(iso)}`;
  if (datum === posunDen(dnes, 1)) return `zítra v ${formatCas(iso)}`;
  if (datum === posunDen(dnes, -1)) return `včera v ${formatCas(iso)}`;
  return `${DNY_KDY[isoDen(datum) - 1]} ${denMesic(datum)} v ${formatCas(iso)}`;
}

/** „za 2 dny“, „před 3 h“, „za 15 min“, „teď“. */
export function formatRelativne(iso: string, ted: number = Date.now()): string {
  const diff = new Date(iso).getTime() - ted;
  if (Number.isNaN(diff)) return '';
  const abs = Math.abs(diff);
  const za = diff > 0;
  const min = Math.round(abs / 60000);
  if (min < 1) return 'teď';
  if (min < 60) return za ? `za ${min} min` : `před ${min} min`;
  const h = Math.round(abs / 3600000);
  if (h < 24) return za ? `za ${h} h` : `před ${h} h`;
  const dny = Math.round(abs / 86400000);
  if (za) return `za ${dny} ${dny === 1 ? 'den' : dny <= 4 ? 'dny' : 'dní'}`;
  return `před ${dny} ${dny === 1 ? 'dnem' : 'dny'}`;
}

/**
 * Okno (dialog) z klávesnice (po recenzi 21. 10. 2026, okna Přeplánovat, Naplánovat hovor a Nerelevantní): při otevření
 * fokus na první volbu (`data-autofocus`, jinak první ovládací prvek), Tab a Shift+Tab zůstávají v okně, Escape okno
 * zavře (ne během ukládání) a po zavření se fokus vrátí tam, odkud se okno otevřelo (když ten prvek pořád je).
 */
export function useOkno(ref: RefObject<HTMLElement>, zavrit: () => void, busy: boolean): void {
  const zavritRef = useRef(zavrit);
  zavritRef.current = zavrit;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    const predtim = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const PRVKY = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]';
    const prvni = ref.current?.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? ref.current?.querySelector<HTMLElement>(PRVKY);
    prvni?.focus();
    const klavesa = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!busyRef.current) zavritRef.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      const vse = Array.from(ref.current.querySelectorAll<HTMLElement>(PRVKY));
      if (vse.length === 0) return;
      const i = vse.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && (i <= 0)) {
        e.preventDefault();
        vse[vse.length - 1].focus();
      } else if (!e.shiftKey && (i === -1 || i === vse.length - 1)) {
        e.preventDefault();
        vse[0].focus();
      }
    };
    document.addEventListener('keydown', klavesa);
    return () => {
      document.removeEventListener('keydown', klavesa);
      if (predtim && document.contains(predtim)) predtim.focus();
    };
    // jen při otevření a zavření okna
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
