import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApi, type AutomationStatus, type Rozvrh } from '../api';
import { OWNER_USER_ID, useSession } from '../auth';
import { accountLabel, powerSummary } from '../automation';
import { isAdminRole, isSuperAdmin } from '../roles';
import { AlarmIcon, ArrowRightIcon, BoltIcon, BookIcon, BriefcaseIcon, CalendarIcon, ChartIcon, DashboardIcon, FlagIcon, GearIcon, InboxIcon, MessageIcon, PhoneIcon, UsersIcon } from '../icons';
import { dnesHlaska, stavHlaska } from '../rozvrh';
import { formatCas, formatDateTime, formatKdy, kontaktJmeno } from '../ui';
import { useZavolat } from '../zavolat';
import { prahaDen } from '../praha';
import { useNiky, viditelneNiky } from '../obory';

/** Podtitulek dlaždice Automatizace: stejný stav jako na stránce, ať ho Albert vidí hned. */
function AutomationTileSub({ st }: { st: AutomationStatus | null }) {
  if (!st) return <span className="tile-sub">Stav automatizace a aktivní účet</span>;
  const sum = powerSummary(st);
  const { control } = st;
  let extra = '';
  if (control.phase === 'running') extra = ` · účet ${accountLabel(st, control.active_account)}`;
  else if (control.phase === 'stopped' && control.stopped_at) extra = ` od ${formatDateTime(control.stopped_at)}`;
  return (
    <span className="tile-sub power">
      <span className={`power-pill sm ${sum.tone}`}>{sum.pill}</span>
      <span>
        {sum.text}
        {extra}
      </span>
    </span>
  );
}

/**
 * Připomínka rozvrhu na Domů (migrace 042, Albert 18. 10. 2026: „the caller should be reminded when
 * and how long he is supposed to call today“). Server bez migrace 042 rozvrh_get nezná: pak se
 * nic neukáže (chyba se tu neříká, záložka Rozvrh ji řekne).
 */
