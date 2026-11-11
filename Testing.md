# IoT-LAB testbed frontend testing

| Tooling versions |      2018     |   now   |
|------------------|:-------------:|:-------:|
| vue              |     2.5.16    |  2.7.16 |
| build            | vue-cli 3.0.0 |  Vite 7 |
| node             |  8.11.3 LTS   |  22 LTS |
| vue-test-utils   | 1.0.0-beta.15 |  1.3.6  |

| Test Frameworks         |                  2018                   |                   now                   |
|-------------------------|:---------------------------------------:|:---------------------------------------:|
| Unit tests              | Vue-test-utils + Jest (on top of JSDOM) | Vue-test-utils + Vitest (on top of JSDOM) |
| Integration tests (e2e) |          Cypress (runs Chrome)          |  Cypress specs, not run since the move to Vite |

## Fewer dependencies

* many devDependencies replaced by one
* ensure coherent dependencies versions
* easier to upgrade dependencies

## Modern tools

* state of the art tech, batteries included
* faster test runs
* get rid of obsolete tech (PhantomJS, Selenium)

## Vue-test-utils

It's the official testing tool for Vue.js projects

## Vitest (unit testing)

Vitest runs the unit tests with the configuration of Vite (vite.config.mjs)

* Fast (run tests in parallel)
* Interactive mode (run changes tests only)
* Snapshot testing
* Coverage (V8), with thresholds: the coverage can't go down
* Mock

`npm run test:unit` -> run unit tests

`npx vitest` -> run unit tests in interactive mode (great when writing tests)

`npm run test:unit -- -u` -> update all snapshots

`npm run coverage` -> run unit tests with coverage (report in coverage/)

## Cypress (integration testing)

The Cypress specs of tests/e2e ran through the Vue CLI plugin, removed with the
move to Vite: to be run again with Cypress itself, against a mocked API. The
commands below are the ones of the Vue CLI plugin.

Free open source test runner with an optional dashboard service (free for public projects)

* Fast (runs inside the browser as a node process)
* Easy to write, run and debug tests
* Time travel test execution
* Record screenshots or videos

`npm run test:e2e` -> launch dev server and run cypress GUI

`npm run test:e2e -- --headless` -> launch dev server and run tests without GUI (for CI)

`npm run test:e2e -- --url` -> run tests against given url instead of starting dev server

`npm run test:e2e -- --mode` -> specify the mode the dev server should run in (default: production)

### Test runner / dashboard

https://docs.cypress.io/guides/core-concepts/test-runner.html#Overview
https://docs.cypress.io/guides/core-concepts/dashboard-service.html

### Screenshots / videos

https://docs.cypress.io/guides/guides/screenshots-and-videos.html

Cypress will automatically capture screenshots when a failure happens but only during a headless run.
Cypress also records videos when running headlessly from the CLI.

### Ajax testing strategies

https://docs.cypress.io/guides/guides/network-requests.html

It's possible to issue real ajax API requests to the backend server for real end to end testing, hence you test exactly what the end user gets.

Or it's possible to stub API requests or responses with fixtures. So that it runs faster and it's easier to test edge cases.
