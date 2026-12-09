// ŘADA FILTRŮ ZPRÁV A KE SCHVÁLENÍ (migrace 091, Albert 29. 11. 2026 večer: filtry pro super adminy). Jen super admin (stránka ji
// Volajícímu nekreslí). Vzhled jako panel filtrů seznamů (FiltrPanel): přepínací pilulky s počtem, Vše / Nové / Znovu poslané,
// hledání a „Zrušit filtry“. Co znamená který filtr, říká bublina (title) a src/zpravyFiltr.ts; stav filtru drží stránka v adrese.
// ⚠ Od migrace 097 (Albert 30. 11. 2026 noc, balíček N1) na stránce Ke schválení první pilulka „Jen moji super klienti a mých
// volajících“ (výchozí zapnutá); NAHRAZUJE předvolbu „Pavel: super klienti“ (na obou stránkách pryč). ⚠ Od migrace 099 se pilulka
// jmenuje „Jen moji klienti a mých volajících“ (FILTR_TEXTY.moje; super klient vlastníkovi, obyčejný klient super adminovi Volajícího).
// ⚠ Od migrace 099 večer (Albert 1. 12. 2026: „each Pavel and Mikuláš can filter out only their super clients, but also Pavel should be
// able to filter out Mikuláš's super clients and vice versa“) hned za ní pilulky „Super klienti: <vlastník>“ (vlastníci z karet)
// a „Bez vlastníka“ (je-li takový super klient); výběr vlastníka vypne „Jen moji“, zapnutí „Jen moji“ výběr zruší.
// ⚠ Albert 1. 12. 2026 ~20:45: „by default for me the filter should be off“: výchozí stav pilulky „Jen moji“ určuje stránka podle
// přihlášeného (zpravyFiltr.ts mojeVychoziPro: Albertovi vypnutá, ostatním super adminům zapnutá); řada filtrů kreslí jen `filtr`.
// ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45: „by default they are filtered out, and only if you turn on like the normal client filter,
// you should be able to see the normal clients“): na stránce Ke schválení za pilulkou „Super klienti“ pilulka „Běžní klienti“
// (výchozí nestisknutá: stránka ukazuje jen super klienty, filtr.jenSuper); stisknutá ukáže i e-maily běžných klientů. Dokud jsou
// skryté, řada pod sebou řekne kolik („Skryto N e-mailů běžných klientů“, data-skryto-bezni).
// ⚠ Migrace 105 (Albert 5. 12. 2026: „he should be able to filter out people by the type of the email, and make sure that this is also
// available for everyone“): na stránce Ke schválení řada „Typ e-mailu“ s pilulkou pro každý typ na stránce (zpravyFiltr.ts
// TYPY_NAVRHU, počet s ostatními filtry); jeden typ naráz, znovu klik ho vypne, vybraný zůstane vidět, i když jeho karty zmizely.

import { useId, useState } from 'react';
import { FiltrIcon, SearchIcon } from '../icons';
import { useTelefon } from './FiltrPanel';
import {
  FILTR_TEXTY,
  FILTR_VYCHOZI,
  FILTR_VYSVETLENI,
  HLEDAT_MAX,
  VLASTNIK_ZADNY,
  filtrZapnuty,
  skrytoBeznichText,
  typPopis,
  vybranyTyp,
  type FiltrZprav,
  type NoveZnovu,
  type PoctyFiltru,
  type TypNavrhu,
} from '../zpravyFiltr';

