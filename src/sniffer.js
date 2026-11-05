// Decoding of the radio sniffer packets of the websocket service: one ZEP v2
// packet per message (control_node_serial, measures_handler.c), its payload an
// IEEE 802.15.4 frame

const ZEP_HDR_LEN = 32
const ZEP_IDX_CHANNEL = 4
const ZEP_IDX_LQI = 8
const ZEP_IDX_NTP_SECONDS = 9
const ZEP_IDX_NTP_FRACTION = 13
const ZEP_IDX_RSSI = 23
const ZEP_IDX_LENGTH = 31
// 1970 - 1900 in seconds
const NTP_JAN_1970 = 2208988800
const NTP_FRACTION = 4294967296

const FRAME_TYPES = ['Beacon', 'Data', 'Ack', 'Command']
const ADDR_NONE = 0
const ADDR_SHORT = 2
const ADDR_LONG = 3
const FCS_LEN = 2

function hex (value, digits) {
  return value.toString(16).padStart(digits, '0')
}

function readAddress (bytes, offset, mode) {
  if (mode === ADDR_SHORT) {
    return {text: `0x${hex(bytes[offset] | (bytes[offset + 1] << 8), 4)}`, size: 2}
  }
  if (mode === ADDR_LONG) {
    let text = Array.from(bytes.slice(offset, offset + 8)).reverse().map(b => hex(b, 2)).join(':')
    return {text, size: 8}
  }
  return {text: '', size: 0}
}

function readPan (bytes, offset) {
  return `0x${hex(bytes[offset] | (bytes[offset + 1] << 8), 4)}`
}

// Fields of a 802.15.4 MAC header, `frame` with its FCS. A frame too short for
// its header is reported with type 'Malformed'.
export function decodeFrame (frame) {
  if (frame.length < 3 + FCS_LEN) return {type: 'Malformed', src: '', dst: '', pan: '', flags: []}
  let control = frame[0] | (frame[1] << 8)
  let dstMode = (control >> 10) & 3
  let srcMode = (control >> 14) & 3
  let panCompression = (control >> 6) & 1
  let result = {
    type: FRAME_TYPES[control & 7] || `Reserved (${control & 7})`,
    seq: frame[2],
    version: (control >> 12) & 3,
    flags: [],
    src: '',
    dst: '',
    pan: '',
  }
  if (control & (1 << 3)) result.flags.push('security')
  if (control & (1 << 4)) result.flags.push('pending')
  if (control & (1 << 5)) result.flags.push('ack request')

  let offset = 3
  let headerSize = offset + (dstMode === ADDR_NONE ? 0 : 2) + (dstMode === ADDR_SHORT ? 2 : 0) + (dstMode === ADDR_LONG ? 8 : 0) +
    (srcMode === ADDR_NONE || panCompression ? 0 : 2) + (srcMode === ADDR_SHORT ? 2 : 0) + (srcMode === ADDR_LONG ? 8 : 0)
  if (frame.length < headerSize + FCS_LEN) return {...result, type: 'Malformed'}

  if (dstMode !== ADDR_NONE) {
    result.pan = readPan(frame, offset)
    offset += 2
    let dst = readAddress(frame, offset, dstMode)
    result.dst = dst.text
    offset += dst.size
  }
  if (srcMode !== ADDR_NONE) {
    if (!panCompression) {
      result.pan = result.pan || readPan(frame, offset)
      offset += 2
    }
    let src = readAddress(frame, offset, srcMode)
    result.src = src.text
    offset += src.size
  }
  result.payloadSize = frame.length - offset - FCS_LEN
  return result
}

// One message of the websocket, an ArrayBuffer. Null if it is not a ZEP packet.
export function decodePacket (buffer, number) {
  if (buffer.byteLength < ZEP_HDR_LEN) return null
  let view = new DataView(buffer)
  let bytes = new Uint8Array(buffer)
  let length = bytes[ZEP_IDX_LENGTH]
  if (buffer.byteLength < ZEP_HDR_LEN + length) return null
  let frame = bytes.slice(ZEP_HDR_LEN, ZEP_HDR_LEN + length)
  let seconds = view.getUint32(ZEP_IDX_NTP_SECONDS) - NTP_JAN_1970
  return {
    number,
    time: seconds + view.getUint32(ZEP_IDX_NTP_FRACTION) / NTP_FRACTION,
    channel: bytes[ZEP_IDX_CHANNEL],
    lqi: bytes[ZEP_IDX_LQI],
    rssi: view.getInt8(ZEP_IDX_RSSI),
    length,
    frame,
    ...decodeFrame(frame),
  }
}

// tshark like line of a packet, `start` the time of the first packet
export function packetLine (packet, start) {
  let time = (packet.time - start).toFixed(3).padStart(9)
  let number = String(packet.number).padStart(5)
  let addresses = `${packet.src || '-'} -> ${packet.dst || '-'}`.padEnd(23)
  let info = packet.seq === undefined ? '' : `seq ${packet.seq}`
  if (packet.flags.length) info += ` [${packet.flags.join(', ')}]`
  let channel = `ch${packet.channel}`.padEnd(4)
  let rssi = String(packet.rssi).padStart(4)
  let lqi = String(packet.lqi).padStart(3)
  let length = String(packet.length).padStart(3)
  return `${number} ${time} ${channel} ${rssi} ${lqi} ${addresses} ${packet.type.padEnd(9)} ${length} ${info}`.trimEnd()
}

// Decoded fields of a packet, one line each
export function packetDetails (packet) {
  let lines = [
    `Time: ${new Date(packet.time * 1000).toISOString()}`,
    `Channel: ${packet.channel}, RSSI: ${packet.rssi} dBm, LQI: ${packet.lqi}, length: ${packet.length}`,
    `Frame type: ${packet.type}`,
  ]
  if (packet.seq !== undefined) lines.push(`Sequence number: ${packet.seq}`)
  if (packet.pan) lines.push(`PAN: ${packet.pan}`)
  if (packet.src) lines.push(`Source: ${packet.src}`)
  if (packet.dst) lines.push(`Destination: ${packet.dst}`)
  if (packet.flags.length) lines.push(`Flags: ${packet.flags.join(', ')}`)
  return lines
}

// Offset, bytes and characters of a frame, 16 bytes per line
export function hexDump (bytes) {
  let lines = []
  for (let offset = 0; offset < bytes.length; offset += 16) {
    let row = Array.from(bytes.slice(offset, offset + 16))
    let values = row.map(b => hex(b, 2)).join(' ').padEnd(47)
    let text = row.map(b => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('')
    lines.push(`${hex(offset, 4)}  ${values}  ${text}`)
  }
  return lines
}
