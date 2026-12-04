/**
 * Ke schválení (migrace 086, Albert 27. 11. 2026): „any email before it's sent needs to be shown in the app to the super admin
 * who's responsible … the super admin can see all the context, the profile of the client, the conversation“. Jen super admin;
 * návrhy e-mailů, o kterých smí rozhodnout (⚠ od migrace 097 všechny: schválit smí každý super admin), super klienti (Web na
 * míru) napřed. Schválit a vrátit jde tou samou kartou jako ve vlákně (NavrhKarta, migrace 083).
 * Migrace 091 (Albert 29. 11. 2026 večer): stejné filtry jako ve Zprávách (super klienti, čeká na vstup, nové a znovu poslané,
 * hledání; E-mail tu není, e-mail je každá karta), filtruje appka nad daty stránky (src/zpravyFiltr.ts), stav v adrese; jméno
 * klienta otevře profil jako tlačítko „Profil klienta“.
 * ⚠ Migrace 097 (Albert 30. 11. 2026 noc, balíček N1: „So Pavel can only view his super client messages to approve, and Mikolas
 * can view only his … all the super admins can select only their super clients and the super clients which are under their
 * callers“): filtr „Jen moji super klienti a mých volajících“, výchozí zapnutý (moje=0 v adrese = vypnutý), „Zrušit filtry“
 * ukáže všechno; NAHRAZUJE předvolbu „Pavel: super klienti“.
 * ⚠ Migrace 099 (Albert 1. 12. 2026: super klient patří tomu, kdo ho označil): filtr „Jen moji klienti a mých volajících“ bere muj
 * u každé položky (super klient vlastníkovi, obyčejný klient super adminovi svého Volajícího) a karta super klienta má řádek
 * „Super klient: <vlastník> (označil/a …) · Volal(a): …“ (vlastnikRadek); barva klienta (stav) zůstává.
 * ⚠ Migrace 099 večer (Albert 1. 12. 2026: „No super clients are under me … each Pavel and Mikuláš can filter out only their super
 * clients, but also Pavel should be able to filter out Mikuláš's super clients and vice versa“): vedle „Jen moji“ filtry „Super
 * klienti: <vlastník>“ a „Bez vlastníka“ (vlastniciNavrhu, sv= v adrese); řádek „Super klient: bez vlastníka (označil/a …)“.
 * ⚠ Albert 1. 12. 2026 ~20:45 (otázka 1): „Yes, by default for me the filter should be off. I should see all the super clients by
 * default.“ Výchozí stav „Jen moji“ podle přihlášeného (mojeVychoziPro): Albertovi vypnutý (zapne ho klikem, v adrese moje=1),
 * ostatním super adminům dál zapnutý (moje=0 = vypnutý). NAHRAZUJE „výchozí zapnutý“ pro Alberta (097).
 * ⚠ Migrace 103 (Albert 1. 12. 2026 ~23:45: „All the architects should get the approval, but make sure that by default they are filtered
 * out, and only if you turn on like the normal client filter, you should be able to see the normal clients.“): stránka ukazuje napřed
 * jen super klienty (filtr.jenSuper, výchozí pro každého super admina); pilulka „Běžní klienti“ (bezni=1 v adrese) ukáže i e-maily
 * běžných klientů, věta „Skryto N e-mailů běžných klientů“ řekne, kolik jich je skrytých. NAHRAZUJE „stránka ukazuje všechny návrhy“.
 * ⚠ Migrace 104 (Albert 4. 12. 2026 ~22:25: „Miklas had a request that all of his clients' emails … need to be approved by him. So in
 * the for approval section, he should essentially have all the clients“): super admin se zapnutým schvalováním týmu (server
 * schvaluje_tym) má „Běžní klienti“ výchozí stisknutou: napřed vidí super klienty i běžné klienty (s výchozím „Jen moji“ svoje a svých
 * Volajících); bezni=0 v adrese = jen super klienti (bezniPodleTymu, bezniTymDoAdresy). NAHRAZUJE pro něj „napřed jen super klienti“;
 * ostatním beze změny.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getApi, type KeSchvaleni, type KeSchvaleniPolozka, type Kontakt } from '../api';
import { useSession } from '../auth';
import KontaktDrawer from '../components/KontaktDrawer';
import { NavrhKarta } from '../components/KontrolaOdpovedi';
import PrehledPanel from '../components/PrehledPanel';
import { WebNaMiruOdznak } from '../components/WebNaMiru';
import { gmailOdkaz } from '../gmail';
import { casKontroly } from '../kontrola';
import { poradiKaret, vlastnikRadek } from '../superKlient';
import { ErrorBox, errMsg } from '../ui';
import FiltryZprav from '../components/FiltryZprav';
import { KlientJmeno } from '../components/KartaKlienta';
import {
  bezniPodleTymu, bezniTymDoAdresy, bezniVychoziPro, filtrDoAdresy, filtrujNavrhy, filtrZAdresy, filtrZapnuty, mojeDostupne, mojeVychoziPro,
  poctyNavrhu, vlastniciNavrhu, type FiltrZprav,
} from '../zpravyFiltr';

export default function KeSchvaleniPage() {
  const session = useSession();
  const [data, setData] = useState<KeSchvaleni | null>(null);
  const [chyba, setChyba] = useState('');
  const [profil, setProfil] = useState<Kontakt | null>(null);
  const nacti = useCallback(async () => {
    try {
      setData(await getApi().keSchvaleni(session.token));
      setChyba('');
    } catch (e) {
      setChyba(errMsg(e));
    }
  }, [session.token]);
  useEffect(() => {
    void nacti();
  }, [nacti]);
  const vsechny = data ? poradiKaret(data.navrhy) : [];
  const [searchParams, setSearchParams] = useSearchParams();
  // 097: filtr „Jen moji …“ jen se serverem, který posílá muj_super_klient (od 099 muj)
  const moje = mojeDostupne(vsechny);
  // ⚠ Albert 1. 12. 2026 ~20:45: výchozí stav „Jen moji“ podle přihlášeného (Albert vypnutý, ostatní super admini zapnutý)
  const mojeVychozi = mojeVychoziPro(session.user_id);
  // 099 večer (Albert 1. 12. 2026: Pavel i Mikuláš si vyfiltrují svoje super klienty i ty druhého): vlastníci z karet
  const vlastnici = useMemo(() => vlastniciNavrhu(vsechny), [vsechny]);
  // ⚠ Migrace 104 (Albert 4. 12. 2026): super admin se schvalováním týmu vidí napřed i běžné klienty („Běžní klienti“ stisknutá)
  const tym = bezniVychoziPro(data);
  const filtr = useMemo(
    () => bezniPodleTymu(filtrZAdresy(searchParams, { email: false, moje, mojeVychozi, vlastnik: vlastnici.dostupne, bezni: true }), searchParams, tym),
    [searchParams, moje, mojeVychozi, vlastnici.dostupne, tym]
  );
  const zmenFiltr = (f: FiltrZprav) =>
    setSearchParams(bezniTymDoAdresy(filtrDoAdresy({ ...f, email: false }, searchParams, { moje, mojeVychozi, bezni: true }), f, tym), { replace: true });
  const karty = filtrujNavrhy(vsechny, filtr);
  return (
    <div className="page ke-schvaleni">
      <h1>Ke schválení</h1>
      {tym ? (
        <p className="muted" data-schvaluje-tym>
          E-maily, které automatizace připravila a čekají, až je schválíš nebo vrátíš s poznámkou. Každý e-mail tvým klientům
          a klientům tvých Volajících čeká na tvoje schválení, proto tu napřed vidíš všechny: super klienty i běžné klienty. Jen super
          klienty ukáže vypnutý filtr „Běžní klienti“.
        </p>
      ) : (
        <p className="muted">
          E-maily, které automatizace připravila a čekají, až je schválíš nebo vrátíš s poznámkou. Napřed jen klienti s označením Web
          na míru (super klienti); e-maily ostatních klientů ukáže filtr „Běžní klienti“.
        </p>
      )}
      {data && vsechny.length > 0 && (
        <FiltryZprav
          filtr={filtr}
          onFiltr={zmenFiltr}
          pocty={poctyNavrhu(vsechny, filtr)}
          stranka="navrhy"
          zobrazeno={karty.length}
          celkem={vsechny.length}
          mojeDostupne={moje}
          vlastnici={vlastnici}
          bezniDostupne
        />
      )}
      <ErrorBox>{chyba}</ErrorBox>
      {!data && !chyba && <p className="muted">Načítám…</p>}
      {data && vsechny.length === 0 && <p className="muted">Nic nečeká na schválení.</p>}
      {data && vsechny.length > 0 && karty.length === 0 && filtrZapnuty(filtr) && (
        <p className="muted" data-filtry-prazdne>Žádný návrh neodpovídá filtrům.</p>
      )}
      {karty.map((p) => (
        <Karta key={p.navrh.id} p={p} onZmena={() => void nacti()} onProfil={() => setProfil(p.kontakt)} />
      ))}
      {/* migrace 088 (Albert 29. 11. 2026): uložený řádek jde zpátky do detailu (onSaved). Bez něj detail porovnával další
          úpravy se starým řádkem: po uložené změně stavu chtěl důvod znovu a Uložit změny nešlo. */}
      {profil && (
        <KontaktDrawer
          kontakt={profil}
          onSaved={(k) => setProfil(k)}
          onClose={() => {
            setProfil(null);
            void nacti();
          }}
        />
      )}
    </div>
  );
}

