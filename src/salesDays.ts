/* ---------- how long each person has been #1 SELLER (his ask: it is part of their stats) ----------
 * Counted in whole DAYS: every calendar day on which they held the crown adds one. Kept per user id
 * in one map so the Statistics page can show it for whoever is selected. */
export interface TopDays { days: number; lastDay: string | null; sinceDay: string | null }
const TKEY = 'procop_top_days';
const today = () => new Date().toISOString().slice(0, 10);
export function loadTopDays(): Record<string, TopDays> {
  try { return JSON.parse(localStorage.getItem(TKEY) || '{}') as Record<string, TopDays>; } catch { return {}; }
}
export function topDaysFor(uid: number | string): TopDays {
  return loadTopDays()[String(uid)] ?? { days: 0, lastDay: null, sinceDay: null };
}
/** call whenever the leaderboard is checked: adds a day the first time it is seen each date */
export function tickTopDays(uid: number | string, isTop: boolean): TopDays {
  const all = loadTopDays(); const k = String(uid);
  const cur: TopDays = all[k] ?? { days: 0, lastDay: null, sinceDay: null };
  if (isTop) {
    const d = today();
    if (cur.lastDay !== d) { cur.days += 1; cur.lastDay = d; if (!cur.sinceDay) cur.sinceDay = d; }
  } else if (cur.sinceDay) { cur.sinceDay = null; }
  all[k] = cur;
  try { localStorage.setItem(TKEY, JSON.stringify(all)); } catch { /* ignore */ }
  return cur;
}
export function dayWord(n: number): string { return n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní'; }

// Preserve the historical storage keys for the sales statistic and the existing shared-browser
// privacy cleanup. No migration or reset when switching between app versions.
const key = (uid: number | string) => `procop_progress_${uid}`;
export function uklidCiziPokrok(uid: number | string | null): void {
  try {
    const nech = uid === null ? null : key(uid);
    const pryc: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== null && k.startsWith('procop_progress_') && k !== nech) pryc.push(k);
    }
    for (const k of pryc) localStorage.removeItem(k);
    const vlastni = uid === null ? undefined : loadTopDays()[String(uid)];
    if (vlastni) localStorage.setItem(TKEY, JSON.stringify({ [String(uid)]: vlastni }));
    else localStorage.removeItem(TKEY);
  } catch { /* localStorage nedostupný: není co uklízet */ }
}
