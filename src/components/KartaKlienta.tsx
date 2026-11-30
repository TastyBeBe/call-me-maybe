// PROFIL KLIENTA ZE JMÉNA KDEKOLI V APPCE (migrace 091, Albert 29. 11. 2026 večer, předal koordinátor S48: „Client names are
// clickable everywhere and open the profile drawer: super admins see all clients, callers only their own.“). Jméno klienta
// (KlientJmeno) je tlačítko, které otevře tentýž detail klienta jako v Kontaktech (KontaktDrawer): super admin u každého klienta,
// Volající jen u svého; u cizího zůstane jméno obyčejný text. Řádek klienta, když ho stránka nemá celý, načte podle čísla
// kontakt_karta (091): server Volajícímu cizí i neexistující kontakt odmítne sám, appka se ptá jen u svých (tlačítko nekreslí).
// Detail otevírá jeden hostitel (KartaKlientaHost v App.tsx, uvnitř ZavolatProvider), tlačítka mu posílají událost
// `cmm:karta-klienta` (tak jde jméno udělat klikací i v upozornění v rohu, které žije mimo stránky). Stránka, která má vlastní
// detail (Ke schválení, Navázání v Přehledu), dá `onOtevri` a hostitel jí jen předá načtený řádek. KontaktDrawer se tu nemění.

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { getApi, type Kontakt } from '../api';
import { useAuth } from '../auth';
import { isAdminRole, isSuperAdmin } from '../roles';
import { errMsg, jenZaklad } from '../ui';
import KontaktDrawer from './KontaktDrawer';

/** Událost, kterou tlačítko jména žádá hostitele o detail klienta. */
export const UDALOST_KARTA = 'cmm:karta-klienta';

export interface PozadavekKarty {
  kontaktId: number;
  /** celý řádek klienta, když ho stránka má (seznamy, Ke schválení); jinak ho hostitel načte podle čísla (kontakt_karta) */
  kontakt?: Kontakt | null;
  /** prvek, na který se po zavření detailu vrátí fokus */
  zpet?: HTMLElement | null;
  /** stránka s vlastním detailem: hostitel jí předá řádek a svůj detail neotevře */
  onNacteno?: (k: Kontakt) => void;
}

export function otevriKartuKlienta(p: PozadavekKarty): void {
  window.dispatchEvent(new CustomEvent<PozadavekKarty>(UDALOST_KARTA, { detail: p }));
}

/**
 * Smí přihlášený otevřít profil klienta ze jména? Super admin (i Albert) každého klienta, Volající jen svého (`vlastni`; u cizího
 * by server stejně odmítl a řádek Volajícímu ukazuje jen jméno a kontakt, 045). Jiná role nikoho.
 */
export function jmenoKlikatelne(role: string | null | undefined, vlastni: boolean): boolean {
  if (isSuperAdmin(role)) return true;
  return isAdminRole(role) && vlastni;
}

/** Text tlačítka pro čtečky a bublinu (title). */
export const KARTA_TITULEK = 'Otevřít profil klienta';
export const KARTA_NACITA = 'Načítám profil klienta…';

/**
 * Jméno klienta: tlačítko do profilu, nebo obyčejný text (nepřihlášený, bez čísla kontaktu, cizí klient Volajícího). `vlastni`
 * říká, jestli je klient přihlášeného Volajícího; bez něj se pozná z řádku (`kontakt`, cizí řádek má skryto). Tlačítko nikdy
 * nepustí klik dál (řádek seznamu, který otevírá vlákno nebo vlastní detail, se neotevře).
 */
