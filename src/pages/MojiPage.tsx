// Moji klienti — kontakty přihlášeného uživatele (RPC my_kontakty, všechny role).
// Super admin si může vybrat kohokoli a vidí jeho klienty (migrace 023, od 027 kohokoli;
// server to hlídá — ostatním cizí klienty nevydá).
// Fulltext filtr je čistě klientský; klik na řádek otevře sdílený detail kontaktu.
// Filtr „vše / chaty / architekti" (migrace 028) jde na server (my_kontakty p_segment),
// aby počet v pilulce zůstal ze serveru (docs/ARCHITEKTI.md 9.6).
// Albert 21. 10. 2026 (migrace 050, jen appka, server obojí posílá od začátku): u každého klienta i známka (A, B, C)
// a cena webu, pod ní menší cena hostingu. Čistá částka jako „7 000 Kč“, jiný text tak, jak ho kdo zapsal (dlouhý
// zkrácený, celý v nápovědě), zástupné „x“ nebo „-“ jako nezadáno. Na telefonu se tabulka posouvá do strany
// uvnitř rámečku (table-wrap), stránka sama ne.
// ⚠ Migrace 061 (Albert 2. 11. 2026: „make it a little bit more compact … or just fits into the screen without sliding
// anywhere“; řekl to k Označeným, tabulka tady měla 1 364 až 1 427 px v rámečku 1 180 px, takže poslední sloupec nebyl vidět
// na žádné šířce) NAHRAZUJE „tabulka se posouvá do strany uvnitř rámečku“ (výš): řádek klienta má dva řádky bez vodorovného
// posunu (table.kontakty.kompakt v styles.css, stejně jako Označené a Kontakty): nahoře hvězda, příznak, segment, jméno
// a telefon, pod tím stav, známka, cena, mlčení, čekání, změněno a poslední hovor s malým popiskem (data-label v CSS).
// Obsah buněk se nemění. Příznak „Údaje z internetu“ Volající nevidí ani tady (priznakProRoli, migrace 061).
// ⚠ Migrace 051 (Albert 22. 10. 2026: „there's n/a on the hosting and on the prices when we haven't arranged them yet“)
// NAHRAZUJE pomlčku u nezadané ceny: nedohodnutá cena (prázdná nebo zástupná, cenaNezadana) je „n/a“, viz CenaBunka.
// Migrace 056 (Albert 27. 10. 2026: „we should be able when we're in the my client section to have the same like filters
// as we have in the contacts. this only applies for the super admins … sort them … from the newest to the oldest updated
// client“): super admin má nad klienty vybraného člověka stejné filtry jako Kontakty (stav s počty, známka, čekání
// s koši, hledání na serveru i v IČO) a řazení podle poslední změny (sloupec Změněno); server je bere jako list_kontakty
// (my_kontakty s p_status, p_rating, p_search, p_cekani, p_kos, p_razeni). Ostatním se nic nemění: jen klientské hledání
// v načtených řádcích a výchozí pořadí, appka jim nové parametry neposílá. ⚠ NAHRAZUJE pro super admina „Fulltext filtr
// je čistě klientský“ (výš).
// Migrace 057 (Albert 28. 10. 2026): Změněno ukazuje posledni_zmena (i změny od automatizace; proti serveru bez 057
// updated_at), nový sloupec s datem a časem posledního hovoru (všem; Volajícímu „Můj poslední hovor“, jen jeho hovory)
// a super admin řadí i podle posledního hovoru (hovory všech lidí).
// ⚠ Migrace 060 (Albert 1. 11. 2026: „Callers get ALL filters in Moji klienti too … but only over their own clients“)
// NAHRAZUJE „filtry a řazení jen super admin“ (27. 10. 2026) i „Volající: jen klientské hledání v načtených řádcích“: sdílený
// řádek filtrů (SeznamFiltry, jako Kontakty a Označené) má každý; server je bere jen nad klienty vybraného člověka (Volající
// jen svými, jen jeho označení k zavolání). Počty u stavů dál jen super admin. Nový sloupec Mlčí a hvězda u jména.
// Migrace 062 (Albert 2. 11. 2026: „I would like to have this also in my clients section … even if the client isn't marked
// yet and you call them again, you should have like a I called them button“): v 1. řádku za telefonem „Zavolal/a jsem“
// (DovolaniTlacitko, okno DovolaniOkno se šesti výsledky), na telefonu jen ikona; jen u klienta, kterému ho přihlášený smí
// zapsat (dovolatSmi: ne ve frontě volání, u Nekontaktovat, Nerelevantní, Odmítnuto ani u nabídnuté slevy bez označení).
// Řádek se tím nikam neposouvá do strany (360 až 1920 px, e2e O61a a O62). Po zápisu se seznam načte znovu.
// ⚠ Přehled vedení úkol 11 (Albert 17. 11. 2026, rozložení filtrů) NAHRAZUJE výběr člověka nad segmentem a řádek filtrů
// s čekáním uprostřed a koši pod ním: panel FiltrPanel (1. řada člověk · segment · hledání, 2. řada filtry s čekáním
// a řazením vpravo, pod ní koše, 3. řada čipy a „Zrušit vše“; na telefonu okno „Filtry (n)“). Čekání a koš jsou ve stavu
// filtrů; „Zrušit vše“ je zruší, výběr člověka nechá (rozsah stránky jako segment; rozhodnutí koordinátora 18. 11. 2026:
// „a super admin viewing Petra's clients must stay on Petra's clients“, ⚠ NAHRAZUJE „vrátí i výběr člověka na Já“ z b34677f).
// Hledání má jedno sdílené zpoždění (useZpozdeneHledani).
// ⚠ Přehled vedení úkol 10 (Albert 17. 11. 2026, D7: „even with the clients … view their entire team … everyone together …
// individual people“) NAHRAZUJE výběr jednoho člověka (PersonPicker „Čí klienty zobrazit“): výběr lidí LidePicker (Já, Můj tým,
// Všichni, tým každého super admina, kdokoli zaškrtnutý), jen super admin. Já = my_kontakty jako dřív (svoji), jinak
// p_user_ids (migrace 074: klienti kohokoli z vybraných, každý jednou; Všichni = klienti všech lidí jmenovitě, protože
// my_kontakty bez člověka znamená „svoji“); server bez 074 s jedním vybraným = p_user_id jako dřív, s víc lidmi hláška
// BEZ_074_LIDE. Volajícímu beze změny.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApi, type Kontakt, type MojiFiltry } from '../api';
import { audio } from '../audio';
import { useSession } from '../auth';
import DovolaniTlacitko from '../components/DovolaniTlacitko';
import FiltrPanel, { useZpozdeneHledani } from '../components/FiltrPanel';
import { HvezdaPrepinac } from '../components/Hvezda';
import KontaktDrawer from '../components/KontaktDrawer';
import LidePicker, { usePeople } from '../components/LidePicker';
import { VYBER_JA, clovekZ, lideDotaz, sLidmi, shrnutiVyberu, type LideDotaz, type Vyber } from '../lide';
import { PRAZDNE_FILTRY, filtrZapnuty, filtryBezStavu, filtryNaServer, type StavFiltru } from '../filtry';
import { isAdminRole, isSuperAdmin } from '../roles';
import {
  ALL_KOSE,
  ALL_STATUSES,
  ErrorBox,
  FlagBadge,
  MlceniBunka,
  RazeniSelect,
  SegmentBadge,
  Skryto,
  Spinner,
  StatusBadge,
  CENA_NA,
  cenaText,
  errMsg,
  formatCekani,
  formatDateTime,
  hovorNadpis,
  hovorNapoveda,
  jenZaklad,
  kontaktJmeno,
  priznakProRoli,
  zmenenoKdy,
} from '../ui';
import { SearchIcon } from '../icons';
import { WebNaMiruOdznak } from '../components/WebNaMiru';
import PredaniZnacka from '../components/PredaniZnacka';