function RozvrhPripominka({ token, jaSuper }: { token: string; jaSuper: boolean }) {
  const [r, setR] = useState<Rozvrh | null>(null);
  useEffect(() => {
    let alive = true;
    getApi()
      .rozvrh(token)
      .then((x) => {
        if (alive) setR(x);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token]);
  if (!r) return null;
  const h = stavHlaska(r, true, jaSuper);
  const dnes = dnesHlaska(r, true);
  return (
    <Link to="/rozvrh" className="home-rozvrh" data-sfx="none">
      <div className={`card rozvrh-alert ${h.ton}`} role="status">
        <p className="rozvrh-alert-titulek">{h.titulek}</p>
        <p className="rozvrh-alert-text">{dnes ?? h.text}</p>
      </div>
    </Link>
  );
}

/** Kolik lidem: „1 člověku“, „3 lidem“. */
function lidem(n: number): string {
  return n === 1 ? '1 člověku' : `${n} lidem`;
}

/**
 * Připomínka naplánovaných hovorů na Domů (migrace 050, Albert 21. 10. 2026: „in the day of the call, there should be
 * a reminder“): vlastní hovory na dnešek a po termínu s časy, odkaz na kalendář. Data z ZavolatProvider (src/zavolat.tsx);
 * bez hovorů, nebo na serveru bez migrace 050, se neukáže nic.
 */
function ZavolatPripominka() {
  const { dnes, seznam } = useZavolat();
  if (dnes.length === 0) return null;
  const ted = Date.now();
  const poTerminu = dnes.filter((z) => new Date(z.kdy).getTime() < ted).length;
  const ukazat = dnes.slice(0, 5);
  return (
    <Link to="/kalendar" className="home-zavolat" data-sfx="none">
      <div className={`card zavolat-alert${poTerminu > 0 ? ' zle' : ''}`} role="status">
        <p className="zavolat-alert-titulek">
          Dnes máš zavolat {lidem(dnes.length)}
          {poTerminu > 0 ? ` (po termínu ${poTerminu})` : ''}
        </p>
        <ul className="zavolat-alert-seznam">
          {ukazat.map((z) => {
            const po = new Date(z.kdy).getTime() < ted;
            const dnesni = seznam ? prahaDen(z.kdy) === seznam.dnes : true;
            return (
              <li key={z.id}>
                <strong>{dnesni ? formatCas(z.kdy) : formatKdy(z.kdy)}</strong> {kontaktJmeno(z.kontakt)}
                {po && <span className="zavolat-alert-po"> · po termínu</span>}
              </li>
            );
          })}
          {dnes.length > ukazat.length && <li className="muted">a další {dnes.length - ukazat.length}</li>}
        </ul>
        <p className="zavolat-alert-odkaz">Otevřít kalendář →</p>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const session = useSession();
  const maNavody = viditelneNiky(useNiky()).some((n) => !!n.jak_volat?.trim());
  const isAdmin = isAdminRole(session.role);
  const isSuper = isSuperAdmin(session.role);
  const isOwner = isAdmin && session.user_id === OWNER_USER_ID;
  const [auto, setAuto] = useState<AutomationStatus | null>(null);

  // stav vypínače jen pro Alberta; tichý poll po 30 s, chyba se tu neukazuje (stránka ji řekne)
  useEffect(() => {
    if (!isOwner) return;
    let alive = true;
    const load = () =>
      getApi()
        .getAutomationStatus(session.token)
        .then((s) => {
          if (alive) setAuto(s);
        })
        .catch(() => {});
    void load();
    const timer = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [isOwner, session.token]);

  return (
    <main className="hub-home">
      <p className="eyebrow">{new Intl.DateTimeFormat('cs-CZ', {
        weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Prague',
      }).format(new Date())}</p>
      <h1 className="page-title">Ahoj, {session.display_name}!</h1>
      <ZavolatPripominka />
      <RozvrhPripominka token={session.token} jaSuper={isSuper} />

      <div className="hub-home-groups">
        <section>
          <h2>Volání</h2>
          <div className="home-grid">
            <Link to="/call" className="big-tile hot">
              <span className="tile-emoji"><PhoneIcon /></span>
              <span className="tile-label">Volat</span>
              <span className="tile-sub">Další kontakt ve frontě</span>
              <ArrowRightIcon className="hub-next" size={18} />
            </Link>
            <Link to="/kalendar" className="big-tile">
              <span className="tile-emoji"><CalendarIcon /></span>
              <span className="tile-label">Kalendář</span>
              <span className="tile-sub">{isSuper ? 'Plánované hovory moje i týmu' : 'Komu a kdy mám zavolat'}</span>
            </Link>
            <Link to="/rozvrh" className="big-tile">
              <span className="tile-emoji"><AlarmIcon /></span>
              <span className="tile-label">Rozvrh</span>
              <span className="tile-sub">{isSuper ? 'Směny a plnění plánu' : 'Moje směny a plán volání'}</span>
            </Link>
            {maNavody && (
              <Link to="/jak-volat" className="big-tile">
                <span className="tile-emoji"><BookIcon /></span>
                <span className="tile-label">Jak volat</span>
                <span className="tile-sub">Návody podle oboru</span>
              </Link>
            )}
          </div>
        </section>
        <section>
          <h2>Klienti</h2>
          <div className="home-grid">
            <Link to="/moji" className="big-tile">
              <span className="tile-emoji"><BriefcaseIcon /></span>
              <span className="tile-label">Moji klienti</span>
              <span className="tile-sub">{isSuper ? 'Moji klienti a klienti kolegů' : 'Moje kontakty a vzkazy agentům'}</span>
            </Link>
            <Link to="/admin" className="big-tile">
              <span className="tile-emoji"><UsersIcon /></span>
              <span className="tile-label">Všechny kontakty</span>
              <span className="tile-sub">{isSuper ? 'Databáze kontaktů a úpravy údajů' : 'Celá databáze, stav u mých klientů'}</span>
            </Link>
            {isAdmin && (
              <Link to="/oznacene" className="big-tile">
                <span className="tile-emoji"><FlagIcon /></span>
                <span className="tile-label">Označení klienti</span>
                <span className="tile-sub">Komu zavolat a co dořešit</span>
              </Link>
            )}
            {isAdmin && (
              <Link to="/zpravy" className="big-tile">
                <span className="tile-emoji"><MessageIcon /></span>
                <span className="tile-label">Zprávy</span>
                <span className="tile-sub">Konverzace s AI agenty</span>
              </Link>
            )}
            {isSuper && (
              <Link to="/ke-schvaleni" className="big-tile">
                <span className="tile-emoji"><InboxIcon /></span>
                <span className="tile-label">Ke schválení</span>
                <span className="tile-sub">Návrhy e-mailů ke kontrole</span>
              </Link>
            )}
          </div>
        </section>
        <section>
          <h2>{isSuper || isOwner ? 'Výsledky a správa' : 'Výsledky'}</h2>
          <div className="home-grid">
            <Link to="/stats" className="big-tile">
              <span className="tile-emoji"><ChartIcon /></span>
              <span className="tile-label">Statistiky</span>
              <span className="tile-sub">Hovory, zájem a konverze</span>
            </Link>
            {isSuper && (
              <Link to="/prehled" className="big-tile">
                <span className="tile-emoji"><DashboardIcon /></span>
                <span className="tile-label">Přehled</span>
                <span className="tile-sub">Prodeje, platby a výsledky týmu</span>
              </Link>
            )}
            {isSuper && (
              <Link to="/uzivatele" className="big-tile">
                <span className="tile-emoji"><GearIcon /></span>
                <span className="tile-label">Uživatelé</span>
                <span className="tile-sub">{isOwner ? 'Členové týmu a jejich role' : 'Členové týmu a správa mých lidí'}</span>
              </Link>
            )}
            {isOwner && (
              <Link to="/automatizace" className="big-tile">
                <span className="tile-emoji"><BoltIcon /></span>
                <span className="tile-label">Automatizace</span>
                <AutomationTileSub st={auto} />
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
