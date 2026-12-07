/**
 * Kontrola odpovědí (migrace 083, Albert 26. 11. 2026): „make sure that there is an option on all the clients for super
 * admins, that they can pause replies … It creates the reply, but it doesn't send it, and instead it waits for the super
 * admin to review the email.“ Čisté pomocníky pro přepínač v detailu klienta a karty návrhů ve vláknech (testy
 * tests/kontrola.test.mjs). Co kdo smí, rozhoduje server (kontrola_odpovedi_detail: smi_menit, smi_rozhodnout).
 */
import type { ChatMessage, KontrolaOdpovedi, NavrhKeKontrole, NavrhStav } from './api/types';
import { konceptOdkaz } from './gmail';

/** Třída odznaku stavu návrhu (badge v styles.css). */
export const NAVRH_ODZNAK: Record<NavrhStav, string> = {
  ceka: 'yellow',
  schvaleno: 'navrh-ok',
  odesila: 'navrh-ok',
  odeslano: 'navrh-ok',
  vraceno: 'neutral',
  nahrazeno: 'neutral',
  zruseno: 'neutral',
  neodeslano: 'warn',
  chyba: 'warn',
};

/** Pražský čas „26. 11. 2026 9:41“ (jako zprávy automatizace). */
export function casKontroly(iso: string | null | undefined): string {
  if (!iso) return '?';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Tlačítka Schválit a Vrátit: jen kdo smí rozhodnout, jen návrh, který čeká. Zastaralý jde jen vrátit. */
export function navrhTlacitka(n: NavrhKeKontrole): { schvalit: boolean; vratit: boolean } {
  const ceka = n.smi_rozhodnout && n.stav === 'ceka';
  return { schvalit: ceka && !n.zastaraly, vratit: ceka };
}

/** Věta pod kartou: kdo rozhodl, kdy a co se stalo (prázdná, když se ještě nerozhodlo). */
export function navrhVysledek(n: NavrhKeKontrole): string {
  const kdo = n.rozhodl ? `${n.rozhodl} ${casKontroly(n.rozhodnuto_at)}` : '';
  switch (n.stav) {
    case 'ceka':
      // migrace 086, oprava 28. 11. 2026 (nález 3): poznámka u čekajícího návrhu = odkazy v něm záchyt nemohl ověřit (DB);
      // při odeslání je kontrola ověří znovu
      return n.zastaraly
        ? 'Klient mezitím napsal znovu: tenhle návrh už neodpovídá na všechno, agent připraví nový. Schválit ho nejde, jen vrátit s poznámkou.'
        : n.duvod ? `Pozor: ${n.duvod}.` : '';
    case 'schvaleno':
      return n.odeslat_po && new Date(n.odeslat_po).getTime() > Date.now() + 60_000
        ? `Schválil/a ${kdo}. Zatím neodešel: ${n.duvod ?? 'brána tří dnů'}, odejde sám nejdřív ${casKontroly(n.odeslat_po)}.`
        : `Schválil/a ${kdo}. Odejde při nejbližším běhu automatizace (do 15 minut).`;
    case 'odesila':
      return `Schválil/a ${kdo}. Právě se odesílá.`;
    case 'odeslano':
      // migrace 093: koncept poslal člověk sám z Gmailu, nebo odešlo znění upravené v Gmailu
      if (n.odeslano_rucne) {
        const schvalil = n.rozhodl && n.rozhodl !== 'odesláno ručně z Gmailu' ? ` Schválil/a ${kdo}.` : '';
        return `Odesláno ručně z Gmailu ${casKontroly(n.odeslano_at)}.${schvalil}`;
      }
      if (n.upraveno_v_gmailu) return `Schválil/a ${kdo}. Odesláno ${casKontroly(n.odeslano_at)} ve znění upraveném v Gmailu.`;
      return `Schválil/a ${kdo}. Odesláno ${casKontroly(n.odeslano_at)}.`;
    case 'vraceno':
      return `Vrátil/a ${kdo} s poznámkou: „${n.poznamka ?? ''}“. Agent připraví nový návrh.`;
    case 'nahrazeno':
      return n.nahrazen_id ? `Nahrazeno novějším návrhem #${n.nahrazen_id}; tenhle se už neodešle.` : 'Nahrazeno novějším návrhem.';
    case 'zruseno':
      return `Zrušeno: ${n.duvod ?? 'kontrola odpovědí vypnuta'}.`;
    case 'neodeslano':
      return `Neodesláno: ${n.duvod ?? '?'}.`;
    case 'chyba':
      return `Chyba při odesílání: ${n.duvod ?? '?'}.`;
  }
}

/** Koncept návrhu v Gmailu (migrace 093, Albert 30. 11. 2026): tlačítko a věta pod ním (texty z návrhu koordinátora S50). */
export const KONCEPT_TLACITKO = 'Upravit a poslat v Gmailu';
export const KONCEPT_VETA = 'Když ho pošleš z Gmailu, appka ho sama označí jako odeslaný.';

/**
 * Odkaz na koncept u karty návrhu, jen čekající a schválený návrh. Komu odkaz patří, rozhoduje server jedinou podmínkou
 * (migrace 095 kontrola_koncept_smi, Albert 30. 11. 2026 večer: „any of the super admins can just click on the draft“: každý
 * super admin, který kartu vidí); appka ukáže odkaz, kdykoli ho server pošle (koncept_mid). ⚠ NAHRAZUJE „jen kdo o návrhu
 * smí rozhodnout“ (093). Se živým konceptem odkaz a věta KONCEPT_VETA; bez odkazu věta, proč chybí (koncept se zakládá, nebo
 * ho vědomě nejde založit), jen tomu, kdo smí rozhodnout (server bez 095 ostatním odkaz nedává a věta by mátla).
 * Server bez migrace 093 (pole chybí) = null.
 */
export function navrhKoncept(n: NavrhKeKontrole): { odkaz: string | null; veta: string } | null {
  if ((n.stav !== 'ceka' && n.stav !== 'schvaleno') || n.koncept_stav === undefined) return null;
  const odkaz = n.koncept_stav === 'zalozen' ? konceptOdkaz(n.koncept_mid) : null;
  if (odkaz) return { odkaz, veta: KONCEPT_VETA };
  if (!n.smi_rozhodnout) return null;
  if (n.koncept_stav === 'nejde') {
    return { odkaz: null, veta: `Koncept v Gmailu k tomuhle e-mailu není${n.koncept_duvod ? ` (${n.koncept_duvod})` : ''}; schval ho, nebo vrať s poznámkou tady.` };
  }
  return { odkaz: null, veta: 'Koncept v Gmailu se připravuje, odkaz na něj tu bude do 15 minut.' };
}

/** Řádek pod přepínačem v detailu klienta (od migrace 085 i pozastavení z pokynu; nazevStavu převede klíč stavu na název). */
export function kontrolaPopis(k: KontrolaOdpovedi, nazevStavu: (s: string) => string = (s) => s): string {
  if (!k.zapnuto) {
    // ⚠ Migrace 107 (Albert 5. 12. 2026 ~23:25: „if Mikolas unticks it, then it should last until he ticks it again“): odškrtnutí
    // člověkem trvá, automatizace (schvalování týmu, brzda architektů) kontrolu sama znovu nezapne; NAHRAZUJE větu bez toho
    return 'Když je zapnuto, automatizace tomuhle klientovi nic nepošle sama: každý e-mail připraví a pošle sem ke schválení. Vypne se, jen když ji někdo odškrtne, a když ji někdo odškrtne, automatizace ji sama znovu nezapne, dokud ji někdo nezaškrtne.';
  }
  const ceka = k.cekajici === 0 ? 'nic nečeká' : `čeká na schválení: ${k.cekajici}`;
  const zaklad = `Zapnul/a ${k.zapnul ?? '?'} ${casKontroly(k.zapnuto_at)} · ${ceka}. Klientovi nic neodejde bez schválení; sama se nevypne.`;
  if (!k.pozastaveno) return zaklad;
  const pred = k.stav_pred ? `, předtím ${nazevStavu(k.stav_pred)}` : '';
  return `Pozastaveno podle pokynu ${k.zapnul ?? '?'} (${casKontroly(k.pozastaveno_at)})${pred}. ${zaklad}`;
}

/**
 * Kdo smí kontrolu vypnout (od migrace 097: ten, kdo ji zapnul, Mikuláš, PavelB a Albert; zapnout super admin s právem). Schválit
 * a vrátit návrh smí od 097 každý super admin (Albert 30. 11. 2026 noc). ⚠ NAHRAZUJE „Vypnout ji a schvalovat smí jen …“ (085).
 */
export function kontrolaPravo(k: Pick<KontrolaOdpovedi, 'zapnuto' | 'zapnul'>): string {
  if (!k.zapnuto) return 'Zapnout ji smí super admin, který tohoto klienta smí upravovat.';
  const jmena = [...new Set([k.zapnul ?? 'ten, kdo ji zapnul', 'Mikuláš', 'PavelB', 'Albert'])];
  return `Vypnout ji smí jen ${jmena.slice(0, -1).join(', ')} nebo ${jmena[jmena.length - 1]}. Schválit a vrátit návrh smí každý super admin.`;
}

/**
 * Souhrn ke schválení (migrace 107, Albert 5. 12. 2026 ~23:25: „he should get only one reminder for all the emails, but he should be
 * able to like click on it and view all the emails, which. Need him and need his approval … It shouldn't be like thirty messages“):
 * jednou denně zpráva „Kontrola odpovědí“ ve vlákně „Souhrn ke schválení (<jméno>)“, poslední řádky „Otevřít: /ke-schvaleni?schvaluje=N“
 * a věta, že chodí nejvýš jednou denně. Zprávy z řádku „Otevřít: …“ udělají tlačítko SOUHRN_TLACITKO na stránku Ke schválení jen s
 * e-maily toho schvalovatele (schvalujeZAdresy). Jen zpráva agenta a jen přesný tvar řádku; jinak null (bublina beze změny).
 */
export const SOUHRN_TLACITKO = 'Otevřít e-maily ke schválení';
export function souhrnOdkaz(m: Pick<ChatMessage, 'sender_type' | 'body'>): { text: string; odkaz: string } | null {
  if (m.sender_type !== 'agent' || typeof m.body !== 'string') return null;
  const radky = m.body.split('\n');
  const i = radky.findIndex((r) => /^Otevřít: \/ke-schvaleni\?schvaluje=[1-9]\d{0,9}$/.test(r.trim()));
  if (i < 0) return null;
  return { text: radky.filter((_, j) => j !== i).join('\n').trim(), odkaz: radky[i].trim().slice('Otevřít: '.length) };
}

/** Číslo schvalovatele z adresy stránky Ke schválení (?schvaluje=N, migrace 107); jiný tvar = null (stránka jako dřív). */
export function schvalujeZAdresy(p: Pick<URLSearchParams, 'get'>): number | null {
  const v = p.get('schvaluje');
  return v !== null && /^[1-9]\d{0,9}$/.test(v) ? Number(v) : null;
}

/** Věta nad e-maily jednoho schvalovatele (migrace 107): kolik jich schvaluje, kolik déle než 2 dny, kdo je smí schválit. */
export function schvalujeBanner(d: { schvaluje: string | null; pocet: number; pocet_stare: number }): string {
  const kdo = d.schvaluje ?? '?';
  if (!d.pocet) return `E-maily, které schvaluje ${kdo}: teď nic nečeká.`;
  const slovo = d.pocet === 1 ? 'e-mail' : d.pocet >= 2 && d.pocet <= 4 ? 'e-maily' : 'e-mailů';
  const stare = d.pocet_stare > 0 ? (d.pocet_stare === d.pocet && d.pocet > 1 ? ', všechny déle než 2 dny' : d.pocet === 1 ? ', déle než 2 dny' : `, z toho ${d.pocet_stare} déle než 2 dny`) : '';
  return `E-maily, které schvaluje ${kdo}: ${d.pocet} ${slovo}${stare}. Nejstarší napřed; schválit je smí každý super admin.`;
}

/** Karta návrhu místo bubliny zprávy „KE SCHVÁLENÍ…“ (jen super admin, který dostal návrhy ze serveru). */
export function navrhProZpravu(navrhy: NavrhKeKontrole[] | null | undefined, m: Pick<ChatMessage, 'id'>): NavrhKeKontrole | undefined {
  return navrhy?.find((n) => n.zadost_zprava_id === m.id);
}
