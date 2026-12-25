import { InstallLink, InstallPage, NetworkNotice } from './Install';
import { ReviewNotice } from './ReviewNotice';
import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { audio, isSfxName } from './audio';
import { OWNER_USER_ID, useAuth } from './auth';
import { getConfig } from './config';
import { isAdminRole, isSuperAdmin, roleLabel } from './roles';
import { klicNikKVolani, nactiNiky, OBNOVA_NIK_MS, useNiky, viditelneNiky, zapomenNiky } from './obory';
import { vychoziNikaRelace } from './segment';
import { nactiZobrazeneStavy, zapomenZobrazeneStavy } from './zobrazeni';
import { getApi } from './api';
import { aktualniKarta, spustCasovac } from './pracovniCas';

import { AlarmIcon, BoltIcon, BookIcon, BriefcaseIcon, CalendarIcon, ChartIcon, DashboardIcon, FlagIcon,
  GearIcon, HomeIcon, InboxIcon, LogoutIcon, MessageIcon, PhoneIcon, UsersIcon, XIcon } from './icons';
import { tickTopDays } from './salesDays';
import AdminPage from './pages/AdminPage';
import AutomatizacePage from './pages/AutomatizacePage';
import CallPage from './pages/CallPage';
import HomePage from './pages/HomePage';
import JakVolatPage from './pages/JakVolatPage';
import KalendarPage from './pages/KalendarPage';
import LoginPage from './pages/LoginPage';
import MojiPage from './pages/MojiPage';
import OznacenePage from './pages/OznacenePage';
import { PrehledStrankaNacita } from './components/prehled/Kostra';
import RozvrhPage from './pages/RozvrhPage';
import SetupPage from './pages/SetupPage';
import StatsPage from './pages/StatsPage';
import UzivatelePage from './pages/UzivatelePage';
import ZpravyPage from './pages/ZpravyPage';
import KeSchvaleniPage from './pages/KeSchvaleniPage';
import { LegendaTlacitko } from './components/Legenda';
import { KartaKlientaHost } from './components/KartaKlienta';
import { DulezitaZprava } from './components/DulezitaZprava';
import { obnovOdznaky } from './components/WebNaMiru';
import { nastavOdznaky, pilulkaTitulek, pocetBezni, pocetCeka } from './superKlient';
import { mojeVychoziPro } from './zpravyFiltr';
import SoundMenu from './SoundMenu';
import { useZavolat, ZavolatProvider } from './zavolat';

const logoUrl = import.meta.env.BASE_URL + 'icons/hub.svg';

// A fixed dock is still reachable far down a long list. Start the selected
// destination at its title. Leave browser Back and in-page filter changes alone.
function startAtTitle(event: MouseEvent<HTMLDivElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target as Element).closest('.hub-menu a, .hub-dock a, .hub-home a')) return;
  requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
}

// Přehled vedení (jen super admin, D2) se načítá líně: Volající jeho kód nikdy nestáhne a hlavní balík je menší; do té doby kostra
// stránky (recenze 14b, drobnost 9, ⚠ NAHRAZUJE statický import PrehledPage)
const PrehledPage = lazy(() => import('./pages/prehled/PrehledPage'));

/**
 * Globální zvuková vrstva:
 * - capture pointerdown odemkne audio (autoplay policy) a přehraje 'click'
 *   pro každý <button>/<a>, pokud prvek nemá data-sfx="none" (ticho) nebo
 *   data-sfx s konkrétním zvukem (ten se přehraje místo clicku),
 * - změna routy přehraje 'nav' (nav-pilulky mají data-sfx="none", ať to nehraje dvakrát).
 */
function AudioLayer() {
  const { pathname } = useLocation();
  const firstRoute = useRef(true);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      const target = e.target as Element | null;
      const el = target?.closest?.('button, a');
      if (!el) return;
      if (el instanceof HTMLButtonElement && el.disabled) return;
      const override = el.getAttribute('data-sfx');
      if (override === 'none') return;
      audio.play(isSfxName(override) ? override : 'click');
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    // Touch browsers can require the end of the tap to allow playback.
    const unlock = () => audio.unlock();
    const restore = () => {
      if (document.visibilityState === 'visible') audio.restoreSettings();
    };
    document.addEventListener('pointerup', unlock, true);
    document.addEventListener('keydown', unlock, true);
    document.addEventListener('visibilitychange', restore);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointerup', unlock, true);
      document.removeEventListener('keydown', unlock, true);
      document.removeEventListener('visibilitychange', restore);
    };
  }, []);

  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    audio.play('nav');
  }, [pathname]);

  return null;
}


