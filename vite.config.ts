import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Only the separate review site needs namespaced storage. Inject lexical
// bindings into app modules, leaving browser globals and regular builds intact.
function isolateReview(demo: boolean): Plugin {
  return {
    name: 'isolate-review',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/.+\.tsx?$/.test(id) || id.endsWith('/reviewStorage.ts')) return;
      if (!/\b(localStorage|sessionStorage)\b/.test(code)) return;
      return "import { localStorage, sessionStorage } from '/src/reviewStorage.ts';\n" + code;
    },
    transformIndexHtml() {
      const tags = [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } as Record<string,string>, injectTo: 'head-prepend' as const }];
      if (demo) tags.push({ tag: 'meta', attrs: {
        'http-equiv': 'Content-Security-Policy', content: "connect-src 'self'; form-action 'none'; base-uri 'self'",
      }, injectTo: 'head-prepend' });
      return tags;
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __SHOWCASE__: JSON.stringify(mode === 'showcase') },
  plugins: [react(), ...(['showcase','candidate'].includes(mode) ? [isolateReview(mode === 'showcase')] : [])],
}));
