// Sdílený detail kontaktu (drawer) — používá AdminPage i stránka Moji klienti.
// Admin: editace (update_kontakt) — od migrace 024 jen u SVÝCH klientů (server posílá
// smi_upravit); u cizího kontaktu jen příznak a uvolnění zámku. Caller (readOnly): jen čtení.
// Všichni: „Označit jako mého klienta" (oznacit_za_sveho, migrace 024) u kontaktu, kterému
// sami volali a který je pořád ve frontě volání.
// Obě role: sekce "Vzkazy agentovi" — vlákna tohoto kontaktu + composer.
// Migrace 028: odznak segmentu vedle oboru a pod metadaty údaje architekta jen ke čtení.
// Každý řádek, který vrátí úprava, jde ven přes bezCizihoIco: osobní IČO cizího architekta
// (a IČO ateliéru, které se mu rovná) zůstane skryté i po označení klienta ([ALBERT 28], 032).
// ⚠ Migrace 045 (Albert 20. 10. 2026: Volající vidí stav jen u svých klientů): cizí kontakt Volajícího (skryto)
// má jen jméno a kontakt; detail mu ukáže jen ty a nápovědu, žádný stav, poznámky, příznak, zámek ani vlákna.
// NAHRAZUJE „u cizího kontaktu jen příznak a uvolnění zámku“ pro Volající (příznak a zámek cizího mění jen super admin).
// Migrace 050 (Albert 21. 10. 2026: „they should be able to plan a call for any client, Moji klienti or Kontakty“):
// tlačítko „Naplánovat hovor“ / „Přesunout hovor“ (sdílené okno ZavolatModal). Po recenzi 21. 10. 2026 Volající jen
// u svého klienta (cizímu kontaktu, ani volnému z fronty, hovor naplánovat nesmí), super admin komukoli a vybere, kdo zavolá.
// Migrace 060 (Albert 1. 11. 2026): u vlastního klienta přehled (PrehledPanel: fakta a text od automatizace, u otevřeného
// označení „Zavolal/a jsem“, super admin i „Zrušit označení“) a hvězda „velký zájem“ hned bez „Uložit změny“ (kdo smí
// upravit; ostatní jen odznak). Větev jenZaklad (cizí kontakt Volajícího) nemá ani jedno. Příznak `neodpovida` už nejde
// vybrat (nahradilo ho označení k zavolání).
// Migrace 061 (Albert 2. 11. 2026: „only the super admins will see this flag, but the callers don't need to see the [flag]“):
// příznak „Údaje z internetu“ (info_neoverene) Volající v detailu nevidí (panel příznaku dostane řádek přes priznakProRoli)
// a výběr druhu mu ho nenabízí; super admin a Albert beze změny.
// Migrace 062 (Albert 2. 11. 2026): v přehledu i bez označení „Zavolal/a jsem“ (PrehledPanel, DovolaniTlacitko). Menu stavů
// omezené (rozhodnutí D19, Albert 2. 11. 2026: „Limit it“; stavyVMenu v ui.tsx): Nabídnutou slevu nastavuje jen automatizace,
// Ozve se později a Archiv jen klientovi, který dostal návrh; stávající stav je v menu vždy. U Nekontaktovat, Nerelevantní
// a Odmítnuto se hovor neplánuje (tlačítko Naplánovat hovor není, hovorPlanovatSmi) a změna na ně řekne, že se čekající hovory
// zruší (zruší je server). Nové řádky poznámky dostane automatizace jako vzkaz agentovi (update_kontakt od 062, rozhodnutí D15:
// Albert 2. 11. 2026 „or in the notes, the automation actually reads it“); pod polem to stojí a vzkazy se po uložení načtou znovu.
// Přehled vedení úkol 12 (Albert 17. 11. 2026, D8): změna stavu na Odmítnuto u klienta, kterému odešel návrh, chce povinný
// výběr „Proč návrh odmítl“ (DuvodOdmitnuti). Stav se uloží napřed a beze změny (update_kontakt), důvod (odmitnuti_duvod_zapis)
// hned po něm; když se neuloží, stav zůstane uložený a detail řekne proč. Klient bez návrhu se na důvod neptá.
// Migrace 088 (Albert 29. 11. 2026: změna jediné věci, jen stav nebo jen poznámka, „99 % of the time can't be saved“, tlačítko
// má „some requirements“): super admin (i Albert) důvod změny stavu ani výběr „Proč návrh odmítl“ psát nemusí (obě pole
// „nepovinné“, vyplněné se uloží jako dřív); Volající dál ano, žádné nové právo. Výjimka (koordinátor S48 29. 11. 2026): firmu
// oboru na Mají zájem uloží i super admin jen s důvodem (z něj se počítá souhlas s e-mailem, bez něj by náhled firmě nikdy
// neodešel; věta u tlačítka to řekne, souhlasOboruZDuvodu v ui.tsx). Tlačítko Uložit změny je vypnuté JEN bez
// změny nebo při ukládání (⚠ NAHRAZUJE „disabled i bez povinného důvodu“ s vysvětlením jen v title, které na telefonu nikdo
// neviděl): co chybí, říká věta u tlačítka, dokud to chybí, a klik s chybějícím polem ukáže hlášku (role alert), pole posune
// do obrazu a zaměří (ulozeniChybi v ui.tsx).
// Migrace 089 (Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason. Keep the
// trade-firm zajem consent reason.“): důvod změny stavu nemusí ani Volající u svého klienta (⚠ NAHRAZUJE „Volající dál ano“
// z 088); povinný zůstává pro každého kromě Alberta jen u firmy oboru na Mají zájem (stavChceDuvod bez role). Výběr „Proč návrh
// odmítl“ Volajícímu zůstává povinný (statistika D8, ne důvod změny stavu). Kdo smí kterého klienta upravit, se pro Volající
// nemění (server: smi_upravit).
// Migrace 092 (Albert 30. 11. 2026, Pavlova žádost): pod tlačítky plného detailu „Moje poznámka (vidí ji i super admini)“ (SoukromaPoznamka): vlastní poznámka přihlášeného, super admin s plným přístupem pod ní i poznámky ostatních. Stávající
// Poznámky (vzkaz automatizaci, 062) beze změny; zúžený detail cizího kontaktu Volajícího (jenZaklad) ji nemá.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getApi,
  type ChatMessage,
  type FlagKind,
  type Kontakt,
  type KontaktStatus,
  type ThreadDetail,
  type ZavolatPolozka,
} from '../api';
import { audio } from '../audio';
import { useSession } from '../auth';
import { JINY_VOLAJICI, isSuperAdmin, roleLabel } from '../roles';
import { bezCizihoIco, icoVidi, rodinaOf, segmentOf } from '../segment';
import { nikaInfo } from '../obory';
import JejichWeb from './JejichWeb';
import {
  DUVOD_STAVU_NAPOVEDA,
  ErrorBox,
  FLAG_COLORS,
  FLAG_LABELS,
  HVEZDA_AUTOMATIZACE,
  HvezdaOdznak,
  STATUS_DUVOD_MAX,
  STATUS_LABELS,
  SegmentBadge,
  PhoneLinks,
  SKRYTO_NAPOVEDA,
  Spinner,
  StatusBadge,
  CENA_NA,
  cenaNezadana,
  cenaProServer,
  errMsg,
  flagHintDetail,
  formatDateTime,
  icoDph,
  jenZaklad,
  kontaktJmeno,
  obratArchitekta,
  formatKdyVeta,
  formatRelativne,
  pravidloPopisek,
  priznakProRoli,
  priznakVidi,
  stavChceDuvod,
  souhlasOboruZDuvodu,
  ulozeniChybi,
  VOLITELNE_FLAGS,
  STAVY_BEZ_HOVORU,
  ZMENA_RUSI_HOVORY,
  hovorPlanovatSmi,
  stavyVMenu,
  zmenenoKdy,
} from '../ui';
import DuvodOdmitnuti, {
  DUVOD_NEULOZEN,
  PRAZDNA_VOLBA,
  chceDuvod,
  // v detailu je duvodChybi už důvod změny stavu (migrace 059); migrace 088: výběr super admina nepovinný (duvodChybiPro)
  duvodChybiPro,
  fazeOdmitnuti,
  ulozDuvod,
  type VolbaDuvodu,
} from './DuvodOdmitnuti';
import { HvezdaPrepinac } from './Hvezda';
import PrehledPanel from './PrehledPanel';
import { usePeople } from './LidePicker';
import ZavolatModal from './ZavolatModal';
import { gmailOdkaz } from '../gmail';
import {
  AlarmIcon,
  CheckIcon,
  FlagIcon,
  GlobeIcon,
  MailIcon,
  MessageIcon,
  RocketIcon,
  SendIcon,
  XIcon,
} from '../icons';
import { useZobrazenyStav } from '../zobrazeni';
import { KontrolaOdpovediPanel, NavrhKarta, useKontrola } from './KontrolaOdpovedi';
import { ObjednavkaRadek } from './NavrhyNaMiru';
import { WebNaMiruOdznak, WebNaMiruPrepinac, obnovOdznaky } from './WebNaMiru';
import SoukromaPoznamka from './SoukromaPoznamka';
import { predaniNapoveda, predaniText } from './PredaniZnacka';
import { navrhProZpravu } from '../kontrola';
import type { NavrhKeKontrole } from '../api';

