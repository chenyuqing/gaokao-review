import { build } from '../../english-livebook/node_modules/esbuild/lib/main.js';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const englishRoot = resolve(root, '..', 'english-livebook');
const chineseRoot = resolve(root, '..', 'chinese-livebook');
const webOut = resolve(root, 'Sources', 'LivebookStudio', 'Resources', 'web');
const sampleOut = resolve(webOut, 'sample');
const nodeModules = resolve(englishRoot, 'node_modules');

rmSync(webOut, { recursive: true, force: true });
mkdirSync(webOut, { recursive: true });
mkdirSync(sampleOut, { recursive: true });

// Copy static HTML & CSS for the studio
cpSync(resolve(root, 'web-src', 'index.html'), resolve(webOut, 'index.html'));
cpSync(resolve(root, 'web-src', 'style.css'), resolve(webOut, 'style.css'));

// Bundle studio JS with Three.js and Lucide resolved from ../english-livebook/node_modules
await build({
  entryPoints: [resolve(root, 'web-src', 'main.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  minify: true,
  logLevel: 'info',
  nodePaths: [nodeModules],
  outfile: resolve(webOut, 'app.js')
});

// Copy the bundled English sample book into Resources/web/sample/
for (const file of ['index.html', 'style.css']) {
  cpSync(resolve(englishRoot, file), resolve(sampleOut, file));
}
cpSync(resolve(englishRoot, 'assets'), resolve(sampleOut, 'assets'), { recursive: true });

// The offline Chinese unit uses the same host frame as the English sample.
for (const file of ['index.html', 'style.css', 'assets']) {
  cpSync(resolve(chineseRoot, file), resolve(webOut, 'chinese', file), { recursive: true });
}

// Inject clean embed bridge in sample/index.html (only inside the bundled copy)
const sampleHtmlPath = resolve(sampleOut, 'index.html');
if (existsSync(sampleHtmlPath)) {
  let html = readFileSync(sampleHtmlPath, 'utf8');
  const embedSnippet = `
<style>
  html.studio-embed .identity svg,
  html.studio-embed .identity strong,
  html.studio-embed #import { display: none !important; }
  html.studio-embed .identity .edition { border-left: 0; padding-left: 0; margin-left: 0; }
</style>
<script>
(function () {
  if (new URLSearchParams(location.search).get('embed') === '1') {
    document.documentElement.classList.add('studio-embed');
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('#import') : null;
      if (btn) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        window.parent && window.parent.postMessage({ type: 'livebook-open-import' }, '*');
      }
    }, true);
  }
})();
</script>
`;
  html = html.replace('</body>', embedSnippet + '</body>');
  writeFileSync(sampleHtmlPath, html, 'utf8');
}

console.log('Built web resources at', webOut);