function RequireAuth({
  children,
  admin = false,
  superAdmin = false,
  owner = false,
}: {
  children: ReactNode;
  admin?: boolean;
  /** jen super admin (Uživatelé — lidi zakládá a spravuje jen super admin, migrace 024) */
  superAdmin?: boolean;
  owner?: boolean;
}) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  // admin = admin i super admin (migrace 023); server to hlídá sám, tady jen neukazujeme,
  // co by stejně odmítl.
  if (admin && !isAdminRole(session.role)) return <Navigate to="/" replace />;
  if (superAdmin && !isSuperAdmin(session.role)) return <Navigate to="/" replace />;
  if (owner && session.user_id !== OWNER_USER_ID) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/**
 * Registr nik oboru (migrace 064) se načte hned po přihlášení, ať štítky nik sedí i v seznamech a v detailu; po
 * odhlášení se zapomene. Dokud žádná nika není zapnutá, je pro volající prázdný a appka vypadá jako dřív.
 */
function OboryNacitani() {
  const { session } = useAuth();
  const token = session?.token ?? null;
  useEffect(() => {
    // Albert 9. 11. 2026: po otevření appky začíná volání u elektrikářů (src/segment.ts vychoziNikaRelace), jednou za relaci
    if (token) void nactiNiky(token).then(() => { vychoziNikaRelace(klicNikKVolani(), true); }, () => undefined);
    else zapomenNiky();
  }, [token]);
  // Obnova registru bez přihlášení znovu (recenze B9, 8. 11. 2026): nika se zapne nebo pozastaví v DB a otevřená záložka
  // to pozná při návratu do okna nebo záložky a nejpozději za OBNOVA_NIK_MS. ⚠ NAHRAZUJE „jednou za přihlášení“.
  useEffect(() => {
    if (!token) return;
    const obnov = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void nactiNiky(token, true);
    };
    window.addEventListener('focus', obnov);
    document.addEventListener('visibilitychange', obnov);
    const casovac = window.setInterval(obnov, OBNOVA_NIK_MS);
    return () => {
      window.removeEventListener('focus', obnov);
      document.removeEventListener('visibilitychange', obnov);
      window.clearInterval(casovac);
    };
  }, [token]);
  return null;
}

/**
 * Zobrazené stavy přihlášeného (migrace 071, Albert 17. 11. 2026): jen jeho vlastní, načtené jednou za přihlášení; po
 * odhlášení se zapomenou. Mění jen popisek stavu u jeho kontaktů (src/zobrazeni.ts); bez řádků appka beze změny.
 */
function ZobrazeniNacitani() {
  const { session } = useAuth();
  const token = session?.token ?? null;
  useEffect(() => {
    if (token) void nactiZobrazeneStavy(token);
    else zapomenZobrazeneStavy();
    // Web na míru (migrace 086): odznaky do seznamů jednou za přihlášení, po odhlášení zapomenout
    if (token) obnovOdznaky(token);
    else nastavOdznaky([]);
  }, [token]);
  return null;
}

/**
 * Počet návrhů e-mailů, které čekají na schválení přihlášeným super adminem (pilulka „ke schválení“, migrace 086).
 * ⚠ Od 28. 11. 2026 (nezávislá recenze, nález 9) NAHRAZUJE „celá stránka Ke schválení každých 60 s“: jen počet
 * (ke_schvaleni_pocet) a jen když je stránka vidět; při návratu do záložky hned znovu.
 * ⚠ Albert 1. 12. 2026 ~20:45: počet jako výchozí filtr přihlášeného (`mojeVychozi`): Albertovi všechny čekající (pocet_ceka),
 * ostatním super adminům „Jen moji klienti a mých volajících“ (pocet_moje).
 * ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45: „by default they are filtered out“): stránka ukazuje napřed jen super klienty, pilulka
 * proto počítá jen je (pocetCeka: pocet_super_ceka nebo pocet_super_moje); kolik e-mailů běžných klientů čeká mimo výchozí stránku,
 * řekne bublina (pocetBezni, pilulkaTitulek). Server bez 103 po staru.
 * ⚠ Migrace 104 (Albert 4. 12. 2026: „in the for approval section, he should essentially have all the clients“): super adminovi se
 * zapnutým schvalováním týmu (schvaluje_tym) počítá pilulka super i běžné klienty jako jeho výchozí stránka (pocetCeka: pocet_moje),
 * bublina pak jen „Čeká ke schválení: N“ (pocetBezni null). Ostatním beze změny.
 */
