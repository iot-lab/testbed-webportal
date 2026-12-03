## 1.5.1 (2026-12-03)

### Bug fixes

* Monitoring profile form: GPIO lines named from gpio0 in the placeholder
  of the events field, as the lines of the nodes
* Links underlined on hover only, as with Bootstrap 4

## 1.5.0 (2026-12-03)

The portal builds with Vite on Vue 2.7 instead of Vue CLI 3, draws the
3D map with WebGL, moves to Bootstrap 5 and Font Awesome 7, and follows
the light or dark mode of the system, and has a statistics page for the
admins.

### New features

* Status view: new experiment with the nodes selected on the 3D map; the
  form opens with the nodes in its address, in the list syntax of the CLI
  (`?nodes=grenoble,m3,1-3+7`), a link that can be kept or sent
* 3D map: radio links between the nodes, measured by the radio campaigns
  of the sites (`/sites/<site>/radio` of the testbed manager 2.0.0): lines
  colored by their PRR, RSSI or LQI, the links of the node under the mouse,
  of the selected nodes or of the whole site; radio, channel, TX power,
  metric, threshold and direction chosen in a box turned on from its
  header (off by default). A site without measures, or a testbed manager
  without the radio routes, shows the map as before
* Login: back to the page asked, with its query
* Dark mode: the portal follows the light or dark mode of the system, as
  the web site, and changes with it while open; the 3D map is unchanged
* Statistics page for the admins (button "Statistics" of the admin group):
  users per year (RIOT lab exercises apart), experiments per month, usage
  rate and peak per board type, nodes per experiment, usage per hour of the
  day, users per continent and country; a window of months for the charts
  over time, kept in the address; each chart downloads as PNG (for slides)
  and CSV. Reads the weekly usage summary of the testbed manager
  (`GET /statistics/summary`, testbed manager 2.0.0); charts drawn
  with Chart.js 4

### Enhancements

* 3D map: three.js 0.187 (WebGL), the usual mouse controls: the left button
  rotates, the wheel zooms, the middle and right buttons move the view, a
  click selects a node
* Pages loaded when they are visited: a smaller first load, three.js comes
  with the 3D map and xterm with the experiment details
* Bootstrap 5.3 and Font Awesome 7: the look of Bootstrap 5, as on the web
  site (links underlined, icons redrawn); the icons of the toolbar of the
  header 15% smaller than its text
* Experiment details: the deployment of each node as an icon, a green
  check, a red cross or a question mark, the state in its tooltip; the
  nodes in error were no longer red with Bootstrap 5

### Internal

* Vue 2.7, Vite 7 and Vitest instead of Vue CLI 3, webpack 4 and Jest: the
  build needs Node.js 22.13 or 24 and later (`.nvmrc`: 22), it targets
  Chrome and Edge 107, Firefox 104 and Safari 16 and later
* axios 1 (known vulnerabilities of 0.18), `@json2csv/plainjs`,
  `@xterm/xterm` 5.5 and `@xterm/addon-fit`, dayjs instead of
  moment-timezone (moment remains for the date picker)
* ESLint 10, run in CI with the unit tests, their coverage and the build
* End to end tests with Playwright on a mocked API, with screenshots of the
  pages, run in CI
* Unit tests of the REST client, authentication, utilities and forms
* Bootstrap 5 through its jQuery interface: jQuery stays for its plugins
  until Vue 3; `@popperjs/core` instead of popper.js 1; the unused
  `wp-menu` component removed

### Bug fixes

* Admin: the email form no longer loses the recipients typed when the page
  renders again
* Admin: after Clear, the account created no longer takes the fields typed
  before it
* Dashboard: after a refresh error, the experiment lists of the pages left
  no longer pause and resume the refresh of the next ones
* New experiment: no render error when a site is chosen while the map is
  hidden
* New experiment: the date picker of a scheduled start opens under its
  field and closes when the field loses the focus, instead of covering the
  form until a date is chosen
* Add user and 3D map camera: their input groups are styled again (their
  Bootstrap 3 classes had no style)
* 3D map: the badge "mobile" of a mobile node under the mouse is shown again
  (its markup was broken)

## 1.4.0 (2026-11-11)

First release since 1.3.0: it also contains the changes listed for 2.0.0
(2020-07-09), which was never tagged.

