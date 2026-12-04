import { Component, lazy, Suspense, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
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
import { isAdminRole, isSuperAdmin } from './roles';
import { klicNikKVolani, nactiNiky, OBNOVA_NIK_MS, useNiky, viditelneNiky, zapomenNiky } from './obory';
import { vychoziNikaRelace } from './segment';
import { nactiZobrazeneStavy, zapomenZobrazeneStavy } from './zobrazeni';
import { getApi } from './api';
import { aktualniKarta, spustCasovac } from './pracovniCas';

/** Logo = Prokchopova pochroumaná hlava v party čepici (public/icons). */
const logoUrl = import.meta.env.BASE_URL + 'icons/procop_logo_256.png';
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
import { obnovOdznaky } from './components/WebNaMiru';
import { nastavOdznaky, pilulkaTitulek, pocetBezni, pocetCeka } from './superKlient';
import { mojeVychoziPro } from './zpravyFiltr';
import PigLayer from './pig/PigLayer';
import SoundMenu from './SoundMenu';
import { useZavolat, ZavolatProvider } from './zavolat';

// Přehled vedení (jen super admin, D2) se načítá líně: Volající jeho kód nikdy nestáhne a hlavní balík je menší; do té doby kostra
// stránky (recenze 14b, drobnost 9, ⚠ NAHRAZUJE statický import PrehledPage)
const PrehledPage = lazy(() => import('./pages/prehled/PrehledPage'));

/** Prokchop je dekorace: když spadne, zaloguj to a vrstvu zahoď — appka jede dál. */
class PigBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[pig] layer crashed: ' + (error.stack || error.message) + info.componentStack); }
  render() { return this.state.broken ? null : this.props.children; }
}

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
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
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

function TopBar() {
  const { session, logout } = useAuth();
  const zavolat = useZavolat();
  const navigate = useNavigate();
  const { demo } = getConfig();
  // Stránka „Jak volat“ (Albert 9. 11. 2026): Albertovy návody (skript a slovníček) z registru; odkaz v menu, jen když
  // nějaké návody v registru jsou. NAHRAZUJE odkaz jen při zvolené nice z kroku B9 (stránka s pokyny od agenta odstraněná).
  const maNavody = useMaNavody();
  const { pocet: keSchvaleni, bezni: keSchvaleniBezni } = useKeSchvaleniPocet(session?.token ?? null, !!session && isSuperAdmin(session.role), mojeVychoziPro(session?.user_id));
  if (!session) return null;
  const isAdmin = isAdminRole(session.role);
  const isSuper = isSuperAdmin(session.role);
  const isOwner = isAdmin && session.user_id === OWNER_USER_ID;
  // odznak u kalendáře: vlastní hovory na dnešek a po termínu (migrace 050, src/zavolat.tsx)
  const kZavolani = zavolat.dnes.length;

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="card topbar">
      <Link to="/" className="brand" data-sfx="none">
        <img className="brand-logo" src={logoUrl} alt="" aria-hidden="true" />
        Call me maybe<b>.</b>
      </Link>
      <nav>
        <NavLink
          to="/call"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
        >
          volat
        </NavLink>
        {maNavody && (
          <NavLink
            to="/jak-volat"
            data-sfx="none"
            className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
          >
            jak volat
          </NavLink>
        )}
        {/* Kalendář hovorů (migrace 050, Albert 21. 10. 2026): každý svůj, super admin kohokoli. Odznak = kolik
            vlastních hovorů je na dnešek a po termínu. */}
        <NavLink
          to="/kalendar"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
          aria-label={kZavolani > 0 ? `kalendář, dnes zavolat: ${kZavolani}` : undefined}
        >
          kalendář
          {kZavolani > 0 && <span className="nav-badge">{kZavolani}</span>}
        </NavLink>
        <NavLink
          to="/stats"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
        >
          statistiky
        </NavLink>
        <NavLink
          to="/moji"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
        >
          moji klienti
        </NavLink>
        {/* Rozvrh volání vidí každý svůj, super admin kohokoli (migrace 042, Albert 18. 10. 2026). */}
        <NavLink
          to="/rozvrh"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
        >
          rozvrh
        </NavLink>
        {/* Kontakty (celou databázi) vidí od migrace 023 všichni — Albert 2026-09-24. */}
        <NavLink
          to="/admin"
          data-sfx="none"
          className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
        >
          kontakty
        </NavLink>
        {isAdmin && (
          <>
            <NavLink
              to="/oznacene"
              data-sfx="none"
              className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
            >
              označené
            </NavLink>
            <NavLink
              to="/zpravy"
              data-sfx="none"
              className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
            >
              zprávy
            </NavLink>
            {/* Přehled vedení (migrace 073, Albert 17. 11. 2026, D2): jen super admin; Volající pilulku nemá a trasa ho vrátí domů */}
            {isSuper && (
              <NavLink
                to="/prehled"
                data-sfx="none"
                className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
              >
                přehled
              </NavLink>
            )}
            {/* lidi zakládá a spravuje jen super admin (Albert 2026-09-24, migrace 024) */}
            {isSuper && (
              <NavLink
                to="/uzivatele"
                data-sfx="none"
                className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
              >
                uživatelé
              </NavLink>
            )}
            {/* Web na míru (migrace 086): e-maily ke schválení, jen super admin */}
            {isSuper && (
              <NavLink
                to="/ke-schvaleni"
                data-sfx="none"
                title={pilulkaTitulek(keSchvaleni, keSchvaleniBezni)}
                data-bezni={keSchvaleniBezni ?? undefined}
                className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
              >
                ke schválení{keSchvaleni > 0 ? ` (${keSchvaleni})` : ''}
              </NavLink>
            )}
            {isOwner && (
              <NavLink
                to="/automatizace"
                data-sfx="none"
                className={({ isActive }) => `nav-pill${isActive ? ' active' : ''}`}
              >
                automatizace
              </NavLink>
            )}
          </>
        )}
      </nav>
      <span className="spacer" />
      {/* Legenda (Albert 27. 11. 2026): co znamená každý stav a odznak, pro všechny role */}
      <LegendaTlacitko />
      <SoundMenu />
      {demo && (
        <Link to="/setup" style={{ textDecoration: 'none' }} data-sfx="none">
          <span className="demo-chip">DEMO</span>
        </Link>
      )}
      <span className="who">{session.display_name}</span>
      <button className="pill-btn sm" onClick={onLogout}>
        odhlásit
      </button>
    </header>
  );
}

export default function App() {
  return (
    <ZavolatProvider>
    <div className="page wide">
      <AudioLayer />
      <OboryNacitani />
      <ZobrazeniNacitani />
      <PracovniCasovac />
      <TopBar />
      <PigBoundary>
        <PigLayer />
      </PigBoundary>
      <Routes>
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