/**
 * Migrace 045, recenze 20. 10. 2026: Volající dostává řádky kolegů v poznámce jako „jiný volající“ a jsou pro něj
 * jen ke čtení; server uložení se změněným, smazaným nebo přesunutým řádkem kolegy odmítne (chyba se ukáže
 * v ErrorBox). Nápověda pod polem, ať to ví dřív, než uloží. Super admin a Albert jména vidí, nápovědu nedostanou.
 * Dvě recenze 20. 10. 2026: jen ke čtení je celý záznam kolegy (i řádky bez jména pod jeho hlavičkou) a hlavička s datem
 * smí nést jen vlastní jméno. Recenze 046 (20. 10. 2026): obyčejný řádek pod zápisem kolegy dostane při uložení vlastní
 * hlavičku s dnešním datem sám a prázdné řádky jdou přidat i smazat (⚠ NAHRAZUJE „obyčejný řádek hned za záznamem kolegy
 * začněte svou hlavičkou, jinak by patřil kolegovi“); hlavička je jen na začátku řádku.
 * Druhá recenze 046 (20. 10. 2026): hlavičkou je i „[datum …]“ za odrážkou nebo neviditelným znakem a jméno kolegy v ní
 * neprojde ani za čárkou (⚠ NAHRAZUJE „Řádek, který začíná hlavičkou s datem, pište jen se svým jménem.“).
 */
export const RADKY_KOLEGU_NAPOVEDA =
  'Řádky s „jiný volající“ psali kolegové: upravit, přesunout ani smazat je nejde, a to ani řádky bez jména, které stojí ' +
  'pod hlavičkou kolegy (patří k jeho záznamu). Připište nový řádek: obyčejný řádek pod zápisem kolegy dostane při ' +
  'uložení vaši hlavičku „[dnešní datum vaše jméno]“ sám. Prázdné řádky můžete přidat i smazat. Hlavičku s datem na ' +
  'začátku řádku (i za odrážkou) pište jen se svým jménem, bez jména kolegy, ani za čárkou.';
/**
 * Migrace 062 (rozhodnutí D15, Albert 2. 11. 2026: „every time there's something new in the messages for the agents or in the
 * notes, the automation actually reads it“): update_kontakt pošle nové řádky poznámky jako vzkaz „Poznámka (jméno): …“ do
 * vlákna kontaktu (dispečer z něj udělá chat job). Mazání a řádky kolegů ne.
 */
export const POZNAMKA_AUTOMATIZACE = 'Nové řádky, které do poznámky připíšeš, dostane po uložení automatizace jako vzkaz agentovi.';
export function maRadkyKolegu(text: string | null | undefined, role: string | null | undefined): boolean {
  return !isSuperAdmin(role) && /jiný volající/i.test(text ?? '');
}

/**
 * Dvě recenze 045 z 20. 10. 2026 (migrace 046): poznámka příznaku, který dal kolega (Volající ho vidí jako „jiný volající“),
 * je celá jeho, i řádky bez jména; server její úpravu nebo smazání odmítne, připsat nový řádek jde. Stejný druh
 * příznaku autora nemění, jiný druh zapíše za autora toho, kdo ukládá.
 * Druhá recenze 046 (20. 10. 2026; ⚠ NAHRAZUJE „jen pod ni připsat nový řádek“ bez dalšího): do poznámky příznaku kolegy
 * nejde nic vložit (ani před ni), řádek připsaný na konec dostane při uložení vlastní hlavičku a dokud příznak patří
 * kolegovi, je jen ke čtení jako zbytek jeho poznámky.
 */
export const PRIZNAK_KOLEGY_NAPOVEDA =
  'Příznak dal kolega: jeho poznámku příznaku upravit, smazat ani do ní nic vložit nejde, jen na konec připsat nový ' +
  'řádek. Ten dostane při uložení vaši hlavičku „[dnešní datum vaše jméno]“ a dokud příznak patří kolegovi, zůstane ' +
  'taky jen ke čtení.';
export function priznakKolegy(kontakt: Pick<Kontakt, 'flagged_by'>, role: string | null | undefined): boolean {
  return !isSuperAdmin(role) && kontakt.flagged_by === JINY_VOLAJICI;
}

/* ---------- červený příznak (migrace 005) ---------- */

/**
 * Panel příznaku. Volající ho vidí jen jako červenou cedulku s vysvětlením,
 * admin může příznak nasadit, přepsat nebo označit za vyřešený.
 */