/**
 * Kolik řádků se načte najednou. ⚠ ZVEDNUTO z 500 (Albert 2026-09-24): Mikuláš má
 * 653 klientů a 153 nejstarších (odmítnutých) se na stránku vůbec nedostalo — a protože
 * hledání je jen v načtených řádcích, nešly ani najít. Když by jich někdo měl víc,
 * stránka to řekne (viz „zobrazeno X z Y") a zbytek najde v Kontaktech.
 */
const MOJI_LIMIT = 2000;

/**
 * Cena webu a pod ní menší cena hostingu (Albert 21. 10. 2026). Nedohodnutá cena (migrace 051, Albert 22. 10. 2026) je
 * „n/a“: web bez ceny = šedé „n/a“, hosting bez ceny pod cenou webu = „hosting n/a“, bez obou jen JEDNO šedé „n/a“
 * (ne dvakrát), web bez ceny a hosting s cenou = „n/a“ a pod ním „hosting 1 000 Kč“.
 */
function CenaBunka({ web, hosting }: { web: string | null; hosting: string | null }) {
  const w = cenaText(web);
  const h = cenaText(hosting);
  if (!w && !h) {
    return (
      <span className="muted cena-na" title="Cena webu ani hostingu zatím není dohodnutá">
        {CENA_NA}
      </span>
    );
  }
  return (
    <>
      {w ? (
        <span className="cena-web" title={w.cele}>
          {w.text}
        </span>
      ) : (
        <span className="muted cena-na" title="Cena webu zatím není dohodnutá">
          {CENA_NA}
        </span>
      )}
      {h ? (
        <span className="cena-hosting muted" title={`hosting ${h.cele}`}>
          hosting {h.text}
        </span>
      ) : (
        <span className="cena-hosting muted cena-na" title="Cena hostingu zatím není dohodnutá">
          hosting {CENA_NA}
        </span>
      )}
    </>
  );
}

