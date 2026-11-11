import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue2'

// tempusdominus-bootstrap-4 is a plain script using the globals jQuery and
// moment: give it imports instead, as the webpack ProvidePlugin did
const TEMPUSDOMINUS = /tempusdominus-bootstrap-4\.js$/

function provideTempusDominusImports () {
  return {
    name: 'provide-tempusdominus-imports',
    transform (code, id) {
      if (TEMPUSDOMINUS.test(id)) {
        return `import jQuery from 'jquery'\nimport moment from 'moment'\n${code}`
      }
    },
  }
}

// The portal is served under /<VUE_APP_IOTLAB_PATH>/ (/testbed/), the modes
// (dev, dev-beta, prod, prod-beta) load the .env.<mode> files. The VUE_APP_
// variables keep their names: the deployment passes VUE_APP_IOTLAB_HOST.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VUE_APP_')
  return {
    base: mode === 'test' ? '/' : `/${env.VUE_APP_IOTLAB_PATH}/`,
    envPrefix: ['VITE_', 'VUE_APP_'],
    plugins: [
      vue({
        template: {
          // whitespace between tags removed, as Vue CLI 3 compiled the templates
          // (preserveWhitespace: false), the plugin default condenses it
          compilerOptions: { whitespace: undefined, preserveWhitespace: false },
        },
      }),
      provideTempusDominusImports(),
    ],
    optimizeDeps: {
      // transformed by provideTempusDominusImports in dev too
      exclude: ['tempusdominus-bootstrap-4'],
    },
    build: {
      rollupOptions: {
        output: {
          // libraries in their own chunk, cached across the deployments
          manualChunks (id) {
            if (id.includes('node_modules')) return 'vendor'
          },
        },
      },
    },
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        // the CommonJS build of moment, as webpack resolved it: moment-timezone
        // requires it, the ES sources (jsnext:main) break that require
        { find: /^moment$/, replacement: 'moment/moment.js' },
      ],
      // components are imported without their .vue extension
      extensions: ['.mjs', '.js', '.json', '.vue'],
    },
    test: {
      environment: 'jsdom',
      environmentOptions: {
        jsdom: {
          url: 'http://localhost/',
        },
      },
      env: {
        TZ: 'Europe/Paris',
      },
      globals: true,
      include: ['tests/unit/**/*.spec.js'],
      setupFiles: ['tests/unit/setup.js'],
      snapshotSerializers: ['jest-serializer-vue'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{js,vue}'],
        exclude: [
          'src/main.js',
          'src/router.js',
          'src/directives.js',
          'src/assets/**',
          'src/wp-menu/**',
        ],
        reporter: ['text-summary', 'text', 'json', 'lcov', 'html'],
        // ratchet: raised when the coverage grows, never lowered
        thresholds: {
          lines: 42,
          statements: 45,
          branches: 34,
          functions: 47,
        },
      },
    },
  }
})
