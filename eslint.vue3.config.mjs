import pluginVue from 'eslint-plugin-vue'
import config from './eslint.config.mjs'

// The Vue 2 features that Vue 3 removes or changes, with the essential rules
// of Vue 3: the list of the changes of the migration (phase 3). Run with
// `npm run lint:vue3`, not in CI: it fails until the migration is done
export default [
  ...config,
  ...pluginVue.configs['flat/essential'],
  {
    rules: {
      'vue/require-v-for-key': 'off',
      'vue/multi-word-component-names': 'off',
      // the fields of the objects given by the parents too
      'vue/no-mutating-props': ['error', {shallowOnly: false}],
    },
  },
]
