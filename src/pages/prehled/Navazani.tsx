// BLOK NAVÁZÁNÍ PO NÁVRHU V ZÁLOŽCE PIPELINE (migrace 087, Pavel 25. 11. 2026, Albert 26. 11. 2026: „fitting its existing tabs, filters
// and people pickers“ a CRM; spec docs/superpowers/specs/2026-11-28-pavel-reporty-design.md §4). Úplný seznam klientů po návrhu (výběr
// lidí, atribuce a segment z řady filtrů Přehledu; období se nepoužije): čipy skupin s počty a známek, tabulka (klient, skupina a důvody,
// kdo ho vede, poslední kontakt, další krok a termín, úkoly, náhled), „Načíst další“ po stránkách a karta klienta z CRM (KontaktDrawer)
// tlačítkem v řádku. Jen pro dnešek (se „Stav k datu“ věta jako akční seznam). Nic nezapisuje; kartu otevírá jen na kliknutí.

import { useCallback, useEffect, useRef, useState } from 'react';
import { getApi, type DataNavazani, type Kontakt, type PrehledObalka, type RadekNavazani, type SkupinaNavazani, type ZnamkaNavazani } from '../../api';
import { useSession } from '../../auth';
import KontaktDrawer from '../../components/KontaktDrawer';
import { KlientJmeno } from '../../components/KartaKlienta';
import { PrehledChyba, PrehledNacita, PrehledPrazdne } from '../../components/prehled/Stavy';
import { Blok, TabulkaObal } from '../../components/prehled/Tabulka';
import { naposledText, prepniVolbu, SKUPINY_NAVAZANI, terminText, ukolyText, ZNAMKY_NAVAZANI } from '../../navazani';
import { chybaPrehledu, formatPocet } from '../../prehled';
import { usePrehled } from './kontext';

const NA_STRANKU = 50;

function Radek({ r, onKarta, onJmeno }: { r: RadekNavazani; onKarta: (r: RadekNavazani, el: HTMLButtonElement) => void; onJmeno: (k: Kontakt) => void }) {
  const ukoly = ukolyText(r.ukoly);
  return (
    <tr data-radek={r.kontakt_id} data-skupina={r.skupina}>
      <th scope="row">
        {/* migrace 091 (Albert 29. 11. 2026 večer): jméno otevře tutéž kartu jako „Karta klienta“, načtenou podle čísla */}
        <KlientJmeno kontaktId={r.kontakt_id} jmeno={r.jmeno} onOtevri={onJmeno} />
        {r.hvezda && <span aria-label="hvězda: velký zájem"> ★</span>}
        <span className="prehled-bunka-pozn">
          {r.nazev_stavu}, {r.nazev_segmentu}
          {r.znamka ? `, známka ${r.znamka}` : ''}
        </span>
        <button type="button" className="pill-btn sm navazani-karta" data-sfx="none" onClick={(e) => onKarta(r, e.currentTarget)}>
          Karta klienta
        </button>
      </th>
      <td>
        {r.nazev_skupiny}
        {r.duvody_overeni.map((d) => <span key={d} className="prehled-bunka-pozn">{d}</span>)}
        {r.odmitnuti && <span className="prehled-bunka-pozn">Důvod odmítnutí: {r.odmitnuti.nazev ?? r.odmitnuti.duvod}</span>}
      </td>
      <td>
        {r.vlastnik?.display_name ?? 'nikdo'}
        {r.vlastnik?.tym_nazev ? <span className="prehled-bunka-pozn">{r.vlastnik.tym_nazev}</span> : null}
      </td>
      <td>
        {naposledText(r)}
        {r.posledni_dovolani && <span className="prehled-bunka-pozn">Zavolal/a jsem {terminText(r.posledni_dovolani.at)}{r.posledni_dovolani.vysledek ? `: ${r.posledni_dovolani.vysledek.replace('_', ' ')}` : ''}</span>}
        {r.zajem_po_navrhu && <span className="prehled-bunka-pozn">zájem po návrhu</span>}
      </td>
      <td>
        {r.dalsi_krok ? (
          <>
            {r.dalsi_krok.text}
            <span className="prehled-bunka-pozn">
              {terminText(r.dalsi_krok.termin)}
              {r.dalsi_krok.po_terminu && <span className="prehled-znacka po-terminu">po termínu</span>}
            </span>
          </>
        ) : (
          '—'
        )}
      </td>
      <td>{ukoly.length > 0 ? ukoly.map((u) => <span key={u} className="prehled-bunka-pozn">{u}</span>) : '—'}</td>
      <td>
        {r.nahled_url ? (
          <a href={r.nahled_url} target="_blank" rel="noreferrer noopener">náhled</a>
        ) : '—'}
        {r.jiny_vzhled_url && (
          <>
            {' '}
            <a href={r.jiny_vzhled_url} target="_blank" rel="noreferrer noopener">jiný vzhled</a>
          </>
        )}
      </td>
    </tr>
  );
}

