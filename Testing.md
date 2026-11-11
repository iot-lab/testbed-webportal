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
| Integration tests (e2e) |          Cypress (runs Chrome)          |  Playwright (Chromium), mocked API |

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

## Playwright (end to end testing)

The specs of tests/e2e run the main paths of the users in Chromium, on the
build of the portal served by `vite preview`: login, dashboard, new experiment
(alias and physical nodes), experiment details (nodes, commands, stop),
resources, account, admin users and groups, status and drawgantt. The REST API
is mocked: the portal is built with the API host `iotlab.test`, the requests
to it are answered with the fixtures of tests/e2e/fixtures.mjs, the requests
to other hosts are aborted. The browser clock is fixed.

The pages are compared with screenshots (tests/e2e/*-snapshots), the visual
reference of the migration: they depend on the fonts and the browser, so they
are recorded and compared in the Playwright image, as in CI. Its version is the
one of `@playwright/test` in package.json.

`npm run test:e2e:docker` -> run the end to end tests in the Playwright image

`npm run test:e2e:docker -- --update-snapshots` -> record the screenshots again
after a change of the pages

`npm run test:e2e` -> run them with the local browsers (`npx playwright
install chromium`), the screenshots may differ

`npx playwright show-report` -> the report of the last run, with the traces of
the failed tests
