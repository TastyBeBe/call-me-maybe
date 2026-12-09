import { useEffect, useState } from 'react';
import { showcase } from './config';

/** Keep the review copy unmistakable, including in an installed window. */
export function ReviewNotice() {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!showcase) return;
    const intercept = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.origin === location.origin || link.protocol === 'blob:') return;
      event.preventDefault();
      setBlocked(true);
    };
    document.addEventListener('click', intercept, true);
    return () => document.removeEventListener('click', intercept, true);
  }, []);
  if (!showcase && import.meta.env.MODE !== 'candidate') return null;
  return <div className="review-note">
    <strong>{showcase ? 'Ukázka' : 'Nová verze'}</strong>
    <span>{showcase ? 'Zkušební data se po obnovení vrátí do původního stavu.' : 'Po přihlášení pracuješ se skutečnými daty.'}</span>
    {blocked && <button type="button" onClick={() => setBlocked(false)}>V ukázce se externí odkazy a hovory neotevírají. Zavřít</button>}
  </div>;
}