export default function Navazani() {
  const session = useSession();
  const { filtr, serverFiltr, klicFiltru, verzeDat, hlasVerzi } = usePrehled();
  const [skupina, setSkupina] = useState<SkupinaNavazani[] | null>(null);
  const [znamka, setZnamka] = useState<ZnamkaNavazani[] | null>(null);
  const [stranky, setStranky] = useState<PrehledObalka<DataNavazani>[]>([]);
  const [chyba, setChyba] = useState<string | null>(null);
  const [nacita, setNacita] = useState(true);
  const [karta, setKarta] = useState<Kontakt | null>(null);
  const [kartaChyba, setKartaChyba] = useState<string | null>(null);
  const cislo = useRef(0);
  const naposledFokus = useRef<HTMLButtonElement | null>(null);

  const nacti = useCallback(async (kurzor: string | null) => {
    const moje = ++cislo.current;
    setNacita(true);
    setChyba(null);
    try {
      const o = await getApi().prehledNavazani(session.token, serverFiltr, { skupina, znamka }, kurzor, NA_STRANKU);
      if (moje !== cislo.current) return;
      hlasVerzi(o.definice_verze);
      setStranky((s) => (kurzor ? [...s, o] : [o]));
    } catch (e) {
      if (moje !== cislo.current) return;
      setChyba(chybaPrehledu(e));
    } finally {
      if (moje === cislo.current) setNacita(false);
    }
    // serverFiltr se mění s klicFiltru (otisk)
  }, [session.token, klicFiltru, skupina, znamka, hlasVerzi]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (filtr.k) return;
    setStranky([]);
    void nacti(null);
  }, [nacti, verzeDat, filtr.k]);

  /** Karta klienta z CRM: řádek seznamu Kontakty (list_kontakty podle jména, pak podle id), jinak věta. */
  const otevriKartu = useCallback(async (r: RadekNavazani, el: HTMLButtonElement) => {
    naposledFokus.current = el;
    setKartaChyba(null);
    try {
      const v = await getApi().listKontakty(session.token, { search: r.jmeno, segment: r.segment, limit: 200 });
      const k = v.rows.find((x) => x.id === r.kontakt_id);
      if (k) setKarta(k);
      else setKartaChyba(`Kartu klienta ${r.jmeno} se nepodařilo najít; najdete ho v Kontaktech.`);
    } catch (e) {
      setKartaChyba(chybaPrehledu(e));
    }
  }, [session.token]);

  const posledni = stranky[stranky.length - 1] ?? null;
  const radky = stranky.flatMap((s) => s.data.radky);
  const pocty = posledni?.data.pocty ?? null;
  const vse = pocty ? Object.values(pocty).reduce((a, b) => a + b, 0) : null;

  return (
    <Blok
      nadpis="Navázání po návrhu"
      blok="navazani"
      popis="Všichni klienti po prvním návrhu: komu navázat, koho napřed ověřit a koho nechat být, kdo ho vede, další krok a termín. Období se nepoužije; výběr lidí, atribuce a segment ano."
    >
      {filtr.k ? (
        <PrehledPrazdne nadpis="Navázání je jen pro dnešek." text="Kdo psal naposledy, termíny a úkoly se do historie nezapisují; zrušte „Stav k datu“." />
      ) : (
        <>
          <div className="navazani-volby">
            <div className="segmented" role="group" aria-label="Skupina">
              <button type="button" className={skupina === null ? 'active' : ''} aria-pressed={skupina === null} data-sfx="none" onClick={() => setSkupina(null)}>
                Vše{vse !== null ? ` (${formatPocet(vse)})` : ''}
              </button>
              {SKUPINY_NAVAZANI.map((s) => (
                <button key={s.klic} type="button" title={s.popis} className={skupina?.[0] === s.klic ? 'active' : ''} aria-pressed={skupina?.[0] === s.klic} data-sfx="none"
                  onClick={() => setSkupina((v) => prepniVolbu(v, s.klic))}>
                  {s.nazev}{pocty ? ` (${formatPocet(pocty[s.klic])})` : ''}
                </button>
              ))}
            </div>
            <div className="segmented" role="group" aria-label="Známka">
              <button type="button" className={znamka === null ? 'active' : ''} aria-pressed={znamka === null} data-sfx="none" onClick={() => setZnamka(null)}>
                Všechny známky
              </button>
              {ZNAMKY_NAVAZANI.map((z) => (
                <button key={z.klic} type="button" className={znamka?.[0] === z.klic ? 'active' : ''} aria-pressed={znamka?.[0] === z.klic} data-sfx="none"
                  onClick={() => setZnamka((v) => prepniVolbu(v, z.klic))}>
                  {z.nazev}
                </button>
              ))}
            </div>
          </div>
          {kartaChyba && <p className="prehled-blok-popis" role="alert">{kartaChyba}</p>}
          {chyba && radky.length === 0 ? (
            <PrehledChyba text={chyba} onZnovu={() => void nacti(null)} />
          ) : !posledni ? (
            <PrehledNacita />
          ) : radky.length === 0 ? (
            <PrehledPrazdne nadpis="Nikdo v tomhle výběru." text="Zkuste jinou skupinu, známku nebo výběr lidí." />
          ) : (
            <>
              <p className="prehled-cil muted">
                Zobrazeno {formatPocet(radky.length)} z {formatPocet(posledni.data.celkem)}.
              </p>
              <TabulkaObal popisek="Navázání po návrhu">
                <table className="prehled-tabulka" data-tabulka="navazani" aria-busy={nacita}>
                  <thead>
                    <tr>
                      <th scope="col">Klient</th>
                      <th scope="col">Skupina</th>
                      <th scope="col">Vede</th>
                      <th scope="col">Poslední kontakt</th>
                      <th scope="col">Další krok a termín</th>
                      <th scope="col">Úkoly</th>
                      <th scope="col">Náhled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {radky.map((r) => <Radek key={r.kontakt_id} r={r} onKarta={(x, el) => void otevriKartu(x, el)} onJmeno={setKarta} />)}
                  </tbody>
                </table>
              </TabulkaObal>
              {chyba && <PrehledChyba text={chyba} onZnovu={() => void nacti(posledni.data.dalsi_kurzor)} />}
              {posledni.data.dalsi_kurzor && !chyba && (
                <button type="button" className="pill-btn sm" data-sfx="none" disabled={nacita} onClick={() => void nacti(posledni.data.dalsi_kurzor)}>
                  {nacita ? 'Načítám…' : `Načíst dalších ${NA_STRANKU}`}
                </button>
              )}
            </>
          )}
        </>
      )}
      {karta && (
        <KontaktDrawer
          kontakt={karta}
          onClose={() => {
            setKarta(null);
            naposledFokus.current?.focus();
          }}
          onSaved={(k) => setKarta(k)}
        />
      )}
    </Blok>
  );
}