export function KlientJmeno({
  kontaktId,
  jmeno,
  kontakt = null,
  vlastni,
  className = '',
  onOtevri,
  children,
}: {
  kontaktId: number | null | undefined;
  jmeno?: string | null;
  kontakt?: Kontakt | null;
  vlastni?: boolean;
  className?: string;
  onOtevri?: (k: Kontakt) => void;
  children?: ReactNode;
}) {
  const { session } = useAuth();
  const obsah = children ?? jmeno ?? (typeof kontaktId === 'number' ? `#${kontaktId}` : '');
  const muj = vlastni ?? (kontakt ? !jenZaklad(kontakt) : false);
  if (!session || typeof kontaktId !== 'number' || !jmenoKlikatelne(session.role, muj)) {
    return <span className={className || undefined}>{obsah}</span>;
  }
  const klik = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (onOtevri && kontakt) {
      onOtevri(kontakt);
      return;
    }
    otevriKartuKlienta({ kontaktId, kontakt, zpet: e.currentTarget, onNacteno: onOtevri });
  };
  return (
    <button
      type="button"
      className={`klient-odkaz${className ? ` ${className}` : ''}`}
      data-klient={kontaktId}
      title={KARTA_TITULEK}
      onClick={klik}
    >
      {obsah}
    </button>
  );
}

/**
 * Hostitel detailu klienta ze jména: jeden na appku (App.tsx). Řádek z požadavku otevře hned, jinak ho načte (kontakt_karta);
 * starou odpověď po novějším kliknutí zahodí. Po zavření vrátí fokus na jméno; při odhlášení a při přechodu na jinou stránku
 * detail zavře. Chyba (třeba server bez 091) se ukáže jako krátká věta dole, kterou jde zavřít.
 */
export function KartaKlientaHost() {
  const { session } = useAuth();
  const token = session?.token ?? null;
  const { pathname } = useLocation();
  const [karta, setKarta] = useState<Kontakt | null>(null);
  const [nacita, setNacita] = useState(false);
  const [chyba, setChyba] = useState('');
  const cislo = useRef(0);
  const zpet = useRef<HTMLElement | null>(null);

  const zavri = useCallback(() => {
    cislo.current += 1;
    setKarta(null);
    setNacita(false);
    const el = zpet.current;
    zpet.current = null;
    if (el && el.isConnected) el.focus();
  }, []);

  useEffect(() => {
    const prijmi = (e: Event) => {
      const p = (e as CustomEvent<PozadavekKarty>).detail;
      if (!p || typeof p.kontaktId !== 'number' || !token) return;
      const moje = ++cislo.current;
      setChyba('');
      zpet.current = p.zpet ?? null;
      if (p.kontakt) {
        if (p.onNacteno) p.onNacteno(p.kontakt);
        else setKarta(p.kontakt);
        return;
      }
      setNacita(true);
      getApi()
        .kontaktKarta(token, p.kontaktId)
        .then((k) => {
          if (moje !== cislo.current) return;
          setNacita(false);
          if (p.onNacteno) p.onNacteno(k);
          else setKarta(k);
        })
        .catch((err: unknown) => {
          if (moje !== cislo.current) return;
          setNacita(false);
          setChyba(errMsg(err));
        });
    };
    window.addEventListener(UDALOST_KARTA, prijmi);
    return () => window.removeEventListener(UDALOST_KARTA, prijmi);
  }, [token]);

  // odhlášení a jiná stránka: detail ani věta nezůstanou viset
  useEffect(() => {
    cislo.current += 1;
    setKarta(null);
    setNacita(false);
    setChyba('');
  }, [token, pathname]);

  // věta o chybě sama zmizí po 8 s
  useEffect(() => {
    if (!chyba) return;
    const t = setTimeout(() => setChyba(''), 8000);
    return () => clearTimeout(t);
  }, [chyba]);

  if (!session) return null;
  return (
    <>
      {karta && (
        <div className="karta-klienta-vrstva">
          {/* migrace 088: uložený řádek jde zpátky do detailu (onSaved), jinak by další úprava chtěla důvod znovu */}
          <KontaktDrawer kontakt={karta} onSaved={(k) => setKarta(k)} onClose={zavri} />
        </div>
      )}
      {(nacita || chyba) && (
        <div className={`card karta-klienta-stav${chyba ? ' chyba' : ''}`} role={chyba ? 'alert' : 'status'} aria-live="polite">
          <span>{chyba || KARTA_NACITA}</span>
          {chyba && (
            <button type="button" className="pill-btn sm" onClick={() => setChyba('')}>
              Zavřít
            </button>
          )}
        </div>
      )}
    </>
  );
}
