import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getApi, type Kontakt, type Rating, type Segment, type VysledekHovoru, type ZavolatJinde } from '../api';
import { audio } from '../audio';
import { useSession } from '../auth';
import { jeObor, loadCallSegment, rodinaOf, saveCallSegment, segmentOf, ulozenaNika, vychoziNikaRelace, vychoziNikaVyrizena } from '../segment';
import { jeChybaZastaraleNiky, klicNikKVolani, nactiNiky, nikaInfo, nikaVolatelna, registrNacten, STAV_NIKY_POPISEK, useNiky, viditelneNiky } from '../obory';
import { nactiJenSWebem, prazdnaFrontaSFiltrem, ulozJenSWebem } from '../filtrWebu';
import JejichWeb from '../components/JejichWeb';
import {
  ConfirmModal,
  ErrorBox,
  flagHint,
  FLAG_LABELS,
  PhoneLinks,
  segmentAkuzativ,
  segmentMnozne,
  segmentNazev,
  SegmentSwitch,
  Spinner,
  StatusBadge,
  cenaProServer,
  errMsg,
  formatKdyVeta,
  formatRelativne,
  jenZaklad,
  kontaktJmeno,
  obratArchitekta,
  priznakVidi,
  useOkno,
} from '../ui';
import { isSuperAdmin } from '../roles';
import ZavolatModal, { PREPLANOVAT_NEJDRIV_MIN } from '../components/ZavolatModal';
import PrehledPanel from '../components/PrehledPanel';
import { WebNaMiruOdznak, WebNaMiruPrepinac, ulozWebNaMiru } from '../components/WebNaMiru';
import { TypyWebu, ulozTypyWebu, useNabidkaWebu } from '../components/NavrhyNaMiru';
import { CENU_URCUJI_LIDE, ZNAMKY, ZNAMKY_S_WEBY, cenuUrcujiLide, objednavkaNevznikne, pocetNavrhu } from '../navrhyNaMiru';
import SoukromaPoznamka, { type SoukromaPoznamkaHandle } from '../components/SoukromaPoznamka';
import type { WnmVolba } from '../superKlient';
import DuvodOdmitnuti, { DUVOD_NEULOZEN, PRAZDNA_VOLBA, chceDuvod, duvodChybi, fazeOdmitnuti, ulozDuvod, type VolbaDuvodu } from '../components/DuvodOdmitnuti';
import { nastavKartu } from '../pracovniCas';
import {
  AlarmIcon,
  BriefcaseIcon,
  CheckIcon,
  CompassIcon,
  FlagIcon,
  HvezdaIcon,
  PartyIcon,
  PhoneOffIcon,
  StarIcon,
  ThumbsDownIcon,
} from '../icons';

// migrace 050 (Albert 21. 10. 2026): i nerelevantní (potvrzení s důvodem), přeplánovat (výběr času) a vzít naplánovaný
// hovor, když je na obrazovce rozdělaná karta
type Modal = null | 'odmitnout' | 'prepnout' | 'nerelevantni' | 'preplanovat' | 'zavolat';

/** Rychlé důvody pro Nerelevantní (Albert 21. 10. 2026: „for example, elderly people“). */
export const DUVODY_NERELEVANTNI = ['starší člověk', 'není majitel', 'objekt neexistuje / nepronajímá'];

/** Migrace 092: soukromá poznámka na kartě se neuložila, výsledek ani vrácení karty se proto nezapsaly (karta zůstává). */
export const POZNAMKA_NEULOZENA = 'Soukromá poznámka se neuložila, karta proto zůstává (nic dalšího se nezapsalo):';

/**
 * Potvrzení „Nerelevantní“ (migrace 050): důvod je povinný (server bez něj výsledek odmítne; super admin pak vidí, proč
 * se kontakt do konverze nezapočítal). Rychlé důvody jedním klepnutím, vlastní text, předvyplněná poznámka z karty.
 */
