import { InstallLink } from '../Install';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { audio } from '../audio';
import { LS_SESSION, useAuth } from '../auth';
import { getConfig, showcase } from '../config';
import { ErrorBox, errMsg } from '../ui';
import { HesloInput } from '../components/HesloInput';

export default function LoginPage() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { demo } = getConfig();

  if (session) return <Navigate to="/" replace />;

  if (showcase) return (
    <main className="install-card card">
      <img src="./icons/hub.svg" width="72" height="72" alt="" />
      <h1>Vyber si ukázkový účet</h1>
      <p>Každý účet má jiná oprávnění. Všechny pracují jen se zkušebními daty.</p>
      {[[1, 'Albert', 'Majitel'], [4, 'Mikuláš', 'Super admin'], [2, 'Petra', 'Volající']].map(([id, name, label]) => (
        <p key={id}><button type="button" className="pill-btn" onClick={() => {
          try {
            localStorage.setItem(LS_SESSION, JSON.stringify({
              token: 'demo-' + id + '-showcase', user_id: id, display_name: name,
              role: id === 2 ? 'admin' : 'super_admin',
            }));
            window.location.replace('./');
          } catch { setError('Pro ukázku povol ukládání dat v prohlížeči.'); }
        }}>{name} · {label}</button></p>
      ))}
      <ErrorBox>{error}</ErrorBox>
      <InstallLink />
    </main>
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
      audio.play('error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="card auth-card hub-login">
        <img className="auth-logo" src={import.meta.env.BASE_URL + 'icons/hub.svg'} alt="" width="76" height="76" />
        <p className="eyebrow">Webdomov</p>
        <h1>Call me maybe</h1>
        <p className="sub">Přihlas se ke svému účtu</p>
        {demo && (
          <div className="info-box">
            Ukázková data. Přihlas se jako <b>admin&nbsp;/&nbsp;admin</b> nebo{' '}
            <b>petra&nbsp;/&nbsp;volam</b>. Připojení změníš v <Link to="/setup">nastavení</Link>.
          </div>
        )}
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="username">Přihlašovací jméno</label>
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus={window.matchMedia("(pointer: fine)").matches}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Heslo</label>
            <HesloInput
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <ErrorBox>{error}</ErrorBox>
          <button className="pill-btn hot big" type="submit" disabled={busy || !username || !password}>
            {busy ? 'Přihlašuji…' : 'Přihlásit se'}
          </button>
        </form>
        <InstallLink />
      </div>
    </div>
  );
}
