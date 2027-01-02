/* Lint looks for mistakes, not style: the game's long lines and packed statements are how it is written. */
const js = require('@eslint/js'), globals = require('globals');
const mistakes = { ...js.configs.recommended.rules, 'no-empty': ['error', { allowEmptyCatch: true }], 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-var': 'error', eqeqeq: 'error' };

// Which way the code may lean. Each layer may use the ones before it, never the ones after, and the engine knows no game at all
const LAYERS = ['engine', 'ship/content', 'ship/rules', 'ship/graphics', 'ship/app'];
const ENGINE_MAY = { 'no-restricted-imports': ['error', { patterns: [{ regex: '^\\.\\./', message: 'The engine is for any game: it may not use anything outside engine/.' }] }] };
const layer = (name, i) => ({ files: [`${name}/**/*.js`], rules: i === 0 ? ENGINE_MAY : { 'no-restricted-imports': ['error', { patterns: LAYERS.slice(i + 1).map(l => ({ regex: `/${l.split('/')[1]}/`, message: `${name}/ may not use ${l}/. The layers go: ${LAYERS.join(', ')}.` })) }] } });

module.exports = [
  { ignores: ['vendor/', '**/node_modules/', 'acceptance/results*/'] },
  { files: ['*.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, Peer: 'readonly' } }, rules: mistakes },
  { files: ['engine/**/*.js', 'ship/**/*.js', 'examples/**/*.js'], languageOptions: { sourceType: 'module', globals: { ...globals.browser, Peer: 'readonly', qrcode: 'readonly' } }, rules: mistakes },
  // the rules, the content and the app's decisions must run without a page: no document, no window
  { files: ['ship/content/**/*.js', 'ship/rules/**/*.js', 'ship/app/ahead.js', 'ship/app/effects.js', 'ship/app/parts.js', 'ship/app/playout.js', 'ship/app/push.js', 'ship/app/*-words.js', 'ship/app/save-data.js', 'ship/app/waiting.js'], languageOptions: { globals: Object.fromEntries(Object.keys(globals.browser).map(g => [g, 'off'])) } },
  ...LAYERS.map(layer),
  { files: ['acceptance/**/*.js'], languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, window: 'readonly', document: 'readonly', location: 'readonly', AudioNode: 'readonly', OfflineAudioContext: 'readonly', PointerEvent: 'readonly', MutationObserver: 'readonly', requestAnimationFrame: 'readonly', RTCDataChannel: 'readonly', performance: 'readonly', localStorage: 'readonly' } }, rules: { ...mistakes, 'no-empty-pattern': 'off' } },
  { files: ['acceptance/**/*.mjs'], languageOptions: { sourceType: 'module', globals: globals.node }, rules: mistakes },
  { files: ['acceptance/same/puppet.js'], languageOptions: { globals: globals.browser } },
];
