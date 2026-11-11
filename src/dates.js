// dayjs with the time zones, for the dates of the portal. moment remains for
// the date picker (tempusdominus) until Bootstrap 5
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)

// the IANA time zones known by the browser
export function timeZones () {
  return Intl.supportedValuesOf('timeZone')
}

export default dayjs
