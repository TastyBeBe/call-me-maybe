// Soukromá poznámka člověka ke klientovi (migrace 092, Albert 30. 11. 2026, Pavlova žádost: „there should be a separate note
// which the caller can write just for himself … But the automation shouldn't bother with their note … So once they call once
// again, they have the notes for these clients.“ a „this extra note should be both for the callers and for the super admins …
// once anyone writes a note, including the super admins, any super admin can read this note“).
//
// Jedna poznámka na člověka a klienta, kterou autor dál upravuje. Vidí ji autor a super admin s plným přístupem ke klientovi;
// Volající cizí poznámku nevidí nikdy. Automatizace ji nečte (server: poznamky_lidi_cti a poznamky_lidi_uloz, tabulka bez práv
// pro service_role; db/migration_092_poznamky_lidi.sql). Co kdo dostane, rozhoduje server, appka jen ukáže odpověď.
// Kde je: plný detail klienta (KontaktDrawer; zúžený detail cizího kontaktu Volajícího ji nemá, 045) a karta hovoru (CallPage).
// Super admin pod ní vidí „Poznámky ostatních“ (jméno, čas, text, jen ke čtení).
//
// Uložení: tlačítko Uložit (prázdný text = „Smazat poznámku“) a, aby se poznámka neztratila, i samo, když člověk z pole odejde
// nebo když se detail či karta zavře; samo jen neprázdný změněný text, smazat jde jen tlačítkem. Karta hovoru navíc před zápisem
// výsledku a před vrácením karty počká na uložení (ulozHned), dokud kartu drží její zámek.

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getApi, type PoznamkyLidi } from '../api';
import { BEZ_092_POZNAMKY } from '../api/supabase';
import { audio } from '../audio';
import { useSession } from '../auth';
import { LockIcon } from '../icons';
import { isSuperAdmin } from '../roles';
import { ErrorBox, errMsg, formatDateTime } from '../ui';

/** Strop textu, stejný jako na serveru (char_length 4 000, migrace 092). */
export const POZNAMKA_LIDI_MAX = 4000;
export const POZNAMKA_LIDI_NADPIS = 'Moje poznámka (vidí ji i super admini)';
export const POZNAMKA_LIDI_OSTATNI = 'Poznámky ostatních';
export const POZNAMKA_LIDI_NAPOVEDA = 'Vidíš ji jen ty a super admini. Automatizace ji nečte, takže pokyny pro ni sem nepiš.';
export const POZNAMKA_LIDI_PLACEHOLDER = 'Co si chceš pamatovat na příští hovor? Třeba „volat po 17. hodině, rozhoduje manželka“.';
export const POZNAMKA_LIDI_NEULOZENO = 'Neuloženo: uloží se tlačítkem Uložit, nebo samo, až z pole odejdeš.';
export const POZNAMKA_LIDI_SMAZAT = 'Prázdná poznámka se smaže až tlačítkem Smazat poznámku.';
/** Kryštof (bez plného přístupu, 089) u klienta mimo svůj rozsah: server poznámky ostatních nepošle (ostatni null). */
export const POZNAMKA_LIDI_CIZI_ROZSAH = 'Poznámky ostatních u tohohle klienta vidí super admin, který ho smí upravovat.';

/** Text, jak ho uloží server: bez mezer a prázdných řádků na krajích (regexp ^\s+|\s+$ v poznamky_lidi_uloz). */
export function poznamkaNormalizuj(text: string | null | undefined): string {
  return (text ?? '').replace(/^\s+|\s+$/g, '');
}
/** Liší se rozepsaný text od uloženého (po oříznutí)? */
export function poznamkaZmenena(draft: string, ulozeno: string | null | undefined): boolean {
  return poznamkaNormalizuj(draft) !== (ulozeno ?? '');
}
/** Uložit samo (odchod z pole, zavření detailu, další karta)? Jen neprázdný změněný text: smazání chce tlačítko. */
export function poznamkaUlozitSama(draft: string, ulozeno: string | null | undefined): boolean {
  return poznamkaZmenena(draft, ulozeno) && poznamkaNormalizuj(draft) !== '';
}
/** Řádek pod polem: ukládám, neuloženo, smazat tlačítkem, uloženo <čas>, nebo nic. */
export function poznamkaStavText(o: { uklada: boolean; draft: string; ulozeno: string; upravenoAt: string | null }): string {
  if (o.uklada) return 'Ukládám…';
  if (poznamkaZmenena(o.draft, o.ulozeno)) return poznamkaNormalizuj(o.draft) === '' ? POZNAMKA_LIDI_SMAZAT : POZNAMKA_LIDI_NEULOZENO;
  if (o.ulozeno && o.upravenoAt) return `uloženo ${formatDateTime(o.upravenoAt)}`;
  return '';
}

export interface SoukromaPoznamkaHandle {
  /**
   * Uloží rozepsaný neprázdný změněný text hned a počká na každé rozběhnuté uložení (karta hovoru před zápisem výsledku
   * a před vrácením karty). Vrátí chybu, nebo null.
   */
  ulozHned(): Promise<string | null>;
}

