// Stránka „Jak volat“ (Albert 9. 11. 2026): Albertovy návody pro volající, dva dokumenty s přepínačem: skript „Jak volat
// řemeslníkům“ a „Slovníček webových pojmů“. Text je v registru nik (obor_niky.jak_volat, src/navody.ts) a appka ho dostane
// jen po přihlášení. ⚠ NAHRAZUJE stránku Jak volat z kroku B9 (pokyny, které napsal agent; Albert je 9. 11. 2026 dopoledne
// nechal odstranit: „I didn't ask for this section“) Albertovými vlastními dokumenty na jeho pokyn téhož dne. Na kartě
// hovoru nic není (rámeček s tipy Albert odstranil 19. 10. 2026, kontrola 104 d, test T).

import { Link, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useSession } from '../auth';
import { BookIcon } from '../icons';
import { Markdown } from '../markdown';
import { rozdelNavody, textNavodu } from '../navody';
import { nactiNiky, useNiky, viditelneNiky } from '../obory';
import { ulozenaVolba } from '../segment';
import { Spinner } from '../ui';

export default function JakVolatPage() {
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const niky = viditelneNiky(useNiky());
  const [nacteno, setNacteno] = useState(false);
  useEffect(() => {
    let platne = true;
    void nactiNiky(session.token, true).then(() => {
      if (platne) setNacteno(true);
    });
    return () => {
      platne = false;
    };
  }, [session.token]);
  const dokumenty = rozdelNavody(textNavodu(niky, ulozenaVolba()));
  const i = Math.min(Math.max(Math.trunc(Number(params.get('dok'))) || 0, 0), Math.max(dokumenty.length - 1, 0));
  const dok = dokumenty[i];

  return (
    <div className="jak-volat">
      <p className="eyebrow">Návody pro volající</p>
      <h1 className="page-title">
        <BookIcon size={26} /> Jak volat
      </h1>
      {!dok && !nacteno ? (
        <Spinner label="Načítám návody…" />
      ) : !dok ? (
        <div className="card empty-state">
          <h2>Návody tu zatím nejsou.</h2>
        </div>
      ) : (
        <>
          {dokumenty.length > 1 && (
            <div className="segmented navody-prepinac" role="tablist" aria-label="Návody">
              {dokumenty.map((d, j) => (
                <button
                  key={`${j}-${d.nazev}`}
                  type="button"
                  role="tab"
                  id={`guide-tab-${j}`}
                  aria-controls="guide-content"
                  aria-selected={j === i}
                  tabIndex={j === i ? 0 : -1}
                  onKeyDown={(event) => {
                    const last = dokumenty.length - 1;
                    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
                      : event.key === 'ArrowRight' ? (j + 1) % dokumenty.length
                      : event.key === 'ArrowLeft' ? (j || dokumenty.length) - 1 : null;
                    if (next === null) return;
                    event.preventDefault();
                    const tab = document.getElementById(`guide-tab-${next}`);
                    tab?.focus();
                    tab?.click();
                  }}
                  className={j === i ? 'active' : ''}
                  data-sfx="none"
                  onClick={() => setParams(j ? { dok: String(j) } : {}, { replace: true })}
                >
                  {d.nazev}
                </button>
              ))}
            </div>
          )}
          <div className="card" id="guide-content" role="tabpanel" aria-label={dok.nazev} tabIndex={0}>
            <h2>{dok.nazev}</h2>
            <Markdown text={dok.telo} />
          </div>
        </>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
        <Link to="/call" className="pill-btn hot" data-sfx="none">
          Zpět na volání
        </Link>
      </div>
    </div>
  );
}