export default function MojiPage() {
  const session = useSession();
  const people = usePeople();
  // Migrace 056: počty u stavů (součty) jen super admin; ⚠ od 060 filtry a řazení každý (NAHRAZUJE „jen super admin“)
  const isSuper = isSuperAdmin(session.role);
  // čí klienty (úkol 10): výběr lidí super admina, výchozí Já (svoji)
  const [lideVyber, setLideVyber] = useState<Vyber>(VYBER_JA);
  const lide = useMemo(() => people.map(clovekZ), [people]);
  const [rows, setRows] = useState<Kontakt[]>([]);
  // ⚠ Počet se bere z `total` od serveru, ne z `rows.length` (Albert 2026-09-12:
  // „each of them are showing something different").
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Kontakt | null>(null);
  // Filtry (migrace 056 a 060) — sdílený řádek jako Kontakty (stav, známka, hvězda, označení, mlčení, řazení, hledání)
  // a navíc čekání s koši; hledání jde na server se zpožděním
  const [stav, setStav] = useState<StavFiltru>(PRAZDNE_FILTRY);
  const segment = stav.segment;
  const search = stav.hledat;
  const razeni = stav.razeni;
  // čekání a koš ve stavu filtrů (úkol 11: „Zrušit vše“ je zruší)
  const cekani = stav.cekani;
  const kos = stav.kos;
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [kosCounts, setKosCounts] = useState<Record<string, number>>({});
  const [tick, setTick] = useState(0);
  // Číslo posledního požadavku: odpověď staršího (pomalého) požadavku se zahodí, jinak by po
  // rychlém přepnutí filtru nebo člověka zůstaly v seznamu cizí řádky (revize 28. 9.).
  const posledni = useRef(0);

  // co jde serveru: Já = jako dřív (bez člověka), Všichni = klienti všech lidí jmenovitě, jinak vybraní (p_user_ids)
  const dotaz: LideDotaz = useMemo(() => {
    const d = isSuper ? lideDotaz(lideVyber, lide, session.user_id) : ({ druh: 'ja' } as const);
    return d.druh === 'vsichni' ? { druh: 'lide', ids: lide.map((c) => c.id).sort((a, b) => a - b) } : d;
  }, [isSuper, lideVyber, lide, session.user_id]);
  const dotazKlic = JSON.stringify(dotaz);
  const vybraniLide = dotaz.druh === 'lide' ? dotaz.ids : null;
  const cizi = dotaz.druh !== 'ja';
  const kohoJmeno = cizi ? shrnutiVyberu(lideVyber, lide, session.user_id) : '';
  /** my_kontakty s výběrem lidí (p_user_ids); server bez 074 s jedním vybraným = jako dřív s p_user_id (sLidmi). */
  const klienti = (limit: number, f: MojiFiltry) =>
    sLidmi(
      dotaz,
      () => getApi().myKontakty(session.token, limit, 0, null, segment || null, { ...f, user_ids: vybraniLide }),
      (id) => getApi().myKontakty(session.token, limit, 0, id, segment || null, { ...f, user_ids: null })
    );

  // hledání na serveru, 300 ms po posledním písmenu (jako Kontakty; ⚠ od 060 i pro Volajícího; od úkolu 11 sdílené zpoždění)
  const hledani = useZpozdeneHledani(search);

  // co jde serveru: jen zapnuté filtry (server bez 056 a 060 nic nového nedostane, dokud je nikdo nezapne)
  const filtry: MojiFiltry = useMemo(
    () => ({
      ...filtryNaServer(stav),
      search: hledani || null,
      cekani: cekani || null,
      kos: cekani ? kos || null : null,
      razeni: razeni || null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stav.statusy, stav.znamky, stav.jenHvezda, stav.jenOdpovedel, stav.kategorie, stav.mlciMin, stav.mlciMax, hledani, cekani, kos, razeni]
  );
  const filtrZapnutyNyni = filtrZapnuty({ ...stav, hledat: hledani }) || !!cekani;

  const load = useCallback(async () => {
    const muj = ++posledni.current;
    setLoading(true);
    setError('');
    try {
      const r = await klienti(MOJI_LIMIT, filtry);
      if (muj !== posledni.current) return; // mezitím se změnil filtr nebo člověk
      setRows(r.rows);
      setTotal(r.total ?? r.rows.length);
    } catch (e) {
      if (muj !== posledni.current) return;
      setError(errMsg(e));
      audio.play('error');
    } finally {
      if (muj === posledni.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.token, dotazKlic, segment, filtry]);

  useEffect(() => {
    void load();
  }, [load, tick]);

  // počty u stavů pro vybraného člověka a segment (jako Kontakty; jen super admin, migrace 056)
  // ⚠ 13. 11. 2026 (Albert: „when I selected Vera, it showed that there were two, but when I clicked on the filter, it didn't
  // show a single listing“): počet bere všechny zapnuté filtry kromě stavu (hledání, čekání a koš, známka, hvězda, označení,
  // mlčení), jako Kontakty. NAHRAZUJE počty jen podle člověka a segmentu.
  const bezStavu = useMemo(
    () => filtryBezStavu(stav),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stav.znamky, stav.jenHvezda, stav.jenOdpovedel, stav.kategorie, stav.mlciMin, stav.mlciMax]
  );
  useEffect(() => {
    if (!isSuper) {
      setStatusCounts({});
      return;
    }
    let alive = true;
    setStatusCounts({});
    (async () => {
      try {
        const pocty = await Promise.all(
          ALL_STATUSES.map(async (s) => {
            const r = await klienti(1, {
              ...bezStavu,
              status: s,
              search: hledani || null,
              cekani: cekani || null,
              kos: cekani ? kos || null : null,
            });
            return [s, r.total ?? 0] as const;
          })
        );
        if (alive) setStatusCounts(Object.fromEntries(pocty));
      } catch {
        // počty jsou kosmetika (server bez 056 filtr nezná)
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.token, isSuper, dotazKlic, segment, tick, bezStavu, hledani, cekani, kos]);

  // počty v koších, když je filtr čekání zapnutý (jen super admin)
  useEffect(() => {
    if (!isSuper || !cekani) {
      setKosCounts({});
      return;
    }
    let alive = true;
    (async () => {
      try {
        // ⚠ 13. 11. 2026: počet v koši se zapnutými filtry (stav, hledání …), NAHRAZUJE jen člověka a segment
        const pocty = await Promise.all(
          ALL_KOSE.map(async (k) => {
            const r = await klienti(1, {
              ...filtryNaServer(stav),
              search: hledani || null,
              cekani,
              kos: k,
            });
            return [k, r.total ?? 0] as const;
          })
        );
        if (alive) setKosCounts(Object.fromEntries(pocty));
      } catch {
        // kosmetika
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.token, isSuper, dotazKlic, segment, cekani, tick, bezStavu, stav.statusy, hledani]);

  // ⚠ od 060 řádky filtruje server každému (NAHRAZUJE klientské hledání Volajícího v načtených řádcích)
  const filtered = rows;

  const onSaved = (updated: Kontakt) => {
    setSelected(updated);
    setRows((rs) => rs.map((r) => (r.id === updated.id ? updated : r)));
    // úprava může kontakt posunout v řazení nebo ho vyřadit z filtru (056, od 060 i u Volajícího), načíst znovu
    setTick((t) => t + 1);
  };
  // migrace 060: zápis hovoru s označeným klientem v přehledu: detail zavřít (stav i poznámku změnil server), načíst znovu;
  // od migrace 062 i „Zavolal/a jsem“ v řádku a v detailu klienta bez označení
  const [info, setInfo] = useState('');
  const onDovolano = (veta: string) => {
    setSelected(null);
    setInfo(veta);
    setTick((t) => t + 1);
  };
  // hvězda v řádku: jen ten řádek
  const onHvezda = (k: Kontakt) => {
    setRows((rs) => rs.map((r) => (r.id === k.id ? k : r)));
    setSelected((s) => (s && s.id === k.id ? k : s));
  };

  const soucet = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  // křížek čipu „Klienti: …“ (úkol 11): zpět na vlastní klienty („Zrušit vše“ výběr člověka nechá)
  const zpetNaMe = () => {
    setLideVyber(VYBER_JA);
    setSelected(null);
  };
  const poradiText =
    razeni === 'zmena_nejnovejsi'
      ? 'naposledy změnění nahoře'
      : razeni === 'zmena_nejstarsi'
        ? 'nejdéle nezměnění nahoře'
        : razeni === 'hovor_nejnovejsi'
          ? 'naposledy volaní nahoře'
          : razeni === 'hovor_nejstarsi'
            ? 'nejdéle nevolaní nahoře'
            : razeni === 'mlceni'
              ? 'nejdéle bez odpovědi nahoře'
              : razeni === 'hvezda'
                ? 's hvězdou nahoře'
                : 'nejdůležitější nahoře';

  return (
    <div>
      <p className="eyebrow">Péče o klienty</p>
      <h1 className="page-title">
        {cizi ? `Klienti — ${kohoJmeno}` : 'Moji klienti'}
        {total > 0 && <span className="count-pill">{total}</span>}
      </h1>

      <FiltrPanel
        filtry={stav}
        onFiltry={(f) => {
          if (f.segment !== stav.segment) setSelected(null);
          setStav(f);
        }}
        // řada 1: čí klienty, jen super admin (výběr lidí, úkol 10)
        lide={
          isSuper ? (
            <LidePicker
              value={lideVyber}
              onChange={(v) => {
                setLideVyber(v);
                setSelected(null);
              }}
              lide={lide}
              ja={session.user_id}
              popisek="Čí klienty zobrazit"
              vychozi={VYBER_JA}
            />
          ) : null
        }
        lideCip={cizi ? { text: `Klienti: ${kohoJmeno || 'vybraný člověk'}`, zrus: zpetNaMe } : null}
        hledat={{ aria: 'Hledat v klientech', placeholder: 'Hledat jméno, studio, telefon, web, e-mail, město, IČO, poznámku…' }}
        razeni={<RazeniSelect value={razeni} onChange={(r) => setStav({ ...stav, razeni: r })} jenMojeHovory={!isSuper} />}
        pocty={isSuper ? { stavy: statusCounts, soucet, kose: kosCounts } : undefined}
        cekani
        koseClassName="moji-kose"
        vysledky={loading ? null : total}
        className="moji-filtry"
      />

      <ErrorBox>{error}</ErrorBox>
      {/* migrace 062: věta po zápisu hovoru v živé oblasti (čtečka ji přečte, jako Označené) */}
      <div role="status">{info && <div className="info-box dovolani-info">{info}</div>}</div>
      {!loading && total > rows.length && (
        <p className="muted" style={{ margin: '0 0 10px' }}>
          Zobrazeno {rows.length} z {total} ({poradiText}). Zbytek ukáže přesnější filtr nebo hledání.
        </p>
      )}

      {loading ? (
        <Spinner label="Načítám klienty…" />
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="big-emoji"><SearchIcon size={56} /></div>
          <h2>{rows.length === 0 && !filtrZapnutyNyni ? 'Zatím žádní klienti' : 'Nic nenalezeno'}</h2>
          <p className="muted">
            {rows.length === 0 && !filtrZapnutyNyni
              ? cizi
                ? vybraniLide && vybraniLide.length > 1
                  ? 'Vybraní lidé zatím nikomu nevolali.'
                  : 'Tenhle člověk zatím nikomu nevolal.'
                : 'Jakmile někomu zavoláš, objeví se tady.'
              : 'Zkus změnit filtry nebo hledaný výraz.'}
          </p>
        </div>
      ) : (
        // migrace 061: kompaktní řádky jako Označené (role v TSX, protože display se v CSS mění; hlavička jen pro čtečky)
        <div className="table-wrap kompakt-wrap">
          <table className="kontakty kompakt" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader">Jméno</th>
                <th role="columnheader">Telefon</th>
                <th role="columnheader">Akce</th>
                <th role="columnheader">Status</th>
                <th role="columnheader">Známka</th>
                <th role="columnheader">Cena</th>
                <th role="columnheader" title="Kolik pracovních dní klient mlčí od naší poslední zprávy; naše poslední zpráva a kdy klient napsal naposledy">Mlčí</th>
                {cekani ? <th role="columnheader">Čeká</th> : null}
                <th role="columnheader">Změněno</th>
                <th role="columnheader" title={hovorNapoveda(!isSuper)}>{hovorNadpis(!isSuper)}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {filtered.map((r) => (
                <tr
                  role="row"
                  key={r.id}
                  className={selected?.id === r.id ? 'selected' : ''}
                  onClick={() => setSelected(r)}
                >
                  {/* 1. řádek: jméno a telefon (obyčejný text, klepnutí na řádek tak vždy otevře detail) */}
                  <td role="cell" className="row-name kompakt-hlavni">
                    {/* migrace 061: příznak „Údaje z internetu“ jen super adminovi */}
                    <HvezdaPrepinac kontakt={r} onZmena={onHvezda} /> <FlagBadge kontakt={priznakProRoli(r, isSuper)} compact />{' '}
                    <SegmentBadge kontakt={r} compact /> <button type="button" className="kompakt-jmeno">{kontaktJmeno(r)}</button>{' '}
                    {/* migrace 106: předaný klient s „původně X“ (super admin vidí, čí byl, než Volající přišel o přístup) */}
                    <PredaniZnacka kontakt={r} compact />
                  </td>
                  <td role="cell" className="kompakt-hlavni tel-cell">{r.phone || '—'}</td>
                  {/* migrace 062: „Zavolal/a jsem“ v 1. řádku (jinak prázdná buňka, CSS ji schová); klik detail neotevře */}
                  <td role="cell" className="kompakt-hlavni radek-akce">
                    <DovolaniTlacitko kontakt={r} onDovolano={onDovolano} jenIkonaNaTelefonu />
                  </td>
                  {/* 2. řádek: údaje s malým popiskem (data-label), zalomí se podle šířky */}
                  <td role="cell">
                    <StatusBadge status={r.status} kontaktId={r.id} />
                    <WebNaMiruOdznak kontaktId={r.id} compact />
                  </td>
                  <td role="cell" className="znamka-cell" data-label="známka">
                    {jenZaklad(r) ? <Skryto /> : r.rating ? <span className="badge rating">{r.rating}</span> : <span className="muted">—</span>}
                  </td>
                  <td role="cell" className="cena-cell" data-label="cena">{jenZaklad(r) ? <Skryto /> : <CenaBunka web={r.cena_web} hosting={r.cena_hosting} />}</td>
                  <td role="cell" className="mlci-cell">
                    <MlceniBunka kontakt={r} />
                  </td>
                  {cekani ? (
                    <td role="cell" style={{ whiteSpace: 'nowrap' }} className="ceka-cell" data-label="čeká">
                      {formatCekani(r.cekani_since)}
                    </td>
                  ) : null}
                  <td role="cell" style={{ whiteSpace: 'nowrap' }} className="muted zmeneno-cell" data-label="změněno">
                    {formatDateTime(zmenenoKdy(r))}
                  </td>
                  <td role="cell" style={{ whiteSpace: 'nowrap' }} className="muted hovor-cell" data-label={hovorNadpis(!isSuper).toLowerCase()}>
                    {formatDateTime(r.posledni_hovor ?? null)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <KontaktDrawer
          kontakt={selected}
          onClose={() => setSelected(null)}
          onSaved={onSaved}
          readOnly={!isAdminRole(session.role)}
          onDovolano={onDovolano}
        />
      )}
    </div>
  );
}
