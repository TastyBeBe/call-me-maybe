// GitHub Pages projects share an origin. Only the two review builds import this
// adapter. Never read or remove a session, preference or reminder from the hub.
const demo = import.meta.env.MODE === 'showcase';
const prefix = demo ? 'cmm-showcase:' : 'cmm-candidate:';
function scoped(storage: 'localStorage' | 'sessionStorage') {
  const keys = () => Object.keys(globalThis[storage]).filter(k => k.startsWith(prefix));
  return {
    get length() { return keys().length; },
    key(i: number) { return keys()[i]?.slice(prefix.length) ?? null; },
    getItem(k: string) { return globalThis[storage].getItem(prefix + k); },
    setItem(k: string, value: string) { globalThis[storage].setItem(prefix + k, value); },
    removeItem(k: string) { globalThis[storage].removeItem(prefix + k); },
  };
}
export const localStorage = scoped('localStorage');
export const sessionStorage = scoped('sessionStorage');

if (demo) {
  try {
    localStorage.setItem('volacka_demo_obory', 'vse');
    if (!localStorage.getItem('visited')) {
      // The in-memory mock recognizes demo tokens on reload. No real account
      // or credentials are involved. Logout still lets reviewers change role.
      localStorage.setItem('volacka_session', JSON.stringify({
        token: 'demo-1-showcase', user_id: 1, role: 'super_admin', display_name: 'Demo',
      }));
      localStorage.setItem('volacka_sfx_enabled', '0');
      localStorage.setItem('volacka_music_enabled', '0');
      localStorage.setItem('visited', '1');
    }
  } catch { /* Private browsing can disable storage. The demo login still works. */ }
}
