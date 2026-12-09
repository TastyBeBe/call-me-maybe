import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { showcase } from './config';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let pending: InstallPrompt | null = null;
const changed = 'hub:install';
const standalone = () => window.matchMedia('(display-mode: standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;
let installed = false;

export function enableInstallation() {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event as InstallPrompt;
    window.dispatchEvent(new Event(changed));
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    pending = null;
    window.dispatchEvent(new Event(changed));
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch(() => { /* Online use remains available if workers are disabled. */ });
  }
}

export function InstallLink() {
  if (standalone()) return null;
  return <Link className="install-link" to="/install">
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
    </svg>Přidat na plochu
  </Link>;
}

export function NetworkNotice() {
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return offline ? <div className="network-note" role="alert">Bez připojení. Nech stránku otevřenou. Po připojení ověř, že se poslední změny uložily.</div> : null;
}

export function InstallPage() {
  const [, refresh] = useState(0);
  const [error,setError] = useState(false);
  const [android,setAndroid] = useState(/Android/i.test(navigator.userAgent));
  useEffect(() => {
    const update = () => refresh(n => n + 1);
    window.addEventListener(changed,update);
    return () => window.removeEventListener(changed,update);
  },[]);
  async function install() {
    const event = pending;
    if (!event) return;
    pending = null;
    setError(false);
    try {
      await event.prompt();
      await event.userChoice;
    } catch { setError(true); }
    refresh(n => n + 1);
  }
  return <main className="install-card card">
    <img src="./icons/hub.svg" width="80" height="80" alt="" />
    <p className="eyebrow">Webdomov</p>
    <h1>Call me maybe{showcase ? ' · Ukázka' : ''}</h1>
    {installed || standalone() ? <p>Aplikace je nainstalovaná.</p> : <>
      <p>Přidej si aplikaci na plochu telefonu. Otevře se ve vlastním okně a aktualizuje se automaticky.</p>
      {pending && <button className="pill-btn hot" type="button" onClick={install}>Nainstalovat aplikaci</button>}
      {error && <p role="alert">Instalaci spusť v nabídce prohlížeče podle návodu níže.</p>}
      <div className="segmented" role="group" aria-label="Návod pro telefon">
        <button type="button" aria-pressed={!android} className={!android?'active':''} onClick={()=>setAndroid(false)}>iPhone</button>
        <button type="button" aria-pressed={android} className={android?'active':''} onClick={()=>setAndroid(true)}>Android</button>
      </div>
      {android ? <ol>
        <li>Otevři tento odkaz v <b>Chromu</b>.</li>
        <li>V nabídce se třemi tečkami vyber <b>Přidat na plochu</b> nebo <b>Instalovat aplikaci</b>.</li>
        <li>Potvrď instalaci a otevři aplikaci z plochy.</li>
      </ol> : <ol>
        <li>Otevři tento odkaz v <b>Safari</b>.</li>
        <li>Klepni na <b>Sdílet</b> a vyber <b>Přidat na plochu</b>.</li>
        <li>Pokud se zobrazí <b>Otevřít jako webovou aplikaci</b>, zapni tuto volbu. Klepni na <b>Přidat</b>.</li>
      </ol>}
    </>}
    <p className="muted">{showcase ? 'Tato ukázka pracuje jen se zkušebními daty.' : 'Použij své běžné přihlášení. Pro práci s klienty potřebuješ internet.'}</p>
    <Link to="/">Otevřít aplikaci</Link>
  </main>;
}