function FlagPanel({
  kontakt,
  readOnly,
  onSaved,
}: {
  kontakt: Kontakt;
  readOnly: boolean;
  onSaved?: (updated: Kontakt) => void;
}) {
  const session = useSession();
  // migrace 061 (Albert 2. 11. 2026: „only the super admins will see this flag“): Volající „Údaje z internetu“ ve výběru nemá
  // (příznak, který by pak sám neviděl); skrytý příznak mu sem jde jako žádný (priznakProRoli níž) a „Označit klienta“ ho
  // nahradí jeho vlastním, jak 061 dovolí
  const jaSuper = isSuperAdmin(session.role);
  // migrace 060: starý příznak neodpovida vybrat nejde (server ho odmítne); úprava takového příznaku začne na „jine“
  const vychoziDruh = (k: FlagKind | null): FlagKind => (k && VOLITELNE_FLAGS.includes(k) ? k : 'jine');
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<FlagKind>(vychoziDruh(kontakt.flag_kind));
  const [note, setNote] = useState(kontakt.flag_note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setEditing(false);
    setKind(vychoziDruh(kontakt.flag_kind));
    setNote(kontakt.flag_note ?? '');
    setError('');
  }, [kontakt.id, kontakt.flag_kind, kontakt.flag_note]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await getApi().setFlag(session.token, kontakt.id, kind, note);
      audio.play('success');
      onSaved?.(updated);
      setEditing(false);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await getApi().clearFlag(session.token, kontakt.id);
      audio.play('success');
      onSaved?.(updated);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  const flagged = kontakt.flag_kind !== null && kontakt.flag_kind !== undefined;

  if (!flagged && (readOnly || editing === false)) {
    if (readOnly) return null;
    return (
      <button
        className="pill-btn sm flag-add-btn"
        onClick={() => setEditing(true)}
        style={{ marginTop: 12 }}
      >
        <FlagIcon size={14} /> Označit klienta
      </button>
    );
  }

  const color = flagged
    ? FLAG_COLORS[kontakt.flag_kind as FlagKind]
    : { bg: '#c0392b', fg: '#fdf6e9' };

  return (
    <div className="flag-panel" style={{ borderColor: color.bg }}>
      <div className="flag-panel-head" style={{ background: color.bg, color: color.fg }}>
        <FlagIcon size={16} />
        <strong>
          {flagged ? FLAG_LABELS[kontakt.flag_kind as FlagKind] : 'Označit klienta'}
        </strong>
      </div>

      {flagged && !editing && (
        <div className="flag-panel-body">
          <p className="flag-hint">{flagHintDetail(kontakt.flag_kind as FlagKind, readOnly, segmentOf(kontakt))}</p>
          {kontakt.flag_note && <p className="flag-note">{kontakt.flag_note}</p>}
          <p className="muted flag-meta">
            označil/a {kontakt.flagged_by || '—'}
            {kontakt.flagged_at ? ` · ${formatDateTime(kontakt.flagged_at)}` : ''}
          </p>
          {!readOnly && (
            <div className="flag-actions">
              <button className="pill-btn go sm" onClick={() => void clear()} disabled={busy}>
                <CheckIcon size={14} /> Vyřešeno
              </button>
              <button className="pill-btn sm" onClick={() => setEditing(true)} disabled={busy}>
                Upravit
              </button>
            </div>
          )}
        </div>
      )}

      {!readOnly && editing && (
        <div className="flag-panel-body">
          <div className="field">
            <label>Co je špatně</label>
            <select value={kind} onChange={(e) => setKind(e.target.value as FlagKind)}>
              {/* jen druhy, které přihlášený vidí (migrace 061: Volající bez „Údaje z internetu“) */}
              {VOLITELNE_FLAGS.map((f) =>
                priznakVidi(f, jaSuper) ? (
                  <option key={f} value={f}>
                    {FLAG_LABELS[f]}
                  </option>
                ) : null
              )}
            </select>
          </div>
          <div className="field">
            <label>Poznámka pro ostatní</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Napiš konkrétně, co u klienta chybí nebo není ověřené…"
            />
            {maRadkyKolegu(kontakt.flag_note, session.role) && (
              <p className="muted radky-kolegu" style={{ fontSize: 13.5, margin: '6px 0 0' }}>{RADKY_KOLEGU_NAPOVEDA}</p>
            )}
            {priznakKolegy(kontakt, session.role) && (
              <p className="muted priznak-kolegy" style={{ fontSize: 13.5, margin: '6px 0 0' }}>{PRIZNAK_KOLEGY_NAPOVEDA}</p>
            )}
          </div>
          <ErrorBox>{error}</ErrorBox>
          <div className="flag-actions">
            <button className="pill-btn go sm" onClick={() => void save()} disabled={busy}>
              {busy ? 'Ukládám…' : 'Uložit příznak'}
            </button>
            <button
              className="pill-btn sm"
              onClick={() => {
                setEditing(false);
                setKind(kontakt.flag_kind ?? 'jine');
                setNote(kontakt.flag_note ?? '');
              }}
              disabled={busy}
            >
              Zpět
            </button>
          </div>
        </div>
      )}

      {flagged && !editing && <ErrorBox>{error}</ErrorBox>}
    </div>
  );
}

/* ---------- Vzkazy agentovi (vlákna kontaktu + composer) ---------- */

/**
 * `obnova` (migrace 062): číslo, které detail zvedne po uložení poznámky; vzkazy se pak potichu načtou znovu (nové řádky
 * poznámky dostane automatizace jako vzkaz „Poznámka (jméno): …“ do vlákna kontaktu, rozhodnutí D15).
 */
