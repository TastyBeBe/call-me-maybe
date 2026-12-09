import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  getApi,
  type ChatMessage,
  type ChatThread,
  type Kontakt,
  type ThreadDetail,
  type ThreadScope,
  type ThreadStatus,
  type ZpravyPriznaky,
} from '../api';
import { audio } from '../audio';
import { OWNER_USER_ID, useSession } from '../auth';
import LidePicker, { usePeople } from '../components/LidePicker';
import { VYBER_VSICHNI, clovekZ, lideDotaz, sLidmi, type Vyber } from '../lide';
import { JINY_VOLAJICI, isSuperAdmin } from '../roles';
import {
  ErrorBox,
  SegmentBadge,
  Spinner,
  errMsg,
  formatDateTime,
  pravidloPopisek,
} from '../ui';
import {
  ArrowLeftIcon,
  CheckIcon,
  InboxIcon,
  MessageIcon,
  PlusIcon,
  SendIcon,
  XIcon,
} from '../icons';
import { NavrhKarta, useKontrola } from '../components/KontrolaOdpovedi';
import { navrhProZpravu, SOUHRN_TLACITKO, souhrnOdkaz } from '../kontrola';
import { KlientJmeno } from '../components/KartaKlienta';
import FiltryZprav from '../components/FiltryZprav';
import { useZpozdeneHledani } from '../components/FiltrPanel';
import { odznakPro, sledujOdznaky, verzeOdznaku } from '../superKlient';
import {
  filtrDoAdresy,
  filtrujVlakna,
  filtrZAdresy,
  hledanyText,
  mnozinyPriznaku,
  poctyVlaken,
  potrebujePriznaky,
  type FiltrZprav,
} from '../zpravyFiltr';

/** Relativní čas pro seznam vláken ("před 5 min", "včera", …). */
function relTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return iso;
  const min = Math.floor((Date.now() - t) / 60000);
  if (min < 1) return 'teď';
  if (min < 60) return `před ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `před ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'včera';
  if (d < 7) return `před ${d} dny`;
  return new Date(iso).toLocaleDateString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });
}

type Filter = 'all' | 'open' | 'resolved';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'Vše',
  open: 'Otevřené',
  resolved: 'Vyřešené',
};

function filterToStatus(f: Filter): ThreadStatus | null {
  return f === 'all' ? null : f;
}

/**
 * Druhý, NEZÁVISLÝ filtr (Albert 2026-09-09): čeho se vlákno týká.
 * Kombinuje se se stavem — dá se tedy vybrat „otevřené + jen automatizace",
 * což je přesně to, co Albert řeší; klienty řeší ostatní.
 */
type ScopeFilter = 'all' | 'automatizace' | 'klient';

const SCOPE_LABELS: Record<ScopeFilter, string> = {
  all: 'Vše',
  automatizace: 'Automatizace',
  klient: 'Klienti',
};

function filterToScope(f: ScopeFilter): ThreadScope | null {
  return f === 'all' ? null : f;
}

/* ---------- modal: nový chat ---------- */

function ComposeModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (threadId: number) => void;
}) {
  const session = useSession();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [kontakt, setKontakt] = useState<Kontakt | null>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Kontakt[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      getApi()
        .listKontakty(session.token, { search: q, limit: 8 })
        .then((r) => {
          if (!cancelled) setResults(r.rows);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, session.token]);

  const create = async () => {
    if (!subject.trim()) {
      setError('Předmět nesmí být prázdný.');
      audio.play('error');
      return;
    }
    if (!body.trim()) {
      setError('Zpráva nesmí být prázdná.');
      audio.play('error');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { thread_id } = await getApi().createThread(
        session.token,
        subject,
        body,
        kontakt?.id ?? null
      );
      audio.play('success');
      onCreated(thread_id);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
      setBusy(false);
    }
  };

  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">Nový chat</h3>
        <div className="field">
          <label>
            Předmět <span className="req">*</span>
          </label>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="O čem se bavíme…"
            autoFocus
          />
        </div>
        <div className="field">
          <label>
            Zpráva <span className="req">*</span>
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="První zpráva ve vlákně…"
          />
        </div>
        <div className="field">
          <label>Kontakt (nepovinné)</label>
          {kontakt ? (
            <div className="picked-kontakt">
              {/* odznak architekta: stejný telefon může mít chata i architekt (migrace 028) */}
              <SegmentBadge kontakt={kontakt} compact />
              <span className="badge yellow">
                {kontakt.name || kontakt.firma || `#${kontakt.id}`}
              </span>
              <button
                type="button"
                className="tb-btn"
                onClick={() => setKontakt(null)}
                title="Odebrat kontakt"
              >
                <XIcon size={16} />
              </button>
            </div>
          ) : (
            <>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Hledat kontakt podle jména či telefonu…"
              />
              {searching && <div className="muted" style={{ fontSize: 13 }}>Hledám…</div>}
              {!searching && results.length > 0 && (
                <div className="kontakt-results">
                  {/* ke klientovi píše jen ten, kdo ho smí upravovat (migrace 025) */}
                  {results.filter((c) => c.smi_upravit !== false).length === 0 && (
                    <div className="muted" style={{ fontSize: 13 }}>
                      Tihle klienti nejsou tvoji — vzkaz k nim píše ten, kdo jim volá, jeho super
                      admin nebo Albert.
                    </div>
                  )}
                  {results.filter((c) => c.smi_upravit !== false).map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className="kontakt-result"
                      onClick={() => {
                        setKontakt(c);
                        setSearch('');
                        setResults([]);
                      }}
                    >
                      <SegmentBadge kontakt={c} compact /> <b>{c.name || c.firma || `#${c.id}`}</b>
                      {c.phone && <span className="muted"> · {c.phone}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <ErrorBox>{error}</ErrorBox>
        <div className="modal-actions">
          <button className="pill-btn" onClick={onClose} disabled={busy}>
            Zpět
          </button>
          <button className="pill-btn go" onClick={() => void create()} disabled={busy}>
            {busy ? 'Zakládám…' : 'Založit chat'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- levý panel: seznam vláken ---------- */

// Migrace 091 (Albert 29. 11. 2026 večer: jméno klienta všude klikací): položka je rám (div.thread-item), vlákno otevře tlačítko
// přes celou její plochu (thread-item-open, ::after) a jméno klienta je vlastní tlačítko nad ním (KlientJmeno), takže tlačítko
// není v tlačítku. Volající vidí jen vlákna svých klientů (045), proto je u něj jméno klikací vždy, server to drží sám (091).
function ThreadListItem({
  t,
  selected,
  onClick,
}: {
  t: ChatThread;
  selected: boolean;
  onClick: () => void;
}) {
  const open = t.status === 'open';
  return (
    <div className={`thread-item${selected ? ' selected' : ''}`} data-vlakno={t.id}>
      <button type="button" className="thread-item-open" onClick={onClick} aria-current={selected ? 'true' : undefined}>
        <span className="thread-top">
          <span className="thread-subject">{t.subject}</span>
          <span className="thread-time">{relTime(t.last_message_at)}</span>
        </span>
        {t.last_message_preview && (
          <span className="thread-preview">
            {/* „Vy" by u super admina lhalo — poslední slovo mohl mít kdokoli z jeho lidí */}
            <b>{t.last_sender_type === 'admin' ? 'Člověk: ' : 'Agent: '}</b>
            {t.last_message_preview}
          </span>
        )}
      </button>
      <div className="thread-chips">
        <span className={`badge ${open ? 'yellow' : 'neutral'}`}>
          {open ? 'otevřeno' : 'vyřešeno'}
        </span>
        {/* Čeho se vlákno týká — hlavní rozlišení pro Alberta (migrace 017). */}
        <span className={`badge ${t.scope === 'automatizace' ? 'rating' : 'chip-kontakt'}`}>
          {t.scope === 'automatizace' ? 'automatizace' : 'klient'}
        </span>
        {t.kontakt_id && (
          <KlientJmeno className="badge chip-kontakt" kontaktId={t.kontakt_id} jmeno={t.kontakt_name || `#${t.kontakt_id}`} vlastni />
        )}
        {/* čí je to klient (migrace 023) — ať super admin hned vidí, koho se to týká */}
        {t.majitel && t.majitel !== JINY_VOLAJICI && (
          <span className="badge neutral">volá {t.majitel}</span>
        )}
        {open && t.same_alert_open > 0 && (
          <span className="badge neutral">+{t.same_alert_open} o téže poruše</span>
        )}
      </div>
    </div>
  );
}

/* ---------- pravý panel: chat ---------- */

/**
 * Tělo zprávy. ⚠ Migrace 107 (Albert 5. 12. 2026 ~23:25: „he should be able to like click on it and view all the emails“): souhrn ke
 * schválení má místo řádku „Otevřít: /ke-schvaleni?schvaluje=N“ tlačítko na Ke schválení jen s e-maily toho schvalovatele (souhrnOdkaz).
 */
function TextZpravy({ m }: { m: ChatMessage }) {
  const souhrn = souhrnOdkaz(m);
  if (!souhrn) return <>{m.body}</>;
  return (
    <>
      {souhrn.text}
      <div className="souhrn-odkaz">
        <Link className="btn" to={souhrn.odkaz} data-souhrn-odkaz>
          {SOUHRN_TLACITKO}
        </Link>
      </div>
    </>
  );
}

function ThreadView({
  detail,
  loading,
  onBack,
  onSent,
  onResolved,
}: {
  detail: ThreadDetail | null;
  loading: boolean;
  onBack: () => void;
  onSent: (d: ThreadDetail) => void;
  onResolved: () => void;
}) {
  const session = useSession();
  const [draft, setDraft] = useState('');
  const [applyAlways, setApplyAlways] = useState(false);
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState('');
  const msgsRef = useRef<HTMLDivElement | null>(null);
  const threadId = detail?.thread.id ?? null;
  const msgCount = detail?.messages.length ?? 0;
  // kontrola odpovědí (migrace 083): super admin vidí místo žádosti o schválení kartu návrhu e-mailu
  const kontrola = useKontrola(detail?.thread.kontakt_id ?? null, msgCount);

  // reset rozepsané odpovědi při přepnutí vlákna
  useEffect(() => {
    setDraft('');
    setApplyAlways(false);
    setError('');
  }, [threadId]);

  // autoscroll dolů při otevření vlákna a při nové zprávě
  useEffect(() => {
    const el = msgsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadId, msgCount]);

  if (!detail) {
    return (
      <div className="card chat-thread-pane">
        <div className="chat-placeholder">
          {loading ? (
            <Spinner label="Načítám vlákno…" />
          ) : (
            <>
              <MessageIcon size={48} />
              <p className="muted">Vyber vlákno vlevo, nebo založ nový chat.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const { thread, messages } = detail;
  const open = thread.status === 'open';

  const send = async () => {
    if (!draft.trim() || sending || threadId == null) return;
    setSending(true);
    setError('');
    try {
      const msg = await getApi().postThreadMessage(session.token, threadId, draft, applyAlways);
      audio.play('send');
      setDraft('');
      setApplyAlways(false);
      onSent({
        thread: { ...thread, status: 'open', last_message_at: msg.created_at },
        messages: [...messages, msg],
      });
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setSending(false);
    }
  };

  const resolve = async () => {
    if (resolving || threadId == null) return;
    setResolving(true);
    setError('');
    try {
      await getApi().resolveThread(session.token, threadId);
      audio.play('success');
      onResolved();
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setResolving(false);
    }
  };

  // migrace 027: super admin vidí vlákna všech lidí, ale psát a vyřešit smí jen svoje
  // (svých lidí, klientů bez volajícího). Starý server pole neposílá -> psát smí.
  const smiPsat = thread.smi_psat !== false;

  return (
    <div className="card chat-thread-pane">
      <div className="chat-head">
        <button type="button" className="tb-btn chat-back" onClick={onBack} title="Zpět na seznam">
          <ArrowLeftIcon size={18} />
        </button>
        <div className="chat-head-title">
          <h2 className="chat-subject">{thread.subject}</h2>
          <div className="chat-head-meta">
            <span className={`badge ${open ? 'yellow' : 'neutral'}`}>
              {open ? 'otevřeno' : 'vyřešeno'}
            </span>
            {thread.kontakt_id && (
              <KlientJmeno
                className="badge chip-kontakt"
                kontaktId={thread.kontakt_id}
                jmeno={thread.kontakt_name || `#${thread.kontakt_id}`}
                vlastni
              />
            )}
          </div>
        </div>
        <span className="spacer" />
        {open && smiPsat && (
          <button
            className="pill-btn go sm"
            onClick={() => void resolve()}
            disabled={resolving}
          >
            {resolving ? (
              'Ukládám…'
            ) : (
              <>
                <CheckIcon size={16} /> Vyřešeno
              </>
            )}
          </button>
        )}
      </div>

      <div className="chat-msgs" ref={msgsRef}>
        {messages.map((m) => {
          const nv = navrhProZpravu(kontrola.data?.navrhy, m);
          return (
            <div key={m.id} className={`bubble-row ${m.sender_type}`}>
              <div className={`bubble ${m.sender_type}`}>
                <div className="bubble-meta">
                  {m.sender_name} · {formatDateTime(m.created_at)}
                  {pravidloPopisek(m)}
                </div>
                {nv ? (
                  <NavrhKarta
                    navrh={nv}
                    onZmena={() => {
                      void kontrola.nacti();
                      void getApi()
                        .getThread(session.token, thread.id)
                        .then(onSent)
                        .catch(() => undefined);
                    }}
                  />
                ) : (
                  <TextZpravy m={m} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!smiPsat ? (
        <div className="chat-composer">
          <div className="muted" style={{ fontSize: 13 }}>
            Jen ke čtení — vlákno patří lidem jiného super admina. Psát do něj může ten, komu
            klient patří, jeho super admin nebo Albert.
          </div>
        </div>
      ) : (
      <div className="chat-composer">
        <ErrorBox>{error}</ErrorBox>
        {!open && (
          <div className="muted" style={{ fontSize: 13 }}>
            Vlákno je vyřešené — odpovědí ho znovu otevřeš.
          </div>
        )}
        <div className="composer-row">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Napiš odpověď… (Enter odešle, Shift+Enter nový řádek)"
          />
          <button
            className="pill-btn hot send-btn"
            data-sfx="none"
            onClick={() => void send()}
            disabled={sending || !draft.trim()}
            title="Odeslat"
          >
            <SendIcon size={18} />
          </button>
        </div>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={applyAlways}
            onChange={(e) => setApplyAlways(e.target.checked)}
          />
          Navrhnout jako pravidlo pro všechny agenty (platí, až ho schválí Albert)
        </label>
      </div>
      )}
    </div>
  );
}

/* ---------- stránka ---------- */

export default function ZpravyPage() {
  const session = useSession();
  const people = usePeople();
  const isOwner = session.user_id === OWNER_USER_ID;
  const isSuper = isSuperAdmin(session.role);
  // Super admin si může vybrat kohokoli (migrace 023, od 027 kohokoli) — server hlídá roli.
  // ⚠ Přehled vedení úkol 10 (Albert 17. 11. 2026, D7) NAHRAZUJE výběr jednoho člověka (PersonPicker „Čí zprávy zobrazit“):
  // výběr lidí LidePicker, výchozí Všichni (= „Všechny“ jako dřív), Já = p_user_id přihlášeného jako dřív, jinak p_user_ids
  // (migrace 074: vlákna kohokoli z vybraných, dál jen ta, která přihlášený vidí); server bez 074 s jedním vybraným =
  // p_user_id, s víc lidmi hláška BEZ_074_LIDE.
  const [lideVyber, setLideVyber] = useState<Vyber>(VYBER_VSICHNI);
  const lide = useMemo(() => people.map(clovekZ), [people]);
  const dotaz = useMemo(
    () => (isSuper ? lideDotaz(lideVyber, lide, session.user_id) : ({ druh: 'vsichni' } as const)),
    [isSuper, lideVyber, lide, session.user_id]
  );
  const dotazKlic = JSON.stringify(dotaz);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [bulkBusy, setBulkBusy] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  const loadThreads = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const status = filterToStatus(filter);
        const scope = filterToScope(scopeFilter);
        const list = await sLidmi(
          dotaz,
          () =>
            getApi().listThreads(
              session.token,
              status,
              scope,
              dotaz.druh === 'ja' ? session.user_id : null,
              dotaz.druh === 'lide' ? dotaz.ids : null
            ),
          (id) => getApi().listThreads(session.token, status, scope, id)
        );
        setThreads(list);
        setError('');
      } catch (e) {
        if (!silent) {
          setError(errMsg(e));
          audio.play('error');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.token, filter, scopeFilter, dotazKlic]
  );

  const loadDetail = useCallback(
    async (threadId: number, silent = false) => {
      if (!silent) {
        setDetail(null);
        setDetailLoading(true);
      }
      try {
        const d = await getApi().getThread(session.token, threadId);
        setDetail((prev) => {
          // tichý refresh: nezahazovat stav, když se mezitím přepnulo vlákno
          if (silent && prev && prev.thread.id !== threadId) return prev;
          return d;
        });
        if (!silent) setError('');
      } catch (e) {
        if (!silent) {
          setError(errMsg(e));
          audio.play('error');
        }
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [session.token]
  );

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  // poll každých 30 s: seznam + otevřené vlákno (tichý refresh, drží scroll i rozepsaný text)
  useEffect(() => {
    const timer = setInterval(() => {
      void loadThreads(true);
      if (selectedId != null) void loadDetail(selectedId, true);
    }, 30000);
    return () => clearInterval(timer);
  }, [loadThreads, loadDetail, selectedId]);

  const openThread = (id: number) => {
    setSelectedId(id);
    void loadDetail(id);
  };

  // Web na míru (migrace 086): odkaz „Vlákno v appce“ ze stránky Ke schválení otevře vlákno rovnou (#/zpravy?vlakno=<id>)
  const [searchParams, setSearchParams] = useSearchParams();
  const vlaknoZAdresy = Number(searchParams.get('vlakno'));
  useEffect(() => {
    if (Number.isInteger(vlaknoZAdresy) && vlaknoZAdresy > 0) {
      setSelectedId(vlaknoZAdresy);
      void loadDetail(vlaknoZAdresy);
    }
  }, [vlaknoZAdresy, loadDetail]);

  // Filtry super admina (migrace 091, Albert 29. 11. 2026 večer): stav v adrese jako Přehled vedení (#/zpravy?sk=1&ceka=1…),
  // příznaky vláken ze serveru (zpravy_priznaky: čeká na vstup, e-mail, znovu poslané, hledání ve všech zprávách), super klienti
  // z odznaků Web na míru. Volající filtry nemá a appka se ho na příznaky neptá.
  const filtr = useMemo(() => filtrZAdresy(searchParams), [searchParams]);
  const zmenFiltr = (f: FiltrZprav) => setSearchParams(filtrDoAdresy(f, searchParams), { replace: true });
  useSyncExternalStore(sledujOdznaky, verzeOdznaku);
  const hledatZpozdene = useZpozdeneHledani(filtr.hledat);
  const hledatServer = isSuper ? hledanyText({ hledat: hledatZpozdene }) : null;
  const [priznaky, setPriznaky] = useState<{ data: ZpravyPriznaky; hledat: string | null } | null>(null);
  const [priznakyChyba, setPriznakyChyba] = useState('');
  const priznakyCislo = useRef(0);
  const priznakyKdy = useRef(0);
  // seznam se změnil (nová zpráva, jiný stav vlákna): příznaky znovu; stejná odpověď pollu je nenačítá
  const podpisVlaken = useMemo(() => threads.map((t) => `${t.id}:${t.last_message_at}:${t.status}`).join(','), [threads]);
  const nactiPriznaky = useCallback(async () => {
    if (!isSuper) return;
    const moje = ++priznakyCislo.current;
    try {
      const data = await getApi().zpravyPriznaky(session.token, hledatServer);
      if (moje !== priznakyCislo.current) return;
      priznakyKdy.current = Date.now();
      setPriznaky({ data, hledat: hledatServer });
      setPriznakyChyba('');
    } catch (e) {
      if (moje !== priznakyCislo.current) return;
      setPriznakyChyba(errMsg(e));
    }
  }, [isSuper, session.token, hledatServer]);
  useEffect(() => {
    void nactiPriznaky();
  }, [nactiPriznaky, podpisVlaken]);
  // schválený návrh nebo odpověď bez nové zprávy v seznamu: nejpozději po 5 minutách znovu (kontrola každou minutu)
  useEffect(() => {
    if (!isSuper) return;
    const t = setInterval(() => {
      if (Date.now() - priznakyKdy.current > 5 * 60 * 1000) void nactiPriznaky();
    }, 60000);
    return () => clearInterval(t);
  }, [isSuper, nactiPriznaky]);
  const priznakyMn = useMemo(() => mnozinyPriznaku(priznaky?.data, priznaky?.hledat ?? null), [priznaky]);
  const jeSuperKlient = (kid: number) => !!odznakPro(kid);
  const vysledek = isSuper ? filtrujVlakna(threads, filtr, priznakyMn, jeSuperKlient) : { radky: threads, ceka: false };
  const pocty = isSuper ? poctyVlaken(threads, filtr, priznakyMn, jeSuperKlient) : null;
  const zobrazena = vysledek.radky;
  const stavFiltru = priznakyChyba && (potrebujePriznaky(filtr) || priznaky === null)
    ? priznakyChyba
    : potrebujePriznaky(filtr) && vysledek.ceka
      ? 'Načítám filtry…'
      : '';

  /** Jedna porucha = jedno kliknutí, i když o ní přišlo devět hlášení. */
  const resolveWholeAlert = async (key: string) => {
    setBulkBusy(key);
    try {
      const r = await getApi().resolveAlert(session.token, key);
      audio.play('success');
      setError('');
      await loadThreads(true);
      if (r?.resolved != null) {
        setError('');
      }
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBulkBusy(null);
    }
  };

  // Poruchy, o kterých je otevřených víc vláken najednou — nabídneme je vyřešit hromadně.
  // Systémová vlákna vidí od migrace 023 jen Albert, takže jen jemu.
  const alertGroups = !isOwner ? [] : Array.from(
    threads
      .filter((t) => t.status === 'open' && t.alert_key)
      .reduce((m, t) => {
        const k = t.alert_key as string;
        m.set(k, (m.get(k) ?? 0) + 1);
        return m;
      }, new Map<string, number>())
  ).filter(([, n]) => n > 1);

  const openCount = threads.filter((t) => t.status === 'open').length;

  return (
    <div>
      <p className="eyebrow">chat s AI agenty</p>
      <h1 className="page-title">
        Zprávy
        {filter !== 'resolved' && openCount > 0 && (
          <span className="count-pill">{openCount} otevřených</span>
        )}
      </h1>
      {/* Migrace 045 (Albert 20. 10. 2026: Volající vidí stav jen u svých klientů): vlákno o klientovi vidí Volající jen
          u svého klienta, vlákna bez klienta jako dřív. ⚠ NAHRAZUJE „Vidíš zprávy o svých klientech a ty, které jsi
          založil nebo do kterých jsi psal“ (to by slibovalo i vlákno cizího klienta, do kterého kdysi psal). */}
      {!isOwner && (
        <p className="muted" style={{ marginTop: -6 }}>
          {people.length > 1
            ? 'Vidíš zprávy všech lidí; psát můžeš do svých, svých lidí a ke klientům, které smíš upravit (ostatní jsou jen ke čtení)'
            : 'Vidíš vlákna o svých klientech a vlákna bez klienta, která jsi založil nebo do kterých jsi psal'}
          . Hlášení o chodu automatizace chodí jen Albertovi.
        </p>
      )}

      {isSuper && (
        <LidePicker
          value={lideVyber}
          onChange={(v) => {
            setLideVyber(v);
            setSelectedId(null);
            setDetail(null);
          }}
          lide={lide}
          ja={session.user_id}
          popisek="Čí zprávy zobrazit"
          vychozi={VYBER_VSICHNI}
          className="lide-stranka"
        />
      )}

      {isSuper && (
        <FiltryZprav
          filtr={filtr}
          onFiltr={zmenFiltr}
          pocty={pocty}
          stranka="zpravy"
          zobrazeno={zobrazena.length}
          celkem={threads.length}
          stav={stavFiltru}
        />
      )}

      <ErrorBox>{error}</ErrorBox>

      <div className={`chat-layout${selectedId != null ? ' has-selection' : ''}`}>
        <div className="card chat-list-pane">
          <div className="chat-list-head">
            <div className="chat-list-toolbar">
              <div className="segmented chat-filter" role="group" aria-label="Stav vlákna">
                {(Object.keys(FILTER_LABELS) as Filter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    data-sfx="nav"
                    className={filter === f ? 'active' : ''}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {FILTER_LABELS[f]}
                  </button>
                ))}
              </div>
              <button className="pill-btn sm" onClick={() => setComposeOpen(true)}>
                <PlusIcon size={15} /> Nový chat
              </button>
            </div>
            <div className="chat-list-toolbar chat-scope-row">
              <span className="muted" style={{ fontSize: 13 }}>Téma</span>
              <div className="segmented chat-filter" role="group" aria-label="Téma vlákna">
                {(Object.keys(SCOPE_LABELS) as ScopeFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    data-sfx="nav"
                    className={scopeFilter === f ? 'active' : ''}
                    aria-pressed={scopeFilter === f}
                    onClick={() => setScopeFilter(f)}
                  >
                    {SCOPE_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>
            {alertGroups.map(([key, n]) => (
              <div className="info-box chat-bulk-resolve" key={key}>
                <span>
                  <b>{n}</b> otevřených vláken o téže poruše (<code>{key}</code>).
                  <br />
                  <span className="muted" style={{ fontSize: 12 }}>
                    Zavře jen systémová vlákna. Zpráv o konkrétních klientech se to netýká.
                  </span>
                </span>
                <button
                  className="pill-btn sm"
                  disabled={bulkBusy === key}
                  onClick={() => void resolveWholeAlert(key)}
                >
                  <CheckIcon size={14} /> {bulkBusy === key ? 'Řeším…' : `Vyřešit všech ${n}`}
                </button>
              </div>
            ))}
          </div>
          <div className="chat-list-scroll">
            {loading && <Spinner label="Načítám vlákna…" />}
            {/* filtry super admina (091): prázdný výsledek filtru není „žádná vlákna“ */}
            {!loading && threads.length > 0 && zobrazena.length === 0 && (
              <div className="empty-state" style={{ padding: '36px 12px' }} data-filtry-prazdne>
                {vysledek.ceka && !priznakyChyba ? (
                  <Spinner label="Načítám filtry…" />
                ) : (
                  <>
                    <h2 style={{ fontSize: 19 }}>Žádné vlákno neodpovídá filtrům</h2>
                    <p className="muted" style={{ fontSize: 14 }}>
                      {priznakyChyba || 'Zkus jiný filtr nebo ho zruš.'}
                    </p>
                  </>
                )}
              </div>
            )}
            {!loading && threads.length === 0 && (
              <div className="empty-state" style={{ padding: '36px 12px' }}>
                <div className="big-emoji"><InboxIcon size={44} /></div>
                <h2 style={{ fontSize: 19 }}>Žádná vlákna</h2>
                <p className="muted" style={{ fontSize: 14 }}>
                  {filter === 'resolved'
                    ? 'Zatím nic vyřešeného.'
                    : 'Agenti zatím nic nepotřebují. Paráda.'}
                </p>
              </div>
            )}
            {!loading &&
              zobrazena.map((t) => (
                <ThreadListItem
                  key={t.id}
                  t={t}
                  selected={t.id === selectedId}
                  onClick={() => openThread(t.id)}
                />
              ))}
          </div>
        </div>

        <ThreadView
          detail={detail}
          loading={detailLoading}
          onBack={() => {
            setSelectedId(null);
            setDetail(null);
          }}
          onSent={(d) => {
            setDetail(d);
            void loadThreads(true);
          }}
          onResolved={() => {
            setDetail((prev) =>
              prev ? { ...prev, thread: { ...prev.thread, status: 'resolved' } } : prev
            );
            void loadThreads(true);
          }}
        />
      </div>

      {composeOpen && (
        <ComposeModal
          onClose={() => setComposeOpen(false)}
          onCreated={(threadId) => {
            setComposeOpen(false);
            setSelectedId(threadId);
            void loadDetail(threadId);
            void loadThreads(true);
          }}
        />
      )}
    </div>
  );
}
