// Značka předání klienta (migrace 106, Albert 5. 12. 2026: „Make sure that all of their clients essentially stay marked as
// they belong to the people whom expire … But make sure that there's still like the old mark of whose client it initially
// was“). Klienty Volajícího, který přišel o přístup, dá server hned super adminovi nad ním (kontakty.last_caller); kontakt
// nese puvodni_volajici (čí byl) a predano_at (kdy přešel). Server klíče pošle jen tomu, kdo to jméno vidí (Albert, super
// admin, ten Volající sám; app_kontakt_ven 106), jinak chybí a značka se nevykreslí. Server bez migrace 106 je neposílá.
import type { Kontakt } from '../api/types';
import { formatDate } from '../ui';

type SPredanim = Pick<Kontakt, 'puvodni_volajici' | 'predano_at'>;

/** Věta do detailu klienta: „původně Eda, předáno 5. 12. 2026“; nepředaný klient (nebo klíče chybí) null. */
export function predaniText(k: SPredanim): string | null {
  const kdo = (k.puvodni_volajici ?? '').trim();
  if (!kdo) return null;
  return k.predano_at ? `původně ${kdo}, předáno ${formatDate(k.predano_at)}` : `původně ${kdo}`;
}

/** Nápověda značky: čí klient byl a proč ho teď vede super admin. */
export function predaniNapoveda(k: SPredanim): string | null {
  const kdo = (k.puvodni_volajici ?? '').trim();
  if (!kdo) return null;
  const kdy = k.predano_at ? ` ${formatDate(k.predano_at)}` : '';
  return `Dřív klient Volajícího ${kdo}. Když přišel/a o přístup, převzal ho${kdy} super admin nad ním.`;
}

/** Odznak „původně Eda“ (v řádcích seznamů compact); bez značky nic. */
export default function PredaniZnacka({ kontakt, compact = false }: { kontakt: SPredanim; compact?: boolean }) {
  const kdo = (kontakt.puvodni_volajici ?? '').trim();
  if (!kdo) return null;
  return (
    <span className={`badge neutral predani-znacka${compact ? ' compact' : ''}`} title={predaniNapoveda(kontakt) ?? undefined}>
      původně {kdo}
    </span>
  );
}