const SoukromaPoznamka = forwardRef<SoukromaPoznamkaHandle, { kontaktId: number; naKarte?: boolean }>(function SoukromaPoznamka(
  { kontaktId, naKarte = false },
  ref
) {
  const session = useSession();
  const token = session.token;
  const [data, setData] = useState<PoznamkyLidi | null>(null);
  const [stav, setStav] = useState<'nacitam' | 'ok' | 'bez092' | 'chyba'>('nacitam');
  const [chybaNacteni, setChybaNacteni] = useState('');
  const [draft, setDraftState] = useState('');
  const [uklada, setUklada] = useState(0);
  const [chyba, setChyba] = useState('');
  const zije = useRef(true);
  const draftRef = useRef('');
  const ulozenoRef = useRef('');
  const fronta = useRef<Promise<unknown>>(Promise.resolve());
  const setDraft = (t: string) => {
    draftRef.current = t;
    setDraftState(t);
  };

  const nacti = useCallback(async () => {
    setStav('nacitam');
    setChybaNacteni('');
    try {
      const r = await getApi().poznamkyLidi(token, kontaktId);
      if (!zije.current) return;
      ulozenoRef.current = r.moje?.text ?? '';
      draftRef.current = r.moje?.text ?? '';
      setDraftState(r.moje?.text ?? '');
      setData(r);
      setStav('ok');
    } catch (e) {
      if (!zije.current) return;
      const m = errMsg(e);
      setStav(m === BEZ_092_POZNAMKY ? 'bez092' : 'chyba');
      setChybaNacteni(m);
    }
  }, [token, kontaktId]);

  useEffect(() => {
    zije.current = true;
    void nacti();
  }, [nacti]);

  const provedUlozeni = useCallback(
    async (text: string): Promise<string | null> => {
      if (zije.current) setUklada((n) => n + 1);
      try {
        const r = await getApi().poznamkyLidiUloz(token, kontaktId, text);
        ulozenoRef.current = r.moje?.text ?? '';
        if (zije.current) {
          setData(r);
          // co člověk mezitím dopsal, se nepřepíše; jinak pole ukáže uložený (oříznutý) text
          if (draftRef.current === text) {
            draftRef.current = r.moje?.text ?? '';
            setDraftState(r.moje?.text ?? '');
          }
          setChyba('');
        }
        return null;
      } catch (e) {
        const m = errMsg(e);
        if (zije.current) setChyba(m);
        return m;
      } finally {
        if (zije.current) setUklada((n) => n - 1);
      }
    },
    [token, kontaktId]
  );

  /** Uložení za sebou (odchod z pole a hned klik na Uložit se nepotkají); stejný text jako uložený se neposílá. */
  const ulozText = useCallback(
    (text: string): Promise<string | null> => {
      const p = fronta.current.then(() => (poznamkaNormalizuj(text) === ulozenoRef.current ? null : provedUlozeni(text)));
      fronta.current = p.then(
        () => undefined,
        () => undefined
      );
      return p;
    },
    [provedUlozeni]
  );

  useImperativeHandle(
    ref,
    () => ({
      async ulozHned() {
        const t = draftRef.current;
        if (poznamkaUlozitSama(t, ulozenoRef.current)) return ulozText(t);
        await fronta.current;
        return null;
      },
    }),
    [ulozText]
  );

  // zavření detailu nebo další karta: rozepsaný neprázdný text se uloží sám (smazání jen tlačítkem)
  const ulozTextRef = useRef(ulozText);
  ulozTextRef.current = ulozText;
  useEffect(
    () => () => {
      zije.current = false;
      const t = draftRef.current;
      if (poznamkaUlozitSama(t, ulozenoRef.current)) void ulozTextRef.current(t);
    },
    []
  );

  const jaSuper = isSuperAdmin(session.role);
  const idPole = `poznamka-lidi-${naKarte ? 'karta' : 'detail'}-${kontaktId}`;
  const trida = `poznamka-lidi${naKarte ? ' na-karte' : ''}`;

  if (stav === 'nacitam') {
    return (
      <div className={trida} data-poznamka-lidi="nacitam">
        <PoznamkaLidiNadpis idPole={idPole} />
        <p className="muted poznamka-lidi-stav">Načítám poznámku…</p>
      </div>
    );
  }
  if (stav === 'bez092') {
    return (
      <div className={trida} data-poznamka-lidi="bez092">
        <p className="muted poznamka-lidi-stav">{chybaNacteni}</p>
      </div>
    );
  }
  if (stav === 'chyba' || !data) {
    return (
      <div className={trida} data-poznamka-lidi="chyba">
        <PoznamkaLidiNadpis idPole={idPole} />
        <ErrorBox>{chybaNacteni || 'Poznámku se nepodařilo načíst.'}</ErrorBox>
        <button className="pill-btn sm" onClick={() => void nacti()}>
          Zkusit znovu
        </button>
      </div>
    );
  }
  return (
    <PoznamkaLidiPohled
      data={data}
      draft={draft}
      ulozeno={ulozenoRef.current}
      uklada={uklada > 0}
      chyba={chyba}
      naKarte={naKarte}
      jaSuper={jaSuper}
      idPole={idPole}
      onDraft={(t) => {
        setDraft(t);
        if (chyba) setChyba('');
      }}
      onBlur={() => {
        if (poznamkaUlozitSama(draftRef.current, ulozenoRef.current)) void ulozText(draftRef.current);
      }}
      onUlozit={() =>
        void ulozText(draftRef.current).then((ch) => {
          audio.play(ch ? 'error' : 'success');
        })
      }
    />
  );
});

