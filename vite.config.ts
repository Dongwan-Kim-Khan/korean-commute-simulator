import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { SITE } from './src/site';

/*
 * npm run build                     the game for everybody
 *   SITE_URL=https://...            where it will live: a link preview needs its picture with the whole address
 *   VISITS=<token>                  Cloudflare Web Analytics counts the visits
 * npx vite build --mode test        the same with ?day= ?from= ... and the console hooks, for the bots
 */
const address = (process.env.SITE_URL ?? '').replace(/\/+$/, '');
const visits = process.env.VISITS ?? '';

// Music is optional: whatever mp3s sit in public/audio/bgm when the build starts are the tracks
// the game will ask for (so a missing track never costs a 404).
const bgmDir = new URL('./public/audio/bgm/', import.meta.url);
const bgmTracks = existsSync(bgmDir)
  ? readdirSync(bgmDir)
      .filter((f) => f.endsWith('.mp3'))
      .map((f) => f.slice(0, -4))
  : [];

/** The worlds go with the code: another world, another address, so that a browser may keep them for good. */
function worldsVersion(): string {
  const dir = new URL('./public/worlds/', import.meta.url);
  const h = createHash('sha256');
  for (const f of readdirSync(dir).sort()) h.update(f).update(readFileSync(new URL(f, dir)));
  return h.digest('hex').slice(0, 10);
}

function page(): Plugin {
  let build = false;
  let open = true;
  return {
    name: 'toegeun-page',
    configResolved(c) {
      build = c.command === 'build';
      open = c.mode === 'production';
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const head: string[] = [];
        if (visits) head.push(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${visits}"}'></script>`);
        if (build && open && !address) console.warn('SITE_URL is not set: a link to this build will show no picture');
        return html
          .replace('%LOGO%', () => readFileSync(new URL('./src/ui/logo.html', import.meta.url), 'utf8').trimEnd())
          .replaceAll('%NAME%', SITE.name)
          .replaceAll('%SHORT%', SITE.short)
          .replaceAll('%TEXT%', SITE.text)
          .replaceAll('%ADDRESS%', address)
          .replaceAll('%WORLDS%', build ? `?v=${worldsVersion()}` : '')
          // (messengers keep the picture of a link they know: another picture, another address)
          .replaceAll('%PICTURE%', `?v=${createHash('sha256').update(readFileSync(new URL('./public/og.jpg', import.meta.url))).digest('hex').slice(0, 8)}`)
          .replace(/\/\* test \*\/.*?\/\* end \*\//g, (all) => (open ? '' : all))
          .replace('<!-- visits -->', head.join('\n    '));
      },
    },
    generateBundle() {
      const emit = (fileName: string, source: string): void => void this.emitFile({ type: 'asset', fileName, source });
      emit('manifest.webmanifest', JSON.stringify({
        name: SITE.name,
        short_name: SITE.short,
        description: SITE.text,
        lang: 'ko',
        start_url: './',
        display: 'fullscreen',
        background_color: '#1d1a24',
        theme_color: '#1d1a24',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      }));
      // Cloudflare Pages and Netlify read this file
      emit('_headers', `/assets/*
  Cache-Control: public, max-age=31536000, immutable
/worlds/*
  Cache-Control: public, max-age=31536000, immutable
/audio/*
  Cache-Control: public, max-age=604800
/icons/*
  Cache-Control: public, max-age=604800
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);
    },
  };
}

/** The first script is only the title (src/main.ts). The game itself sets off with the page all the same, not when that one asks for it. */
function ahead(): Plugin {
  return {
    name: 'toegeun-ahead',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const game = Object.values(bundle ?? {}).find((c) => c.type === 'chunk' && /\/src\/game\/Game\.ts$/.test(c.facadeModuleId ?? ''));
        return game ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${game.fileName}` }, injectTo: 'head' }] : [];
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  // works in a folder of another site as well
  base: './',
  plugins: [page(), ahead()],
  define: {
    __BGM_TRACKS__: JSON.stringify(bgmTracks),
  },
  server: {
    host: '127.0.0.1',
    port: 5190,
    strictPort: true,
    hmr: false, // several people edit at once: an open page keeps the version it was loaded with
  },
  preview: {
    host: '127.0.0.1',
    port: 4188,
    strictPort: true,
  },
  build: {
    // phones that no longer get a new system (iOS 15): WebGL 2 is there, newer words of the language are not
    target: ['es2020', 'safari15', 'chrome100', 'firefox100'],
    sourcemap: mode !== 'production',
    chunkSizeWarningLimit: 1600,
  },
}));