function Karta({ p, onZmena, onProfil }: { p: KeSchvaleniPolozka; onZmena: () => void; onProfil: () => void }) {
  const gmail = gmailOdkaz(p.kontakt);
  const vlastnik = vlastnikRadek(p.super_klient);   // 099
  return (
    <section className="card ke-schvaleni-karta" data-ke-schvaleni={p.navrh.id}>
      <header className="ke-schvaleni-hlava">
        <strong>
          <KlientJmeno kontaktId={p.kontakt.id} kontakt={p.kontakt} jmeno={p.kontakt.name ?? `#${p.kontakt.id}`} onOtevri={onProfil} />
        </strong>{' '}
        {p.kontakt.segment && <span className="muted">{p.kontakt.segment}</span>} <WebNaMiruOdznak kontaktId={p.kontakt.id} />
        <div className="muted ke-schvaleni-meta">
          {p.super_klient ? `${p.super_klient.faze_text}; ` : ''}schvaluje {p.schvalovatel ?? '?'}; čeká od {casKontroly(p.navrh.vytvoreno)}
        </div>
        {vlastnik && (
          <div className="muted ke-schvaleni-vlastnik" data-super-vlastnik>
            {vlastnik}
          </div>
        )}
      </header>
      <PrehledPanel kontakt={p.kontakt} naKarte />
      <NavrhKarta navrh={p.navrh} onZmena={onZmena} />
      <div className="ke-schvaleni-odkazy">
        <button type="button" className="btn" onClick={onProfil}>
          Profil klienta
        </button>
        {p.navrh.chat_thread_id !== null && (
          <Link className="btn" to={`/zpravy?vlakno=${p.navrh.chat_thread_id}`}>
            Vlákno v appce
          </Link>
        )}
        {gmail && (
          <a className="btn" href={gmail} target="_blank" rel="noreferrer">
            Celá konverzace v Gmailu
          </a>
        )}
      </div>
    </section>
  );
}
