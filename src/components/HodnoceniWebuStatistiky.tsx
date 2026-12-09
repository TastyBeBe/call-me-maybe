import { useEffect, useState } from 'react';
import { getApi, type HodnoceniKategorie, type HodnoceniPocty, type Segment, type StatistikyHodnoceniWebu } from '../api';
import { ErrorBox, Spinner, errMsg, segmentMnozne } from '../ui';

/**
 * ÚSPĚŠNOST PODLE HODNOCENÍ WEBU (migrace 101, Albert 1. 12. 2026: „make sure that we get proper statistics on all the
 * grades, and even with no website, so we can see … how likely are people to accept our websites based of how bad their
 * website was, or if they didn't have any website at all“). KONTAKTY architektů a jedné niky oboru po kategorii webu (bez
 * webu, F až A, web se nenačetl, web bez známky): kolika jsme volali, kolik jsme zastihli, zájem, návrh, odpověď, prodej
 * a odmítnutí, a kolik procent zastižených má zájem. Čísla i pořadí posílá server (statistiky_hodnoceni_webu), appka nic
 * nepočítá. Jen super admin (stránka ho ukazuje jen jemu, server Volajícímu odmítne jako 045). Chaty hodnocené nejsou.
 * Na telefonu stejný vzhled jako „Zájem podle volajících“ (řádek s popiskem u každého čísla). Vlastní třídy bloku a tabulky
 * (hodnoceni-webu-stat, hodnoceni-webu-wrap, hodnoceni-webu-tabulka; 1. 12. 2026, S52): styly sdílí s tabulkou zájmu
 * (styles.css, selektory vedle table.zajem-tabulka), třídy buněk zajem-kdo, zajem-celkem a zajem-soucet zůstávají, ale
 * lokátory „Zájem podle volajících“ (.zajem-volajici table.zajem-tabulka, e2e ZV a LP3a) tenhle blok nenajdou.
 * ⚠ NAHRAZUJE třídy zajem-volajici, zajem-wrap a zajem-tabulka na tomhle bloku (s nimi e2e ZV1 až ZV6 a LP3a našly dvě tabulky).
 */
const KATEGORIE: Record<HodnoceniKategorie, string> = {
  bez_webu: 'bez webu',
  F: 'F',
  E: 'E',
  D: 'D',
  C: 'C',
  B: 'B',
  A: 'A',
  nenacten: 'web se nenačetl',
  nehodnoceno: 'web bez známky',
};

const procenta = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %`);

export default function HodnoceniWebuStatistiky({ token }: { token: string }) {
  const [data, setData] = useState<StatistikyHodnoceniWebu | null>(null);
  const [chyba, setChyba] = useState('');
  const [segment, setSegment] = useState<Segment>('architekt');

  useEffect(() => {
    let alive = true;
    getApi()
      .statistikyHodnoceniWebu(token)
      .then((x) => {
        if (alive) setData(x);
      })
      .catch((e) => {
        if (alive) setChyba(errMsg(e));
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const vybrany = data?.segmenty.find((s) => s.segment === segment) ?? data?.segmenty[0] ?? null;
  const bunky = (p: HodnoceniPocty) => (
    <>
      <td role="cell" className="cislo" data-label="Kontaktů">{p.kontaktu}</td>
      <td role="cell" className="cislo" data-label="Voláno">{p.volano}</td>
      <td role="cell" className="cislo" data-label="Dovoláno">{p.dovolano}</td>
      <td role="cell" className="cislo zajem-celkem" data-label="Zájem">{p.zajem}</td>
      <td role="cell" className="cislo" data-label="Návrh">{p.navrh}</td>
      <td role="cell" className="cislo" data-label="Odpověděl">{p.odpovedel}</td>
      <td role="cell" className="cislo" data-label="Prodáno">{p.prodano}</td>
      <td role="cell" className="cislo" data-label="Odmítnuto">{p.odmitnuto}</td>
      <td role="cell" className="cislo" data-label="Zájem z dovolaných">{procenta(p.uspesnost)}</td>
    </>
  );

  return (
    <section className="hodnoceni-webu-stat">
      <h2 className="page-title" style={{ fontSize: 22, marginTop: 28 }}>
        Úspěšnost podle hodnocení webu
      </h2>
      {data && data.segmenty.length > 1 && (
        <div>
          <span className="section-field-label">Typ klienta v tomto přehledu</span>
          <div className="segmented segment-filter s-niky" role="group" aria-label="Architekti nebo obor">
            {data.segmenty.map((s) => (
              <button
                key={s.segment}
                type="button"
                className={vybrany?.segment === s.segment ? 'active' : ''}
                aria-pressed={vybrany?.segment === s.segment}
                onClick={() => setSegment(s.segment)}
              >
                {segmentMnozne(s.segment)}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="muted" style={{ margin: '0 0 10px' }}>
        Tohle jsou <strong>kontakty</strong> podle toho, jak dopadla kontrola jejich webu. <strong>Dovoláno</strong> = aspoň
        jednou jsme je zastihli. <strong>Zájem</strong> = chtějí web nebo odpověděli a neodmítli (jako „Zájem podle
        volajících“). <strong>Zájem z dovolaných</strong> = kolik procent zastižených má zájem.
      </p>
      <ErrorBox>{chyba}</ErrorBox>
      {!data && !chyba && <Spinner label="Počítám úspěšnost podle hodnocení webu…" />}
      {data &&
        (!vybrany ? (
          <p className="muted hodnoceni-webu-prazdne">Zatím žádný architekt ani firma oboru.</p>
        ) : (
          <div className="table-wrap hodnoceni-webu-wrap">
            <table className="hodnoceni-webu-tabulka" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Web</th>
                  <th scope="col" role="columnheader" className="cislo">Kontaktů</th>
                  <th scope="col" role="columnheader" className="cislo">Voláno</th>
                  <th scope="col" role="columnheader" className="cislo">Dovoláno</th>
                  <th scope="col" role="columnheader" className="cislo">Zájem</th>
                  <th scope="col" role="columnheader" className="cislo">Návrh</th>
                  <th scope="col" role="columnheader" className="cislo">Odpověděl</th>
                  <th scope="col" role="columnheader" className="cislo">Prodáno</th>
                  <th scope="col" role="columnheader" className="cislo">Odmítnuto</th>
                  <th scope="col" role="columnheader" className="cislo">Zájem z dovolaných</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {vybrany.radky.map((r) => (
                  <tr key={r.kategorie} role="row">
                    <th scope="row" role="rowheader" className="zajem-kdo">{KATEGORIE[r.kategorie]}</th>
                    {bunky(r)}
                  </tr>
                ))}
              </tbody>
              <tfoot role="rowgroup">
                <tr className="zajem-soucet" role="row">
                  <th scope="row" role="rowheader" className="zajem-kdo">Celkem</th>
                  {bunky(vybrany.celkem)}
                </tr>
              </tfoot>
            </table>
          </div>
        ))}
    </section>
  );
}