function useKeSchvaleniPocet(token: string | null, jeSuper: boolean, mojeVychozi: boolean): { pocet: number; bezni: number | null } {
  const [pocet, setPocet] = useState(0);
  const [bezni, setBezni] = useState<number | null>(null);
  useEffect(() => {
    if (!token || !jeSuper) {
      setPocet(0);
      setBezni(null);
      return;
    }
    let zivy = true;
    const nacti = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void getApi().keSchvaleniPocet(token).then((k) => {
        if (!zivy) return;
        setPocet(pocetCeka(k, mojeVychozi));
        setBezni(pocetBezni(k, mojeVychozi));
      }).catch(() => undefined);
    };
    nacti();
    const t = setInterval(nacti, 60000);
    document.addEventListener('visibilitychange', nacti);
    return () => { zivy = false; clearInterval(t); document.removeEventListener('visibilitychange', nacti); };
  }, [token, jeSuper, mojeVychozi]);
  return { pocet, bezni };
}

/**
 * Neviditelný časovač práce (Přehled vedení úkol 12, Albert 17. 11. 2026, D5; src/pracovniCas.ts): spustí se jednou s appkou
 * a zastaví se s ní. Token čte u každého signálu znovu (po odhlášení null = žádný signál), kartu z CallPage (aktualniKarta).
 * Nic nevykresluje: Volající ani super admin o něm v appce nic nevidí; odpracovaný čas počítá server.
 */
function PracovniCasovac() {
  const { session } = useAuth();
  const token = useRef<string | null>(null);
  token.current = session?.token ?? null;
  useEffect(() => spustCasovac({ praceTep: (t, druh, kontaktId) => getApi().praceTep(t, druh, kontaktId) }, () => token.current, aktualniKarta), []);
  return null;
}

/** Má přihlášený v registru nik nějaké návody (Albertovy dokumenty „Jak volat“, src/navody.ts)? Jen tehdy je v menu odkaz. */
function useMaNavody(): boolean {
  return viditelneNiky(useNiky()).some((n) => !!n.jak_volat?.trim());
}

/** The sales leaderboard also feeds Statistics. Keep its existing per-day counter
 * independent of the presentation, including its super-admin-only permission. */
function SalesDays() {
  const { session } = useAuth();
  const token = session?.token;
  const uid = session?.user_id;
  const allowed = isSuperAdmin(session?.role);
  useEffect(() => {
    if (!allowed || !token || uid === undefined) return;
    let active = true;
    const check = () => {
      void getApi().topSeller(token).then((result) => {
        if (active && result) tickTopDays(uid, result.je_prvni);
      }).catch(() => undefined);
    };
    check();
    const timer = window.setInterval(check, 30000);
    window.addEventListener('cmm:data-changed', check);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('cmm:data-changed', check);
    };
  }, [token, uid, allowed]);
  return null;
}

