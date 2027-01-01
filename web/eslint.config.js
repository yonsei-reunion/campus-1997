// `npm run lint` (`npm test` runs it first): only what breaks a page at run time and no test sees, a name that is
// nowhere and a key written twice. No style rules. Run from the repository's root, so that tools/ and notes-worker/
// are under the base path.
import globals from 'globals';

// the browser's own names that are also everyday words: a forgotten `const name` would pass as window.name
const WORDS = ['name', 'event', 'status', 'length', 'top', 'parent', 'open', 'close', 'closed', 'stop', 'find', 'print',
  'origin', 'scroll', 'focus', 'blur', 'external', 'toolbar', 'frames', 'opener', 'Text', 'Range', 'Selection', 'Lock',
  'Plugin', 'Animation', 'screenX', 'screenY'];
const browser = Object.fromEntries(Object.entries(globals.browser).filter(([k]) => !WORDS.includes(k)));

// put in by the build (vite.config.js `define`)
const BUILD = Object.fromEntries(['__BUILD__', '__ASSETS__', '__FIRST_COPIES__', '__PHONE__', '__LITE_KTX__', '__PHONE_KTX__',
  '__FAR_CELLS__'].map((k) => [k, 'readonly']));

const rules = { 'no-undef': 'error', 'no-dupe-keys': 'error', 'no-dupe-class-members': 'error' };

export default [
  { ignores: ['web/dist/', 'web/public/draco/', 'web/public/assets/'] },      // (built, or another project's decoders)
  { files: ['**/*.js', '**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }, rules },
  { files: ['web/src/**'], languageOptions: { globals: { ...browser, ...BUILD, WorkerGlobalScope: 'readonly' } } },
  { files: ['web/public/sw.js'], languageOptions: { sourceType: 'script', globals: globals.serviceworker } },
  { files: ['notes-worker/src/**'], languageOptions: { globals: globals.serviceworker } },
  { files: ['web/*.js', 'web/test/**', 'notes-worker/*.mjs'], languageOptions: { globals: globals.node } },
  // (the tools run in node, and hand functions to the page)
  { files: ['tools/**', '.claude/skills/**'], languageOptions: { globals: { ...globals.node, ...browser } } },
  { files: ['tools/roadview/**'], languageOptions: { globals: { kakao: 'readonly' } } },      // (the map page's API)
];
