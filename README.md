# testbed-webportal

[![CI](https://github.com/iot-lab/testbed-webportal/workflows/CI/badge.svg)](https://github.com/iot-lab/testbed-webportal/actions?query=workflow%3ACI+branch%3Amaster)

> A Vue.js webportal for the FIT IoT-LAB testbed

## Requirements

* [Node.js](https://nodejs.org) 22.13 or 24 and later, for development and the build (.nvmrc)
* Python & Fabric, for deployment

## Development

The portal is built with [Vite](https://vite.dev) on Vue 2.7.

``` bash
# install dependencies
npm install

# run local dev server with hot reload at localhost:5173/testbed/
npm run serve

# run local dev server with another REST API host (view .env* files at the root path)
VUE_APP_IOTLAB_HOST=www.iot-lab.info npm run serve

# build for production with minification (mode = [dev|dev-beta|prod|prod-beta])
# (eg. 'dev[-beta]' <=> devwww.iot-lab.info/testbed[-beta])
npm run build:<mode>

# serve the build of dist/ locally
npm run preview

# run unit tests
npm run test:unit
npx vitest                   # run tests in interactive mode
npm run test:unit -- -u      # update all snapshots
npm run coverage             # with coverage, fails below the thresholds of vite.config.mjs

# run end to end tests (mocked API, screenshots) in the Playwright image
npm run test:e2e:docker
npm run test:e2e:docker -- --update-snapshots   # record the screenshots again

# check the code
npm run lint                 # ESLint, as in CI
npm run lint:vue3            # the changes needed by Vue 3, fails until the migration
```

## Testing

[Testing tools & strategies](Testing.md)

## IoT-LAB API

New API url is `https://devwww|www.iot-lab.info/api/`
[Documentation](https://devapi.iot-lab.info)

``` bash
# test API
curl https://devwww.iot-lab.info/api/sites | python -m json.tool
# with authentification
curl -u <login> https://devwww.iot-lab.info/api/<...> | python -m json.tool
```
