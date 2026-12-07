// Pomocníci bloku „Navázání po návrhu“ v záložce Pipeline (migrace 087, Pavel 25. 11. 2026, Albert 26. 11. 2026; spec
// docs/superpowers/specs/2026-11-28-pavel-reporty-design.md §4). Čisté funkce bez Reactu, ať je měří tests/pavelreporty.test.mjs.

import type { RadekNavazani, SkupinaNavazani, ZnamkaNavazani } from './api/types';
import { casText, denText } from './prehled';

/** Skupiny v pořadí serveru (řadicí klíč 087) s popisky čipů. */
export const SKUPINY_NAVAZANI: readonly { klic: SkupinaNavazani; nazev: string; popis: string }[] = [
  { klic: 'k_navazani', nazev: 'Navázat', popis: 'Otevření klienti po návrhu bez důvodu čekat.' },
  { klic: 'overit', nazev: 'Napřed ověřit', popis: 'Ozve se později, pozastavený, eskalace, pozastavený super adminem, automatizace s ním pracuje nebo otevřená otázka.' },
  { klic: 'zakaznik', nazev: 'Zákazník', popis: 'Už koupil (schváleno a dál); navazuje se dodáním, ne prodejem.' },
  { klic: 'archiv', nazev: 'Archiv', popis: 'Po návrhu se dlouho neozval a je v archivu.' },
  { klic: 'nenavazovat', nazev: 'Nenavazovat', popis: 'Odmítl, nekontaktovat nebo nerelevantní.' },
];
export const ZNAMKY_NAVAZANI: readonly { klic: ZnamkaNavazani; nazev: string }[] = [
  { klic: 'A', nazev: 'A' },
  { klic: 'B', nazev: 'B' },
  { klic: 'C', nazev: 'C' },
  { klic: 'bez', nazev: 'bez známky' },
];

/** Termín dalšího kroku: den bez času (lhůta označení) jako „1. 12. 2026“, okamžik s časem v Praze. */
export function terminText(termin: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(termin) ? denText(termin) : casText(termin);
}

/** Kdo psal naposledy a kdy (poslední odpověď klienta, naše poslední zpráva). */
export function naposledText(r: Pick<RadekNavazani, 'naposled' | 'posledni_klient_at' | 'posledni_my_at'>): string {
  if (r.naposled === 'klient' && r.posledni_klient_at) return `Klient ${casText(r.posledni_klient_at)}`;
  if (r.naposled === 'my' && r.posledni_my_at) return `My ${casText(r.posledni_my_at)}`;
  return 'zatím nikdo';
}

/** Otevřené úkoly řádku jako krátké věty (naplánovaný hovor, označení k zavolání, e-maily ke schválení, automatizace, otázka). */
export function ukolyText(u: RadekNavazani['ukoly']): string[] {
  const out: string[] = [];
  if (u.naplanovany_hovor) out.push(`Hovor ${casText(u.naplanovany_hovor.kdy)}${u.naplanovany_hovor.osoba ? ` (${u.naplanovany_hovor.osoba.display_name})` : ''}`);
  if (u.oznaceni) out.push(`Označeno k zavolání do ${denText(u.oznaceni.lhuta_do)}${u.oznaceni.pokusy > 0 ? `, pokusů ${u.oznaceni.pokusy}` : ''}`);
  if (u.ke_schvaleni > 0) out.push(`${u.ke_schvaleni === 1 ? '1 e-mail' : `${u.ke_schvaleni} e-maily`} ke schválení`);
  if (u.automatizace_pracuje) out.push('Automatizace s klientem právě pracuje');
  if (u.otazka) out.push('Otevřená otázka automatizace');
  return out;
}

/** Čip jedné hodnoty: klik vybere jen ji, druhý klik na tutéž výběr zruší (null = všechny). */
export function prepniVolbu<T extends string>(aktualni: readonly T[] | null, klic: T): T[] | null {
  return aktualni && aktualni.length === 1 && aktualni[0] === klic ? null : [klic];
}
