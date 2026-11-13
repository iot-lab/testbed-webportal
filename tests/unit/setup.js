// Globals of the jQuery plugins (Bootstrap, tempusdominus) and a mock of the
// local storage, for every spec
import $ from 'jquery'
import moment from 'moment'

globalThis.$ = globalThis.jQuery = $
globalThis.moment = moment

vi.stubGlobal('localStorage', {
  getItem: vi.fn(),
  setItem: vi.fn(),
  clear: vi.fn(),
  removeItem: vi.fn(),
})
