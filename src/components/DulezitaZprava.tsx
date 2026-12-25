/**
 * Důležitá zpráva (migrace 121, Albert 25. 12. 2026): okno nahoře na stránce, které musí člověk potvrdit tlačítkem „OK, přečteno“.
 * Pravidla (kdy se ptá, kdy počká, co udělá OK) jsou v src/dulezitaZprava.ts, tady je jen napojení na přihlášení a okno samo.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getApi } from '../api';
import { useAuth } from '../auth';
import { jePrace, odstavce, vytvorHlidac, type Hlidac, type StavOkna } from '../dulezitaZprava';
import { MegaphoneIcon } from '../icons';

/** Prohlížeč bez nativního okna (iPhone před iOS 15.4): zprávu nejde ukázat tak, aby stránku pod ní zastavila, takže se neptá. */
const umiOkno = typeof HTMLDialogElement !== 'undefined' && 'showModal' in HTMLDialogElement.prototype;

export function DulezitaZprava() {
  const { session } = useAuth();
  const token = session?.token ?? null;
  const naDomu = useLocation().pathname === '/';
  const [stav, setStav] = useState<StavOkna | null>(null);
  const hlidac = useRef<Hlidac | null>(null);

  // načtení stránky a přihlášení
  useEffect(() => {
    if (!token || !umiOkno) return;
    const h = vytvorHlidac({ api: getApi(), token, prace: () => jePrace(document), ukaz: setStav });
    hlidac.current = h;
    void h.zeptat();
    return () => {
      h.konec();
      hlidac.current = null;
      setStav(null);
    };
  }, [token]);

  // návrat na Domů, i do appky, která na Domů zůstala otevřená; čekající zpráva se ukáže, jakmile se Domů uvolní
  useEffect(() => {
    if (!token || !naDomu) return;
    const navrat = () => {
      if (document.visibilityState === 'visible') hlidac.current?.navrat();
    };
    navrat();
    document.addEventListener('visibilitychange', navrat);
    const casovac = window.setInterval(() => hlidac.current?.cekajici(), 1000);
    return () => {
      document.removeEventListener('visibilitychange', navrat);
      window.clearInterval(casovac);
    };
  }, [token, naDomu]);

  return stav && <Okno stav={stav} onOk={() => void hlidac.current?.potvrdit()} />;
}

function Okno({ stav: { zprava, uklada }, onOk }: { stav: StavOkna; onOk: () => void }) {
  const okno = useRef<HTMLDialogElement>(null);
  const id = useId();

  // Nativní okno v horní vrstvě: stránka pod ním je neaktivní a fokus se po zavření vrátí sám. Zavře ho jen OK. Escape a gesto
  // Zpět zastaví closedby; starší prohlížeč na druhý Escape okno zavře i tak, proto ho `close` hned otevře znovu.
  useLayoutEffect(() => {
    const d = okno.current;
    if (!d) return;
    const otevri = () => {
      if (!d.open) d.showModal();
    };
    const bezEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    d.setAttribute('closedby', 'none');
    otevri();
    d.addEventListener('close', otevri);
    window.addEventListener('keydown', bezEscape, true);
    return () => {
      d.removeEventListener('close', otevri);
      window.removeEventListener('keydown', bezEscape, true);
      d.close();
    };
  }, []);

  // Fokus dostane okno, ne tlačítko: Enter nepotvrdí zprávu, kterou ještě nikdo nečetl, a čtečka přečte nadpis i text.
  useLayoutEffect(() => {
    okno.current?.focus();
    okno.current?.scrollTo(0, 0);
  }, [zprava.id]);

  return (
    <dialog ref={okno} className="dulezita-zprava" role="dialog" aria-modal="true" aria-labelledby={`${id}n`} aria-describedby={`${id}t`}
      tabIndex={-1} onCancel={(e) => e.preventDefault()}
      onClick={(e) => {
        // klepnutí na neaktivní stránku: okno krátce poskočí, ať je vidět, že čeká na OK
        if (e.target === e.currentTarget && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
          e.currentTarget.animate({ transform: ['none', 'translateY(7px)', 'none'] }, { duration: 240, easing: 'ease-out' });
        }
      }}>
      <div key={zprava.id} className="dulezita-zprava-obsah">
        <h2 id={`${id}n`}><span className="dulezita-zprava-ikona"><MegaphoneIcon size={22} /></span>{zprava.nadpis}</h2>
        <div id={`${id}t`} className="dulezita-zprava-text">
          {odstavce(zprava.text).map((o, i) => <p key={i}>{o}</p>)}
        </div>
        <div className="dulezita-zprava-pata">
          <button type="button" className="pill-btn hot" aria-busy={uklada} onClick={onOk}>OK, přečteno</button>
        </div>
      </div>
    </dialog>
  );
}
