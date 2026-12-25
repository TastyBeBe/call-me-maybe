# Call me maybe — interní obvolávací appka WEBDOMOV

## Nové rozhraní je v produkci (od 10. 12. 2026)

Redesign z větve `preview/glass` (schválený commit `488c2b2`, vychází z `b114d40`) běží od 10. 12. 2026 na hlavní
adrese https://tastybebe.github.io/call-me-maybe/ (Albertův pokyn). Další vývoj staví na něm. Push na `main`
automaticky nasazuje aplikaci.

- Starý vzhled je trvale zálohovaný: tag `pre-redesign-2026-12-10`, větev `backup/pre-redesign-2026-12-10` (zdroj)
  a `backup/pre-redesign-2026-12-10-build` (nasazené soubory). Návrat: `docs/NAVRAT-KE-STAREMU-VZHLEDU.md`.
- Návod pro tým, jak si appku přidat na plochu: `docs/instalace/Na-plochu.png` a `.pdf` (QR kód vede na hlavní adresu).
- [Ukázka s vymyšlenými kontakty](https://tastybebe.github.io/call-me-maybe-preview/demo/#/oznacene)
  zůstává na adrese náhledu. Po odhlášení lze vybrat jinou roli. Obnovení stránky vrátí ukázková data.
- Připojená kopie náhledu (`https://tastybebe.github.io/call-me-maybe-preview/app/`) už není potřeba. Kdo si ji
  nainstaloval, přidá si na plochu hlavní adresu (náhled má vlastní úložiště, takže se jednou znovu přihlásí)
  a ikonu náhledu smaže.

Na iPhonu otevřete odkaz v Safari, klepněte na Sdílet a Přidat na plochu.
Na Androidu použijte v Chromu Instalovat aplikaci nebo Přidat na plochu.
Jde o instalovatelnou webovou aplikaci. Práce s daty vyžaduje internet.
Service worker obsluhuje pouze navigaci ve vlastní složce. Při výpadku nabídne
nový pokus. Neukládá odpovědi s údaji klientů a neopakuje zápisy.

### Rozhraní

Navigace je na počítači vlevo a na telefonu dole. Další otevře všechny dostupné
stránky, legendu s hledáním, zvuk a odhlášení. Sklo patří hlavně navigaci.
Dlouhé seznamy mají jednolité pozadí. Barvu vždy doplňuje text nebo ikona.
Společné styly jsou v `styles.css` a `glass.css`, navigace v `shell.css`,
filtry v `filters.css` a jednotlivé nástroje v `sections.css`.

Výběr lidí a oboru určuje rozsah seznamu. Zrušit vše ponechá tento rozsah
a vymaže hledání, řazení a ostatní podmínky. U označených klientů stačí
jeden ze zaškrtnutých důvodů. Stejný klient může být ve více počtech.
Původní statistika dnů na prvním místě používá dosavadní klíč v prohlížeči.
Historické poznámky níže popisují i dřívější verze.

### Sestavení a kontrola

`npm run build` sestaví běžnou aplikaci. `npm run build:review` vytvoří
`dist/review/demo` a `dist/review/app`. Do samostatného repozitáře
`TastyBeBe/call-me-maybe-preview` patří pouze obsah `dist/review/` včetně
`.nojekyll`. Obě varianty mají vlastní rozsah instalace a předponu úložiště.
GitHub Pages sdílí původ mezi projekty účtu. Předpony chrání před nechtěným
přepsáním nastavení, samy o sobě nejsou bezpečnostní hranicí.

Po `npm test` a `npm run test:e2e` lze ověřit i sestavený náhled.
Pro následující příkazy spusťte z kořene projektu
`python3 -m http.server 57863 --bind 127.0.0.1 --directory dist`.
Testy používají Playwright s Chromium a WebKit. Mimo místní instalaci Webdomov
nastavte `PLAYWRIGHT_MODULE` na cestu k balíčku playwright.

```sh
REVIEW_URL=http://127.0.0.1:57863/review/demo/ node tests/review-layout.mjs
node tests/install-review.mjs
node tests/audio-review.mjs
node tests/offline-review.mjs
```

Po schválení použijte pro trvalou instalaci cílovou adresu aplikace.
Instalace z náhledu zůstane svázaná s adresou náhledu.


Webová aplikace pro volající a adminy projektu WEBDOMOV (prodej webů po telefonu).
Klienti jsou ve dvou přísně oddělených segmentech: **chaty** (majitelé chat a chalup)
a od migrace 028 **architekti** (docs/ARCHITEKTI.md v repozitáři webdomov). Volající
dostávají kontakty z fronty jeden po druhém, zapisují výsledky hovorů a sledují svoje
statistiky. Admin navíc spravuje celou databázi kontaktů, odpovídá na dotazy AI agentů
a zakládá uživatele.

## Technologie

- **Vite + React + TypeScript**, routing přes `HashRouter` (funguje na GitHub Pages
  bez serverové konfigurace).
- **Žádná komponentová knihovna** — ručně psané CSS podle interního design jazyka
  (viz `../app-design-tokens.md`).
- Backend: **Supabase PostgREST RPC** — čisté `fetch` na
  `POST {SUPABASE_URL}/rest/v1/rpc/{funkce}` s hlavičkami `apikey` a
  `Authorization: Bearer {anon key}`. Platný DB kontrakt jsou migrace
  `../db/migration_0NN_*.sql` (poslední definice funkce vyhrává). `../db/schema.sql`
  je zastaralý výchozí stav a proti živé DB se NIKDY nespouští.

## Lokální vývoj

```bash
npm install
npm run dev      # dev server ⚠ bez DEMO jede proti ŽIVÉ DB, viz níž
npm run build    # produkční build do dist/ (tsc -b, zapnuté noUnusedLocals, pak vite build)
npm run preview  # náhled produkčního buildu
npm test         # test chování segmentu, e-mailového příznaku, volání, rozvrhu, od 056 filtrů, od úkolu 11 panelu filtrů, od 062 dovolání, od úkolu 12 časovače práce a důvodu odmítnutí, od úkolu 10 výběru lidí, od úkolu 13 Přehledu vedení, od úkolu 14a jeho záložek a grafů a od úkolu 14b jeho nastavení (cíle, náklady, výplaty provizí) a od úkolu 14c parity mocku s databází 073 a 074, od migrace 088 uložení detailu klienta nad demo mockem (bez sítě, bez živé DB)
npm run test:e2e # zkouška stránek v DEMO v headless prohlížeči (viz níž)
```

## Nastavení Supabase (URL + anon klíč)

⚠ OPRAVENO 2026-09-28: dřív tu stálo, že appka nemá klíče zapečené v kódu a že bez
nastavení běží DEMO. Neplatí to. `src/config.ts` má jako zálohu **živou adresu
a veřejný (publishable) klíč**, takže appka bez čehokoli v `localStorage` jede proti
živé databázi. `#/setup` jen zapíše jinou adresu a klíč do `localStorage` prohlížeče
(klíče `volacka_supabase_url` a `volacka_anon_key`); záloha platí, kde nic uloženého není.

## DEMO režim

DEMO běží jen tehdy, když je v `localStorage` adresa, která po oříznutí mezer zůstane
prázdná: `localStorage.setItem('volacka_supabase_url', ' ')` (jedna mezera) **před**
načtením appky. Pak appka jede nad in-memory mockem (`src/api/mock.ts`) se stejným RPC
rozhraním a falešnými kontakty (data žijí jen do reloadu stránky).

**Zkoušet jen v DEMO.** Bez DEMO sahá appka na živá data. ⚠ OPRAVENO 2026-09-28: dřív
tu stálo `npx vite preview --port 5178 (port z .claude/launch.json)`, ale náhled
`call-me-maybe` v `.claude/launch.json` spouští `npm run dev -- --port 5178`, tedy **dev
server** s React StrictMode, který volá efekt dvakrát (dvě `next_contact` = dva zámky).
Obě cesty jedou proti živé DB, dokud DEMO není nastavené:

- **Automaticky:** `npm run test:e2e` (`tests/demo-e2e.mjs`) sestaví appku do dočasné
  složky, servíruje ji jen na 127.0.0.1, nastaví DEMO a vypnutý zvuk před načtením appky,
  každý požadavek mimo 127.0.0.1 zahodí (požadavek na Supabase = FAIL) a pouští přepínač
  ve volání, filtry seznamů a detail kontaktu i s odpověďmi mimo pořadí (zpoždění přes
  háček `__volackaDemoTest` v `src/api/mock.ts`, jen DEMO). Potřebuje Playwright
  (`PLAYWRIGHT_MODULE` nebo `~/webdomov/architect-templates/node_modules`) a prohlížeč
  (`PLAYWRIGHT_BROWSERS_PATH` nebo `~/webdomov-nastroje/pw`); bez nich skončí
  „NEJDE ZMĚŘIT" s kódem 2.
  Od migrace 061 (Albert 2. 11. 2026) měří blok O61 i to, že se Označené, Moji klienti a Kontakty na šířkách 1920 až
  360 px nikde neposouvají do strany (Volající i super admin), a okno „Zavolal/a jsem“ na telefonu i z detailu.
- **Ručně:** produkční build `npm run build` a `npx vite preview --port 5178 --strictPort`
  (bez StrictMode), nebo náhled `call-me-maybe` z `.claude/launch.json` (dev server).
  V obou případech nejdřív, **před prvním přihlášením**, `volacka_supabase_url = ' '`
  (v Playwrightu `page.addInitScript`, v panelu náhledu v konzoli a znovu načíst)
  a vypnutý zvuk (`volacka_sfx_enabled`, `volacka_music_enabled`,
  `volacka_pig_enabled` = `'0'`), pak přihlášení demo účtem.

Demo přihlášení (jen DEMO, falešná data v paměti):

| role                         | jméno     | heslo     |
| ---------------------------- | --------- | --------- |
| super admin + majitel (Albert) | `admin`   | `admin`   |
| super admin (Mikuláš)        | `mikulas` | `mikulas` |
| Volající (Eva, pod Albertem)    | `eva`     | `eva`     |
| Volající (Petra, pod Albertem; rozvrh nastavený a zamčený, je pozadu) | `petra`   | `volam`   |
| Volající (Honza, pod Mikulášem; rozvrh ještě nemá) | `honza`   | `volam`   |

⚠ Od migrace 042 jsou Petra a Honza Volající (role `admin`) jako Eva; NAHRAZUJE „volající (caller)“.
Eva má v demu rozvrh a je napřed. Hovory minulých dnů týdne jsou v demu jen pro rozvrh (mimo `callLog`).

Demo mock (`src/api/mock.ts`) má stejná pravidla viditelnosti jako server (migrace 023
až 038, role z 042, z 045 jména kolegů v poznámkách, u příznaku a zámku a v hledání maskovaná, Volajícímu bez `total` a `top_prodejce`, u cizího kontaktu jen allowlist `KLICE_CIZI` se `skryto: true`, filtr stavu a hledání v poznámce jen nad jeho klienty, příznak a zámek cizího odmítnut, vlákna o cizím klientovi skrytá; ⚠ NAHRAZUJE „023 až 036“, mock už zrcadlí i 037 a 038): i hledání osobního IČO jen celým číslem a jen u kontaktů, které smí upravit, IČO
ateliéru rovné osobnímu skryté s ním, vlastní karta ve volání napřed a strop 10 vrácení do
fronty za hodinu (audit 1. 10., APP-4 a APP-5; `npm test` blok L). Od migrace 077 (Albert 20. 11. 2026 večer) i právo úprav
jako server: `canEdit` = Albert (majitel) a Mikuláš (`mikulas`) u každého klienta (Pavel v demu není), ostatní super admini
u svých, svých lidí a klientů bez volajícího, Volající u svých (`npm test` blok SA v `tests/segment.test.mjs`, super admina
mimo seznam si test založí; ⚠ NAHRAZUJE 076 „každý super admin u každého klienta“; ⚠ od migrace 089 `canEdit` = každý
super admin kromě Kryštofa, mock ho pozná podle jména `krystof`, oddíl 089 výš). Chaty mají id 1 až 9
a 90 až 92 (od migrace 050 i 10 až 13 a 20 až 23 pro kalendář hovorů a výdělek, viz oddíl Volání 050, od 051 i 24 bez ceny, oddíl Cena 051), falešní architekti id 300 až 303 (jen adresy `example.cz`, telefony s předvolbou 999, IČO `11111111` a `22222222` s neplatným
kontrolním součtem): 300 a 301 jsou ve frontě, 302 je nedovolaný s příznakem a bez
e-mailu (volala Petra), 303 má odeslaný návrh a čeká na odpověď (volal Honza).

Od migrace 064 (obory, Albert 7. 11. 2026; návrh oborů oddíl 6): registr nik (`app_obor_niky`, `src/obory.ts`) má v demu
čtyři niky ve stavu `priprava` jako seed serveru (ceny 7 000 Kč, hosting 1 000 Kč ročně, funkce navíc podle domluvy, volají
všichni; Albert 8. 11. 2026), takže appka vypadá jako dřív: přepínač jen Chaty · Architekti, žádné volání `app_zavolat_jinde`.
Zapnout niku v demu jde jen klíčem `localStorage.volacka_demo_obory` nastaveným **před** načtením appky (čárkami oddělené
klíče nik, např. `autoservis`; `vse` = všechny čtyři): zapne ji (`stav = zapnuto`) a přidá smyšlené firmy id 400 až 413
(autoservis, každý stav webu a hodnocení aspoň jednou) a 420 až 441 (ostatní niky), názvy „Ukázka / Vzor / Příklad“,
adresy `example.cz`, telefony s předvolbou 999. Pak se na přepínači objeví „Obory“ a druhá řada nik, karta firmy oboru
s panelem „jejich web“ (odkaz, hodnocení A až F, věta o stavu webu, nejvýš dvě věty o nedostatcích, „potvrď e-mail
v hovoru“), řádek „Máš naplánovaný hovor: …“ pro jiný segment a stránka `#/jak-volat`. Testy: `npm test` bloky NK a I6
(segment), FO (volání), OF (filtry), `npm run test:e2e` blok OB.
Registr se načítá znovu bez přihlášení (recenze kroku B9, 8. 11. 2026; ⚠ NAHRAZUJE „jednou za přihlášení“): při příchodu
na Volání a na Jak volat, při návratu do okna nebo záložky, každých 5 minut (`OBNOVA_NIK_MS`) a po chybě next_contact
„Obor … zatím není spuštěný.“ / „… volají jen vybraní volající.“ (pak místo chyby prázdná fronta niky s hláškou serveru).
Volající s otevřenou appkou tak zapnutý autoservis uvidí nejpozději do 5 minut, při přepnutí do okna hned. E2E OB5 až OB7
to v demu zkouší háčky `zapniNiku`, `nastavStavNiky` a `naplanujDosly` (`globalThis.__volackaDemoTest`, jen testy).

Od migrace 060 (Albert 1. 11. 2026, oddíl Označení 060 níž) má demo i označení k zavolání: mock je počítá stejně jako tick
(`obnovOznaceni` v `src/api/mock.ts`, první běh s lhůtou 10 pracovních dní jako migrace, každé další označení 5). Chaty 93 až
98 (adresy `example.cz`, telefony 731 000 193 až 198): 93 Petra, návrh bez odpovědi, známka A a hvězda; 94 Petra, změny bez
odpovědi, s příznakem a přehledem od automatizace; 95 Petra, návrh před 2 dny (ještě neoznačený); 96 Petra mu volala, zájem
zapsal Honza (označení je Honzovo, Petra ho nevidí); 97 nabídka z připomínky kampaně bez odpovědi (označená, Mikuláš); 98
odmítl a dostal slevu (neoznačí se, rozhodnutí 2). Označení mají i 5 a 303 (Honza) a 90 až 92 (bez volajícího). Kdo se má
označit, mlčí aspoň 15 kalendářních dní, tedy v každý den aspoň 7 pracovních (i přes Vánoce): testy nezávisí na dni.
Od migrace 063 (Albert 1. 11. 2026, druhá etapa, oddíl Označení 063 níž): 96 má Honzovo označení už z doby před 16 dny,
lhůta 5 pracovních dní minula a před 2 dny mu odešla připomínka e-mailem (naše poslední zpráva; Petra označení ani čas
nevidí); 24 (Honza, schválil web) má hvězdu od automatizace s důvodem.
⚠ Chata 92 má místo příznaku `neodpovida` příznak `info_neoverene` od automatizace (migrace 060 příznaky `neodpovida`
zrušila); NAHRAZUJE „92 má příznak neodpovídá“ z migrace 014.
Od migrace 061 (Albert 2. 11. 2026, oddíl Kompaktní seznamy 061 níž) vidí příznak `info_neoverene` (92 a 94) jen super admin
a Albert: Mikuláš i Albert mají v Označených pilulku „Údaje z internetu (2)“, Petra u svého klienta 94 příznak nevidí nikde
(mock ho Volajícímu nepošle jako server 061 a appka ho navíc sama zahodí).

## Volání 050: nerelevantní, přeplánovat, kalendář hovorů, výdělek (Albert 21. 10. 2026)

Server: `../db/migration_050_volani_kalendar_vydelek.sql` (spouští se PŘED appkou). Albert 21. 10. 2026: v Moji klienti
známka a cena, ve volání „Nerelevantní“ (třeba starší lidé, do statistik ne jako odmítnutí) a „Přeplánovat“ („Hey, I'm at
work, call me at this time“), nová záložka s kalendářem lidí k zavolání (super admini i kalendáře ostatních), připomínka
v den hovoru a ve statistikách kolik volající vydělal celkem a tento týden (30 % z ceny webu, ne z hostingu).

- **Moji klienti**: sloupce Známka (A, B, C) a Cena: čistá částka jako „7 000 Kč“, jiný text tak, jak ho kdo zapsal
  (dlouhý zkrácený, celý v nápovědě), pod ní menší „hosting …“; „x“, „-“ a podobné = nezadáno (`cenaText` v `src/ui.tsx`).
  ⚠ 22. 10. 2026 (Albert, migrace 051) NAHRAZUJE pomlčku u nezadané ceny: nedohodnutá cena je „n/a“ (viz oddíl Cena 051).
  Na telefonu se do strany posouvá jen tabulka v rámečku. ⚠ NAHRAZENO 2. 11. 2026 (Albert, migrace 061, oddíl Kompaktní
  seznamy 061): Moji klienti, Kontakty i Označené mají řádky o dvou řádcích bez posunu do strany na každé šířce.
- **Volání**: pod třemi hlavními tlačítky menší **Nerelevantní** (okno s povinným důvodem: rychlé „starší člověk“,
  „není majitel“, „objekt neexistuje / nepronajímá“ nebo vlastní text; kontakt se už nevolá ani nepíše a do konverze se
  nepočítá) a **Přeplánovat** (výběr času: Za hodinu, Dnes 18:00, Zítra 9:00, Zítra 14:00, Za týden nebo den a čas;
  věta „Zavoláš zítra v 9:00 (za 11 h).“; poznámka z karty se přenese; `resolve_call` s `p_kdy` nejdřív za 15 minut,
  okno to hlídá stejnou hláškou a dřívější rychlé volby nenabídne; kontakt zůstane ve frontě a ve zvolený čas přijde
  tomu, kdo ho přeplánoval, jako první karta). Karta z kalendáře má nahoře cedulku „Naplánovaný hovor …“.
  `#/call?zavolat=<id>` vezme kartu přes `zavolat_vzit` (stejná kontrola pozdních odpovědí jako `next_contact`,
  závislosti `loadNext` beze změny, kontrola 75) a parametr z adresy hned zmizí; rozdělanou kartu nejdřív potvrdí.
  Zvolený segment se nemění (po recenzi 21. 10. 2026, ⚠ NAHRAZUJE „segment jde za kartou“): karta z jiného segmentu má
  žlutou cedulku „Po tomhle hovoru dostaneš …“. „Zapsat Nedovoláno“ v okně přepnutí zůstává (kontrola 102). Okna
  Nerelevantní a Přeplánovat jdou z klávesnice (fokus v okně, Escape zavře, fokus se vrátí).
- **Kalendář** (`#/kalendar`, záložka „kalendář“ s odznakem = vlastní hovory na dnešek a po termínu, dlaždice na Domů):
  Po termínu, Dnes, Nadcházející po dnech, Hotové a zrušené za 14 dní (sbalené). U hovoru Zavolat teď (kontakt ve frontě
  a jen ten, kdo má volat), číslo k vytočení, Hotovo (jen klient mimo frontu; server klienta ve frontě odmítne), Přesunout
  a Zrušit s potvrzením. Volající vidí jen svůj (server cizí odmítne), super admin si vybere sebe, kohokoli nebo
  „Všichni volající“ a při přesunu vybere, kdo zavolá. Hovor jde naplánovat i v detailu kontaktu (Moji klienti, Kontakty:
  „Naplánovat hovor“). Po recenzi 21. 10. 2026 (⚠ NAHRAZUJE „u cizího kontaktu Volajícího taky, rozhodne server“):
  Volající jen u svého klienta, tedy u kohokoli, komu kdy volal, v jakémkoli stavu (Albert 22. 10. 2026: „anyone who has been
  called by that caller … even people who didn't pick up or were irrelevant“; klient mimo frontu přijde v kalendáři s číslem
  a Hotovo, test volani Q) (kontakt z fronty přeplánuje při hovoru; podle naplánování volného kontaktu by zjistil,
  jestli mu někdo z firmy volal), super admin u každého a volný kontakt z fronty tím tomu člověku rezervuje. Detail při
  otevření načte čekající hovor (`zavolat_kontaktu`: kdy, kdo, poznámka) a okno ho přesune (předvybraný ten, kdo ho má,
  předvyplněná poznámka). Hovor deaktivovaného člověka nic neblokuje a další naplánování ho nahradí. Okno času je
  sdílené (`src/components/ZavolatModal.tsx`), čas je vždy pražský jako na serveru (`src/praha.ts`).
- **Připomínky** (`src/zavolat.tsx`): každou minutu a hned po každé změně si appka načte vlastní čekající hovory
  (`p_jen_cekajici`); lišta na Domů „Dnes máš zavolat …“ s časy a upozornění v rohu (`role="status"`) 5 minut před až
  30 minut po čase hovoru, se zvukem podle nastavení zvuků, s tlačítky Zavolat teď a Později; každý hovor v jednom čase
  jen jednou („id|kdy“ v `localStorage` `volacka_zavolat_pripomenuto_<user_id>`, přesunutý hovor připomene znovu).
  Stránka Kalendář druhý minutový dotaz nemá (načte se při otevření, po změně a když se čekající hovory při obnově
  připomínek změní). Server bez migrace 050: nic se neukáže, chyba ne.
- **Statistiky**: karty Nerelevantní a Přeplánováno a oddíl **Vyděláno** (`statistiky_volani`): celkem, tento týden
  (po až ne v Praze) v Kč, eura zvlášť, „30 % z ceny webu, hosting se nepočítá“, upozornění na prodeje, u kterých cena
  nejde přečíst (rozpětí, „po domluvě“), a seznam prodaných webů (datum v Praze) s cenou (po nabídce poloviční ceny
  částka ze slevy, jak ji agent zapsal) a provizí (od migrace 051 prodej bez dohodnuté ceny zvlášť jako „n/a“, viz oddíl
  Cena 051). Každý prodej patří jen tomu, kdo zapsal poslední zájem (recenze
  21. 10. 2026, rozhodl Albert 22. 10. 2026: „Latest interest gets it“; my_stats „prodáno“ se nemění). Super admin vybere člověka (posílá `p_user_id`). Vysvětlivka: dovoláno = odmítli + zájem (nerelevantní ani
  přeplánované se nepočítají). Rozvrh: hovor je každý zapsaný výsledek, i nerelevantní a přeplánovaný.
- **Soukromí** (`../docs/ROLE-A-VIDITELNOST.md`): kalendář i výdělek Volající jen svůj; kontakt v kalendáři jde stejnou
  maskou jako v seznamech (cizí klient Volajícího jen jméno a kontakt se `skryto`), kdo hovor naplánoval, je u jiného
  Volajícího „jiný volající“. Appka jen neukazuje, co by server stejně odmítl.
- **Starý server** (bez 050): `p_kdy` se posílá jen u přeplánovaného hovoru, takže ostatní výsledky hovoru fungují dál;
  kalendář, připomínky a výdělek se tiše neukážou.
- **Demo**: Petra má hovor po termínu (karta 10, ve volání přijde první), hovor u klienta mimo frontu (9, Hotovo),
  kontakt z fronty, který jí na zítra naplánoval Albert (12, rezervovaný) a jeden hotový; Honza hovor na zítra (11). Petra prodala dřív Penzion Šumava
  (4 900 Kč → 1 470 Kč) a tento týden Chalupu Na Vršku (7 000 Kč → 2 100 Kč) a má jeden nerelevantní kontakt (13);
  Honza prodal web s cenou „6000-7000 Kč po domluvě“ (nejde přečíst) a jeden po slevě (3 500 Kč místo 7 000 Kč →
  1 050 Kč); Eva web za 250 eur (75 €). Mock zrcadlí server včetně hlášek (`resolve_call`, `next_contact` průchod 0b,
  `zavolat_*`, `statistiky_volani`, `app_cena_cist` jako `cenaCist`, trigger data prodeje).
- **Testy**: `npm test` blok volání (`tests/volani.test.mjs`: V výdělek a tabulka vzorků ceny shodná s test_050 mezi
  řádky „vzorky ceny: začátek/konec“, kontrola 204; M formátování; Z připomínky; K kalendář, práva a maska; N
  nerelevantní; P přeplánovat a co appka posílá serveru; R hovory deaktivovaného člověka; S zapojení) a `npm run test:e2e`
  bloky C (Moji klienti 1280 a 390 px), N, P, K (Petra a Mikuláš, 1280 a 390 px), K seg (segment se nepřepne potichu),
  H (odznak a lišta na Domů), T (detail kontaktu a upozornění) a E (výdělek, super admin vybírá člověka, 390 px).

## Cena 051: cena při „Mají zájem“ nepovinná, nedohodnutá = „n/a“ (Albert 22. 10. 2026)

Server: `../db/migration_051_cena_na.sql` (spouští se PŘED appkou: starý server bez 051 zájem bez ceny odmítne hláškou
„vyžaduje vyplněnou cenu webu“). Albert 22. 10. 2026: „make the web and hosting price optional at Mají zájem … earnings
count only once a price is known“ a nejnovější oprava „there's n/a on the hosting and on the prices when we haven't
arranged them yet“. ⚠ 22. 10. 2026 (Albert) NAHRAZUJE povinnou cenu webu i hostingu při zájmu (od 1. 9. 2026, commit
7c982cd), kvůli které volající psali výplně jako „7000 / hosting 0“ nebo „Xx“. Zapsané ceny se nepřepisují.

- **Volání**: „Cena webu (nepovinné)“ a „Cena hostingu (nepovinné)“ s nápovědou „Nech prázdné = n/a, cena zatím
  nedohodnutá“ a že se agent na cenu zeptá ve Zprávách (volajícího, super admina nebo Alberta), až klient web bude chtít,
  a tu pak klientovi napíše (Albert 22. 10. 2026 dopoledne: návrh bez dohodnuté ceny cenu neuvádí); povinná je jen známka (A, B, C). Prázdné pole (i jen mezery) i napsaná výplň („n/a“, „x“, „0“) jde
  serveru jako `null`, nikdy `''` ani text „n/a“ (`cenaProServer` v `src/ui.tsx`); server pak cenu, která u kontaktu už je,
  nepřepíše (`coalesce`, jako známka) a napsanou výplň sám taky uloží jako null (po revizi DB 22. 10. 2026).
- **Nedohodnutá cena** = prázdná nebo zástupná hodnota (x až xxx, yx, 1 až 3 pomlčky, n/a, n.a. a po revizi DB i nula:
  „0“, „00“, „0 Kč“, „0,-“; po `trim()`; `cenaNezadana` a `CENA_ZASTUPNA` v `src/ui.tsx`, zrcadlo serverové
  `app_cena_nezadana`; tabulka vzorků „vzorky nezadané ceny: začátek/konec“ v `tests/volani.test.mjs` je shodná
  s test_051, 20 řádků, kontrola 205). Text „n/a“ se do databáze nezapisuje.
- **Moji klienti** (Cena): web bez ceny šedé „n/a“, hosting bez ceny pod cenou webu „hosting n/a“, bez obou jen jedno
  šedé „n/a“ (nápověda „Cena webu ani hostingu zatím není dohodnutá“), web bez ceny a hosting s cenou „n/a“ a pod ním
  „hosting 1 000 Kč“. Kontakty sloupec s cenou nemají (cenu ukáže detail).
- **Detail kontaktu**: řádek jen ke čtení „cena webu: n/a · cena hostingu: n/a“ (jinak text, jak ho kdo zapsal); pole
  k úpravě mají nápovědu „n/a“ a vymazané pole i napsané „n/a“ nebo „0“ se uloží jako `null` (`update_kontakt` uloží, co
  dostane, proto to hlídá appka); pole pak ukáže uloženou hodnotu.
- **Statistiky** (Vyděláno): prodej, u kterého cena webu zatím není dohodnutá (bez slevy), má cenu i provizi „n/a“,
  do součtu se nepočítá a má vlastní upozornění („U 1 prodaného webu cena zatím není dohodnutá (n/a) … Započítá se sama,
  až bude cena webu v detailu klienta.“, `neznama`, `neznama_tyden`). „Cena nejde přečíst“ zůstává jen pro zapsanou
  nečitelnou cenu (`nejasne`). Server bez 051 `neznama` neposílá: appka počítá s nulou.
- **Demo**: Honza prodal tento týden Chalupu U Studánky (kontakt 24) bez ceny: v jeho výdělku „n/a“.
- **Testy**: `npm test` blok D (`tests/volani.test.mjs`: vzorky nezadané ceny, zájem bez ceny i s napsaným „n/a“ nebo
  „0“ uloží `null` a nesmaže stávající cenu, `cenaProServer`, známka povinná, výdělek `neznama`) a `npm run test:e2e`
  bloky A (zájem jen se známkou, Moji klienti, detail včetně napsaného „n/a“, Statistiky, 390 px) a C4 („n/a“ místo
  pomlčky).

## Statistiky za den, filtry Moji klienti a řazení 056 (Albert 27. 10. 2026)

Server: `../db/migration_056_statistiky_den_filtry.sql` (spouští se PŘED appkou; nová appka bez 056 jede dál a nové volby
jen řeknou, že je server ještě neumí). Albert 27. 10. 2026: „for the super admins … when we can see anyone's statistics,
we should also be able to see their statistics for a specific day“, v Moji klienti „the same like filters as we have in
the contacts. this only applies for the super admins“ a k oběma seznamům „sort them … from the newest to the oldest updated
client“.

- **Statistiky** (jen super admin): pod výběrem člověka „Za jaké období“: Celkem (od začátku, jako dřív) nebo Jeden den
  (výchozí dnes, šipky na předchozí a další den, tlačítko Dnes, nejvýš dnešek). Den je pražský (od půlnoci do půlnoci,
  i v den změny času) jako na serveru. Za den jsou všechna čísla jen toho dne: hovory, dovoláno, zájem, odmítnuto,
  nedovoláno, konverze, nerelevantní a přeplánováno (hovory z call_log toho dne) a prodáno (weby, které se ten den
  prodaly, podle `kontakt_prodej` jako výdělek, a u kterých měl ten člověk zájem; ne podle dne hovoru, součet dnů je
  celkem). Výdělek, dny jako #1 prodejce a Klienti podle stavu den nemají, v pohledu dne se neukazují (⚠ od migrace 069
  ani tabulka „Zájem podle volajících“, oddíl 069 níž). Server
  `all_stats(p_token, p_den)` (dál jen super admin), appka posílá `p_den` jen za den (`allStats(token, den)`).