function HubNavigation() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const zavolat = useZavolat();
  const { demo } = getConfig();
  const maNavody = useMaNavody();
  const { pocet: keSchvaleni, bezni: keSchvaleniBezni } = useKeSchvaleniPocet(session?.token ?? null, !!session && isSuperAdmin(session.role), mojeVychoziPro(session?.user_id));
  const sheet = useRef<HTMLDialogElement>(null);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 980px)').matches);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const query = matchMedia('(max-width: 980px)');
    const update = () => { setOpen(false); setMobile(query.matches); };
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => { setOpen(false); }, [pathname, session?.user_id]);
  useEffect(() => {
    const dialog = sheet.current;
    if (open && mobile && dialog && !dialog.open) dialog.showModal();
    else if (!open && dialog?.open) dialog.close();
  }, [open, mobile]);

  if (!session) return null;
  const isAdmin = isAdminRole(session.role);
  const isSuper = isSuperAdmin(session.role);
  const isOwner = isAdmin && session.user_id === OWNER_USER_ID;
  const kZavolani = zavolat.dnes.length;
  const initials = session.display_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('cs');
  const onLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/login');
  };
  const calendarLabel = kZavolani > 0 ? `Kalendář, dnes zavolat: ${kZavolani}` : undefined;
  const calendarBadge = kZavolani > 0 && <span className="hub-count">{kZavolani}</span>;
  const menu = (
    <div className="hub-menu" onClick={(event) => {
      // Also dismiss on the current route, whose pathname won't change.
      if ((event.target as Element).closest('a')) setOpen(false);
    }}>
      <div className="hub-brand-row">
        <Link to="/" className="hub-brand" data-sfx="none" aria-label="Call me maybe, domů">
          <img width="39" height="39" src={logoUrl} alt="" />
          <span>Call me maybe<small>Webdomov</small></span>
        </Link>
        {mobile && <button className="hub-square" aria-label="Zavřít nabídku" onClick={() => setOpen(false)}><XIcon size={20} /></button>}
      </div>
      <nav className="hub-links" aria-label="Hlavní nabídka">
        <NavLink to="/" end className="nav-pill" data-sfx="none"><HomeIcon />Domů</NavLink>
        <section aria-label="Volání">
          <h2>Volání</h2>
          <NavLink to="/call" className="nav-pill" data-sfx="none"><PhoneIcon />Volat</NavLink>
          <NavLink to="/kalendar" className="nav-pill" data-sfx="none" aria-label={calendarLabel}><CalendarIcon />Kalendář{calendarBadge}</NavLink>
          <NavLink to="/rozvrh" className="nav-pill" data-sfx="none"><AlarmIcon />Rozvrh</NavLink>
          {maNavody && <NavLink to="/jak-volat" className="nav-pill" data-sfx="none"><BookIcon />Jak volat</NavLink>}
        </section>
        <section aria-label="Klienti">
          <h2>Klienti</h2>
          <NavLink to="/moji" className="nav-pill" data-sfx="none"><BriefcaseIcon />Moji klienti</NavLink>
          <NavLink to="/admin" className="nav-pill" data-sfx="none"><UsersIcon />Všechny kontakty</NavLink>
          {isAdmin && <NavLink to="/oznacene" className="nav-pill" data-sfx="none"><FlagIcon />Označení klienti</NavLink>}
          {isAdmin && <NavLink to="/zpravy" className="nav-pill" data-sfx="none"><MessageIcon />Zprávy</NavLink>}
          {isSuper && (
            <NavLink to="/ke-schvaleni" className="nav-pill" data-sfx="none"
              title={pilulkaTitulek(keSchvaleni, keSchvaleniBezni)}
              data-bezni={keSchvaleniBezni ?? undefined}>
              <InboxIcon /><span>Ke schválení</span>
              {keSchvaleni > 0 && <span className="hub-count">({keSchvaleni})</span>}
            </NavLink>
          )}
          {isSuper && !!keSchvaleniBezni && mobile && <small className="hub-extra-count">Běžní klienti ke schválení · {keSchvaleniBezni}</small>}
        </section>
        <section aria-label="Výsledky a správa">
          <h2>{isSuper || isOwner ? 'Výsledky a správa' : 'Výsledky'}</h2>
          <NavLink to="/stats" className="nav-pill" data-sfx="none"><ChartIcon />Statistiky</NavLink>
          {isSuper && (
            <NavLink to="/prehled" className="nav-pill" data-sfx="none"><DashboardIcon /><span>Přehled</span></NavLink>
          )}
          {isSuper && <NavLink to="/uzivatele" className="nav-pill" data-sfx="none"><GearIcon />Uživatelé</NavLink>}
          {isOwner && <NavLink to="/automatizace" className="nav-pill" data-sfx="none"><BoltIcon />Automatizace</NavLink>}
        </section>
      </nav>
      <div className="hub-footer">
        <InstallLink />
        <div className="hub-tools">
          <LegendaTlacitko />
          <SoundMenu />
        </div>
        <div className="hub-account">
          <span className="hub-avatar" aria-hidden="true">{initials}</span>
          <div className="hub-identity">
            <strong title={session.display_name}>{session.display_name}</strong>
            <small>{roleLabel(session.role)}{demo && <> · <Link to="/setup" data-sfx="none" title="Nastavení připojení">Demo</Link></>}</small>
          </div>
          <button type="button" className="hub-square" aria-label="Odhlásit" title="Odhlásit" onClick={onLogout}><LogoutIcon size={19} /></button>
        </div>
      </div>
    </div>
  );

  if (!mobile) return <aside className="hub-rail">{menu}</aside>;

  const moreActive = !['/', '/call', '/moji', '/kalendar'].includes(pathname);
  return (
    <>
      <nav className="hub-dock" aria-label="Rychlá navigace">
        <NavLink to="/" end data-sfx="none"><HomeIcon />Domů</NavLink>
        <NavLink to="/call" data-sfx="none"><PhoneIcon />Volat</NavLink>
        <NavLink to="/moji" data-sfx="none"><BriefcaseIcon />Moji klienti</NavLink>
        <NavLink to="/kalendar" data-sfx="none" aria-label={calendarLabel}><CalendarIcon />Kalendář{calendarBadge}</NavLink>
        <button type="button" aria-controls="hub-more" aria-haspopup="dialog" aria-expanded={open}
          className={moreActive ? 'active' : ''} onClick={() => setOpen(true)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.85"/><circle cx="12" cy="12" r="1.85"/><circle cx="19" cy="12" r="1.85"/>
          </svg>
          Další
          {isSuper && keSchvaleni > 0 && <span className="hub-count" aria-label={`Ke schválení: ${keSchvaleni}`}>{keSchvaleni}</span>}
        </button>
      </nav>
      <dialog id="hub-more" className="hub-sheet" ref={sheet} aria-label="Všechny stránky"
        onClose={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
        {open && menu}
      </dialog>
    </>
  );
}

export default function App() {
  const { session } = useAuth();
  return (
    <ZavolatProvider>
    <div className={session ? "page wide hub-signed" : "page wide hub-guest"} onClickCapture={startAtTitle}>
      <AudioLayer />
      <OboryNacitani />
      <ZobrazeniNacitani />
      <PracovniCasovac />
      <SalesDays />
      <HubNavigation />
      <NetworkNotice />
      <ReviewNotice />
      <DulezitaZprava />
      <Routes>
        <Route path="/install" element={<InstallPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <HomePage />
            </RequireAuth>
          }
        />
        <Route
          path="/call"
          element={
            <RequireAuth>
              <CallPage />
            </RequireAuth>
          }
        />
        <Route
          path="/jak-volat"
          element={
            <RequireAuth>
              <JakVolatPage />
            </RequireAuth>
          }
        />
        <Route
          path="/kalendar"
          element={
            <RequireAuth>
              <KalendarPage />
            </RequireAuth>
          }
        />
        <Route
          path="/stats"
          element={
            <RequireAuth>
              <StatsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/moji"
          element={
            <RequireAuth>
              <MojiPage />
            </RequireAuth>
          }
        />
        <Route
          path="/rozvrh"
          element={
            <RequireAuth>
              <RozvrhPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <AdminPage />
            </RequireAuth>
          }
        />
        <Route
          path="/oznacene"
          element={
            <RequireAuth admin>
              <OznacenePage />
            </RequireAuth>
          }
        />
        <Route
          path="/zpravy"
          element={
            <RequireAuth admin>
              <ZpravyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/uzivatele"
          element={
            <RequireAuth superAdmin>
              <UzivatelePage />
            </RequireAuth>
          }
        />
        {/* Web na míru (migrace 086, Albert 27. 11. 2026): návrhy e-mailů ke schválení, jen super admin */}
        <Route
          path="/ke-schvaleni"
          element={
            <RequireAuth superAdmin>
              <KeSchvaleniPage />
            </RequireAuth>
          }
        />
        {/* Přehled vedení (úkol 13): záložky jako podstránky #/prehled/<záložka>, filtr v adrese; jen super admin (D2) */}
        <Route
          path="/prehled/*"
          element={
            <RequireAuth superAdmin>
              <Suspense fallback={<PrehledStrankaNacita />}>
                <PrehledPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route
          path="/automatizace"
          element={
            <RequireAuth admin owner>
              <AutomatizacePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Profil klienta ze jména kdekoli (migrace 091, Albert 29. 11. 2026 večer): jeden detail pro celou appku */}
      <KartaKlientaHost />
    </div>
    </ZavolatProvider>
  );
}