export default function FiltryZprav({
  filtr,
  onFiltr,
  pocty,
  stranka,
  zobrazeno,
  celkem,
  stav,
  mojeDostupne = false,
  vlastnici,
  bezniDostupne = false,
  typy,
}: {
  filtr: FiltrZprav;
  onFiltr: (f: FiltrZprav) => void;
  pocty: PoctyFiltru | null;
  /** Zprávy mají i filtr E-mail a hledání ve všech zprávách; Ke schválení je e-mail každá karta */
  stranka: 'zpravy' | 'navrhy';
  /** kolik řádků po filtru a z kolika (věta „Zobrazeno 3 z 40“, jen se zapnutým filtrem) */
  zobrazeno: number;
  celkem: number;
  /** věta o příznacích ze serveru (načítání, chyba), jinak prázdné */
  stav?: string;
  /** Ke schválení se serverem 097: pilulka „Jen moji …“ (od 099 „Jen moji klienti a mých volajících“) */
  mojeDostupne?: boolean;
  /** Ke schválení se serverem 099 večer: vlastníci super klientů z karet (vlastniciNavrhu) pro pilulky „Super klienti: …“ */
  vlastnici?: { jmena: string[]; bez: boolean; dostupne: boolean };
  /** Ke schválení (103): pilulka „Běžní klienti“ a věta o skrytých e-mailech běžných klientů */
  bezniDostupne?: boolean;
  /** Ke schválení se serverem 105: typy e-mailů na stránce (typyNavrhu) pro řadu „Typ e-mailu“; bez nich řada není */
  typy?: TypNavrhu[];
}) {
  const idHledat = useId();
  const idFiltru = useId();
  // Na telefonu při otevření nech prostor zprávám. Otočení telefonu už vlastní volbu nezmění.
  const telefon = useTelefon();
  const [otevreno, setOtevreno] = useState(!telefon);
  const zpravy = stranka === 'zpravy';
  const zmen = (castecne: Partial<FiltrZprav>) => onFiltr({ ...filtr, ...castecne });
  const sPoctem = (text: string, n: number | null | undefined) => (typeof n === 'number' ? `${text} ${n}` : text);
  const prepinac = (klic: 'superKlienti' | 'moje' | 'ceka' | 'email', text: string, vysvetleni: string, n: number | null | undefined) => (
    <button
      type="button"
      className={`pill-btn sm filtr-zprav-${klic}${filtr[klic] ? ' go' : ''}`}
      aria-pressed={filtr[klic]}
      title={vysvetleni}
      data-sfx="none"
      onClick={() => zmen(klic === 'moje' && !filtr.moje ? { moje: true, vlastnik: null } : ({ [klic]: !filtr[klic] } as Partial<FiltrZprav>))}
    >
      {sPoctem(text, n)}
    </button>
  );
  // 099 večer: vlastníci super klientů (vybraný zůstane vidět, i když jeho karty mezitím zmizely, ať jde vypnout)
  const vlJmena = !zpravy && vlastnici?.dostupne
    ? [...new Set([...vlastnici.jmena, ...(filtr.vlastnik && filtr.vlastnik !== VLASTNIK_ZADNY ? [filtr.vlastnik] : [])])]
    : [];
  const vlBez = !zpravy && !!vlastnici?.dostupne && (vlastnici.bez || filtr.vlastnik === VLASTNIK_ZADNY);
  const vlastnikPilulka = (hodnota: string, text: string, vysvetleni: string) => (
    <button
      key={`vl-${hodnota}`}
      type="button"
      className={`pill-btn sm filtr-zprav-vlastnik${filtr.vlastnik === hodnota ? ' go' : ''}`}
      aria-pressed={filtr.vlastnik === hodnota}
      title={vysvetleni}
      data-sfx="none"
      data-vlastnik={hodnota}
      onClick={() => zmen(filtr.vlastnik === hodnota ? { vlastnik: null } : { vlastnik: hodnota, moje: false })}
    >
      {sPoctem(text, pocty?.vlastnici?.[hodnota] ?? (filtr.vlastnik === hodnota ? 0 : undefined))}
    </button>
  );
  const noveZnovu: { klic: NoveZnovu; text: string; vysvetleni?: string; n?: number | null }[] = [
    { klic: 'vse', text: FILTR_TEXTY.vse },
    { klic: 'nove', text: FILTR_TEXTY.nove, vysvetleni: zpravy ? FILTR_VYSVETLENI.noveZpravy : FILTR_VYSVETLENI.noveNavrhy, n: pocty?.nove },
    { klic: 'znovu', text: FILTR_TEXTY.znovu, vysvetleni: zpravy ? FILTR_VYSVETLENI.znovuZpravy : FILTR_VYSVETLENI.znovuNavrhy, n: pocty?.znovu },
  ];
  const zapnuto = filtrZapnuty(filtr);
  // 105: typy e-mailů na stránce; vybraný zůstane vidět, i když jeho karty mezitím zmizely, ať jde vypnout
  const vybTyp = vybranyTyp(filtr);
  const typyRada = !zpravy && typy && typy.length > 0
    ? (vybTyp !== null && !typy.some((t) => t.klic === vybTyp) ? [...typy, typPopis(vybTyp)] : typy)
    : [];
  // 103: kolik e-mailů běžných klientů je skrytých (pilulka „Běžní klienti“ je přidá k ostatním zapnutým filtrům)
  const skryto = !zpravy && bezniDostupne && filtr.jenSuper ? skrytoBeznichText(pocty?.bezni) : '';
  const vlastniVyber = (!zpravy && mojeDostupne) || vlJmena.length > 0 || vlBez;
  const vyber = [
    filtr.moje && FILTR_TEXTY.moje,
    filtr.vlastnik && (filtr.vlastnik === VLASTNIK_ZADNY ? FILTR_TEXTY.bezVlastnika : `${FILTR_TEXTY.vlastnik}: ${filtr.vlastnik}`),
    (filtr.jenSuper || filtr.superKlienti) && 'Jen super klienti',
    filtr.ceka && FILTR_TEXTY.ceka,
    filtr.email && FILTR_TEXTY.email,
    filtr.noveZnovu !== 'vse' && FILTR_TEXTY[filtr.noveZnovu],
    vybTyp && typyRada.find((t) => t.klic === vybTyp)?.text,
  ].filter(Boolean).join(' · ');
  return (
    <div className="card filtry-zprav" role="group" aria-label={zpravy ? 'Filtry zpráv' : 'Filtry návrhů ke schválení'} data-filtry-zprav={stranka}>
      <div className="filtr-nastroje">
        <div className="search-wrap filtry-zprav-hledat">
          <SearchIcon size={18} />
          <label htmlFor={idHledat} className="sr-only">
            {zpravy ? 'Hledat ve zprávách' : 'Hledat v návrzích'}
          </label>
          <input
            id={idHledat}
            className="search-input"
            type="search"
            enterKeyHint="search"
            maxLength={HLEDAT_MAX}
            title={zpravy ? FILTR_VYSVETLENI.hledatZpravy : FILTR_VYSVETLENI.hledatNavrhy}
            placeholder={telefon
              ? (zpravy ? 'Hledat zprávu' : 'Hledat e-mail')
              : (zpravy ? 'Hledat v předmětu a textu zpráv…' : 'Hledat v předmětu a textu e-mailů…')}
            value={filtr.hledat}
            onChange={(e) => zmen({ hledat: e.target.value })}
          />
        </div>
        <button type="button" className="filtr-rozbalit" aria-expanded={otevreno} aria-controls={idFiltru}
          onClick={() => setOtevreno((v) => !v)}>
          <FiltrIcon size={17} /> {otevreno ? 'Skrýt filtry' : 'Filtry'}
        </button>
      </div>
      {!otevreno && vyber && <div className="filtr-vyber-souhrn">{vyber}</div>}
      <div className="filtr-podrobnosti" id={idFiltru} hidden={!otevreno}>
        {vlastniVyber && (
          <div className="filtry-zprav-rada" role="group" aria-label="Přiřazení">
            <span className="filtr-nazev">Přiřazení</span>
            <div className="filtr-hodnoty">
              {!zpravy && mojeDostupne && prepinac('moje', FILTR_TEXTY.moje, FILTR_VYSVETLENI.moje, pocty?.moje)}
              {vlJmena.map((j) => vlastnikPilulka(j, `${FILTR_TEXTY.vlastnik}: ${j}`, FILTR_VYSVETLENI.vlastnik))}
              {vlBez && vlastnikPilulka(VLASTNIK_ZADNY, FILTR_TEXTY.bezVlastnika, FILTR_VYSVETLENI.bezVlastnika)}
            </div>
          </div>
        )}
        <div className="filtry-zprav-rada" role="group" aria-label="Klienti">
          <span className="filtr-nazev">Klienti</span>
          <div className="filtr-hodnoty">
            {prepinac('superKlienti', FILTR_TEXTY.superKlienti, FILTR_VYSVETLENI.superKlienti, pocty?.superKlienti)}
            {!zpravy && bezniDostupne && (
              <button
                type="button"
                className={`pill-btn sm filtr-zprav-bezni${!filtr.jenSuper ? ' go' : ''}`}
                aria-pressed={!filtr.jenSuper}
                title={FILTR_VYSVETLENI.bezni}
                data-sfx="none"
                onClick={() => zmen({ jenSuper: !filtr.jenSuper })}
              >
                {sPoctem(FILTR_TEXTY.bezni, pocty?.bezni)}
              </button>
            )}
            {!zpravy && bezniDostupne && (
              <small className="filtr-napoveda">
                {filtr.vlastnik
                  ? 'Výběr podle vlastníka zahrnuje jen super klienty.'
                  : filtr.superKlienti
                    ? filtr.jenSuper ? 'Běžné klienty uvidíš, když vypneš Super klienty a zapneš Běžné klienty.' : 'Běžné klienty uvidíš, když vypneš filtr Super klienti.'
                    : filtr.jenSuper
                      ? 'Teď vidíš jen super klienty. Běžné klienty můžeš přidat.'
                      : 'Výběr zahrnuje oba typy klientů.'}
              </small>
            )}
          </div>
        </div>
        <div className="filtry-zprav-rada" role="group" aria-label="Obsah">
          <span className="filtr-nazev">Obsah</span>
          <div className="filtr-hodnoty">
            {prepinac('ceka', FILTR_TEXTY.ceka, zpravy ? FILTR_VYSVETLENI.cekaZpravy : FILTR_VYSVETLENI.cekaNavrhy, pocty?.ceka)}
            {zpravy && prepinac('email', FILTR_TEXTY.email, FILTR_VYSVETLENI.email, pocty?.email)}
          </div>
        </div>
        <div className="filtry-zprav-rada">
          <span className="filtr-nazev">Odeslání</span>
          <div className="segmented chat-filter filtr-zprav-nove" role="group" aria-label="Nové nebo znovu poslané">
            {noveZnovu.map((v) => (
              <button
                key={v.klic}
                type="button"
                data-sfx="none"
                className={filtr.noveZnovu === v.klic ? 'active' : ''}
                aria-pressed={filtr.noveZnovu === v.klic}
                title={v.vysvetleni}
                onClick={() => zmen({ noveZnovu: v.klic })}
              >
                {sPoctem(v.text, v.n)}
              </button>
            ))}
          </div>
        </div>
        {typyRada.length > 0 && (
          <div className="filtry-zprav-rada filtry-zprav-typy" role="group" aria-label={FILTR_TEXTY.typ} title={FILTR_VYSVETLENI.typ} data-typy-navrhu>
            <span className="filtr-nazev">{FILTR_TEXTY.typ}:</span>
            <div className="filtr-hodnoty">
              {typyRada.map((t) => (
                <button
                  key={t.klic}
                  type="button"
                  className={`pill-btn sm filtr-zprav-typ${vybTyp === t.klic ? ' go' : ''}`}
                  aria-pressed={vybTyp === t.klic}
                  title={t.vysvetleni}
                  data-sfx="none"
                  data-typ={t.klic}
                  onClick={() => zmen({ typ: vybTyp === t.klic ? null : t.klic })}
                >
                  {sPoctem(t.text, pocty?.typy?.[t.klic] ?? (vybTyp === t.klic ? 0 : undefined))}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {(zapnuto || stav) && (
        <div className="filtr-vysledky">
          <p className="muted filtry-zprav-veta" aria-live="polite">
            {zapnuto ? `Zobrazeno ${zobrazeno} z ${celkem}.` : ''}
            {stav ? `${zapnuto ? ' ' : ''}${stav}` : ''}
          </p>
          {zapnuto && (
            <button type="button" className="pill-btn sm zrusit-filtry" data-sfx="none" onClick={() => onFiltr(FILTR_VYCHOZI)}>
              {FILTR_TEXTY.zrusit}
            </button>
          )}
        </div>
      )}
      {skryto && (
        <p className="muted filtry-zprav-skryto" data-skryto-bezni aria-live="polite">
          {skryto}
        </p>
      )}
    </div>
  );
}
