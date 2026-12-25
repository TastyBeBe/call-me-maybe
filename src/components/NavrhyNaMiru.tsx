/**
 * Weby na míru pro klienty A a s hvězdou (migrace 119, Albert 24. 12. 2026: „they should be able to select which“): výběr typů ve
 * formuláři „Mají zájem“ a v detailu klienta, zápis typů po hovoru a řádek s objednávkou v detailu. Pravidla a texty jsou
 * v src/navrhyNaMiru.ts; objednávku zakládá, mění a ruší server.
 */
import { useEffect, useRef, useState } from 'react';
import { getApi, type Kontakt, type ObjednavkaWebu, type WebyNaMiruNabidka, type WebyNaMiruStav } from '../api';
import { audio } from '../audio';
import { useSession } from '../auth';
import { CheckIcon } from '../icons';
import {
  TYPU_NEJVYS, UKAZKA, VYBERTE_ZA_ME, VYPNUTO, WEBY_NA_MIRU, hvezdaObjedna, objednavkaText, pocitadlo, prepniTyp, vetaPoUlozeni,
  type KlientProHvezdu, type PocetNavrhu,
} from '../navrhyNaMiru';
import { ErrorBox, errMsg, kontaktJmeno } from '../ui';
import { obnovOdznaky } from './WebNaMiru';

/**
 * Nabídka ze serveru: VYPNUTO, dokud neodpoví, i s vypnutým přepínačem a bez migrace 119. Změna `klic` se zeptá znovu; když to
 * nevyjde (výpadek sítě), platí poslední známá odpověď, ať se rozdělaný formulář nepřepne na starý.
 */
export function useNabidkaWebu(klic?: boolean): WebyNaMiruNabidka {
  const session = useSession();
  const [nabidka, setNabidka] = useState<WebyNaMiruNabidka>(VYPNUTO);
  useEffect(() => {
    let zivy = true;
    getApi().webyNaMiruTypy(session.token)
      .then((n) => { if (zivy) setNabidka(n); })
      .catch(() => undefined);
    return () => { zivy = false; };
  }, [session.token, klic]);
  return nabidka;
}

/**
 * Typy po uloženém hovoru (objednávku založil server spolu s ním). Vrátí větu se jménem klienta, když se typy neuložily nebo klient
 * dostane něco jiného, než formulář ukázal; chyba uložený hovor nevrací a typy jdou nastavit v detailu klienta.
 */
export async function ulozTypyWebu(token: string, kontakt: Kontakt, typy: number[], ceka: PocetNavrhu): Promise<string> {
  let veta: string;
  try {
    veta = vetaPoUlozeni(await getApi().nastavTypyWebu(token, kontakt.id, typy), ceka);
    obnovOdznaky(token);   // objednávka klienta označila Web na míru
  } catch (e) {
    veta = ceka === 4
      ? `zájem je uložený, ale weby na míru se nepodařilo ověřit (${errMsg(e)}). Jejich stav uvidíš v detailu klienta v Moji klienti.`
      : `zájem je uložený, ale typy webu se nepodařilo uložit (${errMsg(e)}). Nastavíš je v detailu klienta v Moji klienti.`;
    audio.play('error');
  }
  return veta && `${kontaktJmeno(kontakt)}: ${veta}`;
}