### New features

* Linux nodes: boot an open Linux image of the user instead of flashing a
  firmware, image chosen in the new experiment form
* Monitoring profiles: outputs of the measures (files and streaming),
  streaming destinations, GPIO events
* User account: streaming destinations (add, edit, test, delete)
* Experiment details: radio sniffer panel of the nodes, shell of the open
  Linux nodes
* Status view: GPIO events column of the nodes
* Update Navbar with new IoT-LAB Website style, with its logo
* Status view: add `Testbed activity` tab (Drawgantt)

### Enhancements

* Status view:
  * Update sort function (`network_address`)
  * Add number of running experiments
  * Monitoring properties of the nodes, mobility removed from all views
* Signup: refuse disposable email addresses (blacklist and debounce.io API)

### Internal

* Node properties updated through `/api` only: the legacy `/rest` API is no
  longer called
* Upgrade xterm (5.3.0)
* Upgrade Bootstrap version (4.5.0)
* GitHub action running the unit tests
* Tests/unit: update snapshots

### Bug fixes

* Close the terminals and the sniffer panel at the end of the experiment
* Monitoring: profile form layout, events in the list of the profiles
* Apache: check index.html at each visit, no stale portal after a deployment
* Drawgantt: fix experiment nodes display
* Signup: fix charter link
* Fix favicon.ico display

## 1.3.0 (2019-11-12)

### Enhancements

* Add binary firmware flash support

### Bug fixes

* Fix authentication with email as login

##  1.2.0 (2019-04-12)

### New features

* User can specify a password when Signing up
* Introduce user groups in account management views

### Enhancements

* Hide some not available actions for some nodes, like pycom, open-node-rpi3, lora-gw or rtl-sdr
* Various UI improvements
  * reduce some titles or change sizes

### Bug fixes

* Accept all character from websockets
* Stop polling the API on first error from the Dashbord
* Remove borders around links from the testbed navbar under Firefox

### Internal

* Replace `pending` notion with `inactive`
* Remove the `inactive` state from the groups list for listing users (admin view)

##  1.1.0 (2019-01-21)

### New features

* Resources
  * add user & preset firmwares store
* Experiment details
  * add per-node actions
  * add node uids
  * add update monitoring to running nodes
  * add flash firmwares from store
  * view node camera
  * access node serial port in web terminal
* New experiment
  * handle firmware upload collision (auto add md5 to the filename)
* User account
  * delete user account is now functional
  * updated mailing list link
* 3D Map
  * drag scene with left-click (pan)
  * multiple camera views per site

### Enhancements

* Various bug fixes and UI improvements

### Internal

* Remove old api
* Update nodes properties to both apis
* Prevent signup to devwww

##  1.0.2 (2018-10-12)

### Enhancements

* Synced with wordpress menu
* Dashboard experiment list is now full width
* Experiment details:
  * add per-node actions
  * add node uids

### Internal

* Cleaned repo (fabfile, beta envs)
* Tweaked linter config

##  1.0.1 (2018-09-27)

### Enhancements

* [New experiment] Click-to-fill available node ids
* Autofocus search users input
* Some UI polish (spinner, margins)

### Bug fixes

* Fix edition of radio monitoring profile with sniffer mode
* Fix running experiment double polling
* Fix experiment details polling

##  1.0.0 (2018-09-19)

### Enhancements

* Rewrite from scratch from legacy php webportal
* Use new version of IoT-LAB rest api
* Modern looking ergonomic UI
* Faster experiments dashboard with live refresh
* Vastly improved UI for experiment submission
* Added user accounts (edit profile, delete)
* Added user groups management
* Added Testbed status page
  * running experiments
  * node properties
* Removed monika
* Removed stats

### Internal

* [project]
  * Single page application
  * Javascript Framework (Vue.js)
  * Static files only (no backend)
  * Unit tests (vue-test-utils and Jest)
  * Integration tests (Cypress)
  * Code linter (standard)
  * Local development server
  * Build step

* [versions]
  * Vue.js 2.5.17
  * Bootstrap 4.0.0-beta.2
  * Three.js 0.68.0
  * Node.js 8.11.3 LTS
  * npm 5.6.0
  * vue-cli 3.0.3
