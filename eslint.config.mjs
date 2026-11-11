import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

// Errors of the JavaScript and of the Vue 2 components. The rules of Vue 3
// are run by `npm run lint:vue3`, the list of the changes of phase 3
export default [
  {
    ignores: ['dist/**', 'dist-e2e/**', 'coverage/**', 'playwright-report/**', 'test-results/**'],
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/vue2-essential'],
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
    },
    rules: {
      // as StandardJS, the style of the previous configuration
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none', ignoreRestSiblings: true, vars: 'all'}],
      // as the previous configuration: the lists of the portal don't need keys
      'vue/require-v-for-key': 'off',
      // the views and components have one word names (Login, Navbar)
      'vue/multi-word-component-names': 'off',
      // the forms edit the fields of the objects given by their parent, to
      // change with the v-model of Vue 3 (phase 3): only a prop replaced is
      // an error
      'vue/no-mutating-props': ['error', {shallowOnly: true}],
    },
  },
  {
    files: ['tests/unit/**'],
    languageOptions: {
      globals: {...globals.vitest, ...globals.node},
    },
  },
  {
    // the callbacks given to page.evaluate() run in the browser
    files: ['tests/e2e/**'],
    languageOptions: {
      globals: {...globals.node, ...globals.browser},
    },
  },
  {
    files: ['*.config.mjs', '*.config.js', 'proxy.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
]
