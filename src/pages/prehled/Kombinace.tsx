// BLOK KOMBINACE V ZÁLOŽCE KLIENTI A SEKTORY (migrace 087, Pavel 25. 11. 2026, Albert 26. 11. 2026: „fitting its existing tabs, filters
// and people pickers“; spec docs/superpowers/specs/2026-11-28-pavel-reporty-design.md §4). Návrhy období podle segmentu, dnešní šablony
// a varianty webu a toho, komu se návrh připíše (atribuce a výběr lidí z řady filtrů Přehledu): návrhy, odpovědi (i odmítnutí; za zájem
// se nepočítají), doložený zájem, úpravy, prodeje, odmítnutí a příznaky poctivosti. Neznámé (k datu) jako „—“ s vysvětlením, nikdy 0.

import { getApi, type DataKombinace, type PoctyKombinace, type RadekKombinace } from '../../api';
import { NacitanyObsah, PrehledPrazdne } from '../../components/prehled/Stavy';
import { Blok, TabulkaObal } from '../../components/prehled/Tabulka';
import { formatPocet, formatPodil, pocetSlovy } from '../../prehled';
import { usePrehledData } from './kontext';

const pocetNebo = (n: number | null): string => (n === null ? '—' : formatPocet(n));
const podilNebo = (n: number | null): string => (n === null ? '—' : formatPodil(n));

/** Příznaky poctivosti řádku jako krátké poznámky (jen nenulové). */
export function priznakyKombinace(r: PoctyKombinace): string[] {
  const out: string[] = [];
  if (r.bez_sablony > 0) out.push(`bez šablony ${formatPocet(r.bez_sablony)}`);
  if (r.web_upraven_po_navrhu > 0) out.push(`web změněn po návrhu ${formatPocet(r.web_upraven_po_navrhu)}`);
  if (r.zmena_webu_neznama > 0) out.push(`změna webu neznámá ${formatPocet(r.zmena_webu_neznama)}`);
  if (r.jiny_vzhled_odeslan > 0) out.push(`jiný vzhled ${formatPocet(r.jiny_vzhled_odeslan)}`);
  if (r.web_zrusen > 0) out.push(`náhled zrušen ${formatPocet(r.web_zrusen)}`);
  return out;
}

function Bunky({ r }: { r: PoctyKombinace }) {
  return (
    <>
      <td className="cislo-sloupec">{formatPocet(r.navrhy)}</td>
      <td className="cislo-sloupec">
        {formatPocet(r.odpovedelo)}
        {r.odpovedi_neznamo > 0 && <span className="prehled-bunka-pozn">neznámé {formatPocet(r.odpovedi_neznamo)}</span>}
      </td>
      <td className="cislo-sloupec">{formatPocet(r.zajem)}</td>
      <td className="cislo-sloupec">{pocetNebo(r.upravy)}</td>
      <td className="cislo-sloupec">{pocetNebo(r.prodano)}</td>
      <td className="cislo-sloupec">{pocetNebo(r.odmitlo)}</td>
      <td className="cislo-sloupec">{podilNebo(r.podil_prodeje)}</td>
      <td>{priznakyKombinace(r).join(', ') || '—'}</td>
    </>
  );
}

function nazevRadku(r: RadekKombinace): string {
  return `${r.nazev_segmentu} ${r.sablona ?? 'bez šablony'}${r.varianta_text ? ` (${r.varianta_text})` : ''}`;
}

function Tabulka({ d }: { d: DataKombinace }) {
  return (
    <TabulkaObal popisek="Kombinace segment, šablona a volající">
      <table className="prehled-tabulka" data-tabulka="kombinace">
        <thead>
          <tr>
            <th scope="col">Segment a šablona</th>
            <th scope="col">Volající</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.navrhy}>Návrhy</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.odpovedelo}>Odpověděli</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.zajem}>Zájem</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.upravy}>Úpravy</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.prodano}>Prodáno</th>
            <th scope="col" className="cislo-sloupec" title={d.sloupce.odmitlo}>Odmítli</th>
            <th scope="col" className="cislo-sloupec">Podíl prodejů</th>
            <th scope="col">Poctivost dat</th>
          </tr>
        </thead>
        <tbody>
          {d.radky.map((r) => {
            const klic = `${r.segment}|${r.sablona ?? ''}|${r.varianta_text ?? ''}|${r.osoba?.user_id ?? ''}`;
            return (
              <tr key={klic} data-radek={klic}>
                <th scope="row">
                  {r.nazev_segmentu} {r.sablona ?? <em>bez šablony</em>}
                  {r.varianta_text && <span className="prehled-bunka-pozn">{r.varianta_text}</span>}
                </th>
                <td>
                  {r.osoba?.display_name ?? 'bez doloženého volajícího'}
                  {r.osoba?.tym_nazev ? <span className="prehled-bunka-pozn">{r.osoba.tym_nazev}</span> : null}
                </td>
                <Bunky r={r} />
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr data-radek="celkem">
            <th scope="row">Celkem</th>
            <td>{pocetSlovy(d.radky.length, ['# kombinace', '# kombinace', '# kombinací'])}</td>
            <Bunky r={d.soucet} />
          </tr>
        </tfoot>
      </table>
    </TabulkaObal>
  );
}

export default function Kombinace() {
  const stav = usePrehledData((t, f) => getApi().prehledKombinace(t, f));
  return (
    <Blok
      nadpis="Kombinace segment × šablona × volající"
      blok="kombinace"
      popis="Návrhy období podle segmentu, dnešní šablony a varianty webu a toho, komu se návrh připíše (podle atribuce a výběru lidí nahoře). Odpověď může být i odmítnutí; zájem je jen doložený po návrhu."
    >
      <NacitanyObsah stav={stav} varovani={(o) => o.meta.varovani}>
        {(o) => {
          const d = o.data;
          if (d.radky.length === 0) return <PrehledPrazdne nadpis="V období žádný návrh." text="Zkuste delší období nebo jiný výběr lidí a segmentů." />;
          return (
            <>
              <p className="prehled-cil muted">{d.popis}</p>
              {!d.stavy_znamy && <p className="prehled-cil muted">Stav k tomuto okamžiku není známý (historie stavů začíná později): úpravy, prodeje a odmítnutí jsou „—“.</p>}
              <Tabulka d={d} />
              {d.vylouceno_testu > 0 && <p className="prehled-blok-popis">Vyřazeno testovacích kontaktů: {formatPocet(d.vylouceno_testu)}.</p>}
              <details className="prehled-rozbal">
                <summary>Co znamenají sloupce</summary>
                <dl className="prehled-definice-sloupcu">
                  {(Object.entries(d.sloupce) as [string, string][]).map(([k, v]) => (
                    <div key={k}>
                      <dt>{k.replace(/_/g, ' ')}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          );
        }}
      </NacitanyObsah>
    </Blok>
  );
}

export { nazevRadku };
