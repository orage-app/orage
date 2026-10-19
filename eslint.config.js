// Expo's lint rules (https://docs.expo.dev/guides/using-eslint/), nothing added: they catch hook
// mistakes (rules-of-hooks, exhaustive-deps) and broken imports. No style rules, no formatter.
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  // Generated native projects and build output; design/, docs/ and mockups/ are local planning files.
  globalIgnores(['android/*', 'ios/*', 'dist/*', 'web-build/*', '.expo/*', 'design/*', 'docs/*', 'mockups/*']),
  expoConfig,
  {
    // React Compiler checks (eslint-plugin-react-hooks 7); the app doesn't use the compiler, and they
    // flag patterns it relies on: the latest callback kept in a ref, Reanimated's `.value =` writes,
    // forecastView's day cache, state that follows a prop.
    rules: { 'react-hooks/refs': 'off', 'react-hooks/immutability': 'off', 'react-hooks/set-state-in-effect': 'off' },
  },
  {
    // Node scripts and config files.
    files: ['scripts/**', 'plugins/**', '*.config.js', 'babel.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/__tests__/**'],
    languageOptions: { globals: globals.jest },
    // jest.mock calls come before the imports they mock, and mocks require() inside their factory.
    rules: { 'import/first': 'off', '@typescript-eslint/no-require-imports': 'off' },
  },
]);
