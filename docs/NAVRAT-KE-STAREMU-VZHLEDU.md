# Návrat ke starému vzhledu Call me maybe

Redesign (Codex, větev `preview/glass`, schválený commit 488c2b2) jde do produkce 10. 12. 2026 na Albertův pokyn
(„on the same link … I would like to have this new design … create a proper backup“). Tenhle soubor říká, jak se vrátit
ke starému vzhledu, kdyby se ukázal problém.

## Co je zálohované (trvale na GitHubu, TastyBeBe/call-me-maybe)

| Co | Kde | Ukazuje na |
|---|---|---|
| Zdroj starého vzhledu | anotovaný tag `pre-redesign-2026-12-10` a větev `backup/pre-redesign-2026-12-10` | commit `b114d40` (v produkci 7. až 10. 12. 2026) |
| Nasazené soubory starého vzhledu | větev `backup/pre-redesign-2026-12-10-build` | přesně to, co servíroval GitHub Pages; 10. 12. 2026 ověřeno bajt po bajtu proti živé adrese |
| Připravený návrat | větev `rollback/old-design` | nasazený redesign + jeden commit, který vrátí strom na `pre-redesign-2026-12-10` |

Nasazuje GitHub Actions (`.github/workflows/deploy.yml`) při každém pushi na `main`. Prostředí `github-pages` pustí jen
větev `main`, takže se vrací vždy přes `main` (žádný force-push, historie zůstává).

## A. Rychlý návrat (main se od nasazení redesignu nepohnul)

```bash
git -C ~/webdomov/app fetch origin
git -C ~/webdomov/app push origin refs/remotes/origin/rollback/old-design:refs/heads/main
```

Push je fast-forward, takže projde jen tehdy, když na `main` mezitím nic nepřibylo (jinak ho Git odmítne a platí B).
Actions pak starý vzhled sestaví a nasadí za 1 až 2 minuty.

## B. Návrat, když na main mezitím něco přibylo

V dočasné kopii, aby se nesahalo do rozdělané práce v `~/webdomov/app`:

```bash
git -C ~/webdomov/app fetch origin
git -C ~/webdomov/app worktree add --detach ~/webdomov-wt/cmm-navrat origin/main
git -C ~/webdomov-wt/cmm-navrat read-tree -u --reset pre-redesign-2026-12-10
git -C ~/webdomov-wt/cmm-navrat checkout origin/rollback/old-design -- public/sw.js docs/NAVRAT-KE-STAREMU-VZHLEDU.md
git -C ~/webdomov-wt/cmm-navrat commit -m "Návrat ke starému vzhledu (záloha pre-redesign-2026-12-10)"
git -C ~/webdomov-wt/cmm-navrat push origin HEAD:main
git -C ~/webdomov/app worktree remove ~/webdomov-wt/cmm-navrat
```

Pozor: tím se vrátí i všechno, co na `main` přibylo po redesignu. Co z toho má zůstat, se musí přenést do starého kódu ručně.

## C. Nouzově: znovu spustit poslední nasazení starého vzhledu

```bash
gh run rerun 47901068908 -R TastyBeBe/call-me-maybe
```

Sestaví a nasadí přesně `b114d40`. GitHub dovolí opakovat běh jen 30 dní, tedy do 6. 1. 2027. Kód na `main` tím zůstává
redesignový a další push na `main` by ho znovu nasadil, takže hned potom udělej A nebo B. (Neověřeno naostro, protože by to
nasadilo starý vzhled.)

## Ověření po návratu

```bash
curl -s https://tastybebe.github.io/call-me-maybe/ | grep -o 'assets/index-[A-Za-z0-9_-]*\.\(js\|css\)'
```

Starý vzhled = `assets/index-DrhiZRyB.js` a `assets/index-zHbH7Ksl.css` (stránka se může z mezipaměti GitHub Pages
obnovit až za 10 minut).

## Co se stane na telefonech a v nainstalované appce

- Nainstalovaná appka (ikona na ploše) má v obou verzích stejnou adresu i id (`/call-me-maybe/`), takže po návratu
  otevře starý vzhled. Ikona na Androidu se časem vrátí na starou, na iPhonu zůstane nová, dokud ji uživatel nepřidá znovu.
- Service worker redesignu nic neukládá do mezipaměti: stránku vždy bere ze sítě a bez připojení jen ukáže hlášku
  „Chybí připojení“. Starý vzhled se proto načte hned při dalším otevření appky.
- Návrat (A i B) nasadí `public/sw.js`, který worker redesignu při další návštěvě sám odregistruje. Nic nemaže a otevřená
  okna znovu nenačítá, aby nikomu nezmizela rozdělaná práce. Mezipaměti nemaže schválně: na adrese tastybebe.github.io
  jsou i jiné weby a hry a mezipaměť mají společnou.
- Přihlášení a nastavení jsou v localStorage pod stejnými klíči, návrat je nesmaže. Starý vzhled ale hraje hudbu, dokud
  ji uživatel nevypne (`volacka_music_enabled` jiné než '0'), kdežto redesign ji pouští jen po zapnutí.