- **Moji klienti** (jen super admin): nad klienty vybraného člověka stejné filtry jako Kontakty: stav s počty, známka,
  čekání na odpověď s koši (zapnutí = koš „k zavolání“) a sloupcem Čeká, hledání na serveru (jméno, studio, telefon, web,
  e-mail, město, IČO, poznámka) a řazení. Server `my_kontakty` s `p_status`, `p_rating`, `p_search`, `p_cekani`, `p_kos`
  a `p_razeni` jako list_kontakty (hledání v poznámce přes masku jmen kolegů, osobní IČO jen celým číslem u kontaktu, který
  smí upravit), total = počet po filtru, řádky s čekáním (`cekani_*`). Volající má Moji klienti beze změny (jen hledání
  v načtených řádcích a výchozí pořadí, appka mu nové parametry neposílá).
  ⚠ Od migrace 060 (Albert 1. 11. 2026, oddíl Označení 060 níž) má filtry, hledání na serveru i řazení v Moji klienti
  i Volající, jen nad svými klienty; NAHRAZUJE „jen super admin“ a „Volající má Moji klienti beze změny“ z tohoto bodu.
  Počty u stavů a košů má dál jen super admin.
  ⚠ Od 13. 11. 2026 (Albert: „when I selected Vera, it showed that there were two, but when I clicked on the filter, it
  didn't show a single listing“) berou počty u stavů a košů v Kontaktech i v Moji klienti všechny zapnuté filtry seznamu
  kromě samotného stavu (volající, hledání, čekání a koš, známka, hvězda, označení, mlčení, segment; u košů i stav), takže
  číslo u stavu je přesně počet řádků po kliknutí na něj (`filtryBezStavu` v `src/filtry.ts`, test `tests/filtry.test.mjs`
  blok V). NAHRAZUJE počty jen podle segmentu (Kontakty) a jen podle člověka a segmentu (Moji klienti), které se zapnutým
  volajícím nebo jiným filtrem ukazovaly čísla celé databáze.
- **Odkaz na e-maily v Gmailu** (Albert 13. 11. 2026: „a link to the email conversation which the automation is having
  with them“, volba „Gmail link only“ a „the Gmail link should be only visible to the super admins“): v detailu klienta
  řádek „e-maily: celá konverzace v Gmailu“ jen super adminovi (`src/gmail.ts`, `gmailOdkaz`): hledání všech adres klienta
  (e-mail, adresa pro rezervace, adresa souhlasu) v Gmailu automatizace domovwebu@gmail.com v nové záložce; otevře se
  jen tomu, kdo je do toho Gmailu přihlášený. Appka e-maily nemá a nic nového ze serveru nečte. Test `filtry.test.mjs`
  blok G.
- **Filtr „odpověděl, zatím nepotvrdil“** (migrace 068, Albert 13. 11. 2026: „a filter for all the clients who responded
  and the response wasn't that they refused us“): přepínač vedle „jen s hvězdou“ v Kontaktech, Moji klienti i Označených
  (`jenOdpovedel` ve `src/filtry.ts`, server `p_odpovedel` v `list_kontakty`, `my_kontakty` a `list_oznacene`). Pustí jen
  klienta, který nám napsal (`last_client_reply_at`), neodmítl a web ještě nepotvrdil: mimo Odmítnuto, Nekontaktovat,
  Nerelevantní, Nabídnuta sleva, Archiv – neodpověděl a mimo Schváleno, Faktura odeslána, Zaplaceno, Doména připojena,
  Hotovo (seznam doslova jako server, `STAVY_MIMO_068` v mocku). Volajícímu jen nad jeho klienty. Parametr jde jen
  zapnutý; server bez 068 = hláška `BEZ_068_ODPOVEDEL`. Test `tests/filtry.test.mjs` blok W, server `db/tests/test_068_*`.
- **Řazení** (Kontakty každý, Moji klienti super admin): „Řazení: výchozí“, „Podle poslední změny (od nejnovější)“
  a „Podle poslední změny (od nejstarší)“ (`RazeniSelect` v `src/ui.tsx`). Poslední změna = sloupec Změněno
  (`updated_at`): posune ji hovor, úprava v detailu, příznak a kalendář v appce, změna stavu od agenta ne (automatizace
  `updated_at` nepíše). Volajícímu server v Kontaktech řadí podle změny jen jeho klienty, cizí kontakty jsou dál za nimi
  jen podle čísla (045: datum změny cizího kontaktu by prozradilo průběh); nápověda nad tabulkou to říká.
  ⚠ Od migrace 057 (oddíl níž) je poslední změna i změna od automatizace (`posledni_zmena`) a přibylo řazení podle
  posledního hovoru (NAHRAZUJE „Poslední změna = `updated_at`, změna stavu od agenta ne“).
- **Starý server** (bez 056): `p_den`, `p_razeni` a filtry Moji klienti jdou jen, když jsou zapnuté; na PGRST202 appka
  řekne, co server ještě neumí (`BEZ_056_DEN`, `BEZ_056_RAZENI`, `BEZ_056_FILTRY` v `src/api/supabase.ts`). Stará appka
  s 056 funguje beze změny (posílá jen staré parametry).
- **Demo**: mock dělá totéž (den v Praze, prodáno podle dne prodeje, filtry a hledání s maskou jako server, řazení podle
  `updated_at` a u Volajícího cizí jen podle čísla, stejná hláška „Neplatné řazení: …“).
- **Testy**: `npm test` soubor `tests/filtry.test.mjs` (D den, F filtry a shoda s Kontakty, R řazení, S co appka posílá
  serveru, U zapojení stránek) a `npm run test:e2e` bloky D056 (den, 1280 a 390 px, Volající výběr nemá), F056 (filtry
  a řazení Moji klienti, 1280 a 390 px, Volající beze změny) a R056 (řazení Kontakty, Volající napřed svoji). Server:
  `../db/tests/test_056_statistiky_den_filtry.sql`; kontrola 217 v repu webdomov.

## Řazení podle poslední změny a posledního hovoru 057 (Albert 28. 10. 2026)

Server: `../db/migration_057_razeni_zmena_hovor.sql` (spouští se PŘED appkou). Albert 28. 10. 2026: „I think there should be
both filters. One for the latest change regarding anything like if we send them a proposal or status change, and the second
one should be just the last time they were called, or the moment they were called, the day they were called.“

- **Poslední změna** (sloupec Změněno, řazení „Podle poslední změny“): nejpozdější z úpravy v appce (`updated_at`), změny
  stavu (i od automatizace: návrh odeslán, schváleno, faktura), odeslaného návrhu a naší odpovědi nebo odpovědi klienta
  z pošty. Server ji posílá jako `posledni_zmena` (list_kontakty, my_kontakty); appka ukáže `zmenenoKdy` (novější
  z `posledni_zmena` a `updated_at`, proti serveru bez 057 `updated_at`). Hodnoty řazení zůstaly `zmena_nejnovejsi`
  a `zmena_nejstarsi`, takže stará appka s 057 řadí stejně jako nová.
- **Poslední hovor** (nový sloupec s datem a časem, řazení „Podle posledního hovoru“ od nejnovějšího i nejstaršího,
  `hovor_nejnovejsi`, `hovor_nejstarsi`): `posledni_hovor` z call_log, kontakty bez hovoru jsou v obou směrech na konci.
  Super admin a Albert vidí hovory všech lidí. **Volající jen svoje**, i u svých klientů (045: o hovorech kolegů nezjistí
  nic): sloupec se mu jmenuje „Můj poslední hovor“, řazení „Podle mého posledního hovoru“ a u cizího kontaktu je pomlčka
  (server klíč nepošle). Kontakty: řazení pro každého (Volajícímu jen mezi jeho klienty, cizí dál za nimi podle čísla,
  nápověda to říká); Moji klienti: sloupec pro každého, řazení jen super admin (jako filtry 056).
  ⚠ Od migrace 060 (Albert 1. 11. 2026) řadí v Moji klienti i Volající (mezi svými klienty) a řazení je šest (navíc
  „Nejdéle bez odpovědi“ a „Hvězda nejdřív“); NAHRAZUJE „řazení jen super admin“ v Moji klienti.
- **Starý server** (bez 057): řazení podle hovoru server odmítne a appka řekne `BEZ_057_HOVOR` (`src/api/supabase.ts`);
  sloupec posledního hovoru má pomlčky a Změněno ukazuje `updated_at`.
- **Demo**: mock dělá totéž (`posledniZmena`, `posledniHovor`, `hovoryOd`, klíče před maskou jako server). Prodané demo
  kontakty mají změnu stavu v den prodeje (`status_changed_at`, jako trigger na serveru), takže prodeje z tohoto týdne mají
  poslední změnu novější než `updated_at`; změna stavu v mocku (`resolveCall`, `updateKontakt`) ji posune.
- **Testy**: `npm test` soubor `tests/filtry.test.mjs` blok H (poslední změna z pěti sloupců, změna stavu od automatizace,
  hovory všech u super admina, jen vlastní u Volajícího, cizí bez klíčů, hláška bez 057, stránky) a upravené bloky R a U;
  `tests/segment.test.mjs` U9 (šest pomlček u cizího kontaktu); `npm run test:e2e` bloky R057 (1280 a 390 px: čtyři řazení,
  Změněno z poslední změny, sloupec a řazení podle hovoru, Moji klienti super admina) a R057 petra („Můj poslední hovor“
  jen z jeho hovorů) a U2 (pět pomlček). Server: `../db/tests/test_057_razeni_zmena_hovor.sql`; kontrola 217 v repu webdomov.

## Označení k zavolání, hvězda, filtry a přehled 060 (Albert 1. 11. 2026)

Server: `../db/migration_060_oznaceni_hvezda.sql` (spouští se PŘED appkou; nová appka bez 060 jede dál a nové věci jen řeknou,
že je server ještě neumí). Albert 1. 11. 2026: klient, který na naši zprávu víc než 5 pracovních dní neodpověděl, je označený
pro svého volajícího, „the caller always sees only the clients he called and are marked, not other callers' clients“, a
dovolání „should not count as two separate calls … as one call and as one client still“. Tohle je první etapa (označení, hvězda,
filtry, přehled jen ke čtení); připomínku e-mailem, hvězdu a zápis přehledu od automatizace přidává druhá etapa (oddíl 063 níž;
⚠ NAHRAZUJE „přidá automatizace ve stage 2“): přehled a hvězdu píše worker po jobu s klientem bez ohledu na přepínače, připomínky po
lhůtě a doplnění přehledů ostatním klientům tick zařadí až po zapnutí přepínačů `PRIPOMINKY_OZNACENI` a `PREHLED_DOPLNIT`
(zapíná je koordinující session po Albertově ano).

- **Filtry** (`src/components/SeznamFiltry.tsx`, stav filtrů `src/filtry.ts`): jeden řádek filtrů v Kontaktech, Moji klienti
  a Označených: segment, Stav (víc najednou), Známka (A, B, C, bez známky, víc najednou), Jen s hvězdou, Neodpověděl (na
  návrh, na změny; v Označených místo něj pilulky „Co je potřeba“), Mlčí od–do v pracovních dnech s předvolbami 5+, 10+,
  20+ a 30+, Řazení (navíc „Nejdéle bez odpovědi“ a „Hvězda nejdřív“), hledání a „Zrušit filtry“; super admin navíc
  volajícího (v Označených i „bez volajícího“). Filtry se kombinují (mezi filtry a zároveň, v jednom filtru nebo) a drží se
  ve stavu stránky, ne v adrese (`docs/ARCHITEKTI.md` 9.6). Jeden stav nebo jedna známka A až C jde serveru po staru
  (`p_status`, `p_rating`), víc hodnot a nové filtry v `p_statusy`, `p_znamky`, `p_jen_hvezda`, `p_kategorie`, `p_mlci_min`
  a `p_mlci_max`, a to jen když jsou zapnuté. ⚠ Volající má filtry, hledání na serveru i řazení i v Moji klienti, jen nad
  svými klienty; NAHRAZUJE „filtry Moji klienti jen super admin“ z oddílu 056 (počty u stavů a košů dál jen super admin).
  ⚠ Rozložení (jeden řádek, segment a člověk nad ním, „Zrušit filtry“) NAHRADIL od 17. 11. 2026 panel filtrů ve třech
  řadách, oddíl „Rozložení filtrů seznamů“ níž; filtry samotné a parametry serveru se nezměnily.
- **Sloupce**: Kontakty a Moji klienti „Mlčí“ (odznak označení a „12 prac. dní“; u cizího kontaktu Volajícímu pomlčka
  `Skryto`), hvězda u jména svého klienta. Označené: Co je potřeba, Mlčí („6 prac. dní od naší zprávy“ a zvlášť „mlčí od
  <den>“, když se liší: u návrhu od prvního návrhu; ⚠ recenze 2. 11. 2026 NAHRAZUJE „6 prac. dní od <den návrhu>“), Naše
  poslední zpráva, Klient naposledy (datum nebo „nikdy“), Lhůta, u super admina Volající.
- **Označené** (`#/oznacene`, `list_oznacene`): otevřená označení k zavolání, která přihlášený vidí (Volající jen svá),
  a klienti s příznakem jako dřív; s hvězdou nahoře. „Zavolal/a jsem“ otevře okno (`src/components/DovolaniOkno.tsx`) se
  čtyřmi výsledky (⚠ NAHRAZENO 2. 11. 2026, Albert, migrace 061: pět výsledků, pátý „Nic z toho výše“, a poznámka pro
  automatizaci u každého, oddíl Kompaktní seznamy 061 níž): „Nedovolal/a jsem se“ (označení zůstává, počítá pokusy), „Nechce
  web“ (stav odmítnuto), „Nechce, abychom ho kontaktovali“ (stav nekontaktovat) a „Mluvili jsme – co klient chce“ (text
  povinný: jde do poznámky a jako vzkaz automatizaci do vlákna kontaktu), a s „Velký zájem (hvězda)“; `zapis_hovor` nikdy nepíše call_log (statistiky, Rozvrh,
  výdělek ani fronta se nemění) a naplánovaný hovor vyřídí jako hovor z fronty (vlastní hotovo, cizí zrušený). Kdo kontakt
  nesmí upravit (`smi_upravit` false; ⚠ od migrace 077, Albert 20. 11. 2026 večer, třeba super admin mimo Alberta, Mikuláše
  a Pavla u klienta jiného týmu, NAHRAZUJE 076 „to super admin není nikdy“), dostane v okně jen „Nedovolal/a jsem se“ (server
  ostatní odmítne); důvod u „Nechce web“ a „Nechce, abychom ho kontaktovali“ nejvýš 450 znaků jako server (recenze
  2. 11. 2026). Lhůta: „Lhůta na zavolání do <den>“ (bez slibu e-mailu; ⚠ etapa 2, migrace 063: zůstává tak, ať je
  přepínač připomínek zapnutý, nebo ne, NAHRAZUJE „Připomínka e-mailem po <den>“; odeslanou připomínku
  ukáže řádek pod lhůtou, oddíl 063). Super admin a Albert ještě „Zrušit označení“ s povinným důvodem (`oznaceni_zavrit`).
- **Hvězda** (velký zájem nad známkou, `src/components/Hvezda.tsx`, ikona `HvezdaIcon`, jiná než u „Mají zájem“): ve
  volání zaškrtávátko „Velký zájem (hvězda)“ u zájmu (`nastav_hvezdu` až po uloženém `resolve_call`; když hvězda selže,
  zájem zůstane a appka řekne, ať ji dá v detailu), v detailu přepínač hned bez „Uložit změny“, v seznamech u svých klientů.
  Kdo smí: jako úprava kontaktu (`app_smi_upravit`). Kolegovo jméno u hvězdy je Volajícímu „jiný volající“.
- **Přehled klienta** (`src/components/PrehledPanel.tsx`, `kontakt_prehled`): v detailu a na kartě ve volání, jen u svého
  klienta (nikdy ve větvi cizího kontaktu): fakta (stav a od kdy, hvězda, označení s lhůtou, mlčení, první návrh, naše
  poslední zpráva, klient naposledy, nabídka slevy, naplánovaný hovor, cena) a texty automatizace „Teď a další krok“, „Co
  klient chce / napsal“, „Co jsme poslali a slíbili“, „Pozor“; bez textu „Přehled doplní automatizace po další e-mailové
  výměně.“ Na kartě ve volání jen, když je co říct navíc ke stavu. Seznamy přehled nenesou.
- **Popisky**: `bez_odpovedi` = „Archiv – neodpověděl“ (⚠ NAHRAZUJE „Neodpověděl“), kategorie „Neodpověděl na návrh“
  a „Neodpověděl na změny“. ⚠ Příznak `neodpovida` už nejde vybrat ani nastavit (`VOLITELNE_FLAGS` v `src/ui.tsx`, server
  ho odmítne); NAHRAZUJE „neodpovídá nasadí i člověk“ a slib v nápovědě příznaku, staré příznaky zůstávají jen v historii.
- **Soukromí** (jako 045): Volajícímu cizí kontakt žádnému novému filtru nevyhoví a nenese žádný nový klíč (allowlist
  `KLICE_CIZI` beze změny), označení vidí jen svoje (`volajici_id`), u společného klienta ani kolegovo.
- **Starý server** (bez 060): nové parametry jdou jen zapnuté; na PGRST202 appka řekne, co server ještě neumí
  (`BEZ_060_FILTRY`, `BEZ_060_RAZENI`, `BEZ_060_OZNACENE`, `BEZ_060_HOVOR`, `BEZ_060_HVEZDA`, `BEZ_060_PREHLED` v
  `src/api/supabase.ts`); Označené pak ukážou klienty s příznakem jako dřív (`list_flagged`).
- **Demo**: mock dělá totéž (pracovní dny se stejnými svátky v `src/praha.ts`, `obnovOznaceni` jako tick, vlastník podle
  posledního zájmu, kampaň ano a odmítnutí se slevou ne, stejné hlášky a pořadí kontrol), data v oddílu DEMO režim.
- **Testy**: `npm test` soubor `tests/filtry.test.mjs` blok O (pracovní dny, označení, filtry, soukromí, co appka posílá
  serveru, hlášky bez 060), `tests/segment.test.mjs` U10 (cizí řádky bez nových klíčů, větev cizího kontaktu bez přehledu
  a hvězdy), `tests/priznak.test.mjs` H7 a M7 (`neodpovida`), `tests/volani.test.mjs` blok Y (dovolání mimo call_log,
  hvězda ve volání) a `npm run test:e2e` bloky O060 (Označené 1280 a 390 px, okno a hvězda, přehled, super admin, filtry
  Kontaktů Volajícího, hvězda ve volání) a upravené F056, R057, U5. Server: `../db/tests/test_060_oznaceni.sql`.

## Kompaktní seznamy, příznak z internetu jen super adminům a pátý výsledek dovolání 061 (Albert 2. 11. 2026)

Server: `../db/migration_061_internet_jen_super_dovolani.sql` (spouští se PŘED appkou; nová appka proti serveru bez 061 jede
dál, jen „Nic z toho výše“ server odmítne a appka to řekne hláškou `BEZ_061_JINE`). Albert 2. 11. 2026: „you have to slide …
to the side and it's super inconvenient … make it a little bit more compact … or just fits into the screen without sliding
anywhere, and that includes the buttons“, „these four options. Plus … one more option which says none of it above. And plus
there should be a note“, u „Nedovolal/a jsem se“ „it shouldn't be removing the mark“ a k příznaku z internetu „only the super
admins will see this flag, but the callers don't need to see the [flag]“.

- **Kompaktní řádky** (`table.kontakty.kompakt` v `src/styles.css`; Označené, Moji klienti, Kontakty): ⚠ NAHRAZUJE širokou
  tabulku, která se posouvala do strany v rámečku (1 364 až 1 427 px v rámečku 1 180 px, poslední sloupec nebyl vidět na
  žádné šířce). Každý klient je řádek o dvou řádcích bez vodorovného posunu na každé šířce od 360 px, pro Volajícího i super
  admina. Nahoře hvězda, segment, jméno a telefon (v Označených telefon jako odkaz k vytočení a akce), pod tím ostatní údaje
  s malým popiskem (jen v CSS, `data-label`), které se na úzké obrazovce zalomí. Tabulka zůstává tabulkou (role v TSX, protože
  se mění `display`), hlavička je jen pro čtečky; prázdná buňka se nevykreslí a buňku jen s pomlčkou cizího kontaktu (`Skryto`)
  CSS schová (nápověda nad Kontakty to vysvětluje). Obsah buněk Moji klienti a Kontaktů se nemění; klepnutí na řádek dál
  otevře detail, telefon tam zůstává obyčejný text.
- **Řádek Označených**: 1. řádek hvězda, segment, jméno (tlačítko, otevře detail i z klávesnice), telefon jako odkaz
  k vytočení a akce „Zavolal/a jsem“ (označení; ⚠ od 062 i řádek jen s příznakem, když ho přihlášený smí zapsat), „Vyřešeno“ (příznak, který přihlášený smí zrušit, stejná práva jako
  v detailu: super admin každý, Volající u svého klienta) a super adminovi „Zrušit označení“. 2. řádek Co je potřeba, stav,
  mlčení („6 prac. dní od naší zprávy“ a „mlčí od …“), naše zpráva, klient naposledy, lhůta s „nedovoláno N×“, super adminovi
  „volá X“ nebo „bez volajícího“ a poznámka příznaku na dva řádky (celá v nápovědě a v detailu). „Vyřešeno“ v řádku zavolá
  `clear_flag` bez potvrzení (jako detail) a detail neotevře: bez označení řádek zmizí, s označením zůstane bez příznaku;
  věta o tom je v živé oblasti (`role="status"`). Na telefonu jsou akce na vlastním řádku přes celou šířku a větší.
- **Okno „Zavolal/a jsem“** (`src/components/DovolaniOkno.tsx`): pět výsledků (⚠ NAHRAZENO 2. 11. 2026 migrací 062: šest, i „Chce web“, a okno i bez označení, oddíl 062 níž), pátý „Nic z toho výše“ (`jine`: hovor
  proběhl, ale nesedí nic ze čtyř; označení se uzavře a počítá se jako úspěšné dovolání jako „Mluvili jsme“). Pod nimi vždy,
  i před výběrem, pole „Poznámka pro automatizaci“: povinná u „Mluvili jsme“ a „Nic z toho výše“ (`poznamkaPovinna`), jinak
  nepovinná; nejvýš 450 znaků u „Nechce web“ a „Nechce, abychom ho kontaktovali“ (server ji dává i do důvodu změny stavu),
  jinak 2 000; počítadlo „N / max“ zčervená, když je poznámka moc dlouhá (i po přepnutí na kratší výsledek). Poznámka jde
  serveru u každého výsledku (i „Nedovolal/a jsem se“, které dál označení neruší, jen přičte pokus). S právem kontakt upravit
  ji automatizace dostane jako u „Mluvili jsme“: řádek „[den jméno] Dovolání: <výsledek>: <poznámka>“ v poznámce kontaktu
  a vzkaz „Dovolání (jméno): <výsledek>: <poznámka>“ do vlákna. Kdo kontakt upravit nesmí (jen „Nedovolal/a jsem se“), toho
  poznámka zůstane jen v události `dovolani`, kterou appka nikde neukazuje; okno to řekne pod polem a po zápisu („Poznámka
  se uložila jen k záznamu pokusu, v appce ji nikdo neuvidí.“, `poznamka_predana` false; recenze 2. 11. 2026 ⚠ NAHRAZUJE
  slib historie, kterou appka nemá). Detail kontaktu má na telefonu pod sloupcem prasátka vlastní pruh vlevo jako stránka
  (`body.pig-layer .drawer`, obsah od 70 px), pilulky „Nerelevantní“ a „⏰ Přeplánovat“ ve volání nejsou užší než text
  a na úzkém telefonu se zalomí pod sebe. Okno i „Zrušit označení“ jdou přes `createPortal` do `body` nad sloupec prasátka (z detailu by
  jinak byla pod ním); okno je sloupec, posouvá se jen jeho tělo, chyba serveru a tlačítka zůstávají vidět.
- **Příznak „Údaje z internetu“ (`info_neoverene`) jen super adminům a Albertovi**: server 061 ho Volajícímu neposílá,
  appka ho navíc zahodí sama (`JEN_SUPER_FLAGS`, `priznakVidi`, `priznakProRoli` v `src/ui.tsx`): Volající nemá pilulku,
  odznak, počet, řádek jen s tímto příznakem, kartu ve volání, panel v detailu ani volbu ve výběru příznaku; skrytý příznak
  je pro něj jako žádný a „Označit klienta“ ho nahradí jeho vlastním (061 to dovolí). Super admin beze změny.
- **Demo**: chaty 92 a 94 mají `info_neoverene`: Petra (Volající) u svého klienta 94 příznak nevidí, Mikuláš a Albert ano
  („Údaje z internetu (2)“).
- **Testy**: `npm test` `tests/volani.test.mjs` blok W (pomocníci D1, pět výsledků, poznámka u každého výsledku, zapojení
  stránek), `tests/filtry.test.mjs` O15b, O15c a O16c, `tests/priznak.test.mjs` M4b a M4c; `npm run test:e2e` blok O61
  (O61a bez posunu do strany: Petra, Mikuláš a Albert × Označené, Moji klienti, Kontakty × 1920, 1440, 1280, 1024, 768, 390
  a 360 px, stránka, rámeček i každá buňka a tlačítko; O61b okno na 360×640, 390×844 a 1280×900 z řádku a 390×844 z detailu;
  O61c nedovolání s poznámkou nechá označení a „nedovoláno 1×“, „Nic z toho výše“ ho uzavře s poznámkou a vzkazem; O61d
  „Vyřešeno“ v řádku Volajícího i super admina; O61e „Údaje z internetu“ Volající nikde, super admin ano) a upravené L3a,
  O60e, O60h (⚠ O60k nahradil O61a). Server: `../db/tests/test_061_internet_jen_super_dovolani.sql`.

## „E-mail se vrátil“ u označení a věta u důvodu stavu (audit soudržnosti, Albert 2. 11. 2026)

Bez migrace (appka nad serverem 061). Albert 2. 11. 2026: „make sure that all the parts of the automation work together and
the agents don't get confused by what they're supposed to be doing“ (audit soudržnosti automatizace, nálezy STUCK-9 a R4).

- **„e-mail se vrátil“ v řádku Označených** (`EmailSeVratil` a `emailSeVratil` v `src/ui.tsx`, styl `.badge.ozn-odraz`):
  označený klient (Neodpověděl na návrh nebo na změny) s příznakem „Chybí e-mail“ (`chybi_email`, dává ho odraz našeho
  e-mailu, `../orchestrator/odrazy.py`) má hned za skupinou světlý odznak s růžovým okrajem „e-mail se vrátil“: klient návrh
  (u změn naši poslední zprávu) nejspíš nikdy neviděl, volající se ho tedy nemá ptát, jestli se na web podíval (nápověda
  odznaku: „… Při hovoru zjisti platný e-mail (víc v poznámce příznaku).“). Bez označení odznak není (příznak stačí sám),
  u jiných druhů příznaku taky ne (`email_neoveren` = adresa funguje, jen ji klient nepotvrdil). Řádek zůstává kompaktní,
  bez posunu do strany od 360 do 1920 px.
- **Věta u důvodu změny stavu v detailu** (`DUVOD_STAVU_NAPOVEDA` v `src/ui.tsx`): „Důvod čte automatizace jen u Odmítnuto
  (u architekta i u Nekontaktovat). Pokyn pro agenta napište do Vzkazů agentovi.“ ⚠ NAHRAZUJE „Důvod si přečte automatizace
  a podle něj pokračuje (třeba u „Odmítnuto“ po návrhu pošle jednu nabídku poloviční ceny).“ (migrace 059): důvod jiné změny
  stavu žádný agent nečte (předávat důvody začne až migrace 062).
- **Demo**: žádný označený klient příznak „Chybí e-mail“ nemá; e2e ho dá v detailu (93 Petra, 90 Mikuláš).
- **Testy**: `npm test` `tests/volani.test.mjs` blok AU (AU1 až AU5); `npm run test:e2e` blok AU (AU10a odznak hned za
  skupinou a před příznakem, 302 s příznakem bez označení bez odznaku; AU10b a AU10c bez posunu do strany na 1920 až 360 px
  pro Volajícího i super admina; AU11a věta u důvodu stavu, AU11b zavřený detail bez uložení nic nezmění).

## „Zavolal/a jsem“ všude, šestý výsledek „Chce web“ a menu stavů 062 (Albert 2. 11. 2026)

Server: `../db/migration_062_dovolani_vsude.sql` (pořadí nasazení v `../db/README-DEPLOY.md`, oddíl Migrace 062; appka až po
migraci: server bez 062 výsledek `chce_web` odmítne „Neplatný výsledek dovolání: chce_web. …“ a stará appka s 062 funguje dál).
Albert 2. 11. 2026: „I would like to have this also in my clients section … even if the client isn't marked yet and you call
them again, you should have like a I called them button … you can even add [it] to the contacts section“; k šestému výsledku
(A1) „Yes, you can add the sixth option“ a „if the client accepts it over the second call the automation should then … write him
an email … he should be sent the same website“; A3 „if the client refuses the preview on the first call, I don't think we should
be calling them again“; o menu stavů „Limit it“.

- **Tlačítko „Zavolal/a jsem“** (`src/components/DovolaniTlacitko.tsx`, pilulka z Označených s vlastním oknem): Označené (i řádek
  jen s příznakem), Moji klienti a Kontakty v 1. řádku za telefonem (buňka `td.radek-akce`, prázdná se schová; na telefonu do
  640 px jen ikona, název v `aria-label` a `title`), detail klienta bez označení (`PrehledPanel`: „Klient není v Označených.“
  s tlačítkem; u označení beze změny tlačítko u označení). Klik detail neotevře (`stopPropagation`, i klik na pozadí okna:
  okno je přes `createPortal`, ale události React jdou stromem komponent k řádku). Kdo ho vidí, říká `dovolatSmi` v `src/ui.tsx`:
  nikdy u cizího kontaktu Volajícího (`skryto`), u otevřeného označení, které přihlášený vidí, vždy, jinak jen s `smi_upravit`
  a mimo `DOVOLANI_NE` (fronta volání `nekontaktovano` a `nedovolano`, `nekontaktovat`, `nerelevantni`, `odmitnuto`
  a `sleva_nabidnuta`; kampaňová chata s nabídnutou slevou ho má přes své označení). Šest buněk `Skryto` v Kontaktech
  (kontrola 193) se nemění. Kterou větev zapíše, vybere server (`zapis_hovor`: označení přihlášeného = jako 061, jinak další
  hovor bez označení, odpověď `oznaceno` false a `oznaceni_id`, `otevrene`, `pokusy` null).
- **Okno** (`src/components/DovolaniOkno.tsx`): šest výsledků v pořadí Nedovolal/a jsem se, Chce web, Mluvili jsme – co klient
  chce, Nechce web, Nechce, abychom ho kontaktovali, Nic z toho výše (⚠ NAHRAZUJE pořadí 061 s pěti výsledky: „Chce web“ není
  hned vedle „Nechce web“, „Nic z toho výše“ zůstává poslední). „Chce web“ (`chce_web`) má nepovinnou poznámku, vzkaz agentovi
  jde vždy; nápověda „Klient web chce: automatizace mu pošle e-mail s odkazem a domluví zbytek (hosting, faktura).“, bez náhledu
  „Náhled ještě nemá: automatizace ho připraví (jen jeden).“, po prodeji „druhé potvrzení neposílá“, u architekta s náhledem
  „… poprosí o krátké písemné potvrzení, fakturu pošle až po něm“ (rozhodnutí D22 z 3. 11. 2026: odpovědi architektům slibují
  „Nic nefakturuji, dokud mi sám písemně nenapíšete, že web chcete“). Bez označení nahoře
  „Klient není v Označených: zapíše se další hovor, ve statistikách nový hovor není.“ a žádná věta o označení ani lhůtě.
  „Nechce web“ a „Nechce, abychom ho kontaktovali“ jsou vypnuté s větou serveru (`odmitnutiNejde`): po prodeji (`PRODEJ`),
  u Eskalace a Pozastaveno pro Volajícího a bez označení u klienta, kterého vede kolega (poslední volající „jiný volající“;
  server měří posledního zájemce, `oznaceni_vlastnik`). Věta po zápisu říká, kterou větev server vybral (`vetaOznaceni`: „Zapsáno
  jako další hovor bez označení.“, označení mezitím zmizelo, nebo se tím uzavřelo).
- **Kalendář**: Hotovo u klienta mimo frontu, kterému jde dovolání zapsat, otevře stejné okno; když hovor, na který člověk klikl,
  po zápisu pořád čeká (pozdější den, server vyřídí jen hovory do konce dneška; hovor kolegy u super admina), uzavře ho appka
  (`zavolat_hotovo`, „dovolání: …“); po „Nedovolal/a jsem se“ zůstává a stránka to řekne. Ostatní klienti mimo frontu mají
  Hotovo s textem jako dřív (od migrace 063 text i do vlákna klienta, oddíl 063), klient ve frontě Zavolat teď.
- **Detail** (`src/components/KontaktDrawer.tsx`): menu stavů jen se stavy, které člověk smí nastavit (`stavyVMenu`: bez Nabídnuté
  slevy, tu nastavuje automatizace; Ozve se později a Archiv – neodpověděl jen klientovi s návrhem; stávající stav vždy), u
  Nekontaktovat, Nerelevantní a Odmítnuto bez Naplánovat hovor (`hovorPlanovatSmi`) a změna na ně řekne „Naplánované hovory
  klienta se tím zruší.“; pod poznámkou „Nové řádky, které do poznámky připíšeš, dostane po uložení automatizace jako vzkaz
  agentovi.“ (server pošle nové řádky jako „Poznámka (jméno): …“) a vzkazy se po uložení načtou znovu. Platí i pro Alberta.
- **Testy**: `npm test` `tests/filtry.test.mjs` blok O9 přepsaný na obě větve (O9, O9b až O9t: věty a stráže serveru, šestý
  výsledek, označení kolegy, naplánované hovory do konce dneška, call_log beze změny) a O15b až O15g, O16c a O16g;
  `tests/volani.test.mjs` W3 (šest výsledků), Q a N7b (hovor se neplánuje u Odmítnuto a Nerelevantní), X12 až X13 (stavy z menu),
  S5; `npm run test:e2e` bloky O062a až O062i (tlačítko u správných řádků v 1. řádku, na telefonu jen ikona, okno bez označení,
  Chce web, vypnutá odmítnutí s důvodem, detail, Kontakty Volajícího a super admina, kalendář s oknem Zavolal/a jsem i se starým
  oknem Hotovo, menu stavů) a upravené O60e, O61a, O61b, K6b, K7, R56c a R57f. Bez posunu do strany s novým tlačítkem měří O61a (Označené, Moji klienti, Kontakty, 1920 až 360 px).
  Mock a `src/api/supabase.ts` proti serveru 062 (kandidáti z úspěšného dovolání, vzkaz „Poznámka (jméno): …“, zrušené hovory po
  odmítnutí a změně stavu, hláška `BEZ_062_CHCE_WEB`) měří `tests/dovolani.test.mjs` (součást `npm test`).

## Označení, druhá etapa 063 (Albert 1. 11. 2026)

Server: `../db/migration_063_oznaceni_etapa2.sql` (pořadí vůči větvi automatizace rozhodne brána nasazení; appka bez 063 jede dál,
nové klíče jen nepřijdou a nic navíc se neukáže). Albert 1. 11. 2026: po lhůtě na zavolání pošle automatizace sama jednu připomínku e-mailem
a hvězdu dává i automatizace, když klient jasně ukáže velký zájem (bez ohledu na známku). Připomínky a hvězdy píše jen
automatizace (služba), appka je jen ukazuje. Připomínky po lhůtě tick zařadí až po zapnutí přepínače `PRIPOMINKY_OZNACENI`
v `config.env` (do té doby ostrá appka řádek „Připomínka odeslána“ neukáže nikomu; demo ho má u kontaktu 96):
- **Označené**: pod lhůtou „Připomínka odeslána <den>“, když řádek nese `ozn_pripominka_at` (server ho dá jen u označení,
  které přihlášený vidí: vlastníkovi, super adminům a Albertovi, kolegovi u společného klienta ne). Lhůta sama zůstává
  „Lhůta na zavolání do <den>“ (platí, ať je přepínač připomínek zapnutý, nebo ne).
- **Přehled klienta**: řádek faktů „připomínka po lhůtě: odeslána <den>“ z `fakta.pripominka_oznaceni` (poslední připomínka
  z označení, která přihlášený vidí, i po archivu).
- **Den archivu v přehledu** (Albert 4. 11. 2026: „the archiving is more so for like truly lost clients“; ⚠ NAHRAZUJE +30 dní):
  „bez odpovědi do archivu <den>“ jen u klienta, kterého tick opravdu může archivovat (nabídka v připomínce kampaně, stav Nabídnutá
  sleva, od návrhu nikdy nenapsal, bez hvězdy a známky A, adresa ani ateliér nejsou společné s jiným kontaktem), 60 dní od nejpozdějšího z naší poslední zprávy, nabídky, úspěšného hovoru,
  hotového hovoru z kalendáře a zprávy člověka ve vláknech kontaktu; jinak se den neukáže (`fakta.nabidka.archiv_dne` null).
- **Hotovo s textem v kalendáři** (audit F4; Albert 2. 11. 2026: „the automation actually reads it“): u klienta, kterému dovolání zapsat
  nejde (Nabídnutá sleva bez označení), jde text i do vlákna klienta jako zpráva člověka „Naplánovaný hovor hotový (jméno): text“, jen
  když ho přihlášený smí upravit (okno to pak říká); bez práva nebo bez textu jen uzavře hovor jako dřív. Text „dovolání: …“, kterým appka
  uzavírá hovor po zápisu dovolání, do vlákna nejde (vzkaz už poslal `zapis_hovor`).
- **Hvězda od automatizace** (`hvezda_kdo` = „automatizace“, `HVEZDA_AUTOMATIZACE` v `src/ui.tsx`): popisek hvězdy
  „dala ji automatizace <den> · <důvod>“, v detailu tlačítko „Hvězda od automatizace“, u kontaktu jen ke čtení
  „velký zájem (od automatizace)“, v přehledu kdo a proč. Není to jméno kolegy, maska ho nemění. Odebrat ji smí člověk jako
  každou jinou; automatizace ji pak znovu nedá, dokud klient znovu nenapíše (server).
- **Demo**: mock zrcadlí obě služební funkce (`hvezdaOdAutomatizace`, `pripominkaOznaceniOdeslana` a zařazení jobu
  připomínky tickem v `src/api/mock.ts`; háček `__volackaDemoTest` je dává testům), klíče, fakta, den archivu a text z Hotovo
  stejně jako server.
- **Testy**: `npm test` soubor `tests/filtry.test.mjs` blok P (čas připomínky jen u viditelného označení, fakta, hvězda od
  automatizace bez masky, pravidla služebních funkcí jako server, popisky, P7 den archivu, P8 text z Hotovo)
  a upravené O2, O3e, O3g, O8d; `npm run test:e2e` bloky
  E063 (Označené a přehled super admina, Petra nic nevidí, hvězda od automatizace v Moji klienti a v detailu). Server:
  `../db/tests/test_063_oznaceni_etapa2.sql`.

## Zájem podle volajících ve Statistikách 069 (Albert 15. 11. 2026)

Server: `../db/migration_069_zajem_podle_volajicich.sql` (spouští se PŘED appkou; nová appka bez 069 místo tabulky ukáže
hlášku `BEZ_069_ZAJEM` a zbytek Statistik jede dál). Albert 15. 11. 2026: „I need to be able to like view how many
interested people we have for each [caller] … people who have responded to the preview and said they want it or just
responded and seemed interested in it“ a na otázku, jestli takovou tabulku přidat do Statistik, „Yes, add it“.

- **Tabulka „Zájem podle volajících“** (jen super admin, v pohledu Celkem pod Vyděláno a nad Klienti podle stavu;
  komponenta `ZajemVolajicich` v `src/pages/StatsPage.tsx`): řádek na volajícího, sloupce Chce web (schválil web a dál),
  Odpověděl (napsal, neodmítl a web ještě nepotvrdil, jako filtr „odpověděl, zatím nepotvrdil“ z 068), Zájem celkem
  (obojí) a Čeká na odpověď (návrh odešel, klient zatím nenapsal), pak řádek „bez volajícího“ (klienti, kterým nikdo
  nevolal: kampaně, napsali sami) a Celkem; odznak u nadpisu = zájem celkem. Jsou to kontakty, ne hovory, u toho, kdo jim
  volal naposledy (`kontakty.last_caller`, stejně jako filtr Volající v Kontaktech, takže číslo = řádky Kontaktů s tím
  volajícím a filtrem). Filtr segmentu jako u „Klienti podle stavu“. Věta pod tabulkou říká, proč se sloupec Chce web může
  lišit od karty Prodáno (ta počítá jen weby, u kterých má člověk v appce zapsaný hovor se zájmem).
- **Server** `zajem_podle_volajicich(p_token, p_segment)`: čísla i pořadí (zájem, chce web, čeká, jméno) posílá server,
  appka nic nepočítá; Volajícímu odmítne hláškou all_stats („Statistiky ostatních vidí jen super admin.“) a appka se ho
  za Volajícího ani neptá. `p_segment` jde jen s vybraným segmentem.
- **Demo**: mock dělá totéž (`zajemPodleVolajicich` v `src/api/mock.ts`, potvrzené stavy `PRODANO_STAVY`, výjimky
  filtru `STAVY_MIMO_068`).
- **Testy**: `npm test` soubor `tests/filtry.test.mjs` blok Z (pravidla serveru nad daty mocku i s výjimkami 068, segment,
  co appka posílá, server bez 069, zapojení stránky) a `tests/segment.test.mjs` S1b a S7h (jen super admin);
  `npm run test:e2e` blok ZV (tabulka, filtr architekti, pohled dne, Volající ji nemá, 390 px). Server:
  `../db/tests/test_069_zajem_podle_volajicich.sql`; kontrola 193 v repu webdomov.

## Zobrazený stav klienta jen pro jednoho člověka 071 (Albert 17. 11. 2026)

Server: `../db/migration_071_zobrazeny_stav.sql` (spouští se PŘED appkou; appka bez 071 na serveru dostane od
`zobrazene_stavy` PGRST202, vezme to jako prázdný seznam a ukazuje skutečné stavy). Albert 17. 11. 2026: volající VeraP má
u dvou svých klientů vidět „Zaplaceno“ a ve Statistikách dva prodeje s výdělkem, „make sure that it's only visible there for
her and for other people including us it stays tagged correctly“. Žádná nová stránka ani část appky.

- **Načtení**: `src/zobrazeni.ts` po přihlášení jednou načte vlastní řádky přihlášeného (`zobrazeneStavy`, RPC
  `zobrazene_stavy`; komponenta `ZobrazeniNacitani` v `src/App.tsx`), po odhlášení je zapomene. Cizí řádky server
  nevydá nikomu, ani super adminovi.
- **Jen popisek**: `StatusBadge` s `kontaktId` (Moji klienti, Označené, Kontakty, karta ve volání, detail), popisek
  stávajícího stavu v menu stavu detailu (hodnota zůstává skutečný stav, takže uložení bez změny stav nemění; položka
  zobrazeného stavu se neukáže dvakrát), řádek stavu v přehledu klienta a věta okna „Zavolal/a jsem“. Logika, filtry,
  počty a zápisy jdou dál se skutečným `Kontakt.status`.
- **Čísla**: Prodáno (`my_stats`) a Vyděláno (`statistiky_volani`, jen vlastní pohled) počítá server; appka nic nepočítá.
  Super admin, který si člověka vybere, vidí skutečná čísla (`all_stats`, výdělek s cizím id).
- **Demo**: mock nikomu zobrazený stav nedává (`zobrazeneStavy` vrátí prázdný seznam).
- **Testy**: `npm test` soubor `tests/zobrazeni.test.mjs` (modul, odznak, co jde serveru a server bez 071, demo, okno
  dovolání, zapojení míst se stavem) a `tests/volani.test.mjs` AU5 (věta změny stavu); server
  `../db/tests/test_071_zobrazeny_stav.sql`, kontrola 270 v repu webdomov (automatizace o tabulce neví).

## Rozložení filtrů seznamů (Přehled vedení úkol 11, Albert 17. 11. 2026)

Albert 17. 11. 2026: filtry jsou „super messy and clunky … not in terms of the content, but how they are positioned and
structured“ (spec `../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §7.4). Kontakty, Moji klienti a Označené
mají tytéž filtry, tytéž parametry serveru a tutéž viditelnost jako dřív (Volající jen nad svými klienty, nic nového
o jiných lidech); mění se jen pořadí, skupiny, popisky, čipy a telefon. ⚠ NAHRAZUJE jeden zalamovaný řádek filtrů se
segmentem a výběrem člověka nad ním, výběrem volajícího a čekání uprostřed a koši a pilulkami pod ním (oddíl 060).

- **Panel** `src/components/FiltrPanel.tsx` (řada 2 je `src/components/SeznamFiltry.tsx`, stav `src/filtry.ts`):
  1. řada **osoba · segment · hledání**: osoba je slot `lide` (Kontakty výběr volajícího, Volající „Naposledy volal/a já“
     jako dřív; super admin od úkolu 10 výběr lidí `LidePicker` na všech třech, v Označených i „Bez volajícího“, oddíl Výběr
     lidí níž; ⚠ NAHRAZUJE `PersonPicker` v Moji klienti a Označených a select volajícího super admina v Kontaktech), hledání je jedno pole se sdíleným zpožděním 300 ms (`useZpozdeneHledani`, ⚠ NAHRAZUJE vlastní
     `setTimeout` na každé stránce);
  2. řada **Stav · Známka · Neodpověděl · Mlčí · Čekání · jen s hvězdou · odpověděl, zatím nepotvrdil** a vpravo nahoře
     **Řazení**; pod ní koše čekání (jen se zapnutým čekáním, popisek „Čeká“) a v Označených pilulky „Co je potřeba“
     (místo Neodpověděl, s počty jako dřív). Mlčí je rozbalovací výběr jako stav a známka (tlačítko `aria-label` „Filtr
     mlčení“, v něm předvolby 5+, 10+, 20+, 30+ a od–do; ⚠ NAHRAZUJE pole a předvolby přímo v řádku). Tlačítko stavu
     „Stav: vše“, super admin i s počtem (⚠ NAHRAZUJE „Všechny statusy (n)“);
  3. řada **čipy zapnutých filtrů** (žluté, klik zruší ten filtr: osoba, stav, známka, neodpověděl, mlčí, čekání, koš,
     hvězda, odpověděl, „Co je potřeba“; segment, řazení a hledání čip nemají) a **„Zrušit vše“** (⚠ NAHRAZUJE „Zrušit
     filtry“): zruší všechno kromě segmentu a výběru člověka, i čekání, koš, „Co je potřeba“, hledání a řazení (`zrusVse`
     ve `src/filtry.ts`). Čekání, koš a druhy „Co je potřeba“ jsou proto ve stavu filtrů (`StavFiltru.cekani`, `kos`,
     `druhy`); převod na parametry serveru je beze změny (stránka posílá čekání a koš sama). **Výběr člověka je rozsah
     stránky** („čí klienti“) jako segment, ne filtr (rozhodnutí koordinátora 18. 11. 2026: „a super admin viewing Petra's
     clients must stay on Petra's clients“; ⚠ NAHRAZUJE „Zrušit vše vrátí i výběr člověka“ z commitu b34677f): má jen svůj
     čip, jehož křížek ho vrátí na výchozí (Všichni volající, Já, Všechny), „Zrušit vše“ ho nechá a je vidět jen u čipů
     filtrů (se samotným čipem osoby by nic nezrušilo).
- **Telefon** (do 640 px, `useTelefon`): venku zůstane segment (Zrušit vše ho nechává a čip nemá, zúžený seznam by jinak
  nebyl poznat), hledání, tlačítko **„Filtry (n)“** (n = počet čipů) a čipy se „Zrušit vše“. Osoba, řada 2, koše,
  pilulky a řazení jsou v jednom okně odspodu (`.filtr-sheet`, role dialog, nad sloupcem prasátka): rozbalovací výběry se
  rozbalí přímo v okně, Escape zavře napřed otevřený výběr a pak okno, dole „Zrušit vše“ a „Zobrazit (počet)“ (nebo
  „Hotovo“, když počet není), fokus se pak vrátí na tlačítko. Bez posunu do strany na 320, 360 i 390 px.
- **Nepamatuje se** (`docs/ARCHITEKTI.md` 9.6): stav drží stránka, panel nic neukládá do adresy ani do prohlížeče.
- **Selektory**: `aria-label` a třídy, které testy a lidé znají, zůstaly (`Filtr statusu`, `Filtr známky`, `Filtr
  označení`, `Jen s hvězdou`, `Odpověděl, zatím nepotvrdil`, `Řazení`, `Filtr volajícího` (od úkolu 10 jen Volající),
  `Filtr čekání na odpověď`, `input.search-input`, `.segment-filter`, `.moji-filtry`, `.oznacene-druhy`, `.moji-kose`,
  `.flag-filter-bar`, `.filter-bar` u řady s řazením). Nové: `.filtr-panel`, `.filtr-rada-1`, `.filtr-rada-2`, `.filtr-cip`,
  `button.filtr-telefon-btn`, `.filtr-sheet`, `.filtr-sheet-hotovo`, `button[aria-label="Filtr mlčení"]`; tlačítko
  „Zrušit vše“ místo „Zrušit filtry“.
- **Testy**: `npm test` soubor `tests/filtrpanel.test.mjs` (stav a Zrušit vše, čipy, převod na server bajtově jako před
  úkolem 11 nad 600 stavy, panel vykreslený na serveru: pořadí řad a telefon, zapojení stránek) a upravené
  `tests/filtry.test.mjs` U3, U4, O16, O16b; `npm run test:e2e` blok FP (pořadí řad na 1280 px pro super admina
  i Volajícího, čipy a Zrušit vše v Kontaktech a Označených, výběr člověka po Zrušit vše v Kontaktech i v Moji klienti
  super admina na klientech Petry FP6, okno na 390, 360 a 320 px, Volající v okně) a bloky, které na telefonu otevírají
  okno filtrů (pomocník `vFiltrech`: U, F056, R057, O060).

## Výběr lidí (Přehled vedení úkol 10, Albert 17. 11. 2026)

Albert 17. 11. 2026 (rozhodnutí D7): „all the super admins can view everyone, but they can also filter out only their team …
even with the clients … view their entire team … everyone together … individual people … compare or combine any two callers
… easy to select how many people they want to see“ (spec `../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §7.3,
kontrakt `../docs/superpowers/specs/2026-11-17-prehled-kontrakt.md` §6 a §5.5). Jeden výběr lidí pro super admina na všech
stránkách s osobou. ⚠ NAHRAZUJE `PersonPicker` (`#person-picker` v Moji klienti, Označených a Zprávách), select volajícího
super admina v Kontaktech, `#user-select` ve Statistikách, `#kalendar-kdo` a `#rozvrh-kdo`. **Volající ho nikdy nevidí**
(seznam lidí dává `all_stats` jen super adminovi a stránky ho kreslí jen pod super adminem) a nic se mu nemění.

- **Komponenta** `src/components/LidePicker.tsx` (logika bez Reactu `src/lide.ts`, seznam lidí `usePeople`): tlačítko
  `button.lide-picker-btn` s textem výběru („Všichni (5)“, „Všichni aktivní (4)“, „Můj tým (3)“, „Tým Mikuláš (2)“,
  „Petra + Honza“ v pořadí zaškrtnutí, „Já“, „3 lidé“, „5 lidí“, „Bez volajícího“), jiný než výchozí výběr stránky žlutě.
  Panel `.lide-picker-panel` (role dialog): předvolby **Já / Můj tým / Všichni / Tým <každý další super admin>**
  (`button.lide-predvolba`, zapnutá `aria-pressed`; v Označených i **Bez volajícího**), hledání člověka bez ohledu na
  diakritiku, lidé po týmech (`.lide-skupina`, Můj tým napřed, další podle jména vedoucího, nakonec Bez týmu) se zaškrtnutím
  (`.lide-radek[data-user-id]`, `input[type=checkbox][value=<id>]`), u týmu **vše** a **nic**, u člověka **jen** (vybere jen
  jeho) a dole **jen aktivní** (vyřadí neaktivní ze seznamu a z předvoleb; když by po zapnutí nezbyl nikdo, třeba tým, ve
  kterém nikdo aktivní není, výběr přejde na Já, nikdy „Tým X (0)“ ani prázdný výběr). Výběr se vykreslí jen přihlášenému super
  adminovi (pojistka `isSuperAdmin` i uvnitř komponenty, navíc k podmínce stránky). Tým = super admin a všichni s jeho `manager_id`
  (super admini volají taky); **Všichni** = bez filtru lidí (i neaktivní, jako dřív „Všichni volající“ a „Všechny“), se
  zapnutým „jen aktivní“ všichni aktivní jmenovitě. Zaškrtnutí lidé, kteří jsou celý tým, se ukážou jako ten tým; všichni
  zaškrtnutí ručně zůstanou „N lidí“ (Všichni je bez filtru, zaškrtnutí ne). Změna platí hned (jako výběr stavu); prázdný výběr
  nejde (poslední zaškrtnutý se odškrtnout nedá, „nic“ se pak vypne).
- **Klávesnice a čtečka**: tlačítko má `aria-haspopup="dialog"` a `aria-expanded`, šipka dolů panel otevře; v panelu šipky
  nahoru a dolů mezi hledáním a lidmi, Home a End, mezerník (i Enter) zaškrtne. Escape zavře otevřený panel, ať je fokus
  kdekoli (v panelu, na tlačítku, jinde v okně „Filtry“), a vrátí fokus na tlačítko (jako Hotovo a křížek); Tab ven z panelu
  ani klik mimo fokus nevrací, panel jen zavřou. Na počítači panel visí pod tlačítkem (fokus po otevření v hledání), na telefonu
  (do 640 px) je to okno odspodu přes celou šířku (`.lide-sheet`, `aria-modal`, Tab zůstane v okně, dole „Hotovo“), v okně
  „Filtry“ panelu filtrů se rozbalí přímo v něm (`.lide-picker-panel.vlozeny`; Escape zavře napřed výběr, pak okno filtrů).
- **Co jde serveru** (`lideDotaz` a `sLidmi` v `src/lide.ts`): Já = dnešní volání sebe (Kontakty `p_caller` se svým jménem,
  Moji klienti a Kalendář bez člověka, Označené a Zprávy `p_user_id`), Všichni = dnešní volání bez filtru (Kalendář
  `p_vsichni`), Bez volajícího = `p_bez_volajiciho`, jinak `p_user_ids` (migrace 074, kontrakt §6): sjednocení dnešního filtru
  jednoho člověka za každého vybraného, nikdy spolu s `p_caller`, `p_user_id` ani `p_vsichni`. Moji klienti „Všichni“ =
  klienti všech lidí jmenovitě (`my_kontakty` bez člověka znamená „svoji“). Server bez 074 (PGRST202): s jedním vybraným
  člověkem stránka zavolá znovu dnešní volání jednoho člověka (Kontakty se jménem toho člověka; když ho appka nezná, ukáže
  chybu, nikdy nefiltruje bez volajícího), s víc lidmi ukáže „Výběr víc lidí server ještě neumí (chybí na něm migrace 074). Než
  se server aktualizuje, vyberte Já nebo jednoho člověka.“ (`BEZ_074_LIDE`). Stejný výběr jde i do počtů u stavů a košů
  (Kontakty, Moji klienti).
- **Statistiky**: jeden vybraný člověk (i tým o jednom člověku) = přesně dosavadní pohled (karty, den, výdělek, tabulka 069);
  víc lidí (tým, Všichni, kdokoli zaškrtnutý) = **kombinované karty** ze součtu `prehled_lide` (řádek „Celkem“, migrace 073,
  názvy a čísla ze serveru: hovory, hovory se zájmem, konverze, prodeje, odmítnuto, nerelevantní, přeplánováno, různí klienti,
  návrhy, hodnota prodejů a provize po měnách; částečná čísla s poznámkou) za Celkem (posledních 730 dní, víc server nevezme)
  nebo za vybraný den, pod nimi tabulka 069 a klienti podle stavu jako dřív, a odkaz **„Porovnat v Přehledu“** ve formátu
  adresy Přehledu (`#/prehled/lide?od=…&do=…&tym=<id>` u týmu, jinak `&lide=<id>`; Všichni bez lidí; stránka přijde v úkolu
  13). **„Dovoláno“ je i tady dosavadní číslo Statistik** (odmítli + zájem, nerelevantní ani přeplánované se nepočítají =
  `konverze.jmenovatel`), takže Petra + Honza = součet jejich „Dovoláno“; serverovou metriku `dovolano` (všechny výsledky kromě
  nedovoláno) Statistiky neukazují (oprava po recenzi 18. 11. 2026). Server bez 073: „Součty víc lidí server ještě neumí
  (chybí na něm migrace 073). …“ (`BEZ_073_LIDE`).
- **Rozvrh**: výběr zúží přehled plnění na vybrané lidi; úprava rozvrhu je dál pro jednoho člověka (koho výběr ukazuje, když
  je to jeden člověk, nebo na koho super admin v přehledu klikne). **Kalendář**, **Zprávy**, **Kontakty**, **Moji klienti**,
  **Označené**: výběr místo dosavadního jednoho člověka; čip výběru („Volající: …“, „Klienti: …“) vrátí výchozí výběr stránky
  (Všichni, v Moji klienti Já), „Zrušit vše“ ho nechá jako dřív.
- **Mock** (`src/api/mock.ts`): `p_user_ids` na všech pěti seznamech jako kontrakt §6 (bez null a duplicit, [] jako dnes,
  Volající jen se svým id, jinak dnešní větou serveru pro cizího člověka, neznámé id super admina nic nenajde, výběr zadaný
  dvakrát „Filtr lidí je zadaný dvakrát (jeden člověk i výběr lidí); pošlete jen jeden z nich.“) a `prehledLide` (§5.5: jen
  super admin, filtr jako server, řádek za každého vybraného a součet, odpracovaný čas podle §5.14). ⚠ Mock píše u výběru
  cizího člověka v Moji klienti, Označených a Zprávách větu serveru „… vidí jen jeho super admin.“ (NAHRAZUJE „… vidí jen
  super admin.“).
- **Testy**: `npm test` soubor `tests/lide.test.mjs` (předvolby, texty, „jen aktivní“ bez prázdného výběru, odkaz do Přehledu,
  co jde serveru a návrat proti serveru bez 074, mock jako kontrakt i „Dovoláno“ = zájem + odmítnutí, `supabase.ts`, komponenta
  vykreslená na serveru i pojistka pro Volajícího, zapojení sedmi stránek) a upravené `segment.test.mjs` S4c
  a S7c, `filtry.test.mjs` F6, U3, O16c, V2 a V2b, `filtrpanel.test.mjs` FP13d; `npm run test:e2e` blok LP (klávesnice,
  Tab ven a Escape na tlačítku, dva lidé a tým v Kontaktech, Statistiky víc lidí i „Dovoláno“ Petry + Honzy, Volající bez
  výběru, telefon 390 a 320 px, okno filtrů, Rozvrh, Zprávy, Označené Bez volajícího, LP8 server bez 074 na pěti stránkách přes
  háček `selhani`; `E2E_SNIMKY=/složka` uloží snímky) a bloky, které dřív vybíraly člověka v rozbalovacím seznamu
  (pomocníci `jenClovek`, `predvolba`, `lideText`, `vLidech`: L4, S, K, E, A, D056, F056, R057, O060, O062i, FP).

## Časovač práce a důvod odmítnutí návrhu (Přehled vedení úkol 12, Albert 17. 11. 2026)

Podklady pro Přehled vedení (super admin), migrace 072 (kontrakt `../docs/superpowers/specs/2026-11-17-prehled-kontrakt.md`
§4.1 `prace_tep`, §4.2 `odmitnuti_duvod_zapis`). Volajícímu nic nového neukazují: žádné číslo, žádný čas, nic o kolezích.

- **Neviditelný časovač** `src/pracovniCas.ts` (rozhodnutí D5: „It starts when a caller opens a client card and then enters a
  call result, keeps running while they keep entering results, and stops when they close the app … Callers do not see the
  timer.“). `App.tsx` (`PracovniCasovac`) ho spustí jednou s appkou a zastaví s ní; posílá jen signály `prace_tep`, vždy za
  přihlášeného: **karta** jednou za každou kartu ve volání (CallPage ji hlásí `nastavKartu`, časovač se dívá každou
  sekundu), **tep** každých 60 s, dokud je stránka vidět (a hned po otevření, po přihlášení a po návratu na stránku), **konec** při
  `pagehide` nebo schování stránky, jednou, `fetch` s `keepalive` a stejnými hlavičkami jako ostatní RPC. Po odhlášení nic.
  Chyby polyká; server bez 072 (PGRST202, `praceTep` vrátí false) časovač tiše zastaví. Odpracovaný čas z nich a z výsledků
  hovorů počítá jen server (kontrakt §5.14: po víc než 30 min bez výsledku končí čas posledním výsledkem). Žádné UI.
- **Důvod odmítnutí** `src/components/DuvodOdmitnuti.tsx` (rozhodnutí D8: „why did they reject the preview after they viewed
  it, not why they refused to see the preview in the first place“): povinný výběr **„Proč návrh odmítl“** s registrem
  `DUVODY` (Už má web nebo ho dělá někdo jiný, Je to pro něj drahé, Nelíbí se mu návrh, Web nepotřebuje, Teď ne, možná
  později, Končí s podnikáním, Jiný důvod s povinným textem do 450 znaků, Neřekl proč). Jen u klienta, kterému odešel návrh
  (`first_proposal_at`): v okně „Zavolal/a jsem“ u **Nechce web**, v detailu při změně stavu na **Odmítnuto** a ve volání
  u **Odmítnuto** (klient s návrhem vrácený do fronty; potvrzení je pak nad sloupcem prasátka). Odmítnutí ve studeném hovoru
  a klient bez návrhu beze změny, bez otázky. Výsledek (`zapis_hovor`, `update_kontakt`, `resolve_call`) se uloží napřed
  a beze změny, důvod (`odmitnuti_duvod_zapis`) hned po něm; fáze **sleva** u stavu Nabídnuta sleva, jinak **nahled**. Když
  se důvod neuloží (server bez 072: „Důvod odmítnutí server ještě neumí (chybí na něm migrace 072).“), výsledek zůstává
  uložený a stránka připíše „Důvod odmítnutí se ale neuložil: …“. ⚠ Od migrace 088 (Albert 29. 11. 2026) je výběr v detailu
  klienta pro super admina (i Alberta) **nepovinný** (oddíl „Uložení detailu klienta“ níž); okno „Zavolal/a jsem“ a volání
  beze změny.
- **Mock**: `praceTep` a `odmitnutiDuvodZapis` jako kontrakt (signál jen za sebe, karta jen u kontaktu, který přihlášený
  smí dělat, cizí a neexistující stejnou odpovědí bez zápisu, tep nejvýš jednou za 20 s; důvod Volající jen u svého klienta
  s návrhem, cizí, neexistující a bez návrhu jednou větou, super admin u každého klienta s návrhem, maska jmen kolegů),
  registr `DUVODY_ODMITNUTI`, háček `stav().prace` a `stav().odmitnuti`, `selhani` (vynucená chyba volání v testu).
- **Testy**: `npm test` soubor `tests/pracovnicas.test.mjs` (časovač s falešnými hodinami, co jde serveru a server bez 072,
  pravidla mocku, registr a výběr, zapojení stránek) a `tests/volani.test.mjs` X15; `npm run test:e2e` blok T12 (Volající
  ve volání pošle kartu a tep, konec, nic po odhlášení; „Nechce web“ po návrhu chce důvod, před návrhem ne; fáze sleva;
  detail; chyba uložení důvodu hovor nezruší; volání) a upravené V4a, V6a (signály časovače se nepočítají) a O61b (u 93
  a 94 „Nechce web“ chce důvod).

## Uložení detailu klienta: super admin bez důvodu, tlačítko nikdy potichu vypnuté (migrace 088, Albert 29. 11. 2026)

Albert 29. 11. 2026: v Kontaktech, Moji klienti a Označených šla změna jediné věci (jen stav, jen poznámka) „99 % of the time“
neuložit, tlačítko Uložit změny mělo „some requirements“. Super admin má u každého klienta, kterého smí upravit, změnit
jednu malou věc a uložit; Volající u svých klientů taky; žádný Volající nedostane právo, které nemá (kdo smí kterého klienta
upravit, dál rozhoduje server, `smi_upravit`, migrace 077).

- **Důvod změny stavu** (`stavChceDuvod(userId, role, novy, segment)` v `src/ui.tsx`): chce ho jen Volající; Albert ani
  super admin ne (⚠ NAHRAZUJE „každý kromě Alberta“ z migrace 059). **Výjimka** (koordinátor S48 29. 11. 2026): firmu oboru
  (rodina obor, `souhlasOboruZDuvodu`) na Mají zájem uloží i super admin jen s důvodem, protože z napsaného důvodu se počítá
  souhlas firmy s e-mailem; věta u tlačítka to řekne („bez důvodu se nezapíše její souhlas s e-mailem a náhled webu jí
  neodejde“). Albert dál bez důvodu. Pole „Proč měníš stav“ má u popisku „(povinné)“ nebo „(nepovinné)“,
  napsaný důvod jde serveru vždy (`status_duvod`). Server totéž od migrace 088 (`db/migration_088_super_admin_bez_duvodu.sql`
  v repu webdomov): super admin bez důvodu má v události `stav_rucne` prázdný důvod („Důvod: “), který automatizace čte dál.
- **„Proč návrh odmítl“** (D8) v detailu: super adminovi nepovinné (`povinne` v `DuvodOdmitnuti`, `duvodChybiPro`; první volba
  „Nevybráno“), vybraný důvod se uloží jako dřív; Volajícímu povinné.
- **Tlačítko Uložit změny** je vypnuté jen bez změny nebo při ukládání (⚠ NAHRAZUJE vypnutí kvůli chybějícímu povinnému poli
  s vysvětlením jen v `title`, které na telefonu nikdo neviděl). Co chybí, říká věta hned nad tlačítkem, dokud to chybí
  (`ulozeniChybi` v `src/ui.tsx`: „Než uložíš: …“); klik s chybějícím polem ukáže hlášku „Neuloženo: … Pak ulož znovu.“
  (role alert), pole posune do obrazu, zaměří a zvýrazní a nic neodešle.
- **Ke schválení** předává detailu uložený řádek (`onSaved`) jako ostatní stránky; bez něj detail po uložené změně stavu
  porovnával další úpravy se starým řádkem, chtěl důvod znovu a uložit nešlo.
- **Mock** (`src/api/mock.ts`) jako server: super admin bez důvodu projde (firmu oboru na Mají zájem ne), zrušený naplánovaný
  hovor má „(bez důvodu)“.
- **Testy**: `tests/ulozeni.test.mjs` (U1 až U12: kdo důvod potřebuje i u firmy oboru na Mají zájem, věty a pole, mock = server
  088, jen poznámka obou, zrušený hovor, kotvy detailu, každá stránka s detailem předá onSaved), `tests/volani.test.mjs` X3
  a X15; `npm run test:e2e` bloky U088 (super admin uloží jen stav bez důvodu i Odmítnuto bez výběru, jen poznámku, firmu oboru
  na Mají zájem jen s důvodem a větou o souhlasu; Volající na telefonu: věta, klik zaměří pole, s důvodem uloží, jen poznámka
  hned) a upravený T12k (bez výběru věta a zaměření, ne vypnuté tlačítko).

## Volající bez důvodu a plný přístup každého super admina kromě Kryštofa (migrace 089, Albert 29. 11. 2026 večer)

Albert 29. 11. 2026 večer: „Callers may change the status of THEIR OWN clients without a reason. Keep the trade-firm zajem
consent reason.“ a „all super admins except Kryštof edit every client“. ⚠ NAHRAZUJE v oddílu 088 výš „chce ho jen Volající“
a výčet plného přístupu z 077 („Albert, Mikuláš a Pavel“).

- **Důvod změny stavu** (`stavChceDuvod(userId, novy, segment)` v `src/ui.tsx`, od 089 bez parametru role): Volající ani super
  admin ho psát nemusí; povinný je pro každého kromě Alberta jen u firmy oboru na Mají zájem (`souhlasOboruZDuvodu`, věta
  u tlačítka beze změny). Pole „Proč měníš stav“ je pak u Volajícího „(nepovinné)“, napsaný důvod jde serveru jako dřív.
  Server totéž od migrace 089 (`db/migration_089_volajici_bez_duvodu.sql` v repu webdomov); bez 089 dostane Volající bez důvodu
  od serveru hlášku „Napište krátce důvod změny stavu …“ v detailu, nic se nerozbije (appka se proto pushuje až po migraci).
- **„Proč návrh odmítl“** (D8) zůstává Volajícímu v detailu povinné: je to statistika Přehledu vedení (proč klienti odmítají),
  ne důvod změny stavu; jedno kliknutí (i „Neřekl proč“), co chybí, řekne věta u tlačítka.
- **Mock** (`src/api/mock.ts`) jako server 089: důvod chce jen u firmy oboru na Mají zájem (kromě Alberta); všechny klienty
  smí každý super admin kromě Kryštofa (`plnyPristup`: mock ho pozná podle přihlašovacího jména `krystof`, server podle
  `users.id` 4; v demu má id 4 Mikuláš). Háček zkoušky `__volackaDemoTest.nastavVolajiciho(kid, jmeno)` dá kontaktu
  volajícího (e2e U089: Petra a ukázková firma oboru).
- **Testy**: `tests/ulozeni.test.mjs` U1 a U1b (stavChceDuvod bez role), U5 a U5b (Volající bez důvodu i jen z mezer uloží),
  U6d, U8 (zrušený hovor Volajícího „(bez důvodu)“), U13 (Volající u své firmy oboru na Mají zájem jen s důvodem, jiný stav
  bez), U14 (nový super admin smí Petřina klienta, Kryštof ne); `tests/volani.test.mjs` X3 až X5 a X15; `npm run test:e2e`
  U088c (Volající uloží jen stav bez důvodu, pole nepovinné, žádná věta), U088c2 (napsaný důvod jde dál) a U089 (Volající
  u své firmy oboru: věta o souhlasu, zaměření, s důvodem uloží; jiný stav bez důvodu).

## Přehled vedení: stránka, filtr v adrese, karty, řádky a CSV (úkol 13, Albert 17. 11. 2026)

Manažerský přehled pro super adminy (rozhodnutí D2: Albert, Mikuláš, Kryštof, PavelB; spec
`../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §7.1 a §7.2, kontrakt
`../docs/superpowers/specs/2026-11-17-prehled-kontrakt.md` §2 a §5). Úkol 13 je kostra; obsah záložek (trend proti cíli,
trychtýř, porovnání lidí, grafy) je od úkolu 14a v oddílu níž („záložky s daty a grafy“, ⚠ NAHRAZUJE „doplní úkol 14“);
nastavení cílů, nákladů a výplat je od úkolu 14b v oddílu „nastavení cílů, nákladů a výplat provizí“ (⚠ NAHRAZUJE „doplní
úkol 14b“).

- **Kdo**: pilulka „přehled“ v menu a dlaždice PŘEHLED na Domů jen pod `isSuper`; trasa `#/prehled/*` pod `RequireAuth
  superAdmin` a pojistka ve stránce (`src/pages/prehled/PrehledPage.tsx`): Volajícímu se nevykreslí nic, `#/prehled` ho vrátí
  domů a appka mu nikdy nezavolá `prehled_*`, `cile_*`, `naklady_*` ani `provize_*` (server je stejně odmítne „Přehled vidí
  jen super admin.“). Nic jiného nového Volající nevidí.
- **Adresa** `#/prehled/<záložka>?od=YYYY-MM-DD&do=YYYY-MM-DD&lide=1,2|tym=2211&seg=chata,architekt&obor=…&kraj=…&mena=CZK|EUR|obe&zaklad=…&atribuce=…&k=<ISO>`
  (`src/prehledFiltr.ts`: `ctiFiltr`, `zapisFiltr`, `filtrProServer`): filtr žije v adrese, takže proklik i sdílený odkaz ukážou
  totéž (ostatní stránky si filtry dál nepamatují). Ručně pokažená hodnota = výchozí (období přes 730 dní nebo před rokem 2020,
  do před od, neplatná id, budoucí k_datu). Výchozí: Tento měsíc, všichni, CZK. `tym` rozbalí appka na členy z
  `prehled_moznosti.tymy` (server týmy nezná); odkaz „Porovnat v Přehledu“ ze Statistik má týž formát.
- **Záložky** jako podstránky: Vedení, Lidé a volání, Pipeline, Klienti a sektory, Komunikace a ztráty, Finance, Dodání,
  Prognóza a data; ozubené kolo Nastavení `#/prehled/nastaveni/cile|naklady|vyplaty`. Odkazy záložek nesou celý filtr.
- **Hlavička**: „Data: dnes 9:05“ (čas odpovědi, při K datu „Stav k datu: …“), čerstvost automatizace, pošty klientů
  (náhrada R28), Gmailu a denního snímku, výsuvný seznam všech 22 zdrojů se stavem. Možnosti se načtou znovu při změně záložky
  a nejvýš po 5 minutách, když je stránka vidět (skrytá stránka počká, až ji člověk uvidí); odpověď s jinou `definice_verze`
  než načtený katalog = katalog `prehled_definice` znovu (kontrakt §5.17). ⚠ Oprava po recenzi 18. 11. 2026 NAHRAZUJE
  „Data k …“ a načtení možností a katalogu jen jednou za návštěvu.
- **Řada filtrů** (`src/components/prehled/FiltrPrehledu.tsx`): Období s předvolbami Dnes, Tento týden (po až ne), Tento
  měsíc, Minulý měsíc, Posledních 30 dní, Letos (celé kalendářní jednotky podle dne v Praze), Vlastní (dva dny); Lidé (výběr
  lidí z úkolu 10, lidé a týmy z `prehled_moznosti`); Segment, Obor (jen když specializace existují), Kraj; Měna CZK, EUR,
  CZK i EUR; „Další“: základ tabulek klientů, komu se klient počítá, stav k datu. Čipy zapnutých filtrů s křížkem a „Zrušit
  vše“ (období zůstane). Na telefonu se řada zalomí, panely jsou na šířku řady.
  **Psané datum** (oprava po recenzi 18. 11. 2026): Vlastní od/do a Stav k datu mají v poli koncept; do adresy jde datum při
  opuštění pole, Enteru, nebo samo po 0,8 s bez psaní, když je celé, platné a od 1. 1. 2020 (mezihodnoty roku 0002, 0020,
  0202 se nezapíšou nikdy). Druhý konec období se nikdy potichu nepřepisuje: obrácené, delší než 730 dní nebo neúplné období
  a budoucí k datu ukážou větu u pole a adresa zůstane. První zápis jedné úpravy přidá záznam historie, další ho nahradí.
  Výběr období se řídí adresou: „Vlastní“ zvolené bez změny dnů platí jen pro ty dny a Zpět/Vpřed ho zruší. ⚠ NAHRAZUJE
  zápis každé změny pole rovnou do adresy s dorovnáním druhého konce.
- **Karta** (`src/components/prehled/KpiKarta.tsx`): hodnota podle jednotky katalogu (peníze po měnách, CZK a EUR nikdy
  sečtené, koruny na karty zaokrouhlené, přesná částka v bublině; u CZK i EUR neznámá měna „— €“ nebo „— Kč“, nikdy
  nezmizí), řádek pokrytí, odznak kvality vždy slovem i ikonou (úplné, částečně, nedostupné),
  důvod viditelně u čísla. Neznámé číslo je pomlčka, nikdy „0“. **„Spojeno“**: serverové `dovolano` (každý výsledek kromě
  nedovoláno) se v Přehledu jmenuje „Spojeno“ a `mira_dovolani` „Míra spojení“, s vlastní definicí (`src/prehled.ts`
  `NAZVY_APPKY`); „Dovoláno“ zůstává jen ve Statistikách (zájem + odmítnutí).
- **„i“** (`DefinicePopover.tsx`): definice z `prehled_definice`, přirozený základ, zdroje („aktuální: dnes 9:05“, od kdy),
  kdy je číslo neúplné, verze definice a katalogu; Enter otevře, Escape zavře a vrátí fokus.
- **Řádky** (`ProklikPanel.tsx`): klik nebo Enter na kartě otevře panel zprava s `prehled_radky` (proklik.filtr beze změny),
  50 na stránku s kurzorem (Předchozí, Další), počet a součet všech řádků (= karta, zaokrouhlený stejně, přesný v bublině),
  **CSV** až 5 000 řádků po stránkách 200 (`src/csv.ts` `doCsv`: středník, desetinná čárka, BOM, apostrof před `= + - @`,
  telefon a e-mail zamaskované; v tabulce panelu volný text zamaskovaný stejně). Odkaz z dat jen do `https://mail.google.com`.
  Chyba kurzoru („načtěte řádky znovu od začátku“) = tlačítko načte první stránku. Escape zavře a fokus se vrátí na kartu;
  Zpět/Vpřed s otevřeným panelem ho zavře (fokus na kartu, a když karta zmizela, na nadpis); zavřený panel zastaví běžící CSV.
- **Stavy**: kostra karet při načítání, chyba s „Zkusit znovu“, prázdno s radou, „Část čísel je neúplná“ (varování serveru
  a neúplné metriky), pruh DEMO. Server bez migrace 073 (PGRST202 u kterékoli funkce, `BEZ_073_PREHLED`) = jen hláška
  **„Přehled potřebuje migraci 073“**, žádná čísla, nikdy ukázková data jako skutečná.
- **API a mock**: typy všech funkcí 073 v `src/api/types.ts` (tvary §7 doslova), volání v `supabase.ts`, mock v `mock.ts`
  (stráž super admina před parametry, filtr jako server, každá metrika s 13 klíči, proklik na řádky ze stejných jednotek jako
  karta, kurzor svázaný s filtrem a zdrojem, chybové věty doslova). Ukázková data jen pro Přehled: faktury a platby (události),
  náklady (seed D6), cíle, výplata provize, zprávy z Gmailu, joby, návrhy prodaných ukázkových klientů a jedno odmítnutí po
  návrhu; řádky kontaktů a hovorů jsou společné s ostatními stránkami a nemění se.
- **Testy**: `npm test` soubor `tests/prehled.test.mjs` (A adresa a filtr pro server, B předvolby v Praze i přes změnu času,
  C CSV, D karta a „i“, E mock jako kontrakt včetně součtu řádků = karta po stránkách, F `supabase.ts` a PGRST202, G zapojení
  a Volající); `npm run test:e2e` blok PV (dlaždice a pilulka, osm karet, filtr v adrese a odkaz s týmem, řádky a CSV,
  klávesnice, všechny záložky, server bez 073, Volající, telefon 320/360/390; po recenzi R v testu a PV8 až PV12 v e2e:
  datum napsané klávesnicí, obrácené období, Zpět a Vpřed s panelem a s Vlastní, čerstvost po 5 minutách a nová verze
  katalogu, chyba kurzoru na 3. stránce, CSV zastavené zavřením panelu).

## Pavlovy reporty: Kombinace a Navázání po návrhu (migrace 087, Pavel 25. 11. 2026, Albert 26. 11. 2026)

Dva bloky ve stávajících záložkách Přehledu, stejný filtr v adrese, výběr lidí a atribuce (spec
`docs/superpowers/specs/2026-11-28-pavel-reporty-design.md` v repu webdomov):

- **Klienti a sektory → Kombinace segment × šablona × volající** (`src/pages/prehled/Kombinace.tsx`, `prehled_kombinace`): návrhy období
  podle segmentu, dnešní šablony a varianty webu a připsaného volajícího; odpovědi (i odmítnutí, za zájem se nepočítají), doložený zájem,
  úpravy, prodeje, odmítnutí, podíl prodejů a příznaky poctivosti dat; řádek Celkem; „—“ = k datu neznámé; definice sloupců v rozbalení.
- **Pipeline → Navázání po návrhu** (`src/pages/prehled/Navazani.tsx`, `src/navazani.ts`, `prehled_navazani`): úplný seznam klientů po
  návrhu po 50 („Načíst další“ kurzorem), čipy skupin s počty (Navázat, Napřed ověřit, Zákazník, Archiv, Nenavazovat) a známek, kdo klienta
  vede, poslední kontakt, další krok a termín (z akčního seznamu, naplánovaného hovoru, označení nebo nabídky), úkoly a odkaz na náhled;
  „Karta klienta“ otevře kartu z Kontaktů (`KontaktDrawer`, klient se najde přes `listKontakty`). Se „Stav k datu“ jen věta, nic se nevolá.
- Server bez 087: blok ukáže `BEZ_087_PREHLED` („Tahle část Přehledu potřebuje migraci 087…“), nikdy ukázková data. Volající bloky nevidí
  (jsou jen ve stránce Přehledu; server i mock odmítnou „Přehled vidí jen super admin.“). Mock: `prehledKombinaceMock`,
  `prehledNavazaniMock` (šablony dema podle id kontaktu). Test: `tests/pavelreporty.test.mjs` (v `npm test`).

## Přehled vedení: záložky s daty a grafy (úkol 14a, Albert 17. 11. 2026)

Obsah osmi záložek Přehledu nad kostrou úkolu 13 (spec `../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §7.2,
kontrakt §5). Každá záložka má svou komponentu `src/pages/prehled/Zalozka<Název>.tsx` (⚠ NAHRAZUJE obecnou záložku úkolu 13,
která ukazovala metriky odpovědi jako karty po skupinách; `ZalozkaObecna.tsx` je pryč). Části záložky jsou karty s nadpisem
(`Blok`), tabulky v rámečku (`TabulkaObal`) a čísla s řádky (`CisloTlacitko`) v `src/components/prehled/Tabulka.tsx`; každá
část se načítá sama (`NacitanyObsah` v `Stavy.tsx`: chyba se „Zkusit znovu“, kostra, při novém načtení starý obsah ztlumený).
Více funkcí naráz (týmy) načte `usePrehledNacteni` v `kontext.tsx` (každá odpověď hlásí svou `definice_verze`).

- **Vedení**: osm karet (úkol 13), **trend proti cíli** (`Trend.tsx`, `prehled_rada`): vybraná metrika (hodnota prodejů,
  počet prodejů, inkaso, hovory, hovory se zájmem, odpracované hodiny) kumulativně od začátku období, po dnech do 62 dní, po
  týdnech do 366 dní, jinak po měsících; cíl = ten, jehož období celé období filtru obsahuje (nejkratší), celý a bez rozpočítání
  (jinak věta z kontraktu §2.10); peníze každá měna svým grafem. **Trychtýř prvního hovoru** (`prehled_trychtyr`): krok `dovolan`
  se jmenuje **„Spojen“** (rozhodnutí koordinátora 18. 11. 2026, `NAZVY_APPKY` v `src/prehled.ts`; „Dovolán“ v Přehledu nikde),
  pod ním současné rozložení stavů kohorty. **Týmy**: pro každý tým `prehled_lide` s jeho lidmi z výběru (součty a podíly ze
  serveru, appka nic nesčítá), „Nepřiřazeno“ zvlášť, „Celkem“ = celý výběr. **Segmenty** (`prehled_klienti`). **Akční seznam**
  (`prehled_akce`): počty případů podle signálu (klient může mít víc signálů; když je jejich součet vyšší než počet případů,
  řekne to věta pod nimi), osm nejbližších případů a „Zobrazit všech N případů“ = řádky karty Případy k zásahu.
- **Lidé a volání**: karty součtu vybraných lidí (kombinovaný řádek serveru) a **tabulka porovnání** (`TabulkaLidi.tsx`) ve třech
  pohledech Volání / Obchod / Čas: řádek za člověka, „Nepřiřazeno“ (klienti bez připsaného člověka) zvlášť pod lidmi a nikdy
  v člověku, „Celkem“ v patičce, řazení podle každého sloupce (záhlaví jsou tlačítka s `aria-sort`, neznámé vždy na konci),
  mini pruhy, **odpracováno z plánu za celé období** s měřákem (plán z rozvrhu; bez rozvrhu věta). Pod tabulkou trend hovorů
  výběru. Server počítá plán za každý den období od nastavení rozvrhu, i za dny, které teprve přijdou, a svátky neodečítá
  (koordinátor 18. 11. 2026 z revize databáze), proto karty „Plán za celé období“ a „Splněno z plánu období“ (`NAZVY_APPKY`)
  a v běžícím období věta, že nízké plnění v půlce měsíce není skluz. S filtrem segmentu, oboru nebo kraje vrací server
  pracovní dobu (odpracováno, výsledků za hodinu, plnění, řada hodin) nedostupnou: karty, tabulka i trend ukážou „—“
  s jeho důvodem („Pracovní doba není rozdělená podle klientů; zrušte filtr.“), nikdy 0; plán z rozvrhu klienty filtrovaný
  není a zůstává (⚠ úkol 14b podle databáze 073 NAHRAZUJE „i plán nedostupný“).
- **Pipeline**: karty rychlosti návrhu a nabídek za polovinu, otevřené fáze (počet, známá hodnota po měnách, bez přesné ceny,
  medián a 90. percentil ve fázi), graf **pásem stáří** 0–7 / 8–14 / 15–30 / 31+ dní (klik na pásmo = jeho řádky), kohorty
  měsíců prvního hovoru se stejně dlouhým oknem, kalibrace známky A–C a hvězdy (N), ceny nabídek, pohyby (jen z historie:
  počty i přírůstek, změna a úbytek hodnoty).
- **Klienti a sektory**: graf prodejů podle segmentu, tabulky podle segmentu, specializace a kraje (počet kontaktů = řádky
  té populace), původní web A–F, koncentrace (karty), šablony návrhů; základ filtru mění populaci (kontrakt R31).
- **Komunikace a ztráty**: kdo na koho čeká (jen pro dnešek), zprávy z Gmailu podle druhu a směru, karty odpovědí po návrhu
  a nejasných vazeb, graf **důvodů odmítnutí** (klik = řádky důvodu), důvody po segmentu a člověku, odvozené výsledky
  a „Co se stalo po návrhu“ (`prehled_trychtyr.po_navrhu`).
- **Finance**: náklady celkem a výsledek (karty), **náklady po kategoriích** (graf a tabulka: provize z prodejů a pět kategorií
  evidence, každá zvlášť s řádky, „ověřit“ u částek čekajících na ověření, „Dohromady“), pokrytí nákladů na klienty, prodeje
  a faktury, platby a pohledávky, provize nárok / vyplaceno / zbývá, hosting s obnovami, nabídky za polovinu. S výběrem lidí,
  segmentu, oboru nebo kraje jsou kategorie evidence „—“ s důvodem a řídí se jen provize.
- **Dodání**: fáze dodání se stářím (tabulka a graf pásem), blokace, práce automatizace (build, change), domény, obnovy hostingu.
- **Prognóza a data**: potvrzené prodeje a scénáry se štítkem „nevalidovaný odhad“, otevření podle fáze s mírou z historie (N),
  přesnost odhadu (dokud nejsou snímky, „nedostupné“ s důvodem) a kvalita dat (`prehled_kvalita`: ceny po stavech, návrhy bez
  e-mailu, nejasné vazby, platby bez faktury, pokrytí historie a časovače).
- **Grafy** (`src/components/grafy/`: `Cara`, `Sloupce`, `Trychtyr`, `Pasma` a společný `Ram`; matematika bez Reactu v
  `src/grafy.ts`): ručně kreslené SVG bez nové závislosti, šířka z kontejneru (písmo čitelné i na 320 px), `<title>` a `<desc>`,
  legenda u dvou a víc řad, bublina nad značkou, **„Zobrazit jako tabulku“** se stejnými čísly (v tabulce jsou čísla tlačítka
  na řádky, i pro klávesnici). Barvy z tokenů appky (`--graf-*` v `src/styles.css`): jedna řada oranžová appky, pořadí
  (kroky trychtýře, pásma stáří) rampa jednoho odstínu kolem oranžové ověřená skriptem skillu dataviz; text nikdy v barvě dat.
  Neznámý sloupec čáru přeruší, nikdy z něj není 0.
- **Čísla a řádky**: každé číslo, které má v kontraktu proklik, otevře panel řádků (součet řádků = číslo); čísla bez prokliku
  (R19, např. milníky v tabulce segmentů) jsou jen text. Sloupec trendu otevře řádky s `vyber.od` a `vyber.do` (jediný výběr,
  který si appka skládá sama). Peníze v tabulkách jako na kartách (koruny celé, přesná částka v bublině).
- **Telefon**: stránka se do strany nikdy neposouvá; široká tabulka se posouvá ve svém rámečku (fokusovatelná oblast) a nad ní
  je nápověda „Tabulka je širší než obrazovka…“, dokud se nevejde.
- **Mock**: ukázkové signály časovače jen pro Přehled (`PREHLED_SIGNALY_DEMO` u výsledků hovorů z posledních 14 dní, čtené přes
  `signalyPrace()`), ať pohled Čas a řada odpracovaných hodin mají v demu čísla; uložené signály appky (`praceAktivita`,
  háček `stav().prace`) se nemění; kombinované karty Statistik (také `prehled_lide`) hodiny neukazují, takže se tam nic nemění.
  S filtrem segmentu, oboru nebo kraje vrací mock pracovní čas nedostupný s důvodem (`PRACE_BEZ_DIMENZE`) jako server.
- **Testy**: `npm test` soubor `tests/prehledzalozky.test.mjs` (Z1 matematika grafů, Z2 grafy na serveru s tabulkou, Z3
  „Spojen“ a názvy plánu, Z4 tabulka porovnání, řazení a nedostupný pracovní čas, Z5 mock jako podklad záložek i se segmentem,
  Z6 zapojení, Z7 týmy Vedení, Z8 pohyby pipeline s daty, které DEMO nemá); `npm run test:e2e`
  blok PZ (Vedení, všechny záložky se svými prvky, porovnání dvou lidí s „Celkem“, řazení, plán „za celé období“ a jiné
  období, změna segmentu s pracovním časem a náklady z evidence „—“ s důvodem, řádky = číslo u hodnoty prodejů,
  nákladů celkem, hovorů člověka a pásma pipeline, náklady po kategoriích a s výběrem lidí, grafy jako tabulka, Volající,
  telefon 320/360/390 se snímky všech záložek).
- **Oprava po recenzi** (18. 11. 2026, rozhodnutí koordinátora v `.superpowers/sdd/task-14a-fixes.md`): tabulka grafu je
  v rámečku `TabulkaObal` (posun do strany uvnitř, nápověda, fokus; ⚠ NAHRAZUJE vlastní rámeček `.graf-tabulka`); výběr metriky
  trendu je nad grafem mimo načítaný obsah, takže je vidět i při načítání a po chybě (⚠ NAHRAZUJE výběr v hlavičce grafu);
  týmy Vedení se načtou až po kartách, tým rovný celému výběru druhé stejné volání nedělá a člověk patří do týmu podle
  `lide[].tym_id` (⚠ NAHRAZUJE členy podle `tymy[].clenove`, které se můžou překrývat); každý blok s vlastním voláním ukáže
  varování své odpovědi (`NacitanyObsah varovani`); řazení podle sloupce, který po přepnutí pohledu zmizel, se zruší; řádek
  Nepřiřazeno má ve sloupcích pracovního času „—“; částečné číslo v tabulce má značku „částečně“ a v bublině přesnou částku
  i důvod, tabulka segmentů ukáže pokrytí neúplného součtu; plnění plánu člověka je vidět v buňce („splněno x %“); v oranžovém
  pásmu stáří 8–14 dní není číslo (kontrast pod 4,5 : 1); popisky osy trendu se vybírají podle skutečných okrajů textu;
  rozbalení stavů kohorty je v kartě trychtýře; poznámky nákladů jsou na telefonu pod řádkem přes celou šířku; jeden pomocník
  množného čísla `pocetSlovy` (`src/prehled.ts`) a měsíc `mesicNazev` (`src/grafy.ts`); kvalita dat se načte jednou za návštěvu
  záložky a znovu s pětiminutovou obnovou (`obnova` v kontextu Přehledu), ne při změně filtru; akční seznam s „K datu“ server
  nevolá; obnovy hostingu jsou sdílená komponenta `src/pages/prehled/ObnovyHostingu.tsx`. Rozhodnutí koordinátora: **plnění
  plánu v součtu počítá jen lidi s plánem** (jejich hodiny ÷ jejich plán); kdo bez rozvrhu pracoval, jeho hodiny se nepočítají
  a plnění je částečné s důvodem „Bez rozvrhu: N lidí; jejich hodiny se do plnění plánu nepočítají.“, odpracováno v součtu dál
  za všechny (⚠ NAHRAZUJE hodiny všech ÷ plány lidí s rozvrhem; mock stejně, databáze v opravě úkolu 4). Testy: Z2i až Z2l,
  Z4e až Z4h, Z5e, Z7 s překrývajícími se týmy, Z9; e2e PZ10 a rozšířené PZ1d, PZ3d, PZ3e a PZ8 (záznam volání v DEMO má
  pořadí `zacatek` a `konec`).

## Přehled vedení: nastavení cílů, nákladů a výplat provizí (úkol 14b, Albert 17. 11. 2026)

Ozubené kolo „Nastavení“ (`#/prehled/nastaveni/cile|naklady|vyplaty`, spec
`../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §7.2, kontrakt §4.3 až §4.5) jsou od úkolu 14b formuláře nad
funkcemi migrace 072 (⚠ NAHRAZUJE kostru úkolu 13 s větou, že zadávání teprve přijde). Každá sekce: seznam aktivních řádků ze
serveru, „Přidat …“, u řádku „Upravit“ a „Zrušit…“ (zrušení až po potvrzení v okně), věty serveru doslova u formuláře.

- **Cíle** (`NastaveniCile.tsx`, D9, výchozí volba): `cile_seznam` (každý super admin vidí všechny cíle), `cile_uloz`, `cile_zrus`. Upravit
  a zrušit jde jen řádek se `smi_upravit` (Albert vše; jinak svůj cíl, cíle lidí s jeho `manager_id` a cíl svého týmu), ostatní
  „jen ke čtení“ s větou serveru podle rozsahu (`procJenKCteniCile`: „Cíl pro celou firmu zadává jen Albert.“, u týmu a člověka
  „… zadává jen jeho super admin nebo Albert.“; recenze 14b, ⚠ NAHRAZUJE jednu větu pro všechny cíle). Formulář: Co (šest metrik cíle), Pro koho (jen rozsahy, které přihlášený smí: `firma_smim_cil`,
  `tymy[].smim_cil`, `lide[].smim_cil` z `prehled_moznosti`), Od a Do (včetně; výchozí celý tento měsíc), hodnota (u peněz
  s měnou, počty celé). Server odmítne jen přesný duplikát (stejná metrika, rozsah, měna i období; R21), jiná délka období smí.
- **Náklady** (`NastaveniNaklady.tsx`, D6): `naklady_seznam`, `naklady_uloz`, `naklady_zrus`; každý super admin smí každý
  řádek. Pět kategorií evidence (Claude, Lovable, domény, hosting, jiné; provize se počítá z prodejů sama), částka ve své měně,
  opakování (jednorázově, měsíčně, ročně), platí od a do (včetně, u jednorázového jen den platby), popis, číslo klienta
  a „ověřit“ (částka čeká na ověření; v seznamu i ve Financích značka „ověřit“).
- **Výplaty provizí** (`NastaveniVyplaty.tsx`, D10, výchozí volba): `provize_vyplaty_seznam` (každý super admin vidí všechny),
  `provize_vyplata_uloz`, `provize_vyplata_zrus`. Komu jen lidé se `smim_vyplatu` (svůj tým, Albert každého); výplata cizího
  týmu je „jen ke čtení“. Den výplaty (výchozí dnes), za období od a do (včetně, nepovinné), poznámka.
- **Čísla v záložkách**: uložený náklad je hned v Nákladech celkem a ve své kategorii (Finance), cíl v Plnění cíle a ve větě
  o cíli (Vedení), výplata v Provize vyplaceno a zbývá (Finance, Lidé a volání). Po každém uložení nebo zrušení zvýší
  `zmenaDat` v kontextu Přehledu (`kontext.tsx`) verzi dat (`verzeDat`, je v závislostech `usePrehledNacteni`, takže se data
  záložek načtou znovu) a načte znovu možnosti (čerstvost zdrojů Cíle, Náklady, Výplaty provizí v hlavičce).
- **Peníze a data**: každá částka ve své měně (CZK a EUR se nikdy nesčítají), pole částky bere „1 234,50“ i „1234.5“
  (`castkaProServer` v `src/prehledNastaveni.ts`; co není číslo, jde serveru a ten odmítne svou větou), každé `do` je poslední
  den včetně (R6; tabulka `cile` má v databázi den po, převádí server).
- **Přístupnost**: popisek u každého pole, formulář se otevře s fokusem na prvním poli a zavře s fokusem tam, odkud se otevřel;
  věta serveru má `role="alert"` a pole, které myslí, `aria-invalid` s odkazem na ni (`poleChyby`); hláška o uložení je živá
  oblast (`role="status"`); okno zrušení je `role="dialog"` s fokusem na „Ponechat“, Tab zůstává v okně, Escape okno zavře;
  povinné pole má hvězdičku a `aria-required="true"` (`PoleFormulare`). Potvrzené zrušení zavře jen formulář, který zrušený
  řádek upravuje; rozepsaný nový záznam nebo úprava jiného řádku zůstanou (recenze 14b, ⚠ NAHRAZUJE zavření každého formuláře).
  Na telefonu (do 640 px) je tabulka seznamem řádků s popiskem každé buňky a s výslovnými rolemi (`table`, `rowgroup`, `row`,
  `columnheader`, `rowheader`, `cell`), ať ji VoiceOver i v blocích čte jako tabulku; stránka se do strany neposouvá.
- **Server bez migrace 072**: PGRST202 u kterékoli funkce nastavení = věta `BEZ_072_NASTAVENI` („Nastavení Přehledu potřebuje
  migraci 072 …“) s nadpisem „Nastavení potřebuje migraci 072“; nic se neuloží.
- **Volající** nastavení nevidí (trasa i stránka ho vrátí domů) a appka mu nikdy nezavolá `cile_*`, `naklady_*` ani `provize_*`
  (server by odmítl „Přehled vidí jen super admin.“).
- **Mock** (`src/api/mock.ts`): devět funkcí nad `PREHLED_NAKLADY`, `PREHLED_CILE` a `PREHLED_VYPLATY` (ze kterých čtou souhrn,
  finance, lidé, řada i řádky), stejné kontroly a věty ve stejném pořadí jako `db/migration_072_prehled_zaklad.sql`, práva D9
  a D10, události `naklad_zmena`, `cil_zmena`, `vyplata_zmena` (háček `stav().udalostiNastaveni`). Volající je odmítnut u všech
  devíti volání stejnou větou jako na serveru.
- **Sladění mocku s rozhodnutími databáze** (kontrakt §9, záznam úkolu 4 z 18. 11. 2026): filtr segmentu (před začátkem
  historie), oboru nebo kraje se zadaným K datu dělá metriky bloku „částečně“ s důvodem a varováním `HISTORIE_OD`; doba do
  zavolání, hovory po termínu a „Odpověděl“ po návrhu jsou s K datu nedostupné (jen pro dnešek); náklady z evidence s výběrem
  lidí nebo filtrem klientů nedostupné i v řadě nákladů, povinná kategorie bez zadaného nákladu dělá kategorii, Náklady celkem,
  výsledek i řadu „částečně“ s větami 073 (7553864d) doslova: ve Financích „Pro kategorii „…“ není zadaný žádný náklad.“ u každé
  prázdné kategorie, v řadě nákladů „Bez zadaného nákladu: …“ (recenze 14b, ⚠ NAHRAZUJE „Bez zadaného nákladu“ i ve Financích),
  volitelná Jiné nikdy; výplaty provizí s filtrem segmentu, oboru nebo kraje nedostupné (lidé, součet i Finance); v trychtýři je
  prodaný klient u kroků do „Prodáno“ uzavřený, u „Fakturováno“ a „Zaplaceno“ otevřený; hotový naplánovaný hovor (i jako
  výsledek pracovní doby a v řádcích prokliku) patří tomu, kdo ho uzavřel, po termínu vlastníkovi, a buňka člověka ukáže jen
  jeho hovory (`vyber.user_id`; recenze 14b, ⚠ NAHRAZUJE řádky podle vlastníka a všech lidí filtru); pracovní doba s filtrem
  klientů nedostupná s větou databáze (plán zůstává), bez jediného hovoru výsledků za hodinu nedostupné. Pohled k datu bere
  cíle, náklady i výplaty platné v tom okamžiku (zadané nejpozději v něm, zrušené až po něm: `platiKDatu`, 073) a čerstvost
  zdrojů Náklady, Cíle a Výplaty provizí počítá i zrušení (recenze 14b, ⚠ NAHRAZUJE „jen nezrušené“ a čerstvost jen ze zápisů).
- **Přeneseno z recenze 14a**: buňka odpracovaných hodin (i v týmech na Vedení) ukáže důvod částečného plnění plánu
  („Bez rozvrhu: N lidí; …“) v bublině i textem a částečné hodiny mají vlastní značku „částečně“; tlačítko akčního seznamu
  s neznámým počtem ukáže „Zobrazit případy“, nikdy 0 (`textZobrazitPripady`; recenze 14b, ⚠ NAHRAZUJE „Zobrazit všech —
  případů“); tabulka akčního seznamu `TabulkaAkci` (termín jen dnem bez
  „0:00“) je samostatná kvůli testu. Rámeček široké tabulky (`TabulkaObal`, `.prehled-tabulka-obal`) má `position: relative`:
  text jen pro čtečky (`.sr-only`) a cokoli dalšího s `position: absolute` v tabulce se posouvá v rámečku a stránku
  nerozšíří (bez toho měla Vedení na telefonu 777 px).
- **Líné načtení** (recenze 14b): `App.tsx` načte stránku Přehledu přes `React.lazy` až s první návštěvou super admina; do té
  doby kostra stránky `PrehledStrankaNacita` (`src/components/prehled/Kostra.tsx`, malý soubor, kostru karet `PrehledNacita`
  nabízí dál i `Stavy.tsx`). Volající kód Přehledu nikdy nestáhne (trasu mu `RequireAuth` vrátí dřív). Hlavní balík 909,19 kB
  (gzip 288,21 kB) → 755,90 kB (gzip 242,60 kB), Přehled zvlášť `PrehledPage-*.js` 156,91 kB (gzip 47,15 kB); ⚠ NAHRAZUJE
  statický import `PrehledPage`.
- **Testy**: `npm test` soubor `tests/prehlednastaveni.test.mjs` (N1 `supabase.ts` a PGRST202, N2 Volající u všech devíti volání,
  N3 náklady, N4 cíle a D9, N5 výplaty a D10, N6 uložení v číslech záložek, N7 pomocníci formulářů, N8 tabulky, N9 zapojení)
  a v `tests/prehledzalozky.test.mjs` Z10 (sedm pravidel sladění mocku), Z11 (věta „Bez rozvrhu“ pro 1, 2, 4 a 5 lidí), Z12
  (termín akčního seznamu a tlačítko), Z4i (buňka týmu); `npm run test:e2e` blok PN (cíle a Plnění cíle, náklady s potvrzením
  zrušení a Náklady celkem, výplaty a Provize vyplaceno a zbývá, práva Mikuláše, klávesnice a čtečky, telefon 320/360/390,
  sladění v záložkách, PN8 zrušení a otevřený formulář), PV13 (líné načtení: vlastní soubor, Volající ho nestáhne, kostra)
  a rozšířené PV6 a PZ7 (Volající ani v nastavení nic nezavolá). Z recenze 14b: Z10f2 a Z10f3 (řádky prokliku naplánovaných
  hovorů = karta), Z10c2 (věty prázdné kategorie), N6d2, N6f2 a N6g2 (pohled k datu před zrušením, čerstvost se zrušením),
  N7k a N8b2 (důvod „jen ke čtení“ u cíle), N8e (aria-required), N8f (role tabulek), PN5d (aria-required v prohlížeči).

## Přehled vedení: souhrn po úkolu 14c (úkol 16, 19. 11. 2026)

Všechno níž je v appce od větve `fix/prehled-vedeni-17-11` (poslední commit appky 2130c41), nenasazené; nasazuje se najednou s migracemi
072 až 074 (`../docs/superpowers/specs/2026-11-17-prehled-vedeni-design.md` §9). Podrobnosti jsou v oddílech výš (úkoly 10 až 14b); tady je
jedno místo, kde je všechno pohromadě, a to, co přibylo v úkolu 14c.

**Kdo.** Přehled, výběr víc lidí a Nastavení jen super admin (Albert, Mikuláš, Kryštof, PavelB; D2). Volající nic z toho nevidí: žádná
pilulka, žádná dlaždice, `#/prehled` ho vrátí domů a appka mu nikdy nezavolá `prehled_*`, `cile_*`, `naklady_*` ani `provize_*`; server je
stejně odmítne větou „Přehled vidí jen super admin.“. Volající dostane jen neviditelný časovač (signály jen za sebe) a výběr důvodu odmítnutí u
vlastního klienta s návrhem. Pravidla serveru: `../docs/ROLE-A-VIDITELNOST.md` oddíl „Přehled vedení, filtry lidí, časovač a důvody
odmítnutí“.

| route | kdo | co |
| ----- | --- | -- |
| `#/prehled` (= `#/prehled/vedeni`) | super admin | Vedení: osm karet, trend proti cíli, trychtýř prvního hovoru, týmy, segmenty, akční seznam |
| `#/prehled/lide` | super admin | Lidé a volání: součet vybraných lidí a tabulka porovnání (Volání, Obchod, Čas), odpracováno z plánu |
| `#/prehled/pipeline` | super admin | Pipeline: otevřené fáze, pásma stáří, rychlost návrhu, nabídky za polovinu, kohorty, kalibrace známky a hvězdy, pohyby |
| `#/prehled/klienti` | super admin | Klienti a sektory: segmenty, specializace, kraje, původní web A–F, koncentrace, šablony návrhů |
| `#/prehled/komunikace` | super admin | Komunikace a ztráty: kdo na koho čeká, zprávy z Gmailu, důvody odmítnutí, co se stalo po návrhu |
| `#/prehled/finance` | super admin | Finance: náklady po kategoriích i dohromady, výsledek, prodeje a faktury, platby a pohledávky, provize, hosting |
| `#/prehled/dodani` | super admin | Dodání: fáze se stářím, blokace, práce automatizace, domény, obnovy hostingu |
| `#/prehled/prognoza` | super admin | Prognóza a data: odhad do konce měsíce („nevalidovaný odhad“), přesnost, kvalita dat |
| `#/prehled/nastaveni/cile`, `…/naklady`, `…/vyplaty` | super admin | Nastavení: cíle (D9, výchozí volba), náklady (D6), výplaty provizí (D10, výchozí volba) |

Klíče záložek v adrese: `vedeni`, `lide`, `pipeline`, `klienti`, `komunikace`, `finance`, `dodani`, `prognoza`; pilulka „přehled“ v menu
a dlaždice PŘEHLED na Domů jsou jen pod `isSuper`. Stránka se líně načítá (vlastní soubor `PrehledPage-*.js`, Volající ho nestáhne).

- **Filtr** žije v adrese (`?od=…&do=…&lide=1,2|tym=…&seg=…&obor=…&kraj=…&mena=CZK|EUR|obe&zaklad=…&atribuce=…&k=…`), takže proklik a sdílený
  odkaz ukážou totéž; výchozí je Tento měsíc, všichni, CZK. Řada filtrů, předvolby období a čipy: oddíl úkolu 13. **Dvě odmítnutí serveru ukazuje
  appka u pole a do adresy je nedá** (úkol 14c, parita s `app_prehled_filtr` v 073): „Neplatný filtr: od je v budoucnosti.“ (začátek období po
  dnešku, v pražském dni) a „Neplatný filtr: k_datu je před začátkem období.“ („Stav k datu“ je konec zvoleného dne, takže den začátku období
  projde; dřívější den ne). Odkaz z adresy se začátkem v budoucnosti dostane výchozí období, odkaz s „k“ před začátkem období ukáže tu větu u
  Období (`role="alert"`). Ostatní věty u pole (obrácené nebo dlouhé období, rok před 2020, budoucí „k datu“) jsou beze změny.
- **Výběr lidí** `LidePicker` (úkol 10): Já, Můj tým, Všichni, Tým každého super admina, kdokoli zaškrtnutý, „jen aktivní“; na Kontaktech, Moji
  klienti, Označených, Statistikách (víc lidí = kombinované karty a odkaz „Porovnat v Přehledu“), Kalendáři, Zprávách, Rozvrhu a v Přehledu.
  Server dostane `p_user_ids` (migrace 074); Volající výběr nikdy nevidí.
- **Rozložení filtrů seznamů** (úkol 11): ve třech řadách s čipy a „Zrušit vše“, na telefonu okno „Filtry (n)“; výběr člověka a segment jsou rozsah
  stránky a „Zrušit vše“ je nechá.
- **Neviditelný časovač** (`src/pracovniCas.ts`, úkol 12, D5): signály `karta`, `tep` (60 s) a `konec` přes `prace_tep`, jen za přihlášeného, bez
  obrazovky a bez čísla; server bez 072 ho tiše zastaví. Počítá z něj jen server.
- **Důvod odmítnutí** (`src/components/DuvodOdmitnuti.tsx`, úkol 12, D8): povinný výběr „Proč návrh odmítl“ (osm důvodů, „Jiný důvod“ s textem do 450
  znaků) jen u klienta s návrhem a jen při „Nechce web“, ruční změně stavu na odmítnuto a ve volání u Odmítnuto; výsledek hovoru se uloží napřed, důvod
  hned po něm (`odmitnuti_duvod_zapis`).
- **Server bez migrace**: 072 (nastavení, časovač, důvody), 073 (celý Přehled, kombinované karty Statistik) a 074 (víc lidí) mají každá svou hlášku
  (`BEZ_072_NASTAVENI`, `BEZ_072_DUVOD`, `BEZ_073_PREHLED`, `BEZ_073_LIDE`, `BEZ_074_LIDE`; časovač se bez 072 jen tiše zastaví); appka se pak chová jako před migrací a nikdy neukáže ukázková data jako skutečná.

**DEMO režim a mock** (`src/api/mock.ts`, spuštění viz „DEMO režim“ výš). V DEMO appka běží nad pamětí prohlížeče a v Přehledu je pruh „DEMO Ukázková
data z paměti prohlížeče, ne skutečná čísla firmy.“; data žijí do obnovení stránky. Mock dělá pro všech 16 funkcí Přehledu, devět funkcí nastavení a
`prace_tep`, `odmitnuti_duvod_zapis` a `p_user_ids` totéž co server: stráž super admina jako první příkaz (Volající dostane „Přehled vidí jen super admin.“
i se špatnými parametry), filtr v pořadí `app_prehled_filtr` včetně obou odmítnutí výš, tvar odpovědi s 13 klíči u každé metriky, proklik na řádky ze
stejných jednotek jako karta (součet řádků = karta), kurzor svázaný s filtrem a zdrojem, maska telefonu a e-mailu v textech, české věty serveru doslova.
Ukázková data jen pro Přehled: faktury a platby, náklady (seed D6), cíle, výplata provize, zprávy z Gmailu, joby, návrhy prodaných ukázkových klientů a
jedno odmítnutí po návrhu; signály časovače k výsledkům hovorů z posledních 14 dní (`PREHLED_SIGNALY_DEMO`); historie stavů (`HISTORIE_STAVU`) vzniká
jen ze změn stavu v demo relaci; ukázkové kontakty ji nemají a čtou se jako „Stav při začátku historie“, a bloky mimo most pipeline a časovou osu čtou
při pohledu „k datu“ dnešní stav tam, kde databáze čte historii.
Úkol 14c sladil mock a typy s databází 073 a 074 podle zmrazeného kontraktu (`../docs/superpowers/specs/2026-11-17-prehled-kontrakt.md`, kontrakt §9):
most pipeline včetně znovu otevřených z historie, hosting ARR = součet přesných ročních cen a MRR = ARR ÷ 12, blokace, šablony a hodnocení webu k datu,
faktury před začátkem plateb, jedno sloučené varování `ZDROJ_OD`, řada nákladů před historií, věty financí, zdroje k datu, akční seznam nejvýš 50
případů (souhrn počítá všechny), příspěvky prognózy (řádky = karta), maska volných textů a české věty časové osy. Mock je v některých místech
jednodušší než databáze (bez deduplikace čísla faktury, historie stavů jen z demo relace), takže DEMO nenahrazuje živé měření. Háček pro testy
`globalThis.__volackaDemoTest` (`prehledDemo()`, `selhani`, `stav()`) funguje jen v DEMO.

**Testy.** `npm test` (15 souborů, mezi nimi `tests/prehled.test.mjs`, `prehledzalozky.test.mjs`, `prehlednastaveni.test.mjs` a od 14c
`prehledparita.test.mjs`, 101 kontrol: typy, odmítnutí filtru v mocku i ve filtru, čtení 073 v mocku, pět seznamů s `p_user_ids`, kontrola 49 b), `npm run
build` a `npm run test:e2e` (bloky PV, PZ, PN, LP, FP a T12 mezi 576 kontrolami, stav 19. 11. 2026). Úkol 14c změnil v testech jen zadávání období tak, aby
obsahovalo „k datu“ (jinak by 1. a 2. den v měsíci narazily na nové odmítnutí). Appka se na GitHub Pages nasazuje až po ostrém běhu migrací
(`.github/workflows/deploy.yml` reaguje jen na `main`), pak se ověří, že živý balíček obsahuje `prehled_souhrn` a `lide-picker`.

## Kontrola odpovědí 083 (Albert 26. 11. 2026)

Albert: „make sure that there is an option on all the clients for super admins, that they can pause replies … It creates
the reply, but it doesn't send it, and instead it waits for the super admin to review the email … there is like an easy
approve button, and then there's like a text box for a note.“ Pravidla automatizace: PLAYBOOK [2026-11-26] v repozitáři
webdomov, DB migrace `../db/migration_083_kontrola_odpovedi.sql`.

- **Přepínač v detailu klienta** (`src/components/KontrolaOdpovedi.tsx`, `KontrolaOdpovediPanel`, nad „Vzkazy agentovi“):
  „Neposílat klientovi nic bez schválení“. Vidí ho jen super admin; zaškrtnout a odškrtnout smí, kdo klienta smí upravovat
  (`smi_menit`, server `app_smi_upravit`), ostatní super admini ho mají jen ke čtení. Pod ním kdo ho zapnul, kdy a kolik
  návrhů čeká. Odškrtnutí s čekajícími návrhy se napřed zeptá (návrhy se zruší). Sám se nikdy nevypne.
- **Karta návrhu e-mailu** (`NavrhKarta`) ve vlákně ve Zprávách i ve vzkazech v detailu, místo bubliny automatizace
  „KE SCHVÁLENÍ…“ (`zadost_zprava_id`): celý e-mail (komu, předmět, příloha, text), „Schválit a odeslat“ jedním klikem
  a „Vrátit s poznámkou“ (pole „Co má agent v e-mailu změnit…“, poznámka jde do vlákna jako zpráva člověka a agent e-mail
  přepíše). Po rozhodnutí karta řekne, kdo a kdy rozhodl a co se stalo (odejde do 15 minut, odesláno, čeká na bránu tří
  dnů, vráceno, nahrazeno, zrušeno, neodesláno). Rozhodovat smí super admin, který klienta smí upravovat (`smi_rozhodnout`).
- **Volající** (role `admin`) přepínač ani karty nevidí a appka se serveru na kontrolu vůbec neptá; ve vlákně svého klienta
  vidí zprávy automatizace jako obyčejné bubliny.
- RPC: `kontrola_odpovedi_detail`, `kontrola_odpovedi_nastav`, `kontrola_navrh_schvalit`, `kontrola_navrh_vratit` (jen super
  admin, strážce role je první). Žádná nová stránka, záložka ani odznak v seznamech.
- **DEMO:** mock má přepínač i návrhy (`src/api/mock.ts`); e-mail ke schválení, jako by ho uložila automatizace, založí
  háček `__volackaDemoTest.kontrolaNavrh(kontaktId, předmět, text)` (v DEMO je kontrola zapnutá, až ji zaškrtneš).
- Testy: `tests/kontrola.test.mjs` (`npm test`), blok KO v `tests/demo-e2e.mjs`.

## Web na míru a Ke schválení (migrace 086, Albert 27. 11. 2026)

- **Přepínač „Web na míru“** v detailu klienta, v okně „Zavolal/a jsem“ a na kartě hovoru: Volající ho zapne u svého klienta
  i u karty, kterou právě volá, super admin u kohokoli. Pod ním volba „Chce i náš náhled“ / „Nechce náš náhled, jen náhled
  na míru“. Označení zapne kontrolu odpovědí se schvalovatelem = odpovědný super admin; dokud trvá, kontrolu nejde
  odškrtnout. Server: `super_klient_detail`, `super_klient_nastav` (bez migrace 086 se přepínač neukáže).
  ⚠ Od 28. 11. 2026 (opravy po nezávislé recenzi): zaškrtnutí nic neuloží, napřed se zeptá „chce / nechce“; zrušení se
  napřed potvrdí; v okně „Zavolal/a jsem“ a na kartě hovoru se volba jen podrží a uloží až po zapsaném výsledku hovoru
  (`ulozWebNaMiru`); přepnutí volby schvalování nepřevezme (jen nové označení).
- **Odznak** „Web na míru“ (a „bez našeho náhledu“) v hlavičce detailu a na kartě hovoru, v seznamech kompaktní „na míru“
  a u „nechce“ ještě „bez náhledu“ vidět i na telefonu (`super_klienti_odznaky`, načtené jednou za přihlášení a po každé změně).
- **Stránka „ke schválení“** (pilulka s počtem, jen super admin, `#/ke-schvaleni`): návrhy e-mailů, o kterých smí rozhodnout (⚠ od
  migrace 097 všechny, s filtrem „Jen moji super klienti a mých volajících“),
  super klienti nahoře; u karty přehled klienta, „Profil klienta“, „Vlákno v appce“ (`#/zpravy?vlakno=<id>`) a „Celá
  konverzace v Gmailu“; schválení a vrácení stejnou kartou jako ve vlákně (`ke_schvaleni_seznam`). Počet na pilulce bere
  jen `ke_schvaleni_pocet` a jen když je stránka vidět.
- DEMO: Petřin kontakt 95 je super klient s čekajícím návrhem. Testy: `tests/superKlient.test.mjs`, e2e bloky SK a SKV.

## Filtry zpráv a profil klienta ze jména (migrace 091, Albert 29. 11. 2026 večer)

- **Filtry Zpráv** (jen super admin, řada nad seznamem vláken; `src/zpravyFiltr.ts`, `src/components/FiltryZprav.tsx`): Super klienti
  (odznaky Web na míru), Čeká na vstup, E-mail, Vše / Nové / Znovu poslané, hledání v předmětu a ve všech zprávách vlákna, předvolba
  „Pavel: super klienti“ (super klienti + Čeká na vstup; ⚠ od migrace 097 pryč, nahradil ji filtr „Jen moji super klienti a mých
  volajících“ na stránce Ke schválení, oddíl 097 níž) a Zrušit filtry; u tlačítek počet, kolik vláken by s ním zůstalo. Filtry se
  kombinují a drží v adrese (`#/zpravy?sk=1&ceka=1&email=1&nz=nove|znovu&q=…`, jako Přehled vedení). Co znamená Čeká na vstup, E-mail
  a Znovu poslané, určuje server na jednom místě (`zpravy_priznaky`, hlavička `db/migration_091_filtry_zprav_karta_klienta.sql`);
  appka příznaky načte při změně seznamu a nejpozději po 5 minutách, hledání se zpožděním 300 ms od dvou znaků (do odpovědi serveru
  hledá hned v předmětu, jménu klienta a náhledu). Volající řadu filtrů nemá a appka se na příznaky neptá.
- **Filtry Ke schválení** (totéž bez E-mailu, e-mail je každá karta): filtruje appka nad daty stránky; Čeká na vstup = návrh čeká
  na rozhodnutí (schválený už jen čeká na odeslání), Znovu poslané = e-mail posílá něco znovu („posílám znovu odkaz“, „ještě
  jednou“), nová verze vráceného návrhu nebo už připomenutý návrh.
- **Jméno klienta otevře profil** (`src/components/KartaKlienta.tsx`: `KlientJmeno` a jeden `KartaKlientaHost` v `App.tsx`):
  tentýž detail jako v Kontaktech, ve Zprávách (seznam i hlavička vlákna; položka seznamu je rám s tlačítkem vlákna přes celou
  plochu a jménem jako vlastním tlačítkem), Ke schválení (otevře profil stránky), v Přehledu vedení (řádky za číslem, Akce, Obnovy
  hostingu, Náklady, Navázání po návrhu), Automatizaci (běžící joby), Statistikách (výdělek) a v upozornění v rohu. Super admin
  u každého klienta, Volající jen u svého, jinak obyčejný text; řádek podle čísla načte `kontakt_karta` (server Volajícímu cizí
  i neexistující kontakt odmítne sám). Kontakty, Moji klienti, Označené a Kalendář otevírají detail z řádku jako dřív.
- Server bez migrace 091: ve filtrech věta „Filtry zpráv potřebují migraci 091…“ (Super klienti jedou dál), u jména „Profil klienta
  ze jména potřebuje migraci 091…“; nic se nerozbije.
- DEMO: vlákno 6 (otázka automatizace o Honzově klientovi Roubenka Mlýnek), vlákno 7 (znovu poslaný návrh Evině klientce), vlákno 2
  (poslední slovo s otazníkem, „maily“) a super klient 95 s návrhem ke schválení (předvolba Pavel). Testy: `tests/filtryzprav.test.mjs`,
  e2e bloky FZ, KJ a KS (super admin) a FZV (Volající).

## Soukromé poznámky lidí ke klientům (migrace 092, Albert 30. 11. 2026)

- **Moje poznámka (jen pro mě, automatizace ji nečte)** (`src/components/SoukromaPoznamka.tsx`): jedna poznámka přihlášeného ke
  klientovi, kterou dál upravuje (nejvýš 4 000 znaků, prázdná = smazaná). V plném detailu klienta (`KontaktDrawer`, pod tlačítkem
  Uložit změny, má vlastní Uložit) a na kartě hovoru (`CallPage`, nad tlačítky výsledku), aby ji Volající měl, „once they call once
  again“. Zúžený detail cizího kontaktu Volajícího (045) ji nemá. Stávající Poznámky (vzkaz automatizaci, 062) se nemění.
- **Kdo co vidí** (rozhoduje server, `poznamky_lidi_cti` a `poznamky_lidi_uloz`): autor svou poznámku čte a mění vždy; Volající píše
  u svého klienta, na kartě, kterou volá (zámek), a kde ji už má, cizí poznámku nevidí nikdy; super admin píše u každého klienta
  a pod svou poznámkou vidí „Poznámky ostatních“ (jméno, čas, text, jen ke čtení) u klientů, ke kterým má plný přístup (Kryštof jen
  ve svém rozsahu, v detailu mu to řekne věta). Automatizace je nečte (tabulka bez práv pro service_role).
- **Uložení:** tlačítko Uložit (u prázdného pole „Smazat poznámku“), pod polem „uloženo <čas>“ nebo „Neuloženo …“. Aby se poznámka
  neztratila, uloží se sama i po odchodu z pole a při zavření detailu či další kartě (jen neprázdný změněný text; smazat jde jen
  tlačítkem). Karta hovoru ji před zápisem výsledku a před vrácením karty uloží dřív, než zámek pustí; když se neuloží, karta zůstane
  a chyba se ukáže (`POZNAMKA_NEULOZENA`).
- Server bez migrace 092: místo pole věta „Soukromé poznámky potřebují migraci 092…“ (`BEZ_092_POZNAMKY`); detail i volání jedou dál.
- DEMO: mock jako server (bez ukázkových poznámek, vznikají klikáním). Testy: `tests/poznamkylidi.test.mjs` (pomocníci, vykreslení,
  mock, co jde serveru, zapojení), e2e blok PL (detail i karta, Volající a super admin, 1280 a 390 px).

## Koncept návrhu e-mailu v Gmailu (migrace 093, Albert 30. 11. 2026)

- **Upravit a poslat v Gmailu** (`NavrhKarta` v `src/components/KontrolaOdpovedi.tsx`, pomocníci `navrhKoncept` v `src/kontrola.ts`
  a `konceptOdkaz` v `src/gmail.ts`): u návrhu e-mailu, který čeká nebo je schválený a ještě neodešel, je v řadě za „Schválit
  a odeslat“ a „Vrátit s poznámkou“ odkaz na koncept v Gmailu automatizace (`https://mail.google.com/mail/?authuser=
  domovwebu@gmail.com#drafts?compose=<id zprávy konceptu>`, nové okno) a pod ním věta „Když ho pošleš z Gmailu, appka ho sama
  označí jako odeslaný.“ Platí na stránce Ke schválení, ve vlákně i v detailu klienta (všude stejná karta). Albert: „…in the for
  approval section … there should be the link for the draft … they can directly edit the email in the draft and then send it“.
- **Kdo ho vidí:** každý super admin, který kartu vidí (⚠ od migrace 095, Albert 30. 11. 2026 večer: „any of the super admins can
  just click on the draft“; NAHRAZUJE „jen super admin, který o návrhu smí rozhodnout“). Komu odkaz patří, rozhoduje server jedinou
  podmínkou `kontrola_koncept_smi`; appka ukáže odkaz, kdykoli ho server pošle (`koncept_mid`), věty o chybějícím konceptu jen tomu,
  kdo smí rozhodnout. Schválit a vrátit dál jen schvalovatel, Mikuláš a Albert (`smi_rozhodnout`), Volající karty nevidí vůbec
  (083). ⚠ Od migrace 097 (Albert 30. 11. 2026 noc: „all the super admins should be able to approve all the emails“) schválit
  a vrátit smí každý aktivní super admin (server `kontrola_smi_rozhodnout`, appka jen kreslí `smi_rozhodnout`); vypnout kontrolu
  jen schvalovatel, Mikuláš, PavelB a Albert (`smi_menit`, `kontrola_smi_vypnout`); mock `kontrolaSmiRozhodnout`
  a `kontrolaSmiVypnout`. Otevře se jen tomu, kdo je přihlášený do Gmailu domovwebu@gmail.com. Mock: `konceptSmi` v `src/api/mock.ts`, háček
  `superAdminNavic` (třetí super admin pro e2e blok KN, KN7 a KN8).
- **Kdy odkaz chybí:** koncept se teprve zakládá (věta „Koncept v Gmailu se připravuje, odkaz na něj tu bude do 15 minut.“) nebo ho
  vědomě nejde založit, třeba kvůli velké příloze (věta s důvodem: schválit nebo vrátit tady). Koncept zakládá, hlídá a maže jen
  automatizace (webdomov `orchestrator/lib.sh` `kontrola_koncepty`); appka do Gmailu nic nepíše.
- **Pod odeslaným návrhem:** „Odesláno ručně z Gmailu …“ (koncept poslal člověk sám) nebo „… ve znění upraveném v Gmailu“
  (upravený koncept schválený v appce).
- Server bez migrace 093 pole konceptu neposílá: karta je jako dřív, bez odkazu i věty. DEMO má u každého návrhu vymyšlené id zprávy.
  Test `tests/konceptnavrhu.test.mjs`, e2e blok KN (1280 a 390 px).

## Účty a přihlášení (produkce)

- Vlastní auth v Postgresu (žádný Supabase Auth): funkce `login` vrací token,
  session platí 7 dní a klouzavě se prodlužuje.
- Prvního admina je potřeba založit ručně v SQL (viz `../db/schema.sql`,
  tabulka `users` + `crypt(heslo, gen_salt('bf'))`). Další uživatele zakládá v appce
  na `#/uzivatele` super admin (od migrace 024 jen on).

## Role a kdo co vidí (migrace 023, Albert 2026-09-24)

⚠ Od migrace 042 (Albert 18. 10. 2026) NAHRAZUJE „tři role volající, admin, super admin“: role jsou
jen dvě, **Volající** (klíč `admin`, stará role `caller` je s ním sloučená) a **Super admin**; majitel
účtu je Albert (users.id 1).
Každý vidí **jen svoje** (statistiky, klienty, zprávy, označené); cizí lidi vidí super
admin a Albert — od migrace 027 (Albert 2026-09-25) **každý super admin všechny**;
upravovat a psát do vlákna ale dál jen u svých lidí (cizí vlákno je jen ke čtení, server
posílá `smi_psat`). ⚠ Od migrace 077 (Albert 20. 11. 2026 večer: „every super admin except for Krystof.
Krystof shouldn't have this access. Only me, Pavel and Mikulas.“; NAHRAZUJE 076 z rána téhož dne „každý super admin
u každého klienta“): **Albert, Mikuláš a Pavel smí u každého klienta** (ať patří komukoli) upravit údaje, změnit stav,
zapsat hovor a poznámku, dát hvězdu, poslat vzkaz agentovi a psát do vlákna o něm (server `app_smi_upravit_v` podle
id 1, 2 a 2211; appka se dál řídí `smi_upravit` a `smi_psat`, demo mock `canEdit` podle majitele a jména `mikulas`,
`npm test` blok SA). Ostatní super admini (Kryštof, každý nový) dál jen u svých, svých lidí a klientů bez volajícího
(027). ⚠ Od migrace 089 (Albert 29. 11. 2026 večer: „all super admins except Kryštof edit every client“) smí u každého
klienta každý super admin kromě Kryštofa (server `app_smi_upravit_v` podle `users.id` 4, mock podle jména `krystof`), i nový;
Kryštof dál jen u svých, svých lidí a klientů bez volajícího (NAHRAZUJE výčet „Albert, Mikuláš a Pavel“ výš). Beze změny:
Volající jen svoje klienty, vlákno bez klienta jen svých lidí, systémová vlákna automatizace jen
Albert, přeřadit klienta smí super admin jen sobě nebo svým lidem (Albert komukoli) a lidi zakládá a přesouvá podle
dosavadních pravidel. Kontakty (celou databázi) vidí všichni, jméno kolegy u kontaktu jen
super admin a Albert („jiný volající"); ⚠ od migrace 045 (Albert 20. 10. 2026) Volající stav a průběh jen
u svých klientů (oddíl „Volající vidí stav jen u svých klientů“ níž, NAHRAZUJE „Kontakty se stavy vidí
všichni“). Zprávy automatizace a stránku
Automatizace vidí jen Albert. **Hlídá to server** (SQL funkce), appka jen neukazuje, co by
server odmítl. Podrobně: `../docs/ROLE-A-VIDITELNOST.md`.

**Čísla jiných lidí vidí jen super admin** (Albert 19. 10. 2026: Volající nesmí nijak vidět prodeje,
počty hovorů, žebříček ani jiné statistiky kolegů; 20. 10. 2026 „Hide all of it“; migrace 045, test
`../db/tests/test_045_statistiky_jen_super_admin.sql`, celé pravidlo `../docs/ROLE-A-VIDITELNOST.md`).
Server: `all_stats`, `rozvrh_prehled` a `top_prodejce` („#1 prodejce“) jen super admin, `my_stats` jen vlastní,
výběr jiného člověka (`p_user_id`, `p_caller`) jen super admin; Volajícímu jména kolegů v poznámce a poznámce
příznaku „jiný volající“ (hlavička „[datum Jméno]“ i text, ne jméno klienta s titulem nebo příjmením; velikost
písmen ani diakritika nerozhoduje, „Mikulas“ je Mikuláš), kdo z kolegů dal příznak taky, u cizího zámku jen `zamceno`
(bez `lock_by`), hledání podle jména kolegy nic nenajde a `total` z `list_kontakty` (součty celé databáze) je `null`,
stránkuje se podle `dalsi`, nejvýš 200 řádků na stránku (appka chce 50). Ve Zprávách (`get_thread`, `list_threads`)
jméno jiného Volajícího „jiný volající“ (kdo založil, předmět, odesílatel, text, náhled); jména super adminů, Alberta
a agentů zůstávají. **Řádky kolegů v poznámce a poznámce příznaku jsou Volajícímu jen ke čtení** (recenze 20. 10.
2026): server je uloží doslova, a když některý chybí, je změněný nebo přesunutý, uložení odmítne („Řádek kolegy
upravit ani smazat nejde, připište nový řádek.“); nový řádek s hlavičkou „[datum …]“ se jménem kolegy nebo
„jiný volající“ taky („Nový řádek nesmí mít v hlavičce …“). Detail chybu ukáže v rámečku chyby a pod polem
poznámky i poznámky příznaku Volajícímu napíše nápovědu, když v nich řádky kolegů jsou (`maRadkyKolegu`).
Appka: Kontakty Volajícímu bez počtů u stavů a košů a bez celkového počtu, Statistiky bez trychtýře „Klienti podle
stavu“ a dlaždice „jako #1 prodejce“ (od migrace 069 i bez tabulky „Zájem podle volajících“), Prokchop se na #1 neptá a swagger brýle nenabízí, detail u cizího zámku jen
„Kontakt je zamčený“; `allStats` a `topSeller` volá jen super admin; demo mock dělá totéž (`poznamkaBezCizich`,
`bezDiakritiky`, `poznamkaZpet`, strop 200, `jmenaKolegu` ve vláknech); `npm test` blok S a e2e S. ⚠ NAHRAZUJE
„text poznámek se jmény kolegů zůstává (Albert 25. 9. 2026), stejně jako `lock_by`“, „`top_prodejce` jen
`{je_prvni}` pro každého“ a „uložení maskované poznámky vrátí jména do nezměněných i upravených řádků“ (recenze
20. 10. 2026: upravený nebo přesunutý řádek kolegy jméno ztratil nebo ho dostal jiný řádek).

**Volající vidí stav jen u svých klientů** (Albert 20. 10. 2026: „they should only be able to see the status or how
the website is going for the people they actually called, but not for other people … They should still be able to see
all the contacts“; migrace 045, test 045 případ 45s, pravidlo `../docs/ROLE-A-VIDITELNOST.md`). ⚠ NAHRAZUJE „Kontakty
(celou databázi) se stavy vidí všichni“ (migrace 023) a „Co zůstává: součty celé databáze podle stavu po stránkách“.
Svoji klienti = kontakty, kde je Volající `last_caller`, nebo kterým kdy volal (`je_muj`). U cizího kontaktu server
pošle `skryto: true` a jen allowlist (`app_kontakt_klice_cizi`, v mocku `KLICE_CIZI`): id, segment, jméno, studio,
telefon, e-mail, web, „má web“, obor, město, IČO a DPH jako dřív. Stav, známka, ceny, poznámky, příznak, kdo volal,
zámek kolegy, nový web, čekání ani data změn v řádku nejsou. Filtr stavu, známky a čekání a hledání v poznámce berou
jen jeho klienty, cizí kontakty server řadí za jeho jen podle id; příznak a zámek cizího kontaktu Volající nemění
(chyba „Tohle není váš klient: …“), vlákno o cizím klientovi nevidí. Appka (`jenZaklad`, `Skryto`, `SKRYTO_NAPOVEDA`
v `ui.tsx`): Kontakty ukážou u cizího kontaktu pomlčku místo stavu, známky, „volal/a“, čekání a data změny a nad
tabulkou nápovědu; detail cizího kontaktu jen jméno, telefon, e-mail, web a údaje architekta (bez stavu, poznámek,
příznaku, zámku a vzkazů; ⚠ od migrace 048 e-mail jen u architekta a na kartě, kterou Volající volá, u cizí chaty ne,
oddíl „Po auditu soukromí 20. 10. 2026“ níž); karta ve volání u kontaktu, kterému Volající ještě nevolal, bez řádku status a poznámek
(po hovoru je jeho a vidí ho celý). Super admin a Albert vidí všechno jako dřív. Hlídá `npm test` blok U, e2e U
a kontrola 193 v repu webdomov.

**Po dvou recenzích 045 (20. 10. 2026)** (databáze a appka, ROLLBACK proti živé DB; migrace 046, test 046
případ 45t). Server a demo mock stejně: **záznam kolegy v poznámce je Volajícímu celý jen ke čtení**, i řádky bez jména
pod hlavičkou „[datum kolega]“ až do další hlavičky; nic se do něj nevloží a nic se z něj nevyjme (⚠ od recenze 046
obyčejný řádek pod ním dostane při uložení vlastní hlavičku „[dnešní den v Praze vlastní jméno] “ sám a detail ji po
uložení hned ukáže; NAHRAZUJE odmítnutí „Řádek hned za záznamem kolegy začněte hlavičkou se svým jménem …“).
Poznámka příznaku, který dal kolega, je celá jeho. **Hlavička s datem jen s vlastním jménem**: nový nebo upravený řádek
(i poznámka z hovoru) smí mít „[datum …]“ jen se jménem přihlášeného; porovnává se klíčem `app_jmeno_klic` (v mocku
`jmenoKlic`: bez neviditelných znaků, mezery Unicode jako mezera, cyrilice, řečtina a široké znaky jako latinka, bez
diakritiky, malými písmeny), takže znak nulové šířky, NBSP, tabulátor, chybějící mezera, „[ 2026“, „jiný  volající“,
Albert ani hlavička bez jména kontrolu neobejdou (`app_hlavicka_cizi`, v mocku `hlavickaCizi`).
**Poznámka z hovoru je jeden řádek** (konce řádků jako mezera, nejvýš 2 000 znaků). **Volající se nepřejmenuje** (jméno
mění super admin nebo Albert; heslo si změní dál) a **jména jsou jedinečná i bez diakritiky** („Mikulas“ vedle „Mikuláš“
neprojde, jméno s neviditelným znakem taky ne). **Chyby `resolve_call` a `vratit_do_fronty` mimo frontu neříkají stav.**
`set_flag` a `update_kontakt` **přepíšou autora a čas příznaku jen se změnou druhu**; `clear_flag` zapíše zrušený
příznak do události (mock události nevede). **Strop délky**: poznámka a poznámka příznaku nad 5 000 znaků nebo nad
100 řádků, která je delší než uložená, se odmítne (delší poznámku jde jen zkrátit). Appka: nápověda u poznámky
(`RADKY_KOLEGU_NAPOVEDA`) a u příznaku kolegy (`PRIZNAK_KOLEGY_NAPOVEDA`), Zprávy říkají „vlákna o svých klientech
a vlákna bez klienta“, prázdné Kontakty s filtrem stavu Volajícímu vysvětlí, že filtr bere jen jeho klienty. Hlídá
`npm test` blok W a e2e U3b. ⚠ NAHRAZUJE „řádek kolegy = řádek, který maska mění“, „hlavička nesmí nést jméno kolegy ani
jiný volající“, víceřádkovou poznámku z hovoru (029), „Admin mění jen sebe“ pro jméno (023), jedinečnost jména jen podle
velikosti písmen (042), stav v textu chyby (015, 028) a přepis autora příznaku při každém uložení.

**Po recenzi 046 (20. 10. 2026)** (ROLLBACK proti živé DB a přehrání 1 722 běžných úprav Volajících; opravy přímo
v migraci 046, která ostře neběžela). Server a mock stejně: **prázdný řádek nepatří nikomu** (nikdy jen ke čtení, nikdy
se neodmítne) a **obyčejný řádek pod zápisem kolegy dostane vlastní hlavičku** s dnešním dnem v Praze (Edovy kontakty
1582 a 1962 s jediným řádkem Mikuláše by jinak nešly doplnit); detail po uložení ukáže poznámku tak, jak ji server
uložil (`setNote(updated.note)`). **Hlavička s datem jen na začátku řádku** (i za Unicode koncem řádku; „zavolat
[2026-10-25 odpoledne]“ projde i v zápisu hovoru, kde se hlavička hledá před spojením řádků). **Řádek se systémovou
hlavičkou** („[datum tabulka]“, „[datum Agent — rešerše]“) Volající upraví a hlavička, která v poznámce je, smí být
i v novém řádku; jméno kolegy, „jiný volající“ ani prázdné nikdy. **Strop délky proti poznámce, jak ji ukládající
vidí** (maskované, maska přidá 6 až 10 znaků na jméno kolegy; až po kontrole vlastníka), takže zkrátit jde vždy.
**Jméno bez čárky a hranaté závorky** (i podobné). Server navíc nechá změněný nebo zrušený příznak z `update_kontakt`
v události (mock události nevede). Nápověda `RADKY_KOLEGU_NAPOVEDA` to říká. Hlídá `npm test` blok W (W0f, W2d, W9d,
W9e, W12g až W12j, W13, W13b, W14 až W16d) a e2e S6b.

**Po druhé recenzi 046 (20. 10. 2026)** (ROLLBACK proti živé DB; opravy přímo v migraci 046, která ostře neběžela).
Server a mock stejně: **hlavička s datem i za znaky, které nejsou písmeno ani číslice** (odrážka „- “, neviditelné znaky,
které klíč nezná: U+E0100, U+E0020, U+2800, U+1D173, U+FFF9), takže podvržená hlavička kolegy za nimi neprojde a uložený
zápis kolegy za nimi je začátek jeho záznamu (`HLAVICKA_RADKU` a `HLAVICKA_NA_ZACATKU` s `[^\p{L}\p{Nd}[]*` jako
`[^[:alnum:][]*` na serveru); **v hlavičce nového řádku ani za čárkou jméno kolegy nebo „jiný volající“**
(„[datum Petra, Honza] Honza souhlasí“, „[datum tabulka, Honza] x“; `hlavickaSKolegou`, maska jmen v klíči);
**poznámka příznaku kolegy je celá jeden jeho záznam**: nic se do ní nevloží (ani před ni), řádek připsaný na konec
dostane vlastní hlavičku a autor zůstane kolega. Nápovědy `RADKY_KOLEGU_NAPOVEDA` a `PRIZNAK_KOLEGY_NAPOVEDA` to říkají.
Hlídá `npm test` blok W (W0g, W2e, W2f, W3m až W3v, W14h až W14j, W15g, W17 až W17f, W13c, W13d).

**Po auditu soukromí 20. 10. 2026 (migrace 048)** (Albert 20. 10. 2026: „double check if there's truly no way for the callers
to see ... how many cottages we've sold as a whole company or the stats of any other caller aside from them“; pravidlo
`../docs/ROLE-A-VIDITELNOST.md`, oddíl stejného jména). Server a mock stejně: **e-mail cizí chaty Volající nedostane ani
nevyhledá** (chata ho má skoro jen po zájmu v hovoru, takže prozradil, které cizí chaty řekly ano a kolik jich je), jen na
kartě, kterou právě volá; e-mail cizího architekta (veřejný import) a vlastního klienta zůstává; detail cizího kontaktu
kreslí řádek e-mailu, jen když ho server poslal, a nápověda hledání Volajícímu říká „e-mail architekta; e-mail chaty
a poznámku jen u mých“. **Číslo faktury** (iDoklad čísluje jednou roční řadou pro celou firmu, 20RRNNNN) je Volajícímu
ve vláknech „(číslo skryto)“ v předmětu, textu i náhledu (`bezCislaFaktury`, na serveru `app_bez_cisla_faktury`).
**`update_user`** dá Volajícímu pro každé cizí id stejnou chybu (nepozná, která id lidí existují). **Prokchop** (milníky,
utracené PROKCHOPy, dny „#1 prodejce“ v `localStorage`) ostatních lidí se smaže při přihlášení, při odhlášení (zůstane jen
ten, kdo se odhlásil) a při startu appky (`uklidCiziPokrok` v `src/pig/progress.ts`, volá ho `auth.tsx`). Hlídá `npm test`
blok X, e2e X a kontroly 193 a 201 v repu webdomov. Stará appka s 048 funguje (u cizí chaty ukáže e-mail jako nevyplněný).

Od migrace 024/025 (Albert 2026-09-24 večer): kontakt **upravuje** jen ten, komu patří,
jeho super admin a Albert (⚠ od migrace 077, Albert 20. 11. 2026 večer: Albert, Mikuláš a Pavel u každého klienta,
ostatní super admini dál jen u svých, svých lidí a klientů bez volajícího, Volající jen u svých; oddíl Role výš;
NAHRAZUJE 076 „každý super admin u každého klienta“; ⚠ od migrace 089 každý super admin kromě Kryštofa u každého klienta,
Kryštof jen u svých, svých lidí a bez volajícího) (server posílá u každého řádku `smi_upravit`; příznak a zámek
smí každý admin, ⚠ od migrace 045 Volající jen u svých klientů, super admin u každého), vzkaz agentovi ke klientovi taky; kdo kontaktu volal, si ho může
**označit jako svého klienta** (stav i fronta volání zůstávají); **uživatele** zakládá
jen super admin (stránka Uživatelé jen pro něj); „zapsat do pravidel" je jen **návrh**,
který schvaluje Albert (u zprávy je vidět jeho stav).

## Segmenty: chaty a architekti (migrace 028, docs/ARCHITEKTI.md oddíl 9)

- Segment kontaktu je sloupec `segment` z RPC; jediné místo, které to ví, je
  `src/segment.ts` (`segmentOf`). `obor` je jen popisek, appka podle něj nic nerozhoduje
  a segment nikdy nemění.
- **Volání:** přepínač „Chaty / Architekti" mají všichni volající. Volba se pamatuje na
  zařízení (`localStorage.volacka_segment`); cokoli jiného než `chata` nebo `architekt`
  = chaty. `next_contact` dostává segment vždy (`p_segment`).
- Přepnutí bez karty vezme hned kontakt z nového segmentu. Čistou kartu (formulář zájmu
  zavřený, poznámka prázdná, na číslo se neklikalo) vrátí do fronty (`vratit_do_fronty`:
  jen vlastní zámek, jen volatelný stav, jen do 30 minut, nejvýš 10 karet za hodinu) a vezme
  další. Rozdělaná karta zůstane a žlutá cedulka řekne, koho dostaneš po tomhle hovoru;
  „Přepnout hned“ se ptá, protože poznámka se neuloží. Po kliknutí na číslo (audit APP-3)
  nabídne rovnou „Zapsat Nedovoláno“ (hovor se uloží, kolega tomu člověku hned znovu
  nezavolá) a vrácení bez zápisu je jen vědomá volba „Přepnout bez zápisu“. Odpověď, která
  dorazí až po přepnutí, se zahodí a její zámek se vrátí.
- `next_contact` od migrace 036 vrací nejdřív vlastní platnou kartu v segmentu (zámek mladší
  2 h, zámek se neposouvá): reload nebo návrat na Volání ukáže tutéž kartu a nezamkne další.
- ⚠ Od migrace 054 (Albert 25. 10. 2026) jdou architekti v náhodných průchodech (dnes nevolaní, pak záloha po 4 h) po
  vrstvách, v každé náhodně: napřed bez vlastního webu s méně než dvěma nedovoláními, pak s webem, nakonec bez webu po
  dvou a víc nedovoláních (Albert večer: „if they don't pick up for the second time, then they should allow people with
  websites to go in front of them“). Další vrstva přijde, až když v té předchozí nikdo volatelný nezbyl. Web =
  `app_kontakt_ma_web` (adresa s tečkou ve `web` nebo „má web“); nedovolání = hovory s výsledkem nedovoláno za celou dobu,
  přeplánování se nepočítá. Vlastní karta a naplánovaný hovor jsou dál první, chaty jdou náhodně jako dřív (NAHRAZUJE
  u architektů „náhodně“). Demo mock totéž (`maVlastniWeb`, `vrstvaFronty` v `src/api/mock.ts`), `npm test` blok F
  (volani.test.mjs), kontrola 214 repozitáře automatizace.
- ⚠ Od migrace 101 (Albert 1. 12. 2026, fronta podle hodnocení webu 90/10) platí pořadí 054 jen s vypnutým přepínačem
  `fronta_podle_webu`; se zapnutým (výchozí) jdou architekti i niky oborů ve vrstvách podle hodnocení webu (1 bez webu, F, E
  a D; 2 B, C a web bez známky; 3 A; 90/10, prázdná vrstva nic nezastaví). DEMO zrcadlí server (`poradiKarty`, `klicFronty`,
  `nastavFrontuPodleWebuDemo`, test `tests/hodnocenifronta.test.mjs`); Statistiky mají pro super admina blok „Úspěšnost podle
  hodnocení webu“ (`statistikyHodnoceniWebu`, server bez 101 = hláška `BEZ_101_HODNOCENI`) s vlastními třídami
  `hodnoceni-webu-stat` a `hodnoceni-webu-tabulka` (styly sdílí s tabulkou „Zájem podle volajících“, její lokátory ho
  nenajdou; 1. 12. 2026, e2e ZV a LP3a). Scénář e2e V4 (přepnutí s rozdělanou kartou) přepínač vypne háčkem
  `__volackaDemoTest.frontaPodleWebu('architekt', false)` (jen DEMO), ať po přepnutí přijde čerstvý architekt bez webu jako
  před 101 a V4p (tlačítka výsledku na 1280×900 bez posouvání) neměří náhodou jednu ze tří karet.
- ⚠ Od migrace 110 (Albert 7. 12. 2026: „when anyone is calling, add a filter, which by default stops giving you contacts which
  don't have websites … you can untick this filter“) má volání pod přepínačem „Koho voláš“ zaškrtávátko „Jen kontakty s webem“
  pro všechny segmenty, výchozí zaškrtnuté, volba každého přihlášeného zvlášť v localStorage (`volacka_jen_s_webem_<id>`,
  `src/filtrWebu.ts`). Zaškrtnuté pošle `next_contact` navíc `p_jen_s_webem: true` (server vynechá kontakty bez vlastního webu
  kromě vlastní karty a vlastního naplánovaného hovoru), odškrtnuté přesně dřívější tělo. Přepnutí bez karty hned načte další,
  karta na obrazovce zůstává (filtr platí od dalšího kontaktu); prázdná fronta se zaškrtnutým filtrem řekne, že odškrtnutí dá
  i kontakty bez webu (⚠ od 7. 12. 2026 večer, S54, dodělávka po 110: místo „Fronta je prázdná! … Dej si kafe“, „Architekti jsou
  obvolaní“ a „Fronta je prázdná.“ ve všech segmentech nadpis „Kontakty s webem jsou obvolané.“ a rada „Odškrtni nahoře „Jen
  kontakty s webem“ a dostaneš i chaty / architekty / firmy bez webu.“, `prazdnaFrontaSFiltrem` v `src/filtrWebu.ts`; nika, která
  neběží, a odškrtnutý filtr mají dosavadní texty; test bloky E a F, e2e FW2 a FWP; NAHRAZUJE dodatečnou větu „Zapnutý filtr …
  nedává kontakty bez webu“ pod dosavadním nadpisem). Server bez 110 se zaškrtnutým filtrem = hláška `BEZ_110_FILTR` (nikdy tiše bez filtru). DEMO zrcadlí
  server (`kontaktMaVlastniWeb` v `src/api/mock.ts`), test `tests/filtrwebu.test.mjs` (tabulka testu 110b), e2e blok FW;
  ostatní scénáře e2e volají s odškrtnutým filtrem (`novaStranka`), ať měří frontu jako dřív.
- Karta architekta: jméno (jinak studio), studio, telefon, e-mail, město, web a „obrat“
  (⚠ odkud máme číslo už ne: migrace 043, Albert 19. 10. 2026). IČO architekta volající nevidí (Albert 3. 10. 2026, migrace 037; ⚠ od 042
  role `caller` není a Volající = `admin` IČO vidí, viz níž):
  server mu ho v kartě ani v „Označit jako mého klienta“ nepošle a řádek „obrat“ říká
  z veřejné registrace k DPH (povinná nad 2 mil. Kč obratu za rok) jen „nad 2 mil. Kč ročně
  (plátce DPH)“, když je plátce on nebo ateliér, „do 2 mil. Kč ročně (neplátce DPH)“, když je
  známý neplátce nebo identifikovaná osoba, jinak „nezjištěno“ (`obratArchitekta`
  v `src/ui.tsx`). ⚠ NAHRAZUJE řádky „IČO osobně“, „IČO studia“ a poznámku o DPH studia.
  Zdroj telefonu („odkud máme číslo“) appka neukazuje nikde, na kartě ani v detailu, a server ho
  neposílá (migrace 043, Albert 19. 10. 2026; `npm test` blok M hlídá, že se do `src/` nevrátí).
  ⚠ Box „Tip pro hovor“ pod tlačítky výsledku (scénář z oddílu 9.4, dřív `src/tipArchitekt.ts`) je
  pryč (Albert 19. 10. 2026: blok dole ve volání úplně odstranit; u chat žádný nebyl), pod poznámkou
  už nic není; hlídá `npm test` blok T a kontrola 104. NAHRAZUJE „Tip pro hovor stojí až pod tlačítky
  výsledku a poznámkou a dá se sbalit“. Eyebrow nad kartou
  říká segment karty, bez karty zvolený segment.
- **Seznamy** (Kontakty, Moji klienti, Označené, trychtýř a od 069 tabulka zájmu ve Statistikách) mají filtr
  „vše / chaty / architekti", výchozí vše, nepamatuje se. Kontakty a Moji klienti filtrují
  na serveru (`p_segment` jen když není vše, i v počtech stavů a košů), Označené v appce.
  Zprávy filtr nemají, jen odznak architekta u hledaného kontaktu.
- Osobní IČO posílá server v seznamech a v úpravách (příznak, zámek, uložení) jen tomu, kdo
  kontakt smí upravit; IČO ateliéru, které se mu rovná, i s DPH ateliéru taky (migrace 032
  a 036). Detail pak ukáže „skryto“ ([ALBERT 28]). Bez masky seznamu posílají řádek jen karta
  ve volání a „Označit jako mého klienta“ (`oznacit_za_sveho`), adminům i s IČO, volajícím od
  migrace 037 bez IČO architekta; detail proto každý řádek z úpravy pošle dál přes
  `bezCizihoIco` (`src/segment.ts`) a „skryto“ zůstane.
- Volající IČO architekta nevidí ani nehledá nikde (Albert 3. 10. 2026, migrace 037 a 038):
  server mu v Kontaktech ani v Mých klientech nepošle osobní IČO ani IČO ateliéru a hledání
  podle IČO mu nic nenajde, ani v počtu. Appka mu v detailu kontaktu místo řádků s IČO ukáže
  „obrat“ podle DPH jako na kartě a pole hledání IČO nenabízí (`icoVidi` v `src/segment.ts`).
  Admin a super admin beze změny. ⚠ NAHRAZUJE „IČO ateliéru v seznamu zůstává a hledá ho
  každý“ pro volající.
  ⚠ Od migrace 042 (18. 10. 2026) role `caller` není: Volající je role `admin` a IČO vidí
  i hledá jako admin (`icoVidi` = `isAdminRole`), takže maska z 037 a 038 výš na nikoho nedopadá.
- Seznamy (Kontakty, Moji klienti, Označené) zahodí odpověď staršího požadavku: po
  rychlém přepnutí filtru nezůstanou pod „chaty" architekti z pozdní odpovědi.
- Server bez migrace 028 odpoví na `next_contact` s `p_segment` chybou `PGRST202`. Appka
  pak chaty zkusí znovu jen s `p_token` (starý server má jen chaty, volání nestojí);
  architekty nikdy, volající dostane hlášku, že server architekty ještě neumí.
- ⚠ Push appky na `main` až po živé a otestované migraci 028: nová appka volá
  `next_contact(p_token, p_segment)` a `vratit_do_fronty`, které starý server nemá.

## Stránky

| route         | kdo     | co                                                              |
| ------------- | ------- | --------------------------------------------------------------- |
| `#/login`     | všichni | přihlášení                                                       |
| `#/`          | všichni | domů — dlaždice podle role                                       |
| `#/call`      | všichni | fronta hovorů: přepínač chaty / architekti (028), karta kontaktu + výsledky (nedovoláno/odmítnuto/zájem, od 050 i nerelevantní a přeplánovat; `?zavolat=<id>` = karta z kalendáře); kontakt, kterému Volající ještě nevolal, bez stavu, poznámek a příznaku (045, 20. 10. 2026). Poznámka k hovoru je **nepovinná** — zájem jde uložit i bez ní (Albert 2026-09-23; dřív se při prázdné poznámce otevíralo potvrzovací okno navíc); od migrace 051 (Albert 22. 10. 2026) i bez ceny webu a hostingu, povinná je jen známka (⚠ NAHRAZUJE povinné ceny z 1. 9. 2026); od migrace 060 (Albert 1. 11. 2026) u zájmu „Velký zájem (hvězda)“ a u svého klienta přehled klienta (`kontakt_prehled`); od 17. 11. 2026 (úkol 12) karta na obrazovce pro neviditelný časovač práce a u klienta s návrhem Odmítnuto s povinným „Proč návrh odmítl“ |
| `#/kalendar`  | všichni | kalendář hovorů (050): svůj každý, super admin kohokoli nebo všech (⚠ od 17. 11. 2026, úkol 10, výběrem lidí: Já, tým, kdokoli, Všichni); Po termínu, Dnes, Nadcházející, Hotové a zrušené; Zavolat teď, Hotovo, Přesunout, Zrušit; ⚠ od migrace 062 (Albert 2. 11. 2026) Hotovo u klienta mimo frontu, kterému jde zapsat dovolání, otevře okno „Zavolal/a jsem“ (NAHRAZUJE „Hotovo jen s textem“ u takového klienta); ⚠ od 3. 11. 2026 (ověření 062) si napřed přečte označení z přehledu klienta (`kontakt_prehled`), takže označený klient dostane okno s označením a kampaňová chata s označením okno „Zavolal/a jsem“, ne „Hovor je hotový?“ |
| `#/stats`     | všichni | moje statistiky; super admin (i Albert) přes výběr lidí kohokoli (027; ⚠ od 17. 11. 2026, úkol 10, výběr lidí místo dropdownu, víc lidí = kombinované karty z `prehled_lide` a odkaz „Porovnat v Přehledu“) a trychtýř „Klienti podle stavu" (součty celé databáze) s filtrem segmentu (028); ⚠ trychtýř od 19. 10. 2026 a dlaždice „jako #1 prodejce“ od 20. 10. 2026 jen super admin (migrace 045, NAHRAZUJE „(admin)“): Volající vidí jen svoje čísla; od migrace 056 (Albert 27. 10. 2026) super admin i statistiky za jeden den (Celkem / Jeden den, den v Praze); od migrace 069 (Albert 15. 11. 2026) super admin v pohledu Celkem i tabulku „Zájem podle volajících“ (chce web, odpověděl, zájem celkem, čeká na odpověď po volajících, bez volajícího a celkem, s filtrem segmentu) |
| `#/moji`      | všichni | moji klienti (+ historie poznámek v detailu); super admin může vybrat kohokoli (027); filtr segmentu (028); od migrace 056 (Albert 27. 10. 2026) super admin stejné filtry jako Kontakty a řazení podle poslední změny, Volající beze změny; od migrace 057 sloupec posledního hovoru (Volajícímu „Můj poslední hovor“) a super admin řadí i podle něj; ⚠ od migrace 060 (Albert 1. 11. 2026) filtry, hledání na serveru a řazení i Volající nad svými klienty (NAHRAZUJE „Volající beze změny“), sloupec Mlčí, hvězda, „Zavolal/a jsem“ v přehledu detailu; ⚠ od migrace 061 (Albert 2. 11. 2026) řádky o dvou řádcích bez posunu do strany (NAHRAZUJE tabulku posouvanou v rámečku); ⚠ od migrace 062 (Albert 2. 11. 2026) „Zavolal/a jsem“ v 1. řádku i u klienta bez označení (NAHRAZUJE „jen v přehledu detailu u označení“), v detailu i bez označení, menu stavů jen se stavy, které člověk smí nastavit; ⚠ od 17. 11. 2026 (úkol 11) panel filtrů ve třech řadách s čipy a „Zrušit vše“, na telefonu okno „Filtry (n)“; od úkolu 10 (17. 11. 2026) super admin výběr lidí (Já, tým, kdokoli, Všichni) |
| `#/rozvrh`    | všichni | Rozvrh (042): týden po až ne, hodiny na den a cíl (hovorů za hodinu posílá server), plnění z hovorů, hláška pozadu / v plánu / napřed, poznámky ke dnům; Volající si ho nastaví jednou, super admin vidí přehled všech, mění a odemyká; od 17. 11. 2026 (úkol 10) super admin zúží přehled výběrem lidí, úprava je dál pro jednoho člověka |
| `#/admin`     | všichni | Kontakty: celá databáze s filtry (i segment, 028) a fulltextem (i studio, město, IČO; IČO jen admin a super admin, 038); upravovat smí admin a super admin; počty u stavů a košů a celkový počet jen super admin (045, Volající stránkuje bez počtu); Volající stav, známku, kdo volal, čekání a poznámky jen u svých klientů, filtr stavu a hledání v poznámce jen nad nimi (045, 20. 10. 2026); od migrace 056 řazení podle poslední změny (Volajícímu jen mezi jeho klienty, cizí za nimi podle čísla); od migrace 057 Změněno i se změnami od automatizace, sloupec a řazení podle posledního hovoru (Volajícímu jen jeho hovory); od migrace 060 (Albert 1. 11. 2026) spojitelné filtry (víc stavů a známek, hvězda, označení, mlčení v pracovních dnech), sloupec Mlčí a hvězda u svých klientů (Volajícímu jen nad jeho klienty); ⚠ od migrace 061 (Albert 2. 11. 2026) řádky o dvou řádcích bez posunu do strany (NAHRAZUJE tabulku posouvanou v rámečku) a Volající nevidí příznak „Údaje z internetu“; ⚠ od migrace 062 (Albert 2. 11. 2026: „you can even add [it] to the contacts section“) „Zavolal/a jsem“ v 1. řádku u vlastních klientů, kterým ho přihlášený smí zapsat; ⚠ od 17. 11. 2026 (úkol 11) panel filtrů ve třech řadách s čipy a „Zrušit vše“, na telefonu okno „Filtry (n)“; od úkolu 10 (17. 11. 2026) super admin výběr lidí (Já, tým, kdokoli, Všichni) |
| `#/oznacene`  | admin   | označení klienti — admin svoji; super admin a Albert všichni (027); filtr segmentu (028); ⚠ od migrace 060 (Albert 1. 11. 2026) „Označené k zavolání“ (`list_oznacene`): klienti, kteří víc než 5 pracovních dní mlčí (Neodpověděl na návrh, na změny), Volajícímu jen jeho, a klienti s příznakem; okno „Zavolal/a jsem“ (`zapis_hovor`, nikdy call_log), „Lhůta na zavolání do …“, stejné filtry jako Kontakty, super admin sloupec Volající, „bez volajícího“ a „Zrušit označení“ (NAHRAZUJE „jen příznaky přes list_flagged“); ⚠ od migrace 061 (Albert 2. 11. 2026) řádky o dvou řádcích bez posunu do strany s akcemi přímo v řádku („Zavolal/a jsem“, „Vyřešeno“ u příznaku, super admin „Zrušit označení“), okno s pěti výsledky (i „Nic z toho výše“) a poznámkou pro automatizaci u každého, příznak „Údaje z internetu“ jen super admin; od auditu soudržnosti (2. 11. 2026) u označeného klienta s příznakem „Chybí e-mail“ hned za skupinou „e-mail se vrátil“; ⚠ od migrace 062 (Albert 2. 11. 2026) okno se šesti výsledky (i „Chce web“, NAHRAZUJE „s pěti výsledky“) a „Zavolal/a jsem“ i u řádku jen s příznakem, když ho přihlášený smí zapsat; od migrace 063 pod lhůtou „Připomínka odeslána <den>“, když po lhůtě odešla připomínka e-mailem; ⚠ od 17. 11. 2026 (úkol 11) panel filtrů ve třech řadách (pilulky „Co je potřeba“ pod řadou filtrů) s čipy a „Zrušit vše“, na telefonu okno „Filtry (n)“; od úkolu 10 (17. 11. 2026) super admin výběr lidí (Já, tým, kdokoli, Všichni) |
| `#/zpravy`    | admin   | vlákna s AI agenty (od migrace 091 super admin s filtry a předvolbou „Pavel: super klienti“, jméno klienta otevře profil) — admin svoje; super admin vlákna všech lidí (cizí jen ke čtení, 027; ⚠ od migrace 077, Albert 20. 11. 2026 večer: do vlákna o kterémkoli klientovi píše Albert, Mikuláš a Pavel, jim jen ke čtení zůstává cizí vlákno bez klienta, ostatním super adminům cizí vlákno dál jen ke čtení; NAHRAZUJE 076 „každý super admin“; ⚠ od migrace 089 píše do vlákna o kterémkoli klientovi každý super admin kromě Kryštofa); Albert i automatizaci; odznak architekta u hledaného kontaktu (028); od 17. 11. 2026 (úkol 10) super admin vlákna vybraných lidí (výběr lidí) |
| `#/prehled`   | super admin | Přehled vedení (úkol 13, Albert 17. 11. 2026, D2): záložky jako podstránky `#/prehled/<záložka>` (Vedení, Lidé a volání, Pipeline, Klienti a sektory, Komunikace a ztráty, Finance, Dodání, Prognóza a data) a `#/prehled/nastaveni/<sekce>`, filtr v adrese (`?od=…&do=…&lide=…|tym=…&seg=…&obor=…&kraj=…&mena=…&zaklad=…&atribuce=…&k=…`), karty s „i“ a řádky s CSV, od úkolu 14a tabulky, porovnání lidí a grafy (trend proti cíli, trychtýř, pásma stáří, sloupce) s „Zobrazit jako tabulku“, od úkolu 14b nastavení `cile`, `naklady`, `vyplaty` s formuláři (D9, D10); od úkolu 14c filtr ukáže obě odmítnutí serveru u pole (začátek po dnešku, „k datu“ před začátkem období) a mock odpovídá databázi 073 a 074 (oddíl „Přehled vedení: souhrn po úkolu 14c“); Volajícího vrátí domů |
| `#/uzivatele` | super admin | super admin: všichni lidé, upravuje sebe a své lidi + nový Volající (027, 042); Albert: role (Volající / Super admin, 042) a nadřízení (⚠ od migrace 024 Volající stránku nemá) |
| `#/automatizace` | Albert | vypínač automatizace a přepínač účtu Claude                    |
| `#/setup`     | všichni | nastavení Supabase URL + anon klíče                              |

## Nasazení na GitHub Pages

Workflow `.github/workflows/deploy.yml` při pushi na `main`:

1. `npm ci && npm run build` (Vite s `base: './'` → relativní cesty),
2. nahraje `dist/` přes `actions/upload-pages-artifact`,
3. nasadí přes `actions/deploy-pages`.

V nastavení repozitáře zapni **Settings → Pages → Source: GitHub Actions**.

### Otevřená appka se aktualizuje sama (Albert 21. 10. 2026)

Appka otevřená v prohlížeči (záložka, okno nainstalované appky, obnovená relace) dřív běžela ve staré verzi,
dokud ji člověk sám nenačetl znovu: 21. 10. ráno tak na jednom počítači pořád ukazovala dole ve volání box
s radami k hovoru, který je z nasazené verze pryč od 19. 10. Od 21. 10. si běžící appka (`src/aktualizace.ts`, spouští ji
`src/main.tsx`) každých 5 minut, při návratu na záložku a při zaměření okna stáhne `index.html` bez cache
a porovná jméno balíčku `assets/index-*.js` s tím, ze kterého běží. Když se liší, stránku znovu načte, ale
nikdy uprostřed psaní: dokud je kurzor v políčku, je vyplněné textové políčko nebo otevřené potvrzovací okno,
ukáže jen lištu „Je tu nová verze appky“ s tlačítkem „Načíst teď“ a zkusí to znovu za 15 s. Přihlášení, stránka
i nastavení zůstanou. Jen v produkčním sestavení. Test `npm test` (`tests/aktualizace.test.mjs`).
Pravidla viditelnosti tím nevznikají ani neslábnou: vynucuje je server, stará kopie appky od něj cizí čísla
nedostane; aktualizace jen zajistí, že zmizí i to, co bylo jen v kódu stránky.

## Každý super admin schvaluje každý e-mail (migrace 097, Albert 30. 11. 2026 noc, balíček N6)

- Tlačítka „Schválit a odeslat“ a „Vrátit s poznámkou“ kreslí karta návrhu podle `smi_rozhodnout` ze serveru jako dosud; od 097 ho
  server dává každému aktivnímu super adminovi (i u architektů a super klientů), appka se nemění. Přepínač Kontrola odpovědí vypne
  jen ten, komu server dá `smi_menit` (schvalovatel, Mikuláš, PavelB, Albert); věta pod ním (`kontrolaPravo`) to říká a dodá, že
  schválit a vrátit smí každý super admin. Mock: `kontrolaSmiRozhodnout` (každý aktivní super admin), `kontrolaSmiVypnout`,
  `kontrolaTrojice` (PavelB jen, když je v DEMO). Testy: `tests/kontrola.test.mjs` k11, `tests/konceptnavrhu.test.mjs` KN27 a KN28
  (obrácené), e2e KN8 (super admin, který kontrolu nezapnul, má Schválit a Vrátit).

## Ke schválení: „Jen moji super klienti a mých volajících“ (migrace 097, Albert 30. 11. 2026 noc, balíček N1)

- Albert: „So Pavel can only view his super client messages to approve, and Mikolas can view only his … there's this strange filter
  called Pavel super clients, but it seems to select all the filters … make sure that all the super admins can select only their super
  clients and the super clients which are under their callers.“
- **Filtr** (první pilulka řady filtrů Ke schválení, `src/zpravyFiltr.ts` `navrhMuj`, `src/components/FiltryZprav.tsx`): super klient
  zůstane, když ho server označí `muj_super_klient` (označil ho přihlášený nebo jeho Volající podle `users.manager_id`, je jeho
  odpovědný super admin nebo schvalovatel; `ke_schvaleni_muj`); návrhy obyčejných klientů zůstávají vidět (od 097 je smí schválit
  každý super admin). **Výchozí zapnutý** pro každého super admina, i Alberta; v adrese je jen vypnutý (`#/ke-schvaleni?moje=0`).
  Všechno ukáže klik na pilulku nebo „Zrušit filtry“ (věta „Zobrazeno X z Y.“ to připomíná). Server bez 097 pole nemá: filtr se
  nekreslí (`mojeDostupne`). ⚠ Od 1. 12. 2026 večer je Albertovi výchozí vypnutý (oddíl „Ke schválení: Albertovi „Jen moji“
  výchozí vypnutý“ níž); NAHRAZUJE „i Alberta“.
- **Pilulka** „ke schválení (N)“ bere `pocet_moje` (tolik karet ukáže stránka s výchozím filtrem), server bez 097 `pocet_ceka`.
  ⚠ Od 1. 12. 2026 večer Albertovi `pocet_ceka` (jeho výchozí stránka ukáže všechno).
- ⚠ NAHRAZUJE předvolbu „Pavel: super klienti“ (091) na Ke schválení i ve Zprávách; Zprávy mají dál Super klienti a Čeká na vstup.
- Mock: `keSchvaleniMuj`, `pocet_moje`, háček `kontrolaObycejny`. Testy: `tests/filtryzprav.test.mjs` FZ2a, FZ2b, FZ7d, FZ8, FZ8b,
  FZ14a, FZ14c, FZ15c, FZ16a, FZ16b; e2e FZ4 a KS2 (místo předvolby), blok MK (Mikuláš, Albert, 1280 a 390 px, snímky do E2E_SNIMKY).
- ⚠ Od migrace 099 (Albert 1. 12. 2026, oddíl „Super klient patří tomu, kdo ho označil“ níž) se filtr jmenuje „Jen moji klienti a mých
  volajících“, super klient je „můj“ jen vlastníkovi (kdo ho označil) a obyčejní klienti se filtrují podle Volajících; NAHRAZUJE
  v tomhle oddílu „návrhy obyčejných klientů zůstávají vidět“ a „odpovědný super admin nebo schvalovatel“.

## Super klient patří tomu, kdo ho označil (migrace 099, Albert 1. 12. 2026)

- Albert: „if Mikuláš marks a client a super client, regardless of under whom was the client before, it should be Mikuláš's
  client. It should still show the original color for that client … But make sure that we can still see who called them in the
  initial call … So Mikuláš can filter out the people he actually called and made super clients, and Pavel can filter out the
  people he called and made super clients.“
- **Vlastník** super klienta je, kdo ho označil (super admin sám, Volající svému super adminovi po `users.manager_id`; ⚠ od večera
  1. 12. 2026 nikdy Albert, oddíl níž); server `super_klient_odpovedny` (099). Schvaluje vlastník, uložení znovu vlastníka nemění.
  ⚠ NAHRAZUJE „odpovědný = nadřízený posledního volajícího“ (086).
- **Filtr Ke schválení** se jmenuje „Jen moji klienti a mých volajících“ (`FILTR_TEXTY.moje`) a bere `muj` u KAŽDÉ položky (`navrhMuj`):
  super klient jen vlastníkovi, obyčejný klient super adminovi svého Volajícího (kdo mu volal), bez volajícího Albertovi. Výchozí
  zapnutý jako od 097 (⚠ od 1. 12. 2026 večer kromě Alberta, oddíl níž), vypnutí (`moje=0`, „Zrušit filtry“) ukáže všechno. Server bez 099 pole `muj` nemá: filtr pak po staru (097,
  obyčejní klienti vidět všem). Pilulka bere `pocet_moje` (od 099 návrhy s `muj`). ⚠ NAHRAZUJE „návrhy obyčejných klientů zůstávají
  vidět“ a název „Jen moji super klienti a mých volajících“ (097).
- **Řádek vlastníka** „Super klient: <vlastník> (označil/a …) · Volal(a): <kdo volal první>“ (`vlastnikRadek`, `detailVlastnik` v
  `src/superKlient.ts`): na kartě Ke schválení (`data-super-vlastnik`) a u přepínače Web na míru v detailu klienta, v okně po hovoru
  a na kartě hovoru (jen super admin a jen se serverem 099, který posílá `volal_prvni`; Volajícímu hovory kolegů server nedává, 045).
  Barvu klienta (stav, příznak, označení) nic nemění: appka barví klienta jen podle nich, nikde podle volajícího.
- Nemění se: seznamy s výběrem lidí (Kontakty, Moji klienti, Zprávy) dál podle volajících (otázka u Alberta), Přehled vedení (hovory
  volajícím), přístup Volajících.
- Mock: `superVlastnikZ`, `superOdpovedny` podle `oznacil`, `superVolalPrvni`, `keSchvaleniMuj` s obyčejnými klienty, háček
  `superOznacZa`. Testy: `tests/filtryzprav.test.mjs` FZ14c, FZ16b, FZ16c, FZ17a až FZ17f; `tests/superKlient.test.mjs` s5a až s5d;
  e2e blok MK (099) a SO (Mikuláš, Albert, Petra, 1280 a 390 px, snímky do E2E_SNIMKY).

## Filtry podle vlastníka super klienta (migrace 099 večer, Albert 1. 12. 2026)

- Albert (~17:40): „No super clients are under me. All super clients are either under Pavel or under Mikuláš. Even if I mark someone,
  you should just ask me under whom he is because he's not going to be under me“ a „make sure that each Pavel and Mikuláš can filter
  out only their super clients, but also Pavel should be able to filter out Mikuláš's super clients and vice versa.“
- **Bez vlastníka:** super klient, kterého označil Albert nebo jeho Volající, nemá vlastníka (server `vlastnik` NULL, dokud živá session
  nezapíše Albertovu odpověď); schvaluje Albert (`odpovedny`, „schvaluje …“) a ve „Jen moji“ je Albertův. Řádek na kartě a u přepínače
  „Super klient: bez vlastníka (označil/a …) · Volal(a): …“ (`BEZ_VLASTNIKA`; bez klíče `vlastnik`, server bez 099, řádek není).
  ⚠ NAHRAZUJE „jinak Albert“ (vlastník Albert) z dopoledního znění 099.
- **Filtry Ke schválení** hned za „Jen moji klienti a mých volajících“: „Super klienti: <vlastník>“ pro každého vlastníka, kterého karty
  mají (`vlastniciNavrhu`; každý super admin smí kteréhokoli, Pavel Mikulášovy a naopak) a „Bez vlastníka“, je-li takový super klient.
  Výběr vlastníka vypne „Jen moji“ (jinak by Pavel u Mikulášových neviděl nic), zapnutí „Jen moji“ výběr zruší; adresa `sv=<jméno>`
  (`sv=-` bez vlastníka) i s `moje=0`. Počty u vlastníků: jeho super klienti s ostatními filtry (bez „Jen moji“). Server bez klíče
  `vlastnik` filtry nemá.
- Mock: `superVlastnikZ` bez Alberta (null), `superVlastnik`, `superOdpovedny` se zálohou Albert, `vlastnik` v Ke schválení i detailu,
  háček `superAdminNavic` vrací i `id`. Testy: `tests/filtryzprav.test.mjs` FZ16c, FZ17b, FZ18a až FZ18g, FZ15c; `tests/superKlient.test.mjs`
  s5c; e2e blok SV (Mikuláš, Pavel 095, 1280 a 390 px, snímky do E2E_SNIMKY). Nasadit až po ostrém běhu večerní 099.

## Ke schválení: Albertovi „Jen moji“ výchozí vypnutý (Albert 1. 12. 2026 večer)

- Albert (~20:45, předal koordinátor S52, otázka 1): „Yes, by default for me the filter should be off. I should see all the super
  clients by default.“
- **Výchozí stav** filtru „Jen moji klienti a mých volajících“ je podle přihlášeného (`mojeVychoziPro` v `src/zpravyFiltr.ts`):
  Albertovi (`users.id` 1, `OWNER_USER_ID`) **vypnutý**, každému jinému super adminovi (Mikuláš, PavelB) dál zapnutý. Adresa nese
  jen odchylku od výchozího stavu přihlášeného: Albertův zapnutý filtr `#/ke-schvaleni?moje=1`, vypnutý filtr ostatních `moje=0`
  (obě hodnoty platí pro každého stejně, bez hodnoty platí výchozí stav). Albert si filtr zapne klikem na pilulku; „Zrušit filtry“
  vypne všechno jako dosud; výběr vlastníka (`sv=`) „Jen moji“ vypne jako dosud.
- **Pilulka** „ke schválení (N)“ počítá jako výchozí stránka přihlášeného (`pocetCeka(k, mojeVychozi)` v `src/superKlient.ts`):
  Albertovi všechny čekající návrhy (`pocet_ceka`), ostatním super adminům „Jen moji“ (`pocet_moje`). Server ani mock se nemění.
- ⚠ NAHRAZUJE v oddílech 097 a 099 výš „výchozí zapnutý pro každého super admina, i Alberta“ a u Alberta „pilulka bere pocet_moje“.
- Testy: `tests/filtryzprav.test.mjs` FZ2c, FZ2d, FZ8c, FZ14d, FZ15h, FZ17g; e2e KS2, blok MK (MK7 až MK9) a SO (SO5, SO6), snímky
  `ke-schvaleni-albert-vychozi-1280`, `ke-schvaleni-albert-jen-moji-1280` a `super-oznacil-albert-vychozi-1280` do E2E_SNIMKY.

## Ke schválení: napřed jen super klienti, filtr „Běžní klienti“ (migrace 103, Albert 1. 12. 2026 ~23:45)

Albert (živá session S53): „All the architects should get the approval, but make sure that by default they are filtered out, and only
if you turn on like the normal client filter, you should be able to see the normal clients. And if no one approves like normal client
architect email for three days, then the live session should ask me about it.“ ⚠ NAHRAZUJE „Ke schválení ukazuje napřed všechny
návrhy“ (097, 099) a „pilulka počítá i běžné klienty“ (oddíl výš).

- **Výchozí stránka** (každý super admin, Albert i ostatní): jen e-maily super klientů (Web na míru), filtr `jenSuper` v
  `src/zpravyFiltr.ts` (super klient = položka se `super_klient` ze serveru, umí ho každý server od 086). „Jen moji“ dál podle
  přihlášeného (Albertovi vypnutý, ostatním zapnutý).
- **Pilulka „Běžní klienti“** hned za „Super klienti“ (výchozí nestisknutá, s počtem): ukáže i e-maily běžných klientů (architekti pod
  brzdou kontrola-vzdy, ručně zaškrtnutá kontrola odpovědí). Adresa ji nese jen stisknutou: `bezni=1`. Kombinuje se se vším ostatním
  beze změny významu („Jen moji“, „Super klienti: <vlastník>“, „Bez vlastníka“, „Super klienti“, „Čeká na vstup“, Nové / Znovu
  poslané, hledání). „Zrušit filtry“ ukáže všechno (i běžné klienty, `bezni=1`).
- **Věta o skrytých** pod řadou filtrů (`data-skryto-bezni`, `skrytoBeznichText`): „Skryt 1 e-mail běžného klienta. Ukáže ho filtr
  „Běžní klienti“.“, „Skryty N e-maily …“ (2 až 4), „Skryto N e-mailů …“ (5 a víc); kolik e-mailů běžných klientů pilulka přidá
  k ostatním zapnutým filtrům. Bez skrytých žádná věta.
- **Pilulka „ke schválení (N)“** v horní liště: jen super klienti jako výchozí stránka (`pocetCeka`: ostatním super adminům
  `pocet_super_moje`, Albertovi `pocet_super_ceka`); bublina (`pilulkaTitulek`, `data-bezni`) řekne, kolik e-mailů běžných klientů
  čeká (`pocet_bezni_moje` / `pocet_bezni_ceka`). Server bez 103 (klíče chybí): pilulka po staru (`pocet_moje` / `pocet_ceka`).
- **DEMO** mock počítá klíče 103 jako server (`keSchvaleniPocty`). Testy: `tests/filtryzprav.test.mjs` (FZ19a až FZ19i, FZ17h;
  FZ17g měří stránku bez 103), e2e blok BK (Albert a Mikuláš, 1280 a 390 px, snímky `ke-schvaleni-bezni-albert-vychozi-1280`,
  `ke-schvaleni-bezni-albert-zapnuto-1280`, `ke-schvaleni-bezni-albert-390` do `E2E_SNIMKY`) a blok MK (obyčejní klienti se
  stisknutým „Běžní klienti“).
- Server: migrace 103 v repozitáři webdomov (`db/migration_103_ke_schvaleni_bezni.sql`); e-mail běžného klienta bez rozhodnutí přes
  72 h řekne Albertovi živá session (`ke_schvaleni_bezni_ceka`), appka na tom nic nemění.

## Ke schválení: schvalování týmu, napřed všichni klienti mého týmu (migrace 104, Albert 4. 12. 2026 ~22:25)

Albert (živá session S54): „Miklas had a request that all of his clients' emails, all emails we are sending to his clients, need to
be approved by him. So in the for approval section, he should essentially have all the clients, and he should be approving all the
emails which go to all of his clients or the clients of the people which are under him, so please set that up.“ ⚠ NAHRAZUJE pro super
admina se zapnutým schvalováním týmu „výchozí stránka jen super klienti“ a „pilulka jen super klienti“ (oddíl 103 výš); Albertovi,
PavelB a každému super adminovi bez přepínače beze změny.

- **Server** (migrace 104 v repozitáři webdomov, `db/migration_104_schvalovani_tymu.sql`): přepínač `kontrola_tym` na super admina
  (zapnutý jen Mikulášovi), brána odeslání každému klientovi jeho týmu (jeho super klienti a klienti jeho Volajících, stejná množina
  jako „Jen moji“, `ke_schvaleni_muj`) zapne kontrolu odpovědí s ním jako schvalovatelem, takže každý e-mail čeká v Ke schválení.
  `ke_schvaleni_seznam` a `ke_schvaleni_pocet` posílají navíc `schvaluje_tym` (přihlášený má přepínač zapnutý); ostatní klíče beze
  změny.
- **Výchozí stránka** se `schvaluje_tym`: pilulka „Běžní klienti“ výchozí STISKNUTÁ (`bezniVychoziPro`, `bezniPodleTymu` nad
  `filtrZAdresy`), „Jen moji“ dál podle přihlášeného (Mikulášovi zapnutý): napřed jeho super klienti i běžní klienti jeho Volajících.
  Úvodní věta stránky (`data-schvaluje-tym`) to řekne. Vypnutá pilulka = jen super klienti, adresa ji nese jako `bezni=0`
  (`bezniTymDoAdresy` nad `filtrDoAdresy`); `bezni=1` platí pro každého stejně; „Zrušit filtry“ ukáže všechno (`moje=0`).
- **Pilulka „ke schválení (N)“** se `schvaluje_tym` počítá super i běžné klienty jako jeho výchozí stránka (`pocetCeka`: `pocet_moje`,
  bez výchozího „Jen moji“ `pocet_ceka`); bublina jen „Čeká ke schválení: N“ (`pocetBezni` null, nic není skryté).
- **Server bez 104** (klíč `schvaluje_tym` chybí) = jako vypnutý přepínač: appka po staru (103).
- **DEMO** mock: přepínač zapnutý Mikulášovi (`kontrolaTymZapnuto`, jako server), háček `__volackaDemoTest.schvalujeTym(userId,
  zapnuto)`. Testy: `tests/filtryzprav.test.mjs` FZ20a až FZ20h (FZ17h měří Mikuláše bez přepínače), e2e blok MT (Mikuláš se
  zapnutým přepínačem a Albert ve stejném mocku; snímky `ke-schvaleni-tym-mikulas-1280` a `ke-schvaleni-tym-mikulas-390`); bloky MK
  a BK Mikulášovi přepínač vypnou (super admin bez přepínače, jako PavelB).

## Ke schválení: filtr „Typ e-mailu“ a „Schválit vše“ jen pro to, co filtr ukazuje (migrace 105, Albert 5. 12. 2026 ~00:20)

Albert (živá session S54): „make sure that in the approve section, Mikuláš can still filter out the super clients, and also he should be
able to filter out people by the type of the email, and make sure that this is also available for everyone … he should be able to
filter out, for example, the first preview emails or the emails of all the possible stages the email are for … all of us should have the
option, approve all, but make sure that the approve all only means that it approves all the emails which are waiting for approval in
that specific filter … it approves all the emails he is seeing with that filter.“ Pro každého super admina; pilulky „Super klienti“,
„Běžní klienti“, „Jen moji“ a vlastníci fungují dál beze změny.

- **Server** (migrace 105 v repozitáři webdomov, `db/migration_105_typ_navrhu_schvalit_vse.sql`): sloupec `navrhy_ke_kontrole.typ`
  určí spoušť při uložení návrhu (`kontrola_navrh_typ_urci`: typ a payload jobu, druh a předmět; worker nic nového nedělá), dosavadní
  návrhy dostaly typ při migraci. `kontrola_navrh_ven` posílá navíc `typ` a `typ_text`. RPC `kontrola_navrh_schvalit_vse(p_token,
  p_navrh_ids)` schválí jen poslaná id (nejvýš 200, každé přes `kontrola_navrh_schvalit`, tedy stejná práva, kdo a kdy, událost
  `kontrola_navrh_schvalen`, navíc `kontrola_navrh_hromadne`); co neprojde (už schválený, klient mezitím napsal, neexistuje),
  přeskočí s důvodem.
- **Typy** (`TYPY_NAVRHU` v `src/zpravyFiltr.ts`, stejné klíče a názvy jako server `kontrola_navrh_typ_text`, v pořadí fází): První
  návrh webu (`prvni_navrh`), Web na míru (SK1) (`web_na_miru`), Jiný vzhled (`jiny_vzhled`), Připomínka (`pripominka`), Po odmítnutí
  (`po_odmitnuti`), Odpověď klientovi (`odpoved`), Na pokyn týmu (`pokyn`), Faktura a platba (`faktura`), Ostatní (`ostatni`).
  Neznámý typ z novějšího serveru dostane název ze serveru (`typPopis`).
- **Řada „Typ e-mailu“** (`data-typy-navrhu`) pod řadou filtrů: pilulka pro každý typ, který na stránce je, s počtem karet s ostatními
  zapnutými filtry; jeden typ naráz, znovu klik ho vypne, adresa `typ=<klíč>` (`typPodleAdresy` nad `filtrZAdresy`, zápis
  `filtrDoAdresy`); kombinuje se se vším (A). „Zrušit filtry“ typ vypne. Zprávy řadu nemají.
- **„Schválit vše (N)“** (`data-schvalit-vse`) nad kartami: N = zobrazené karty, které čekají, přihlášený o nich smí rozhodnout
  a klient mezitím nenapsal (`kSchvaleniVse`). Klik otevře potvrzení „Schválit N zobrazených e-mailů?“ (`schvalitVseOtazka`, 1 / 2 až 4
  / 5 a víc), teprve potom appka pošle serveru jen ta id; skryté karty a návrhy, které přišly po načtení stránky, se neschválí. Výsledek
  (`data-schvalit-vse-vysledek`): „Schváleny 2 e-maily, odejdou při nejbližším běhu automatizace.“ a seznam přeskočených s důvodem;
  stránka se pak načte znovu. Přes 200 karet je tlačítko vypnuté (server víc nebere).
- **Server bez 105** (karty bez `typ`): řada ani tlačítko nejsou (`typyNavrhu().dostupne`), appka funguje jako dřív. Appka nasazená
  dřív než migrace dostane na RPC větu `BEZ_105_SCHVALIT_VSE`.
- **DEMO** mock jako server: `typ` a `typ_text` u každého návrhu (háčky `kontrolaNavrh(kid, předmět, text, typ)` a
  `kontrolaObycejny(kid, typ, předmět)` dají typ jako job, bez něj `demoTypNavrhu`), `navrhySchvalitVse` jednotlivým schválením
  (`schvalNavrhMock`). Testy: `tests/filtryzprav.test.mjs` FZ21a až FZ21p, e2e blok TV (dva zobrazené první návrhy se schválí,
  odpověď, připomínka a první návrh, který přišel po načtení, čekají; „Zpět“ nic; 1280 a 390 px, snímky `ke-schvaleni-typy-1280`,
  `ke-schvaleni-schvalit-vse-potvrzeni-1280`, `ke-schvaleni-schvalit-vse-vysledek-1280` a `ke-schvaleni-typy-390` do `E2E_SNIMKY`).

## Značka předaného klienta „původně X“ (migrace 106, Albert 5. 12. 2026)

Albert (živá session S54): „if anyone expires … Make sure that all of their clients essentially stay marked as they belong to the people
whom expire, but the clients should then go essentially under the person who was above the person who expired … But make sure that
there's still like the old mark of whose client it initially was.“

- **Server** (migrace 106 v repozitáři webdomov, `db/migration_106_predani_klientu.sql`): když Volající přijde o přístup (pozastavení
  pro neaktivitu z migrace 098; ruční vypnutí účtu jen se zapnutým přepínačem `rucni_vypnuti`), DB jeho klienty (`kontakty.last_caller`),
  čekající naplánované hovory a otevřená označení hned dá super adminovi nad ním (`users.manager_id`, jinak Albertovi) a do kontaktu
  zapíše `puvodni_volajici` (čí byl) a `predano_at` (kdy). Maska řádku `app_kontakt_ven` oba klíče pošle jen tomu, kdo to jméno vidí
  (Albert, super admin, ten Volající sám); u cizího kontaktu Volajícího (allowlist 045) ani u kontaktu s cizím jménem ve značce nejsou.
  Server bez 106 je neposílá. Super admin nevyprší (098 pozastavuje jen Volající).
- **Appka** (`src/components/PredaniZnacka.tsx`): odznak „původně X“ s nápovědou (čí klient byl a kdy ho převzal super admin);
  v detailu klienta za „naposledy volal/a“ věta „původně X, předáno D“ (`predaniText`), v seznamu Kontakty ve sloupci Volal/a za
  jménem super admina, v Moji klienti u jména klienta. Na úzkém displeji zůstane odznak na jednom řádku a zalomí se jméno klienta.
- **Typ**: `Kontakt.puvodni_volajici` a `Kontakt.predano_at` (volitelné: chybí = nevidí nebo starý server, null = nepředaný).
- **DEMO**: klient 98 (Chata Bez Zájmu) je předaný od Honzy (Volající pod Mikulášem) Mikulášovi; mock maskuje značku jako server.
  Test `tests/predani.test.mjs` (odznak a věta, mock po rolích, zapojení na třech místech, styly).
- Beze změny: filtr Volající v Kontaktech a statistiky jdou dál podle `last_caller` (předaný klient tedy pod super adminem); vybraný
  Volající v Moji klienti ukáže i klienty, kterým volal (call_log), se značkou.

## Weby na míru pro klienty A a s hvězdou (migrace 119, Albert 24. a 25. 12. 2026)

- Albert: „build them two if they are just the grade A“, „the star should mean all four options“, „they should be able to select
  which“; A je jen pro „the best of the best“ a cenu webů na míru určují lidé („always ask us first“).
- **Formulář „Mají zájem“** (`src/pages/CallPage.tsx`, `src/components/NavrhyNaMiru.tsx`): u známky A blok „Weby na míru“ se čtyřmi typy
  (název, věta, odkaz Ukázka), nejvýš dva, výchozí „Vyberte za mě“; s hvězdou všechny čtyři jako rozhodnuté. „Web na míru“
  a „Jednoduchá šablona“ u nich nejsou a neposílají se. B a C beze změny. Typy, věty a ukázky posílá server (`weby_na_miru_typy`).
- **Po uloženém hovoru** `nastav_typy_webu`; objednávku zakládá server spolu se zájmem nebo hvězdou. Chyba hovor nevrací: volající
  dostane větu nad další kartou a typy nastaví v detailu. Věta přijde i tehdy, když server objednal něco jiného, než formulář ukázal.
- **Okno „Zavolal/a jsem“** (`VetaPodHvezdou`, pravidlo `hvezdaObjedna`): když právě dávaná hvězda čtyři weby objedná nebo dva na čtyři
  zvýší, je hned pod ní stejná věta jako ve formuláři. Okno zájem nezapisuje, proto rozhoduje uložený stav, čekající objednávka
  a jestli zájem není starší než pravidlo (`PRAVIDLO_OD`, stejné jako `plati_od` v migraci 119; pošle-li ho server, platí jeho).
- **Detail klienta:** řádek se stavem objednávky a typy (`weby_na_miru_stav`); než stavba začne, jdou typy změnit. **Ke schválení:** věta,
  že klient má známku A nebo hvězdu, takže každý e-mail potřebuje schválení (migrace 118).
- **Přepínač je na serveru.** Vypnutý, nebo server bez migrace 119 = appka jako dřív, i s dosavadním popiskem známek. Stejně tak
  karta, u které objednávka nevznikne (klient už má první návrh nebo náhled ze šablony, nebo ho člověk označil Web na míru).
- **Ceny na přepínači nezávisí:** u známky A, hvězdy (i od automatizace) a Webu na míru formulář cenu nenapovídá a řekne, že se
  automatizace zeptá Alberta, Mikuláše nebo Pavla. NAHRAZUJE u těchto klientů „např. 4900“ a „Běžně u oborů: web …“.
- **Demo:** přepínač je vypnutý; `localStorage.volacka_demo_weby_na_miru = 'zapnuto'` ho zapne i s Honzovými klienty 121 (A, čeká na
  stavbu), 122 (hvězda, schválené návrhy), 123 (starší klient A bez objednávky) a 124 (B s novým zájmem). Test `tests/navrhyNaMiru.test.mjs`, e2e blok WM.
- **Pořadí nasazení:** na migraci 119 nezávisí (bez ní appka nic nového neukáže), pravidlo o cenách platí hned.

## Důležitá zpráva po otevření appky (migrace 121, Albert 25. 12. 2026)

- Albert: „when the caller from from now on loads the website for the first time, it will give them this message, and they need to like
  hit OK that they read it, and then the message disappears.“
- **Okno** (`src/components/DulezitaZprava.tsx`, styly v `src/shell.css`): nahoře na stránce, nadpis, text a jediné tlačítko „OK, přečteno“.
  Je to nativní `<dialog>` v horní vrstvě, takže stránka pod ním nereaguje; Escape ani klepnutí mimo ho nezavřou a pozadí není ztmavené ani
  rozmazané. Text ze serveru se nikdy nevykresluje jako HTML, konec řádku je nový odstavec, dlouhý text se posouvá uvnitř.
- **Kdy se ukáže** (`src/dulezitaZprava.ts`): po načtení stránky a po přihlášení, na stránce, která se načte první; při návratu na Domů (i do
  appky, která tam zůstala otevřená) se ptá nejvýš jednou za 10 minut. Přes otevřený formulář hovoru, okno nebo rozepsané pole nikdy,
  počká na Domů. Víc zpráv jde po sobě od nejstarší.
- **OK** platí na všech zařízeních (`dulezita_zprava_precteno`, zápis doběhne, i když se stránka hned zavře). Když se nezapíše, zpráva se
  v téhle otevřené appce nevrátí a potvrzení se pošle znovu při dalším dotazu. Prvních 0,6 s po objevení se OK nebere (stisk, který patřil
  něčemu pod oknem).
- **Bez serveru:** nemá-li migraci 121, neodpoví-li do 3 s nebo vrátí chybu, appka jede, jako by žádná zpráva nebyla.
- **Zveřejňuje jen živá session na Albertovo slovo** (`dulezita_zprava_zverejni` v lib.sh repa webdomov), v appce na to nic není.
- **Demo:** žádná zpráva; `localStorage.volacka_demo_dulezita_zprava = '1'` ukáže zprávu o novém formuláři, `'2'` po ní ještě druhou jen pro
  Volající. Test `tests/dulezitaZprava.test.mjs`, e2e blok DZ.
- **Pořadí nasazení:** na migraci 121 nezávisí.

## Přehled vedení: kanály odpovědí, odmítnutí a přijetí po návrhu (migrace 096, Albert 30. 11. 2026, otázka 10)

- Albert: odmítnutí při dovolání se počítá jako odpověď, a „make sure that these replies are like counted differently, so we have the
  exact number of how many people answered with email and how many people we had to call, and how many people refused us via email
  and how many people refused us via call. And how many people approved us via email, and how many people approved us via call?“
- **Kde:** záložka Komunikace a ztráty, pod grafem „Co se stalo po návrhu“ tabulka „Odpovědi po návrhu: e-mailem, nebo telefonem“
  (`src/pages/prehled/KanalyPoNavrhu.tsx`): sloupce Odpověděli, Odmítli, Přijali; řádky E-mailem, Telefonem, Kanál nezjištěn (u odpovědi
  pomlčka, odpověď má kanál vždy; ⚠ od migrace 102 pomlčka i u Odmítli) a v patičce Celkem (čtyři sloupce se vejdou i na telefon 390 px); každé číslo otevře řádky (proklik
  `po_navrhu` s krokem `odpovedel`, `odmitl` nebo `prijal` a `kanal`); pod tabulkou pravidla ze serveru. Stejná kohorta a filtry jako graf (první návrh v období, lidé podle atribuce, segment,
  obor, kraj). Data z `prehled_trychtyr` (`po_navrhu.kanaly`, jen super admin); server bez 096 je nepošle a tabulka není.
- **Pravidla (server, `app_prehled_po_navrhu`):** Odpověděli = kanál PRVNÍ odpovědi (e-mail od klienta, nebo hovor, při kterém to
  klient zvedl: „Chce web“, „Nechce web“, „Nechce, abychom ho kontaktovali“ a ⚠ od 1. 12. 2026 večer i „Mluvili jsme“ a „Nic z toho
  výše“, Albert: „if the person who was calling the client uses any of these two options … that means that the client picked up“;
  „Nedovolal/a jsem se“ odpověď není; NAHRAZUJE „Mluvili jsme a Nic z toho výše odpověď nejsou“); Odmítli = telefonem, když
  to řekl volajícímu (má přednost), e-mailem, když jinak napsal dřív, než se odmítnutí zapsalo, jinak ⚠ od migrace 102 telefonem
  (dřív nezjištěno; oddíl níž); Přijali = telefonem,
  když řekl „Chce web“ dřív, než web schválil, e-mailem, když web schválil (prodej) a předtím napsal, jinak nezjištěno. Každý klient
  je v řádku jednou, ve víc řádcích být může.
- **Mock:** `kanalyKlienta`, `casyPoNavrhu` (odpověď telefonem z `DOVOLANI_ODPOVED`: chce_web, nechce, nekontaktovat, od 1. 12. 2026
  večer i mluvili a jine), `kanalyPoNavrhu` a výsledky dovolání `dovolaniVysledky` (zapisHovor je zapisuje jako
  server události `dovolani`; dvě ukázky dema: „Chce web“ u architekta 303 a „Nechce web“ u klienta 4); krok Odpověděl od 096 jako
  server (s odmítnutím při dovolání a pokrytím Gmailu). Test `tests/prehledkanaly.test.mjs`, e2e blok PK (1280 a 390 px, snímky do
  E2E_SNIMKY).
- **Pevné hodiny testů** (`tests/hodiny.mjs`): testy Přehledu (`prehled`, `prehledzalozky`, `prehlednastaveni`, `prehledparita`,
  `lide`, `prehledkanaly`) a e2e (i appka v prohlížeči) běží v čase `TEST_NOW` (výchozí středa 18. 11. 2026 10:00), takže prvního
  v měsíci, o přechodu času ani o svátku nepadají (do 1. 12. 2026 padaly Q2a, Z5e, P7f a 4 až 11 kroků e2e v blocích PV a PZ).
  `TEST_NOW=<ISO>` vybere jiný okamžik, `TEST_NOW=skutecny` hodiny nepřepíše.

### ⚠ Od migrace 102 (Albert 1. 12. 2026 ~22:10): odmítnutí s neznámým kanálem je odmítnutí telefonem

- Albert na otázku „odmítnutí s neznámým kanálem: zvláštní řádek, nebo telefon?“ (předal koordinátor S52): počítají se jako odmítnutí
  telefonem. Každé odmítnutí, které není odmítnutí e-mailem, je proto telefonem (server `db/migration_102_odmitnuti_telefon.sql`
  v repu webdomov: `app_prehled_po_navrhu`, `app_prehled_trychtyr`, `app_prehled_vyber`). NAHRAZUJE „jinak nezjištěno“ u Odmítli
  a buňku Odmítli, kanál nezjištěn (096).
- **Tabulka:** řádek Kanál nezjištěn zůstává kvůli Přijali; u Odmítli je v něm pomlčka s vysvětlením „Odmítnutí bez e-mailu se počítá
  jako telefonem“ (server buňku nepošle). Pravidlo Odmítli pod tabulkou je nová věta serveru doslova (`RADKY_KANALU`, kontrola 332).
  Odpověděli a Přijali beze změny.
- **Mock:** `kanalyKlienta` (odmítnutí bez e-mailu napsaného do zápisu = telefon), buňky `kanalyPoNavrhu` (Kanál nezjištěn jen
  Přijali), výběr kanálu (`nezjisteno` jen s krokem `prijal`, jinak „Neplatný filtr: vyber.kanal“ jako server). Test
  `tests/prehledkanaly.test.mjs` (KOP a nový KOR telefonem, K1c, K2a, K3b, K6h), e2e PK2 (pomlčka u Odmítli).
- **Pořadí nasazení:** jedno na druhém nezávisí. Appka před 102 ukáže číslo Odmítli, kanál nezjištěn ze serveru 096; stará appka nad
  102 ukáže pomlčku s vysvětlením „Odpověď má kanál vždy“ (jen titulek, nic se nerozbije).
