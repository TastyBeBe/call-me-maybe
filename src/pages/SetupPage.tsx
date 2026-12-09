import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { clearConfig, getConfig, saveConfig, showcase } from '../config';
import { LS_SESSION } from '../auth';

/** Při přepnutí mezi DEMO a Supabase je starý token neplatný (demo token není uuid) — odhlásit. */
function dropSession(): void {
  try {
    localStorage.removeItem(LS_SESSION);
  } catch {
    // ignoruj
  }
}

export default function SetupPage() {
  const cfg = getConfig();
  const [url, setUrl] = useState(cfg.supabaseUrl);
  const [key, setKey] = useState(cfg.anonKey);
  const [saved, setSaved] = useState(false);

  if (showcase) return <div className="auth-wrap"><div className="card auth-card">
    <h1>Ukázková data</h1><p>V této ukázce je připojení ke skutečným datům vypnuté.</p>
    <Link to="/">Zpět do aplikace</Link>
  </div></div>;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const before = getConfig();
    saveConfig(url, key);
    const after = getConfig();
    if (before.demo !== after.demo || before.supabaseUrl !== after.supabaseUrl) dropSession();
    setSaved(true);
    // config čtou API klienti přímo z localStorage — stačí reload
    setTimeout(() => window.location.reload(), 600);
  };

  const onClear = () => {
    const before = getConfig();
    clearConfig();
    if (!before.demo) dropSession();
    setUrl('');
    setKey('');
    setSaved(true);
    setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div className="auth-wrap">
      <div className="card auth-card" style={{ width: 520 }}>
        <p className="eyebrow">Nastavení</p>
        <h1>Připojení k Supabase</h1>
        <p className="sub">
          Adresa a veřejný klíč se uloží jen v tomto prohlížeči.
          Po vymazání se obnoví výchozí připojení aplikace.
        </p>
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="su">Supabase URL</label>
            <input
              id="su"
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="https://xxxx.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="sk">Anon klíč (public)</label>
            <input
              id="sk"
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="eyJhbGciOi…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </div>
          {saved && <div className="info-box">Uloženo — načítám znovu…</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="pill-btn go" type="submit">
              Uložit a použít
            </button>
            <button className="pill-btn" type="button" onClick={onClear}>
              Obnovit výchozí připojení
            </button>
            <span className="spacer" />
            <Link className="pill-btn dark" style={{ textDecoration: 'none' }} to="/login">
              Zpět na přihlášení
            </Link>
          </div>
        </form>
        <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>
          Aktuální režim: <b>{cfg.demo ? 'DEMO (bez backendu)' : 'připojeno k Supabase'}</b>
        </p>
      </div>
    </div>
  );
}