/** Nadpis sekce (štítek pole): stejný v detailu i na kartě hovoru. */
export function PoznamkaLidiNadpis({ idPole }: { idPole: string }) {
  return (
    <div className="drawer-section-title poznamka-lidi-nadpis">
      <LockIcon size={14} /> <label htmlFor={idPole}>{POZNAMKA_LIDI_NADPIS}</label>
    </div>
  );
}

/**
 * Vykreslení načtené poznámky (bez stavu a volání serveru, ať jde změřit přes react-dom/server): pole s Uložit a řádkem stavu,
 * vlastní poznámka jen ke čtení (smi_psat false), poznámky ostatních (jen co server poslal, tedy super admin s plným přístupem)
 * a u super admina bez plného přístupu ke klientovi věta, proč ostatní nevidí (jen v detailu).
 */
export function PoznamkaLidiPohled(p: {
  data: PoznamkyLidi;
  draft: string;
  ulozeno: string;
  uklada: boolean;
  chyba: string;
  naKarte: boolean;
  jaSuper: boolean;
  idPole: string;
  onDraft?: (text: string) => void;
  onBlur?: () => void;
  onUlozit?: () => void;
}) {
  const { data, draft, ulozeno, uklada, naKarte } = p;
  const zmenena = poznamkaZmenena(draft, ulozeno);
  const mazani = zmenena && poznamkaNormalizuj(draft) === '';
  const stavText = poznamkaStavText({ uklada, draft, ulozeno, upravenoAt: data.moje?.upraveno_at ?? null });
  const max = data.max || POZNAMKA_LIDI_MAX;
  const ostatni = data.ostatni ?? [];
  // Volající u kontaktu, kde psát nesmí a poznámku nemá (server mu nic neposlal): nic, detail i karta jinak beze změny
  if (!data.smi_psat && !data.moje && ostatni.length === 0) return null;
  return (
    <div className={`poznamka-lidi${naKarte ? ' na-karte' : ''}`} data-poznamka-lidi="ok">
      <PoznamkaLidiNadpis idPole={p.idPole} />
      {data.smi_psat ? (
        <>
          <textarea
            id={p.idPole}
            className="poznamka-lidi-pole"
            rows={naKarte ? 3 : 4}
            maxLength={max}
            value={draft}
            placeholder={POZNAMKA_LIDI_PLACEHOLDER}
            onChange={(e) => p.onDraft?.(e.target.value)}
            onBlur={() => p.onBlur?.()}
          />
          <div className="poznamka-lidi-radek">
            <button
              type="button"
              className={`pill-btn sm${mazani ? ' warn' : ' go'} poznamka-lidi-ulozit`}
              disabled={!zmenena || uklada}
              onClick={() => p.onUlozit?.()}
            >
              {uklada ? 'Ukládám…' : mazani ? 'Smazat poznámku' : 'Uložit'}
            </button>
            <span className="poznamka-stav-prostor muted" data-size={POZNAMKA_LIDI_NEULOZENO}>
              <span className="poznamka-lidi-stav" aria-live="polite">{stavText}</span>
            </span>
          </div>
          <ErrorBox>{p.chyba}</ErrorBox>
          <p className="muted poznamka-lidi-napoveda">{POZNAMKA_LIDI_NAPOVEDA}</p>
        </>
      ) : (
        data.moje && (
          <>
            <div className="drawer-note-ro poznamka-lidi-ro">{data.moje.text}</div>
            <p className="muted poznamka-lidi-stav">uloženo {formatDateTime(data.moje.upraveno_at)}</p>
          </>
        )
      )}
      {ostatni.length > 0 && (
        <div className="poznamka-lidi-ostatni" data-poznamky-ostatnich={ostatni.length}>
          <div className="poznamka-lidi-ostatni-nadpis">{POZNAMKA_LIDI_OSTATNI}</div>
          {ostatni.map((o) => (
            <div key={o.autor_id} className="poznamka-lidi-cizi" data-autor-id={o.autor_id}>
              <div className="poznamka-lidi-cizi-hlava">
                <strong>{o.autor}</strong> · {formatDateTime(o.upraveno_at)}
              </div>
              <div className="poznamka-lidi-cizi-text">{o.text}</div>
            </div>
          ))}
        </div>
      )}
      {p.jaSuper && data.ostatni === null && !naKarte && <p className="muted poznamka-lidi-rozsah">{POZNAMKA_LIDI_CIZI_ROZSAH}</p>}
    </div>
  );
}

export default SoukromaPoznamka;