function NerelevantniModal({
  vychozi,
  busy,
  onPotvrdit,
  onZpet,
}: {
  vychozi: string;
  busy: boolean;
  onPotvrdit: (duvod: string) => Promise<string | null>;
  onZpet: () => void;
}) {
  const [vybrane, setVybrane] = useState<string[]>([]);
  const [text, setText] = useState(vychozi);
  const [chyba, setChyba] = useState('');
  // klávesnice: fokus na první důvod, Escape zavře, Tab zůstává v okně (po recenzi 21. 10. 2026)
  const okno = useRef<HTMLDivElement>(null);
  useOkno(okno, onZpet, busy);
  const duvod = [...DUVODY_NERELEVANTNI.filter((d) => vybrane.includes(d)), text.trim()].filter(Boolean).join(' · ');
  const potvrdit = async () => {
    if (!duvod) return;
    setChyba('');
    setChyba((await onPotvrdit(duvod)) ?? '');
  };
  return (
    <div className="scrim" onClick={() => !busy && onZpet()}>
      <div ref={okno} className="modal card nerelevantni-modal" role="dialog" aria-modal="true" aria-labelledby="nerelevantni-titulek"
        onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title" id="nerelevantni-titulek">Kontakt není relevantní?</h3>
        <div className="modal-body">
          <p style={{ marginTop: 0 }}>
            Kontakt se označí jako <b>nerelevantní</b>: už mu nikdo nezavolá a automatizace mu nic nenapíše. Do statistik
            se <b>nepočítá jako odmítnutí</b>, konverze tím neklesne.
          </p>
          <p className="nerelevantni-otazka">Proč? (povinné)</p>
          <div className="zavolat-volby" role="group" aria-label="Rychlý důvod">
            {DUVODY_NERELEVANTNI.map((d, i) => {
              const ano = vybrane.includes(d);
              return (
                <button
                  key={d}
                  data-autofocus={i === 0 ? true : undefined}
                  type="button"
                  className={`pill-btn sm zavolat-volba${ano ? ' active' : ''}`}
                  aria-pressed={ano}
                  disabled={busy}
                  onClick={() => setVybrane((xs) => (ano ? xs.filter((x) => x !== d) : [...xs, d]))}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
            <label htmlFor="nerelevantni-text">Jiný důvod nebo podrobnosti</label>
            <textarea
              id="nerelevantni-text"
              rows={2}
              value={text}
              disabled={busy}
              placeholder="Třeba: chalupu prodává, web nechce."
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          {!duvod && <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>Vyber nebo napiš důvod.</p>}
          <ErrorBox>{chyba}</ErrorBox>
        </div>
        <div className="modal-actions">
          <button type="button" className="pill-btn" onClick={onZpet} disabled={busy}>
            Zpět
          </button>
          <button type="button" className="pill-btn dark" onClick={() => void potvrdit()} disabled={busy || !duvod}>
            {busy ? 'Ukládám…' : 'Ano, nerelevantní'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Hláška, když se čistou kartu nepodaří vrátit do fronty (docs/ARCHITEKTI.md 9.2). */
const NEVRACENO = 'Kontakt se nepodařilo vrátit do fronty. Zámek sám vyprší do 2 hodin.';

/**
 * Zástupné ceny rodiny obor, jen když registr niku nenese (R12, Albert 8. 11. 2026: jako architekti web 7 000 Kč, hosting
 * 1 000 Kč ročně, funkce navíc podle domluvy). Platí text z registru (obor_niky.*_vzor); NAHRAZUJE výchozí 6.6 „NULL →
 * cena podle domluvy“.
 */
const CENA_OBORU = { web: '7 000 Kč', hosting: '1 000 Kč ročně', funkce: 'podle domluvy' } as const;

export default function CallPage() {
  const session = useSession();
  // Koho voláš (migrace 028): ve stavu kvůli vykreslení, v refu kvůli loadNext. Segment
  // NESMÍ do závislostí loadNext: efekt níž by pak při každém kliku na přepínač vzal
  // novou kartu a starou nechal zamčenou 2 h (kontrola 75).
  // Od migrace 064 (obory): nika jen ze seznamu nik, které smí teď volat (registr app_obor_niky); uložená nika, než se
  // registr načte, počká (efekt níž), jinak chata (RC-14).
  // Albert 9. 11. 2026: první otevření volání v relaci prohlížeče začne u elektrikářů, když je přihlášený smí volat.
  const [segment, setSegment] = useState<Segment>(() => {
    vychoziNikaRelace(klicNikKVolani(), registrNacten());
    return loadCallSegment(klicNikKVolani());
  });
  const segmentRef = useRef<Segment>(segment);
  // While the registry loads, keep the latest tap and request the first card only once.
  const waitingForRegistry = useRef(false);
  const selectedDuringLoad = useRef<Segment | null>(null);
  // Filtr „Jen kontakty s webem“ (migrace 110, Albert 7. 12. 2026: „By default, this filter should be turned on, for all the
  // cottages, architects, and all the trades“): výchozí zapnutý, volba každého přihlášeného v localStorage (src/filtrWebu.ts).
  // Jako segment ve stavu kvůli vykreslení a v refu kvůli loadNext; do závislostí loadNext nesmí (kontrola 75).
  const [jenSWebem, setJenSWebem] = useState<boolean>(() => nactiJenSWebem(session.user_id));
  const jenSWebemRef = useRef<boolean>(jenSWebem);
  // Počítadlo požadavků: odpověď, která dorazí po přepnutí, se zahodí a její zámek vrátí.
  const reqId = useRef(0);
  const doneId = useRef(0);
  const shownId = useRef<number | null>(null);
  const staleIds = useRef<number[]>([]);
  const [kontakt, setKontakt] = useState<Kontakt | null>(null);
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Modal>(null);

  // formulář "Mají zájem"
  const [showZajem, setShowZajem] = useState(false);
  const [cenaWeb, setCenaWeb] = useState('');
  const [cenaHosting, setCenaHosting] = useState('');
  const [email, setEmail] = useState('');
  const [rating, setRating] = useState<Rating | ''>('');
  // migrace 060 (Albert 1. 11. 2026: „callers star at the first call“): hvězda „velký zájem“ se dá až po uloženém zájmu
  // (nastav_hvezdu za resolve_call; nejde-li, hovor je uložený a appka to řekne)
  const [hvezda, setHvezda] = useState(false);
  // migrace 112 (Albert 10. 12. 2026: „When they hit … they are interested. They should be able to select option for a simplistic
  // template, which means this Siemens template“): uloží se až po uloženém zájmu (jako hvězda). ⚠ 12. 12. 2026: zaškrtávátko jen
  // u segmentů ze seznamu jednoducha_segmenty (RPC jednoducha_sablona_segmenty; topeni, elektro, autoservis, od migrace 114 chata a od migrace 115 stavby). Seznam se čte
  // jednou za přihlášení; chyba nebo server bez 112 = prázdný seznam a zaškrtávátko se neukáže (NAHRAZUJE „chaty a obory“).
  const [jednoducha, setJednoducha] = useState(false);
  const [jednoduchaSeg, setJednoduchaSeg] = useState<string[]>([]);
  useEffect(() => {
    let zivy = true;
    getApi()
      .jednoduchaSegmenty(session.token)
      .then((s) => {
        if (zivy) setJednoduchaSeg(s);
      })
      .catch(() => {
        if (zivy) setJednoduchaSeg([]);
      });
    return () => {
      zivy = false;
    };
  }, [session.token]);
  const [note, setNote] = useState('');
  // Přehled vedení úkol 12 (Albert 17. 11. 2026, D8): proč klient s návrhem (vrácený do fronty) odmítl; studená karta se neptá
  const [volbaDuvodu, setVolbaDuvodu] = useState<VolbaDuvodu>(PRAZDNA_VOLBA);
  // Kliknul na číslo (tel:). Karta je pak rozdělaná: přepnutí segmentu ji tiše nevrátí
  // a „Přepnout hned“ nabídne zapsat Nedovoláno (audit APP-3).
  const [vytoceno, setVytoceno] = useState(false);
  // Web na míru (oprava 28. 11. 2026, nález 1d): volba z karty se podrží a pošle až po zapsaném výsledku hovoru (spec 8.14)
  const [wnm, setWnm] = useState<WnmVolba | null>(null);
  // migrace 119 (Albert 24. 12. 2026): klient A dostane dva weby na míru, klient s hvězdou čtyři. `weby` = kolik jich formulář slibuje
  // (0 = nabídka vypnutá, B a C bez hvězdy, nebo klient, kterému objednávka nevznikne); `typyWebu` = zaškrtnuté typy, prázdné
  // „Vyberte za mě“. `oznacen` = klienta už někdo označil Web na míru.
  const nabidkaWebu = useNabidkaWebu(showZajem);   // znovu při otevření formuláře: karta může být otevřená hodiny
  const [typyWebu, setTypyWebu] = useState<number[]>([]);
  const [oznacen, setOznacen] = useState(false);
  const webyMozne = !!kontakt && nabidkaWebu.zapnuto && !objednavkaNevznikne(kontakt, oznacen);
  const weby = webyMozne ? pocetNavrhu(rating, hvezda, kontakt) : 0;
  // Migrace 092 (Albert 30. 11. 2026: „So once they call once again, they have the notes for these clients.“): soukromá poznámka
  // na kartě. Rozepsaná se uloží dřív, než výsledek hovoru nebo vrácení kartu uvolní (Volající u cizí karty smí psát jen se
  // zámkem); když se neuloží, karta zůstane a chyba se ukáže (poznámka se neztratí potichu).
  const poznamkaRef = useRef<SoukromaPoznamkaHandle>(null);
  const ulozitPoznamku = async (): Promise<string | null> => {
    const chyba = (await poznamkaRef.current?.ulozHned()) ?? null;
    return chyba ? `${POZNAMKA_NEULOZENA} ${chyba}` : null;
  };

  // Migrace 050 (Albert 21. 10. 2026): `zavolatId` = „Zavolat teď“ u naplánovaného hovoru (z kalendáře, z upozornění):
  // karta přijde přes zavolat_vzit místo next_contact a projde stejnou kontrolou pozdních odpovědí (reqId). Zvolený
  // segment se NEMĚNÍ (po recenzi 21. 10. 2026, ⚠ NAHRAZUJE „segment jde za kartou“): karta z jiného segmentu má žlutou
  // cedulku „Po tomhle hovoru dostaneš …“ jako rozdělaná karta po přepnutí. Závislosti zůstávají [session.token,
  // session.user_id] (kontrola 75, npm test blok K).
  const loadNext = useCallback(async (hlaska = '', zavolatId: number | null = null) => {
    const my = ++reqId.current;
    const seg = segmentRef.current;
    const sWebem = jenSWebemRef.current;
    /** Vrátí do fronty karty, které přišly pozdě (po přepnutí). Tu zobrazenou nikdy. */
    const vratitZahozene = (ids: number[]) => {
      for (const id of ids) {
        if (id === shownId.current) continue;
        void getApi()
          .returnContact(session.token, id)
          .catch(() => {
            // zámek sám vyprší do 2 hodin
          });
      }
    };
    setLoading(true);
    setError('');
    setWarning('');
    setEmpty(false);
    setShowZajem(false);
    setModal(null);
    setCenaWeb('');
    setCenaHosting('');
    setRating('');
    setJednoducha(false);
    setHvezda(false);
    setNote('');
    setVytoceno(false);
    setWnm(null);
    setTypyWebu([]);
    setOznacen(false);
    let next: Kontakt | null = null;
    try {
      if (zavolatId === null && jeObor(seg) && !nikaVolatelna(seg)) {
        // Od migrace 064: nika, kterou přihlášený teď volat nesmí (super admin na nice ve zkoušce nebo pozastavené),
        // má frontu prázdnou bez volání serveru (next_contact by odmítl „Obor … zatím není spuštěný.“)
        next = null;
      } else if (zavolatId !== null) {
        try {
          next = await getApi().zavolatVzit(session.token, zavolatId);
        } catch (e) {
          if (my !== reqId.current) return;
          // hovor už je vyřízený, klient není ve frontě nebo ho volá kolega: hláška a další karta jako obvykle
          hlaska = [hlaska, `Naplánovaný hovor teď nejde otevřít: ${errMsg(e)}`].filter(Boolean).join(' ');
          next = await getApi().nextContact(session.token, seg, sWebem);
        }
      } else {
        next = await getApi().nextContact(session.token, seg, sWebem);
      }
      if (my !== reqId.current) {
        // Mezitím se přepnulo (nebo načetlo znovu): odpověď zahodit a zámek vrátit. Když
        // novější požadavek ještě běží, počká se na něj: ve stejném segmentu by mohl dostat
        // TENTÝŽ kontakt a vrácení by mu ho odemklo pod rukama.
        if (next) {
          if (doneId.current === reqId.current) vratitZahozene([next.id]);
          else staleIds.current.push(next.id);
        }
        return;
      }
      shownId.current = next ? next.id : null;
      if (!next) {
        setKontakt(null);
        setEmpty(true);
        if (hlaska) setWarning(hlaska);
      } else {
        setKontakt(next);
        setEmail(next.email ?? '');
        const cizi =
          next.lock_by !== null && next.lock_by !== session.user_id
            ? 'Pozor: kontakt měl zámek od jiného volajícího (starší než 2 h) — teď je zamčený pro tebe.'
            : '';
        setWarning([hlaska, cizi].filter(Boolean).join(' '));
      }
    } catch (e) {
      if (my !== reqId.current) return;
      shownId.current = null;
      setKontakt(null);
      if (jeObor(seg) && jeChybaZastaraleNiky(errMsg(e))) {
        // Recenze B9: nika mezitím pozastavená (nebo jen pro vybrané), záložka měla starý registr. Registr znovu a místo
        // chyby prázdná fronta niky s hláškou serveru a tlačítkem „Volat chaty“.
        void nactiNiky(session.token, true);
        setEmpty(true);
        setWarning([hlaska, errMsg(e)].filter(Boolean).join(' '));
        return;
      }
      setError(errMsg(e));
      if (hlaska) setWarning(hlaska);
      audio.play('error');
    } finally {
      if (my === reqId.current) {
        doneId.current = my;
        setLoading(false);
        const zahozene = staleIds.current;
        staleIds.current = [];
        vratitZahozene(zahozene);
      }
    }
  }, [session.token, session.user_id]);

  // `/call?zavolat=<id>` (migrace 050): naplánovaný hovor z kalendáře nebo z upozornění. Parametr se z adresy hned
  // odebere (reload ani Zpět hovor znovu nevezmou). Bez parametru první karta jako dřív.
  const [params, setParams] = useSearchParams();
  const zavolatParam = params.get('zavolat');
  const zavolatId = zavolatParam !== null && /^\d+$/.test(zavolatParam) ? Number(zavolatParam) : null;
  const nactenoPro = useRef<typeof loadNext | null>(null);
  const [cekaHovor, setCekaHovor] = useState<number | null>(null);

  useEffect(() => {
    if (zavolatParam !== null) {
      setParams(
        (p) => {
          const n = new URLSearchParams(p);
          n.delete('zavolat');
          return n;
        },
        { replace: true }
      );
    }
    if (nactenoPro.current !== loadNext) {
      nactenoPro.current = loadNext;
      if ((ulozenaNika() && !jeObor(segmentRef.current)) || !vychoziNikaVyrizena()) {
        const prvni = loadNext;
        waitingForRegistry.current = true;
        selectedDuringLoad.current = null;
        void nactiNiky(session.token, true).then(() => {
          if (nactenoPro.current !== prvni) return;
          waitingForRegistry.current = false;
          const available = klicNikKVolani();
          vychoziNikaRelace(available, true);
          const s = selectedDuringLoad.current ?? loadCallSegment(available);
          segmentRef.current = s;
          setSegment(s);
          void prvni('', zavolatId);
        });
        return;
      }
      waitingForRegistry.current = false;
      // Recenze B9 (8. 11. 2026): příchod na volání načte registr nik znovu (nika mohla být mezitím zapnutá nebo
      // pozastavená); karta chat a architektů na něj nečeká
      void nactiNiky(session.token, true);
      void loadNext('', zavolatId);
      return;
    }
    if (zavolatId !== null) vzitHovor(zavolatId);
    // vzitHovor čte aktuální kartu z tohohle vykreslení; efekt běží jen při novém parametru
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadNext, zavolatId]);

  // Karta je rozdělaná, když je otevřený formulář zájmu, je napsaná poznámka nebo volající
  // klikl na číslo (9.2, audit APP-3). Vytočenou kartu server do 30 minut vrátit pustí,
  // takže tichému vrácení (a kolegovi, který by tomu člověku hned volal znovu) brání appka.
  const rozdelano = showZajem || note.trim() !== '' || vytoceno;

  /** Vrátit tuhle kartu do fronty a vzít další z aktuálního segmentu. */
  const prepnoutHned = async () => {
    const id = kontakt?.id;
    setBusy(true);
    let hlaska = '';
    // migrace 092: rozepsaná soukromá poznámka napřed, dokud kartu drží zámek
    const chybaPoznamky = await ulozitPoznamku();
    if (chybaPoznamky) {
      setBusy(false);
      setError(chybaPoznamky);
      audio.play('error');
      return;
    }
    try {
      if (id !== undefined) {
        try {
          await getApi().returnContact(session.token, id);
        } catch {
          hlaska = NEVRACENO;
        }
      }
    } finally {
      setBusy(false);
    }
    await loadNext(hlaska);
  };

  const zvolitSegment = (s: Segment) => {
    if (busy || (s === segmentRef.current && !waitingForRegistry.current)) return;
    segmentRef.current = s;
    setSegment(s);
    saveCallSegment(s);
    if (waitingForRegistry.current) {
      selectedDuringLoad.current = s;
      return;
    }
    if (!kontakt || loading) {
      // bez karty (načítání, prázdná fronta, chyba): hned další v novém segmentu
      void loadNext();
      return;
    }
    if (segmentOf(kontakt) === s) return; // zpátky na segment karty: nic se neděje
    if (!rozdelano) void prepnoutHned(); // čistá karta: vrátit a vzít další
    // rozdělaná karta: platí od dalšího kontaktu (žlutá cedulka s „Přepnout hned")
  };

  /**
   * Filtr „Jen kontakty s webem“ (migrace 110): volba se uloží tomuhle člověku. Bez karty (načítání, prázdná fronta, chyba)
   * se hned načte další s novou volbou; karta na obrazovce zůstává a filtr platí od dalšího kontaktu.
   */
  const zmenitFiltrWebu = (zapnuto: boolean) => {
    if (busy || zapnuto === jenSWebemRef.current) return;
    jenSWebemRef.current = zapnuto;
    setJenSWebem(zapnuto);
    ulozJenSWebem(session.user_id, zapnuto);
    if (!waitingForRegistry.current && (!kontakt || loading)) void loadNext();
  };

  /**
   * Od migrace 064 (návrh 6.2, záměrná změna 0.2 bod 4): vlastní naplánované hovory, jejichž čas nastal, v jiném segmentu
   * (app_zavolat_jinde). next_contact je dává jen ve zvoleném segmentu (u niky z celé rodiny obor), takže řádek nad kartou
   * řekne, kde čekají, a přepne jedním klepnutím. Jen přidaná informace, fronta chat a architektů se nemění.
   */
  const [jinde, setJinde] = useState<ZavolatJinde[]>([]);
  const kartaId = kontakt?.id ?? null;
  // Dokud přihlášený žádnou niku nevidí (žádná zapnutá), se server neptá a stránka chat a architektů je přesně jako před
  // 064 (žádné volání navíc, žádný řádek); řádek pro všechny segmenty přibude se zapnutím první niky.
  const sObory = viditelneNiky(useNiky()).length > 0;
  useEffect(() => {
    let platne = true;
    if (!sObory) {
      setJinde([]);
      return;
    }
    getApi()
      .zavolatJinde(session.token, segment)
      .then((r) => {
        if (platne) setJinde(r.filter((x) => x.pocet > 0 && x.segment !== segment));
      })
      .catch(() => {
        if (platne) setJinde([]);
      });
    return () => {
      platne = false;
    };
  }, [session.token, segment, kartaId, empty, sObory]);

  // Přehled vedení úkol 12 (Albert 17. 11. 2026, D5: „It starts when a caller opens a client card …“): karta na obrazovce pro
  // neviditelný časovač práce (src/pracovniCas.ts pošle za každou kartu jednou signál karta); bez karty a po odchodu z volání null
  const kartaNaObrazovce = !loading && !empty && kontakt ? kontakt.id : null;
  useEffect(() => {
    nastavKartu(kartaNaObrazovce);
  }, [kartaNaObrazovce]);
  useEffect(() => () => nastavKartu(null), []);

  const hlavicka = (
    <>
      <section className="queue-filters" aria-label="Fronta volání">
        <span className="section-field-label">Komu volat</span>
        <SegmentSwitch value={segment} onChange={zvolitSegment} disabled={busy} />
        {/* Migrace 110 (Albert 7. 12. 2026): filtr pro všechny segmenty, výchozí zapnutý; odškrtnutý dá i kontakty bez webu */}
        <label className="checkbox-row filtr-webu">
          <input type="checkbox" checked={jenSWebem} disabled={busy} onChange={(e) => zmenitFiltrWebu(e.target.checked)} />
          Jen kontakty s webem
        </label>
      </section>
      {jinde.length > 0 && (
        <div className="zavolat-jinde" role="note">
          {jinde.map((j) => (
            <span key={j.segment} className="zavolat-jinde-polozka">
              <AlarmIcon size={16} /> Máš naplánovaný hovor: {segmentNazev(j.segment)} ({j.pocet}){' '}
              <button className="pill-btn sm" disabled={busy} onClick={() => zvolitSegment(j.segment)}>
                Přepnout
              </button>
            </span>
          ))}
        </div>
      )}
    </>
  );

  /**
   * Naplánovaný hovor, když je už karta na obrazovce (upozornění nebo kalendář ve stejné záložce). Tentýž hovor nic
   * nedělá; čistou kartu vrátí do fronty a vezme hovor; rozdělanou (poznámka, zájem, vytočené číslo) nejdřív potvrdí.
   */
  const vzitHovor = (id: number) => {
    if (kontakt && !loading && kontakt.zavolat?.id === id) return;
    if (kontakt && !loading && rozdelano) {
      setCekaHovor(id);
      setModal('zavolat');
      return;
    }
    void prepnoutNaHovor(id, !loading && kontakt ? kontakt.id : null);
  };

  const prepnoutNaHovor = async (id: number, vratit: number | null) => {
    setBusy(true);
    // migrace 092: rozepsaná soukromá poznámka napřed, dokud kartu drží zámek
    const chybaPoznamky = vratit !== null ? await ulozitPoznamku() : null;
    if (chybaPoznamky) {
      setBusy(false);
      setError(chybaPoznamky);
      audio.play('error');
      return;
    }
    try {
      if (vratit !== null) {
        try {
          await getApi().returnContact(session.token, vratit);
        } catch {
          // zámek sám vyprší do 2 hodin
        }
      }
    } finally {
      setBusy(false);
    }
    await loadNext('', id);
  };

  /**
   * Zápis výsledku hovoru. `extra` (migrace 050): poznámka z okna (nerelevantní, přeplánovat) a čas přeplánovaného hovoru.
   * `vOkne`: chyba se vrátí oknu (ukáže ji samo a zůstane otevřené), stránka ji neopakuje.
   */
  const resolve = async (
    outcome: VysledekHovoru,
    // úkol 12 (D8): `duvod` = proč klient s návrhem odmítl (jen u odmitnuto; uloží se až po výsledku)
    extra: { note?: string; kdy?: string; duvod?: VolbaDuvodu } = {},
    vOkne = false
  ): Promise<string | null> => {
    if (!kontakt) return null;
    setBusy(true);
    if (!vOkne) setError('');
    try {
      // migrace 092: rozepsaná soukromá poznámka se uloží dřív, než výsledek kartu uvolní; neuložená = výsledek se nezapíše
      const chybaPoznamky = await ulozitPoznamku();
      if (chybaPoznamky) {
        audio.play('error');
        if (!vOkne) setError(chybaPoznamky);
        return chybaPoznamky;
      }
      await getApi().resolveCall(session.token, {
        kontakt_id: kontakt.id,
        outcome,
        // migrace 051 (Albert 22. 10. 2026): prázdná nebo zástupná cena („n/a“, „0“) = null (cena zatím nedohodnutá, appka
        // ukáže „n/a“); server pak u kontaktu nechá cenu, která tam už je
        cena_web: outcome === 'zajem' ? cenaProServer(cenaWeb) : null,
        cena_hosting: outcome === 'zajem' ? cenaProServer(cenaHosting) : null,
        note: (extra.note ?? note).trim() || null,
        rating: outcome === 'zajem' ? rating || null : null,
        email: outcome === 'zajem' ? email.trim() || null : null,
        ...(outcome === 'preplanovano' ? { kdy: extra.kdy ?? null } : {}),
      });
      audio.play('success');
      // migrace 060: hvězda až po uloženém zájmu (kontakt je teď volajícího, smí ji dát); chyba hovor nevrací, jen se ukáže
      let hlaska = '';
      let hvezdaDana = hvezda;
      if (outcome === 'zajem' && hvezda) {
        try {
          await getApi().nastavHvezdu(session.token, kontakt.id, true, null);
        } catch (e) {
          hvezdaDana = false;
          hlaska = `Zájem je uložený, ale hvězdu se nepodařilo dát (${errMsg(e)}). Dej ji v detailu klienta v Moji klienti.`;
          audio.play('error');
        }
      }
      // migrace 119: weby na míru objednal server se zájmem (nebo s hvězdou), tady jdou jen typy. Jednoduchou šablonu ani Web na míru
      // formulář u nich neukazuje, takže se ani neposílají (označení člověkem by objednávku ukončilo).
      const naMiru = outcome === 'zajem' && weby > 0;
      const navrhu = naMiru ? pocetNavrhu(rating, hvezdaDana, kontakt) : 0;
      if (navrhu > 0) {
        const veta = await ulozTypyWebu(session.token, kontakt, navrhu === 2 ? typyWebu : [], navrhu);
        hlaska = [hlaska, veta].filter(Boolean).join(' ');
      }
      // migrace 112: jednoduchá šablona až po uloženém zájmu (kontakt je teď volajícího); jen segment ze seznamu, chyba hovor nevrací
      if (!naMiru && outcome === 'zajem' && jednoducha && jednoduchaSeg.includes(segmentOf(kontakt))) {
        try {
          await getApi().nastavJednoduchouSablonu(session.token, kontakt.id, true);
        } catch (e) {
          const veta = `Zájem je uložený, ale jednoduchou šablonu se nepodařilo zaškrtnout (${errMsg(e)}). Napiš agentovi ve Zprávách u klienta „jednoduchá šablona“.`;
          hlaska = [hlaska, veta].filter(Boolean).join(' ');
          audio.play('error');
        }
      }
      // Web na míru až po uloženém výsledku (server čte stav po hovoru); chyba hovor nevrací, jen se ukáže nad další kartou
      const wnmVeta = await ulozWebNaMiru(session.token, kontakt.id, naMiru ? null : wnm);
      if (wnmVeta) hlaska = [hlaska, `${kontaktJmeno(kontakt)}:${wnmVeta}`].filter(Boolean).join(' ');
      // úkol 12 (D8): důvod odmítnutí až po uloženém výsledku; chyba hovor nevrací, jen se ukáže nad další kartou
      if (outcome === 'odmitnuto' && extra.duvod) {
        const neulozen = await ulozDuvod(getApi(), session.token, kontakt.id, fazeOdmitnuti(kontakt.status), extra.duvod);
        if (neulozen) {
          hlaska = [hlaska, `Odmítnutí je zapsané. ${DUVOD_NEULOZEN} ${neulozen}`].filter(Boolean).join(' ');
          audio.play('error');
        }
      }
      await loadNext(hlaska);
      return null;
    } catch (e) {
      const msg = errMsg(e);
      audio.play('error');
      if (vOkne) return msg;
      if (/zamk|zámek|lock|relace/i.test(msg)) {
        setWarning(msg);
      } else {
        setError(msg);
      }
      return msg;
    } finally {
      setBusy(false);
    }
  };

  // ⚠ Migrace 051 (Albert 22. 10. 2026: „make the web and hosting price optional at Mají zájem“) NAHRAZUJE povinnou cenu
  // webu i hostingu (od 1. 9. 2026, commit 7c982cd): povinná je jen známka. Volající kvůli povinnému poli psali výplně
  // („7000 / hosting 0“, „Xx“); nedohodnutou cenu teď nechají prázdnou a appka ji ukáže jako „n/a“.
  const zajemValid = rating !== '';

  // Poznámka je VOLITELNÁ (Albert 2026-09-23). Do té doby se při prázdné poznámce
  // otevřelo potvrzovací okno „Opravdu bez poznámky?" — u klienta, který si jen řekl
  // o náhled a nic dalšího nechtěl, to byl krok navíc a nic nepřidával.
  const submitZajem = () => {
    if (!zajemValid) return;
    void resolve('zajem');
  };

  // Bez karty eyebrow říká zvolený segment; s kartou segment KARTY (rozdělaná chata po
  // přepnutí na architekty je pořád chata, revize 28. 9.).
  const eyebrow = `volání · ${segmentMnozne(kontakt && !loading ? segmentOf(kontakt) : segment)}`;

  if (loading) {
    return (
      <div className="calling-page">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">Volání</h1>
        {hlavicka}
        {warning && <div className="info-box">{warning}</div>}
        <Spinner label="Hledám další kontakt…" />
      </div>
    );
  }

  if (empty) {
    const arch = segment === 'architekt';
    // Od migrace 064 (návrh 6.2 a 6.7): prázdná fronta niky má obecný text z registru a odkaz na „Jak volat“
    const nika = jeObor(segment) ? nikaInfo(segment) : undefined;
    const nikaStoji = !!nika && !nika.smi_volat;
    // S54, dodělávka po 110 (7. 12. 2026): se zaškrtnutým filtrem došly jen kontakty s webem, kontakty bez webu čekají, proto
    // ne „Fronta je prázdná!“ ani „Architekti jsou obvolaní“, ale proč a jak dostat i je (ve všech segmentech). Odškrtnutý
    // filtr a nika, která neběží, mají dosavadní texty.
    const sFiltrem = jenSWebem && !nikaStoji
      ? prazdnaFrontaSFiltrem(segment, jeObor(segment) ? (nika?.nazev_mnozne ?? segmentMnozne(segment)) : undefined)
      : null;
    return (
      <div className="calling-page">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">Volání</h1>
        {hlavicka}
        {warning && <div className="info-box">{warning}</div>}
        <div className="card empty-state">
          <div className="big-emoji">
            {jeObor(segment) ? <BriefcaseIcon size={56} /> : arch ? <CompassIcon size={56} /> : <PartyIcon size={56} />}
          </div>
          {sFiltrem ? (
            <>
              <h2>{sFiltrem.nadpis}</h2>
              <p className="muted filtr-webu-prazdno">{sFiltrem.text}</p>
            </>
          ) : jeObor(segment) ? (
            <>
              <h2>{nikaStoji ? `Obor ${nika?.nazev ?? ''} ještě neběží.` : 'Fronta je prázdná.'}</h2>
              <p className="muted">
                {nikaStoji
                  ? `Obor je ve stavu ${nika?.stav ? STAV_NIKY_POPISEK[nika.stav] : 'mimo provoz'}: fronta je prázdná, dokud ho Albert nezapne.`
                  : `V oboru ${nika?.nazev_mnozne ?? segmentMnozne(segment)} teď nikdo k volání není.`}
              </p>
            </>
          ) : arch ? (
            <>
              <h2>Architekti jsou obvolaní.</h2>
              <p className="muted">
                Teď není žádný architekt k obvolání. Buď jsou všichni obvolaní, nebo je má kolega
                rozdělané (zámek platí 2 hodiny).
              </p>
            </>
          ) : (
            <>
              <h2>Fronta je prázdná!</h2>
              <p className="muted">
                Žádný kontakt k obvolání. Dej si kafe, nebo mrkni na svoje statistiky.
              </p>
            </>
          )}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="pill-btn hot" onClick={() => void loadNext()}>
              Zkusit znovu
            </button>
            <button className="pill-btn" onClick={() => zvolitSegment(arch || jeObor(segment) ? 'chata' : 'architekt')}>
              {arch || jeObor(segment) ? 'Volat chaty' : 'Volat architekty'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!kontakt) {
    return (
      <div className="calling-page">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">Volání</h1>
        {hlavicka}
        {warning && <div className="info-box">{warning}</div>}
        <ErrorBox>{error || 'Něco se pokazilo.'}</ErrorBox>
        <button className="pill-btn hot" onClick={() => void loadNext()}>
          Zkusit znovu
        </button>
      </div>
    );
  }

  const hasWeb = !!(kontakt.web && kontakt.web.trim());
  const rodina = rodinaOf(segmentOf(kontakt));
  const architekt = rodina === 'architekt';
  const jednoduchaNabidka = jednoduchaSeg.includes(segmentOf(kontakt));
  // Albert 25. 12. 2026 („always ask us first“): cenu klienta A, s hvězdou nebo Web na míru určují lidé, formulář žádnou nenapoví
  const cenuLide = cenuUrcujiLide(rating, hvezda, wnm ? wnm.zapnout : oznacen, kontakt);
  // Od migrace 064 (návrh 6.3): firma oboru má vlastní větev karty s panelem „jejich web“
  const obor = rodina === 'obor';
  const nikaKarty = obor ? nikaInfo(segmentOf(kontakt)) : undefined;
  const obrat = obratArchitekta(kontakt.dph_osobni, kontakt.dph_firma);
  // Recenze B9 (návrh 6.2 bod 1): na nice dá průchod 0b vlastní naplánovaný hovor z kterékoli zapnuté niky rodiny. Taková
  // karta žlutou cedulku „Po tomhle hovoru dostaneš …“ nemá: „Přepnout hned“ by ji vrátil a průchod 0b by ji hned dal znovu.
  const cekaPrepnuti =
    segmentOf(kontakt) !== segment && !(jeObor(segment) && jeObor(segmentOf(kontakt)) && !!kontakt.zavolat);

  return (
    <div className="calling-page">
      <p className="eyebrow">
        {eyebrow} · kontakt #{kontakt.id}
      </p>
      <h1 className="page-title">Volání</h1>
      {hlavicka}

      {cekaPrepnuti && (
        <div className="info-box">
          Po tomhle hovoru dostaneš {segmentAkuzativ(segment)}.{' '}
          <button className="pill-btn sm" disabled={busy} onClick={() => setModal('prepnout')}>
            Přepnout hned
          </button>
        </div>
      )}
      {warning && <div className="info-box">{warning}</div>}
      <ErrorBox>{error}</ErrorBox>

      <div className={`card call-card${architekt ? ' seg-architekt' : obor ? ' seg-obor' : ''}`}>
        <div className="call-contact">
          <h2 className="call-name">
            {architekt
              ? kontakt.name || kontakt.firma || '(beze jména)'
              : obor
                ? kontakt.firma || kontakt.name || '(beze jména)'
                : kontakt.name || '(beze jména)'}
          </h2>
          {architekt && kontakt.name && kontakt.firma && <p className="call-sub">{kontakt.firma}</p>}
          {obor && kontakt.name && kontakt.firma && kontakt.name !== kontakt.firma && (
            <p className="call-sub">ptej se na: {kontakt.name}</p>
          )}

          {/* Migrace 050 (Albert 21. 10. 2026): karta z kalendáře (přeplánovaný nebo naplánovaný hovor, jehož čas nastal) */}
          {kontakt.zavolat && (
            <div className="zavolat-banner" role="note">
              <AlarmIcon size={18} />
              <span>
                <strong>Naplánovaný hovor</strong> {formatKdyVeta(kontakt.zavolat.kdy)} ({formatRelativne(kontakt.zavolat.kdy)})
                {kontakt.zavolat.poznamka && <span className="zavolat-banner-pozn"> · {kontakt.zavolat.poznamka}</span>}
              </span>
            </div>
          )}

          {/* migrace 061 (Albert 2. 11. 2026: „only the super admins will see this flag“): „Údaje z internetu“ Volajícímu ne */}
          {kontakt.flag_kind && priznakVidi(kontakt.flag_kind, isSuperAdmin(session.role)) && (
            <div className="call-flag">
              <div className="call-flag-head">
                <FlagIcon size={16} /> <strong>{FLAG_LABELS[kontakt.flag_kind]}</strong>
              </div>
              <p>{flagHint(kontakt.flag_kind, segmentOf(kontakt))}</p>
              {kontakt.flag_note && <p className="flag-note">{kontakt.flag_note}</p>}
            </div>
          )}

          <div className="call-row">
            <span className="k">telefon</span>
            <PhoneLinks phone={kontakt.phone} onDial={() => setVytoceno(true)} />
          </div>

          {obor ? (
            <>
              {/* Firma oboru (migrace 064, návrh 6.3): e-mail z veřejného importu se v hovoru potvrdí (souhlas patří
                  k adrese, kterou volající zapíše do „Mají zájem“, 4.6); bez e-mailu odznak jako u architekta. */}
              <div className="call-row">
                <span className="k">e-mail</span>
                {kontakt.email ? (
                  <span>
                    <a href={`mailto:${kontakt.email}`}>{kontakt.email}</a>{' '}
                    <span className="email-potvrd">potvrď e-mail v hovoru</span>
                  </span>
                ) : (
                  <span className="badge yellow">nemáme, zjisti</span>
                )}
              </div>
              <div className="call-row">
                <span className="k">město</span>
                {kontakt.mesto ? <span>{kontakt.mesto}</span> : <span className="muted">nezjištěno</span>}
              </div>
              <div className="call-row">
                <span className="k">obor</span>
                <span>
                  {nikaKarty?.nazev_jednotne ?? segmentNazev(segmentOf(kontakt))}
                  {kontakt.obor && kontakt.obor !== 'test' && kontakt.obor !== segmentOf(kontakt) ? `: ${kontakt.obor}` : ''}
                </span>
              </div>
              <div className="call-row jejich-web-radek">
                <span className="k">jejich web</span>
                <JejichWeb kontakt={kontakt} naKarte />
              </div>
            </>
          ) : architekt ? (
            <>
              <div className="call-row">
                <span className="k">e-mail</span>
                {kontakt.email ? (
                  <a href={`mailto:${kontakt.email}`}>{kontakt.email}</a>
                ) : (
                  <span className="badge yellow">nemáme, zjisti</span>
                )}
              </div>
              <div className="call-row">
                <span className="k">město</span>
                {kontakt.mesto ? <span>{kontakt.mesto}</span> : <span className="muted">nezjištěno</span>}
              </div>
              {/* Od migrace 100 (Albert 1. 12. 2026: „the grades should work the same way as they work for the trades … the
                  callers can see it“): architekt s vlastním webem má tentýž panel jako firma oboru (odkaz, hodnocení webu
                  A až F, věta o stavu, nejvýš dvě věty o nedostatcích, den kontroly); bez webu odznak beze změny.
                  ⚠ NAHRAZUJE holý odkaz na web architekta. */}
              <div className="call-row jejich-web-radek">
                <span className="k">web</span>
                {hasWeb ? (
                  <JejichWeb kontakt={kontakt} naKarte />
                ) : (
                  <span className="badge yellow">web nenalezen v registru</span>
                )}
              </div>
              {/* Albert 3. 10. 2026 (APP-8, migrace 037): volající IČO architekta nevidí, jen jestli
                  vydělává víc, podle veřejné registrace k DPH. ⚠ NAHRAZUJE dva řádky s IČO
                  (osobní a ateliéru) a šedou poznámku o DPH ateliéru. */}
              <div className="call-row">
                <span className="k">obrat</span>
                {obrat ? <span>{obrat}</span> : <span className="muted">nezjištěno</span>}
              </div>
              {/* ⚠ Zdroj telefonu („odkud máme číslo“) v appce není (Albert 19. 10. 2026, migrace 043; NAHRAZUJE [ALBERT 10]). */}
            </>
          ) : (
            <>
              <div className="call-row">
                <span className="k">web</span>
                {hasWeb ? (
                  <a href={kontakt.web!} target="_blank" rel="noreferrer">
                    {kontakt.web}
                  </a>
                ) : (
                  <span className="badge yellow">nemá web</span>
                )}
              </div>

              {kontakt.email && (
                <div className="call-row">
                  <span className="k">e-mail</span>
                  <a href={`mailto:${kontakt.email}`}>{kontakt.email}</a>
                </div>
              )}
            </>
          )}

          {/* Albert 20. 10. 2026 (migrace 045): kontakt, kterému Volající ještě nevolal (skryto), přijde bez stavu,
              pokusů, poznámek a příznaku kolegů; po hovoru je jeho a uvidí ho celý. NAHRAZUJE řádek status
              a „naposledy volal/a“ u každé karty. Vlastní klient (volal mu dřív) má řádek jako dřív. */}
          {!jenZaklad(kontakt) && (
            <div className="call-row">
              <span className="k">status</span>
              <StatusBadge status={kontakt.status} kontaktId={kontakt.id} />
              <WebNaMiruOdznak kontaktId={kontakt.id} />
              {kontakt.last_caller && (
                <span className="muted" style={{ fontSize: 13 }}>
                  naposledy volal/a {kontakt.last_caller}
                </span>
              )}
            </div>
          )}
          {/* Web na míru (migrace 086, Albert 27. 11. 2026): přepínač i u karty, kterou Volající právě volá (server pozná zámek);
              ⚠ od 28. 11. 2026 se volba uloží až po zapsání výsledku hovoru (odlozit), NAHRAZUJE „uloží se hned“ */}
          {/* migrace 119: u klienta, kterému se objednají weby na míru, není (jen schovaný, volba přežije změnu známky) */}
          <div hidden={showZajem && weby > 0}>
            <WebNaMiruPrepinac kontaktId={kontakt.id} odlozit onVolba={setWnm} onNacteno={(d) => setOznacen(!!d.oznacen)} />
          </div>

          {/* Migrace 060 (Albert 1. 11. 2026): přehled klienta nad poznámkami jen u vlastního klienta (opakovaný hovor,
              karta z kalendáře); karta kontaktu, kterému Volající ještě nevolal, ho nemá (045). Bez faktů navíc se neukáže. */}
          {!jenZaklad(kontakt) && <PrehledPanel kontakt={kontakt} naKarte />}

          {kontakt.note && (
            <>
              <div className="call-row" style={{ marginTop: 10 }}>
                <span className="k">poznámky</span>
              </div>
              <div className="note-history">{kontakt.note}</div>
            </>
          )}
        </div>

        <div className="call-work">
          {/* Migrace 092 (Albert 30. 11. 2026: „So once they call once again, they have the notes for these clients.“): soukromá
              poznámka přihlášeného nad tlačítky výsledku, jen pro něj a super adminy (super admin i poznámky ostatních); automatizace
              ji nečte. key: další karta = nová poznámka, rozepsaná se před zápisem výsledku uloží (ulozitPoznamku). */}
          <SoukromaPoznamka key={kontakt.id} ref={poznamkaRef} kontaktId={kontakt.id} naKarte />

          {!showZajem && (
            <div className="outcome-row" role="group" aria-labelledby="outcome-label">
              <h3 id="outcome-label">Výsledek hovoru</h3>
              <button className="pill-btn" disabled={busy} onClick={() => void resolve('nedovolano')}>
                <PhoneOffIcon size={18} /> Nedovoláno
              </button>
              <button
                className="pill-btn warn"
                disabled={busy}
                onClick={() => {
                  setVolbaDuvodu(PRAZDNA_VOLBA);
                  setModal('odmitnout');
                }}
              >
                <ThumbsDownIcon size={18} /> Odmítnuto
              </button>
              <button className="pill-btn go" disabled={busy} onClick={() => setShowZajem(true)}>
                <StarIcon size={18} /> Mají zájem
              </button>
              {/* Migrace 050 (Albert 21. 10. 2026): méně častá dvě tlačítka v řadě pod hlavními, menší. Nerelevantní =
                  konečný stav mimo konverzi (jen s důvodem), Přeplánovat = člověk chce zavolat jindy (výběr času). */}
              <div className="outcome-dalsi">
                <button className="pill-btn nerelevantni-btn" disabled={busy} onClick={() => setModal('nerelevantni')}>
                  Nerelevantní
                </button>
                <button className="pill-btn tag preplanovat-btn" disabled={busy} onClick={() => setModal('preplanovat')}>
                  <AlarmIcon size={16} /> Přeplánovat
                </button>
              </div>
            </div>
          )}

          {showZajem && (
            <div className="zajem-form">
              <p className="eyebrow">mají zájem — vyplň detaily</p>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="zajem-cena-web">Cena webu (nepovinné)</label>
                  <input
                    id="zajem-cena-web"
                    value={cenaWeb}
                    onChange={(e) => setCenaWeb(e.target.value)}
                    placeholder={cenuLide ? undefined : obor ? `např. ${nikaKarty?.cena_web_vzor ?? CENA_OBORU.web}` : architekt ? 'např. 6500' : 'např. 4900'}
                    aria-describedby="zajem-cena-napoveda"
                    autoFocus
                  />
                </div>
                <div className="field">
                  <label htmlFor="zajem-cena-hosting">Cena hostingu (nepovinné)</label>
                  <input
                    id="zajem-cena-hosting"
                    value={cenaHosting}
                    onChange={(e) => setCenaHosting(e.target.value)}
                    placeholder={cenuLide ? undefined : obor ? `např. ${nikaKarty?.hosting_vzor ?? CENA_OBORU.hosting}` : architekt ? 'např. 1000/rok' : 'např. 190/měs'}
                    aria-describedby="zajem-cena-napoveda"
                  />
                </div>
              </div>
              <p id="zajem-cena-napoveda" className="muted zajem-cena-napoveda" style={{ fontSize: 12.5, margin: '-6px 0 12px' }}>
                {cenuLide ? CENU_URCUJI_LIDE : (
                  <>
                    Nech prázdné = n/a, cena zatím nedohodnutá. Až klient web bude chtít, agent se na cenu zeptá ve Zprávách
                    (tebe, super admina nebo Alberta) a tu pak klientovi napíše. Doplnit ji jde i v detailu klienta.
                    {obor && (
                      <>
                        {' '}
                        Běžně u oborů: web {nikaKarty?.cena_web_vzor ?? CENA_OBORU.web}, hosting{' '}
                        {nikaKarty?.hosting_vzor ?? CENA_OBORU.hosting}, funkce navíc {nikaKarty?.cena_funkce_vzor ?? CENA_OBORU.funkce}.
                        Domluvíš-li jinou cenu, napiš ji, platí tvoje.
                      </>
                    )}
                  </>
                )}
              </p>
              <div className="field">
                <label htmlFor="call-email">E-mail klienta (ověř po telefonu)</label>
                <input
                  id="call-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="klient@email.cz"
                />
              </div>
              <div className="field">
                <label id="call-interest">
                  Známka zájmu <span className="req">*</span>
                </label>
                <div className="segmented" role="group" aria-labelledby="call-interest">
                  {(['A', 'B', 'C'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={rating === r ? 'active' : ''}
                      aria-pressed={rating === r}
                      onClick={() => setRating(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {webyMozne ? ZNAMKY_S_WEBY : ZNAMKY}
                </span>
                {/* migrace 060 (Albert 1. 11. 2026): hvězda = velký zájem nad známkou, bez ohledu na ni; jiný obrázek než
                    tlačítko „Mají zájem“ */}
                <label className="zajem-hvezda">
                  <input type="checkbox" checked={hvezda} disabled={busy} onChange={(e) => setHvezda(e.target.checked)} />{' '}
                  <HvezdaIcon size={17} plna={hvezda} /> Velký zájem (hvězda)
                </label>
                {/* migrace 112: jednoduchá šablona jen u segmentů ze seznamu jednoducha_segmenty (⚠ 12. 12. 2026); od migrace 119 ne
                    u klienta, kterému se objednají weby na míru */}
                {weby === 0 && (
                  <>
                    {jednoduchaNabidka && (
                      <label className="zajem-jednoducha">
                        <input type="checkbox" checked={jednoducha} disabled={busy} onChange={(e) => setJednoducha(e.target.checked)} />{' '}
                        Jednoduchá šablona (Siemens)
                      </label>
                    )}
                  </>
                )}
              </div>
              {weby > 0 && (
                <TypyWebu nabidka={nabidkaWebu} ctyri={weby === 4} typy={typyWebu} onZmena={setTypyWebu} disabled={busy} />
              )}
              <div className="field">
                <label htmlFor="interest-note">Poznámka (nepovinná)</label>
                <textarea
                  id="interest-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Co říkali? Na čem jste se domluvili? Když nic navíc nechtěli, nech prázdné."
                />
              </div>
              <div className="outcome-row">
                <button className="pill-btn" disabled={busy} onClick={() => setShowZajem(false)}>
                  Zpět
                </button>
                <button className="pill-btn go" disabled={busy || !zajemValid} onClick={submitZajem}>
                  {busy ? (
                    'Ukládám…'
                  ) : (
                    <>
                      <CheckIcon size={18} /> Uložit a další
                    </>
                  )}
                </button>
              </div>
              {!zajemValid && (
                <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
                  Vyber známku zájmu (A, B nebo C).
                </p>
              )}
            </div>
          )}

          {!showZajem && (
            <div className="field" style={{ marginTop: 16, marginBottom: 0 }}>
              <label htmlFor="call-note">Poznámka k hovoru (uloží se s výsledkem)</label>
              <textarea
                id="call-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="volitelné…"
              />
            </div>
          )}
        </div>

        {/* ⚠ Box s tipy pro volajícího (scénář architekta, docs/ARCHITEKTI.md 9.4) je pryč: Albert
            19. 10. 2026 ho chtěl dole ve volání úplně odstranit. Pod poznámkou už nic není; u chat
            žádný takový box nikdy nebyl. Hlídá npm test blok T a kontrola 104 v repu webdomov. */}
      </div>

      {modal === 'odmitnout' && (
        <ConfirmModal
          title="Opravdu odmítnuto?"
          confirmLabel="Ano, odmítli"
          confirmClass="warn"
          busy={busy}
          confirmDisabled={chceDuvod(kontakt) && duvodChybi(volbaDuvodu) !== null}
          // s výběrem důvodu nad ostatními panely; studená karta beze změny
          scrimClassName={chceDuvod(kontakt) ? 'call-reason' : undefined}
          onCancel={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            void resolve('odmitnuto', chceDuvod(kontakt) ? { duvod: volbaDuvodu } : {});
          }}
        >
          Kontakt se označí jako <b>odmítnuto</b> a už mu nikdy nebudeme volat.
          {/* úkol 12 (Albert 17. 11. 2026, D8): jen klient, kterému odešel návrh (studená karta beze změny) */}
          {chceDuvod(kontakt) && (
            <DuvodOdmitnuti
              id="volani-duvod"
              faze={fazeOdmitnuti(kontakt.status)}
              volba={volbaDuvodu}
              onVolba={setVolbaDuvodu}
              disabled={busy}
            />
          )}
        </ConfirmModal>
      )}

      {modal === 'nerelevantni' && (
        <NerelevantniModal
          vychozi={note}
          busy={busy}
          onZpet={() => setModal(null)}
          onPotvrdit={(duvod) => resolve('nerelevantni', { note: duvod }, true)}
        />
      )}

      {modal === 'preplanovat' && (
        <ZavolatModal
          titulek="Přeplánovat hovor"
          komu={kontaktJmeno(kontakt)}
          uvod={
            <p style={{ margin: 0 }}>
              Člověk chce, ať zavoláš jindy? Vyber kdy. Hovor se zapíše (do Rozvrhu se počítá, do konverze ne), kontakt
              zůstane ve frontě a v ten čas ti ho appka připomene a dá ve volání jako prvního.
            </p>
          }
          vychoziKdy={
            kontakt.zavolat?.kdy && new Date(kontakt.zavolat.kdy).getTime() >= Date.now() + PREPLANOVAT_NEJDRIV_MIN * 60 * 1000
              ? kontakt.zavolat.kdy
              : null
          }
          vychoziPoznamka={note}
          nejdrivMinut={PREPLANOVAT_NEJDRIV_MIN}
          poznamkaMax={2000}
          poznamkaPopisek="Poznámka k hovoru (nepovinná)"
          poznamkaNapoveda="uloží se k hovoru, v kalendáři prvních 500 znaků"
          jaId={session.user_id}
          potvrdit="Přeplánovat a další"
          onZavrit={() => setModal(null)}
          onUlozit={async (v) => {
            const chyba = await resolve('preplanovano', { note: v.poznamka ?? '', kdy: v.kdy }, true);
            if (chyba) throw new Error(chyba);
          }}
        />
      )}

      {modal === 'zavolat' && cekaHovor !== null && (
        <ConfirmModal
          title="Vzít naplánovaný hovor?"
          confirmLabel="Vzít naplánovaný hovor"
          cancelLabel="Dokončím hovor"
          confirmClass="hot"
          busy={busy}
          onCancel={() => {
            setModal(null);
            setCekaHovor(null);
          }}
          onConfirm={() => {
            const id = cekaHovor;
            setModal(null);
            setCekaHovor(null);
            void loadNext('', id);
          }}
        >
          Tenhle kontakt máš rozdělaný (poznámka, zájem nebo vytočené číslo). Nejlepší je napřed zapsat výsledek hovoru.
          Když vezmeš naplánovaný hovor hned, poznámka se neuloží a tenhle kontakt ti zůstane zamčený (zámek sám vyprší
          do 2 hodin).
        </ConfirmModal>
      )}

      {modal === 'prepnout' && !vytoceno && (
        <ConfirmModal
          title="Přepnout hned?"
          confirmLabel="Ano, přepnout"
          cancelLabel="Dokončím hovor"
          confirmClass="hot"
          busy={busy}
          onCancel={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            void prepnoutHned();
          }}
        >
          Poznámka se neuloží a tenhle kontakt se vrátí do fronty pro ostatní.
        </ConfirmModal>
      )}

      {/* Vytočená karta (audit APP-3): doporučená cesta je zapsat Nedovoláno. Hovor se uloží
          i s poznámkou, kolega tomu člověku hned znovu nezavolá a další kontakt už přijde
          z nového segmentu. Vrácení bez zápisu zůstává jako vědomá volba. */}
      {modal === 'prepnout' && vytoceno && (
        <ConfirmModal
          title="Přepnout hned?"
          confirmLabel="Zapsat Nedovoláno"
          cancelLabel="Dokončím hovor"
          confirmClass="hot"
          busy={busy}
          onCancel={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            void resolve('nedovolano');
          }}
        >
          <p style={{ marginTop: 0 }}>
            Číslo už jsi vytočil/a. Nikdo to nevzal? Zapiš <b>Nedovoláno</b>: hovor se uloží i s poznámkou,
            kolega tomu člověku hned znovu nezavolá a další kontakt dostaneš z nového segmentu.
          </p>
          <button
            className="pill-btn sm"
            disabled={busy}
            onClick={() => {
              setModal(null);
              void prepnoutHned();
            }}
          >
            Přepnout bez zápisu
          </button>
          <p className="muted" style={{ fontSize: 13, marginBottom: 0 }}>
            Bez zápisu se poznámka neuloží a kontakt se vrátí do fronty pro ostatní.
          </p>
        </ConfirmModal>
      )}

    </div>
  );
}