/** Čtyři typy webu s větou a ukázkou: `ctyri` (hvězda) = rozhodnuté, jinak jdou zaškrtnout nejvýš dva; žádný = „Vyberte za mě“. */
export function TypyWebu({ nabidka, ctyri = false, typy = [], onZmena, disabled = false }: {
  nabidka: WebyNaMiruNabidka;
  ctyri?: boolean;
  typy?: number[];
  onZmena?: (typy: number[]) => void;
  disabled?: boolean;
}) {
  const nejvys = nabidka.typy_max ?? TYPU_NEJVYS;
  const veta = ctyri ? nabidka.veta_hvezda : nabidka.veta_a;
  return (
    <div className="weby-na-miru" role="group" aria-label={WEBY_NA_MIRU} data-weby-na-miru={ctyri ? 4 : 2}>
      <p className="weby-nadpis">
        <strong>{WEBY_NA_MIRU}</strong>
        {!ctyri && <span className="muted" aria-live="polite">{pocitadlo(typy.length, nejvys)}</span>}
      </p>
      {veta && <p>{veta}</p>}
      {!ctyri && (
        <div className="weby-typ">
          <label>
            <input type="checkbox" checked={typy.length === 0} disabled={disabled} onChange={() => onZmena?.([])} />
            <strong>{VYBERTE_ZA_ME}</strong>
          </label>
        </div>
      )}
      {nabidka.typy.map((t) => {
        const popis = <span><strong>{t.nazev}</strong><span className="muted">{t.veta}</span></span>;
        const vybrany = typy.includes(t.cislo);
        return (
          <div className="weby-typ" key={t.cislo}>
            {ctyri ? (
              <div className="weby-dany"><CheckIcon size={18} />{popis}</div>
            ) : (
              <label>
                <input type="checkbox" checked={vybrany} disabled={disabled || (!vybrany && typy.length >= nejvys)}
                       onChange={() => onZmena?.(prepniTyp(typy, t.cislo, nejvys))} />
                {popis}
              </label>
            )}
            {t.ukazka_url && (
              <a href={t.ukazka_url} target="_blank" rel="noreferrer" aria-label={`${UKAZKA}: ${t.nazev}`}>{UKAZKA}</a>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Okno „Zavolal/a jsem“, pod hvězdou: věta z formuláře „Mají zájem“, když právě dávaná hvězda klientovi čtyři weby objedná nebo dva na
 * čtyři zvýší (stavba stojí asi 15 hodin, ať to volající ví dřív, než hovor zapíše). `dava` = hvězda je zaškrtnutá teď a nic jiného
 * v okně objednávku nezruší. Klient, který weby nedostane, vypnutý přepínač i nenačtený stav = nic.
 */
export function VetaPodHvezdou({ kontakt, dava, oznacen }: { kontakt: KlientProHvezdu; dava: boolean; oznacen: boolean }) {
  const session = useSession();
  const nabidka = useNabidkaWebu();
  const [stav, setStav] = useState<WebyNaMiruStav | null>(null);
  useEffect(() => {
    if (!nabidka.zapnuto) return;
    let zivy = true;
    getApi().webyNaMiruStav(session.token, kontakt.id)
      .then((r) => { if (zivy) setStav(r); })
      .catch(() => undefined);
    return () => { zivy = false; };
  }, [session.token, kontakt.id, nabidka.zapnuto]);
  const veta = dava && stav?.viditelne && hvezdaObjedna(kontakt, stav.objednavka ?? null, oznacen, nabidka.plati_od) ? nabidka.veta_hvezda : '';
  const odstavec = useRef<HTMLParagraphElement>(null);
  const videna = useRef(false);
  useEffect(() => {
    // tělo okna se posouvá: věta pod hvězdou u spodního okraje by zůstala schovaná; podruhé už okno neposkočí
    if (!veta || videna.current) return;
    videna.current = true;
    odstavec.current?.scrollIntoView({ block: 'nearest' });
  }, [veta]);
  return veta ? <p ref={odstavec} className="dovolani-weby">{veta}</p> : null;
}

/**
 * Řádek v hlavičce detailu: kolik webů má klient objednaných, jejich stav a typy; dokud stavba nezačala, jdou typy změnit. Bez
 * objednávky a s vypnutým přepínačem nic. `verze` = načíst znovu (změnil se Web na míru), `onZmena` = objednávka vznikla, posunula
 * se nebo skončila (server s ní mění i označení Web na míru, které detail ukazuje níž).
 */
export function ObjednavkaRadek({ kontakt, verze, onZmena }: { kontakt: Kontakt; verze: number; onZmena: () => void }) {
  const session = useSession();
  const nabidka = useNabidkaWebu();
  const [o, setO] = useState<ObjednavkaWebu | null>(null);
  const [vyber, setVyber] = useState<number[] | null>(null);   // rozepsaný výběr typů, null = zavřený
  const [obnova, setObnova] = useState(0);
  const [busy, setBusy] = useState(false);
  const [chyba, setChyba] = useState('');                       // uložení typů
  const [chybaStavu, setChybaStavu] = useState('');              // načtení stavu
  const minule = useRef<string | null>(null);
  useEffect(() => {
    if (!nabidka.zapnuto) return;
    let zivy = true;
    getApi().webyNaMiruStav(session.token, kontakt.id)
      .then((r) => {
        if (!zivy) return;
        const nova = (r.viditelne && r.objednavka) || null;
        const klic = nova ? `${nova.stav} ${nova.pocet}` : '';
        setO(nova);
        setChybaStavu('');
        if (!nova?.typy_smi_zmenit) setVyber(null);
        if (minule.current !== null && minule.current !== klic) onZmena();
        minule.current = klic;
      })
      .catch((e) => { if (zivy) setChybaStavu(errMsg(e)); });
    return () => { zivy = false; };
    // stav, známka, hvězda a e-mail objednávku na serveru mění
  }, [session.token, kontakt.id, nabidka.zapnuto, kontakt.status, kontakt.rating, kontakt.hvezda_at, kontakt.email, verze, obnova]);
  if (!nabidka.zapnuto || (!o && !chyba && !chybaStavu)) return null;

  const uloz = async () => {
    if (!vyber) return;
    setBusy(true);
    setChyba('');
    try {
      const r = await getApi().nastavTypyWebu(session.token, kontakt.id, vyber);
      if (r.ulozeno) setVyber(null);
      else setChyba(r.proc ?? 'Typy webu se neuložily.');
      audio.play(r.ulozeno ? 'success' : 'error');
      setObnova((n) => n + 1);
    } catch (e) {
      setChyba(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="objednavka-webu">
      {o && (
        <p className="meta-line" data-objednavka-webu={o.stav}>
          {WEBY_NA_MIRU}: {objednavkaText(o, nabidka)}
          {o.start_url && <> · <a href={o.start_url} target="_blank" rel="noreferrer">otevřít návrhy</a></>}
          {o.typy_smi_zmenit && !vyber && (
            <> <button type="button" className="pill-btn sm" onClick={() => { setChyba(''); setVyber(o.typy); }}>Změnit typy</button></>
          )}
        </p>
      )}
      {o && vyber && (
        <>
          <TypyWebu nabidka={nabidka} typy={vyber} onZmena={setVyber} disabled={busy} />
          <div className="objednavka-tlacitka">
            <button type="button" className="pill-btn sm go" disabled={busy} onClick={() => void uloz()}>
              {busy ? 'Ukládám…' : 'Uložit typy'}
            </button>
            <button type="button" className="pill-btn sm" disabled={busy} onClick={() => setVyber(null)}>Zpět</button>
          </div>
        </>
      )}
      <ErrorBox>{chyba || chybaStavu}</ErrorBox>
    </div>
  );
}
