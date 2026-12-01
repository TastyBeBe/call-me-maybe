// KANÁLY PO NÁVRHU (migrace 096, Albert 30. 11. 2026: „… so we have the exact number of how many people answered with email and how
// many people we had to call, and how many people refused us via email and how many people refused us via call. And how many people
// approved us via email, and how many people approved us via call?“). Tabulka pod grafem „Co se stalo po návrhu“ v záložce
// Komunikace a ztráty: sloupce Odpověděli, Odmítli a Přijali, řádky E-mailem, Telefonem, Kanál nezjištěn a v patičce Celkem (čtyři
// sloupce se vejdou i na telefon), každé číslo s řádky (proklik ze serveru); pod ní pravidla ze serveru (co se počítá a jak se určí
// kanál). Bez migrace 096 server kanaly nepošle a tabulka se nevykreslí. Žádná nová stránka ani položka menu; data jen
// z prehled_trychtyr (super admin).
// ⚠ Od migrace 102 (Albert 1. 12. 2026 ~22:10: odmítnutí s neznámým kanálem se počítá jako odmítnutí telefonem) nemá Odmítli buňku
// Kanál nezjištěn (server ji nepošle): v řádku Kanál nezjištěn pomlčka jako u Odpověděli, jen s jiným vysvětlením. Řádek zůstává kvůli
// Přijali. NAHRAZUJE číslo Odmítli, kanál nezjištěn (096).

import type { BunkaKanalu, KanalPoNavrhu, KanalyPoNavrhu, PrehledProklik, RadekKanalu } from '../../api';
import { Blok, CisloTlacitko, TabulkaObal } from '../../components/prehled/Tabulka';
import { formatPocet } from '../../prehled';

export const SLOUPCE_KANALU: { kanal: KanalPoNavrhu; nazev: string }[] = [
  { kanal: 'email', nazev: 'E-mailem' },
  { kanal: 'telefon', nazev: 'Telefonem' },
  { kanal: 'nezjisteno', nazev: 'Kanál nezjištěn' },
];

/** Název čísla pro tlačítko řádků a nadpis prokliku („Odmítli telefonem“, „Odpověděli celkem“). */
export function nazevBunky(r: Pick<RadekKanalu, 'nazev'>, kanal: KanalPoNavrhu | null): string {
  if (kanal === null) return `${r.nazev} celkem`;
  return kanal === 'nezjisteno' ? `${r.nazev}, kanál nezjištěn` : `${r.nazev} ${kanal === 'email' ? 'e-mailem' : 'telefonem'}`;
}

function Cislo({ n, proklik, nazev, onProklik }: {
  n: number | null;
  proklik: PrehledProklik | null;
  nazev: string;
  onProklik: (p: PrehledProklik, nazev: string, odkud: HTMLElement | null) => void;
}) {
  return (
    <CisloTlacitko text={formatPocet(n)} nazev={nazev} onClick={proklik && n ? (el) => onProklik(proklik, nazev, el) : null} />
  );
}

export default function TabulkaKanalu({ kanaly, onProklik }: {
  kanaly: KanalyPoNavrhu;
  onProklik: (p: PrehledProklik, nazev: string, odkud: HTMLElement | null) => void;
}) {
  const bunka = (r: RadekKanalu, kanal: KanalPoNavrhu): BunkaKanalu | null => r.kanaly.find((b) => b.kanal === kanal) ?? null;
  // sloupce = Odpověděli, Odmítli, Přijali; řádky = kanál a v patičce Celkem (čtyři sloupce se vejdou i na telefon 390 px)
  return (
    <Blok nadpis="Odpovědi po návrhu: e-mailem, nebo telefonem" blok="kanaly" popis={kanaly.popis}>
      <TabulkaObal popisek="Odpovědi, odmítnutí a přijetí po návrhu podle kanálu">
        <table className="prehled-tabulka" data-tabulka="kanaly">
          <thead>
            <tr>
              <th scope="col">Kanál</th>
              {kanaly.radky.map((r) => (
                <th key={r.klic} scope="col" className="cislo-sloupec" data-krok={r.klic} data-kvalita={r.kvalita}>{r.nazev}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SLOUPCE_KANALU.map((s) => (
              <tr key={s.kanal} data-radek={s.kanal}>
                <th scope="row">{s.nazev}</th>
                {kanaly.radky.map((r) => {
                  const b = bunka(r, s.kanal);
                  return (
                    <td key={r.klic} className="cislo-sloupec" data-krok={r.klic}>
                      {b ? <Cislo n={b.n} proklik={b.proklik} nazev={nazevBunky(r, s.kanal)} onProklik={onProklik} />
                        : r.klic === 'odmitl' ? <span className="prehled-cislo" title="Odmítnutí bez e-mailu se počítá jako telefonem">—</span>
                        : <span className="prehled-cislo" title="Odpověď má kanál vždy">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr data-radek="celkem">
              <th scope="row">Celkem</th>
              {kanaly.radky.map((r) => (
                <td key={r.klic} className="cislo-sloupec" data-krok={r.klic}>
                  <Cislo n={r.n} proklik={r.proklik} nazev={nazevBunky(r, null)} onProklik={onProklik} />
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </TabulkaObal>
      <ul className="prehled-kanaly-pravidla">
        {kanaly.radky.map((r) => (
          <li key={r.klic} data-pravidlo={r.klic}>
            <strong>{r.nazev}:</strong> {r.pravidlo}
            {r.kvalita !== 'dostupne' && r.duvod ? <span className="prehled-bunka-pozn">{r.duvod}</span> : null}
          </li>
        ))}
      </ul>
    </Blok>
  );
}
