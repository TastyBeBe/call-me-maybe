// DŮLEŽITÁ ZPRÁVA (migrace 121, Albert 25. 12. 2026: „when the caller from from now on loads the website for the first time, it will
// give them this message, and they need to like hit OK that they read it, and then the message disappears“). Tady je, kdy se appka
// serveru zeptá, kdy zprávu ukáže a co udělá OK; okno kreslí src/components/DulezitaZprava.tsx. Komu zpráva patří a kdo ji
// potvrdil, ví jen databáze. Když server mlčí, spadne nebo migraci 121 nemá, appka jede, jako by žádná zpráva nebyla.

import type { Api, DulezitaZprava, DulezitaZpravaOdpoved } from './api/types';

/** Jak dlouho se na server čeká. */
export const CEKANI_MS = 3000;
/** Při návratu na Domů nejvýš jeden dotaz za 10 minut. */
export const ZNOVU_MS = 10 * 60 * 1000;
/** Stisk hned po objevení mířil na stránku pod oknem, ne na OK: zpráva by zmizela nepřečtená. */
export const OCHRANA_MS = 600;

export const ZADNA_ZPRAVA: DulezitaZpravaOdpoved = { zprava: null, zbyva: 0 };

/** Odpověď serveru; neznámý tvar = žádná zpráva. */
export function zpravaZOdpovedi(v: unknown): DulezitaZpravaOdpoved {
  const o = (v ?? {}) as { zprava?: Partial<Record<keyof DulezitaZprava, unknown>> | null; zbyva?: unknown };
  const { id, nadpis, text } = o.zprava ?? {};
  if (typeof id !== 'number' || typeof text !== 'string' || !text.trim()) return ZADNA_ZPRAVA;
  return {
    zprava: { id, nadpis: typeof nadpis === 'string' && nadpis.trim() ? nadpis : 'Důležitá zpráva', text },
    zbyva: typeof o.zbyva === 'number' ? o.zbyva : 0,
  };
}

/** Každý řádek textu = odstavec. */
export const odstavce = (text: string): string[] => text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);

/** Otevřené okno, detail klienta nebo formulář „Mají zájem“ na kartě hovoru. */
const OTEVRENO = 'dialog[open], [role="dialog"], .modal, .drawer, .zajem-form';
type Pole = { tagName: string; type?: string; value?: string; isContentEditable?: boolean };

/** Je člověk uprostřed práce? Pak zpráva počká, až se vrátí na Domů. */
export function jePrace(doc: { activeElement: unknown; querySelector: (s: string) => unknown }): boolean {
  if (doc.querySelector(OTEVRENO)) return true;
  const a = doc.activeElement as Pole | null;
  if (!a) return false;
  if (a.isContentEditable) return true;
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) || a.type === 'checkbox' || a.type === 'radio') return false;
  return !!a.value?.trim();
}

/** Co okno ukazuje; `uklada` = OK je stisknuté a čeká se na další zprávu. */
export interface StavOkna {
  zprava: DulezitaZprava;
  uklada: boolean;
}

export interface Hlidac {
  /** načtení stránky a přihlášení */
  zeptat: () => Promise<void>;
  /** člověk se vrátil na Domů */
  navrat: () => void;
  /** Domů se uvolnilo: ukáže zprávu, která čekala; serveru se neptá */
  cekajici: () => void;
  potvrdit: () => Promise<void>;
  /** odhlášení: pozdní odpověď se jinému člověku neukáže */
  konec: () => void;
}

type Neprectena = { zprava: DulezitaZprava; zbyva: number };

export function vytvorHlidac({ api, token, prace, ukaz, ted = Date.now, limitMs = CEKANI_MS }: {
  api: Pick<Api, 'dulezitaZpravaMoje' | 'dulezitaZpravaPrecteno'>;
  token: string;
  prace: () => boolean;
  ukaz: (stav: StavOkna | null) => void;
  ted?: () => number;
  limitMs?: number;
}): Hlidac {
  let zije = true;
  let zeptanoAt = 0;
  let otevrena: Neprectena | null = null;
  let otevrenoAt = 0;
  let uklada = false;
  let ceka: Neprectena | null = null;
  /** potvrzené v téhle appce; když se potvrzení nezapsalo, server je pošle znovu, ale člověk je podruhé neuvidí */
  const potvrzene = new Set<number>();

  const doLimitu = <T,>(slib: Promise<T>): Promise<T | null> =>
    Promise.race([slib.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), limitMs))]);

  const neprectena = (o: DulezitaZpravaOdpoved | null): Neprectena | null =>
    o?.zprava && !potvrzene.has(o.zprava.id) ? { zprava: o.zprava, zbyva: o.zbyva } : null;

  const zobraz = (n: Neprectena | null) => {
    otevrena = n;
    otevrenoAt = ted();
    if (zije) ukaz(n && { zprava: n.zprava, uklada: false });
  };

  const cekajici = () => {
    if (!ceka || otevrena || prace()) return;
    const n = ceka;
    ceka = null;
    zobraz(n);
  };

  const nacti = async (): Promise<DulezitaZpravaOdpoved> => {
    let o = await api.dulezitaZpravaMoje(token);
    for (const id of potvrzene) if (o.zprava?.id === id) o = await api.dulezitaZpravaPrecteno(token, id);
    return o;
  };

  const zeptat = async () => {
    zeptanoAt = ted();
    const o = await doLimitu(nacti());
    if (!o || otevrena) return;
    ceka = neprectena(o);
    cekajici();
  };

  return {
    zeptat,
    cekajici,
    navrat: () => {
      if (otevrena) return;
      if (ted() - zeptanoAt >= ZNOVU_MS) void zeptat();
      else cekajici();
    },
    potvrdit: async () => {
      if (!otevrena || uklada || ted() - otevrenoAt < OCHRANA_MS) return;
      const { zprava, zbyva } = otevrena;
      potvrzene.add(zprava.id);
      const zapis = doLimitu(api.dulezitaZpravaPrecteno(token, zprava.id));
      if (zbyva === 0) {
        // poslední: okno zmizí hned a zápis doběhne sám; co se zveřejnilo mezitím, počká na Domů
        zobraz(null);
        ceka = neprectena(await zapis);
        return;
      }
      uklada = true;
      ukaz({ zprava, uklada });
      const dalsi = await zapis;
      uklada = false;
      zobraz(neprectena(dalsi));
    },
    konec: () => {
      zije = false;
    },
  };
}