function KontaktThreads({
  kontakt,
  canWrite,
  obnova = 0,
  navrhy,
  onNavrh,
}: {
  kontakt: Kontakt;
  canWrite: boolean;
  obnova?: number;
  /** kontrola odpovědí (migrace 083): návrhy e-mailů ke schválení, jen super admin; bublina žádosti se nahradí kartou */
  navrhy?: NavrhKeKontrole[];
  onNavrh?: () => void;
}) {
  const session = useSession();
  const [details, setDetails] = useState<ThreadDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const api = getApi();
        const all = await api.listThreads(session.token);
        const mine = all.filter((t) => t.kontakt_id === kontakt.id);
        const loaded = await Promise.all(mine.map((t) => api.getThread(session.token, t.id)));
        loaded.sort(
          (a, b) =>
            new Date(a.thread.created_at).getTime() - new Date(b.thread.created_at).getTime() ||
            a.thread.id - b.thread.id
        );
        setDetails(loaded);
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
    [session.token, kontakt.id]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // migrace 062: po uložení poznámky potichu znovu (vzkaz z poznámky se objeví bez zavření detailu)
  useEffect(() => {
    if (obnova > 0) void load(true);
  }, [obnova, load]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      const api = getApi();
      // poslední otevřené vlákno tohoto kontaktu — jinak založit nové
      // migrace 027: jen vlákno, do kterého smí psát (cizí je jen ke čtení)
      const open = details
        .filter((d) => d.thread.status === 'open' && d.thread.smi_psat !== false)
        .sort(
          (a, b) =>
            new Date(b.thread.last_message_at).getTime() -
              new Date(a.thread.last_message_at).getTime() || b.thread.id - a.thread.id
        )[0];
      if (open) {
        await api.postThreadMessage(session.token, open.thread.id, body, false);
      } else {
        // u architekta bez jména nese předmět studio (kontaktJmeno); #id jen, když není nic
        const komu = kontakt.name || kontakt.firma ? kontaktJmeno(kontakt) : `#${kontakt.id}`;
        const subject = `Vzkaz od ${session.display_name}: ${komu}`;
        await api.createThread(session.token, subject, body, kontakt.id);
      }
      audio.play('send');
      setDraft('');
      await load(true);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="drawer-chat">
      <div className="drawer-section-title">
        <MessageIcon size={14} /> Vzkazy agentovi
      </div>
      {loading ? (
        <Spinner label="Načítám vzkazy…" />
      ) : details.length === 0 ? (
        <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
          Zatím žádné vzkazy k tomuto kontaktu. Napiš první — založí se nové vlákno.
        </p>
      ) : (
        details.map((d) => (
          <div key={d.thread.id} className="drawer-thread">
            <div className="drawer-thread-head">
              <span className="drawer-thread-subject">{d.thread.subject}</span>
              <span className={`badge ${d.thread.status === 'open' ? 'yellow' : 'neutral'}`}>
                {d.thread.status === 'open' ? 'otevřeno' : 'vyřešeno'}
              </span>
            </div>
            {d.messages.map((m: ChatMessage) => {
              const nv = navrhProZpravu(navrhy, m);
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
                          onNavrh?.();
                          void load(true);
                        }}
                      />
                    ) : (
                      m.body
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}
      <ErrorBox>{error}</ErrorBox>
      {canWrite ? (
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
            placeholder="Napiš vzkaz agentovi… (Enter odešle, Shift+Enter nový řádek)"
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
      ) : (
        <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
          Vzkazy agentovi k tomuhle kontaktu píše ten, kdo mu volá, jeho super admin nebo Albert.
        </p>
      )}
    </div>
  );
}

/* ---------- údaje architekta (migrace 028), jen ke čtení ---------- */

/**
 * Studio, město, IČO a DPH osobně i studia zvlášť (zdroj čísla od migrace 043 ne; docs/ARCHITEKTI.md
 * 9.6). Osobní IČO, které server v seznamu neposlal (klíč chybí, [ALBERT 28]), je
 * „skryto", ne „nezjištěno". Volajícímu (icoVidi false) žádné IČO ani poznámku o DPH studia,
 * jen řádek „obrat“ podle DPH jako na kartě ve volání (Albert 3. 10. 2026, migrace 038;
 * ⚠ NAHRAZUJE „IČO osobně: skryto“ a „IČO studia“ pro volající).
 */
function ArchitektUdaje({ kontakt, icoVidi: vidi }: { kontakt: Kontakt; icoVidi: boolean }) {
  const skryto = !Object.prototype.hasOwnProperty.call(kontakt, 'ico_osobni');
  const nezjisteno = <span className="muted">nezjištěno</span>;
  if (!vidi) {
    return (
      <div className="arch-udaje">
        <p className="meta-line">studio: {kontakt.firma || nezjisteno}</p>
        <p className="meta-line">město: {kontakt.mesto || nezjisteno}</p>
        <p className="meta-line">obrat: {obratArchitekta(kontakt.dph_osobni, kontakt.dph_firma) ?? nezjisteno}</p>
        <WebArchitekta kontakt={kontakt} />
      </div>
    );
  }
  return (
    <div className="arch-udaje">
      <p className="meta-line">studio: {kontakt.firma || nezjisteno}</p>
      <p className="meta-line">město: {kontakt.mesto || nezjisteno}</p>
      <p className="meta-line">
        IČO osobně:{' '}
        {skryto ? (
          <span className="muted" title="Osobní IČO vidí v seznamech jen ten, kdo kontakt smí upravit.">
            skryto
          </span>
        ) : (
          icoDph(kontakt.ico_osobni, kontakt.dph_osobni) ?? nezjisteno
        )}
      </p>
      <p className="meta-line">
        IČO studia: {icoDph(kontakt.ico_firma, kontakt.dph_firma) ?? nezjisteno}
        {kontakt.ico_firma && <> (DPH studia neříká nic o DPH architekta)</>}
      </p>
      <WebArchitekta kontakt={kontakt} />
    </div>
  );
}

/**
 * Web architekta v detailu (migrace 100, Albert 1. 12. 2026: „the grades should work the same way as they work for the
 * trades“): tentýž panel „jejich web“ jako u firmy oboru a na kartě hovoru (odkaz, hodnocení webu A až F, věta o stavu,
 * nejvýš dvě věty o nedostatcích, den kontroly). Jen u architekta, který web má; bez webu nic (jako dřív). Odkaz na web
 * je jen tady (řádek s odkazem nahoře detailu je od 100 jen u chaty; ⚠ NAHRAZUJE holý odkaz na web architekta).
 */
function WebArchitekta({ kontakt }: { kontakt: Kontakt }) {
  if (!(kontakt.web ?? '').trim()) return null;
  return (
    <div className="meta-line">
      jejich web:
      <JejichWeb kontakt={kontakt} />
    </div>
  );
}

/* ---------- údaje firmy oboru (migrace 064, návrh oborů 6.4), jen ke čtení ---------- */

/**
 * Obchodní jméno, IČO podle role (icoVidi: jen admin a super admin, volajícímu server IČO neposílá), město, štítek niky
 * a tentýž panel „jejich web“ jako na kartě hovoru (hodnocení, stav, nedostatky, sociální odkaz). Hodnocení, stav
 * a priorita jsou importní data a nejdou upravit (nejsou v update_kontakt). Právní jméno, kraj a kontaktní roli server
 * appce zatím neposílá (obor_udaje čtou jen workery), proto tu nejsou.
 */
function OborUdaje({ kontakt, icoVidi: vidi }: { kontakt: Kontakt; icoVidi: boolean }) {
  const nezjisteno = <span className="muted">nezjištěno</span>;
  const nika = nikaInfo(segmentOf(kontakt));
  return (
    <div className="obor-udaje">
      <p className="meta-line">firma: {kontakt.firma || nezjisteno}</p>
      {kontakt.name && kontakt.firma && kontakt.name !== kontakt.firma && <p className="meta-line">ptej se na: {kontakt.name}</p>}
      <p className="meta-line">obor: {nika?.nazev_jednotne ?? segmentOf(kontakt)}</p>
      <p className="meta-line">město: {kontakt.mesto || nezjisteno}</p>
      {vidi && <p className="meta-line">IČO: {kontakt.ico_firma || kontakt.ico_osobni || nezjisteno}</p>}
      <div className="meta-line">
        jejich web:
        <JejichWeb kontakt={kontakt} />
      </div>
    </div>
  );
}

/* ---------- naplánovat hovor (migrace 050, Albert 21. 10. 2026) ---------- */

/**
 * Okno „Naplánovat hovor“, a když kontakt čekající hovor má, „Přesunout hovor“ (zavolat_presunout, po recenzi 21. 10. 2026):
 * předvybraný ten, kdo hovor má, předvyplněná poznámka; super admin smí vybrat jiného. Lidi pro výběr „Kdo zavolá“
 * (all_stats) se načtou, jen když okno otevře super admin.
 */
function NaplanovatOkno({
  kontakt,
  hovor,
  onZavrit,
  onHotovo,
}: {
  kontakt: Kontakt;
  /** čekající hovor kontaktu (zavolat_kontaktu): okno ho přesune */
  hovor: ZavolatPolozka | null;
  onZavrit: () => void;
  onHotovo: (veta: string) => void;
}) {
  const session = useSession();
  const jaSuper = isSuperAdmin(session.role);
  const people = usePeople(); // Volajícímu prázdné (usePeople volá all_stats jen za super admina)
  const lide = people
    .filter((p) => p.active || p.user_id === hovor?.user_id)
    .map((p) => ({ user_id: p.user_id, display_name: p.display_name, popis: p.user_id === session.user_id ? '' : roleLabel(p.role) }));
  // výchozí „Kdo zavolá“: u přesunu ten, kdo hovor má; jinak ten, kdo kontaktu volá (super admin jméno vidí), jinak přihlášený
  const volajici = people.find((p) => p.display_name === kontakt.last_caller)?.user_id ?? null;
  return (
    <ZavolatModal
      titulek={hovor ? 'Přesunout hovor' : 'Naplánovat hovor'}
      komu={kontaktJmeno(kontakt)}
      uvod={<p style={{ margin: 0 }}>Hovor se objeví v kalendáři a v den hovoru appka připomene, komu a kdy zavolat.</p>}
      vychoziKdy={hovor?.kdy ?? null}
      vychoziPoznamka={hovor?.poznamka ?? null}
      lide={jaSuper ? lide : []}
      vychoziKdo={hovor ? hovor.user_id : volajici}
      jaId={session.user_id}
      potvrdit={hovor ? 'Přesunout' : 'Naplánovat'}
      onZavrit={onZavrit}
      onUlozit={async (v) => {
        const z = hovor
          ? await getApi().zavolatPresunout(session.token, hovor.id, v.kdy, v.poznamka, jaSuper ? v.userId ?? session.user_id : null)
          : await getApi().zavolatNaplanovat(session.token, kontakt.id, v.kdy, v.poznamka, v.userId);
        audio.play('success');
        onHotovo(`Hovor je ${hovor ? 'přesunutý' : 'naplánovaný'}: ${z.muj ? 'zavoláš' : `zavolá ${z.volajici ?? ''}`} ${formatKdyVeta(z.kdy)}.`);
      }}
    />
  );
}

/**
 * Blok v detailu: čekající hovor kontaktu (zavolat_kontaktu při otevření: kdy, kdo, poznámka) a tlačítko Naplánovat
 * nebo Přesunout hovor. Po recenzi 21. 10. 2026 (⚠ NAHRAZUJE „v obou variantách, rozhodne server“): Volající jen u svého
 * klienta (server mu cizí kontakt naplánovat nedovolí, kontakt z fronty přeplánuje při hovoru); super admin u každého.
 * Server bez migrace 050 RPC nezná: blok pak hovor jen neukáže.
 */
function ZavolatBlok({ kontakt }: { kontakt: Kontakt }) {
  const session = useSession();
  const smi = isSuperAdmin(session.role) || kontakt.je_muj === true;
  // migrace 062 (D19): u Nekontaktovat, Nerelevantní a Odmítnuto se hovor neplánuje (server zavolat_naplanovat odmítne);
  // starší čekající hovor zůstane vidět, přesunout nebo zrušit jde v kalendáři
  const planovat = hovorPlanovatSmi(kontakt);
  const [hovor, setHovor] = useState<ZavolatPolozka | null>(null);
  const [otevreno, setOtevreno] = useState(false);
  const [hotovo, setHotovo] = useState('');
  const posledni = useRef(0);
  const nacti = useCallback(() => {
    const muj = ++posledni.current;
    getApi()
      .zavolatKontaktu(session.token, kontakt.id)
      .then((z) => {
        if (muj === posledni.current) setHovor(z);
      })
      .catch(() => {
        if (muj === posledni.current) setHovor(null);
      });
  }, [session.token, kontakt.id]);
  useEffect(() => {
    setOtevreno(false);
    setHotovo('');
    setHovor(null);
    if (smi) nacti();
  }, [smi, nacti]);
  if (!smi || (!planovat && !hovor)) return null;
  return (
    <div className="zavolat-blok">
      {hovor && (
        <p className="zavolat-blok-hovor">
          <AlarmIcon size={15} /> Naplánovaný hovor {formatKdyVeta(hovor.kdy)} ({formatRelativne(hovor.kdy)}) · volá{' '}
          {hovor.muj ? 'ty' : hovor.volajici ?? '—'}
          {hovor.poznamka ? ` · ${hovor.poznamka}` : ''}
        </p>
      )}
      {hotovo && <div className="info-box zavolat-blok-hotovo">{hotovo}</div>}
      {planovat && (
        <button type="button" className="pill-btn sm tag zavolat-naplanovat" onClick={() => setOtevreno(true)}>
          <AlarmIcon size={14} /> {hovor ? 'Přesunout hovor' : 'Naplánovat hovor'}
        </button>
      )}
      {otevreno && planovat && (
        <NaplanovatOkno
          kontakt={kontakt}
          hovor={hovor}
          onZavrit={() => setOtevreno(false)}
          onHotovo={(veta) => {
            setOtevreno(false);
            setHotovo(veta);
            nacti();
          }}
        />
      )}
    </div>
  );
}

/* ---------- drawer ---------- */

export default function KontaktDrawer({
  kontakt,
  onClose,
  onSaved: predatStrance,
  readOnly = false,
  onDovolano,
}: {
  kontakt: Kontakt;
  onClose: () => void;
  onSaved?: (updated: Kontakt) => void;
  readOnly?: boolean;
  /**
   * Migrace 060: po zápisu hovoru s označeným klientem nebo zrušení označení v přehledu. Stránka detail zavře, načte
   * seznam znovu a ukáže větu (stav i poznámku mohl změnit server, rozepsaný detail by je ukazoval staré).
   */
  onDovolano?: (veta: string) => void;
}) {
  const session = useSession();
  const drawer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    drawer.current?.querySelector<HTMLButtonElement>('.drawer-close')?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  // Bez masky seznamu vrací řádek jen oznacit_za_sveho (volajícímu od 037 bez IČO architekta);
  // set_flag, clear_flag a update_kontakt osobní IČO tomu, kdo kontakt nesmí upravit, neposílají
  // (028, IČO ateliéru od 036). bezCizihoIco je
  // pojistka pro oznacit_za_sveho a pro server před migrací 036: stránka (a seznam, do kterého
  // řádek vloží) dostane osobní IČO jen, když kontakt smí upravit (audit APP-5).
  const onSaved = (updated: Kontakt) => predatStrance?.(bezCizihoIco(updated));
  const [status, setStatus] = useState<KontaktStatus>(kontakt.status);
  // Migrace 071 (Albert 17. 11. 2026): zobrazený stav přihlášeného u tohohle kontaktu (src/zobrazeni.ts), jen popisek;
  // hodnota v menu a uložení zůstávají skutečný stav (kontakt.status)
  const zobrazeny = useZobrazenyStav(kontakt.id, kontakt.status);
  // Migrace 059 (Albert 30. 10. 2026): změna stavu chce krátký důvod (server ho bez něj odmítne). ⚠ Migrace 088 (Albert
  // 29. 11. 2026): Albert ani super admin ho mít nemusí (pole „nepovinné“), Volající ano (NAHRAZUJE „Albert ho mít nemusí“);
  // super admin ale ano u firmy oboru měněné na Mají zájem (z důvodu se počítá souhlas s e-mailem, koordinátor S48).
  // ⚠ Migrace 089 (Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason“): důvod
  // nemusí ani Volající (NAHRAZUJE „Volající ano“ z 088); povinný je pro každého kromě Alberta jen u firmy oboru na Mají zájem.
  // Pole se ukáže, jen když se stav v rozbalovacím seznamu změní; napsaný důvod jde serveru jako status_duvod.
  const [duvod, setDuvod] = useState('');
  const stavZmenen = status !== kontakt.status;
  const souhlasOboru = souhlasOboruZDuvodu(status, segmentOf(kontakt));
  const duvodPovinny = stavChceDuvod(session.user_id, status, segmentOf(kontakt));
  const duvodChybi = stavZmenen && duvodPovinny && duvod.trim() === '';
  // Přehled vedení úkol 12 (D8): proč klient s návrhem web nechce, jen při změně na Odmítnuto (bez návrhu se neptá).
  // ⚠ Migrace 088: super admin (i Albert) ho vybrat nemusí, vybraný se uloží jako dřív; Volající dál povinně. Migrace 089
  // (důvod změny stavu Volající psát nemusí) tenhle výběr nemění: je to statistika Přehledu vedení (D8), ne důvod změny stavu,
  // a Volajícímu zůstává povinný (jedno kliknutí, i „Neřekl proč“); co chybí, řekne věta u tlačítka
  const [volbaDuvodu, setVolbaDuvodu] = useState<VolbaDuvodu>(PRAZDNA_VOLBA);
  const ptatSeNaDuvod = status === 'odmitnuto' && kontakt.status !== 'odmitnuto' && chceDuvod(kontakt);
  const odmitnutiPovinne = !isSuperAdmin(session.role);
  const coChybiVOdmitnuti = ptatSeNaDuvod ? duvodChybiPro(volbaDuvodu, odmitnutiPovinne) : null;
  const chybiDuvodOdmitnuti = coChybiVOdmitnuti !== null;
  // migrace 088: co chybí k uložení (věta u tlačítka); klik s chybějícím polem ji ukáže jako hlášku a pole zaměří
  const chybi = ulozeniChybi({
    duvodStavu: duvodChybi,
    odmitnuti: coChybiVOdmitnuti,
    poleOdmitnuti: volbaDuvodu.duvod ? 'detail-duvod-text' : 'detail-duvod-vyber',
    souhlasOboru,
  });
  const [kliknutoChybi, setKliknutoChybi] = useState(false);
  const nicNechybi = chybi === null;
  useEffect(() => {
    if (nicNechybi) setKliknutoChybi(false);
  }, [nicNechybi]);
  const [email, setEmail] = useState(kontakt.email ?? '');
  const [note, setNote] = useState(kontakt.note ?? '');
  const [cenaWeb, setCenaWeb] = useState(kontakt.cena_web ?? '');
  const [cenaHosting, setCenaHosting] = useState(kontakt.cena_hosting ?? '');
  const [rating, setRating] = useState(kontakt.rating ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);
  // migrace 062 (D15): po uložení poznámky se vzkazy agentovi načtou znovu (nové řádky v nich má automatizace)
  const [obnovaVlaken, setObnovaVlaken] = useState(0);
  // kontrola odpovědí (migrace 083): jen super admin dostane přepínač a karty návrhů (useKontrola jinak nic nenačte)
  const kontrola = useKontrola(kontakt.id, obnovaVlaken);
  // migrace 119: objednávka webů na míru klienta sama označí Web na míru a zapne kontrolu odpovědí a označení člověkem ji ukončí,
  // takže se po změně jednoho načte znovu i druhé (starý nezaškrtnutý přepínač by sváděl k označení, které weby zruší)
  const [verzeWebu, setVerzeWebu] = useState(0);
  const [verzeObjednavky, setVerzeObjednavky] = useState(0);

  // Obsah kontaktu (stav, e-mail, ceny, poznámku) smí měnit jen ten, komu kontakt patří,
  // jeho super admin a Albert — rozhoduje server (smi_upravit, migrace 024). Příznak
  // a zámek smí super admin u každého kontaktu, Volající jen u svého klienta, proto se `readOnly` pro ně nemění.
  // ⚠ NAHRAZUJE „Příznak a zámek smí admin u každého kontaktu“ (migrace 045, Albert 20. 10. 2026): cizí kontakt
  // Volajícího sem nedojde (detail jde přes jenZaklad níž, bez příznaku a zámku), `cizi` je tu jen u super admina.
  const cizi = !readOnly && kontakt.smi_upravit === false;
  const obsahJenCteni = readOnly || cizi;
  // „Označit jako mého klienta": volal mu (je_muj bez toho, aby byl last_caller) a kontakt
  // je ve frontě volání. Stav ani fronta se tím nemění (server to hlídá sám).
  const lzeOznacit =
    kontakt.je_muj === true &&
    kontakt.last_caller !== session.display_name &&
    (kontakt.status === 'nekontaktovano' || kontakt.status === 'nedovolano');

  const claim = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await getApi().claimKontakt(session.token, kontakt.id);
      audio.play('success');
      onSaved?.(updated);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  const dirty =
    status !== kontakt.status ||
    email !== (kontakt.email ?? '') ||
    note !== (kontakt.note ?? '') ||
    cenaWeb !== (kontakt.cena_web ?? '') ||
    cenaHosting !== (kontakt.cena_hosting ?? '') ||
    rating !== (kontakt.rating ?? '');

  const save = async () => {
    // migrace 088 (Albert 29. 11. 2026): tlačítko nebývá potichu vypnuté; když něco povinného chybí, hláška u tlačítka a pole
    // se posune do obrazu a zaměří (nic se neodešle)
    if (chybi) {
      setKliknutoChybi(true);
      audio.play('error');
      const pole = document.getElementById(chybi.pole);
      if (pole) {
        pole.scrollIntoView({ block: 'center' });
        pole.focus({ preventScroll: true });
      }
      return;
    }
    const patch: Record<string, unknown> = {};
    if (status !== kontakt.status) {
      patch.status = status;
      // migrace 059: důvod jen ke změně stavu (status_duvod bez status server odmítne)
      if (duvod.trim()) patch.status_duvod = duvod.trim();
    }
    if (email !== (kontakt.email ?? '')) patch.email = email.trim() || null;
    if (note !== (kontakt.note ?? '')) patch.note = note || null;
    // migrace 051 (po revizi DB 22. 10. 2026): prázdné nebo zástupné pole („n/a“, „x“, „0“) = null, ne text „n/a“;
    // update_kontakt uloží, co dostane
    if (cenaWeb !== (kontakt.cena_web ?? '')) patch.cena_web = cenaProServer(cenaWeb);
    if (cenaHosting !== (kontakt.cena_hosting ?? '')) patch.cena_hosting = cenaProServer(cenaHosting);
    if (rating !== (kontakt.rating ?? '')) patch.rating = rating;
    if (Object.keys(patch).length === 0) return;
    // úkol 12 (D8): fáze ze stavu PŘED změnou (po uložení už je Odmítnuto); super admin bez výběru nic neuloží (ulozDuvod)
    const duvodPoUlozeni = ptatSeNaDuvod && 'status' in patch ? { faze: fazeOdmitnuti(kontakt.status), volba: volbaDuvodu } : null;
    setBusy(true);
    setError('');
    try {
      const updated = await getApi().updateKontakt(session.token, kontakt.id, patch);
      audio.play('success');
      onSaved?.(updated);
      // úkol 12 (D8): důvod odmítnutí až po uloženém stavu; chyba stav nevrací, jen se ukáže
      if (duvodPoUlozeni) {
        const neulozen = await ulozDuvod(getApi(), session.token, kontakt.id, duvodPoUlozeni.faze, duvodPoUlozeni.volba);
        if (neulozen) {
          setError(`Stav je uložený. ${DUVOD_NEULOZEN} ${neulozen}`);
          audio.play('error');
        }
        setVolbaDuvodu(PRAZDNA_VOLBA);
      }
      // server vrátí uloženou poznámku: obyčejný řádek pod zápisem kolegy v ní už má vlastní hlavičku (recenze 046),
      // pole ji ukáže hned a uložení se nezdá rozpracované
      if ('note' in patch) setNote(updated.note ?? '');
      if ('note' in patch) setObnovaVlaken((n) => n + 1);
      // napsané „n/a“ se uložilo jako null: pole ukáže uloženou cenu (prázdné s nápovědou „n/a“), ne rozepsaný text
      if ('cena_web' in patch) setCenaWeb(updated.cena_web ?? '');
      if ('cena_hosting' in patch) setCenaHosting(updated.cena_hosting ?? '');
      if ('status' in patch) setDuvod('');
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  const clearLock = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await getApi().updateKontakt(session.token, kontakt.id, { clear_lock: true });
      audio.play('success');
      onSaved?.(updated);
    } catch (e) {
      setError(errMsg(e));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  // Cizí kontakt Volajícího (migrace 045, Albert 20. 10. 2026): jen jméno a kontakt, nic o průběhu webu
  if (jenZaklad(kontakt)) {
    return (
      <>
        <div className="drawer-scrim" onClick={onClose} />
        <div ref={drawer} role="dialog" aria-label={kontaktJmeno(kontakt)} className="drawer drawer-skryto">
          <button className="drawer-close" onClick={onClose} aria-label="Zavřít">
            <XIcon size={20} />
          </button>
          <p className="eyebrow">kontakt #{kontakt.id}</p>
          <h2>{kontaktJmeno(kontakt)} <WebNaMiruOdznak kontaktId={kontakt.id} /></h2>
          <p className="meta-line">
            <PhoneLinks phone={kontakt.phone} />
            {kontakt.obor && kontakt.obor !== segmentOf(kontakt) ? ` · obor: ${kontakt.obor}` : ''} <SegmentBadge kontakt={kontakt} />
          </p>
          {kontakt.web && rodinaOf(segmentOf(kontakt)) === 'chata' && (
            <p className="meta-line">
              <GlobeIcon size={15} />{' '}
              <a href={kontakt.web} target="_blank" rel="noreferrer">
                {kontakt.web}
              </a>
            </p>
          )}
          {/* e-mail jen, když ho server poslal (migrace 048, audit soukromí 20. 10. 2026): u cizí chaty ne, chata ho má skoro
              jen po zájmu v hovoru; u architekta (veřejný import) a na kartě, kterou Volající právě volá, ano */}
          {'email' in kontakt && <p className="meta-line">e-mail: {kontakt.email || '—'}</p>}
          {segmentOf(kontakt) === 'architekt' && <ArchitektUdaje kontakt={kontakt} icoVidi={icoVidi(session.role)} />}
          {rodinaOf(segmentOf(kontakt)) === 'obor' && <OborUdaje kontakt={kontakt} icoVidi={icoVidi(session.role)} />}
          <div className="info-box skryto-box">{SKRYTO_NAPOVEDA}</div>
          <ZavolatBlok kontakt={kontakt} />
          <button className="pill-btn" onClick={onClose}>
            Zavřít
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <div ref={drawer} role="dialog" aria-label={kontaktJmeno(kontakt)} className="drawer">
        <button className="drawer-close" onClick={onClose} aria-label="Zavřít">
          <XIcon size={20} />
        </button>
        <p className="eyebrow">kontakt #{kontakt.id}</p>
        <h2>{kontaktJmeno(kontakt)} <WebNaMiruOdznak kontaktId={kontakt.id} /></h2>
        <p className="meta-line">
          <PhoneLinks phone={kontakt.phone} />{kontakt.obor && kontakt.obor !== segmentOf(kontakt) ? ` · obor: ${kontakt.obor}` : ''}{' '}
          <SegmentBadge kontakt={kontakt} />
        </p>
        <p className="meta-line">
          {/* migrace 057: změněno = poslední změna jako sloupec Změněno v seznamu (z něj, jinak updated_at) */}
          naposledy volal/a: {kontakt.last_caller || '—'}
          {/* migrace 106 (Albert 5. 12. 2026): klient Volajícího bez přístupu, čí byl a kdy přešel k super adminovi */}
          {predaniText(kontakt) ? <> · <span className="predani-text" title={predaniNapoveda(kontakt) ?? undefined}>{predaniText(kontakt)}</span></> : null}
          {' '}· změněno {formatDateTime(zmenenoKdy(kontakt))}
        </p>
        {kontakt.web && rodinaOf(segmentOf(kontakt)) === 'chata' && (
          <p className="meta-line">
            <GlobeIcon size={15} />{' '}
            <a href={kontakt.web} target="_blank" rel="noreferrer">
              {kontakt.web}
            </a>
          </p>
        )}
        {kontakt.live_url && (
          <p className="meta-line">
            <RocketIcon size={15} /> nový web:{' '}
            <a href={kontakt.live_url} target="_blank" rel="noreferrer">
              {kontakt.live_url}
            </a>
          </p>
        )}
        {/* migrace 119 (Albert 24. 12. 2026): weby na míru klienta A nebo s hvězdou; jen se zapnutým přepínačem a s objednávkou. Klíč
            není samotné číslo klienta: to má v tomhle rodiči soukromá poznámka a React by řádek zdvojil */}
        <ObjednavkaRadek
          key={`weby-${kontakt.id}`}
          kontakt={kontakt}
          verze={verzeWebu}
          onZmena={() => {
            setVerzeObjednavky((n) => n + 1);
            obnovOdznaky(session.token);
            void kontrola.nacti();
          }}
        />
        {/* 13. 11. 2026 (Albert: „a link to the email conversation which the automation is having with them“, volba „Gmail
            link only“ a „the Gmail link should be only visible to the super admins“): hledání adres klienta v Gmailu
            automatizace (src/gmail.ts); otevře se jen tomu, kdo je do domovwebu@gmail.com přihlášený */}
        {isSuperAdmin(session.role) && gmailOdkaz(kontakt) && (
          <p className="meta-line gmail-odkaz">
            <MailIcon size={15} /> e-maily:{' '}
            <a href={gmailOdkaz(kontakt) ?? undefined} target="_blank" rel="noreferrer">
              celá konverzace v Gmailu
            </a>
          </p>
        )}
        {segmentOf(kontakt) === 'architekt' && <ArchitektUdaje kontakt={kontakt} icoVidi={icoVidi(session.role)} />}
        {rodinaOf(segmentOf(kontakt)) === 'obor' && <OborUdaje kontakt={kontakt} icoVidi={icoVidi(session.role)} />}
        {/* migrace 045: cizí zámek Volající dostane jen jako zamceno, bez toho, kdo kartu volá */}
        {!readOnly && (kontakt.zamceno ?? kontakt.lock_by !== null) && (
          <div className="info-box">
            Kontakt je zamčený{kontakt.lock_by !== null ? ` (volající id ${kontakt.lock_by})` : ''}.{' '}
            <button className="pill-btn sm" onClick={() => void clearLock()} disabled={busy}>
              Uvolnit zámek
            </button>
          </div>
        )}

        {lzeOznacit && (
          <div className="info-box">
            Tomuhle kontaktu jsi volal/a. Když se ti ozval zpátky, můžeš si ho označit jako svého
            klienta — zůstane ve frontě volání, jen se u něj zapíše, že je tvůj.{' '}
            <button className="pill-btn sm" onClick={() => void claim()} disabled={busy}>
              Označit jako mého klienta
            </button>
          </div>
        )}

        <ZavolatBlok kontakt={kontakt} />

        {/* migrace 060: přehled jen u vlastního klienta (tahle větev; cizí kontakt Volajícího jde výš přes jenZaklad) */}
        <PrehledPanel
          kontakt={kontakt}
          smiZapsat
          onDovolano={(veta) => {
            if (onDovolano) onDovolano(veta);
            else onClose();
          }}
        />

        {/* migrace 061: příznak „Údaje z internetu“ jen super adminovi (Volajícímu jako bez příznaku, pojistka k serveru) */}
        <FlagPanel kontakt={priznakProRoli(kontakt, isSuperAdmin(session.role))} readOnly={readOnly} onSaved={onSaved} />

        {cizi && (
          <p className="muted" style={{ fontSize: 13.5, margin: '12px 0 0' }}>
            Tohle není tvůj klient — stav, e-mail, ceny a poznámky mu upravuje ten, kdo mu volá,
            jeho super admin nebo Albert. Příznak a zámek tu měnit můžeš.
          </p>
        )}
        {/* ⚠ Věta „Příznak a zámek tu měnit můžeš“ platí od migrace 045 jen super adminovi: cizí kontakt Volajícího
            jde výš přes jenZaklad (bez příznaku a zámku), sem se dostane jen super admin u kontaktu, který upravit nesmí. */}

        {obsahJenCteni ? (
          <>
            <p className="meta-line" style={{ marginTop: 14 }}>
              status: <StatusBadge status={kontakt.status} kontaktId={kontakt.id} />
              {kontakt.rating && (
                <>
                  {' '}
                  · známka: <span className="badge rating">{kontakt.rating}</span>
                </>
              )}
              {/* migrace 060: hvězda jen ke čtení (měnit ji smí, kdo smí upravit obsah) */}
              {kontakt.hvezda_at && (
                <>
                  {' '}
                  · <HvezdaOdznak kontakt={kontakt} /> velký zájem{kontakt.hvezda_kdo === HVEZDA_AUTOMATIZACE ? ' (od automatizace)' : ''}
                </>
              )}
            </p>
            <p className="meta-line">e-mail: {kontakt.email || '—'}</p>
            {/* migrace 051 (Albert 22. 10. 2026): nedohodnutá cena (prázdná nebo zástupná „Xx“, „-“) = „n/a“, jinak text,
                jak ho kdo zapsal (⚠ NAHRAZUJE pomlčku, která zástupné výplně ukazovala doslova) */}
            <p className="meta-line cena-radek">
              cena webu: {cenaNezadana(kontakt.cena_web) ? CENA_NA : kontakt.cena_web} · cena hostingu:{' '}
              {cenaNezadana(kontakt.cena_hosting) ? CENA_NA : kontakt.cena_hosting}
            </p>
            {kontakt.note && (
              <div className="field">
                <label>Poznámky</label>
                <div className="drawer-note-ro">{kontakt.note}</div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="field" style={{ marginTop: 14 }}>
              <label>Status</label>
              {/* migrace 062 (D19): jen stavy, které člověk smí nastavit (stávající vždy) */}
              <select value={status} onChange={(e) => setStatus(e.target.value as KontaktStatus)}>
                {stavyVMenu(kontakt).map((s) => (
                  // migrace 071: stávající (skutečný) stav nese popisek zobrazeného stavu, položka se stejným popiskem se
                  // neukáže dvakrát; hodnota je skutečný stav, takže uložení beze změny stav nemění
                  s !== kontakt.status && s === zobrazeny ? null : (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s === kontakt.status ? zobrazeny : s]}
                    </option>
                  )
                ))}
              </select>
            </div>
            {/* úkol 12 (Albert 17. 11. 2026, D8): proč klient s návrhem web nechce, povinně (bez návrhu se neptá);
                migrace 088: super admin nepovinně (povinne), po kliku s chybějícím výběrem zvýrazněné (chybi) */}
            {ptatSeNaDuvod && (
              <div className={kliknutoChybi && chybiDuvodOdmitnuti ? 'duvod-odmitnuti-obal chybi' : 'duvod-odmitnuti-obal'}>
                <DuvodOdmitnuti
                  id="detail-duvod"
                  faze={fazeOdmitnuti(kontakt.status)}
                  volba={volbaDuvodu}
                  onVolba={setVolbaDuvodu}
                  disabled={busy}
                  povinne={odmitnutiPovinne}
                />
              </div>
            )}
            {stavZmenen && (
              <div className={kliknutoChybi && duvodChybi ? 'field duvod-stavu chybi' : 'field duvod-stavu'}>
                <label htmlFor="duvod-stavu">
                  Proč měníš stav <span className="req">{duvodPovinny ? '(povinné)' : '(nepovinné)'}</span>
                </label>
                <textarea
                  id="duvod-stavu"
                  rows={2}
                  maxLength={STATUS_DUVOD_MAX}
                  value={duvod}
                  aria-required={duvodPovinny ? 'true' : undefined}
                  aria-invalid={(kliknutoChybi && duvodChybi) || undefined}
                  placeholder="Krátce, třeba „nechce web, řekl v telefonu“"
                  onChange={(e) => setDuvod(e.target.value)}
                />
                {/* audit 2. 11. 2026 (R4): důvod čte automatizace jen u Odmítnuto a u architekta i u Nekontaktovat
                    (DUVOD_STAVU_NAPOVEDA v ui.tsx, ⚠ NAHRAZUJE „Důvod si přečte automatizace a podle něj pokračuje …“) */}
                <p className="muted duvod-stavu-napoveda" style={{ fontSize: 13.5, margin: '6px 0 0' }}>
                  Z „{STATUS_LABELS[zobrazeny] ?? zobrazeny}“ na „{STATUS_LABELS[status] ?? status}“.{' '}
                  {DUVOD_STAVU_NAPOVEDA}
                </p>
                {/* migrace 062 (D19): změna na Nekontaktovat, Nerelevantní nebo Odmítnuto zruší čekající hovory klienta */}
                {STAVY_BEZ_HOVORU.includes(status) && !STAVY_BEZ_HOVORU.includes(kontakt.status) && (
                  <p className="muted duvod-stavu-hovory" style={{ fontSize: 13.5, margin: '4px 0 0' }}>
                    {ZMENA_RUSI_HOVORY}
                  </p>
                )}
              </div>
            )}
            <div className="field">
              <label>Známka zájmu</label>
              <select value={rating} onChange={(e) => setRating(e.target.value)}>
                <option value="">—</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C — chtějí, ale vlažně</option>
              </select>
              {/* migrace 060 (Albert 1. 11. 2026): hvězda nad známkou, ukládá se hned (nastav_hvezdu), ne tlačítkem níž */}
              <div className="hvezda-detail">
                <HvezdaPrepinac kontakt={kontakt} velka onZmena={onSaved} />
              </div>
            </div>
            <div className="field">
              <label>E-mail</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {/* migrace 051 (Albert 22. 10. 2026): prázdné pole = cena zatím nedohodnutá („n/a“), uloží se jako null */}
            <div className="form-grid">
              <div className="field">
                <label>Cena webu</label>
                <input value={cenaWeb} placeholder={CENA_NA} onChange={(e) => setCenaWeb(e.target.value)} />
              </div>
              <div className="field">
                <label>Cena hostingu</label>
                <input value={cenaHosting} placeholder={CENA_NA} onChange={(e) => setCenaHosting(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Poznámky</label>
              <textarea rows={7} value={note} onChange={(e) => setNote(e.target.value)} />
              {/* migrace 062 (D15): nové řádky dostane automatizace jako vzkaz agentovi */}
              <p className="muted poznamka-automatizace" style={{ fontSize: 13.5, margin: '6px 0 0' }}>
                {POZNAMKA_AUTOMATIZACE}
              </p>
              {maRadkyKolegu(kontakt.note, session.role) && (
                <p className="muted radky-kolegu" style={{ fontSize: 13.5, margin: '6px 0 0' }}>{RADKY_KOLEGU_NAPOVEDA}</p>
              )}
            </div>
          </>
        )}

        <ErrorBox>{error}</ErrorBox>
        {savedFlash && (
          <div className="info-box">
            Uloženo <CheckIcon size={16} />
          </div>
        )}

        {!obsahJenCteni && (
          <>
            {/* migrace 088 (Albert 29. 11. 2026): co chybí, stojí hned u tlačítka, dokud to chybí (na telefonu title nikdo
                nevidí); po kliku jako hláška (role alert) a pole se zaměří. Vypnuté jen bez změny nebo při ukládání. */}
            {dirty && chybi && (
              <p id="ulozit-chybi" className={kliknutoChybi ? 'ulozit-chybi chyba' : 'muted ulozit-chybi'} role={kliknutoChybi ? 'alert' : undefined}>
                {kliknutoChybi ? chybi.kliknuto : chybi.napoveda}
              </p>
            )}
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="pill-btn go" onClick={() => void save()} disabled={busy || !dirty}
                aria-describedby={dirty && chybi ? 'ulozit-chybi' : undefined}>
                {busy ? 'Ukládám…' : 'Uložit změny'}
              </button>
              <button className="pill-btn" onClick={onClose} disabled={busy}>
                Zavřít
              </button>
            </div>
          </>
        )}

        {/* Migrace 092 (Albert 30. 11. 2026, Pavlova žádost): soukromá poznámka přihlášeného, jen pro něj a super adminy
            (super admin pod ní i „Poznámky ostatních“); automatizace ji nečte. Má vlastní Uložit, „Uložit změny“ výš ji neukládá.
            Zúžený detail cizího kontaktu Volajícího (jenZaklad výš) ji nemá. key: jiný klient = nová poznámka (rozepsaná se uloží). */}
        <SoukromaPoznamka key={kontakt.id} kontaktId={kontakt.id} />

        {/* Vzkaz agentovi je pro workera závazný pokyn, takže ke klientovi píše jen ten, kdo ho
            smí upravovat (migrace 025): volající svůj klient (je_muj), admin a super admin
            podle smi_upravit (migrace 024). Server to hlídá sám. */}
        {/* Kontrola odpovědí (migrace 083, Albert 26. 11. 2026): jen super admin; zapnout a vypnout smí, kdo klienta smí upravit */}
        {/* Web na míru (migrace 086): označení zapne kontrolu odpovědí, proto se panel kontroly po změně načte znovu */}
        <WebNaMiruPrepinac
          key={`prepinac-${verzeObjednavky}`}
          kontaktId={kontakt.id}
          onZmena={() => {
            setVerzeWebu((n) => n + 1);
            void kontrola.nacti();
          }}
        />
        <KontrolaOdpovediPanel kontrola={kontrola} kontaktId={kontakt.id} />
        <KontaktThreads
          kontakt={kontakt}
          canWrite={readOnly ? kontakt.je_muj !== false : kontakt.smi_upravit !== false}
          obnova={obnovaVlaken}
          navrhy={kontrola.data?.navrhy}
          onNavrh={() => void kontrola.nacti()}
        />
      </div>
    </>
  );
}
