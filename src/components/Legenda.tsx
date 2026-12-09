/**
 * Legenda (Albert 27. 11. 2026): tlačítko „legenda“ v nabídce pro každého a okno, které vysvětlí každý stav, příznak,
 * označení a odznak appky jednou větou (src/legenda.ts, úplnost hlídá tests/legenda.test.mjs).
 */
import { useEffect, useRef, useState } from 'react';
import { InfoIcon } from '../icons';
import { NAZVY_SKUPIN, legenda } from '../legenda';
import { NAVRH_ODZNAK } from '../kontrola';
import type { KontaktStatus } from '../api/types';
import { STATUS_COLORS } from '../ui';

function Stitek({ skupina, klic, stitek }: { skupina: string; klic: string; stitek: string }) {
  if (skupina === 'stav') {
    // stejné barvy jako StatusBadge (bez zobrazeného stavu konkrétního klienta)
    const c = STATUS_COLORS[klic as KontaktStatus] ?? { bg: '#fdf6e9', fg: '#221e33' };
    return <span className="badge status-badge" style={{ background: c.bg, color: c.fg }}>{stitek}</span>;
  }
  if (skupina === 'navrh') {
    return <span className={`badge ${NAVRH_ODZNAK[klic as keyof typeof NAVRH_ODZNAK] ?? 'neutral'}`}>{stitek}</span>;
  }
  if (skupina === 'znacky' && klic === 'WebNaMiruOdznak') return <span className="badge web-na-miru">{stitek}</span>;
  return <span className="badge neutral">{stitek}</span>;
}

export function LegendaTlacitko() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const [query, setQuery] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = normalize(query.trim());
  const polozky = legenda().filter(p => normalize([NAZVY_SKUPIN[p.skupina], p.stitek, p.vysvetleni].join(' ')).includes(term));
  const skupiny = [...new Set(polozky.map((p) => p.skupina))];
  return (
    <>
      <button type="button" className="nav-pill legenda-btn" data-sfx="none" aria-haspopup="dialog" onClick={() => { setQuery(''); setOpen(true); }}>
        <InfoIcon size={18} /> Legenda
      </button>
      {open && <dialog ref={dialog} onClose={() => setOpen(false)} className="hub-legend" aria-label="Legenda"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
          <div className="modal card legenda-okno">
            <h3 className="modal-title">Co znamenají štítky</h3>
            <input type="search" className="legend-search" aria-label="Hledat v legendě" placeholder="Hledat štítek nebo význam" value={query} onChange={e => setQuery(e.target.value)} />
            <div className="modal-body">
              {!polozky.length && <p role="status">Žádný štítek neodpovídá hledání.</p>}
              {skupiny.map((s) => (
                <section key={s} className="legenda-skupina">
                  <h4>{NAZVY_SKUPIN[s] ?? s}</h4>
                  <ul>
                    {polozky.filter((p) => p.skupina === s).map((p) => (
                      <li key={p.klic} data-legenda={`${p.skupina}:${p.klic}`}>
                        <Stitek skupina={p.skupina} klic={p.klic} stitek={p.stitek} /> {p.vysvetleni}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="pill-btn" onClick={() => dialog.current?.close()}>
                Zavřít
              </button>
            </div>
          </div>
      </dialog>}
    </>
  );
}
